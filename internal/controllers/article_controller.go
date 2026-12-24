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

// ArticleController handles public article browsing and admin CMS mutations.
type ArticleController struct {
	articleService *services.ArticleService
}

// NewArticleController constructs a new ArticleController instance.
func NewArticleController(articleService *services.ArticleService) *ArticleController {
	return &ArticleController{
		articleService: articleService,
	}
}

// ListArticles handles GET /api/v1/articles
func (ctrl *ArticleController) ListArticles(c *gin.Context) {
	var filter dto.ArticleListFilter
	if err := c.ShouldBindQuery(&filter); err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-query-params",
			"Invalid Query Parameters",
			"Supported query parameters: category, search, sort (newest|oldest|popular|reading), page, limit.",
		)
		return
	}

	result, err := ctrl.articleService.ListArticles(c.Request.Context(), filter)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Failed to Fetch Articles",
			"An unexpected error occurred while retrieving articles.",
		)
		return
	}

	c.JSON(http.StatusOK, result)
}

// GetArticleBySlug handles GET /api/v1/articles/:slug
func (ctrl *ArticleController) GetArticleBySlug(c *gin.Context) {
	slug := c.Param("slug")

	article, err := ctrl.articleService.GetArticleBySlug(c.Request.Context(), slug)
	if err != nil {
		if errors.Is(err, services.ErrArticleNotFound) {
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/article-not-found",
				"Article Not Found",
				"No published article matching the requested slug was found.",
			)
			return
		}

		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Failed to Load Article",
			"An error occurred while retrieving the article.",
		)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"article": article,
	})
}

// ListAdminArticles handles GET /api/v1/admin/articles (uncached, includes draft/archived articles).
func (ctrl *ArticleController) ListAdminArticles(c *gin.Context) {
	var filter dto.AdminArticleListFilter
	if err := c.ShouldBindQuery(&filter); err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-query-params",
			"Invalid Query Parameters",
			"Supported query parameters: category, status (draft|published|archived), search, sort (newest|oldest|popular|reading), page, limit.",
		)
		return
	}

	result, err := ctrl.articleService.ListAdminArticles(c.Request.Context(), filter)
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Failed to Fetch Admin Articles",
			"An unexpected error occurred while retrieving articles for administration.",
		)
		return
	}

	c.JSON(http.StatusOK, result)
}

// GetAdminArticleByID handles GET /api/v1/admin/articles/:id (uncached, includes drafts).
func (ctrl *ArticleController) GetAdminArticleByID(c *gin.Context) {
	articleID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Article ID",
			"The article ID parameter must be a valid UUID.",
		)
		return
	}

	article, err := ctrl.articleService.GetAdminArticleByID(c.Request.Context(), articleID)
	if err != nil {
		if errors.Is(err, services.ErrArticleNotFound) {
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/article-not-found",
				"Article Not Found",
				"مقاله مورد نظر یافت نشد.",
			)
			return
		}

		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Failed to Load Article",
			"خطا در دریافت اطلاعات مقاله.",
		)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"article": article,
	})
}

// CreateArticle handles POST /api/v1/admin/articles
func (ctrl *ArticleController) CreateArticle(c *gin.Context) {
	var req dto.CreateArticleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-request",
			"Invalid Article Payload",
			"Required fields: author_id, category_id, title, slug, content_markdown.",
		)
		return
	}

	article, err := ctrl.articleService.CreateArticle(c.Request.Context(), req)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrArticleSlugConflict):
			httputil.AbortWithProblem(
				c,
				http.StatusConflict,
				"https://kadcoda.ir/probs/article-slug-conflict",
				"Duplicate Article Slug",
				"مقاله دیگری با این اسلاگ ثبت شده است.",
			)
		case errors.Is(err, services.ErrInvalidReferenceData):
			httputil.AbortWithProblem(
				c,
				http.StatusBadRequest,
				"https://kadcoda.ir/probs/invalid-reference",
				"Invalid Author or Category",
				"دسته‌بندی یا نویسنده انتخاب‌شده معتبر نیست.",
			)
		case errors.Is(err, services.ErrInvalidMediaURL):
			httputil.AbortWithProblem(
				c,
				http.StatusBadRequest,
				"https://kadcoda.ir/probs/invalid-media-url",
				"Invalid Media URL",
				"آدرس تصویر کاور معتبر نیست.",
			)
		default:
			httputil.AbortWithProblem(
				c,
				http.StatusInternalServerError,
				"https://kadcoda.ir/probs/internal-server-error",
				"Article Creation Failed",
				"خطا در ثبت مقاله جدید.",
			)
		}
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "مقاله جدید با موفقیت ثبت شد",
		"article": article,
	})
}

