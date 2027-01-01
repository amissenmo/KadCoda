package security

import "strings"

// MaskMobile redacts the middle digits of a mobile number for privacy-safe logging
// (e.g., "09331516505" -> "0933***6505").
func MaskMobile(mobile string) string {
	trimmed := strings.TrimSpace(mobile)
	if trimmed == "" {
		return ""
	}

	runes := []rune(trimmed)
	if len(runes) < 8 {
		return "***"
	}

	return string(runes[:4]) + "***" + string(runes[len(runes)-4:])
}
