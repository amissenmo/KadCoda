import { z } from 'zod';

import { normalizeNationalCode } from '../lib/utils';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const optionalNonNegativeNumber = z
  .union([z.string(), z.number()])
  .optional()
  .refine((v) => {
    if (v === undefined || v === null || String(v).trim() === '') return true;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0;
  }, 'مقدار باید عددی بزرگ‌تر یا مساوی صفر باشد');

const adminUserEditSchema = z
  .object({
    name: z.string().trim().min(2, 'نام کاربر باید حداقل ۲ کاراکتر باشد'),
    english_name: z
      .string()
      .trim()
      .max(120, 'نام انگلیسی نمی‌تواند بیشتر از ۱۲۰ کاراکتر باشد')
      .optional(),
    national_code: z
      .string()
      .optional()
      .refine((val) => {
        const normalized = normalizeNationalCode(val);
        return normalized === '' || /^\d{10}$/.test(normalized);
      }, 'کد ملی باید دقیقاً ۱۰ رقم باشد'),
    gender: z.enum(['', 'male', 'female', 'other']).optional(),
    email: z
      .union([
        z.literal(''),
        z.string().trim().email('فرمت آدرس ایمیل معتبر نیست'),
      ])
      .optional(),
    mobile: z.string().trim().min(10, 'شماره موبایل معتبر نیست'),
    role: z.enum(['student', 'instructor', 'admin']),
    status: z.enum(['active', 'inactive', 'suspended', 'banned']),
    bio: z.string().optional(),
    is_verified: z.boolean().default(true),
    has_support_access: z.boolean().default(true),
    password: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) => {
      if (!data.password && !data.confirmPassword) return true;
      return (
        data.password === data.confirmPassword && data.password.length >= 6
      );
    },
    {
      message: 'رمزهای عبور یکسان نیستند یا کمتر از ۶ کاراکتر هستند',
      path: ['confirmPassword'],
    },
  );

const adminCourseCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'عنوان دوره باید حداقل ۳ کاراکتر باشد')
    .max(255, 'عنوان دوره نباید بیشتر از ۲۵۵ کاراکتر باشد'),
  english_title: z
    .string()
    .trim()
    .max(255, 'عنوان انگلیسی دوره نباید بیشتر از ۲۵۵ کاراکتر باشد')
    .optional(),
  slug: z
    .string()
    .trim()
    .min(3, 'اسلاگ دوره باید حداقل ۳ کاراکتر باشد')
    .max(255, 'اسلاگ دوره نباید بیشتر از ۲۵۵ کاراکتر باشد'),
  description: z
    .string()
    .trim()
    .min(10, 'توضیحات دوره باید حداقل ۱۰ کاراکتر باشد'),
  course_type: z.enum(['online', 'offline']).default('online'),
  total_hours: optionalNonNegativeNumber,
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  original_price: z
    .union([z.string(), z.number()])
    .refine(
      (v) =>
        String(v).trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0,
      {
        message: 'وارد کردن قیمت معتبر الزامی است',
      },
    ),
  final_price: optionalNonNegativeNumber,
  category_id: z
    .string()
    .trim()
    .regex(UUID_REGEX, 'انتخاب دسته‌بندی الزامی است'),
  instructor_id: z.string().trim().regex(UUID_REGEX, 'انتخاب مدرس الزامی است'),
  cover_url: z.string().trim().max(500).optional(),
  preview_video_url: z.string().trim().max(500).optional(),
});

const adminDiscountCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'کد تخفیف باید حداقل ۲ کاراکتر باشد')
    .max(64, 'کد تخفیف نباید بیشتر از ۶۴ کاراکتر باشد'),
  percent: z
    .union([z.string(), z.number()])
    .refine(
      (v) =>
        String(v).trim() !== '' &&
        Number.isFinite(Number(v)) &&
        Number(v) >= 1 &&
        Number(v) <= 100,
      'درصد تخفیف باید عددی بین ۱ تا ۱۰۰ باشد',
    ),
  max_discount_amount: optionalNonNegativeNumber,
  max_uses: optionalNonNegativeNumber,
  expires_at: z.string().trim().optional(),
  is_active: z.boolean().default(true),
});

const isSafeOptionalMediaUrl = (val) => {
  const trimmed = String(val || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const adminArticleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'عنوان مقاله باید حداقل ۳ کاراکتر باشد')
    .max(255, 'عنوان مقاله نباید بیشتر از ۲۵۵ کاراکتر باشد'),
  slug: z
    .string()
    .trim()
    .min(3, 'اسلاگ مقاله باید حداقل ۳ کاراکتر باشد')
    .max(255, 'اسلاگ مقاله نباید بیشتر از ۲۵۵ کاراکتر باشد'),
  excerpt: z.string().trim().optional().default(''),
  content_markdown: z
    .string()
    .trim()
    .min(10, 'متن مقاله باید حداقل ۱۰ کاراکتر باشد'),
  category_id: z
    .string()
    .trim()
    .regex(UUID_REGEX, 'انتخاب دسته‌بندی مقاله الزامی است'),
  author_id: z
    .string()
    .trim()
    .regex(UUID_REGEX, 'انتخاب نویسنده مقاله الزامی است'),
  cover_url: z
    .string()
    .trim()
    .max(500, 'آدرس تصویر کاور نباید بیشتر از ۵۰۰ کاراکتر باشد')
    .refine(
      isSafeOptionalMediaUrl,
      'آدرس تصویر کاور باید با https://، http:// یا / شروع شود',
    )
    .optional()
    .default(''),
  read_time_minutes: z
    .union([z.string(), z.number()])
    .optional()
    .refine((v) => {
      if (v === undefined || v === null || String(v).trim() === '') return true;
      const n = Number(v);
      return Number.isInteger(n) && n >= 1;
    }, 'زمان مطالعه باید عددی صحیح و حداقل ۱ دقیقه باشد'),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  tags: z.string().optional().default(''),
});

export {
  adminArticleSchema,
  adminCourseCreateSchema,
  adminDiscountCreateSchema,
  adminUserEditSchema,
};
