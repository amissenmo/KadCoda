package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/redis/go-redis/v9"
	"gorm.io/datatypes"
	"gorm.io/gorm"

	"kadcoda-backend/internal/models"
	"kadcoda-backend/internal/models/dto"
	"kadcoda-backend/pkg/middleware"
)

var (
	ErrCourseNotFound       = errors.New("course not found")
	ErrCourseSlugConflict   = errors.New("a course with this slug already exists")
	ErrChapterNotFound      = errors.New("chapter not found")
	ErrInvalidReferenceData = errors.New("referenced instructor or category does not exist")
	ErrCategorySlugConflict = errors.New("a category with this slug already exists")
	ErrInvalidCategoryTitle = errors.New("category title is required")
	ErrInvalidMediaURL      = errors.New("invalid or unsafe media URL")
)

// PaginatedCoursesResult wraps paginated course catalog items with pagination metadata.
type PaginatedCoursesResult struct {
	Items      []models.Course `json:"items"`
	Page       int             `json:"page"`
	Limit      int             `json:"limit"`
	TotalItems int64           `json:"total_items"`
	TotalPages int             `json:"total_pages"`
}

// CourseService encapsulates business logic for the course catalog, categories, syllabus management, and student enrollments.
type CourseService struct {
	db    *gorm.DB
	redis *redis.Client
}

// NewCourseService initializes a new CourseService with an optional Redis client for HTTP cache invalidation.
func NewCourseService(db *gorm.DB, redisClients ...*redis.Client) *CourseService {
	var redisClient *redis.Client
	if len(redisClients) > 0 {
		redisClient = redisClients[0]
	}
	return &CourseService{
		db:    db,
		redis: redisClient,
	}
}

func (s *CourseService) invalidateCatalogCache(ctx context.Context) {
	if s.redis == nil {
		return
	}
	if err := middleware.InvalidateHTTPCache(ctx, s.redis, "cache:http:*"); err != nil {
		log.Printf("[CACHE WARNING] Failed to invalidate catalog HTTP cache in Redis: %v", err)
	}
}

// ListCategories returns all categories ordered alphabetically by title, optionally filtered by category_type.
func (s *CourseService) ListCategories(ctx context.Context, categoryType string) ([]models.Category, error) {
	query := s.db.WithContext(ctx).Model(&models.Category{})
	if ct := strings.ToLower(strings.TrimSpace(categoryType)); ct != "" {
		query = query.Where("category_type = ?", ct)
	}

	var categories []models.Category
	if err := query.Order("title ASC, created_at ASC").Find(&categories).Error; err != nil {
		return nil, fmt.Errorf("failed to list categories: %w", err)
	}

	return categories, nil
}

// CreateCategory creates a new category record for administrators and invalidates cached catalog responses.
func (s *CourseService) CreateCategory(ctx context.Context, req dto.CreateCategoryRequest) (*models.Category, error) {
	title := strings.TrimSpace(req.Title)
	if title == "" {
		title = strings.TrimSpace(req.Name)
	}
	if len([]rune(title)) < 2 {
		return nil, ErrInvalidCategoryTitle
	}

	slug := strings.ToLower(strings.TrimSpace(req.Slug))
	var existingCount int64
	if err := s.db.WithContext(ctx).Model(&models.Category{}).Where("slug = ?", slug).Count(&existingCount).Error; err != nil {
		return nil, fmt.Errorf("failed to check category slug uniqueness: %w", err)
	}
	if existingCount > 0 {
		return nil, ErrCategorySlugConflict
	}

	categoryType := strings.ToLower(strings.TrimSpace(req.CategoryType))
	if categoryType == "" {
		categoryType = models.CategoryTypeCourse
	}

	category := &models.Category{
		Title:        title,
		Slug:         slug,
		CategoryType: categoryType,
	}

	if err := s.db.WithContext(ctx).Create(category).Error; err != nil {
		return nil, fmt.Errorf("failed to create category: %w", err)
	}

	s.invalidateCatalogCache(ctx)
	return category, nil
}

