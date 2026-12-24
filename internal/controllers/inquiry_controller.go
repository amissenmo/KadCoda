package controllers

import (
	"errors"
	"fmt"
	"net/http"
	"os"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"kadcoda-backend/internal/models/dto"
	"kadcoda-backend/internal/services"
	"kadcoda-backend/pkg/httputil"
	"kadcoda-backend/pkg/security"
	"kadcoda-backend/pkg/storage"
)

const maxCollabRequestBytes = 6 << 20 // 6 MB cap for multipart fields + up to 5 MB resume

// InquiryController handles public contact & collaboration endpoints and admin-only listing & resume download.
type InquiryController struct {
	inquiryService *services.InquiryService
	uploadDir      string
}

// NewInquiryController constructs a new InquiryController.
func NewInquiryController(inquiryService *services.InquiryService, uploadDir string) *InquiryController {
	if strings.TrimSpace(uploadDir) == "" {
		uploadDir = storage.ResolveUploadDir()
	}
	return &InquiryController{
		inquiryService: inquiryService,
		uploadDir:      uploadDir,
	}
}

// SubmitContact handles POST /api/v1/contact
func (ctrl *InquiryController) SubmitContact(c *gin.Context) {
	var req dto.CreateContactRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-contact-request",
			"Invalid Contact Request",
			"لطفاً نام، ایمیل معتبر و متن پیام (حداقل ۱۰ کاراکتر) را به درستی وارد کنید.",
		)
		return
	}

	nameLen := utf8.RuneCountInString(strings.TrimSpace(req.Name))
	msgLen := utf8.RuneCountInString(strings.TrimSpace(req.Message))
	if nameLen < 2 || nameLen > 150 || msgLen < 10 || msgLen > 3000 || !dto.IsValidEmail(req.Email) {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-contact-request",
			"Invalid Contact Request",
			"لطفاً نام، ایمیل معتبر و متن پیام (حداقل ۱۰ و حداکثر ۳۰۰۰ کاراکتر) را به درستی وارد کنید.",
		)
		return
	}

	record, err := ctrl.inquiryService.CreateContact(c.Request.Context(), req)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/contact-create-failed",
			"Contact Submission Failed",
			"خطا در ثبت پیام شما. لطفاً دقایقی دیگر مجدداً تلاش کنید.",
		)
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"id":      record.ID,
		"message": "پیام شما با موفقیت ثبت شد. به زودی با شما تماس خواهیم گرفت.",
	})
}

