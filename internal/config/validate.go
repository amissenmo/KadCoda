package config

import (
	"errors"
	"fmt"
	"log"
	"net/url"
	"os"
	"strings"
)

const (
	minJWTSecretLenStrict = 32
	minJWTSecretLenDev    = 16
)

var weakExactSecrets = map[string]struct{}{
	"secret":     {},
	"password":   {},
	"123456":     {},
	"jwt_secret": {},
	"postgres":   {},
	"redis":      {},
}

var weakSecretSubstrings = []string{
	"change-me",
	"changeme",
	"change-in-production",
	"your-",
	"your_",
	"example",
	"placeholder",
	"my-ultra-secure",
	"super-secret",
	"default-secret",
	"jwt_secret",
	"123456",
	"replace-with",
	"kadcoda_secret_db_pass",
	"kadcoda-prod-secret",
	"kadcoda-dev-secret",
}

// ValidateRuntimeConfig enforces fail-closed environment validation before the API binds or connects to dependencies.
// It never prints actual secret values in error messages or logs—only variable names and reasons.
func ValidateRuntimeConfig() error {
	appEnv := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	isProd := appEnv == "production"
	isStaging := appEnv == "staging"
	isStrict := isProd || isStaging

	var errs []string

	// 1. Validate JWT_SECRET across all non-test runtime environments.
	jwtSecret := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	switch {
	case jwtSecret == "":
		errs = append(errs, "JWT_SECRET is required and cannot be empty")
	case isWeakOrPlaceholderSecret(jwtSecret):
		errs = append(errs, "JWT_SECRET must not use a known weak or placeholder value")
	case isStrict && len(jwtSecret) < minJWTSecretLenStrict:
		errs = append(errs, fmt.Sprintf("JWT_SECRET must be at least %d characters in %s", minJWTSecretLenStrict, appEnv))
	case !isStrict && len(jwtSecret) < minJWTSecretLenDev:
		errs = append(errs, fmt.Sprintf("JWT_SECRET must be at least %d characters", minJWTSecretLenDev))
	}

	// 2. Enforce strict credential and origin rules in production and staging.
	if isStrict {
		if msg := validateDatabasePassword(appEnv); msg != "" {
			errs = append(errs, msg)
		}
		if msg := validateRedisPassword(appEnv); msg != "" {
			errs = append(errs, msg)
		}
		if msg := validateCORSOrigins(appEnv, isProd); msg != "" {
			errs = append(errs, msg)
		}
		if isProd && strings.TrimSpace(os.Getenv("SMS_IR_API_KEY")) == "" {
			log.Println("[WARNING] SMS_IR_API_KEY is not set in production; SMS OTP delivery will fail until configured")
		}
	}

	if len(errs) > 0 {
		return errors.New(strings.Join(errs, "; "))
	}
	return nil
}

func validateDatabasePassword(appEnv string) string {
	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	if dbURL != "" {
		parsed, err := url.Parse(dbURL)
		if err != nil {
			return "DATABASE_URL is malformed"
		}
		pass, hasPass := "", false
		if parsed.User != nil {
			pass, hasPass = parsed.User.Password()
		}
		pass = strings.TrimSpace(pass)
		if !hasPass || pass == "" {
			return fmt.Sprintf("DATABASE_URL must include a non-empty password in %s", appEnv)
		}
		if isWeakOrPlaceholderSecret(pass) {
			return fmt.Sprintf("DATABASE_URL password must not use a weak or placeholder value in %s", appEnv)
		}
		return ""
	}

	dbPass := strings.TrimSpace(os.Getenv("DB_PASSWORD"))
	if dbPass == "" {
		return fmt.Sprintf("DB_PASSWORD is required in %s when DATABASE_URL is not set", appEnv)
	}
	if isWeakOrPlaceholderSecret(dbPass) {
		return fmt.Sprintf("DB_PASSWORD must not use a weak or placeholder value in %s", appEnv)
	}
	return ""
}

func validateRedisPassword(appEnv string) string {
	redisURL := strings.TrimSpace(os.Getenv("REDIS_URL"))
	envPass := strings.TrimSpace(os.Getenv("REDIS_PASSWORD"))

	if redisURL != "" {
		parsed, err := url.Parse(redisURL)
		if err != nil {
			return "REDIS_URL is malformed"
		}
		urlPass := ""
		if parsed.User != nil {
			if p, ok := parsed.User.Password(); ok {
				urlPass = strings.TrimSpace(p)
			}
		}
		effectivePass := urlPass
		if effectivePass == "" {
			effectivePass = envPass
		}
		if effectivePass == "" {
			return fmt.Sprintf("REDIS_PASSWORD (or password in REDIS_URL) is required in %s", appEnv)
		}
		if isWeakOrPlaceholderSecret(effectivePass) {
			return fmt.Sprintf("Redis password must not use a weak or placeholder value in %s", appEnv)
		}
		return ""
	}

	if envPass == "" {
		return fmt.Sprintf("REDIS_PASSWORD is required in %s", appEnv)
	}
	if isWeakOrPlaceholderSecret(envPass) {
		return fmt.Sprintf("REDIS_PASSWORD must not use a weak or placeholder value in %s", appEnv)
	}
	return ""
}

func validateCORSOrigins(appEnv string, isProd bool) string {
	raw := strings.TrimSpace(os.Getenv("CORS_ALLOWED_ORIGINS"))
	if raw == "" {
		return fmt.Sprintf("CORS_ALLOWED_ORIGINS is required in %s", appEnv)
	}

	validCount := 0
	for _, entry := range strings.Split(raw, ",") {
		origin := strings.TrimSpace(entry)
		if origin == "" {
			continue
		}
		if strings.Contains(origin, "*") {
			return fmt.Sprintf("CORS_ALLOWED_ORIGINS must not contain wildcard '*' in %s", appEnv)
		}
		if isProd && isLocalhostOrigin(origin) {
			return "CORS_ALLOWED_ORIGINS must not include localhost or 127.0.0.1 in production"
		}
		validCount++
	}

	if validCount == 0 {
		return fmt.Sprintf("CORS_ALLOWED_ORIGINS must contain at least one explicit origin in %s", appEnv)
	}
	return ""
}

func isLocalhostOrigin(origin string) bool {
	lower := strings.ToLower(strings.TrimSpace(origin))
	if parsed, err := url.Parse(lower); err == nil && parsed.Hostname() != "" {
		host := parsed.Hostname()
		return host == "localhost" || host == "127.0.0.1" || host == "::1"
	}
	return strings.Contains(lower, "localhost") || strings.Contains(lower, "127.0.0.1")
}

func isWeakOrPlaceholderSecret(val string) bool {
	lower := strings.ToLower(strings.TrimSpace(val))
	if lower == "" {
		return true
	}
	if _, ok := weakExactSecrets[lower]; ok {
		return true
	}
	for _, sub := range weakSecretSubstrings {
		if strings.Contains(lower, sub) {
			return true
		}
	}
	return false
}
