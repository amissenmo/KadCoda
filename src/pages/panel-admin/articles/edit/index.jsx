import { useMemo, useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import Field from '../../../../components/ui/Field';
import FilterSelect from '../../../../components/ui/FilterSelect';
import SectionHeader from '../../../../components/ui/SectionHeader';
import Spinner from '../../../../components/ui/Spinner';
import { useAuth } from '../../../../contexts/AuthContext';
import { getInstructors } from '../../../../services/adminApi';
import {
  getAdminArticleById,
  getAdminArticles,
  isValidUUID,
  updateArticle,
} from '../../../../services/articleApi';
import { getCategories } from '../../../../services/courseApi';
import { adminArticleSchema } from '../../../../validation/admin.schema';

const statusOptions = [
  { value: 'published', label: 'منتشر شده' },
  { value: 'draft', label: 'پیش‌نویس' },
  { value: 'archived', label: 'آرشیو شده' },
];

const inputClass =
  'w-full rounded-xl bg-[#E4E9F2] px-12 py-10 text-[11px] text-[#1C2B4A] placeholder-[#8A96B0] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666] outline-none transition';

const slugify = (text) =>
  String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u0600-\u06FF-]/g, '');

function ArticleEditForm({ articleObj, categoryOptions, authorOptions }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [slugTouched, setSlugTouched] = useState(true);

  const tagsArray = Array.isArray(articleObj.tags) ? articleObj.tags : [];

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adminArticleSchema),
    defaultValues: {
      title: articleObj.title || '',
      slug: articleObj.slug || '',
      excerpt: articleObj.excerpt || '',
      content_markdown: articleObj.content_markdown || articleObj.content || '',
      category_id: articleObj.category_id || '',
      author_id: articleObj.author_id || '',
      cover_url: articleObj.cover_url || '',
      read_time_minutes: String(articleObj.read_time_minutes || 5),
      status: articleObj.rawStatus || 'published',
      tags: tagsArray.join(', '),
    },
  });

  const watched = useWatch({ control });

  const canSubmit =
    (watched.title || '').trim() !== '' &&
    (watched.slug || '').trim() !== '' &&
    (watched.content_markdown || '').trim() !== '' &&
    Boolean(watched.category_id) &&
    Boolean(watched.author_id);

  const handleTitleChange = (e) => {
    const title = e.target.value;
    setValue('title', title, { shouldValidate: true });
    if (!slugTouched) {
      setValue('slug', slugify(title), { shouldValidate: true });
    }
  };

  const updateMutation = useMutation({
    mutationFn: (data) =>
      updateArticle(articleObj.id, {
        author_id: data.author_id,
        category_id: data.category_id,
        title: data.title,
        slug: data.slug,
        excerpt: data.excerpt,
        content_markdown: data.content_markdown,
        cover_url: data.cover_url,
        read_time_minutes: Number(data.read_time_minutes) || 5,
        status: data.status,
        tags: data.tags,
      }),
    onSuccess: () => {
      toast.success('تغییرات مقاله با موفقیت ذخیره شد.');
      queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
      queryClient.invalidateQueries({
        queryKey: ['admin-article', articleObj.id],
      });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['article'] });
      navigate('/panel-admin/articles');
    },
    onError: (err) => {
      toast.error(err?.message || 'خطا در بروزرسانی مقاله.');
    },
  });

  const onSubmit = (data) => {
    updateMutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="flex flex-col gap-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="relative text-lg font-black text-[#1C2B4A]">
            ویرایش مقاله
          </h1>
          <p className="pt-8 text-[12px] text-[#8A96B0]">
            شناسه مقاله:{' '}
            <span dir="ltr" className="text-primary-600 inline-block font-mono">
              {articleObj.id}
            </span>
          </p>
        </div>

        <span className="w-fit rounded-full bg-[#FFF3DC] px-14 py-6 text-[10px] font-bold text-[#B07D00] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
          حالت ویرایش
        </span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.05, ease: 'easeOut' }}
        className="mt-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <SectionHeader title="اطلاعات پایه" />
        <div className="grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field label="عنوان مقاله" required error={errors.title?.message}>
            <input
              type="text"
              value={watched.title || ''}
              onChange={handleTitleChange}
              placeholder="عنوان مقاله"
              className={inputClass}
            />
          </Field>
          <Field
            label="اسلاگ (Slug)"
            required
            hint="در URL مقاله استفاده می‌شود"
            error={errors.slug?.message}
          >
            <input
              type="text"
              dir="ltr"
              value={watched.slug || ''}
              onChange={(e) => {
                setSlugTouched(true);
                setValue('slug', e.target.value, { shouldValidate: true });
              }}
              placeholder="article-slug"
              className={inputClass}
            />
          </Field>
        </div>
        <Field
          label="خلاصه مقاله"
          className="mt-20"
          hint="حداکثر ۲ خط، در کارت مقاله نمایش داده می‌شود"
          error={errors.excerpt?.message}
        >
          <textarea
            rows={3}
            {...register('excerpt')}
            placeholder="خلاصه‌ای کوتاه از محتوای مقاله..."
            className={`${inputClass} resize-none`}
          />
        </Field>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
        className="mt-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <SectionHeader title="محتوای مقاله" />
        <Field
          label="متن مقاله"
          required
          hint="متن اصلی مقاله را به صورت Markdown یا متن ساده وارد کنید"
          error={errors.content_markdown?.message}
        >
          <textarea
            rows={14}
            {...register('content_markdown')}
            placeholder="متن کامل مقاله را اینجا بنویسید..."
            className={`${inputClass} resize-y`}
          />
        </Field>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: 'easeOut' }}
        className="mt-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <SectionHeader title="تنظیمات و رسانه" />
        <div className="grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field label="دسته‌بندی" required error={errors.category_id?.message}>
            <FilterSelect
              options={categoryOptions}
              value={watched.category_id || ''}
              onChange={(v) =>
                setValue('category_id', v, { shouldValidate: true })
              }
            />
          </Field>
          <Field label="نویسنده" required error={errors.author_id?.message}>
            <FilterSelect
              options={authorOptions}
              value={watched.author_id || ''}
              onChange={(v) =>
                setValue('author_id', v, { shouldValidate: true })
              }
            />
          </Field>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-20 md:grid-cols-3">
          <Field label="وضعیت انتشار" error={errors.status?.message}>
            <FilterSelect
              options={statusOptions}
              value={watched.status || 'published'}
              onChange={(v) => setValue('status', v, { shouldValidate: true })}
            />
          </Field>
          <Field
            label="زمان مطالعه (دقیقه)"
            error={errors.read_time_minutes?.message}
          >
            <input
              type="number"
              min="1"
              {...register('read_time_minutes')}
              placeholder="5"
              className={inputClass}
            />
          </Field>
          <Field
            label="برچسب‌ها"
            hint="با کاما جدا کنید"
            error={errors.tags?.message}
          >
            <input
              type="text"
              {...register('tags')}
              placeholder="react, performance, frontend"
              className={inputClass}
            />
          </Field>
        </div>

        <Field
          label="آدرس تصویر کاور (اختیاری)"
          className="mt-20"
          hint="لینک https:// یا مسیر داخلی مثل /images/blog1.jpg"
          error={errors.cover_url?.message}
        >
          <input
            type="text"
            dir="ltr"
            {...register('cover_url')}
            placeholder="https://cdn.kadcoda.ir/articles/cover.jpg"
            className={inputClass}
          />
        </Field>
      </motion.div>

      <div className="mt-20 flex flex-col-reverse gap-12 sm:flex-row sm:justify-end">
        <Link
          to="/panel-admin/articles"
          className="rounded-xl bg-[#EDF1F8] px-20 py-12 text-center text-[11px] font-bold text-[#8A96B0] shadow-[-3px_-3px_7px_0px_#FFFFFFE5,_4px_4px_10px_0px_#A3B1C673] transition duration-200 hover:text-[#1C2B4A]"
        >
          انصراف
        </Link>
        <button
          type="submit"
          disabled={!canSubmit || updateMutation.isPending}
          className={`to-primary-600 rounded-xl bg-gradient-to-br from-[#1E4D9C] px-20 py-12 text-[11px] font-black text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 ${canSubmit && !updateMutation.isPending ? 'cursor-pointer hover:brightness-110' : 'cursor-not-allowed opacity-50'}`}
        >
          {updateMutation.isPending ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
        </button>
      </div>
    </form>
  );
}

