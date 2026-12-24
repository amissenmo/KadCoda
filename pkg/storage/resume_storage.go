package storage

import (
	"archive/zip"
	"bytes"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode"

	"github.com/google/uuid"
)

const (
	// MaxResumeUploadBytes enforces a strict 5 MB limit on uploaded resume files.
	MaxResumeUploadBytes = 5 << 20
	resumesSubdir        = "resumes"

	// Defensive bounds for inspecting DOCX ZIP archives to prevent zip-bomb DoS.
	maxDocxZipEntries      = 1000
	maxDocxUncompressedSum = 50 << 20

	MimePDF  = "application/pdf"
	MimeDOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
)

var (
	ErrEmptyResumeFile       = errors.New("uploaded resume file is empty")
	ErrResumeTooLarge        = errors.New("uploaded resume file exceeds the 5 MB limit")
	ErrUnsupportedResumeType = errors.New("only valid PDF and DOCX resume files are allowed")
	ErrInvalidResumeFilename = errors.New("invalid resume filename")
	resumeFilenameAllowlist  = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(pdf|docx)$`)
)

// StoredResumeFile describes a privately persisted resume file stored outside public web paths.
type StoredResumeFile struct {
	Filename     string
	OriginalName string
	ContentType  string
	Size         int64
	AbsolutePath string
}

// SanitizeOriginalFilename returns a safe basename stripped of path separators, control chars, and quotes.
func SanitizeOriginalFilename(name string) string {
	trimmed := strings.TrimSpace(name)
	if trimmed == "" {
		return "resume"
	}

	// Handle both POSIX and Windows separators regardless of host OS.
	trimmed = strings.ReplaceAll(trimmed, "\\", "/")
	base := filepath.Base(trimmed)
	if base == "." || base == "/" || base == ".." {
		return "resume"
	}

	var b strings.Builder
	b.Grow(len(base))
	for _, r := range base {
		if unicode.IsControl(r) || r == '"' || r == '\'' || r == '/' || r == '\\' || r == ';' {
			continue
		}
		b.WriteRune(r)
	}

	cleaned := strings.TrimSpace(b.String())
	if cleaned == "" || cleaned == "." || cleaned == ".." {
		return "resume"
	}

	runes := []rune(cleaned)
	if len(runes) > 255 {
		cleaned = string(runes[:255])
	}
	return cleaned
}

// ValidateAndDetectResume inspects the actual file bytes (magic headers and DOCX OOXML structure)
// to allow ONLY valid PDF and DOCX files. Rejects .doc, .svg, .html, executables, and arbitrary ZIPs.
func ValidateAndDetectResume(data []byte, originalFilename string) (ext string, mimeType string, err error) {
	if len(data) == 0 {
		return "", "", ErrEmptyResumeFile
	}
	if len(data) > MaxResumeUploadBytes {
		return "", "", ErrResumeTooLarge
	}

	// 1. Validate PDF via magic header + http.DetectContentType
	if bytes.HasPrefix(data, []byte("%PDF-")) {
		sniff := data
		if len(sniff) > 512 {
			sniff = sniff[:512]
		}
		if http.DetectContentType(sniff) == MimePDF {
			return ".pdf", MimePDF, nil
		}
		return "", "", ErrUnsupportedResumeType
	}

	// 2. Validate DOCX: require .docx extension AND valid OOXML ZIP structure
	// containing both [Content_Types].xml and word/document.xml.
	lowerExt := strings.ToLower(filepath.Ext(SanitizeOriginalFilename(originalFilename)))
	if lowerExt == ".docx" && bytes.HasPrefix(data, []byte("PK\x03\x04")) {
		zr, zipErr := zip.NewReader(bytes.NewReader(data), int64(len(data)))
		if zipErr != nil {
			return "", "", ErrUnsupportedResumeType
		}
		if len(zr.File) == 0 || len(zr.File) > maxDocxZipEntries {
			return "", "", ErrUnsupportedResumeType
		}

		var totalUncompressed uint64
		hasContentTypes := false
		hasWordDocument := false

		for _, f := range zr.File {
			totalUncompressed += f.UncompressedSize64
			if totalUncompressed > maxDocxUncompressedSum {
				return "", "", ErrUnsupportedResumeType
			}
			switch f.Name {
			case "[Content_Types].xml":
				hasContentTypes = true
			case "word/document.xml":
				hasWordDocument = true
			}
		}

		if hasContentTypes && hasWordDocument {
			return ".docx", MimeDOCX, nil
		}
	}

	return "", "", ErrUnsupportedResumeType
}

// IsValidResumeFilename strictly checks that a filename matches <uuid>.(pdf|docx).
func IsValidResumeFilename(filename string) bool {
	if filename == "" || strings.ContainsAny(filename, `/\`) || strings.Contains(filename, "..") {
		return false
	}
	return resumeFilenameAllowlist.MatchString(filename)
}

// ResumeContentTypeFromFilename returns the canonical MIME type for a validated resume filename.
func ResumeContentTypeFromFilename(filename string) string {
	switch strings.ToLower(filepath.Ext(filename)) {
	case ".pdf":
		return MimePDF
	case ".docx":
		return MimeDOCX
	default:
		return "application/octet-stream"
	}
}

// ResolveResumePath resolves and confines a resume filename strictly inside <uploadDir>/resumes.
func ResolveResumePath(uploadDir, filename string) (string, error) {
	if !IsValidResumeFilename(filename) {
		return "", ErrInvalidResumeFilename
	}

	cleanRoot := strings.TrimSpace(uploadDir)
	if cleanRoot == "" {
		cleanRoot = defaultUploadDir
	}

	baseDir, err := filepath.Abs(filepath.Join(cleanRoot, resumesSubdir))
	if err != nil {
		return "", fmt.Errorf("failed to resolve resumes directory: %w", err)
	}

	targetPath, err := filepath.Abs(filepath.Join(baseDir, filename))
	if err != nil {
		return "", fmt.Errorf("failed to resolve resume file path: %w", err)
	}

	prefix := baseDir + string(os.PathSeparator)
	if !strings.HasPrefix(targetPath, prefix) {
		return "", ErrInvalidResumeFilename
	}

	return targetPath, nil
}

// SaveResume reads up to maxBytes+1 from r, validates PDF/DOCX content, creates <uploadDir>/resumes
// with restrictive permissions, and writes the file under a server-generated UUID filename.
func SaveResume(uploadDir string, r io.Reader, originalFilename string, maxBytes int64) (*StoredResumeFile, error) {
	if r == nil {
		return nil, ErrEmptyResumeFile
	}
	if maxBytes <= 0 || maxBytes > MaxResumeUploadBytes {
		maxBytes = MaxResumeUploadBytes
	}

	data, err := io.ReadAll(io.LimitReader(r, maxBytes+1))
	if err != nil {
		return nil, fmt.Errorf("failed to read resume stream: %w", err)
	}
	if len(data) == 0 {
		return nil, ErrEmptyResumeFile
	}
	if int64(len(data)) > maxBytes {
		return nil, ErrResumeTooLarge
	}

	sanitizedOriginal := SanitizeOriginalFilename(originalFilename)
	ext, mimeType, err := ValidateAndDetectResume(data, sanitizedOriginal)
	if err != nil {
		return nil, err
	}

	cleanRoot := strings.TrimSpace(uploadDir)
	if cleanRoot == "" {
		cleanRoot = defaultUploadDir
	}
	resumeDir := filepath.Join(cleanRoot, resumesSubdir)
	if err := os.MkdirAll(resumeDir, 0o750); err != nil {
		return nil, fmt.Errorf("failed to create private resumes directory: %w", err)
	}

	filename := uuid.NewString() + ext
	targetPath, err := ResolveResumePath(cleanRoot, filename)
	if err != nil {
		return nil, err
	}

	if err := os.WriteFile(targetPath, data, 0o640); err != nil {
		return nil, fmt.Errorf("failed to persist resume file: %w", err)
	}

	return &StoredResumeFile{
		Filename:     filename,
		OriginalName: sanitizedOriginal,
		ContentType:  mimeType,
		Size:         int64(len(data)),
		AbsolutePath: targetPath,
	}, nil
}
