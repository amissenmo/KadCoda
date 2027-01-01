package middleware

import (
	"regexp"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

const (
	RequestIDHeader     = "X-Request-ID"
	RequestIDContextKey = "request_id"
)

var validRequestIDRegex = regexp.MustCompile(`^[A-Za-z0-9._-]{1,64}$`)

// RequestID propagates a validated incoming X-Request-ID header or mints a fresh UUID v4,
// storing it in Gin context ("request_id") and echoing it on the response header.
func RequestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		reqID := strings.TrimSpace(c.GetHeader(RequestIDHeader))
		if !validRequestIDRegex.MatchString(reqID) {
			reqID = uuid.NewString()
		}

		c.Set(RequestIDContextKey, reqID)
		c.Header(RequestIDHeader, reqID)
		c.Next()
	}
}
