package services

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
	"gorm.io/datatypes"
	"gorm.io/gorm"

	"kadcoda-backend/internal/models"
	"kadcoda-backend/internal/models/dto"
	"kadcoda-backend/pkg/middleware"
)

const (
	maxCertificateSignatures = 6
	maxSignatureNameRunes    = 100
	credentialIDRetries      = 3
)

var (
	ErrEnrollmentNotFound     = errors.New("student enrollment not found for this course")
	ErrEnrollmentNotCompleted = errors.New("student has not completed this course yet")
	ErrCertificateNotFound    = errors.New("certificate not found")
	ErrInvalidSignature       = errors.New("invalid certificate signature entry")
)

// CertificateService encapsulates course roster inspection, completion toggling, certificate issuance, and verification.
type CertificateService struct {
	db    *gorm.DB
	redis *redis.Client
}

// NewCertificateService constructs a new CertificateService with an optional Redis client for cache invalidation.
func NewCertificateService(db *gorm.DB, redisClients ...*redis.Client) *CertificateService {
	var redisClient *redis.Client
	if len(redisClients) > 0 {
		redisClient = redisClients[0]
	}
	return &CertificateService{
		db:    db,
		redis: redisClient,
	}
}

func (s *CertificateService) invalidateCertificateCache(ctx context.Context) {
	if s.redis == nil {
		return
	}
	if err := middleware.InvalidateHTTPCache(ctx, s.redis, "cache:http:*"); err != nil {
		log.Printf("[CACHE WARNING] Failed to invalidate certificate HTTP cache in Redis: %v", err)
	}
}

// GenerateCredentialID produces a non-guessable credential identifier formatted as KC-<YYYY>-<8 UPPERCASE HEX>.
func GenerateCredentialID(year int) (string, error) {
	if year <= 0 {
		year = time.Now().UTC().Year()
	}
	buf := make([]byte, 4)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("failed to generate random credential bytes: %w", err)
	}
	return fmt.Sprintf("KC-%04d-%s", year, strings.ToUpper(hex.EncodeToString(buf))), nil
}

// ComputeVerificationHash computes a deterministic SHA-256 (HMAC-SHA256 when secret is set) digest
// binding credential_id, user_id, course_id, and issue_date.
func ComputeVerificationHash(credentialID string, userID, courseID uuid.UUID, issueDate time.Time, secret string) string {
	payload := fmt.Sprintf(
		"%s|%s|%s|%s",
		strings.TrimSpace(credentialID),
		userID.String(),
		courseID.String(),
		issueDate.UTC().Format(time.RFC3339Nano),
	)
	trimmedSecret := strings.TrimSpace(secret)
	if trimmedSecret != "" {
		mac := hmac.New(sha256.New, []byte(trimmedSecret))
		_, _ = mac.Write([]byte(payload))
		return hex.EncodeToString(mac.Sum(nil))
	}
	sum := sha256.Sum256([]byte(payload))
	return hex.EncodeToString(sum[:])
}

// MaskNationalCode masks an Iranian national code for public verification display (e.g., "432****890").
func MaskNationalCode(code *string) *string {
	if code == nil {
		return nil
	}
	trimmed := strings.TrimSpace(*code)
	if trimmed == "" {
		return nil
	}
	runes := []rune(trimmed)
	n := len(runes)
	var masked string
	switch {
	case n >= 7:
		masked = string(runes[:3]) + strings.Repeat("*", n-6) + string(runes[n-3:])
	case n >= 3:
		masked = string(runes[:1]) + strings.Repeat("*", n-2) + string(runes[n-1:])
	default:
		masked = strings.Repeat("*", n)
	}
	return &masked
}

// ValidateCertificateSignatures validates and normalizes incoming certificate signature entries.
// Explicitly rejects empty names, oversized lists, and unsafe URLs (such as data: or javascript:).
func ValidateCertificateSignatures(signatures []dto.CertificateSignature) ([]dto.CertificateSignature, error) {
	if len(signatures) > maxCertificateSignatures {
		return nil, fmt.Errorf("%w: maximum %d signatures allowed", ErrInvalidSignature, maxCertificateSignatures)
	}

	normalized := make([]dto.CertificateSignature, 0, len(signatures))
	for _, sig := range signatures {
		name := strings.TrimSpace(sig.Name)
		if name == "" || len([]rune(name)) > maxSignatureNameRunes {
			return nil, fmt.Errorf("%w: signature name must be between 1 and %d characters", ErrInvalidSignature, maxSignatureNameRunes)
		}

		src := strings.TrimSpace(sig.Src)
		if src == "" || !dto.IsSafeMediaURL(src) {
			return nil, fmt.Errorf("%w: signature image src must be a safe http(s) URL or root-relative path", ErrInvalidSignature)
		}

		id := strings.TrimSpace(sig.ID)
		if id == "" {
			id = uuid.NewString()
		}

		normalized = append(normalized, dto.CertificateSignature{
			ID:   id,
			Name: name,
			Src:  src,
		})
	}

	return normalized, nil
}

