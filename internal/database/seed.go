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

	devDefaultAdminMobile   = "09331516505"
	devDefaultAdminPassword = "123456"

	devDefaultStudentMobile   = "09198786505"
	devDefaultStudentPassword = "123456"
)

type seedAccountSpec struct {
	Mobile          string
	Password        string
	FullName        string
	Role            string
	UsedDevFallback bool
}

// resolveSeedAccounts resolves admin and test-student seed definitions from environment variables.
// Development fallback defaults are strictly gated to APP_ENV=development.
func resolveSeedAccounts(getenv func(string) string) []seedAccountSpec {
	isDevEnv := strings.EqualFold(strings.TrimSpace(getenv("APP_ENV")), "development")
	accounts := make([]seedAccountSpec, 0, 2)

	adminMobile := strings.TrimSpace(getenv("ADMIN_MOBILE"))
	adminPassword := strings.TrimSpace(getenv("ADMIN_PASSWORD"))
	adminFullName := strings.TrimSpace(getenv("ADMIN_FULL_NAME"))
	if adminFullName == "" {
		adminFullName = defaultAdminFullName
	}

	if adminMobile != "" && adminPassword != "" {
		accounts = append(accounts, seedAccountSpec{
			Mobile:   adminMobile,
			Password: adminPassword,
			FullName: adminFullName,
			Role:     models.RoleAdmin,
		})
	} else if isDevEnv {
		accounts = append(accounts, seedAccountSpec{
			Mobile:          devDefaultAdminMobile,
			Password:        devDefaultAdminPassword,
			FullName:        adminFullName,
			Role:            models.RoleAdmin,
			UsedDevFallback: true,
		})
	}

	studentMobile := strings.TrimSpace(getenv("TEST_STUDENT_MOBILE"))
	studentPassword := strings.TrimSpace(getenv("TEST_STUDENT_PASSWORD"))
	studentFullName := strings.TrimSpace(getenv("TEST_STUDENT_FULL_NAME"))
	if studentFullName == "" {
		studentFullName = defaultTestStudentFullName
	}

	if studentMobile != "" && studentPassword != "" {
		accounts = append(accounts, seedAccountSpec{
			Mobile:   studentMobile,
			Password: studentPassword,
			FullName: studentFullName,
			Role:     models.RoleStudent,
		})
	} else if isDevEnv {
		accounts = append(accounts, seedAccountSpec{
			Mobile:          devDefaultStudentMobile,
			Password:        devDefaultStudentPassword,
			FullName:        studentFullName,
			Role:            models.RoleStudent,
			UsedDevFallback: true,
		})
	}

	return accounts
}

// SeedDefaultUsers idempotently seeds the initial Admin account and an optional Test Student account
// from environment variables. Development fallback defaults only activate when APP_ENV=development.
// Existing accounts are never overwritten or modified on restart.
func SeedDefaultUsers(db *gorm.DB) error {
	if db == nil {
		return fmt.Errorf("cannot run SeedDefaultUsers on a nil gorm.DB instance")
	}

	accounts := resolveSeedAccounts(os.Getenv)
	seededAdmin := false

	for _, acc := range accounts {
		if acc.Role == models.RoleAdmin {
			seededAdmin = true
		}
		if acc.UsedDevFallback {
			log.Printf("[DEV SEED] WARNING: Using development fallback credentials for %s user (mobile: %s). Never use these in production.", acc.Role, acc.Mobile)
		}
		if err := seedUserIfNotExists(db, acc.Mobile, acc.Password, acc.FullName, acc.Role); err != nil {
			return fmt.Errorf("failed to seed %s user: %w", acc.Role, err)
		}
	}

	if !seededAdmin {
		log.Println("Skipping default admin user seed: ADMIN_MOBILE or ADMIN_PASSWORD is not set")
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

// SeedCategories idempotently seeds starter Persian course categories across all environments
// using ON CONFLICT (slug) DO NOTHING.
func SeedCategories(db *gorm.DB) error {
	if db == nil {
		return fmt.Errorf("cannot run SeedCategories on a nil gorm.DB instance")
	}

	starterCategories := []models.Category{
		{
			Title:        "برنامه‌نویسی",
			Slug:         "programming",
			CategoryType: models.CategoryTypeCourse,
		},
		{
			Title:        "هوش مصنوعی",
			Slug:         "ai",
			CategoryType: models.CategoryTypeCourse,
		},
		{
			Title:        "توسعه وب",
			Slug:         "web-development",
			CategoryType: models.CategoryTypeCourse,
		},
		{
			Title:        "پایگاه داده",
			Slug:         "database",
			CategoryType: models.CategoryTypeCourse,
		},
		{
			Title:        "دواپس و امنیت",
			Slug:         "devops-security",
			CategoryType: models.CategoryTypeCourse,
		},
		{
			Title:        "مقالات برنامه‌نویسی",
			Slug:         "article-programming",
			CategoryType: models.CategoryTypeArticle,
		},
		{
			Title:        "هوش مصنوعی و دیتا",
			Slug:         "article-ai",
			CategoryType: models.CategoryTypeArticle,
		},
		{
			Title:        "مهندسی نرم‌افزار",
			Slug:         "article-software-engineering",
			CategoryType: models.CategoryTypeArticle,
		},
		{
			Title:        "مسیر شغلی و یادگیری",
			Slug:         "article-career",
			CategoryType: models.CategoryTypeArticle,
		},
		{
			Title:        "اخبار فناوری",
			Slug:         "article-tech-news",
			CategoryType: models.CategoryTypeArticle,
		},
	}

	for i := range starterCategories {
		cat := starterCategories[i]
		result := db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "slug"}},
			DoNothing: true,
		}).Create(&cat)
		if result.Error != nil {
			return fmt.Errorf("failed to seed category %s: %w", cat.Slug, result.Error)
		}
		if result.RowsAffected > 0 {
			log.Printf("Seeded default %s category: %s (%s)", cat.CategoryType, cat.Title, cat.Slug)
		}
	}

	return nil
}
