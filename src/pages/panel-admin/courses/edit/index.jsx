import { useState } from 'react';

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
import ToggleSwitch from '../../../../components/ui/ToggleSwitch';
import { getInstructors } from '../../../../services/adminApi';
import {
  getAdminCourseById,
  getAdminCourses,
  getCategories,
  updateCourse,
} from '../../../../services/courseApi';
import { adminCourseCreateSchema } from '../../../../validation/admin.schema';
import {
  courseTypeOptions,
  inputClass,
  slugify,
  statusOptions,
} from '../new/constants';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const mapCourseChapters = (rawChapters) =>
  (Array.isArray(rawChapters) ? rawChapters : []).map((ch, idx) => ({
    key: ch.id || `ch-${idx + 1}`,
    id: ch.id || null,
    title: ch.title || '',
    sort_order: ch.sort_order || idx + 1,
    episodes: (Array.isArray(ch.episodes) ? ch.episodes : []).map(
      (ep, epIdx) => ({
        key: ep.id || `ep-${idx + 1}-${epIdx + 1}`,
        id: ep.id || null,
        title: ep.title || '',
        duration: ep.duration || '۱۵ دقیقه',
        video_url: ep.video_url || '',
        is_free: Boolean(ep.is_free),
        sort_order: ep.sort_order || epIdx + 1,
      }),
    ),
  }));

