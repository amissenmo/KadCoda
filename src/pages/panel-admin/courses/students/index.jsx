import { useState } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';

import Spinner from '../../../../components/ui/Spinner';
import {
  extractCertificateApiError,
  getCourseStudents,
  updateStudentCompletion,
} from '../../../../services/certificateApi';
import { enToFaDigits } from '../../../../services/courseApi';

export default function PanelAdminCourseStudents() {
  const { courseId } = useParams();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [updatingStudentId, setUpdatingStudentId] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-course-students', courseId],
    queryFn: () => getCourseStudents(courseId),
    enabled: Boolean(courseId),
  });

  const completionMutation = useMutation({
    mutationFn: ({ studentId, completed }) =>
      updateStudentCompletion(courseId, studentId, completed),
    onMutate: ({ studentId }) => {
      setUpdatingStudentId(studentId);
    },
    onSuccess: (res, { studentId }) => {
      toast.success(
        res?.message || 'وضعیت تکمیل دوره دانشجو با موفقیت بروزرسانی شد.',
      );
      queryClient.invalidateQueries({
        queryKey: ['admin-course-students', courseId],
      });
      queryClient.invalidateQueries({
        queryKey: ['admin-certificate', courseId, studentId],
      });
    },
    onError: (err) => {
      toast.error(
        extractCertificateApiError(
          err,
          'خطا در بروزرسانی وضعیت تکمیل دوره دانشجو.',
        ),
      );
    },
    onSettled: () => {
      setUpdatingStudentId(null);
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-240 w-full items-center justify-center rounded-2xl bg-[#EDF1F8] p-32 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        <Spinner className="text-primary-600 h-32 w-32" />
      </div>
    );
  }

  if (isError || !data?.course) {
    const isNotFound = error?.response?.status === 404;
    return (
      <div
        dir="rtl"
        className="flex flex-col gap-12 rounded-2xl bg-[#EDF1F8] p-24 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <p className="text-sm font-black text-[#B91C1C]">
          {isNotFound
            ? 'دوره موردنظر پیدا نشد.'
            : extractCertificateApiError(
                error,
                'خطا در دریافت فهرست دانشجویان دوره.',
              )}
        </p>
        <div className="flex flex-wrap items-center gap-12">
          <Link
            to="/panel-admin/courses"
            className="text-primary-600 text-xs font-bold hover:text-[#1C2B4A]"
          >
            بازگشت به دوره‌ها
          </Link>
          {!isNotFound && (
            <button
              type="button"
              onClick={() => refetch()}
              className="cursor-pointer rounded-xl bg-[#DCE5F4] px-14 py-8 text-xs font-bold text-[#1E4D9C]"
            >
              تلاش مجدد
            </button>
          )}
        </div>
      </div>
    );
  }

  const students = data.items || [];
  const normalizedQuery = search.trim().toLowerCase();

  const filteredStudents = students.filter((student) => {
    if (!normalizedQuery) return true;
    return (
      student.full_name.toLowerCase().includes(normalizedQuery) ||
      student.english_name.toLowerCase().includes(normalizedQuery) ||
      student.national_code.toLowerCase().includes(normalizedQuery) ||
      student.email.toLowerCase().includes(normalizedQuery) ||
      student.credential_id.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <section dir="rtl" className="space-y-20">
      <div className="flex flex-col justify-between gap-16 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center">
        <div>
          <Link
            to="/panel-admin/courses"
            className="text-primary-600 mb-12 inline-flex cursor-pointer items-center gap-6 text-[11px] font-bold transition duration-200 hover:text-[#1C2B4A]"
          >
            بازگشت به دوره‌ها
          </Link>

          <h1 className="text-lg font-black text-[#1C2B4A]">دانشجوهای دوره</h1>

          <p className="mt-8 text-[12px] text-[#8A96B0]">{data.course.title}</p>
        </div>

        <div className="rounded-xl bg-[#E4E9F2] px-16 py-12 text-[12px] font-bold text-[#1C2B4A] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
          تعداد دانشجوها: {enToFaDigits(data.total ?? students.length)}
        </div>
      </div>

      <div className="rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        <div className="relative mb-20">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.8}
            stroke="currentColor"
            className="absolute top-1/2 right-14 h-16 w-16 -translate-y-1/2 text-[#8A96B0]"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m21 21-4.34-4.34m0 0A7.5 7.5 0 1 0 6.05 6.05a7.5 7.5 0 0 0 10.61 10.61Z"
            />
          </svg>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو بر اساس نام، نام انگلیسی، کد ملی، ایمیل یا شماره گواهی..."
            className="w-full rounded-xl border-none bg-[#E4E9F2] py-12 pr-40 pl-16 text-[12px] text-[#1C2B4A] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666] transition outline-none placeholder:text-[#8A96B0] focus:shadow-[inset_-1px_-1px_3px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]"
          />
        </div>

        <div className="space-y-12">
          {filteredStudents.map((student) => {
            const isUpdating = updatingStudentId === student.student_id;

            return (
              <div
                key={student.student_id}
                className="flex flex-col gap-16 rounded-xl bg-[#EDF1F8] p-16 shadow-[-3px_-3px_8px_0px_#FFFFFFCC,_4px_4px_10px_0px_#A3B1C666] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-8">
                    <h3 className="text-[13px] font-black text-[#1C2B4A]">
                      {student.full_name || 'دانشجوی کدکدا'}
                    </h3>
                    {student.certificate_issued && student.credential_id && (
                      <span
                        dir="ltr"
                        className="rounded-lg bg-[#DCE5F4] px-8 py-2 text-[10px] font-bold text-[#1E4D9C]"
                      >
                        {student.credential_id}
                      </span>
                    )}
                  </div>

                  <p className="mt-6 text-[11px] text-[#8A96B0]">
                    کد ملی:{' '}
                    <span dir="ltr" className="inline-block font-medium">
                      {student.national_code || '—'}
                    </span>
                  </p>

                  <p className="mt-4 text-[11px] text-[#8A96B0]">
                    ایمیل:{' '}
                    <span dir="ltr" className="inline-block">
                      {student.email || '—'}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-10">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={student.completed}
                    aria-label={`تغییر وضعیت تکمیل دوره برای ${student.full_name || 'دانشجو'}`}
                    disabled={isUpdating || completionMutation.isPending}
                    onClick={() =>
                      completionMutation.mutate({
                        studentId: student.student_id,
                        completed: !student.completed,
                      })
                    }
                    className={`inline-flex cursor-pointer items-center gap-8 rounded-xl px-14 py-10 text-[11px] font-bold shadow-[inset_-2px_-2px_3px_0px_#FFFFFFCC,_inset_2px_2px_4px_0px_#A3B1C666] transition disabled:cursor-wait disabled:opacity-60 ${
                      student.completed
                        ? 'bg-success-100 text-success-600'
                        : 'bg-[#E4E9F2] text-[#8A96B0]'
                    }`}
                  >
                    <span
                      className={`relative inline-flex h-16 w-28 shrink-0 items-center rounded-full transition-colors ${
                        student.completed ? 'bg-success-500' : 'bg-[#A3B1C6]'
                      }`}
                    >
                      <span
                        className={`inline-block h-12 w-12 rounded-full bg-white shadow-sm transition-transform ${
                          student.completed
                            ? '-translate-x-2'
                            : '-translate-x-14'
                        }`}
                      />
                    </span>
                    <span>
                      {isUpdating
                        ? 'در حال ثبت...'
                        : student.completed
                          ? 'دوره تکمیل شده'
                          : 'در حال آموزش'}
                    </span>
                  </button>

                  {!student.completed ? (
                    <button
                      type="button"
                      disabled
                      className="inline-flex w-fit cursor-not-allowed items-center gap-5 rounded-xl bg-[#E4E9F2] px-16 py-10 text-[11px] font-black whitespace-nowrap text-[#A3B1C6] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]"
                    >
                      صدور گواهی
                    </button>
                  ) : (
                    <Link
                      to={`/panel-admin/courses/${courseId}/students/${student.student_id}/certificate`}
                      className="to-primary-600 inline-flex w-fit cursor-pointer items-center gap-5 rounded-xl bg-gradient-to-br from-[#1E4D9C] px-16 py-10 text-[11px] font-black whitespace-nowrap text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 hover:brightness-110"
                    >
                      {student.certificate_issued
                        ? 'مشاهده / ویرایش گواهی'
                        : 'صدور گواهی'}
                    </Link>
                  )}
                </div>
              </div>
            );
          })}

          {filteredStudents.length === 0 && (
            <div className="rounded-xl bg-[#E4E9F2] px-16 py-30 text-center text-[12px] text-[#8A96B0] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
              {students.length === 0
                ? 'هنوز دانشجویی در این دوره ثبت‌نام نکرده است.'
                : 'دانشجویی با این مشخصات پیدا نشد.'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