// SubmitCollab handles POST /api/v1/collab (multipart/form-data with optional PDF/DOCX resume)
func (ctrl *InquiryController) SubmitCollab(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxCollabRequestBytes)

	if err := c.Request.ParseMultipartForm(maxCollabRequestBytes); err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			httputil.AbortWithProblem(
				c,
				http.StatusRequestEntityTooLarge,
				"https://kadcoda.ir/probs/file-too-large",
				"Payload Too Large",
				"حجم درخواست یا فایل رزومه بیشتر از حد مجاز (۵ مگابایت) است.",
			)
			return
		}
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-collab-request",
			"Invalid Multipart Form",
			"فرمت درخواست همکاری معتبر نیست.",
		)
		return
	}

	fullName := strings.TrimSpace(c.PostForm("full_name"))
	phoneRaw := strings.TrimSpace(c.PostForm("phone"))
	email := strings.TrimSpace(c.PostForm("email"))
	collabType := strings.TrimSpace(c.PostForm("collab_type"))
	message := strings.TrimSpace(c.PostForm("message"))

	fullNameLen := utf8.RuneCountInString(fullName)
	if fullNameLen < 2 || fullNameLen > 150 {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-collab-request",
			"Invalid Full Name",
			"نام و نام خانوادگی باید بین ۲ تا ۱۵۰ کاراکتر باشد.",
		)
		return
	}

	normalizedPhone, ok := dto.NormalizeIranianMobile(phoneRaw)
	if !ok {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-collab-request",
			"Invalid Phone Number",
			"شماره تماس باید یک شماره موبایل معتبر ایرانی (مانند 09123456789) باشد.",
		)
		return
	}

	if !dto.IsValidEmail(email) {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-collab-request",
			"Invalid Email",
			"لطفاً یک آدرس ایمیل معتبر وارد کنید.",
		)
		return
	}

	if !dto.IsAllowedCollabType(collabType) {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-collab-request",
			"Invalid Collaboration Type",
			"نوع همکاری انتخاب‌شده معتبر نیست.",
		)
		return
	}

	msgLen := utf8.RuneCountInString(message)
	if msgLen < 10 || msgLen > 3000 {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-collab-request",
			"Invalid Message",
			"توضیحات درخواست همکاری باید بین ۱۰ تا ۳۰۰۰ کاراکتر باشد.",
		)
		return
	}

	// Optional JWT extraction: attach UserID if a valid Bearer token is present; ignore invalid/missing tokens.
	var userID *uuid.UUID
	authHeader := strings.TrimSpace(c.GetHeader("Authorization"))
	if strings.HasPrefix(strings.ToLower(authHeader), "bearer ") {
		rawToken := strings.TrimSpace(authHeader[7:])
		if claims, err := security.ValidateAccessToken(rawToken); err == nil && claims != nil {
			if parsedUID, parseErr := uuid.Parse(claims.UserID); parseErr == nil {
				userID = &parsedUID
			}
		}
	}

	input := dto.CreateCollabInput{
		UserID:     userID,
		FullName:   fullName,
		Phone:      normalizedPhone,
		Email:      email,
		CollabType: collabType,
		Message:    message,
	}

	var storedResume *storage.StoredResumeFile
	fileHeader, err := c.FormFile("resume")
	if err != nil && !errors.Is(err, http.ErrMissingFile) {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			httputil.AbortWithProblem(
				c,
				http.StatusRequestEntityTooLarge,
				"https://kadcoda.ir/probs/file-too-large",
				"Resume Too Large",
				"حجم فایل رزومه نباید بیشتر از ۵ مگابایت باشد.",
			)
			return
		}
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-upload",
			"Invalid Resume Upload",
			"خطا در دریافت فایل رزومه ارسالی.",
		)
		return
	}

	if fileHeader != nil {
		if fileHeader.Size > storage.MaxResumeUploadBytes {
			httputil.AbortWithProblem(
				c,
				http.StatusRequestEntityTooLarge,
				"https://kadcoda.ir/probs/file-too-large",
				"Resume Too Large",
				"حجم فایل رزومه نباید بیشتر از ۵ مگابایت باشد.",
			)
			return
		}

		src, openErr := fileHeader.Open()
		if openErr != nil {
			httputil.AbortWithProblem(
				c,
				http.StatusBadRequest,
				"https://kadcoda.ir/probs/invalid-upload",
				"Unable to Read Resume",
				"خطا در خواندن فایل رزومه ارسالی.",
			)
			return
		}
		defer src.Close()

		stored, saveErr := storage.SaveResume(ctrl.uploadDir, src, fileHeader.Filename, storage.MaxResumeUploadBytes)
		if saveErr != nil {
			switch {
			case errors.Is(saveErr, storage.ErrResumeTooLarge):
				httputil.AbortWithProblem(
					c,
					http.StatusRequestEntityTooLarge,
					"https://kadcoda.ir/probs/file-too-large",
					"Resume Too Large",
					"حجم فایل رزومه نباید بیشتر از ۵ مگابایت باشد.",
				)
			case errors.Is(saveErr, storage.ErrEmptyResumeFile), errors.Is(saveErr, storage.ErrUnsupportedResumeType):
				httputil.AbortWithProblem(
					c,
					http.StatusBadRequest,
					"https://kadcoda.ir/probs/unsupported-media-type",
					"Unsupported Resume Format",
					"تنها فایل‌های معتبر PDF و DOCX با حداکثر حجم ۵ مگابایت مجاز هستند.",
				)
			default:
				httputil.AbortWithProblem(
					c,
					http.StatusInternalServerError,
					"https://kadcoda.ir/probs/upload-failed",
					"Resume Storage Failed",
					"خطا در ذخیره‌سازی فایل رزومه.",
				)
			}
			return
		}

		storedResume = stored
		input.ResumeFilename = &stored.Filename
		input.ResumeOriginalName = &stored.OriginalName
		input.ResumeMIME = &stored.ContentType
		input.ResumeSize = &stored.Size
	}

	record, err := ctrl.inquiryService.CreateCollab(c.Request.Context(), input)
	if err != nil {
		// Clean up orphaned file if DB persistence fails.
		if storedResume != nil && storedResume.AbsolutePath != "" {
			_ = os.Remove(storedResume.AbsolutePath)
		}
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/collab-create-failed",
			"Collaboration Submission Failed",
			"خطا در ثبت درخواست همکاری. لطفاً دقایقی دیگر مجدداً تلاش کنید.",
		)
		return
	}

	// Never expose internal resume filename or disk path to public callers.
	c.JSON(http.StatusCreated, gin.H{
		"id":         record.ID,
		"message":    "درخواست همکاری شما با موفقیت ثبت شد. تیم ما پس از بررسی با شما تماس خواهد گرفت.",
		"has_resume": record.ResumeFilename != nil,
	})
}

// ListAdminContacts handles GET /api/v1/admin/contacts
func (ctrl *InquiryController) ListAdminContacts(c *gin.Context) {
	page, pageSize := parseInquiryPagination(c)
	result, err := ctrl.inquiryService.ListContacts(c.Request.Context(), page, pageSize)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/contacts-list-failed",
			"Failed to Load Contact Messages",
			"خطا در دریافت لیست پیام‌های تماس با ما.",
		)
		return
	}

	c.JSON(http.StatusOK, result)
}

// ListAdminCollabs handles GET /api/v1/admin/collabs
func (ctrl *InquiryController) ListAdminCollabs(c *gin.Context) {
	page, pageSize := parseInquiryPagination(c)
	result, err := ctrl.inquiryService.ListCollabs(c.Request.Context(), page, pageSize)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/collabs-list-failed",
			"Failed to Load Collaboration Requests",
			"خطا در دریافت لیست درخواست‌های همکاری.",
		)
		return
	}

	c.JSON(http.StatusOK, result)
}

// DownloadResume handles GET /api/v1/admin/uploads/resumes/:filename (admin-only private download).
func (ctrl *InquiryController) DownloadResume(c *gin.Context) {
	filename := c.Param("filename")
	targetPath, err := storage.ResolveResumePath(ctrl.uploadDir, filename)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-filename",
			"Invalid Resume Filename",
			"نام فایل رزومه معتبر نیست.",
		)
		return
	}

	info, err := os.Stat(targetPath)
	if err != nil || info.IsDir() {
		httputil.AbortWithProblem(
			c,
			http.StatusNotFound,
			"https://kadcoda.ir/probs/file-not-found",
			"Resume Not Found",
			"فایل رزومه مورد نظر یافت نشد.",
		)
		return
	}

	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Cache-Control", "private, no-store")
	c.Header("Content-Type", storage.ResumeContentTypeFromFilename(filename))
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	c.File(targetPath)
}

func parseInquiryPagination(c *gin.Context) (int, int) {
	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	if err != nil || page < 1 {
		page = 1
	}
	pageSize, err := strconv.Atoi(c.DefaultQuery("page_size", "20"))
	if err != nil || pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}
	return page, pageSize
}
