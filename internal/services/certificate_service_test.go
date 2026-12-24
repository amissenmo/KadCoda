package services_test

import (
	"bytes"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"kadcoda-backend/internal/models/dto"
	"kadcoda-backend/internal/services"
	"kadcoda-backend/pkg/storage"
)

func strPtr(v string) *string {
	return &v
}

func TestGenerateCredentialID(t *testing.T) {
	pattern := regexp.MustCompile(`^KC-\d{4}-[0-9A-F]{8}$`)
	seen := make(map[string]struct{}, 50)

	for i := 0; i < 50; i++ {
		id, err := services.GenerateCredentialID(2026)
		require.NoError(t, err)
		assert.True(t, pattern.MatchString(id), "expected credential ID %q to match %s", id, pattern.String())
		assert.True(t, strings.HasPrefix(id, "KC-2026-"))

		_, duplicate := seen[id]
		assert.False(t, duplicate, "generated duplicate credential ID %q", id)
		seen[id] = struct{}{}
	}

	// Default year fallback when year <= 0
	fallbackID, err := services.GenerateCredentialID(0)
	require.NoError(t, err)
	assert.True(t, pattern.MatchString(fallbackID))
}

func TestComputeVerificationHash(t *testing.T) {
	userID := uuid.MustParse("11111111-1111-1111-1111-111111111111")
	courseID := uuid.MustParse("22222222-2222-2222-2222-222222222222")
	issueDate := time.Date(2026, 5, 14, 10, 30, 0, 123456000, time.UTC)
	hexPattern := regexp.MustCompile(`^[0-9a-f]{64}$`)

	baseHash := services.ComputeVerificationHash("KC-2026-ABCDEF12", userID, courseID, issueDate, "test-secret")
	assert.True(t, hexPattern.MatchString(baseHash), "expected 64-char lowercase hex hash, got %q", baseHash)

	// Deterministic with identical inputs (even across equivalent timezones)
	tehranLoc := time.FixedZone("IRST", 3*3600+30*60)
	sameHash := services.ComputeVerificationHash("  KC-2026-ABCDEF12  ", userID, courseID, issueDate.In(tehranLoc), "test-secret")
	assert.Equal(t, baseHash, sameHash)

	// Sensitive to every field and secret
	cases := []struct {
		name string
		hash string
	}{
		{
			name: "different credential ID",
			hash: services.ComputeVerificationHash("KC-2026-ABCDEF13", userID, courseID, issueDate, "test-secret"),
		},
		{
			name: "different user ID",
			hash: services.ComputeVerificationHash("KC-2026-ABCDEF12", uuid.MustParse("33333333-3333-3333-3333-333333333333"), courseID, issueDate, "test-secret"),
		},
		{
			name: "different course ID",
			hash: services.ComputeVerificationHash("KC-2026-ABCDEF12", userID, uuid.MustParse("44444444-4444-4444-4444-444444444444"), issueDate, "test-secret"),
		},
		{
			name: "different issue date",
			hash: services.ComputeVerificationHash("KC-2026-ABCDEF12", userID, courseID, issueDate.Add(time.Second), "test-secret"),
		},
		{
			name: "different secret",
			hash: services.ComputeVerificationHash("KC-2026-ABCDEF12", userID, courseID, issueDate, "another-secret"),
		},
		{
			name: "empty secret falls back to SHA-256",
			hash: services.ComputeVerificationHash("KC-2026-ABCDEF12", userID, courseID, issueDate, ""),
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			assert.True(t, hexPattern.MatchString(tc.hash))
			assert.NotEqual(t, baseHash, tc.hash)
		})
	}
}