// ListCourses fetches paginated, published courses with optional type, search, and sort filters.
func (s *CourseService) ListCourses(ctx context.Context, filter dto.CourseListFilter) (*PaginatedCoursesResult, error) {
	page := filter.Page
	if page < 1 {
		page = 1
	}
	limit := filter.Limit
	if limit < 1 || limit > 100 {
		limit = 12
	}
	offset := (page - 1) * limit

	query := s.db.WithContext(ctx).
		Model(&models.Course{}).
		Where("status = ?", "published")

	if courseType := strings.TrimSpace(filter.Type); courseType != "" {
		query = query.Where("course_type = ?", courseType)
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		likePattern := "%" + search + "%"
		query = query.Where("title ILIKE ? OR description ILIKE ?", likePattern, likePattern)
	}

	var totalItems int64
	if err := query.Count(&totalItems).Error; err != nil {
		return nil, fmt.Errorf("failed to count courses: %w", err)
	}

	query = applyCourseSort(query, filter.Sort)

	var courses []models.Course
	err := query.
		Preload("Category").
		Preload("Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "avatar_url", "bio", "role")
		}).
		Offset(offset).
		Limit(limit).
		Find(&courses).Error
	if err != nil {
		return nil, fmt.Errorf("failed to query courses: %w", err)
	}

	totalPages := int((totalItems + int64(limit) - 1) / int64(limit))
	if totalPages == 0 {
		totalPages = 1
	}

	return &PaginatedCoursesResult{
		Items:      courses,
		Page:       page,
		Limit:      limit,
		TotalItems: totalItems,
		TotalPages: totalPages,
	}, nil
}

// ListAdminCourses fetches paginated courses across ALL statuses (draft, published, archived) for the admin panel.
func (s *CourseService) ListAdminCourses(ctx context.Context, filter dto.AdminCourseListFilter) (*PaginatedCoursesResult, error) {
	page := filter.Page
	if page < 1 {
		page = 1
	}
	limit := filter.Limit
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	query := s.db.WithContext(ctx).Model(&models.Course{})

	if courseType := strings.TrimSpace(filter.Type); courseType != "" {
		query = query.Where("course_type = ?", courseType)
	}
	if status := strings.TrimSpace(filter.Status); status != "" {
		query = query.Where("status = ?", status)
	}
	if search := strings.TrimSpace(filter.Search); search != "" {
		likePattern := "%" + search + "%"
		query = query.Where("title ILIKE ? OR description ILIKE ? OR slug ILIKE ?", likePattern, likePattern, likePattern)
	}

	var totalItems int64
	if err := query.Count(&totalItems).Error; err != nil {
		return nil, fmt.Errorf("failed to count admin courses: %w", err)
	}

	query = applyCourseSort(query, filter.Sort)

	var courses []models.Course
	err := query.
		Preload("Category").
		Preload("Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "avatar_url", "bio", "role")
		}).
		Preload("Chapters", func(db *gorm.DB) *gorm.DB {
			return db.Order("chapters.sort_order ASC, chapters.created_at ASC")
		}).
		Preload("Chapters.Episodes", func(db *gorm.DB) *gorm.DB {
			return db.Order("episodes.sort_order ASC, episodes.created_at ASC")
		}).
		Offset(offset).
		Limit(limit).
		Find(&courses).Error
	if err != nil {
		return nil, fmt.Errorf("failed to query admin courses: %w", err)
	}

	totalPages := int((totalItems + int64(limit) - 1) / int64(limit))
	if totalPages == 0 {
		totalPages = 1
	}

	return &PaginatedCoursesResult{
		Items:      courses,
		Page:       page,
		Limit:      limit,
		TotalItems: totalItems,
		TotalPages: totalPages,
	}, nil
}