// ListCourseStudents returns all students enrolled in a course along with completion and certificate issuance status.
func (s *CertificateService) ListCourseStudents(ctx context.Context, courseID uuid.UUID) (*dto.CourseStudentsResponse, error) {
	var course models.Course
	if err := s.db.WithContext(ctx).
		Preload("Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name")
		}).
		First(&course, "id = ?", courseID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCourseNotFound
		}
		return nil, fmt.Errorf("failed to load course for roster: %w", err)
	}

	var enrollments []models.Enrollment
	if err := s.db.WithContext(ctx).
		Preload("User", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "national_code", "email", "gender")
		}).
		Where("course_id = ?", courseID).
		Order("enrolled_at DESC").
		Find(&enrollments).Error; err != nil {
		return nil, fmt.Errorf("failed to list course enrollments: %w", err)
	}

	var certs []models.Certificate
	if err := s.db.WithContext(ctx).
		Where("course_id = ?", courseID).
		Find(&certs).Error; err != nil {
		return nil, fmt.Errorf("failed to load course certificates: %w", err)
	}

	certByUser := make(map[uuid.UUID]models.Certificate, len(certs))
	for _, cert := range certs {
		certByUser[cert.UserID] = cert
	}

	items := make([]dto.CourseStudentItem, 0, len(enrollments))
	for _, enr := range enrollments {
		item := dto.CourseStudentItem{
			StudentID:  enr.UserID,
			EnrolledAt: enr.EnrolledAt.UTC().Format(time.RFC3339),
			Completed:  enr.IsCompleted,
		}
		if enr.CompletedAt != nil {
			formatted := enr.CompletedAt.UTC().Format(time.RFC3339)
			item.CompletedAt = &formatted
		}
		if enr.User != nil {
			item.FullName = enr.User.FullName
			item.EnglishName = enr.User.EnglishName
			item.NationalCode = enr.User.NationalCode
			item.Email = enr.User.Email
			item.Gender = enr.User.Gender
		}
		if cert, issued := certByUser[enr.UserID]; issued {
			credID := cert.CredentialID
			item.CertificateIssued = true
			item.CredentialID = &credID
		}
		items = append(items, item)
	}

	return &dto.CourseStudentsResponse{
		Course: mapCourseSummary(&course),
		Items:  items,
		Total:  int64(len(items)),
	}, nil
}

// UpdateEnrollmentCompletion updates a student's completion flag and completed_at timestamp for a course.
func (s *CertificateService) UpdateEnrollmentCompletion(ctx context.Context, courseID, studentID uuid.UUID, completed bool) error {
	var enrollment models.Enrollment
	if err := s.db.WithContext(ctx).
		Where("course_id = ? AND user_id = ?", courseID, studentID).
		First(&enrollment).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return ErrEnrollmentNotFound
		}
		return fmt.Errorf("failed to find student enrollment: %w", err)
	}

	updates := map[string]any{
		"is_completed": completed,
	}
	if completed {
		now := time.Now().UTC()
		updates["completed_at"] = &now
		if enrollment.ProgressPercent < 100 {
			updates["progress_percent"] = 100
		}
	} else {
		updates["completed_at"] = nil
	}

	if err := s.db.WithContext(ctx).
		Model(&models.Enrollment{}).
		Where("id = ?", enrollment.ID).
		Updates(updates).Error; err != nil {
		return fmt.Errorf("failed to update enrollment completion: %w", err)
	}

	return nil
}

