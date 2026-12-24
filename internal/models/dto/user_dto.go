package dto

import "strings"

// IsValidNationalCode verifies that a non-empty national code consists of exactly 10 ASCII digits.
func IsValidNationalCode(raw string) bool {
	trimmed := strings.TrimSpace(raw)
	if len(trimmed) != 10 {
		return false
	}
	for i := 0; i < len(trimmed); i++ {
		if trimmed[i] < '0' || trimmed[i] > '9' {
			return false
		}
	}
	return true
}

// IsValidGender checks that a non-empty gender value is one of male, female, or other.
func IsValidGender(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "male", "female", "other":
		return true
	default:
		return false
	}
}

// UpdateProfileRequest defines the payload for PUT /api/v1/user/profile.
type UpdateProfileRequest struct {
	FullName     *string `json:"full_name" binding:"omitempty,min=2,max=150"`
	EnglishName  *string `json:"english_name" binding:"omitempty,max=120"`
	NationalCode *string `json:"national_code" binding:"omitempty,max=10"`
	Gender       *string `json:"gender" binding:"omitempty,max=16"`
	Email        *string `json:"email" binding:"omitempty,email,max=255"`
	Bio          *string `json:"bio" binding:"omitempty,max=1000"`
	AvatarURL    *string `json:"avatar_url" binding:"omitempty,url,max=500"`
}

// ChangePasswordRequest defines the payload for PUT /api/v1/user/password.
type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password" binding:"required,min=6"`
	NewPassword     string `json:"new_password" binding:"required,min=8"`
}

// NotificationPreferencesDTO represents the explicit boolean toggles on /panel/profile/notification.
type NotificationPreferencesDTO struct {
	EmailNotifications bool `json:"email_notifications"`
	SmsNotifications   bool `json:"sms_notifications"`
	CourseUpdates      bool `json:"course_updates"`
}

// UpdateNotificationPreferencesRequest allows updating only known notification preference booleans.
type UpdateNotificationPreferencesRequest struct {
	EmailNotifications *bool `json:"email_notifications"`
	SmsNotifications   *bool `json:"sms_notifications"`
	CourseUpdates      *bool `json:"course_updates"`
}

// DefaultNotificationPreferences returns the canonical defaults matching the student panel UI.
func DefaultNotificationPreferences() NotificationPreferencesDTO {
	return NotificationPreferencesDTO{
		EmailNotifications: true,
		SmsNotifications:   false,
		CourseUpdates:      true,
	}
}

// StudentDashboardStats represents aggregated metrics for GET /api/v1/user/dashboard.
type StudentDashboardStats struct {
	EnrolledCoursesCount   int64 `json:"enrolled_courses_count"`
	CompletedCoursesCount  int64 `json:"completed_courses_count"`
	InProgressCoursesCount int64 `json:"in_progress_courses_count"`
	CertificatesCount      int64 `json:"certificates_count"`
	ActiveTicketsCount     int64 `json:"active_tickets_count"`
	TotalLearningHours     int64 `json:"total_learning_hours"`
}

// AdminListFilter represents pagination and search filters for admin user and transaction lists.
type AdminListFilter struct {
	Search string `form:"search"`
	Status string `form:"status"`
	Role   string `form:"role"`
	Page   int    `form:"page,default=1" binding:"omitempty,min=1"`
	Limit  int    `form:"limit,default=20" binding:"omitempty,min=1,max=100"`
}

// MonthlyRevenueStat represents a single month's revenue and order aggregation for the Admin Dashboard.
type MonthlyRevenueStat struct {
	Month       string `json:"month"`
	TotalAmount int64  `json:"total_amount"`
	OrdersCount int64  `json:"orders_count"`
}

// PlatformMetricsResponse represents aggregated platform KPIs for GET /api/v1/admin/dashboard.
type PlatformMetricsResponse struct {
	TotalUsers        int64                `json:"total_users"`
	TotalCourses      int64                `json:"total_courses"`
	TotalEnrollments  int64                `json:"total_enrollments"`
	TotalArticles     int64                `json:"total_articles"`
	OpenTicketsCount  int64                `json:"open_tickets_count"`
	TotalRevenue      int64                `json:"total_revenue"`
	MonthlyStats      []MonthlyRevenueStat `json:"monthly_stats"`
}

// AdminUpdateUserRequest defines the payload for PUT /api/v1/admin/users/:id.
type AdminUpdateUserRequest struct {
	FullName         *string `json:"full_name"`
	EnglishName      *string `json:"english_name" binding:"omitempty,max=120"`
	NationalCode     *string `json:"national_code" binding:"omitempty,max=10"`
	Gender           *string `json:"gender" binding:"omitempty,max=16"`
	Email            *string `json:"email"`
	Mobile           *string `json:"mobile"`
	Role             *string `json:"role"`
	Status           *string `json:"status"`
	Bio              *string `json:"bio"`
	Password         *string `json:"password"`
	IsVerified       *bool   `json:"is_verified"`
	HasSupportAccess *bool   `json:"has_support_access"`
}

// CreateDiscountRequest defines the payload for POST /api/v1/admin/discounts.
type CreateDiscountRequest struct {
	Code              string `json:"code" binding:"required,min=2,max=64"`
	Percent           int    `json:"percent" binding:"required,min=1,max=100"`
	MaxDiscountAmount int64  `json:"max_discount_amount" binding:"min=0"`
	MaxUses           int    `json:"max_uses" binding:"min=0"`
	ExpiresAt         string `json:"expires_at"`
	IsActive          *bool  `json:"is_active"`
}

// UpdateTicketStatusRequest defines the payload for PUT /api/v1/admin/support/tickets/:id/status.
type UpdateTicketStatusRequest struct {
	Status string `json:"status" binding:"required,oneof=open pending answered closed"`
}
