package controllers

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"kadcoda-backend/internal/models/dto"
	"kadcoda-backend/internal/services"
	"kadcoda-backend/pkg/httputil"
)

// CertificateController handles admin course rosters, completion toggles, certificate issuance,
// authenticated student certificate listing, and public certificate verification.
type CertificateController struct {
	certificateService *services.CertificateService
}

// NewCertificateController constructs a new CertificateController instance.
func NewCertificateController(certificateService *services.CertificateService) *CertificateController {
	return &CertificateController{
		certificateService: certificateService,
	}
}

// ListCourseStudents handles GET /api/v1/admin/courses/:id/students
func (ctrl *CertificateController) ListCourseStudents(c *gin.Context) {
	courseID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Course ID",
			"The course ID parameter must be a valid UUID.",
		)
		return
	}

	result, err := ctrl.certificateService.ListCourseStudents(c.Request.Context(), courseID)
	if err != nil {
		if errors.Is(err, services.ErrCourseNotFound) {
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/course-not-found",
				"Course Not Found",
				"دوره مورد نظر یافت نشد.",
			)
			return
		}
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Failed to Fetch Course Students",
			"خطا در دریافت لیست دانشجویان دوره.",
		)
		return
	}

	c.JSON(http.StatusOK, result)
}

// UpdateEnrollmentCompletion handles PATCH /api/v1/admin/courses/:id/students/:studentId/completion
func (ctrl *CertificateController) UpdateEnrollmentCompletion(c *gin.Context) {
	courseID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Course ID",
			"The course ID parameter must be a valid UUID.",
		)
		return
	}

	studentID, err := uuid.Parse(c.Param("studentId"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Student ID",
			"The student ID parameter must be a valid UUID.",
		)
		return
	}

	var req dto.UpdateEnrollmentCompletionRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.Completed == nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-request",
			"Invalid Completion Payload",
			"فیلد boolean به نام 'completed' الزامی است.",
		)
		return
	}

	if err := ctrl.certificateService.UpdateEnrollmentCompletion(c.Request.Context(), courseID, studentID, *req.Completed); err != nil {
		if errors.Is(err, services.ErrEnrollmentNotFound) {
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/enrollment-not-found",
				"Enrollment Not Found",
				"ثبت‌نام دانشجو در این دوره یافت نشد.",
			)
			return
		}
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Failed to Update Completion",
			"خطا در بروزرسانی وضعیت تکمیل دوره دانشجو.",
		)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":   "وضعیت تکمیل دوره دانشجو با موفقیت بروزرسانی شد",
		"completed": *req.Completed,
	})
}

// GetAdminCertificateDetail handles GET /api/v1/admin/courses/:id/students/:studentId/certificate
func (ctrl *CertificateController) GetAdminCertificateDetail(c *gin.Context) {
	courseID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Course ID",
			"The course ID parameter must be a valid UUID.",
		)
		return
	}

	studentID, err := uuid.Parse(c.Param("studentId"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Student ID",
			"The student ID parameter must be a valid UUID.",
		)
		return
	}

	detail, err := ctrl.certificateService.GetAdminCertificateDetail(c.Request.Context(), courseID, studentID)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrCourseNotFound):
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/course-not-found",
				"Course Not Found",
				"دوره مورد نظر یافت نشد.",
			)
		case errors.Is(err, services.ErrEnrollmentNotFound):
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/enrollment-not-found",
				"Enrollment Not Found",
				"ثبت‌نام دانشجو در این دوره یافت نشد.",
			)
		default:
			httputil.AbortWithProblem(
				c,
				http.StatusInternalServerError,
				"https://kadcoda.ir/probs/internal-server-error",
				"Failed to Fetch Certificate Detail",
				"خطا در دریافت اطلاعات گواهی‌نامه دانشجو.",
			)
		}
		return
	}

	c.JSON(http.StatusOK, detail)
}

// IssueOrUpdateCertificate handles POST /api/v1/admin/courses/:id/students/:studentId/certificate
func (ctrl *CertificateController) IssueOrUpdateCertificate(c *gin.Context) {
	courseID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Course ID",
			"The course ID parameter must be a valid UUID.",
		)
		return
	}

	studentID, err := uuid.Parse(c.Param("studentId"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Student ID",
			"The student ID parameter must be a valid UUID.",
		)
		return
	}

	var req dto.IssueCertificateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-request",
			"Invalid Certificate Payload",
			"اطلاعات گواهی‌نامه (نمره یا لیست امضاها) معتبر نیست.",
		)
		return
	}

	cert, created, err := ctrl.certificateService.IssueOrUpdateCertificate(c.Request.Context(), courseID, studentID, req)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrInvalidSignature):
			httputil.AbortWithProblem(
				c,
				http.StatusBadRequest,
				"https://kadcoda.ir/probs/invalid-signature",
				"Invalid Certificate Signature",
				"اطلاعات یا آدرس تصویر امضا معتبر نیست. لطفاً تصویر امضا را از طریق سرور آپلود کنید.",
			)
		case errors.Is(err, services.ErrEnrollmentNotFound):
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/enrollment-not-found",
				"Enrollment Not Found",
				"ثبت‌نام دانشجو در این دوره یافت نشد.",
			)
		case errors.Is(err, services.ErrEnrollmentNotCompleted):
			httputil.AbortWithProblem(
				c,
				http.StatusConflict,
				"https://kadcoda.ir/probs/enrollment-not-completed",
				"Course Not Completed",
				"برای صدور گواهی‌نامه ابتدا باید وضعیت دوره دانشجو به «تکمیل شده» تغییر یابد.",
			)
		default:
			httputil.AbortWithProblem(
				c,
				http.StatusInternalServerError,
				"https://kadcoda.ir/probs/internal-server-error",
				"Certificate Issuance Failed",
				"خطا در صدور یا بروزرسانی گواهی‌نامه.",
			)
		}
		return
	}

	statusCode := http.StatusOK
	message := "گواهی‌نامه با موفقیت بروزرسانی شد"
	if created {
		statusCode = http.StatusCreated
		message = "گواهی‌نامه با موفقیت صادر شد"
	}

	c.JSON(statusCode, gin.H{
		"message":     message,
		"certificate": cert,
	})
}

// ListMyCertificates handles GET /api/v1/user/certificates
func (ctrl *CertificateController) ListMyCertificates(c *gin.Context) {
	userID, ok := extractAuthenticatedUserUUID(c)
	if !ok {
		return
	}

	items, err := ctrl.certificateService.ListMyCertificates(c.Request.Context(), userID)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Failed to Fetch Certificates",
			"خطا در دریافت لیست گواهی‌نامه‌های شما.",
		)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"items": items,
		"total": len(items),
	})
}

// GetPublicCertificate handles GET /api/v1/certificates/:credentialId
func (ctrl *CertificateController) GetPublicCertificate(c *gin.Context) {
	credentialID := c.Param("credentialId")

	cert, err := ctrl.certificateService.GetPublicCertificate(c.Request.Context(), credentialID)
	if err != nil {
		if errors.Is(err, services.ErrCertificateNotFound) {
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/certificate-not-found",
				"Certificate Not Found",
				"گواهی‌نامه‌ای با این شناسه یافت نشد.",
			)
			return
		}

		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Certificate Verification Failed",
			"خطا در استعلام گواهی‌نامه.",
		)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"certificate": cert,
	})
}