// GetAdminCertificateDetail returns student, course, completion status, and existing certificate (if any) for the admin builder.
func (s *CertificateService) GetAdminCertificateDetail(ctx context.Context, courseID, studentID uuid.UUID) (*dto.AdminCertificateDetailResponse, error) {
	var course models.Course
	if err := s.db.WithContext(ctx).
		Preload("Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name")
		}).
		First(&course, "id = ?", courseID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCourseNotFound
		}
		return nil, fmt.Errorf("failed to load course for certificate detail: %w", err)
	}

	var enrollment models.Enrollment
	if err := s.db.WithContext(ctx).
		Preload("User", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "national_code", "email", "gender")
		}).
		Where("course_id = ? AND user_id = ?", courseID, studentID).
		First(&enrollment).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrEnrollmentNotFound
		}
		return nil, fmt.Errorf("failed to load enrollment for certificate detail: %w", err)
	}

	studentSummary := mapStudentSummary(enrollment.User, studentID, true)
	courseSummary := mapCourseSummary(&course)

	detail := &dto.AdminCertificateDetailResponse{
		Completed:         enrollment.IsCompleted,
		CertificateIssued: false,
		Student:           studentSummary,
		Course:            courseSummary,
		Certificate:       nil,
	}
	if enrollment.CompletedAt != nil {
		formatted := enrollment.CompletedAt.UTC().Format(time.RFC3339)
		detail.CompletedAt = &formatted
	}

	var cert models.Certificate
	err := s.db.WithContext(ctx).
		Where("course_id = ? AND user_id = ?", courseID, studentID).
		First(&cert).Error
	if err == nil {
		cert.User = enrollment.User
		cert.Course = &course
		mapped := mapCertificateResponse(&cert, true)
		detail.CertificateIssued = true
		detail.Certificate = &mapped
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("failed to load certificate record: %w", err)
	}

	return detail, nil
}

// IssueOrUpdateCertificate creates a verifiable certificate for a completed enrollment,
// or updates Grade and Signatures if a certificate has already been issued for (studentID, courseID).
func (s *CertificateService) IssueOrUpdateCertificate(
	ctx context.Context,
	courseID, studentID uuid.UUID,
	req dto.IssueCertificateRequest,
) (*dto.CertificateResponse, bool, error) {
	normalizedSigs, err := ValidateCertificateSignatures(req.Signatures)
	if err != nil {
		return nil, false, err
	}

	sigJSON, err := marshalSignaturesJSON(normalizedSigs)
	if err != nil {
		return nil, false, err
	}

	var grade *string
	if req.Grade != nil {
		if trimmed := strings.TrimSpace(*req.Grade); trimmed != "" {
			grade = &trimmed
		}
	}

	var certID uuid.UUID
	var created bool

	txErr := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var enrollment models.Enrollment
		if err := tx.Where("course_id = ? AND user_id = ?", courseID, studentID).First(&enrollment).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrEnrollmentNotFound
			}
			return fmt.Errorf("failed to verify enrollment: %w", err)
		}

		if !enrollment.IsCompleted {
			return ErrEnrollmentNotCompleted
		}

		var existing models.Certificate
		findErr := tx.Where("course_id = ? AND user_id = ?", courseID, studentID).First(&existing).Error
		if findErr == nil {
			if req.Grade != nil {
				existing.Grade = grade
			}
			if req.Signatures != nil {
				existing.Signatures = sigJSON
			}
			if err := tx.Save(&existing).Error; err != nil {
				return fmt.Errorf("failed to update existing certificate: %w", err)
			}
			certID = existing.ID
			created = false
			return nil
		}
		if !errors.Is(findErr, gorm.ErrRecordNotFound) {
			return fmt.Errorf("failed to query existing certificate: %w", findErr)
		}

		issueDate := time.Now().UTC()
		secret := os.Getenv("JWT_SECRET")

		var createErr error
		for attempt := 0; attempt < credentialIDRetries; attempt++ {
			credID, genErr := GenerateCredentialID(issueDate.Year())
			if genErr != nil {
				return genErr
			}

			var collisionCount int64
			if err := tx.Model(&models.Certificate{}).Where("credential_id = ?", credID).Count(&collisionCount).Error; err != nil {
				return fmt.Errorf("failed to check credential_id uniqueness: %w", err)
			}
			if collisionCount > 0 {
				continue
			}

			verificationHash := ComputeVerificationHash(credID, studentID, courseID, issueDate, secret)
			newCert := models.Certificate{
				UserID:           studentID,
				CourseID:         courseID,
				CredentialID:     credID,
				IssueDate:        issueDate,
				Grade:            grade,
				Signatures:       sigJSON,
				PDFURL:           "/certificate/" + credID,
				VerificationHash: verificationHash,
			}

			if createErr = tx.Create(&newCert).Error; createErr == nil {
				certID = newCert.ID
				created = true
				return nil
			}
		}

		if createErr != nil {
			return fmt.Errorf("failed to create certificate: %w", createErr)
		}
		return fmt.Errorf("failed to allocate unique credential_id after %d attempts", credentialIDRetries)
	})
	if txErr != nil {
		return nil, false, txErr
	}

	s.invalidateCertificateCache(ctx)

	var saved models.Certificate
	if err := s.db.WithContext(ctx).
		Preload("User", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "national_code", "email", "gender")
		}).
		Preload("Course").
		Preload("Course.Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name")
		}).
		First(&saved, "id = ?", certID).Error; err != nil {
		return nil, created, fmt.Errorf("failed to reload saved certificate: %w", err)
	}

	resp := mapCertificateResponse(&saved, true)
	return &resp, created, nil
}