func TestMaskNationalCode(t *testing.T) {
	cases := []struct {
		name     string
		input    *string
		expected *string
	}{
		{
			name:     "nil input",
			input:    nil,
			expected: nil,
		},
		{
			name:     "empty string",
			input:    strPtr(""),
			expected: nil,
		},
		{
			name:     "whitespace only",
			input:    strPtr("   "),
			expected: nil,
		},
		{
			name:     "standard 10-digit Iranian national code",
			input:    strPtr("4321567890"),
			expected: strPtr("432****890"),
		},
		{
			name:     "10-digit code with surrounding spaces",
			input:    strPtr(" 0012345678 "),
			expected: strPtr("001****678"),
		},
		{
			name:     "7-digit boundary",
			input:    strPtr("1234567"),
			expected: strPtr("123*567"),
		},
		{
			name:     "short 5-char code",
			input:    strPtr("12345"),
			expected: strPtr("1***5"),
		},
		{
			name:     "short 3-char code",
			input:    strPtr("123"),
			expected: strPtr("1*3"),
		},
		{
			name:     "2-char code fully masked",
			input:    strPtr("12"),
			expected: strPtr("**"),
		},
		{
			name:     "1-char code fully masked",
			input:    strPtr("9"),
			expected: strPtr("*"),
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := services.MaskNationalCode(tc.input)
			if tc.expected == nil {
				assert.Nil(t, got)
				return
			}
			require.NotNil(t, got)
			assert.Equal(t, *tc.expected, *got)
		})
	}
}

func TestValidateCertificateSignatures(t *testing.T) {
	validSigPath := "/uploads/signatures/550e8400-e29b-41d4-a716-446655440000.png"

	t.Run("accepts safe root-relative and https URLs and auto-generates missing IDs", func(t *testing.T) {
		input := []dto.CertificateSignature{
			{ID: "", Name: "  دکتر محمد رضایی  ", Src: " " + validSigPath + " "},
			{ID: "sig-2", Name: "مدیر آموزش", Src: "https://cdn.kadcoda.ir/signatures/director.png"},
		}
		got, err := services.ValidateCertificateSignatures(input)
		require.NoError(t, err)
		require.Len(t, got, 2)

		_, parseErr := uuid.Parse(got[0].ID)
		assert.NoError(t, parseErr, "expected missing signature ID to be auto-populated with a valid UUID")
		assert.Equal(t, "دکتر محمد رضایی", got[0].Name)
		assert.Equal(t, validSigPath, got[0].Src)
		assert.Equal(t, "sig-2", got[1].ID)
		assert.Equal(t, "https://cdn.kadcoda.ir/signatures/director.png", got[1].Src)
	})

	t.Run("accepts empty slice", func(t *testing.T) {
		got, err := services.ValidateCertificateSignatures([]dto.CertificateSignature{})
		require.NoError(t, err)
		assert.Empty(t, got)
	})

	invalidCases := []struct {
		name  string
		input []dto.CertificateSignature
	}{
		{
			name: "rejects data URI base64 payload",
			input: []dto.CertificateSignature{
				{Name: "Instructor", Src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB"},
			},
		},
		{
			name: "rejects javascript URI",
			input: []dto.CertificateSignature{
				{Name: "Instructor", Src: "javascript:alert(1)"},
			},
		},
		{
			name: "rejects protocol-relative URL",
			input: []dto.CertificateSignature{
				{Name: "Instructor", Src: "//evil.example.com/sig.png"},
			},
		},
		{
			name: "rejects empty name",
			input: []dto.CertificateSignature{
				{Name: "   ", Src: validSigPath},
			},
		},
		{
			name: "rejects name exceeding 100 runes",
			input: []dto.CertificateSignature{
				{Name: strings.Repeat("ا", 101), Src: validSigPath},
			},
		},
		{
			name: "rejects more than 6 signatures",
			input: []dto.CertificateSignature{
				{Name: "S1", Src: validSigPath},
				{Name: "S2", Src: validSigPath},
				{Name: "S3", Src: validSigPath},
				{Name: "S4", Src: validSigPath},
				{Name: "S5", Src: validSigPath},
				{Name: "S6", Src: validSigPath},
				{Name: "S7", Src: validSigPath},
			},
		},
	}

	for _, tc := range invalidCases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := services.ValidateCertificateSignatures(tc.input)
			require.Error(t, err)
			assert.ErrorIs(t, err, services.ErrInvalidSignature)
		})
	}
}

