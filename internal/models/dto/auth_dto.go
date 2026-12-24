package dto

import (
	"regexp"
	"strings"
)

var iranianMobileRegex = regexp.MustCompile(`^09\d{9}$`)

// IsValidIranianMobile returns true if the trimmed mobile matches the 11-digit Iranian mobile format (09xxxxxxxxx).
func IsValidIranianMobile(mobile string) bool {
	return iranianMobileRegex.MatchString(strings.TrimSpace(mobile))
}

// ResetPasswordRequest is the payload for POST /api/v1/auth/password/reset.
type ResetPasswordRequest struct {
	Mobile        string `json:"mobile" binding:"required,len=11,numeric"`
	VerifiedProof string `json:"verified_proof" binding:"required"`
	NewPassword   string `json:"new_password" binding:"required,min=6,max=72"`
}