// ListMyCertificates returns all certificates issued to the authenticated student ordered by newest issue_date first.
func (s *CertificateService) ListMyCertificates(ctx context.Context, userID uuid.UUID) ([]dto.CertificateResponse, error) {
	var certs []models.Certificate
	if err := s.db.WithContext(ctx).
		Preload("User", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "national_code", "email", "gender")
		}).
		Preload("Course").
		Preload("Course.Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name")
		}).
		Where("user_id = ?", userID).
		Order("issue_date DESC").
		Find(&certs).Error; err != nil {
		return nil, fmt.Errorf("failed to fetch user certificates: %w", err)
	}

	results := make([]dto.CertificateResponse, 0, len(certs))
	for i := range certs {
		results = append(results, mapCertificateResponse(&certs[i], true))
	}

	return results, nil
}

// GetPublicCertificate returns a privacy-safe certificate verification payload by credential_id.
// Never exposes password_hash, mobile, or email, and masks national_code.
func (s *CertificateService) GetPublicCertificate(ctx context.Context, credentialID string) (*dto.CertificateResponse, error) {
	normalized := strings.ToUpper(strings.TrimSpace(credentialID))
	if normalized == "" || len(normalized) > 100 {
		return nil, ErrCertificateNotFound
	}

	var cert models.Certificate
	err := s.db.WithContext(ctx).
		Preload("User", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "gender", "national_code")
		}).
		Preload("Course").
		Preload("Course.Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name")
		}).
		Where("UPPER(credential_id) = ?", normalized).
		First(&cert).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCertificateNotFound
		}
		return nil, fmt.Errorf("failed to fetch public certificate: %w", err)
	}

	resp := mapCertificateResponse(&cert, false)
	return &resp, nil
}

func mapCourseSummary(course *models.Course) dto.CertificateCourseSummary {
	if course == nil {
		return dto.CertificateCourseSummary{}
	}
	summary := dto.CertificateCourseSummary{
		ID:           course.ID,
		Slug:         course.Slug,
		Title:        course.Title,
		EnglishTitle: course.EnglishTitle,
		TotalHours:   course.TotalHours,
		CourseType:   course.CourseType,
	}
	if course.Instructor != nil {
		summary.InstructorName = course.Instructor.FullName
		summary.InstructorEnglishName = course.Instructor.EnglishName
	}
	return summary
}

func mapStudentSummary(user *models.User, fallbackID uuid.UUID, includePrivate bool) dto.CertificateStudentSummary {
	summary := dto.CertificateStudentSummary{
		ID: fallbackID,
	}
	if user == nil {
		return summary
	}
	summary.ID = user.ID
	summary.FullName = user.FullName
	summary.EnglishName = user.EnglishName
	summary.Gender = user.Gender
	if includePrivate {
		summary.NationalCode = user.NationalCode
		summary.Email = user.Email
	} else {
		summary.NationalCode = MaskNationalCode(user.NationalCode)
		summary.Email = nil
	}
	return summary
}

func mapCertificateResponse(cert *models.Certificate, includePrivate bool) dto.CertificateResponse {
	return dto.CertificateResponse{
		ID:               cert.ID,
		CredentialID:     cert.CredentialID,
		IssueDate:        cert.IssueDate.UTC().Format(time.RFC3339),
		Grade:            cert.Grade,
		PDFURL:           cert.PDFURL,
		VerificationHash: cert.VerificationHash,
		Signatures:       unmarshalSignaturesJSON(cert.Signatures),
		Student:          mapStudentSummary(cert.User, cert.UserID, includePrivate),
		Course:           mapCourseSummary(cert.Course),
	}
}

func marshalSignaturesJSON(items []dto.CertificateSignature) (datatypes.JSON, error) {
	if len(items) == 0 {
		return datatypes.JSON([]byte("[]")), nil
	}
	raw, err := json.Marshal(items)
	if err != nil {
		return nil, fmt.Errorf("failed to serialize signatures JSON: %w", err)
	}
	return datatypes.JSON(raw), nil
}

func unmarshalSignaturesJSON(raw datatypes.JSON) []dto.CertificateSignature {
	if len(raw) == 0 {
		return []dto.CertificateSignature{}
	}
	var sigs []dto.CertificateSignature
	if err := json.Unmarshal(raw, &sigs); err != nil || sigs == nil {
		return []dto.CertificateSignature{}
	}
	return sigs
}
