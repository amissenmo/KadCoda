import { useState } from 'react';

import { Link, useParams } from 'react-router';

const courses = {
  1: 'دوره جامع پایتون از صفر تا پیشرفته',
  2: 'دوره React پیشرفته با پروژه عملی',
  3: 'دوره UI/UX از مبتدی تا حرفه‌ای',
  4: 'دوره Node.js و ساخت REST API',
  5: 'دوره تحلیل داده با Python و Pandas',
  6: 'دوره Django برای توسعه وب',
};

const sampleStudents = [
  {
    id: 101,
    firstName: 'علی',
    lastName: 'محمدی',
    nationalCode: '0012345678',
    email: 'ali@example.com',
    completed: true,
    certificateIssued: false,
  },
  {
    id: 102,
    firstName: 'سارا',
    lastName: 'احمدی',
    nationalCode: '0023456789',
    email: 'sara@example.com',
    completed: false,
    certificateIssued: false,
  },
  {
    id: 103,
    firstName: 'محمد',
    lastName: 'رضایی',
    nationalCode: '0034567890',
    email: 'mohammad@example.com',
    completed: true,
    certificateIssued: true,
  },
];

export default function PanelAdminCertificate() {
  const { courseId, studentId } = useParams();

  const [student] = useState(
    () => sampleStudents.find((item) => String(item.id) === studentId) || null,
  );

  if (!student) {
    return (
      <div className="rounded-2xl bg-[#EDF1F8] p-20 text-[12px] font-bold text-[#1C2B4A] shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        اطلاعات دانشجو پیدا نشد.
      </div>
    );
  }

  if (!student.completed) {
    return (
      <div className="rounded-2xl bg-[#EDF1F8] p-20 text-[12px] font-bold text-[#B91C1C] shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        این دانشجو هنوز دوره را تکمیل نکرده است.
      </div>
    );
  }

  const fullName = `${student.firstName} ${student.lastName}`;
  const certificateNumber = `CERT-${courseId}-${student.id}`;

  return (
    <section dir="rtl" className="space-y-20">
      <div className="flex flex-col justify-between gap-16 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center print:hidden">
        <div>
          <Link
            to={`/panel-admin/courses/${courseId}/students`}
            className="text-primary-600 mb-10 inline-flex cursor-pointer items-center gap-6 text-[11px] font-bold transition duration-200 hover:text-[#1C2B4A]"
          >
            بازگشت به فهرست دانشجوها
          </Link>

          <h1 className="text-lg font-black text-[#1C2B4A]">
            گواهی‌نامه پایان دوره
          </h1>

          <p className="mt-8 text-[12px] text-[#8A96B0]">
            گواهی‌نامه {fullName}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex cursor-pointer items-center justify-center gap-8 rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#163B78] px-16 py-10 text-[11px] font-black whitespace-nowrap text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 hover:brightness-110"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.8}
            stroke="currentColor"
            className="h-16 w-16 shrink-0"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"
            />
          </svg>
          صدور و مشاهده گواهی
        </button>
      </div>

      <div className="rounded-2xl bg-[#EDF1F8] p-12 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:p-20 print:bg-white print:p-0 print:shadow-none">
        <div className="certificate mx-auto flex min-h-[600px] max-w-[1000px] items-center justify-center bg-white p-10 text-center text-[#1C2B4A] shadow-[0_4px_20px_#1C2B4A15] sm:p-20">
          <div className="relative flex min-h-[550px] w-full flex-col items-center justify-center overflow-hidden border-[8px] border-double border-[#1E4D9C] px-12 py-20 sm:px-30">
            <div className="absolute inset-[10px] border border-[#D6B76A]" />

            <div className="absolute top-5 left-5 h-14 w-14 border-t-2 border-l-2 border-[#D6B76A]" />
            <div className="absolute top-5 right-5 h-14 w-14 border-t-2 border-r-2 border-[#D6B76A]" />
            <div className="absolute bottom-5 left-5 h-14 w-14 border-b-2 border-l-2 border-[#D6B76A]" />
            <div className="absolute right-5 bottom-5 h-14 w-14 border-r-2 border-b-2 border-[#D6B76A]" />

            <div className="relative z-10 flex w-full flex-col items-center">
              <p className="text-[11px] font-bold tracking-[4px] text-[#A88A45]">
                KADCODA ACADEMY
              </p>

              <h1 className="text-primary mt-6 text-3xl font-black sm:text-4xl">
                کدکدا
              </h1>

              <div className="mt-16 h-2 w-24 bg-[#D6B76A]" />

              <h2 className="mt-16 text-xl font-black sm:text-2xl">
                گواهی‌نامه پایان دوره
              </h2>

              <p className="mt-32 text-sm text-[#66738B]">
                بدین‌وسیله گواهی می‌شود
              </p>

              <h3 className="mt-32 border-b-2 border-[#D6B76A] px-12 pb-6 text-2xl font-black text-[#1E4D9C] sm:text-3xl">
                {fullName}
              </h3>

              <p className="mt-32 text-xs text-[#66738B]">
                با کد ملی {student.nationalCode}
              </p>

              <p className="mt-32 max-w-700 text-sm leading-8 text-gray-600">
                با موفقیت دوره آموزشی
              </p>

              <p className="text-primary mt-32 text-lg leading-10 font-black">
                {courses[courseId]}
              </p>

              <p className="mt-32 text-sm text-gray-600">
                را با موفقیت به پایان رسانده است.
              </p>

              <div className="mt-48 grid w-full grid-cols-2 gap-20 text-xs">
                <div>
                  <p className="font-bold text-gray-500">شماره گواهی</p>
                  <p className="text-primary-900 mt-6 font-black">
                    {certificateNumber}
                  </p>
                </div>

                <div>
                  <p className="font-bold text-gray-500">تاریخ صدور</p>
                  <p className="text-primary-900 mt-6 font-black">
                    {new Intl.DateTimeFormat('fa-IR').format(new Date())}
                  </p>
                </div>
              </div>

              <div className="mt-16">
                <p className="text-primary-700 text-sm font-black">
                  مدیریت تیم کدکدا
                </p>
                <div className="mx-auto mt-6 h-2 w-32 bg-[#D6B76A]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 10mm;
          }

          body {
            background: white !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          body * {
            visibility: hidden;
          }

          .certificate,
          .certificate * {
            visibility: visible;
          }

          .certificate {
            position: absolute;
            inset: 0;
            width: 100%;
            max-width: none;
            min-height: 180mm;
            margin: 0;
            padding: 10mm;
            box-shadow: none;
          }
        }
      `}</style>
    </section>
  );
}
