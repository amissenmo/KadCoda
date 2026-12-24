package dto

import (
	"net/url"
	"strings"

	"github.com/google/uuid"
)

// IsSafeMediaURL validates that a non-empty media URL is either an http/https URL
// or a root-relative path ("/..."), blocking unsafe schemes like javascript: or data:.
func IsSafeMediaURL(raw string) bool {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return true
	}
	if strings.HasPrefix(trimmed, "/") && !strings.HasPrefix(trimmed, "//") {
		return true
	}
	parsed, err := url.Parse(trimmed)
	if err != nil {
		return false
	}
	scheme := strings.ToLower(parsed.Scheme)
	return (scheme == "http" || scheme == "https") && parsed.Host != ""
}

// CategoryListFilter represents optional query parameters for GET /api/v1/categories.
type CategoryListFilter struct {
	Type string `form:"type" binding:"omitempty,oneof=course article"`
}

// CreateCategoryRequest defines the payload for POST /api/v1/admin/categories.
type CreateCategoryRequest struct {
	Title        string `json:"title" binding:"omitempty,min=2,max=150"`
	Name         string `json:"name" binding:"omitempty,min=2,max=150"`
	Slug         string `json:"slug" binding:"required,min=2,max=150"`
	CategoryType string `json:"category_type" binding:"omitempty,oneof=course article"`
}

// CourseListFilter represents query parameters for listing and filtering published courses.
type CourseListFilter struct {
	Type   string `form:"type" binding:"omitempty,oneof=online offline"`
	Sort   string `form:"sort" binding:"omitempty,oneof=newest oldest popular price_asc price_desc"`
	Search string `form:"search"`
	Page   int    `form:"page,default=1" binding:"omitempty,min=1"`
	Limit  int    `form:"limit,default=12" binding:"omitempty,min=1,max=100"`
}

// AdminCourseListFilter represents query parameters for GET /api/v1/admin/courses (includes all statuses).
type AdminCourseListFilter struct {
	Type   string `form:"type" binding:"omitempty,oneof=online offline"`
	Status string `form:"status" binding:"omitempty,oneof=draft published archived"`
	Sort   string `form:"sort" binding:"omitempty,oneof=newest oldest popular price_asc price_desc"`
	Search string `form:"search"`
	Page   int    `form:"page,default=1" binding:"omitempty,min=1"`
	Limit  int    `form:"limit,default=20" binding:"omitempty,min=1,max=100"`
}

// CreateCourseRequest defines the payload for POST /api/v1/admin/courses.
type CreateCourseRequest struct {
	InstructorID    uuid.UUID `json:"instructor_id" binding:"required"`
	CategoryID      uuid.UUID `json:"category_id" binding:"required"`
	Title           string    `json:"title" binding:"required,min=3,max=255"`
	EnglishTitle    *string   `json:"english_title" binding:"omitempty,max=255"`
	Slug            string    `json:"slug" binding:"required,min=3,max=255"`
	Description     string    `json:"description" binding:"required,min=10"`
	CourseType      string    `json:"course_type" binding:"required,oneof=online offline"`
	OriginalPrice   int64     `json:"original_price" binding:"min=0"`
	FinalPrice      int64     `json:"final_price" binding:"min=0"`
	TotalHours      int       `json:"total_hours" binding:"min=0"`
	Status          string    `json:"status" binding:"omitempty,oneof=draft published archived"`
	CoverURL        string    `json:"cover_url" binding:"omitempty,max=500"`
	PreviewVideoURL string    `json:"preview_video_url" binding:"omitempty,max=500"`
	Prerequisites   []string  `json:"prerequisites"`
	Highlights      []string  `json:"highlights"`
}

// UpdateEpisodeItem represents an episode inside an UpdateCourseRequest chapter payload.
type UpdateEpisodeItem struct {
	ID        *uuid.UUID `json:"id,omitempty"`
	Title     string     `json:"title" binding:"required,min=2,max=255"`
	Duration  string     `json:"duration" binding:"required,min=1,max=50"`
	VideoURL  string     `json:"video_url" binding:"omitempty,max=500"`
	IsFree    bool       `json:"is_free"`
	SortOrder int        `json:"sort_order" binding:"min=0"`
}

// UpdateChapterItem represents a chapter and its episodes inside UpdateCourseRequest.
type UpdateChapterItem struct {
	ID        *uuid.UUID          `json:"id,omitempty"`
	Title     string              `json:"title" binding:"required,min=2,max=255"`
	SortOrder int                 `json:"sort_order" binding:"min=0"`
	Episodes  []UpdateEpisodeItem `json:"episodes" binding:"dive"`
}

// UpdateCourseRequest defines the payload for PUT /api/v1/admin/courses/:id.
type UpdateCourseRequest struct {
	InstructorID    *uuid.UUID           `json:"instructor_id"`
	CategoryID      *uuid.UUID           `json:"category_id"`
	Title           *string              `json:"title" binding:"omitempty,min=3,max=255"`
	EnglishTitle    *string              `json:"english_title" binding:"omitempty,max=255"`
	Slug            *string              `json:"slug" binding:"omitempty,min=3,max=255"`
	Description     *string              `json:"description" binding:"omitempty,min=10"`
	CourseType      *string              `json:"course_type" binding:"omitempty,oneof=online offline"`
	OriginalPrice   *int64               `json:"original_price" binding:"omitempty,min=0"`
	FinalPrice      *int64               `json:"final_price" binding:"omitempty,min=0"`
	TotalHours      *int                 `json:"total_hours" binding:"omitempty,min=0"`
	Status          *string              `json:"status" binding:"omitempty,oneof=draft published archived"`
	CoverURL        *string              `json:"cover_url" binding:"omitempty,max=500"`
	PreviewVideoURL *string              `json:"preview_video_url" binding:"omitempty,max=500"`
	Prerequisites   *[]string            `json:"prerequisites"`
	Highlights      *[]string            `json:"highlights"`
	Chapters        *[]UpdateChapterItem `json:"chapters" binding:"omitempty,dive"`
}

// AddChapterRequest defines the payload for POST /api/v1/admin/courses/:id/chapters.
type AddChapterRequest struct {
	Title     string `json:"title" binding:"required,min=2,max=255"`
	SortOrder int    `json:"sort_order" binding:"min=0"`
}

// AddEpisodeRequest defines the payload for POST /api/v1/admin/chapters/:id/episodes.
type AddEpisodeRequest struct {
	Title     string `json:"title" binding:"required,min=2,max=255"`
	Duration  string `json:"duration" binding:"required,min=1,max=50"`
	VideoURL  string `json:"video_url" binding:"required,max=500"`
	IsFree    bool   `json:"is_free"`
	SortOrder int    `json:"sort_order" binding:"min=0"`
}

// EnrolledCourseResponse represents an enrolled course item returned by GET /api/v1/user/courses.
type EnrolledCourseResponse struct {
	EnrollmentID    uuid.UUID `json:"enrollment_id"`
	CourseID        uuid.UUID `json:"course_id"`
	Title           string    `json:"title"`
	Slug            string    `json:"slug"`
	CourseType      string    `json:"course_type"`
	CoverURL        string    `json:"cover_url,omitempty"`
	TotalHours      int       `json:"total_hours"`
	InstructorName  string    `json:"instructor_name,omitempty"`
	LicenseKey      string    `json:"license_key,omitempty"`
	SpotplayerID    string    `json:"spotplayer_id,omitempty"`
	ProgressPercent int       `json:"progress_percent"`
	IsCompleted     bool      `json:"is_completed"`
	EnrolledAt      string    `json:"enrolled_at"`
}
