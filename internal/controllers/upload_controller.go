package controllers

import (
	"errors"
	"io"
	"net/http"
	"os"

	"github.com/gin-gonic/gin"

	"kadcoda-backend/pkg/httputil"
	"kadcoda-backend/pkg/storage"
)

const multipartOverheadBytes = 64 << 10

// UploadController handles secure image uploads and confined static serving for certificate signatures.
type UploadController struct {
	uploadDir string
}

// NewUploadController constructs a new UploadController using the configured UPLOAD_DIR.
func NewUploadController(uploadDir string) *UploadController {
	if uploadDir == "" {
		uploadDir = storage.ResolveUploadDir()
	}
	return &UploadController{
		uploadDir: uploadDir,
	}
}

// UploadSignature handles POST /api/v1/admin/uploads/signatures
func (ctrl *UploadController) UploadSignature(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(
		c.Writer,
		c.Request.Body,
		storage.MaxSignatureUploadBytes+multipartOverheadBytes,
	)

	fileHeader, err := c.FormFile("file")
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			httputil.AbortWithProblem(
				c,
				http.StatusRequestEntityTooLarge,
				"https://kadcoda.ir/probs/file-too-large",
				"File Too Large",
				"حجم فایل امضا نباید بیشتر از ۲ مگابایت باشد.",
			)
			return
		}

		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-upload",
			"Invalid Upload Request",
			"فایل امضا در فیلد 'file' ارسال نشده یا معتبر نیست.",
		)
		return
	}

	if fileHeader.Size > storage.MaxSignatureUploadBytes {
		httputil.AbortWithProblem(
			c,
			http.StatusRequestEntityTooLarge,
			"https://kadcoda.ir/probs/file-too-large",
			"File Too Large",
			"حجم فایل امضا نباید بیشتر از ۲ مگابایت باشد.",
		)
		return
	}

	src, err := fileHeader.Open()
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-upload",
			"Unable to Read File",
			"خطا در خواندن فایل ارسالی.",
		)
		return
	}
	defer src.Close()

	data, err := io.ReadAll(io.LimitReader(src, storage.MaxSignatureUploadBytes+1))
	if err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			httputil.AbortWithProblem(
				c,
				http.StatusRequestEntityTooLarge,
				"https://kadcoda.ir/probs/file-too-large",
				"File Too Large",
				"حجم فایل امضا نباید بیشتر از ۲ مگابایت باشد.",
			)
			return
		}

		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-upload",
			"Unable to Read File",
			"خطا در خواندن محتوای فایل ارسالی.",
		)
		return
	}

	stored, err := storage.SaveSignatureImage(ctrl.uploadDir, data)
	if err != nil {
		switch {
		case errors.Is(err, storage.ErrUploadFileTooLarge):
			httputil.AbortWithProblem(
				c,
				http.StatusRequestEntityTooLarge,
				"https://kadcoda.ir/probs/file-too-large",
				"File Too Large",
				"حجم فایل امضا نباید بیشتر از ۲ مگابایت باشد.",
			)
		case errors.Is(err, storage.ErrEmptyUploadFile), errors.Is(err, storage.ErrUnsupportedImageMIME):
			httputil.AbortWithProblem(
				c,
				http.StatusBadRequest,
				"https://kadcoda.ir/probs/unsupported-media-type",
				"Unsupported Signature Image Type",
				"تنها فایل‌های تصویری PNG، JPEG و WebP مجاز هستند.",
			)
		default:
			httputil.AbortWithProblem(
				c,
				http.StatusInternalServerError,
				"https://kadcoda.ir/probs/upload-failed",
				"Signature Upload Failed",
				"خطا در ذخیره‌سازی تصویر امضا.",
			)
		}
		return
	}

	c.JSON(http.StatusCreated, stored)
}

// ServeSignature handles GET /uploads/signatures/:filename safely without directory listing or path traversal.
func (ctrl *UploadController) ServeSignature(c *gin.Context) {
	filename := c.Param("filename")
	targetPath, err := storage.ResolveSignatureFilePath(ctrl.uploadDir, filename)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-filename",
			"Invalid Signature Filename",
			"نام فایل تصویر امضا معتبر نیست.",
		)
		return
	}

	info, err := os.Stat(targetPath)
	if err != nil || info.IsDir() {
		httputil.AbortWithProblem(
			c,
			http.StatusNotFound,
			"https://kadcoda.ir/probs/file-not-found",
			"Signature Not Found",
			"فایل تصویر امضا یافت نشد.",
		)
		return
	}

	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.Header("Content-Disposition", "inline")
	c.File(targetPath)
}
