package server

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
	"gorm.io/gorm"

	"kadcoda-backend/internal/controllers"
	"kadcoda-backend/internal/services"
	"kadcoda-backend/pkg/drm"
	"kadcoda-backend/pkg/httputil"
	"kadcoda-backend/pkg/middleware"
	"kadcoda-backend/pkg/payment"
	"kadcoda-backend/pkg/sms"
	"kadcoda-backend/pkg/storage"
)

// Dependencies aggregates core infrastructure dependencies injected into the HTTP server.
type Dependencies struct {
	DB    *gorm.DB
	Redis *redis.Client
}

// NewRouter initializes the Gin engine, middleware, RFC 7807 fallback handlers, health probes, and /api/v1 routes.
func NewRouter(deps Dependencies) *gin.Engine {
	router := gin.New()
	configureTrustedProxies(router)

	router.Use(middleware.RequestID())
	router.Use(gin.LoggerWithFormatter(structuredLogFormatter))
	router.Use(recoveryMiddleware())
	router.Use(gzip.Gzip(gzip.DefaultCompression))
	router.Use(middleware.SecurityHeaders())
	router.Use(middleware.Cors())

	router.NoRoute(func(c *gin.Context) {
		httputil.AbortWithProblem(
			c,
			http.StatusNotFound,
			"https://kadcoda.ir/probs/not-found",
			"Resource Not Found",
			"The requested endpoint does not exist.",
		)
	})

	router.NoMethod(func(c *gin.Context) {
		httputil.AbortWithProblem(
			c,
			http.StatusMethodNotAllowed,
			"https://kadcoda.ir/probs/method-not-allowed",
			"Method Not Allowed",
			"The HTTP method is not supported for this endpoint.",
		)
	})

	// Initialize Services & Controllers
	smsAPIKey := strings.TrimSpace(os.Getenv("SMS_IR_API_KEY"))
	appEnv := strings.TrimSpace(os.Getenv("APP_ENV"))
	var smsProvider sms.Provider
	if smsAPIKey == "" {
		if strings.EqualFold(appEnv, "production") {
			log.Println("[CRITICAL] SMS_IR_API_KEY is not set in production; SMS OTP delivery will fail until configured")
			smsProvider = sms.NewSmsIrProvider("")
		} else {
			log.Println("[WARNING] SMS_IR_API_KEY is not set; using no-op SMS provider for non-production environment")
			smsProvider = sms.NewNoopProvider()
		}
	} else {
		smsProvider = sms.NewSmsIrProvider(smsAPIKey)
	}
	authService := services.NewAuthService(deps.DB, deps.Redis, smsProvider)
	authController := controllers.NewAuthController(authService)

	courseService := services.NewCourseService(deps.DB, deps.Redis)
	courseController := controllers.NewCourseController(courseService)

	zarinpalGateway := payment.NewZarinpalGateway()
	spotPlayerClient := drm.NewSpotPlayerClient()
	checkoutService := services.NewCheckoutService(deps.DB, zarinpalGateway, spotPlayerClient)
	checkoutController := controllers.NewCheckoutController(checkoutService)

	supportService := services.NewSupportService(deps.DB)
	supportController := controllers.NewSupportController(supportService)

	articleService := services.NewArticleService(deps.DB, deps.Redis)
	articleController := controllers.NewArticleController(articleService)

	userService := services.NewUserService(deps.DB)
	userController := controllers.NewUserController(userService)

	adminService := services.NewAdminService(deps.DB)
	adminController := controllers.NewAdminController(adminService)

	certificateService := services.NewCertificateService(deps.DB, deps.Redis)
	certificateController := controllers.NewCertificateController(certificateService)

	uploadDir := storage.ResolveUploadDir()
	uploadController := controllers.NewUploadController(uploadDir)

	inquiryService := services.NewInquiryService(deps.DB)
	inquiryController := controllers.NewInquiryController(inquiryService, uploadDir)

	// Split Kubernetes/Docker liveness and readiness probes
	readyHandler := readinessHandler(deps, uploadDir)
	router.GET("/healthz", livenessHandler())
	router.GET("/readyz", readyHandler)

	// Public safe serving of uploaded certificate signature images (UUID-validated, no directory listing)
	// NOTE: Private resumes under <uploadDir>/resumes are NEVER served publicly.
	router.GET("/uploads/signatures/:filename", uploadController.ServeSignature)

	v1 := router.Group("/api/v1")
	{
		// Backward-compatible readiness probe used by scripts/deploy.sh
		v1.GET("/health", readyHandler)

		// Authentication & Session endpoints (Fail-closed Rate Limited: 5 req/min per IP, 1 req/min per Mobile for SMS)
		authGroup := v1.Group("/auth")
		authGroup.Use(middleware.RateLimitStrict(deps.Redis, 5, 60))
		{
			authGroup.POST("/otp/send", middleware.RateLimitByMobileStrict(deps.Redis, 1, 60), authController.SendOTP)
			authGroup.POST("/otp/verify", authController.VerifyOTP)
			authGroup.POST("/register", authController.Register)
			authGroup.POST("/login", authController.Login)
			authGroup.POST("/password/reset", authController.ResetPassword)
			authGroup.POST("/refresh", authController.Refresh)
			authGroup.POST("/logout", authController.Logout)
		}

		// Public Categories endpoint (Cached in Redis for 10 minutes)
		v1.GET("/categories", middleware.RedisCache(deps.Redis, 10*time.Minute), courseController.ListCategories)

		// Public Course Catalog endpoints (Cached in Redis for 10 minutes)
		coursesGroup := v1.Group("/courses")
		{
			coursesGroup.GET("", middleware.RedisCache(deps.Redis, 10*time.Minute), courseController.ListCourses)
			coursesGroup.GET("/:slug", middleware.RedisCache(deps.Redis, 10*time.Minute), courseController.GetCourseBySlug)
		}

		// Public CMS Articles endpoints (Cached in Redis for 10 minutes)
		articlesGroup := v1.Group("/articles")
		{
			articlesGroup.GET("", middleware.RedisCache(deps.Redis, 10*time.Minute), articleController.ListArticles)
			articlesGroup.GET("/:slug", middleware.RedisCache(deps.Redis, 10*time.Minute), articleController.GetArticleBySlug)
		}

		// Public Certificate Verification endpoint (Fail-open Rate Limited: 30 req/min per IP, Cached 10 min)
		v1.GET(
			"/certificates/:credentialId",
			middleware.RateLimit(deps.Redis, 30, 60),
			middleware.RedisCache(deps.Redis, 10*time.Minute),
			certificateController.GetPublicCertificate,
		)

		// Public Contact & Collaboration Forms (Fail-closed Rate Limited: 5 req/min per IP)
		v1.POST("/contact", middleware.RateLimitStrict(deps.Redis, 5, 60), inquiryController.SubmitContact)
		v1.POST("/collab", middleware.RateLimitStrict(deps.Redis, 5, 60), inquiryController.SubmitCollab)

		// Public Payment Gateway Callback (Bank redirects directly without JWT headers)
		v1.GET("/checkout/callback", checkoutController.Callback)

		// Authenticated Checkout endpoints (RBAC: student, admin)
		checkoutGroup := v1.Group("/checkout")
		checkoutGroup.Use(middleware.RequireAuth(), middleware.RequireRole("student", "admin"))
		{
			checkoutGroup.POST("/validate-discount", checkoutController.ValidateDiscount)
			checkoutGroup.POST("/pay", checkoutController.Pay)
		}

		// Student Panel endpoints (RBAC: student, admin)
		userGroup := v1.Group("/user")
		userGroup.Use(middleware.RequireAuth(), middleware.RequireRole("student", "admin"))
		{
			userGroup.GET("/dashboard", userController.GetDashboard)
			userGroup.GET("/profile", userController.GetProfile)
			userGroup.PUT("/profile", userController.UpdateProfile)
			userGroup.PUT("/password", userController.ChangePassword)
			userGroup.GET("/notifications/preferences", userController.GetNotificationPreferences)
			userGroup.PUT("/notifications/preferences", userController.UpdateNotificationPreferences)
			userGroup.GET("/courses", courseController.GetUserCourses)
			userGroup.GET("/certificates", certificateController.ListMyCertificates)
		}

		// Support Ticket endpoints (RBAC: student, admin)
		supportGroup := v1.Group("/support")
		supportGroup.Use(middleware.RequireAuth(), middleware.RequireRole("student", "admin"))
		{
			supportGroup.POST("/tickets", supportController.CreateTicket)
			supportGroup.GET("/tickets", supportController.GetUserTickets)
			supportGroup.GET("/tickets/:id", supportController.GetTicketMessages)
			supportGroup.POST("/tickets/:id/reply", supportController.ReplyToTicket)
		}

		// Admin Panel endpoints (RBAC: admin)
		adminGroup := v1.Group("/admin")
		adminGroup.Use(middleware.RequireAuth(), middleware.RequireRole("admin"))
		{
			adminGroup.GET("/dashboard", adminController.GetDashboard)
			adminGroup.GET("/users", adminController.ListUsers)
			adminGroup.PUT("/users/:id", adminController.UpdateUser)
			adminGroup.GET("/transactions", adminController.ListTransactions)
			adminGroup.GET("/reports/finance", adminController.GetFinancialReport)
			adminGroup.GET("/discounts", adminController.ListDiscounts)
			adminGroup.POST("/discounts", adminController.CreateDiscount)

			adminGroup.POST("/categories", courseController.CreateCategory)

			adminGroup.GET("/courses", courseController.ListAdminCourses)
			adminGroup.GET("/courses/:id", courseController.GetAdminCourseByID)
			adminGroup.POST("/courses", courseController.CreateCourse)
			adminGroup.PUT("/courses/:id", courseController.UpdateCourse)
			adminGroup.POST("/courses/:id/chapters", courseController.AddChapter)
			adminGroup.POST("/chapters/:id/episodes", courseController.AddEpisode)

			adminGroup.GET("/courses/:id/students", certificateController.ListCourseStudents)
			adminGroup.PATCH("/courses/:id/students/:studentId/completion", certificateController.UpdateEnrollmentCompletion)
			adminGroup.GET("/courses/:id/students/:studentId/certificate", certificateController.GetAdminCertificateDetail)
			adminGroup.POST("/courses/:id/students/:studentId/certificate", certificateController.IssueOrUpdateCertificate)
			adminGroup.POST("/uploads/signatures", uploadController.UploadSignature)

			adminGroup.GET("/articles", articleController.ListAdminArticles)
			adminGroup.GET("/articles/:id", articleController.GetAdminArticleByID)
			adminGroup.POST("/articles", articleController.CreateArticle)
			adminGroup.PUT("/articles/:id", articleController.UpdateArticle)
			adminGroup.DELETE("/articles/:id", articleController.DeleteArticle)

			adminGroup.GET("/support/tickets", supportController.GetAdminTickets)
			adminGroup.PUT("/support/tickets/:id/status", adminController.UpdateTicketStatus)

			adminGroup.GET("/contacts", inquiryController.ListAdminContacts)
			adminGroup.GET("/collabs", inquiryController.ListAdminCollabs)
			adminGroup.GET("/uploads/resumes/:filename", inquiryController.DownloadResume)
		}
	}

	return router
}