// GetAdminCourseByID retrieves a single course of any status by UUID with preloaded relations for admin editing.
func (s *CourseService) GetAdminCourseByID(ctx context.Context, courseID uuid.UUID) (*models.Course, error) {
	var course models.Course
	err := s.db.WithContext(ctx).
		Preload("Category").
		Preload("Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "avatar_url", "bio", "role")
		}).
		Preload("Chapters", func(db *gorm.DB) *gorm.DB {
			return db.Order("chapters.sort_order ASC, chapters.created_at ASC")
		}).
		Preload("Chapters.Episodes", func(db *gorm.DB) *gorm.DB {
			return db.Order("episodes.sort_order ASC, episodes.created_at ASC")
		}).
		Where("id = ?", courseID).
		First(&course).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCourseNotFound
		}
		return nil, fmt.Errorf("failed to fetch admin course by id: %w", err)
	}

	return &course, nil
}

// GetCourseBySlug retrieves a single course with preloaded Instructor, Category, Chapters, and Episodes ordered by sort_order.
func (s *CourseService) GetCourseBySlug(ctx context.Context, slug string) (*models.Course, error) {
	slug = strings.TrimSpace(slug)
	if slug == "" {
		return nil, ErrCourseNotFound
	}

	var course models.Course
	err := s.db.WithContext(ctx).
		Preload("Category").
		Preload("Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name", "english_name", "avatar_url", "bio", "role")
		}).
		Preload("Chapters", func(db *gorm.DB) *gorm.DB {
			return db.Order("chapters.sort_order ASC, chapters.created_at ASC")
		}).
		Preload("Chapters.Episodes", func(db *gorm.DB) *gorm.DB {
			return db.Order("episodes.sort_order ASC, episodes.created_at ASC")
		}).
		Where("slug = ?", slug).
		First(&course).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrCourseNotFound
		}
		return nil, fmt.Errorf("failed to fetch course by slug: %w", err)
	}

	return &course, nil
}

// CreateCourse creates a new Course record for administrators and invalidates cached catalog responses.
func (s *CourseService) CreateCourse(ctx context.Context, req dto.CreateCourseRequest) (*models.Course, error) {
	slug := strings.TrimSpace(req.Slug)

	if !dto.IsSafeMediaURL(req.CoverURL) || !dto.IsSafeMediaURL(req.PreviewVideoURL) {
		return nil, ErrInvalidMediaURL
	}

	var existingCount int64
	if err := s.db.WithContext(ctx).Model(&models.Course{}).Where("slug = ?", slug).Count(&existingCount).Error; err != nil {
		return nil, fmt.Errorf("failed to check course slug uniqueness: %w", err)
	}
	if existingCount > 0 {
		return nil, ErrCourseSlugConflict
	}

	var instructorCount int64
	if err := s.db.WithContext(ctx).Model(&models.User{}).Where("id = ?", req.InstructorID).Count(&instructorCount).Error; err != nil || instructorCount == 0 {
		return nil, ErrInvalidReferenceData
	}

	var categoryCount int64
	if err := s.db.WithContext(ctx).Model(&models.Category{}).Where("id = ?", req.CategoryID).Count(&categoryCount).Error; err != nil || categoryCount == 0 {
		return nil, ErrInvalidReferenceData
	}

	prerequisitesJSON, err := marshalStringSliceJSON(req.Prerequisites)
	if err != nil {
		return nil, err
	}

	highlightsJSON, err := marshalStringSliceJSON(req.Highlights)
	if err != nil {
		return nil, err
	}

	status := strings.TrimSpace(req.Status)
	if status == "" {
		status = "published"
	}

	finalPrice := req.FinalPrice
	if finalPrice == 0 && req.OriginalPrice > 0 {
		finalPrice = req.OriginalPrice
	}

	var englishTitle *string
	if req.EnglishTitle != nil {
		if trimmed := strings.TrimSpace(*req.EnglishTitle); trimmed != "" {
			englishTitle = &trimmed
		}
	}

	course := &models.Course{
		InstructorID:    req.InstructorID,
		CategoryID:      req.CategoryID,
		Title:           strings.TrimSpace(req.Title),
		EnglishTitle:    englishTitle,
		Slug:            slug,
		Description:     strings.TrimSpace(req.Description),
		CourseType:      req.CourseType,
		OriginalPrice:   req.OriginalPrice,
		FinalPrice:      finalPrice,
		TotalHours:      req.TotalHours,
		Status:          status,
		CoverURL:        strings.TrimSpace(req.CoverURL),
		PreviewVideoURL: strings.TrimSpace(req.PreviewVideoURL),
		Prerequisites:   prerequisitesJSON,
		Highlights:      highlightsJSON,
	}

	if err := s.db.WithContext(ctx).Create(course).Error; err != nil {
		return nil, fmt.Errorf("failed to create course: %w", err)
	}

	s.invalidateCatalogCache(ctx)
	return course, nil
}

