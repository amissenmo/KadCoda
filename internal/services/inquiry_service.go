package services

import (
	"context"
	"fmt"
	"math"
	"strings"

	"gorm.io/gorm"

	"kadcoda-backend/internal/models"
	"kadcoda-backend/internal/models/dto"
)

// InquiryService manages public contact inquiries and collaboration applications.
type InquiryService struct {
	db *gorm.DB
}

// NewInquiryService constructs a new InquiryService instance.
func NewInquiryService(db *gorm.DB) *InquiryService {
	return &InquiryService{db: db}
}

// CreateContact validates and persists a public contact message.
func (s *InquiryService) CreateContact(ctx context.Context, req dto.CreateContactRequest) (*models.ContactMessage, error) {
	if s.db == nil {
		return nil, fmt.Errorf("database connection is not initialized")
	}

	name := strings.TrimSpace(req.Name)
	email := strings.ToLower(strings.TrimSpace(req.Email))
	message := strings.TrimSpace(req.Message)
	contactInfoTrimmed := strings.TrimSpace(req.ContactInfo)

	var contactInfoPtr *string
	if contactInfoTrimmed != "" {
		contactInfoPtr = &contactInfoTrimmed
	}

	record := &models.ContactMessage{
		Name:        name,
		Email:       email,
		ContactInfo: contactInfoPtr,
		Message:     message,
		Status:      "new",
	}

	if err := s.db.WithContext(ctx).Create(record).Error; err != nil {
		return nil, fmt.Errorf("failed to persist contact message: %w", err)
	}

	return record, nil
}

// ListContacts returns a paginated list of contact messages ordered newest first.
func (s *InquiryService) ListContacts(ctx context.Context, page, pageSize int) (*dto.PaginatedContactsResponse, error) {
	if s.db == nil {
		return nil, fmt.Errorf("database connection is not initialized")
	}

	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	var total int64
	if err := s.db.WithContext(ctx).Model(&models.ContactMessage{}).Count(&total).Error; err != nil {
		return nil, fmt.Errorf("failed to count contact messages: %w", err)
	}

	var rows []models.ContactMessage
	offset := (page - 1) * pageSize
	if err := s.db.WithContext(ctx).
		Order("created_at DESC").
		Limit(pageSize).
		Offset(offset).
		Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("failed to list contact messages: %w", err)
	}

	items := make([]dto.ContactMessageResponse, 0, len(rows))
	for _, r := range rows {
		items = append(items, dto.ContactMessageResponse{
			ID:          r.ID,
			Name:        r.Name,
			Email:       r.Email,
			ContactInfo: r.ContactInfo,
			Message:     r.Message,
			Status:      r.Status,
			CreatedAt:   r.CreatedAt,
		})
	}

	totalPages := int(math.Ceil(float64(total) / float64(pageSize)))
	if totalPages < 1 && total > 0 {
		totalPages = 1
	}

	return &dto.PaginatedContactsResponse{
		Items:      items,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	}, nil
}

// CreateCollab persists a collaboration application with optional private resume metadata.
func (s *InquiryService) CreateCollab(ctx context.Context, input dto.CreateCollabInput) (*models.CollabRequest, error) {
	if s.db == nil {
		return nil, fmt.Errorf("database connection is not initialized")
	}

	record := &models.CollabRequest{
		UserID:             input.UserID,
		FullName:           strings.TrimSpace(input.FullName),
		Phone:              strings.TrimSpace(input.Phone),
		Email:              strings.ToLower(strings.TrimSpace(input.Email)),
		CollabType:         strings.TrimSpace(input.CollabType),
		Message:            strings.TrimSpace(input.Message),
		ResumeFilename:     input.ResumeFilename,
		ResumeOriginalName: input.ResumeOriginalName,
		ResumeMIME:         input.ResumeMIME,
		ResumeSize:         input.ResumeSize,
		Status:             "new",
	}

	if err := s.db.WithContext(ctx).Create(record).Error; err != nil {
		return nil, fmt.Errorf("failed to persist collaboration request: %w", err)
	}

	return record, nil
}

// ListCollabs returns a paginated list of collaboration applications for admins,
// exposing admin-authenticated resume download URLs instead of public paths.
func (s *InquiryService) ListCollabs(ctx context.Context, page, pageSize int) (*dto.PaginatedCollabsResponse, error) {
	if s.db == nil {
		return nil, fmt.Errorf("database connection is not initialized")
	}

	if page < 1 {
		page = 1
	}
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}

	var total int64
	if err := s.db.WithContext(ctx).Model(&models.CollabRequest{}).Count(&total).Error; err != nil {
		return nil, fmt.Errorf("failed to count collaboration requests: %w", err)
	}

	var rows []models.CollabRequest
	offset := (page - 1) * pageSize
	if err := s.db.WithContext(ctx).
		Order("created_at DESC").
		Limit(pageSize).
		Offset(offset).
		Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("failed to list collaboration requests: %w", err)
	}

	items := make([]dto.CollabRequestResponse, 0, len(rows))
	for _, r := range rows {
		hasResume := r.ResumeFilename != nil && strings.TrimSpace(*r.ResumeFilename) != ""
		var downloadURL *string
		if hasResume {
			u := "/api/v1/admin/uploads/resumes/" + strings.TrimSpace(*r.ResumeFilename)
			downloadURL = &u
		}

		items = append(items, dto.CollabRequestResponse{
			ID:                 r.ID,
			UserID:             r.UserID,
			FullName:           r.FullName,
			Phone:              r.Phone,
			Email:              r.Email,
			CollabType:         r.CollabType,
			Message:            r.Message,
			HasResume:          hasResume,
			ResumeOriginalName: r.ResumeOriginalName,
			ResumeMIME:         r.ResumeMIME,
			ResumeSize:         r.ResumeSize,
			ResumeDownloadURL:  downloadURL,
			Status:             r.Status,
			CreatedAt:          r.CreatedAt,
		})
	}

	totalPages := int(math.Ceil(float64(total) / float64(pageSize)))
	if totalPages < 1 && total > 0 {
		totalPages = 1
	}

	return &dto.PaginatedCollabsResponse{
		Items:      items,
		Total:      total,
		Page:       page,
		PageSize:   pageSize,
		TotalPages: totalPages,
	}, nil
}
