package middleware

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"kadcoda-backend/pkg/httputil"
)

// MaxRateLimitBodyBytes caps the JSON body size inspected by mobile-based rate limiters (16 KB).
const MaxRateLimitBodyBytes = 16 << 10

// slidingWindowScript implements an atomic Redis sliding-window rate limiter using a sorted set (ZSET).
// KEYS[1]: rate limit key
// ARGV[1]: current timestamp in milliseconds
// ARGV[2]: window size in milliseconds
// ARGV[3]: max allowed requests in window
// ARGV[4]: unique member ID for this request
var slidingWindowScript = redis.NewScript(`
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
local clearBefore = now - window

redis.call('ZREMRANGEBYSCORE', key, 0, clearBefore)
local currentCount = redis.call('ZCARD', key)

if currentCount >= limit then
    local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    local resetMs = window
    if oldest[2] then
        resetMs = (tonumber(oldest[2]) + window) - now
    end
    return {0, 0, resetMs}
end

redis.call('ZADD', key, now, member)
redis.call('PEXPIRE', key, window)
return {1, limit - (currentCount + 1), window}
`)

// RateLimit enforces a fail-open Redis-backed sliding-window rate limit per client IP.
func RateLimit(redisClient *redis.Client, limit int, windowSeconds int) gin.HandlerFunc {
	return RateLimitWithPolicy(redisClient, limit, windowSeconds, false)
}

// RateLimitStrict enforces a fail-closed (503 on Redis unavailability) sliding-window rate limit per client IP.
func RateLimitStrict(redisClient *redis.Client, limit int, windowSeconds int) gin.HandlerFunc {
	return RateLimitWithPolicy(redisClient, limit, windowSeconds, true)
}

// RateLimitWithPolicy enforces a Redis sliding-window rate limit per client IP with explicit failClosed behavior.
func RateLimitWithPolicy(redisClient *redis.Client, limit int, windowSeconds int, failClosed bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		if limit <= 0 || windowSeconds <= 0 {
			c.Next()
			return
		}

		if redisClient == nil {
			if failClosed {
				log.Println("[RATE LIMIT ERROR] Redis client is unavailable on fail-closed route")
				abortRateLimitUnavailable(c)
				return
			}
			c.Next()
			return
		}

		clientIP := c.ClientIP()
		if clientIP == "" {
			clientIP = "unknown"
		}

		// Determine if this is an SMS OTP dispatch endpoint that also requires per-mobile throttling (1 req/min/mobile).
		path := c.Request.URL.Path
		if strings.HasSuffix(path, "/otp/send") && c.Request.Method == http.MethodPost {
			mobile, tooLarge := peekMobileFromBody(c)
			if tooLarge {
				return
			}
			if mobile != "" {
				mobileKey := fmt.Sprintf("rl:sms:mobile:%s", mobile)
				if !evaluateSlidingWindow(c, redisClient, mobileKey, 1, 60, failClosed) {
					return
				}
			}
		}

		ipKey := fmt.Sprintf("rl:ip:%s:%s", clientIP, c.FullPath())
		if !evaluateSlidingWindow(c, redisClient, ipKey, limit, windowSeconds, failClosed) {
			return
		}

		c.Next()
	}
}

// RateLimitByMobile enforces a fail-open Redis sliding-window rate limit keyed by the normalized "mobile" JSON field.
func RateLimitByMobile(redisClient *redis.Client, limit int, windowSeconds int) gin.HandlerFunc {
	return RateLimitByMobileWithPolicy(redisClient, limit, windowSeconds, false)
}

// RateLimitByMobileStrict enforces a fail-closed (503 on Redis unavailability) sliding-window rate limit keyed by normalized mobile.
func RateLimitByMobileStrict(redisClient *redis.Client, limit int, windowSeconds int) gin.HandlerFunc {
	return RateLimitByMobileWithPolicy(redisClient, limit, windowSeconds, true)
}

// RateLimitByMobileWithPolicy enforces a Redis sliding-window rate limit keyed by the normalized "mobile" JSON field.
func RateLimitByMobileWithPolicy(redisClient *redis.Client, limit int, windowSeconds int, failClosed bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		if limit <= 0 || windowSeconds <= 0 {
			c.Next()
			return
		}

		// Enforce the 16 KB body cap before evaluating Redis so oversized payloads are rejected early with 413.
		identifier, tooLarge := peekMobileFromBody(c)
		if tooLarge {
			return
		}

		if redisClient == nil {
			if failClosed {
				log.Println("[RATE LIMIT ERROR] Redis client is unavailable on fail-closed mobile route")
				abortRateLimitUnavailable(c)
				return
			}
			c.Next()
			return
		}

		if identifier == "" {
			identifier = c.ClientIP()
		}

		key := fmt.Sprintf("rl:mobile:%s:%s", identifier, c.FullPath())
		if !evaluateSlidingWindow(c, redisClient, key, limit, windowSeconds, failClosed) {
			return
		}

		c.Next()
	}
}