function PanelAdminArticleEdit() {
  const { articleId: routeArticleId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const queryId = searchParams.get('id');
  const querySlug = searchParams.get('slug');
  const directId = isValidUUID(routeArticleId)
    ? routeArticleId
    : isValidUUID(queryId)
      ? queryId
      : isValidUUID(querySlug)
        ? querySlug
        : '';

  const { data: adminListData, isLoading: listLoading } = useQuery({
    queryKey: ['admin-articles', { limit: 100 }],
    queryFn: () => getAdminArticles({ limit: 100 }),
    enabled: !directId,
  });

  const resolvedId = useMemo(() => {
    if (directId) return directId;
    const list = Array.isArray(adminListData?.items) ? adminListData.items : [];
    if (querySlug) {
      const matched = list.find((item) => item.slug === querySlug);
      if (matched?.id) return matched.id;
    }
    return list[0]?.id || '';
  }, [directId, adminListData, querySlug]);

  const {
    data: articleObj,
    isLoading: detailLoading,
    isError: detailError,
  } = useQuery({
    queryKey: ['admin-article', resolvedId],
    queryFn: () => getAdminArticleById(resolvedId),
    enabled: Boolean(resolvedId),
  });

  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories', 'article'],
    queryFn: () => getCategories('article'),
  });

  const { data: instructors = [], isLoading: instructorsLoading } = useQuery({
    queryKey: ['admin-instructors'],
    queryFn: getInstructors,
  });

  const categoryOptions = useMemo(() => {
    const map = new Map();
    categories.forEach((cat) => {
      if (cat?.id) {
        map.set(cat.id, {
          value: cat.id,
          label: cat.title || cat.name || cat.slug,
        });
      }
    });
    if (articleObj?.category_id && !map.has(articleObj.category_id)) {
      map.set(articleObj.category_id, {
        value: articleObj.category_id,
        label: articleObj.category || 'دسته‌بندی فعلی',
      });
    }
    return [
      {
        value: '',
        label: categoriesLoading
          ? 'در حال بارگذاری دسته‌بندی‌ها...'
          : 'انتخاب دسته‌بندی',
      },
      ...Array.from(map.values()),
    ];
  }, [categories, categoriesLoading, articleObj]);

  const authorOptions = useMemo(() => {
    const map = new Map();
    if (articleObj?.author_id) {
      map.set(articleObj.author_id, {
        value: articleObj.author_id,
        label: articleObj.author || 'نویسنده فعلی',
      });
    }
    if (user?.id && !map.has(user.id)) {
      map.set(user.id, {
        value: user.id,
        label: `${user.full_name || user.name || 'مدیر سیستم'} (شما)`,
      });
    }
    instructors.forEach((inst) => {
      if (inst?.id && !map.has(inst.id)) {
        map.set(inst.id, {
          value: inst.id,
          label: inst.full_name || inst.name || inst.mobile,
        });
      }
    });
    return [
      {
        value: '',
        label: instructorsLoading
          ? 'در حال بارگذاری نویسندگان...'
          : 'انتخاب نویسنده',
      },
      ...Array.from(map.values()),
    ];
  }, [articleObj, user, instructors, instructorsLoading]);

  if (listLoading || detailLoading) {
    return (
      <div className="flex justify-center py-40">
        <Spinner />
      </div>
    );
  }

  if (detailError || !articleObj?.id) {
    return (
      <div className="rounded-2xl bg-[#EDF1F8] p-32 text-center shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        <p className="text-sm font-bold text-[#B91C1C]">
          مقاله مورد نظر یافت نشد یا در دریافت اطلاعات خطا رخ داد.
        </p>
        <Link
          to="/panel-admin/articles"
          className="text-primary-600 mt-16 inline-block text-xs font-bold hover:underline"
        >
          بازگشت به لیست مقالات
        </Link>
      </div>
    );
  }

  return (
    <ArticleEditForm
      key={articleObj.id}
      articleObj={articleObj}
      categoryOptions={categoryOptions}
      authorOptions={authorOptions}
    />
  );
}

export default PanelAdminArticleEdit;
