package database

import (
	"fmt"
	"log"
	"os"
	"strings"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"kadcoda-backend/internal/models"
	"kadcoda-backend/pkg/security"
)

const (
	defaultAdminFullName       = "مدیر سیستم"
	defaultTestStudentFullName = "دانشجوی تست"
)

// SeedDefaultUsers idempotently seeds the initial Admin account and an optional Test Student account
// from environment variables. Existing accounts are never overwritten or modified on restart.
func SeedDefaultUsers(db *gorm.DB) error {
	if db == nil {
		return fmt.Errorf("cannot run SeedDefaultUsers on a nil gorm.DB instance")
	}

	adminMobile := strings.TrimSpace(os.Getenv("ADMIN_MOBILE"))
	adminPassword := strings.TrimSpace(os.Getenv("ADMIN_PASSWORD"))
	adminFullName := strings.TrimSpace(getEnv("ADMIN_FULL_NAME", defaultAdminFullName))

	if adminMobile != "" && adminPassword != "" {
		if err := seedUserIfNotExists(db, adminMobile, adminPassword, adminFullName, models.RoleAdmin); err != nil {
			return fmt.Errorf("failed to seed admin user: %w", err)
		}
	} else {
		log.Println("Skipping default admin user seed: ADMIN_MOBILE or ADMIN_PASSWORD is not set")
	}

	studentMobile := strings.TrimSpace(os.Getenv("TEST_STUDENT_MOBILE"))
	studentPassword := strings.TrimSpace(os.Getenv("TEST_STUDENT_PASSWORD"))
	studentFullName := strings.TrimSpace(getEnv("TEST_STUDENT_FULL_NAME", defaultTestStudentFullName))

	if studentMobile != "" && studentPassword != "" {
		if err := seedUserIfNotExists(db, studentMobile, studentPassword, studentFullName, models.RoleStudent); err != nil {
			return fmt.Errorf("failed to seed test student user: %w", err)
		}
	}

	return nil
}

func seedUserIfNotExists(db *gorm.DB, mobile, password, fullName, role string) error {
	var existingCount int64
	if err := db.Model(&models.User{}).Where("mobile = ?", mobile).Count(&existingCount).Error; err != nil {
		return fmt.Errorf("failed to check existing user for mobile %s: %w", mobile, err)
	}
	if existingCount > 0 {
		log.Printf("Seed skipped: %s user with mobile %s already exists", role, mobile)
		return nil
	}

	passwordHash, err := security.HashPassword(password)
	if err != nil {
		return fmt.Errorf("failed to hash password for %s user: %w", role, err)
	}

	user := models.User{
		Mobile:           mobile,
		FullName:         fullName,
		PasswordHash:     passwordHash,
		Role:             role,
		Status:           models.UserStatusActive,
		IsVerified:       true,
		HasSupportAccess: true,
	}

	result := db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "mobile"}},
		DoNothing: true,
	}).Create(&user)
	if result.Error != nil {
		return fmt.Errorf("failed to insert %s user: %w", role, result.Error)
	}

	if result.RowsAffected > 0 {
		log.Printf("Seeded default %s user (mobile: %s)", role, mobile)
	}

	return nil
}
