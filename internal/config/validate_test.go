package config

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const (
	strongJWTSecret   = "9f4b2c8e1d7a6f3e0b5c9d2a8e4f1b7c6a3d9e2f"
	strongDBPassword  = "DbP4ss!9f8e7d6c5b4a3210"
	strongRedisPass   = "RdP4ss!1a2b3c4d5e6f7890"
	validProdOrigins  = "https://kadcoda.ir,https://www.kadcoda.ir,https://kadcoda.com"
)

func setValidProdEnv(t *testing.T) {
	t.Helper()
	t.Setenv("APP_ENV", "production")
	t.Setenv("JWT_SECRET", strongJWTSecret)
	t.Setenv("DATABASE_URL", "")
	t.Setenv("DB_PASSWORD", strongDBPassword)
	t.Setenv("REDIS_URL", "")
	t.Setenv("REDIS_PASSWORD", strongRedisPass)
	t.Setenv("CORS_ALLOWED_ORIGINS", validProdOrigins)
	t.Setenv("SMS_IR_API_KEY", "prod-sms-key-value")
}

func TestValidateRuntimeConfig_ValidProduction(t *testing.T) {
	setValidProdEnv(t)
	require.NoError(t, ValidateRuntimeConfig())
}

func TestValidateRuntimeConfig_ValidDevelopment(t *testing.T) {
	t.Setenv("APP_ENV", "development")
	t.Setenv("JWT_SECRET", "dev-local-signing-key-987654")
	t.Setenv("DATABASE_URL", "")
	t.Setenv("DB_PASSWORD", "")
	t.Setenv("REDIS_URL", "")
	t.Setenv("REDIS_PASSWORD", "")
	t.Setenv("CORS_ALLOWED_ORIGINS", "")

	require.NoError(t, ValidateRuntimeConfig())
}

func TestValidateRuntimeConfig_JWTSecretChecks(t *testing.T) {
	cases := []struct {
		name   string
		appEnv string
		secret string
	}{
		{name: "empty secret in development", appEnv: "development", secret: ""},
		{name: "too short in development", appEnv: "development", secret: "short-key"},
		{name: "placeholder secret in development", appEnv: "development", secret: "change-me-local-key-1234567890"},
		{name: "exact weak secret", appEnv: "development", secret: "secret"},
		{name: "too short in production", appEnv: "production", secret: "short-prod-key-20chars"},
		{name: "super-secret placeholder in production", appEnv: "production", secret: "my-super-secret-jwt-key-32bytes-long"},
		{name: "example placeholder in staging", appEnv: "staging", secret: "example-jwt-signing-key-32bytes-long"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			setValidProdEnv(t)
			t.Setenv("APP_ENV", tc.appEnv)
			t.Setenv("JWT_SECRET", tc.secret)

			err := ValidateRuntimeConfig()
			require.Error(t, err)
			assert.Contains(t, err.Error(), "JWT_SECRET")
			if tc.secret != "" {
				assert.NotContains(t, err.Error(), tc.secret, "error must never leak raw secret value")
			}
		})
	}
}

func TestValidateRuntimeConfig_DatabaseAndRedisPasswordsInProduction(t *testing.T) {
	t.Run("missing DB_PASSWORD fails in production", func(t *testing.T) {
		setValidProdEnv(t)
		t.Setenv("DB_PASSWORD", "")
		err := ValidateRuntimeConfig()
		require.Error(t, err)
		assert.Contains(t, err.Error(), "DB_PASSWORD")
	})

	t.Run("placeholder DB_PASSWORD fails in production", func(t *testing.T) {
		setValidProdEnv(t)
		t.Setenv("DB_PASSWORD", "kadcoda_secret_db_pass")
		err := ValidateRuntimeConfig()
		require.Error(t, err)
		assert.Contains(t, err.Error(), "DB_PASSWORD")
		assert.NotContains(t, err.Error(), "kadcoda_secret_db_pass")
	})

	t.Run("DATABASE_URL with strong password satisfies production check", func(t *testing.T) {
		setValidProdEnv(t)
		t.Setenv("DB_PASSWORD", "")
		t.Setenv("DATABASE_URL", "postgres://postgres:StrongPg9f8e7d6c@db:5432/kadcoda?sslmode=disable")
		require.NoError(t, ValidateRuntimeConfig())
	})

	t.Run("DATABASE_URL without password fails in production", func(t *testing.T) {
		setValidProdEnv(t)
		t.Setenv("DB_PASSWORD", "")
		t.Setenv("DATABASE_URL", "postgres://postgres@db:5432/kadcoda?sslmode=disable")
		err := ValidateRuntimeConfig()
		require.Error(t, err)
		assert.Contains(t, err.Error(), "DATABASE_URL")
	})

	t.Run("missing REDIS_PASSWORD fails in production", func(t *testing.T) {
		setValidProdEnv(t)
		t.Setenv("REDIS_PASSWORD", "")
		err := ValidateRuntimeConfig()
		require.Error(t, err)
		assert.Contains(t, err.Error(), "REDIS_PASSWORD")
	})

	t.Run("REDIS_URL with password satisfies production check", func(t *testing.T) {
		setValidProdEnv(t)
		t.Setenv("REDIS_PASSWORD", "")
		t.Setenv("REDIS_URL", "redis://:StrongRd9f8e7d6c@redis:6379/0")
		require.NoError(t, ValidateRuntimeConfig())
	})

	t.Run("REDIS_URL without password plus REDIS_PASSWORD satisfies production check", func(t *testing.T) {
		setValidProdEnv(t)
		t.Setenv("REDIS_URL", "redis://redis:6379/0")
		t.Setenv("REDIS_PASSWORD", strongRedisPass)
		require.NoError(t, ValidateRuntimeConfig())
	})
}

func TestValidateRuntimeConfig_CORSInProduction(t *testing.T) {
	cases := []struct {
		name    string
		origins string
		wantSub string
	}{
		{name: "empty origins", origins: "", wantSub: "CORS_ALLOWED_ORIGINS"},
		{name: "wildcard origin", origins: "*", wantSub: "wildcard"},
		{name: "wildcard subdomain", origins: "https://*.kadcoda.ir", wantSub: "wildcard"},
		{name: "localhost origin in production", origins: "https://kadcoda.ir,http://localhost:5173", wantSub: "localhost"},
		{name: "127.0.0.1 origin in production", origins: "https://kadcoda.ir,http://127.0.0.1:3000", wantSub: "localhost"},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			setValidProdEnv(t)
			t.Setenv("CORS_ALLOWED_ORIGINS", tc.origins)
			err := ValidateRuntimeConfig()
			require.Error(t, err)
			assert.True(t, strings.Contains(strings.ToLower(err.Error()), strings.ToLower(tc.wantSub)), "unexpected error: %v", err)
		})
	}
}