func TestSignatureStorageValidation(t *testing.T) {
	filenameCases := []struct {
		name     string
		filename string
		valid    bool
	}{
		{name: "valid uuid png", filename: "550e8400-e29b-41d4-a716-446655440000.png", valid: true},
		{name: "valid uuid jpg", filename: "550e8400-e29b-41d4-a716-446655440000.jpg", valid: true},
		{name: "valid uuid webp", filename: "550e8400-e29b-41d4-a716-446655440000.webp", valid: true},
		{name: "rejects svg extension", filename: "550e8400-e29b-41d4-a716-446655440000.svg", valid: false},
		{name: "rejects html extension", filename: "550e8400-e29b-41d4-a716-446655440000.html", valid: false},
		{name: "rejects path traversal", filename: "../secret.png", valid: false},
		{name: "rejects nested path", filename: "nested/550e8400-e29b-41d4-a716-446655440000.png", valid: false},
		{name: "rejects absolute path", filename: "/etc/passwd", valid: false},
		{name: "rejects arbitrary filename", filename: "signature.png", valid: false},
		{name: "rejects empty string", filename: "", valid: false},
	}

	for _, tc := range filenameCases {
		t.Run("filename/"+tc.name, func(t *testing.T) {
			assert.Equal(t, tc.valid, storage.IsValidSignatureFilename(tc.filename))
		})
	}

	pngBytes := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0x00, 0x00, 0x00, 0x0d, 'I', 'H', 'D', 'R'}
	jpegBytes := []byte{0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 'J', 'F', 'I', 'F', 0x00, 0x01}
	webpBytes := []byte{'R', 'I', 'F', 'F', 0x24, 0x00, 0x00, 0x00, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '}

	mimeCases := []struct {
		name         string
		data         []byte
		expectedMIME string
		expectedExt  string
		expectedOK   bool
	}{
		{name: "accepts PNG magic bytes", data: pngBytes, expectedMIME: "image/png", expectedExt: ".png", expectedOK: true},
		{name: "accepts JPEG magic bytes", data: jpegBytes, expectedMIME: "image/jpeg", expectedExt: ".jpg", expectedOK: true},
		{name: "accepts WebP magic bytes", data: webpBytes, expectedMIME: "image/webp", expectedExt: ".webp", expectedOK: true},
		{name: "rejects SVG markup", data: []byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`), expectedOK: false},
		{name: "rejects HTML document", data: []byte(`<!DOCTYPE html><html><body>xss</body></html>`), expectedOK: false},
		{name: "rejects empty bytes", data: []byte{}, expectedOK: false},
	}

	for _, tc := range mimeCases {
		t.Run("mime/"+tc.name, func(t *testing.T) {
			mimeType, ext, ok := storage.DetectSignatureImageMIME(tc.data)
			assert.Equal(t, tc.expectedOK, ok)
			if tc.expectedOK {
				assert.Equal(t, tc.expectedMIME, mimeType)
				assert.Equal(t, tc.expectedExt, ext)
			}
		})
	}

	t.Run("SaveSignatureImage persists valid PNG and rejects unsafe or oversized payloads", func(t *testing.T) {
		tmpDir := t.TempDir()

		stored, err := storage.SaveSignatureImage(tmpDir, pngBytes)
		require.NoError(t, err)
		assert.True(t, strings.HasPrefix(stored.URL, "/uploads/signatures/"))
		assert.True(t, storage.IsValidSignatureFilename(stored.Filename))
		assert.Equal(t, "image/png", stored.ContentType)
		assert.Equal(t, int64(len(pngBytes)), stored.Size)

		resolved, err := storage.ResolveSignatureFilePath(tmpDir, stored.Filename)
		require.NoError(t, err)
		assert.True(t, strings.HasPrefix(resolved, filepath.Join(tmpDir, "signatures")+string(os.PathSeparator)))

		diskBytes, err := os.ReadFile(resolved)
		require.NoError(t, err)
		assert.Equal(t, pngBytes, diskBytes)

		// Reject SVG
		_, err = storage.SaveSignatureImage(tmpDir, []byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`))
		assert.ErrorIs(t, err, storage.ErrUnsupportedImageMIME)

		// Reject >2 MB file
		oversized := append(bytes.Clone(pngBytes), make([]byte, storage.MaxSignatureUploadBytes)...)
		_, err = storage.SaveSignatureImage(tmpDir, oversized)
		assert.ErrorIs(t, err, storage.ErrUploadFileTooLarge)
	})
}
