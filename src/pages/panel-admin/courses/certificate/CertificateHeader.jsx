import { Link } from 'react-router';

import Spinner from '../../../../components/ui/Spinner';

export default function CertificateHeader({
  courseId,
  student = {},
  fullName = '',
  completed = false,
  isIssued = false,
  credentialId = '',
  isSaving = false,
  isUploading = false,
  onSave,
  onPrint,
}) {
  const genderPrefix =
    student.gender === 'female'
      ? 'خانم '
      : student.gender === 'male'
        ? 'آقای '
        : '';

  return (
    <div className="flex flex-col justify-between gap-16 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center print:hidden">
      <div>
        <Link
          to={`/panel-admin/courses/${courseId}/students`}
          className="mb-12 inline-flex items-center gap-6 text-xs font-bold text-[#1E4D9C] transition hover:text-[#1C2B4A]"
        >
          بازگشت به فهرست دانشجوها
        </Link>

        <div className="flex flex-wrap items-center gap-10">
          <h1 className="text-xl font-black text-[#1C2B4A]">
            گواهی‌نامه پایان دوره
          </h1>

          {isIssued && credentialId ? (
            <span
              dir="ltr"
              className="rounded-lg bg-[#DCFCE7] px-10 py-4 text-[11px] font-bold text-[#15803D]"
            >
              صادر شده · {credentialId}
            </span>
          ) : (
            <span className="rounded-lg bg-[#FFF3DC] px-10 py-4 text-[11px] font-bold text-[#B07D00]">
              هنوز صادر نشده
            </span>
          )}
        </div>

        <p className="mt-8 text-xs text-[#8A96B0]">
          گواهی‌نامه {genderPrefix}
          {fullName || student.full_name || '—'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-10">
        <button
          type="button"
          onClick={onSave}
          disabled={!completed || isSaving || isUploading}
          className="inline-flex cursor-pointer items-center justify-center gap-8 rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#163B78] px-20 py-12 text-xs font-black whitespace-nowrap text-white shadow-[3px_3px_8px_0px_#193B734D] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? (
            <>
              <Spinner className="h-14 w-14" />
              <span>در حال ذخیره...</span>
            </>
          ) : isIssued ? (
            'بروزرسانی گواهینامه'
          ) : (
            'صدور گواهینامه'
          )}
        </button>

        <button
          type="button"
          onClick={onPrint}
          disabled={!isIssued}
          title={
            isIssued
              ? 'چاپ یا ذخیره خروجی PDF'
              : 'ابتدا گواهینامه را صادر کنید تا نسخه چاپی فعال شود'
          }
          className="inline-flex cursor-pointer items-center justify-center gap-6 rounded-xl bg-[#E4E9F2] px-16 py-12 text-xs font-black whitespace-nowrap text-[#1C2B4A] shadow-[-2px_-2px_6px_0px_#FFFFFFCC,_3px_3px_8px_0px_#A3B1C666] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        >
          چاپ / خروجی PDF
        </button>

        {isIssued && credentialId && (
          <Link
            to={`/certificate/${credentialId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-xl bg-[#DCE5F4] px-16 py-12 text-xs font-bold whitespace-nowrap text-[#1E4D9C] transition hover:brightness-95"
          >
            صفحه استعلام عمومی
          </Link>
        )}
      </div>
    </div>
  );
}
