package database

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"kadcoda-backend/internal/models"
)

func TestResolveSeedAccounts(t *testing.T) {
	tests := []struct {
		name     string
		env      map[string]string
		expected []seedAccountSpec
	}{
		{
			name: "development env activates fallback admin and student when env vars are empty",
			env: map[string]string{
				"APP_ENV": "development",
			},
			expected: []seedAccountSpec{
				{
					Mobile:          devDefaultAdminMobile,
					Password:        devDefaultAdminPassword,
					FullName:        defaultAdminFullName,
					Role:            models.RoleAdmin,
					UsedDevFallback: true,
				},
				{
					Mobile:          devDefaultStudentMobile,
					Password:        devDefaultStudentPassword,
					FullName:        defaultTestStudentFullName,
					Role:            models.RoleStudent,
					UsedDevFallback: true,
				},
			},
		},
		{
			name: "development env check is case-insensitive and trims whitespace",
			env: map[string]string{
				"APP_ENV": "  DeVeLoPmEnT ",
			},
			expected: []seedAccountSpec{
				{
					Mobile:          devDefaultAdminMobile,
					Password:        devDefaultAdminPassword,
					FullName:        defaultAdminFullName,
					Role:            models.RoleAdmin,
					UsedDevFallback: true,
				},
				{
					Mobile:          devDefaultStudentMobile,
					Password:        devDefaultStudentPassword,
					FullName:        defaultTestStudentFullName,
					Role:            models.RoleStudent,
					UsedDevFallback: true,
				},
			},
		},
		{
			name: "production env skips seeding when env vars are empty",
			env: map[string]string{
				"APP_ENV": "production",
			},
			expected: []seedAccountSpec{},
		},
		{
			name:     "unset APP_ENV skips seeding when env vars are empty",
			env:      map[string]string{},
			expected: []seedAccountSpec{},
		},
		{
			name: "staging env skips seeding when env vars are empty",
			env: map[string]string{
				"APP_ENV": "staging",
			},
			expected: []seedAccountSpec{},
		},
		{
			name: "production env seeds explicit env vars without fallback flag",
			env: map[string]string{
				"APP_ENV":         "production",
				"ADMIN_MOBILE":    "09121112233",
				"ADMIN_PASSWORD":  "StrongProdPass!99",
				"ADMIN_FULL_NAME": "ادمین اصلی",
			},
			expected: []seedAccountSpec{
				{
					Mobile:          "09121112233",
					Password:        "StrongProdPass!99",
					FullName:        "ادمین اصلی",
					Role:            models.RoleAdmin,
					UsedDevFallback: false,
				},
			},
		},
		{
			name: "development env respects explicit admin vars and falls back only for empty student vars",
			env: map[string]string{
				"APP_ENV":        "development",
				"ADMIN_MOBILE":   "09120001122",
				"ADMIN_PASSWORD": "CustomDevPassword!",
			},
			expected: []seedAccountSpec{
				{
					Mobile:          "09120001122",
					Password:        "CustomDevPassword!",
					FullName:        defaultAdminFullName,
					Role:            models.RoleAdmin,
					UsedDevFallback: false,
				},
				{
					Mobile:          devDefaultStudentMobile,
					Password:        devDefaultStudentPassword,
					FullName:        defaultTestStudentFullName,
					Role:            models.RoleStudent,
					UsedDevFallback: true,
				},
			},
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			getenv := func(key string) string {
				return tc.env[key]
			}
			got := resolveSeedAccounts(getenv)
			require.Len(t, got, len(tc.expected))
			assert.Equal(t, tc.expected, got)
		})
	}
}
