import { useState } from 'react';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import {
  addChapter as addChapterApi,
  addEpisode as addEpisodeApi,
  createCourse,
} from '../../../../services/courseApi';
import AddChapterForm from './AddChapterForm';
import ChapterList from './ChapterList';
import CourseInfoForm from './CourseInfoForm';
import CourseStepper from './CourseStepper';
import CourseSuccessBanner from './CourseSuccessBanner';

const EMPTY_EPISODE_FORM = {
  title: '',
  duration: '',
  video_url: '',
  is_free: false,
};

function PanelAdminCourseCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState('course');
  const [courseId, setCourseId] = useState(null);
  const [courseTitle, setCourseTitle] = useState('');

  const [chapters, setChapters] = useState([]);
  const [openChapter, setOpenChapter] = useState(null);
  const [episodeForm, setEpisodeForm] = useState(EMPTY_EPISODE_FORM);

  const createCourseMutation = useMutation({
    mutationFn: (form) =>
      createCourse({
        instructor_id: form.instructor_id,
        category_id: form.category_id,
        title: form.title,
        english_title: form.english_title,
        slug: form.slug,
        description: form.description,
        course_type: form.course_type,
        original_price: form.original_price,
        final_price: form.final_price,
        total_hours: form.total_hours,
        status: form.status,
        cover_url: form.cover_url,
        preview_video_url: form.preview_video_url,
      }),
    onSuccess: (res, form) => {
      const createdId = res?.course?.id || res?.id || res?.data?.id;
      setCourseId(createdId);
      setCourseTitle(form.title);
      setStep('content');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
      toast.success('دوره با موفقیت ایجاد شد. اکنون سرفصل‌ها را اضافه کنید.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'خطا در ایجاد دوره جدید.';
      toast.error(msg);
    },
  });

  const addChapterMutation = useMutation({
    mutationFn: ({ title, sortOrder }) =>
      addChapterApi(courseId, {
        title,
        sort_order: sortOrder,
      }),
    onSuccess: (res, variables) => {
      const createdChapterId =
        res?.chapter?.id || res?.id || res?.data?.id || Date.now();
      setChapters((prev) => [
        ...prev,
        {
          id: createdChapterId,
          title: variables.title,
          sort_order: variables.sortOrder,
          episodes: [],
        },
      ]);
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
      toast.success('فصل جدید اضافه شد.');
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'خطا در افزودن فصل.';
      toast.error(msg);
    },
  });

  const addEpisodeMutation = useMutation({
    mutationFn: ({ chapterId, payload }) =>
      addEpisodeApi(chapterId, {
        title: payload.title,
        duration: payload.duration || '۱۵ دقیقه',
        video_url: payload.video_url,
        is_free: Boolean(payload.is_free),
        sort_order: payload.sort_order,
      }),
    onSuccess: (res, { chapterId, payload }) => {
      const createdEpId =
        res?.episode?.id || res?.id || res?.data?.id || Date.now();
      setChapters((prev) =>
        prev.map((ch) => {
          if (ch.id !== chapterId) return ch;
          return {
            ...ch,
            episodes: [
              ...ch.episodes,
              {
                id: createdEpId,
                title: payload.title,
                duration: payload.duration || '۱۵ دقیقه',
                video_url: payload.video_url,
                is_free: payload.is_free,
                sort_order: payload.sort_order,
              },
            ],
          };
        }),
      );
      setEpisodeForm(EMPTY_EPISODE_FORM);
      setOpenChapter(null);
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
      toast.success('اپیزود با موفقیت به فصل اضافه شد.');
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'خطا در افزودن اپیزود.';
      toast.error(msg);
    },
  });

  const handleCourseSubmit = (form) => {
    createCourseMutation.mutate(form);
  };

  const handleAddChapter = (title) => {
    addChapterMutation.mutate({
      title,
      sortOrder: chapters.length + 1,
    });
  };

  const handleAddEpisode = (chapterId) => {
    if (!episodeForm.title.trim()) return;
    const targetChapter = chapters.find((ch) => ch.id === chapterId);
    const nextOrder = (targetChapter?.episodes?.length || 0) + 1;

    addEpisodeMutation.mutate({
      chapterId,
      payload: {
        title: episodeForm.title.trim(),
        duration: episodeForm.duration.trim() || '۱۵ دقیقه',
        video_url: episodeForm.video_url.trim(),
        is_free: episodeForm.is_free,
        sort_order: nextOrder,
      },
    });
  };

  const handleOpenChapter = (id) => {
    if (openChapter === id) {
      setOpenChapter(null);
    } else {
      setOpenChapter(id);
      setEpisodeForm(EMPTY_EPISODE_FORM);
    }
  };

  const handleFinish = () => {
    queryClient.invalidateQueries({ queryKey: ['courses'] });
    queryClient.invalidateQueries({ queryKey: ['admin-courses'] });
    toast.success('ساخت دوره و سرفصل‌ها با موفقیت تکمیل شد.');
    navigate('/panel-admin/courses');
  };

  return (
    <>
      <CourseStepper step={step} />

      {step === 'course' && (
        <CourseInfoForm
          onSubmit={handleCourseSubmit}
          isSubmitting={createCourseMutation.isPending}
        />
      )}

      {step === 'content' && (
        <>
          <CourseSuccessBanner courseId={courseId} courseTitle={courseTitle} />

          <AddChapterForm
            nextOrder={chapters.length + 1}
            onAdd={handleAddChapter}
          />

          <ChapterList
            chapters={chapters}
            openChapter={openChapter}
            onToggleChapter={handleOpenChapter}
            episodeForm={episodeForm}
            setEpisodeForm={setEpisodeForm}
            onAddEpisode={handleAddEpisode}
          />

          <div className="mt-25 flex flex-col-reverse gap-12 sm:flex-row sm:justify-end">
            <Link
              to="/panel-admin/courses"
              className="rounded-xl bg-[#EDF1F8] px-20 py-12 text-center text-[11px] font-bold text-[#8A96B0] shadow-[-3px_-3px_7px_0px_#FFFFFFE5,_4px_4px_10px_0px_#A3B1C673] transition duration-200 hover:text-[#1C2B4A]"
            >
              بازگشت به لیست دوره‌ها
            </Link>
            <button
              type="button"
              onClick={handleFinish}
              className="to-primary-600 cursor-pointer rounded-xl bg-gradient-to-br from-[#1E4D9C] px-20 py-12 text-[11px] font-black text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 hover:brightness-110"
            >
              پایان و ذخیره دوره
            </button>
          </div>
        </>
      )}
    </>
  );
}

export default PanelAdminCourseCreate;