func configureTrustedProxies(router *gin.Engine) {
	raw := strings.TrimSpace(os.Getenv("TRUSTED_PROXIES"))
	if raw == "" {
		if err := router.SetTrustedProxies(nil); err != nil {
			log.Printf("[CONFIG WARNING] Failed to disable trusted proxies: %v", err)
		}
		return
	}

	proxies := make([]string, 0)
	for _, entry := range strings.Split(raw, ",") {
		trimmed := strings.TrimSpace(entry)
		if trimmed != "" {
			proxies = append(proxies, trimmed)
		}
	}

	if len(proxies) == 0 {
		_ = router.SetTrustedProxies(nil)
		return
	}

	if err := router.SetTrustedProxies(proxies); err != nil {
		log.Printf("[CONFIG ERROR] Invalid TRUSTED_PROXIES value; disabling proxy trust for safety: %v", err)
		_ = router.SetTrustedProxies(nil)
	}
}

// structuredLogFormatter outputs single-line HTTP request logs using strictly URL.Path
// (never raw query strings) so sensitive query parameters like payment Authority or tokens are never logged.
func structuredLogFormatter(param gin.LogFormatterParams) string {
	reqID := "-"
	if param.Keys != nil {
		if val, ok := param.Keys[middleware.RequestIDContextKey].(string); ok && val != "" {
			reqID = val
		}
	}

	cleanPath := "/"
	if param.Request != nil && param.Request.URL != nil && param.Request.URL.Path != "" {
		cleanPath = param.Request.URL.Path
	}

	return fmt.Sprintf(
		"time=%s request_id=%s status=%d latency=%s client_ip=%s method=%s path=%q\n",
		param.TimeStamp.UTC().Format(time.RFC3339),
		reqID,
		param.StatusCode,
		param.Latency.String(),
		param.ClientIP,
		param.Method,
		cleanPath,
	)
}

