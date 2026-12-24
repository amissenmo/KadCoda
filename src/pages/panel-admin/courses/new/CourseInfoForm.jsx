import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';

import Field from '../../../../components/ui/Field';
import FilterSelect from '../../../../components/ui/FilterSelect';
import SectionHeader from '../../../../components/ui/SectionHeader';
import { getInstructors } from '../../../../services/adminApi';
import { getCategories } from '../../../../services/courseApi';
import { adminCourseCreateSchema } from '../../../../validation/admin.schema';
import {
  courseTypeOptions,
  inputClass,
  slugify,
  statusOptions,
} from './constants';

function CourseInfoForm({ onSubmit, isSubmitting = false }) {
  const [slugTouched, setSlugTouched] = useState(false);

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

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adminCourseCreateSchema),
    defaultValues: {
      title: '',
      english_title: '',
      slug: '',
      description: '',
      course_type: 'online',
      total_hours: '',
      status: 'published',
      original_price: '',
      final_price: '',
      category_id: '',
      instructor_id: '',
      cover_url: '',
      preview_video_url: '',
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

  const onValidSubmit = (data) => {
    onSubmit?.(data);
  };

  return (
    <form onSubmit={handleSubmit(onValidSubmit)} noValidate>
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <h1 className="relative text-lg font-black text-[#1C2B4A]">
          ساخت دوره جدید
          <span className="bg-secondary-300 absolute top-2 -left-10 h-16 w-4 rounded-full shadow-[0px_0px_6px_0px_#F7B928AA]"></span>
        </h1>
        <p className="pt-8 text-[12px] text-[#8A96B0]">
          اطلاعات دوره را وارد کنید و در مرحله بعد سرفصل‌ها و جلسات آن را بسازید
        </p>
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
              placeholder="مثلاً دوره جامع پایتون"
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
              placeholder="python-complete-course"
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
          <Field
            label="مدرس"
            required
            hint={
              instructors.length === 0
                ? 'ابتدا نقش یک کاربر را به مدرس تغییر دهید'
                : undefined
            }
            error={errors.instructor_id?.message}
          >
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
            hint="لینک مستقیم تصویر یا مسیر نسبی مثل /images/react.png"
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
            hint="اختیاری — لینک ویدیوی معرفی کوتاه دوره"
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

      <div className="mt-20 flex flex-col-reverse gap-12 sm:flex-row sm:justify-end">
        <Link
          to="/panel-admin/courses"
          className="rounded-xl bg-[#EDF1F8] px-20 py-12 text-center text-[11px] font-bold text-[#8A96B0] shadow-[-3px_-3px_7px_0px_#FFFFFFE5,_4px_4px_10px_0px_#A3B1C673] transition duration-200 hover:text-[#1C2B4A]"
        >
          انصراف
        </Link>
        <button
          type="submit"
          disabled={!canSubmit || isSubmitting}
          className={`to-primary-600 rounded-xl bg-gradient-to-br from-[#1E4D9C] px-20 py-12 text-[11px] font-black text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 ${
            canSubmit && !isSubmitting
              ? 'cursor-pointer hover:brightness-110'
              : 'cursor-not-allowed opacity-50'
          }`}
        >
          {isSubmitting ? 'در حال ایجاد دوره...' : 'ایجاد دوره و ادامه ←'}
        </button>
      </div>
    </form>
  );
}

export default CourseInfoForm;
