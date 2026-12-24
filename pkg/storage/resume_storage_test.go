package storage

import (
	"archive/zip"
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func buildTestZip(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for name, content := range files {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatalf("failed to create zip entry %s: %v", name, err)
		}
		if _, err := w.Write([]byte(content)); err != nil {
			t.Fatalf("failed to write zip entry %s: %v", name, err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("failed to close zip writer: %v", err)
	}
	return buf.Bytes()
}

func TestValidateAndDetectResume_PDF(t *testing.T) {
	pdfBytes := []byte("%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n")
	ext, mimeType, err := ValidateAndDetectResume(pdfBytes, "cv.pdf")
	if err != nil {
		t.Fatalf("expected valid PDF to pass, got error: %v", err)
	}
	if ext != ".pdf" || mimeType != MimePDF {
		t.Fatalf("unexpected PDF detection result: ext=%q mime=%q", ext, mimeType)
	}
}

func TestValidateAndDetectResume_ValidDOCX(t *testing.T) {
	docxBytes := buildTestZip(t, map[string]string{
		"[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8"?><Types></Types>`,
		"word/document.xml":   `<?xml version="1.0" encoding="UTF-8"?><w:document></w:document>`,
	})

	ext, mimeType, err := ValidateAndDetectResume(docxBytes, "MyResume.DOCX")
	if err != nil {
		t.Fatalf("expected valid DOCX to pass, got error: %v", err)
	}
	if ext != ".docx" || mimeType != MimeDOCX {
		t.Fatalf("unexpected DOCX detection result: ext=%q mime=%q", ext, mimeType)
	}
}

func TestValidateAndDetectResume_RejectsSpoofedAndUnsafeFormats(t *testing.T) {
	plainZip := buildTestZip(t, map[string]string{
		"payload.txt": "not a word document",
	})
	partialDocx := buildTestZip(t, map[string]string{
		"[Content_Types].xml": "<Types/>",
	})

	cases := []struct {
		name     string
		filename string
		data     []byte
		wantErr  error
	}{
		{
			name:     "empty file",
			filename: "empty.pdf",
			data:     []byte{},
			wantErr:  ErrEmptyResumeFile,
		},
		{
			name:     "plain zip disguised as docx",
			filename: "fake.docx",
			data:     plainZip,
			wantErr:  ErrUnsupportedResumeType,
		},
		{
			name:     "zip missing word/document.xml",
			filename: "incomplete.docx",
			data:     partialDocx,
			wantErr:  ErrUnsupportedResumeType,
		},
		{
			name:     "valid docx with wrong extension",
			filename: "archive.zip",
			data: buildTestZip(t, map[string]string{
				"[Content_Types].xml": "<Types/>",
				"word/document.xml":   "<w:document/>",
			}),
			wantErr: ErrUnsupportedResumeType,
		},
		{
			name:     "svg script payload renamed to pdf",
			filename: "xss.pdf",
			data:     []byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`),
			wantErr:  ErrUnsupportedResumeType,
		},
		{
			name:     "html document renamed to docx",
			filename: "page.docx",
			data:     []byte(`<!DOCTYPE html><html><body><script>alert(1)</script></body></html>`),
			wantErr:  ErrUnsupportedResumeType,
		},
		{
			name:     "legacy binary doc header rejected",
			filename: "legacy.doc",
			data:     []byte{0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1},
			wantErr:  ErrUnsupportedResumeType,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, _, err := ValidateAndDetectResume(tc.data, tc.filename)
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("expected %v, got %v", tc.wantErr, err)
			}
		})
	}
}

func TestSaveResume_PersistsPrivatelyAndEnforcesSizeLimit(t *testing.T) {
	tmpDir := t.TempDir()
	pdfBytes := []byte("%PDF-1.7\n%KadCoda Resume Test\n%%EOF\n")

	stored, err := SaveResume(tmpDir, bytes.NewReader(pdfBytes), `..\..\evil/"cv.pdf`, MaxResumeUploadBytes)
	if err != nil {
		t.Fatalf("SaveResume failed: %v", err)
	}

	if !IsValidResumeFilename(stored.Filename) {
		t.Fatalf("generated filename %q does not match UUID allowlist", stored.Filename)
	}
	if strings.ContainsAny(stored.OriginalName, `/\"`) {
		t.Fatalf("original filename was not sanitized: %q", stored.OriginalName)
	}
	if stored.ContentType != MimePDF {
		t.Fatalf("expected MIME %q, got %q", MimePDF, stored.ContentType)
	}
	if stored.Size != int64(len(pdfBytes)) {
		t.Fatalf("expected size %d, got %d", len(pdfBytes), stored.Size)
	}

	expectedDir := filepath.Join(tmpDir, resumesSubdir)
	if !strings.HasPrefix(stored.AbsolutePath, expectedDir+string(os.PathSeparator)) {
		t.Fatalf("stored path %q is not confined inside %q", stored.AbsolutePath, expectedDir)
	}

	readBack, err := os.ReadFile(stored.AbsolutePath)
	if err != nil {
		t.Fatalf("failed to read back stored resume: %v", err)
	}
	if !bytes.Equal(readBack, pdfBytes) {
		t.Fatalf("stored bytes mismatch")
	}

	oversized := bytes.Repeat([]byte("A"), MaxResumeUploadBytes+10)
	copy(oversized, []byte("%PDF-1.7\n"))
	if _, err := SaveResume(tmpDir, bytes.NewReader(oversized), "big.pdf", MaxResumeUploadBytes); !errors.Is(err, ErrResumeTooLarge) {
		t.Fatalf("expected ErrResumeTooLarge for >5MB file, got %v", err)
	}
}

func TestResolveResumePath_AllowlistAndTraversalRejection(t *testing.T) {
	tmpDir := t.TempDir()

	validUUIDPDF := "123e4567-e89b-12d3-a456-426614174000.pdf"
	validUUIDDOCX := "123e4567-e89b-12d3-a456-426614174000.docx"

	if p, err := ResolveResumePath(tmpDir, validUUIDPDF); err != nil || !strings.HasSuffix(p, validUUIDPDF) {
		t.Fatalf("expected valid UUID pdf to resolve, got path=%q err=%v", p, err)
	}
	if p, err := ResolveResumePath(tmpDir, validUUIDDOCX); err != nil || !strings.HasSuffix(p, validUUIDDOCX) {
		t.Fatalf("expected valid UUID docx to resolve, got path=%q err=%v", p, err)
	}

	invalidNames := []string{
		"",
		"../123e4567-e89b-12d3-a456-426614174000.pdf",
		`..\123e4567-e89b-12d3-a456-426614174000.pdf`,
		"123e4567-e89b-12d3-a456-426614174000.png",
		"123e4567-e89b-12d3-a456-426614174000.svg",
		"123e4567-e89b-12d3-a456-426614174000.doc",
		"resume.pdf",
		"/etc/passwd",
		"subdir/123e4567-e89b-12d3-a456-426614174000.pdf",
	}

	for _, name := range invalidNames {
		if _, err := ResolveResumePath(tmpDir, name); !errors.Is(err, ErrInvalidResumeFilename) {
			t.Fatalf("expected ErrInvalidResumeFilename for %q, got %v", name, err)
		}
	}
}