func evaluateSlidingWindow(c *gin.Context, redisClient *redis.Client, key string, limit int, windowSeconds int, failClosed bool) bool {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()

	nowMs := time.Now().UnixMilli()
	windowMs := int64(windowSeconds) * 1000
	member := fmt.Sprintf("%d-%d", nowMs, time.Now().UnixNano())

	res, err := slidingWindowScript.Run(ctx, redisClient, []string{key}, nowMs, windowMs, limit, member).Int64Slice()
	if err != nil || len(res) < 3 {
		if failClosed {
			log.Printf("[RATE LIMIT ERROR] Redis sliding-window evaluation failed on fail-closed route: %v", err)
			abortRateLimitUnavailable(c)
			return false
		}
		log.Printf("[RATE LIMIT WARNING] Redis sliding-window evaluation failed; failing open: %v", err)
		return true
	}

	allowed := res[0] == 1
	remaining := res[1]
	resetSeconds := int((res[2] + 999) / 1000)
	if resetSeconds < 1 {
		resetSeconds = 1
	}

	c.Header("X-RateLimit-Limit", strconv.Itoa(limit))
	c.Header("X-RateLimit-Remaining", strconv.FormatInt(remaining, 10))
	c.Header("X-RateLimit-Reset", strconv.Itoa(resetSeconds))

	if !allowed {
		c.Header("Retry-After", strconv.Itoa(resetSeconds))
		httputil.AbortWithProblem(
			c,
			http.StatusTooManyRequests,
			"https://kadcoda.ir/probs/rate-limit-exceeded",
			"Too Many Requests",
			fmt.Sprintf("تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً %d ثانیه دیگر مجدداً تلاش کنید.", resetSeconds),
		)
		return false
	}

	return true
}

func abortRateLimitUnavailable(c *gin.Context) {
	httputil.AbortWithProblem(
		c,
		http.StatusServiceUnavailable,
		"https://kadcoda.ir/probs/rate-limit-unavailable",
		"Service Temporarily Unavailable",
		"سرویس موقتاً در دسترس نیست. لطفاً دقایقی دیگر مجدداً تلاش کنید.",
	)
}

// NormalizeMobile converts Persian/Arabic-Indic digits to ASCII, removes separators,
// and normalizes Iranian international prefixes (+989..., 00989..., 989...) to 09...
func NormalizeMobile(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}

	var b strings.Builder
	b.Grow(len(trimmed))
	for _, r := range trimmed {
		switch {
		case r >= '۰' && r <= '۹':
			b.WriteByte(byte('0' + (r - '۰')))
		case r >= '٠' && r <= '٩':
			b.WriteByte(byte('0' + (r - '٠')))
		case r == ' ' || r == '-' || r == '\u200c' || r == '(' || r == ')' || r == '.':
			continue
		default:
			b.WriteRune(r)
		}
	}

	normalized := b.String()
	switch {
	case strings.HasPrefix(normalized, "+989") && len(normalized) == 13:
		return "0" + normalized[3:]
	case strings.HasPrefix(normalized, "00989") && len(normalized) == 14:
		return "0" + normalized[4:]
	case strings.HasPrefix(normalized, "989") && len(normalized) == 12:
		return "0" + normalized[2:]
	default:
		return normalized
	}
}

func peekMobileFromBody(c *gin.Context) (string, bool) {
	if c.Request == nil || c.Request.Body == nil {
		return "", false
	}

	if c.Request.ContentLength > MaxRateLimitBodyBytes {
		httputil.AbortWithProblem(
			c,
			http.StatusRequestEntityTooLarge,
			"https://kadcoda.ir/probs/payload-too-large",
			"Payload Too Large",
			"حجم درخواست ارسالی بیش از حد مجاز است.",
		)
		return "", true
	}

	origBody := c.Request.Body
	bodyBytes, err := io.ReadAll(io.LimitReader(origBody, MaxRateLimitBodyBytes+1))
	_ = origBody.Close()
	if err != nil {
		c.Request.Body = io.NopCloser(bytes.NewBuffer(nil))
		return "", false
	}

	if len(bodyBytes) > MaxRateLimitBodyBytes {
		httputil.AbortWithProblem(
			c,
			http.StatusRequestEntityTooLarge,
			"https://kadcoda.ir/probs/payload-too-large",
			"Payload Too Large",
			"حجم درخواست ارسالی بیش از حد مجاز است.",
		)
		return "", true
	}

	// Restore the request body so downstream Gin handlers can bind it normally.
	c.Request.Body = io.NopCloser(bytes.NewBuffer(bodyBytes))

	if len(bodyBytes) == 0 {
		return "", false
	}

	var payload struct {
		Mobile string `json:"mobile"`
	}
	if err := json.Unmarshal(bodyBytes, &payload); err != nil {
		return "", false
	}

	return NormalizeMobile(payload.Mobile), false
}