// UpdateCourse updates course metadata and optionally synchronizes chapters and episodes inside a GORM transaction.
func (s *CourseService) UpdateCourse(ctx context.Context, courseID uuid.UUID, req dto.UpdateCourseRequest) (*models.Course, error) {
	if req.CoverURL != nil && !dto.IsSafeMediaURL(*req.CoverURL) {
		return nil, ErrInvalidMediaURL
	}
	if req.PreviewVideoURL != nil && !dto.IsSafeMediaURL(*req.PreviewVideoURL) {
		return nil, ErrInvalidMediaURL
	}
	if req.Chapters != nil {
		for _, ch := range *req.Chapters {
			for _, ep := range ch.Episodes {
				if !dto.IsSafeMediaURL(ep.VideoURL) {
					return nil, ErrInvalidMediaURL
				}
			}
		}
	}

	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var course models.Course
		if err := tx.First(&course, "id = ?", courseID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return ErrCourseNotFound
			}
			return fmt.Errorf("failed to find course: %w", err)
		}

		if req.Slug != nil {
			newSlug := strings.TrimSpace(*req.Slug)
			if newSlug != "" && newSlug != course.Slug {
				var slugCount int64
				if err := tx.Model(&models.Course{}).Where("slug = ? AND id <> ?", newSlug, courseID).Count(&slugCount).Error; err != nil {
					return fmt.Errorf("failed to check slug uniqueness: %w", err)
				}
				if slugCount > 0 {
					return ErrCourseSlugConflict
				}
				course.Slug = newSlug
			}
		}

		if req.InstructorID != nil && *req.InstructorID != uuid.Nil {
			var instructorCount int64
			if err := tx.Model(&models.User{}).Where("id = ?", *req.InstructorID).Count(&instructorCount).Error; err != nil || instructorCount == 0 {
				return ErrInvalidReferenceData
			}
			course.InstructorID = *req.InstructorID
		}

		if req.CategoryID != nil && *req.CategoryID != uuid.Nil {
			var categoryCount int64
			if err := tx.Model(&models.Category{}).Where("id = ?", *req.CategoryID).Count(&categoryCount).Error; err != nil || categoryCount == 0 {
				return ErrInvalidReferenceData
			}
			course.CategoryID = *req.CategoryID
		}

		if req.Title != nil {
			course.Title = strings.TrimSpace(*req.Title)
		}
		if req.EnglishTitle != nil {
			trimmed := strings.TrimSpace(*req.EnglishTitle)
			if trimmed == "" {
				course.EnglishTitle = nil
			} else {
				course.EnglishTitle = &trimmed
			}
		}
		if req.Description != nil {
			course.Description = strings.TrimSpace(*req.Description)
		}
		if req.CourseType != nil {
			course.CourseType = strings.TrimSpace(*req.CourseType)
		}
		if req.OriginalPrice != nil {
			course.OriginalPrice = *req.OriginalPrice
		}
		if req.FinalPrice != nil {
			course.FinalPrice = *req.FinalPrice
		}
		if req.TotalHours != nil {
			course.TotalHours = *req.TotalHours
		}
		if req.Status != nil {
			course.Status = strings.TrimSpace(*req.Status)
		}
		if req.CoverURL != nil {
			course.CoverURL = strings.TrimSpace(*req.CoverURL)
		}
		if req.PreviewVideoURL != nil {
			course.PreviewVideoURL = strings.TrimSpace(*req.PreviewVideoURL)
		}
		if req.Prerequisites != nil {
			prereqJSON, marshalErr := marshalStringSliceJSON(*req.Prerequisites)
			if marshalErr != nil {
				return marshalErr
			}
			course.Prerequisites = prereqJSON
		}
		if req.Highlights != nil {
			highlightsJSON, marshalErr := marshalStringSliceJSON(*req.Highlights)
			if marshalErr != nil {
				return marshalErr
			}
			course.Highlights = highlightsJSON
		}

		if err := tx.Save(&course).Error; err != nil {
			return fmt.Errorf("failed to update course record: %w", err)
		}

		if req.Chapters != nil {
			if err := syncCourseChaptersTx(tx, course.ID, *req.Chapters); err != nil {
				return err
			}
		}

		return nil
	})
	if err != nil {
		return nil, err
	}

	s.invalidateCatalogCache(ctx)
	return s.GetAdminCourseByID(ctx, courseID)
}

