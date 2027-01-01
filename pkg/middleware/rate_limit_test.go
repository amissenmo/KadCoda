package middleware

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func init() {
	gin.SetMode(gin.TestMode)
}

func TestRateLimitStrict_FailsClosedWith503WhenRedisIsNil(t *testing.T) {
	r := gin.New()
	r.POST("/auth/login", RateLimitStrict(nil, 5, 60), func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	req := httptest.NewRequest(http.MethodPost, "/auth/login", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	assert.Equal(t, http.StatusServiceUnavailable, w.Code)
}

func TestRateLimit_FailsOpenWith200WhenRedisIsNil(t *testing.T) {
	r := gin.New()
	r.GET("/certificates/:id", RateLimit(nil, 30, 60), func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	req := httptest.NewRequest(http.MethodGet, "/certificates/KAD-123", nil)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
}

func TestRateLimitByMobileStrict_RejectsOversizedBodyWith413AndFailsClosed(t *testing.T) {
	r := gin.New()
	r.POST("/auth/otp/send", RateLimitByMobileStrict(nil, 1, 60), func(c *gin.Context) {
		c.Status(http.StatusOK)
	})

	t.Run("oversized body >16KB rejected with 413", func(t *testing.T) {
		oversized := `{"mobile":"09123456789","pad":"` + strings.Repeat("a", MaxRateLimitBodyBytes+128) + `"}`
		req := httptest.NewRequest(http.MethodPost, "/auth/otp/send", strings.NewReader(oversized))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)

		assert.Equal(t, http.StatusRequestEntityTooLarge, w.Code)
	})

	t.Run("valid small body fails closed with 503 when redis is nil", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/auth/otp/send", strings.NewReader(`{"mobile":"09123456789"}`))
		req.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)

		assert.Equal(t, http.StatusServiceUnavailable, w.Code)
	})
}

func TestRateLimitByMobile_RestoresBodyForDownstreamHandler(t *testing.T) {
	r := gin.New()
	var capturedMobile string
	r.POST("/auth/otp/send", RateLimitByMobile(nil, 1, 60), func(c *gin.Context) {
		var body struct {
			Mobile string `json:"mobile"`
		}
		require.NoError(t, c.ShouldBindJSON(&body))
		capturedMobile = body.Mobile
		c.Status(http.StatusOK)
	})

	payload, err := json.Marshal(map[string]string{"mobile": "۰۹۱۲۳۴۵۶۷۸۹"})
	require.NoError(t, err)

	req := httptest.NewRequest(http.MethodPost, "/auth/otp/send", bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	assert.Equal(t, http.StatusOK, w.Code)
	assert.Equal(t, "۰۹۱۲۳۴۵۶۷۸۹", capturedMobile)
}

func TestNormalizeMobile(t *testing.T) {
	cases := []struct {
		input string
		want  string
	}{
		{"09123456789", "09123456789"},
		{"  0912-345 6789  ", "09123456789"},
		{"۰۹۱۲۳۴۵۶۷۸۹", "09123456789"},
		{"٠٩١٢٣٤٥٦٧٨٩", "09123456789"},
		{"+989123456789", "09123456789"},
		{"+۹۸۹۱۲۳۴۵۶۷۸۹", "09123456789"},
		{"00989123456789", "09123456789"},
		{"989123456789", "09123456789"},
		{"", ""},
	}

	for _, tc := range cases {
		assert.Equal(t, tc.want, NormalizeMobile(tc.input), "input=%q", tc.input)
	}
}

func TestBuildAllowedCORSOrigins(t *testing.T) {
	prodOrigins := BuildAllowedCORSOrigins("production", "https://kadcoda.ir, http://localhost:5173, *, http://127.0.0.1:3000, https://kadcoda.com")
	assert.Equal(t, []string{"https://kadcoda.ir", "https://kadcoda.com"}, prodOrigins)

	devOrigins := BuildAllowedCORSOrigins("development", "https://preview.kadcoda.ir, *")
	assert.Equal(t, []string{"http://localhost:5173", "http://localhost:3000", "https://preview.kadcoda.ir"}, devOrigins)
}

func TestRequestIDMiddleware(t *testing.T) {
	r := gin.New()
	r.Use(RequestID())
	r.GET("/ping", func(c *gin.Context) {
		val, _ := c.Get(RequestIDContextKey)
		c.String(http.StatusOK, "%v", val)
	})

	t.Run("reuses valid incoming X-Request-ID", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/ping", nil)
		req.Header.Set(RequestIDHeader, "req-abc_123.45")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)

		assert.Equal(t, "req-abc_123.45", w.Header().Get(RequestIDHeader))
		assert.Equal(t, "req-abc_123.45", w.Body.String())
	})

	t.Run("replaces invalid X-Request-ID with fresh UUID", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/ping", nil)
		req.Header.Set(RequestIDHeader, "bad id\r\nInjected: 1")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)

		got := w.Header().Get(RequestIDHeader)
		assert.NotEmpty(t, got)
		assert.NotContains(t, got, "bad")
		assert.Equal(t, got, w.Body.String())
	})
}