func livenessHandler() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.JSON(http.StatusOK, gin.H{
			"status": "ok",
		})
	}
}

func readinessHandler(deps Dependencies, uploadDir string) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")

		ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
		defer cancel()

		checks := gin.H{
			"database": "ok",
			"redis":    "ok",
			"storage":  "ok",
		}
		ready := true

		if deps.DB == nil {
			log.Println("[READYZ] database dependency is nil")
			checks["database"] = "fail"
			ready = false
		} else {
			sqlDB, err := deps.DB.DB()
			if err != nil {
				log.Printf("[READYZ] failed to get sql.DB handle: %v", err)
				checks["database"] = "fail"
				ready = false
			} else if err := sqlDB.PingContext(ctx); err != nil {
				log.Printf("[READYZ] database ping failed: %v", err)
				checks["database"] = "fail"
				ready = false
			}
		}

		if deps.Redis == nil {
			log.Println("[READYZ] redis dependency is nil")
			checks["redis"] = "fail"
			ready = false
		} else if err := deps.Redis.Ping(ctx).Err(); err != nil {
			log.Printf("[READYZ] redis ping failed: %v", err)
			checks["redis"] = "fail"
			ready = false
		}

		if err := checkUploadDirWritable(uploadDir); err != nil {
			log.Printf("[READYZ] storage writability check failed: %v", err)
			checks["storage"] = "fail"
			ready = false
		}

		if !ready {
			c.JSON(http.StatusServiceUnavailable, gin.H{
				"status": "not_ready",
				"checks": checks,
			})
			return
		}

		c.JSON(http.StatusOK, gin.H{
			"status": "ready",
			"checks": checks,
		})
	}
}

func checkUploadDirWritable(dir string) error {
	trimmed := strings.TrimSpace(dir)
	if trimmed == "" {
		trimmed = storage.ResolveUploadDir()
	}

	info, err := os.Stat(trimmed)
	if err != nil {
		return fmt.Errorf("upload directory stat failed: %w", err)
	}
	if !info.IsDir() {
		return fmt.Errorf("upload path is not a directory")
	}

	probeFile, err := os.CreateTemp(trimmed, ".readyz-*")
	if err != nil {
		return fmt.Errorf("upload directory is not writable: %w", err)
	}
	probeName := probeFile.Name()
	_ = probeFile.Close()
	if err := os.Remove(probeName); err != nil {
		return fmt.Errorf("failed to remove readiness probe temp file: %w", err)
	}
	return nil
}

func recoveryMiddleware() gin.HandlerFunc {
	return gin.CustomRecovery(func(c *gin.Context, recovered any) {
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Internal Server Error",
			"An unexpected internal error occurred while processing the request.",
		)
	})
}