func syncCourseChaptersTx(tx *gorm.DB, courseID uuid.UUID, incoming []dto.UpdateChapterItem) error {
	var existingChapters []models.Chapter
	if err := tx.Where("course_id = ?", courseID).Find(&existingChapters).Error; err != nil {
		return fmt.Errorf("failed to load existing chapters: %w", err)
	}

	existingChapterMap := make(map[uuid.UUID]models.Chapter, len(existingChapters))
	for _, ch := range existingChapters {
		existingChapterMap[ch.ID] = ch
	}

	keptChapterIDs := make(map[uuid.UUID]struct{}, len(incoming))

	for idx, chItem := range incoming {
		sortOrder := chItem.SortOrder
		if sortOrder <= 0 {
			sortOrder = idx + 1
		}

		var chapterID uuid.UUID
		if chItem.ID != nil {
			if existing, ok := existingChapterMap[*chItem.ID]; ok {
				existing.Title = strings.TrimSpace(chItem.Title)
				existing.SortOrder = sortOrder
				if err := tx.Save(&existing).Error; err != nil {
					return fmt.Errorf("failed to update chapter %s: %w", existing.ID, err)
				}
				chapterID = existing.ID
			}
		}

		if chapterID == uuid.Nil {
			newChapter := models.Chapter{
				CourseID:  courseID,
				Title:     strings.TrimSpace(chItem.Title),
				SortOrder: sortOrder,
			}
			if err := tx.Create(&newChapter).Error; err != nil {
				return fmt.Errorf("failed to create chapter: %w", err)
			}
			chapterID = newChapter.ID
		}

		keptChapterIDs[chapterID] = struct{}{}

		if err := syncChapterEpisodesTx(tx, courseID, chapterID, chItem.Episodes); err != nil {
			return err
		}
	}

	// Remove chapters omitted from the update payload (along with their episodes)
	chaptersToDelete := make([]uuid.UUID, 0)
	for _, existing := range existingChapters {
		if _, kept := keptChapterIDs[existing.ID]; !kept {
			chaptersToDelete = append(chaptersToDelete, existing.ID)
		}
	}
	if len(chaptersToDelete) > 0 {
		if err := tx.Where("chapter_id IN ?", chaptersToDelete).Delete(&models.Episode{}).Error; err != nil {
			return fmt.Errorf("failed to delete episodes of removed chapters: %w", err)
		}
		if err := tx.Where("course_id = ? AND id IN ?", courseID, chaptersToDelete).Delete(&models.Chapter{}).Error; err != nil {
			return fmt.Errorf("failed to delete removed chapters: %w", err)
		}
	}

	return nil
}

