package dto

import "github.com/google/uuid"

// CertificateSignature represents a signatory entry rendered on a certificate.
type CertificateSignature struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Src  string `json:"src"`
}

// CertificateCourseSummary holds course and instructor metadata displayed on certificates and rosters.
type CertificateCourseSummary struct {
	ID                    uuid.UUID `json:"id"`
	Slug                  string    `json:"slug"`
	Title                 string    `json:"title"`
	EnglishTitle          *string   `json:"english_title,omitempty"`
	TotalHours            int       `json:"total_hours"`
	CourseType            string    `json:"course_type,omitempty"`
	InstructorName        string    `json:"instructor_name,omitempty"`
	InstructorEnglishName *string   `json:"instructor_english_name,omitempty"`
}

// CourseStudentItem represents an enrolled student row for GET /api/v1/admin/courses/:id/students.
type CourseStudentItem struct {
	StudentID         uuid.UUID `json:"student_id"`
	FullName          string    `json:"full_name"`
	EnglishName       *string   `json:"english_name,omitempty"`
	NationalCode      *string   `json:"national_code,omitempty"`
	Email             *string   `json:"email,omitempty"`
	Gender            *string   `json:"gender,omitempty"`
	EnrolledAt        string    `json:"enrolled_at"`
	Completed         bool      `json:"completed"`
	CompletedAt       *string   `json:"completed_at,omitempty"`
	CertificateIssued bool      `json:"certificate_issued"`
	CredentialID      *string   `json:"credential_id,omitempty"`
}

// CourseStudentsResponse wraps the course summary and enrolled students list.
type CourseStudentsResponse struct {
	Course CertificateCourseSummary `json:"course"`
	Items  []CourseStudentItem      `json:"items"`
	Total  int64                    `json:"total"`
}

// UpdateEnrollmentCompletionRequest defines the payload for PATCH /api/v1/admin/courses/:id/students/:studentId/completion.
type UpdateEnrollmentCompletionRequest struct {
	Completed *bool `json:"completed" binding:"required"`
}

// IssueCertificateRequest defines the payload for POST /api/v1/admin/courses/:id/students/:studentId/certificate.
type IssueCertificateRequest struct {
	Grade      *string                `json:"grade" binding:"omitempty,max=64"`
	Signatures []CertificateSignature `json:"signatures" binding:"omitempty,max=6"`
}

// CertificateStudentSummary represents student metadata on a certificate response.
// On public verification responses, Email is always nil and NationalCode is masked.
type CertificateStudentSummary struct {
	ID           uuid.UUID `json:"id"`
	FullName     string    `json:"full_name"`
	EnglishName  *string   `json:"english_name,omitempty"`
	Gender       *string   `json:"gender,omitempty"`
	NationalCode *string   `json:"national_code,omitempty"`
	Email        *string   `json:"email,omitempty"`
}

// CertificateResponse represents an issued verifiable certificate.
type CertificateResponse struct {
	ID               uuid.UUID                 `json:"id"`
	CredentialID     string                    `json:"credential_id"`
	IssueDate        string                    `json:"issue_date"`
	Grade            *string                   `json:"grade,omitempty"`
	PDFURL           string                    `json:"pdf_url,omitempty"`
	VerificationHash string                    `json:"verification_hash"`
	Signatures       []CertificateSignature    `json:"signatures"`
	Student          CertificateStudentSummary `json:"student"`
	Course           CertificateCourseSummary  `json:"course"`
}

// AdminCertificateDetailResponse represents student completion and certificate status for the admin builder view.
type AdminCertificateDetailResponse struct {
	Completed         bool                      `json:"completed"`
	CompletedAt       *string                   `json:"completed_at,omitempty"`
	CertificateIssued bool                      `json:"certificate_issued"`
	Student           CertificateStudentSummary `json:"student"`
	Course            CertificateCourseSummary  `json:"course"`
	Certificate       *CertificateResponse      `json:"certificate"`
}
