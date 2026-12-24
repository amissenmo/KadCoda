import apiClient from './apiClient';
import { enToFaDigits } from './courseApi';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_ARTICLE_COVER = '/images/blog1.jpg';
const DEFAULT_AUTHOR_AVATAR = '/images/pandas.png';

const isValidUUID = (val) => UUID_REGEX.test(String(val || '').trim());

const isSafeMediaUrl = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const formatPersianDate = (isoString) => {
  if (!isoString) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return String(isoString);
  }
};

const mapAuthorRoleLabel = (role) => {
  const normalized = String(role || '')
    .trim()
    .toLowerCase();
  if (normalized === 'admin') return 'مدیر و تحریریه کدکدا';
  if (normalized === 'instructor' || normalized === 'teacher')
    return 'مدرس کدکدا';
  return 'نویسنده کدکدا';
};

const parseTagsInput = (tags) => {
  if (Array.isArray(tags)) {
    return tags.map((t) => String(t).trim()).filter(Boolean);
  }
  return String(tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
};

const normalizeArticle = (raw) => {
  if (!raw) return null;

  const rawStatus = raw.status || 'published';
  let statusLabel = 'منتشر شده';
  let statusClass = 'bg-[#DCFCE7] text-[#15803D]';

  if (rawStatus === 'draft') {
    statusLabel = 'پیش‌نویس';
    statusClass = 'bg-[#FFF3DC] text-[#B07D00]';
  } else if (rawStatus === 'archived') {
    statusLabel = 'آرشیو شده';
    statusClass = 'bg-[#ECEFF4] text-[#8A96B0]';
  }

  const readMinutes = Math.max(1, Number(raw.read_time_minutes ?? 5) || 5);
  const contentMarkdown = raw.content_markdown || raw.content || '';
  const excerpt =
    raw.excerpt?.trim() ||
    (contentMarkdown.length > 140
      ? `${contentMarkdown
          .replace(/[#>*`]/g, '')
          .trim()
          .slice(0, 140)}...`
      : contentMarkdown.replace(/[#>*`]/g, '').trim());

  const authorName =
    raw.author?.full_name || raw.author_name || 'تیم تحریریه کدکدا';
  const authorRole = raw.author?.bio || mapAuthorRoleLabel(raw.author?.role);
  const authorAvatar = isSafeMediaUrl(raw.author?.avatar_url)
    ? raw.author.avatar_url.trim()
    : DEFAULT_AUTHOR_AVATAR;

  const coverUrl = isSafeMediaUrl(raw.cover_url)
    ? raw.cover_url.trim()
    : DEFAULT_ARTICLE_COVER;

  const categoryTitle =
    raw.category?.title ||
    raw.category?.name ||
    raw.category_name ||
    'مقالات آموزشی';
  const categorySlug = raw.category?.slug || '';

  const formattedDate = formatPersianDate(raw.published_at || raw.created_at);
  const tagsList = Array.isArray(raw.tags) ? raw.tags.filter(Boolean) : [];

  return {
    ...raw,
    id: raw.id,
    author_id: raw.author_id || raw.author?.id || '',
    category_id: raw.category_id || raw.category?.id || '',
    title: raw.title || 'بدون عنوان',
    slug: raw.slug || '',
    excerpt,
    description: excerpt,
    content: contentMarkdown,
    content_markdown: contentMarkdown,
    cover_url: raw.cover_url || '',
    cover: coverUrl,
    image: coverUrl,
    author: authorName,
    authorProfile: {
      name: authorName,
      role: authorRole,
      avatar: authorAvatar,
    },
    category: categoryTitle,
    categorySlug,
    categoryClass: 'bg-[#DCE5F4] text-[#193B73]',
    rawStatus,
    isPublished: rawStatus === 'published',
    status: statusLabel,
    statusClass,
    tags: tagsList,
    views: enToFaDigits((Number(raw.views_count) || 0).toLocaleString('en-US')),
    viewsCount: Number(raw.views_count) || 0,
    date: formattedDate,
    publishedAt: formattedDate,
    time: formattedDate,
    read_time_minutes: readMinutes,
    readTimeMinutes: readMinutes,
    readTime: `${enToFaDigits(readMinutes)} دقیقه`,
    gradient: 'from-[#1E4D9C] to-primary-600',
  };
};

const mapPaginatedArticles = (payload) => {
  const rawItems = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload)
      ? payload
      : [];

  return {
    items: rawItems.map(normalizeArticle),
    page: payload?.page || 1,
    limit: payload?.limit || 10,
    total_items: payload?.total_items ?? rawItems.length,
    total_pages: payload?.total_pages || 1,
  };
};

const getArticles = async (params = {}) => {
  const response = await apiClient.get('/articles', { params });
  return mapPaginatedArticles(response.data);
};

const getArticleBySlug = async (slug) => {
  const response = await apiClient.get(
    `/articles/${encodeURIComponent(String(slug || '').trim())}`,
  );
  const raw = response.data?.article || response.data;
  return normalizeArticle(raw);
};

const getAdminArticles = async (params = {}) => {
  const response = await apiClient.get('/admin/articles', { params });
  return mapPaginatedArticles(response.data);
};

const getAdminArticleById = async (id) => {
  const response = await apiClient.get(`/admin/articles/${id}`);
  const raw = response.data?.article || response.data;
  return normalizeArticle(raw);
};

const createArticle = async (data) => {
  const payload = {
    author_id: String(data.author_id || '').trim(),
    category_id: String(data.category_id || '').trim(),
    title: String(data.title || '').trim(),
    slug: String(data.slug || '').trim(),
    excerpt: String(data.excerpt || '').trim(),
    content_markdown: String(
      data.content_markdown ?? data.content ?? '',
    ).trim(),
    read_time_minutes: Math.max(1, Number(data.read_time_minutes) || 5),
    status: data.status || 'published',
    tags: parseTagsInput(data.tags),
  };

  if (data.cover_url?.trim()) {
    payload.cover_url = data.cover_url.trim();
  }

  const response = await apiClient.post('/admin/articles', payload);
  return response.data;
};

const updateArticle = async (id, data) => {
  const payload = {
    title: String(data.title || '').trim(),
    slug: String(data.slug || '').trim(),
    excerpt: String(data.excerpt || '').trim(),
    content_markdown: String(
      data.content_markdown ?? data.content ?? '',
    ).trim(),
    read_time_minutes: Math.max(1, Number(data.read_time_minutes) || 5),
    status: data.status || 'published',
    tags: parseTagsInput(data.tags),
  };

  if (isValidUUID(data.author_id)) {
    payload.author_id = String(data.author_id).trim();
  }
  if (isValidUUID(data.category_id)) {
    payload.category_id = String(data.category_id).trim();
  }
  if (data.cover_url !== undefined) {
    payload.cover_url = String(data.cover_url || '').trim();
  }

  const response = await apiClient.put(`/admin/articles/${id}`, payload);
  return response.data;
};

const deleteArticle = async (id) => {
  const response = await apiClient.delete(`/admin/articles/${id}`);
  return response.data;
};

export {
  createArticle,
  deleteArticle,
  getAdminArticleById,
  getAdminArticles,
  getArticleBySlug,
  getArticles,
  isSafeMediaUrl,
  isValidUUID,
  normalizeArticle,
  updateArticle,
};