func syncChapterEpisodesTx(tx *gorm.DB, courseID, chapterID uuid.UUID, incoming []dto.UpdateEpisodeItem) error {
	var existingEpisodes []models.Episode
	if err := tx.Where("chapter_id = ?", chapterID).Find(&existingEpisodes).Error; err != nil {
		return fmt.Errorf("failed to load existing episodes: %w", err)
	}

	existingEpMap := make(map[uuid.UUID]models.Episode, len(existingEpisodes))
	for _, ep := range existingEpisodes {
		existingEpMap[ep.ID] = ep
	}

	keptEpisodeIDs := make(map[uuid.UUID]struct{}, len(incoming))
	cID := courseID

	for idx, epItem := range incoming {
		sortOrder := epItem.SortOrder
		if sortOrder <= 0 {
			sortOrder = idx + 1
		}

		var episodeID uuid.UUID
		if epItem.ID != nil {
			if existing, ok := existingEpMap[*epItem.ID]; ok {
				existing.CourseID = &cID
				existing.Title = strings.TrimSpace(epItem.Title)
				existing.Duration = strings.TrimSpace(epItem.Duration)
				existing.VideoURL = strings.TrimSpace(epItem.VideoURL)
				existing.IsFree = epItem.IsFree
				existing.SortOrder = sortOrder
				if err := tx.Save(&existing).Error; err != nil {
					return fmt.Errorf("failed to update episode %s: %w", existing.ID, err)
				}
				episodeID = existing.ID
			}
		}

		if episodeID == uuid.Nil {
			newEp := models.Episode{
				CourseID:  &cID,
				ChapterID: chapterID,
				Title:     strings.TrimSpace(epItem.Title),
				Duration:  strings.TrimSpace(epItem.Duration),
				VideoURL:  strings.TrimSpace(epItem.VideoURL),
				IsFree:    epItem.IsFree,
				SortOrder: sortOrder,
			}
			if err := tx.Create(&newEp).Error; err != nil {
				return fmt.Errorf("failed to create episode: %w", err)
			}
			episodeID = newEp.ID
		}

		keptEpisodeIDs[episodeID] = struct{}{}
	}

	episodesToDelete := make([]uuid.UUID, 0)
	for _, existing := range existingEpisodes {
		if _, kept := keptEpisodeIDs[existing.ID]; !kept {
			episodesToDelete = append(episodesToDelete, existing.ID)
		}
	}
	if len(episodesToDelete) > 0 {
		if err := tx.Where("chapter_id = ? AND id IN ?", chapterID, episodesToDelete).Delete(&models.Episode{}).Error; err != nil {
			return fmt.Errorf("failed to delete removed episodes: %w", err)
		}
	}

	return nil
}

// AddChapter appends a new syllabus Chapter to an existing Course and invalidates cached catalog responses.
func (s *CourseService) AddChapter(ctx context.Context, courseID uuid.UUID, req dto.AddChapterRequest) (*models.Chapter, error) {
	var courseExists int64
	if err := s.db.WithContext(ctx).Model(&models.Course{}).Where("id = ?", courseID).Count(&courseExists).Error; err != nil {
		return nil, fmt.Errorf("failed to verify course existence: %w", err)
	}
	if courseExists == 0 {
		return nil, ErrCourseNotFound
	}

	chapter := &models.Chapter{
		CourseID:  courseID,
		Title:     strings.TrimSpace(req.Title),
		SortOrder: req.SortOrder,
	}

	if err := s.db.WithContext(ctx).Create(chapter).Error; err != nil {
		return nil, fmt.Errorf("failed to create chapter: %w", err)
	}

	s.invalidateCatalogCache(ctx)
	return chapter, nil
}

