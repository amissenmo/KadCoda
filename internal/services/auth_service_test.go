package services

import (
	"context"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"kadcoda-backend/internal/models/dto"
)

func TestIsValidIranianMobile(t *testing.T) {
	tests := []struct {
		name   string
		mobile string
		valid  bool
	}{
		{name: "valid standard mobile", mobile: "09123456789", valid: true},
		{name: "valid mobile with surrounding whitespace", mobile: "  09331516505  ", valid: true},
		{name: "invalid prefix", mobile: "08123456789", valid: false},
		{name: "too short", mobile: "0912345678", valid: false},
		{name: "too long", mobile: "091234567890", valid: false},
		{name: "non-numeric characters", mobile: "0912345678a", valid: false},
		{name: "empty string", mobile: "", valid: false},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			assert.Equal(t, tc.valid, dto.IsValidIranianMobile(tc.mobile))
		})
	}
}

func TestResetPasswordValidationGuards(t *testing.T) {
	authSvc := NewAuthService(nil, nil, nil)

	tests := []struct {
		name        string
		req         dto.ResetPasswordRequest
		expectedErr error
	}{
		{
			name: "rejects invalid mobile format",
			req: dto.ResetPasswordRequest{
				Mobile:        "12345",
				VerifiedProof: "valid-proof-token",
				NewPassword:   "Secret123!",
			},
			expectedErr: ErrInvalidMobileFormat,
		},
		{
			name: "rejects blank verified proof",
			req: dto.ResetPasswordRequest{
				Mobile:        "09123456789",
				VerifiedProof: "   ",
				NewPassword:   "Secret123!",
			},
			expectedErr: ErrProofInvalidOrExpired,
		},
		{
			name: "rejects password shorter than 6 chars",
			req: dto.ResetPasswordRequest{
				Mobile:        "09123456789",
				VerifiedProof: "valid-proof-token",
				NewPassword:   "12345",
			},
			expectedErr: ErrPasswordPolicyViolation,
		},
		{
			name: "rejects password exceeding bcrypt 72-byte limit",
			req: dto.ResetPasswordRequest{
				Mobile:        "09123456789",
				VerifiedProof: "valid-proof-token",
				NewPassword:   strings.Repeat("a", 73),
			},
			expectedErr: ErrPasswordPolicyViolation,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := authSvc.ResetPassword(context.Background(), tc.req)
			require.Error(t, err)
			assert.ErrorIs(t, err, tc.expectedErr)
		})
	}
}
