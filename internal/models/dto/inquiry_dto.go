package dto

import (
	"net/mail"
	"strings"
	"time"

	"github.com/google/uuid"
)

// AllowedCollabTypes enumerates the exact Persian collaboration categories supported by /collab.
var AllowedCollabTypes = map[string]struct{}{
	"همکاری فروش":   {},
	"طراحی و توسعه": {},
	"بازاریابی":     {},
	"سرمایه‌گذاری":  {},
}

// CreateContactRequest represents the JSON body for POST /api/v1/contact.
type CreateContactRequest struct {
	Name        string `json:"name" binding:"required,min=2,max=150"`
	Email       string `json:"email" binding:"required,email,max=255"`
	ContactInfo string `json:"contact_info" binding:"omitempty,max=150"`
	Message     string `json:"message" binding:"required,min=10,max=3000"`
}

// ContactMessageResponse represents a contact inquiry returned to admins.
type ContactMessageResponse struct {
	ID          uuid.UUID `json:"id"`
	Name        string    `json:"name"`
	Email       string    `json:"email"`
	ContactInfo *string   `json:"contact_info,omitempty"`
	Message     string    `json:"message"`
	Status      string    `json:"status"`
	CreatedAt   time.Time `json:"created_at"`
}

// PaginatedContactsResponse represents a paginated list of contact messages.
type PaginatedContactsResponse struct {
	Items      []ContactMessageResponse `json:"items"`
	Total      int64                    `json:"total"`
	Page       int                      `json:"page"`
	PageSize   int                      `json:"page_size"`
	TotalPages int                      `json:"total_pages"`
}

// CreateCollabInput carries validated collaboration submission fields into the service layer.
type CreateCollabInput struct {
	UserID             *uuid.UUID
	FullName           string
	Phone              string
	Email              string
	CollabType         string
	Message            string
	ResumeFilename     *string
	ResumeOriginalName *string
	ResumeMIME         *string
	ResumeSize         *int64
}

// CollabRequestResponse represents a collaboration submission returned to admins.
type CollabRequestResponse struct {
	ID                 uuid.UUID  `json:"id"`
	UserID             *uuid.UUID `json:"user_id,omitempty"`
	FullName           string     `json:"full_name"`
	Phone              string     `json:"phone"`
	Email              string     `json:"email"`
	CollabType         string     `json:"collab_type"`
	Message            string     `json:"message"`
	HasResume          bool       `json:"has_resume"`
	ResumeOriginalName *string    `json:"resume_original_name,omitempty"`
	ResumeMIME         *string    `json:"resume_mime,omitempty"`
	ResumeSize         *int64     `json:"resume_size,omitempty"`
	ResumeDownloadURL  *string    `json:"resume_download_url,omitempty"`
	Status             string     `json:"status"`
	CreatedAt          time.Time  `json:"created_at"`
}

// PaginatedCollabsResponse represents a paginated list of collaboration requests.
type PaginatedCollabsResponse struct {
	Items      []CollabRequestResponse `json:"items"`
	Total      int64                   `json:"total"`
	Page       int                     `json:"page"`
	PageSize   int                     `json:"page_size"`
	TotalPages int                     `json:"total_pages"`
}

// NormalizeIranianMobile converts Persian/Arabic digits to ASCII digits, strips spaces/dashes,
// and validates the strict 09XXXXXXXXX format.
func NormalizeIranianMobile(raw string) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", false
	}

	var b strings.Builder
	b.Grow(len(trimmed))
	for _, r := range trimmed {
		switch {
		case r >= '۰' && r <= '۹':
			b.WriteByte(byte('0' + (r - '۰')))
		case r >= '٠' && r <= '٩':
			b.WriteByte(byte('0' + (r - '٠')))
		case r == ' ' || r == '-' || r == '\u200c':
			continue
		default:
			b.WriteRune(r)
		}
	}

	normalized := b.String()
	if !iranianMobileRegex.MatchString(normalized) {
		return "", false
	}
	return normalized, true
}

// IsValidEmail checks that an email address parses cleanly and does not contain display-name wrappers.
func IsValidEmail(raw string) bool {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" || len(trimmed) > 255 || strings.ContainsAny(trimmed, " \t\r\n") {
		return false
	}
	addr, err := mail.ParseAddress(trimmed)
	if err != nil {
		return false
	}
	if addr.Address != trimmed {
		return false
	}
	atIdx := strings.LastIndex(trimmed, "@")
	if atIdx <= 0 || atIdx == len(trimmed)-1 {
		return false
	}
	domain := trimmed[atIdx+1:]
	return strings.Contains(domain, ".") && !strings.HasPrefix(domain, ".") && !strings.HasSuffix(domain, ".")
}

// IsAllowedCollabType verifies that collabType matches one of the allowed Persian categories.
func IsAllowedCollabType(collabType string) bool {
	_, ok := AllowedCollabTypes[strings.TrimSpace(collabType)]
	return ok
}
