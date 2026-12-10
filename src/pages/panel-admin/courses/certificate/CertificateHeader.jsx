import { Link } from 'react-router';

export default function CertificateHeader({
  courseId,
  student,
  fullName,
  onPrint,
}) {
  return (
    <div className="flex flex-col justify-between gap-16 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center print:hidden">
      <div>
        <Link
          to={`/panel-admin/courses/${courseId}/students`}
          className="mb-12 inline-flex items-center gap-6 text-xs font-bold text-[#1E4D9C] transition hover:text-[#1C2B4A]"
        >
          بازگشت به فهرست دانشجوها
        </Link>

        <h1 className="text-xl font-black text-[#1C2B4A]">
          گواهی‌نامه پایان دوره
        </h1>

        <p className="mt-8 text-xs text-[#8A96B0]">
          گواهی‌نامه {student.gender === 'female' ? 'خانم' : 'آقای'} {fullName}
        </p>
      </div>

      <button
        type="button"
        onClick={onPrint}
        className="inline-flex cursor-pointer items-center justify-center gap-8 rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#163B78] px-20 py-12 text-xs font-black whitespace-nowrap text-white shadow-[3px_3px_8px_0px_#193B734D] transition hover:brightness-110"
      >
        صدور و مشاهده گواهی
      </button>
    </div>
  );
}