// AddEpisode appends a new video Episode to an existing Chapter and invalidates cached catalog responses.
func (s *CourseService) AddEpisode(ctx context.Context, chapterID uuid.UUID, req dto.AddEpisodeRequest) (*models.Episode, error) {
	if !dto.IsSafeMediaURL(req.VideoURL) {
		return nil, ErrInvalidMediaURL
	}

	var chapter models.Chapter
	if err := s.db.WithContext(ctx).First(&chapter, "id = ?", chapterID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, ErrChapterNotFound
		}
		return nil, fmt.Errorf("failed to verify chapter existence: %w", err)
	}

	courseID := chapter.CourseID
	episode := &models.Episode{
		CourseID:  &courseID,
		ChapterID: chapter.ID,
		Title:     strings.TrimSpace(req.Title),
		Duration:  strings.TrimSpace(req.Duration),
		VideoURL:  strings.TrimSpace(req.VideoURL),
		IsFree:    req.IsFree,
		SortOrder: req.SortOrder,
	}

	if err := s.db.WithContext(ctx).Create(episode).Error; err != nil {
		return nil, fmt.Errorf("failed to create episode: %w", err)
	}

	s.invalidateCatalogCache(ctx)
	return episode, nil
}

// GetEnrolledCourses returns all courses in which the authenticated student is enrolled, including SpotPlayer license keys and progress.
func (s *CourseService) GetEnrolledCourses(ctx context.Context, userID uuid.UUID) ([]dto.EnrolledCourseResponse, error) {
	var enrollments []models.Enrollment
	err := s.db.WithContext(ctx).
		Preload("Course").
		Preload("Course.Instructor", func(db *gorm.DB) *gorm.DB {
			return db.Select("id", "full_name")
		}).
		Where("user_id = ?", userID).
		Order("enrolled_at DESC").
		Find(&enrollments).Error
	if err != nil {
		return nil, fmt.Errorf("failed to fetch user enrollments: %w", err)
	}

	results := make([]dto.EnrolledCourseResponse, 0, len(enrollments))
	for _, enrollment := range enrollments {
		item := dto.EnrolledCourseResponse{
			EnrollmentID:    enrollment.ID,
			CourseID:        enrollment.CourseID,
			LicenseKey:      enrollment.LicenseKey,
			SpotplayerID:    enrollment.SpotplayerID,
			ProgressPercent: enrollment.ProgressPercent,
			IsCompleted:     enrollment.IsCompleted,
			EnrolledAt:      enrollment.EnrolledAt.UTC().Format(time.RFC3339),
		}

		if enrollment.Course != nil {
			item.Title = enrollment.Course.Title
			item.Slug = enrollment.Course.Slug
			item.CourseType = enrollment.Course.CourseType
			item.CoverURL = enrollment.Course.CoverURL
			item.TotalHours = enrollment.Course.TotalHours
			if enrollment.Course.Instructor != nil {
				item.InstructorName = enrollment.Course.Instructor.FullName
			}
		}

		results = append(results, item)
	}

	return results, nil
}

func applyCourseSort(query *gorm.DB, sort string) *gorm.DB {
	switch sort {
	case "price_asc":
		return query.Order("final_price ASC, created_at DESC")
	case "price_desc":
		return query.Order("final_price DESC, created_at DESC")
	case "oldest":
		return query.Order("created_at ASC")
	case "popular":
		return query.Order("students_count DESC, created_at DESC")
	default: // "newest" or empty
		return query.Order("created_at DESC")
	}
}

func marshalStringSliceJSON(items []string) (datatypes.JSON, error) {
	if len(items) == 0 {
		return datatypes.JSON([]byte("[]")), nil
	}
	raw, err := json.Marshal(items)
	if err != nil {
		return nil, fmt.Errorf("failed to serialize JSON array: %w", err)
	}
	return datatypes.JSON(raw), nil
}
