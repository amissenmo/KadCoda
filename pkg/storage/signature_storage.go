package storage

import (
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/google/uuid"
)

const (
	// MaxSignatureUploadBytes enforces a strict 2 MB limit on uploaded signature images.
	MaxSignatureUploadBytes = 2 << 20
	defaultUploadDir        = "./uploads"
	signaturesSubdir        = "signatures"
)

var (
	ErrEmptyUploadFile         = errors.New("uploaded file is empty")
	ErrUploadFileTooLarge      = errors.New("uploaded file exceeds the 2 MB limit")
	ErrUnsupportedImageMIME    = errors.New("only PNG, JPEG, and WebP images are allowed")
	ErrInvalidSignatureName    = errors.New("invalid signature filename")
	signatureFilenameAllowlist = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(png|jpg|webp)$`)
)

// StoredSignatureFile describes a safely persisted signature image.
type StoredSignatureFile struct {
	URL         string `json:"url"`
	Filename    string `json:"filename"`
	ContentType string `json:"content_type"`
	Size        int64  `json:"size"`
}

// ResolveUploadDir returns UPLOAD_DIR from the environment, defaulting to "./uploads".
func ResolveUploadDir() string {
	dir := strings.TrimSpace(os.Getenv("UPLOAD_DIR"))
	if dir == "" {
		return defaultUploadDir
	}
	return filepath.Clean(dir)
}

// DetectSignatureImageMIME inspects the first 512 bytes of a file via http.DetectContentType
// and allows only PNG, JPEG, and WebP image formats (explicitly rejecting SVG, HTML, and binaries).
func DetectSignatureImageMIME(data []byte) (mimeType string, ext string, ok bool) {
	if len(data) == 0 {
		return "", "", false
	}
	sniff := data
	if len(sniff) > 512 {
		sniff = sniff[:512]
	}
	detected := http.DetectContentType(sniff)
	switch detected {
	case "image/png":
		return "image/png", ".png", true
	case "image/jpeg":
		return "image/jpeg", ".jpg", true
	case "image/webp":
		return "image/webp", ".webp", true
	default:
		return detected, "", false
	}
}

// IsValidSignatureFilename validates that a filename is strictly a UUID with a .png, .jpg, or .webp extension.
func IsValidSignatureFilename(filename string) bool {
	if filename == "" || strings.ContainsAny(filename, `/\`) || strings.Contains(filename, "..") {
		return false
	}
	return signatureFilenameAllowlist.MatchString(filename)
}

// ResolveSignatureFilePath resolves and confines a signature filename strictly inside <uploadDir>/signatures.
func ResolveSignatureFilePath(uploadDir, filename string) (string, error) {
	if !IsValidSignatureFilename(filename) {
		return "", ErrInvalidSignatureName
	}

	cleanRoot := strings.TrimSpace(uploadDir)
	if cleanRoot == "" {
		cleanRoot = defaultUploadDir
	}

	baseDir, err := filepath.Abs(filepath.Join(cleanRoot, signaturesSubdir))
	if err != nil {
		return "", fmt.Errorf("failed to resolve signatures directory: %w", err)
	}

	targetPath, err := filepath.Abs(filepath.Join(baseDir, filename))
	if err != nil {
		return "", fmt.Errorf("failed to resolve signature path: %w", err)
	}

	prefix := baseDir + string(os.PathSeparator)
	if !strings.HasPrefix(targetPath, prefix) {
		return "", ErrInvalidSignatureName
	}

	return targetPath, nil
}

// SaveSignatureImage validates MIME type and size, creates <uploadDir>/signatures if needed,
// and saves the bytes under a server-generated UUID filename.
func SaveSignatureImage(uploadDir string, data []byte) (*StoredSignatureFile, error) {
	if len(data) == 0 {
		return nil, ErrEmptyUploadFile
	}
	if len(data) > MaxSignatureUploadBytes {
		return nil, ErrUploadFileTooLarge
	}

	mimeType, ext, ok := DetectSignatureImageMIME(data)
	if !ok {
		return nil, ErrUnsupportedImageMIME
	}

	cleanRoot := strings.TrimSpace(uploadDir)
	if cleanRoot == "" {
		cleanRoot = defaultUploadDir
	}
	sigDir := filepath.Join(cleanRoot, signaturesSubdir)
	if err := os.MkdirAll(sigDir, 0o755); err != nil {
		return nil, fmt.Errorf("failed to create signatures upload directory: %w", err)
	}

	filename := uuid.NewString() + ext
	targetPath, err := ResolveSignatureFilePath(cleanRoot, filename)
	if err != nil {
		return nil, err
	}

	if err := os.WriteFile(targetPath, data, 0o644); err != nil {
		return nil, fmt.Errorf("failed to write signature file: %w", err)
	}

	return &StoredSignatureFile{
		URL:         "/uploads/signatures/" + filename,
		Filename:    filename,
		ContentType: mimeType,
		Size:        int64(len(data)),
	}, nil
}