// UpdateArticle handles PUT /api/v1/admin/articles/:id
func (ctrl *ArticleController) UpdateArticle(c *gin.Context) {
	articleID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Article ID",
			"The article ID parameter must be a valid UUID.",
		)
		return
	}

	var req dto.UpdateArticleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-request",
			"Invalid Article Update Payload",
			"لطفاً فیلدهای مقاله را به شکل صحیح وارد کنید.",
		)
		return
	}

	article, err := ctrl.articleService.UpdateArticle(c.Request.Context(), articleID, req)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrArticleNotFound):
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/article-not-found",
				"Article Not Found",
				"مقاله مورد نظر یافت نشد.",
			)
		case errors.Is(err, services.ErrArticleSlugConflict):
			httputil.AbortWithProblem(
				c,
				http.StatusConflict,
				"https://kadcoda.ir/probs/article-slug-conflict",
				"Duplicate Article Slug",
				"مقاله دیگری با این اسلاگ ثبت شده است.",
			)
		case errors.Is(err, services.ErrInvalidReferenceData):
			httputil.AbortWithProblem(
				c,
				http.StatusBadRequest,
				"https://kadcoda.ir/probs/invalid-reference",
				"Invalid Author or Category",
				"دسته‌بندی یا نویسنده انتخاب‌شده معتبر نیست.",
			)
		case errors.Is(err, services.ErrInvalidMediaURL):
			httputil.AbortWithProblem(
				c,
				http.StatusBadRequest,
				"https://kadcoda.ir/probs/invalid-media-url",
				"Invalid Media URL",
				"آدرس تصویر کاور معتبر نیست.",
			)
		default:
			httputil.AbortWithProblem(
				c,
				http.StatusInternalServerError,
				"https://kadcoda.ir/probs/internal-server-error",
				"Article Update Failed",
				"خطا در بروزرسانی اطلاعات مقاله.",
			)
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "مقاله با موفقیت بروزرسانی شد",
		"article": article,
	})
}

// DeleteArticle handles DELETE /api/v1/admin/articles/:id
func (ctrl *ArticleController) DeleteArticle(c *gin.Context) {
	articleID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		httputil.AbortWithProblem(
			c,
			http.StatusBadRequest,
			"https://kadcoda.ir/probs/invalid-uuid",
			"Invalid Article ID",
			"The article ID parameter must be a valid UUID.",
		)
		return
	}

	if err := ctrl.articleService.DeleteArticle(c.Request.Context(), articleID); err != nil {
		if errors.Is(err, services.ErrArticleNotFound) {
			httputil.AbortWithProblem(
				c,
				http.StatusNotFound,
				"https://kadcoda.ir/probs/article-not-found",
				"Article Not Found",
				"مقاله مورد نظر یافت نشد.",
			)
			return
		}

		httputil.AbortWithProblem(
			c,
			http.StatusInternalServerError,
			"https://kadcoda.ir/probs/internal-server-error",
			"Article Deletion Failed",
			"خطا در حذف مقاله.",
		)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "مقاله با موفقیت حذف شد",
	})
}
