package dto

import "testing"

func TestNormalizeIranianMobile(t *testing.T) {
	cases := []struct {
		input string
		want  string
		ok    bool
	}{
		{"09123456789", "09123456789", true},
		{"۰۹۱۲۳۴۵۶۷۸۹", "09123456789", true},
		{"٠٩١٢-٣٤٥ ٦٧٨٩", "09123456789", true},
		{"0912 345-6789", "09123456789", true},
		{"08123456789", "", false},
		{"0912345678", "", false},
		{"+989123456789", "", false},
		{"", "", false},
	}

	for _, tc := range cases {
		got, ok := NormalizeIranianMobile(tc.input)
		if ok != tc.ok || got != tc.want {
			t.Fatalf("NormalizeIranianMobile(%q) = (%q, %v), want (%q, %v)", tc.input, got, ok, tc.want, tc.ok)
		}
	}
}

func TestIsAllowedCollabType(t *testing.T) {
	valid := []string{"همکاری فروش", "طراحی و توسعه", "بازاریابی", "سرمایه‌گذاری"}
	for _, v := range valid {
		if !IsAllowedCollabType(v) {
			t.Fatalf("expected %q to be allowed", v)
		}
	}
	if IsAllowedCollabType("نامعتبر") || IsAllowedCollabType("") {
		t.Fatalf("expected invalid collab types to be rejected")
	}
}

func TestIsValidEmail(t *testing.T) {
	if !IsValidEmail("user@kadcoda.ir") {
		t.Fatalf("expected valid email to pass")
	}
	invalid := []string{"", "not-an-email", "a@localhost", "User <user@kadcoda.ir>", "user @kadcoda.ir"}
	for _, v := range invalid {
		if IsValidEmail(v) {
			t.Fatalf("expected %q to fail email validation", v)
		}
	}
}