function CourseEditForm({ courseObj, categoryOptions, instructorOptions }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [slugTouched, setSlugTouched] = useState(true);
  const [chapters, setChapters] = useState(() =>
    mapCourseChapters(courseObj.chapters),
  );
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [openChapterKey, setOpenChapterKey] = useState(null);
  const [newEpisodeForm, setNewEpisodeForm] = useState({
    title: '',
    duration: '',
    video_url: '',
    is_free: false,
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adminCourseCreateSchema),
    defaultValues: {
      title: courseObj.title || '',
      english_title: courseObj.english_title || '',
      slug: courseObj.slug || '',
      description: courseObj.description || '',
      course_type: courseObj.course_type || 'online',
      total_hours: String(courseObj.total_hours ?? 0),
      status: courseObj.status || 'published',
      original_price: String(courseObj.original_price ?? 0),
      final_price: String(
        courseObj.final_price ?? courseObj.original_price ?? 0,
      ),
      category_id: courseObj.category_id || '',
      instructor_id: courseObj.instructor_id || '',
      cover_url: courseObj.cover_url || '',
      preview_video_url: courseObj.preview_video_url || '',
    },
  });

  const watched = useWatch({ control });

  const canSubmit =
    (watched.title || '').trim() !== '' &&
    (watched.slug || '').trim() !== '' &&
    (watched.description || '').trim() !== '' &&
    String(watched.original_price ?? '').trim() !== '' &&
    (watched.category_id || '').trim() !== '' &&
    (watched.instructor_id || '').trim() !== '';

  const handleTitleChange = (e) => {
    const title = e.target.value;
    setValue('title', title, { shouldValidate: true });
    if (!slugTouched) {
      setValue('slug', slugify(title), { shouldValidate: true });
    }
  };

  const handleAddChapter = () => {
    if (!newChapterTitle.trim()) return;
    setChapters((prev) => [
      ...prev,
      {
        key: `new-ch-${Date.now()}`,
        id: null,
        title: newChapterTitle.trim(),
        sort_order: prev.length + 1,
        episodes: [],
      },
    ]);
    setNewChapterTitle('');
  };

  const handleRemoveChapter = (chapterKey) => {
    setChapters((prev) =>
      prev
        .filter((ch) => ch.key !== chapterKey)
        .map((ch, idx) => ({ ...ch, sort_order: idx + 1 })),
    );
  };

  const handleChapterTitleChange = (chapterKey, nextTitle) => {
    setChapters((prev) =>
      prev.map((ch) =>
        ch.key === chapterKey ? { ...ch, title: nextTitle } : ch,
      ),
    );
  };

  const handleAddEpisode = (chapterKey) => {
    if (!newEpisodeForm.title.trim()) return;
    setChapters((prev) =>
      prev.map((ch) => {
        if (ch.key !== chapterKey) return ch;
        return {
          ...ch,
          episodes: [
            ...ch.episodes,
            {
              key: `new-ep-${Date.now()}`,
              id: null,
              title: newEpisodeForm.title.trim(),
              duration: newEpisodeForm.duration.trim() || '۱۵ دقیقه',
              video_url: newEpisodeForm.video_url.trim(),
              is_free: Boolean(newEpisodeForm.is_free),
              sort_order: ch.episodes.length + 1,
            },
          ],
        };
      }),
    );
    setNewEpisodeForm({
      title: '',
      duration: '',
      video_url: '',
      is_free: false,
    });
    setOpenChapterKey(null);
  };

  const handleRemoveEpisode = (chapterKey, epKey) => {
    setChapters((prev) =>
      prev.map((ch) => {
        if (ch.key !== chapterKey) return ch;
        return {
          ...ch,
          episodes: ch.episodes
            .filter((ep) => ep.key !== epKey)
            .map((ep, idx) => ({ ...ep, sort_order: idx + 1 })),
        };
      }),
    );
  };

  const updateMutation = useMutation({
    mutationFn: (formData) =>
      updateCourse(courseObj.id, {
        ...formData,
        chapters: chapters
          .filter((ch) => ch.title.trim().length >= 2)
          .map((ch, idx) => ({
            ...(ch.id && UUID_PATTERN.test(String(ch.id)) ? { id: ch.id } : {}),
            title: ch.title.trim(),
            sort_order: idx + 1,
            episodes: ch.episodes
              .filter((ep) => ep.title.trim().length >= 2)
              .map((ep, epIdx) => ({
                ...(ep.id && UUID_PATTERN.test(String(ep.id))
                  ? { id: ep.id }
                  : {}),
                title: ep.title.trim(),
                duration: ep.duration.trim() || '۱۵ دقیقه',
                video_url: ep.video_url.trim(),
                is_free: Boolean(ep.is_free),
                sort_order: epIdx + 1,
              })),
          })),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({
        queryKey: ['admin-course', courseObj.id],
      });
      toast.success(res?.message || 'تغییرات دوره با موفقیت ذخیره شد.');
      navigate('/panel-admin/courses');
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'خطا در بروزرسانی اطلاعات دوره.';
      toast.error(msg);
    },
  });

  const onSubmit = (data) => {
    updateMutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="flex flex-col gap-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="relative text-lg font-black text-[#1C2B4A]">
            ویرایش دوره
          </h1>
          <p className="pt-8 text-[12px] text-[#8A96B0]">
            شناسه دوره:{' '}
            <span className="text-primary-600 font-black" dir="ltr">
              {courseObj.id || '—'}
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
          <Field label="عنوان دوره" required error={errors.title?.message}>
            <input
              type="text"
              value={watched.title || ''}
              onChange={handleTitleChange}
              placeholder="عنوان دوره"
              className={inputClass}
            />
          </Field>
          <Field
            label="اسلاگ (Slug)"
            required
            hint="در URL دوره استفاده می‌شود"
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
              placeholder="course-slug"
              className={inputClass}
            />
          </Field>
        </div>
        <Field
          label="عنوان انگلیسی دوره (اختیاری)"
          hint="در نسخه انگلیسی گواهی‌نامه نمایش داده می‌شود"
          className="mt-20"
          error={errors.english_title?.message}
        >
          <input
            type="text"
            dir="ltr"
            maxLength={255}
            {...register('english_title')}
            placeholder="e.g. Complete Python Course"
            className={inputClass}
          />
        </Field>
        <Field
          label="توضیحات"
          required
          className="mt-20"
          error={errors.description?.message}
        >
          <textarea
            rows={5}
            {...register('description')}
            placeholder="توضیحات کامل دوره، سرفصل‌ها، مخاطب هدف..."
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
        <SectionHeader title="جزئیات دوره" />
        <div className="grid grid-cols-1 gap-20 md:grid-cols-3">
          <Field label="نوع برگزاری دوره" required>
            <FilterSelect
              options={courseTypeOptions}
              value={watched.course_type || 'online'}
              onChange={(v) =>
                setValue('course_type', v, { shouldValidate: true })
              }
            />
          </Field>
          <Field label="مدت زمان کل (ساعت)" error={errors.total_hours?.message}>
            <input
              type="number"
              min="0"
              {...register('total_hours')}
              placeholder="مثلاً 28"
              className={inputClass}
            />
          </Field>
          <Field label="وضعیت انتشار">
            <FilterSelect
              options={statusOptions}
              value={watched.status || 'published'}
              onChange={(v) => setValue('status', v, { shouldValidate: true })}
            />
          </Field>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field
            label="قیمت اصلی (تومان)"
            required
            error={errors.original_price?.message}
          >
            <input
              type="number"
              min="0"
              {...register('original_price')}
              placeholder="1200000"
              className={inputClass}
            />
          </Field>
          <Field
            label="قیمت نهایی / با تخفیف (تومان)"
            hint="در صورت خالی بودن، برابر با قیمت اصلی ذخیره می‌شود"
            error={errors.final_price?.message}
          >
            <input
              type="number"
              min="0"
              {...register('final_price')}
              placeholder="980000"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field label="دسته‌بندی" required error={errors.category_id?.message}>
            <FilterSelect
              options={categoryOptions}
              value={watched.category_id || ''}
              onChange={(v) =>
                setValue('category_id', v, { shouldValidate: true })
              }
            />
          </Field>
          <Field label="مدرس" required error={errors.instructor_id?.message}>
            <FilterSelect
              options={instructorOptions}
              value={watched.instructor_id || ''}
              onChange={(v) =>
                setValue('instructor_id', v, { shouldValidate: true })
              }
            />
          </Field>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: 'easeOut' }}
        className="mt-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <SectionHeader title="رسانه دوره" />
        <div className="grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field
            label="آدرس تصویر کاور (Cover URL)"
            error={errors.cover_url?.message}
          >
            <input
              type="text"
              dir="ltr"
              {...register('cover_url')}
              placeholder="https://cdn.kadcoda.ir/covers/course.jpg"
              className={inputClass}
            />
          </Field>
          <Field
            label="آدرس ویدیو معرفی (Preview Video URL)"
            error={errors.preview_video_url?.message}
          >
            <input
              type="text"
              dir="ltr"
              {...register('preview_video_url')}
              placeholder="https://cdn.kadcoda.ir/videos/preview.mp4"
              className={inputClass}
            />
          </Field>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.2, ease: 'easeOut' }}
        className="mt-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <SectionHeader title="محتوای دوره (سرفصل‌ها و جلسات)" />

        <div className="flex flex-col gap-12 sm:flex-row">
          <input
            type="text"
            value={newChapterTitle}
            onChange={(e) => setNewChapterTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddChapter();
              }
            }}
            placeholder={`عنوان فصل ${chapters.length + 1}...`}
            className={`${inputClass} flex-1`}
          />
          <button
            type="button"
            onClick={handleAddChapter}
            disabled={!newChapterTitle.trim()}
            className={`to-primary-600 inline-flex items-center justify-center gap-8 rounded-xl bg-gradient-to-br from-[#1E4D9C] px-20 py-10 text-[11px] font-black whitespace-nowrap text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 hover:brightness-110 ${!newChapterTitle.trim() ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
          >
            افزودن فصل
          </button>
        </div>
        <p className="mt-8 text-[10px] text-[#8A96B0]">
          تغییرات فصل‌ها و اپیزودها با کلیک روی «ذخیره تغییرات» به‌صورت یکپارچه
          ثبت می‌شوند.
        </p>
      </motion.div>

      {chapters.length > 0 && (
        <div className="mt-20 flex flex-col gap-16">
          {chapters.map((chapter, idx) => (
            <div
              key={chapter.key}
              className="rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
            >
              <div className="flex flex-wrap items-center justify-between gap-12">
                <div className="flex flex-1 items-center gap-12">
                  <span className="text-primary-600 flex h-40 w-40 shrink-0 items-center justify-center rounded-xl bg-[#DCE5F4] text-xs font-black shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={chapter.title}
                    onChange={(e) =>
                      handleChapterTitleChange(chapter.key, e.target.value)
                    }
                    className={`${inputClass} max-w-400`}
                  />
                </div>

                <div className="flex items-center gap-8">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenChapterKey((prev) =>
                        prev === chapter.key ? null : chapter.key,
                      )
                    }
                    className="text-primary-600 cursor-pointer rounded-xl bg-[#DCE5F4] px-12 py-8 text-[10px] font-bold shadow-[inset_-2px_-2px_3px_0px_#FFFFFFCC,_inset_2px_2px_4px_0px_#A3B1C666]"
                  >
                    {openChapterKey === chapter.key ? 'بستن' : 'افزودن اپیزود'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveChapter(chapter.key)}
                    className="cursor-pointer rounded-xl bg-[#FEE2E2] px-12 py-8 text-[10px] font-bold text-[#B91C1C]"
                  >
                    حذف فصل
                  </button>
                </div>
              </div>

              {chapter.episodes.length > 0 && (
                <div className="mt-14 flex flex-col gap-8">
                  {chapter.episodes.map((ep, epIdx) => (
                    <div
                      key={ep.key}
                      className="flex flex-wrap items-center justify-between gap-10 rounded-lg bg-[#E4E9F2] p-12 shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]"
                    >
                      <div className="flex items-center gap-10">
                        <span className="text-[10px] font-black text-[#8A96B0]">
                          #{epIdx + 1}
                        </span>
                        <div className="flex flex-col gap-2">
                          <span className="text-[11px] font-bold text-[#1C2B4A]">
                            {ep.title}
                          </span>
                          <span className="text-[10px] text-[#8A96B0]">
                            {ep.duration}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-8">
                        {ep.is_free && (
                          <span className="rounded-full bg-[#DCFCE7] px-10 py-2 text-[10px] font-bold text-[#15803D]">
                            رایگان
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveEpisode(chapter.key, ep.key)
                          }
                          className="cursor-pointer rounded-lg bg-[#FEE2E2] px-10 py-4 text-[10px] font-bold text-[#B91C1C]"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {openChapterKey === chapter.key && (
                <div className="mt-14 rounded-xl bg-[#E4E9F2] p-16 shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
                  <div className="grid grid-cols-1 gap-12 md:grid-cols-2">
                    <Field label="عنوان اپیزود" required>
                      <input
                        type="text"
                        value={newEpisodeForm.title}
                        onChange={(e) =>
                          setNewEpisodeForm((prev) => ({
                            ...prev,
                            title: e.target.value,
                          }))
                        }
                        placeholder="مثلاً معرفی معماری"
                        className={inputClass}
                      />
                    </Field>
                    <Field label="مدت زمان" required>
                      <input
                        type="text"
                        value={newEpisodeForm.duration}
                        onChange={(e) =>
                          setNewEpisodeForm((prev) => ({
                            ...prev,
                            duration: e.target.value,
                          }))
                        }
                        placeholder="مثلاً ۱۵ دقیقه"
                        className={inputClass}
                      />
                    </Field>
                  </div>
                  <div className="mt-12 grid grid-cols-1 gap-12 md:grid-cols-2">
                    <Field label="آدرس ویدیو (Video URL)">
                      <input
                        type="text"
                        dir="ltr"
                        value={newEpisodeForm.video_url}
                        onChange={(e) =>
                          setNewEpisodeForm((prev) => ({
                            ...prev,
                            video_url: e.target.value,
                          }))
                        }
                        placeholder="https://cdn.kadcoda.ir/videos/ep.mp4"
                        className={inputClass}
                      />
                    </Field>
                    <ToggleSwitch
                      checked={newEpisodeForm.is_free}
                      onChange={(v) =>
                        setNewEpisodeForm((prev) => ({ ...prev, is_free: v }))
                      }
                      label="اپیزود رایگان"
                      description="بدون خرید دوره هم قابل تماشا باشد"
                    />
                  </div>
                  <div className="mt-12 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleAddEpisode(chapter.key)}
                      disabled={!newEpisodeForm.title.trim()}
                      className="to-primary-600 cursor-pointer rounded-xl bg-gradient-to-br from-[#1E4D9C] px-16 py-8 text-[11px] font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      افزودن به فصل
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-20 flex flex-col-reverse gap-12 sm:flex-row sm:justify-end">
        <Link
          to="/panel-admin/courses"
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

function PanelAdminCourseEdit() {
  const { courseId: routeCourseId } = useParams();
  const [searchParams] = useSearchParams();
  const queryId = searchParams.get('id');
  const directCourseId = routeCourseId || queryId || '';

  const { data: coursesList, isLoading: listLoading } = useQuery({
    queryKey: ['admin-courses'],
    queryFn: () => getAdminCourses({ limit: 50 }),
    enabled: !directCourseId,
  });

  const resolvedCourseId = directCourseId || coursesList?.items?.[0]?.id || '';

  const {
    data: courseDetail,
    isLoading: detailLoading,
    isError,
  } = useQuery({
    queryKey: ['admin-course', resolvedCourseId],
    queryFn: () => getAdminCourseById(resolvedCourseId),
    enabled: Boolean(resolvedCourseId),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories', 'course'],
    queryFn: () => getCategories('course'),
  });

  const { data: instructors = [] } = useQuery({
    queryKey: ['admin-instructors'],
    queryFn: getInstructors,
  });

  const categoryOptions = [
    { value: '', label: 'انتخاب دسته‌بندی' },
    ...categories.map((cat) => ({
      value: String(cat.id),
      label: cat.title,
    })),
  ];

  const instructorOptions = [
    { value: '', label: 'انتخاب مدرس' },
    ...instructors.map((inst) => ({
      value: String(inst.id),
      label: inst.full_name || inst.name || inst.mobile,
    })),
  ];

  if (listLoading || detailLoading) {
    return <Spinner />;
  }

  if (isError || !courseDetail) {
    return (
      <div className="rounded-2xl bg-[#EDF1F8] p-30 text-center shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        <p className="text-sm font-black text-[#B91C1C]">
          دوره مورد نظر یافت نشد یا خطایی در بارگذاری رخ داد.
        </p>
        <Link
          to="/panel-admin/courses"
          className="text-primary-600 mt-14 inline-block text-xs font-bold hover:underline"
        >
          بازگشت به لیست دوره‌ها
        </Link>
      </div>
    );
  }

  return (
    <CourseEditForm
      key={courseDetail.id}
      courseObj={courseDetail}
      categoryOptions={categoryOptions}
      instructorOptions={instructorOptions}
    />
  );
}

export default PanelAdminCourseEdit;
