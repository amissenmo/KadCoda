package middleware

import (
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

// SecurityHeaders injects enterprise HTTP security headers to mitigate XSS, Clickjacking, MIME sniffing, and downgrade attacks.
func SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-XSS-Protection", "1; mode=block")
		c.Header("X-Frame-Options", "DENY")
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")
		c.Next()
	}
}

// BuildAllowedCORSOrigins computes the explicit CORS origin allowlist for the current APP_ENV.
// In production and staging, localhost defaults are never added and wildcard '*' entries are always stripped.
// In production, localhost and 127.0.0.1 origins are also stripped even if passed via env.
func BuildAllowedCORSOrigins(appEnv, rawEnvOrigins string) []string {
	normalizedEnv := strings.ToLower(strings.TrimSpace(appEnv))
	isProd := normalizedEnv == "production"
	isStaging := normalizedEnv == "staging"
	isStrict := isProd || isStaging

	seen := make(map[string]struct{})
	origins := make([]string, 0, 8)

	addIfAllowed := func(candidate string) {
		trimmed := strings.TrimSpace(candidate)
		if trimmed == "" || strings.Contains(trimmed, "*") {
			return
		}
		if isProd && isLocalOrigin(trimmed) {
			return
		}
		if _, exists := seen[trimmed]; !exists {
			seen[trimmed] = struct{}{}
			origins = append(origins, trimmed)
		}
	}

	if !isStrict {
		addIfAllowed("http://localhost:5173")
		addIfAllowed("http://localhost:3000")
	}

	for _, entry := range strings.Split(rawEnvOrigins, ",") {
		addIfAllowed(entry)
	}

	return origins
}

func isLocalOrigin(origin string) bool {
	lower := strings.ToLower(strings.TrimSpace(origin))
	if parsed, err := url.Parse(lower); err == nil && parsed.Hostname() != "" {
		host := parsed.Hostname()
		return host == "localhost" || host == "127.0.0.1" || host == "::1"
	}
	return strings.Contains(lower, "localhost") || strings.Contains(lower, "127.0.0.1")
}

// Cors configures strict Cross-Origin Resource Sharing policies with explicit origin allowlists and credential support.
// AllowCredentials is never paired with wildcard '*'.
func Cors() gin.HandlerFunc {
	allowedList := BuildAllowedCORSOrigins(os.Getenv("APP_ENV"), os.Getenv("CORS_ALLOWED_ORIGINS"))
	allowedSet := make(map[string]struct{}, len(allowedList))
	for _, origin := range allowedList {
		allowedSet[origin] = struct{}{}
	}

	return cors.New(cors.Config{
		AllowOriginFunc: func(origin string) bool {
			if origin == "" || strings.Contains(origin, "*") {
				return false
			}
			_, ok := allowedSet[origin]
			return ok
		},
		AllowMethods: []string{
			"GET",
			"POST",
			"PUT",
			"PATCH",
			"DELETE",
			"OPTIONS",
		},
		AllowHeaders: []string{
			"Origin",
			"Content-Type",
			"Content-Length",
			"Accept",
			"Authorization",
			"X-Requested-With",
			"X-CSRF-Token",
			"X-Request-ID",
		},
		ExposeHeaders: []string{
			"Content-Length",
			"X-Cache",
			"X-Request-ID",
			"X-RateLimit-Limit",
			"X-RateLimit-Remaining",
			"X-RateLimit-Reset",
		},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	})
}
