package models

import (
	"time"

	"github.com/google/uuid"
)

// ContactMessage stores public contact form submissions from /contact.
type ContactMessage struct {
	ID          uuid.UUID `gorm:"type:uuid;default:gen_random_uuid();primaryKey" json:"id"`
	Name        string    `gorm:"type:varchar(150);not null" json:"name"`
	Email       string    `gorm:"type:varchar(255);not null" json:"email"`
	ContactInfo *string   `gorm:"type:varchar(150)" json:"contact_info,omitempty"`
	Message     string    `gorm:"type:text;not null" json:"message"`
	Status      string    `gorm:"type:varchar(30);not null;default:'new'" json:"status"`
	CreatedAt   time.Time `gorm:"autoCreateTime" json:"created_at"`
}

// CollabRequest stores collaboration & job applications submitted via /collab.
type CollabRequest struct {
	ID                 uuid.UUID  `gorm:"type:uuid;default:gen_random_uuid();primaryKey" json:"id"`
	UserID             *uuid.UUID `gorm:"type:uuid;index" json:"user_id,omitempty"`
	User               *User      `gorm:"foreignKey:UserID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	FullName           string     `gorm:"type:varchar(150);not null" json:"full_name"`
	Phone              string     `gorm:"type:varchar(20);not null" json:"phone"`
	Email              string     `gorm:"type:varchar(255);not null" json:"email"`
	CollabType         string     `gorm:"type:varchar(100);not null" json:"collab_type"`
	Message            string     `gorm:"type:text;not null" json:"message"`
	ResumeFilename     *string    `gorm:"type:varchar(255)" json:"resume_filename,omitempty"`
	ResumeOriginalName *string    `gorm:"type:varchar(255)" json:"resume_original_name,omitempty"`
	ResumeMIME         *string    `gorm:"type:varchar(100)" json:"resume_mime,omitempty"`
	ResumeSize         *int64     `json:"resume_size,omitempty"`
	Status             string     `gorm:"type:varchar(30);not null;default:'new'" json:"status"`
	CreatedAt          time.Time  `gorm:"autoCreateTime" json:"created_at"`
}
