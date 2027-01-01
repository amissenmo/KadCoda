package security

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestMaskMobile(t *testing.T) {
	cases := []struct {
		name  string
		input string
		want  string
	}{
		{name: "standard 11-digit Iranian mobile", input: "09331516505", want: "0933***6505"},
		{name: "trimmed whitespace", input: "  09123456789  ", want: "0912***6789"},
		{name: "international format", input: "+989123456789", want: "+989***6789"},
		{name: "short value redacted fully", input: "09123", want: "***"},
		{name: "empty value remains empty", input: "   ", want: ""},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			assert.Equal(t, tc.want, MaskMobile(tc.input))
		})
	}
}
