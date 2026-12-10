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

export default function PanelAdminCourseStudents() {
  const { courseId } = useParams();
  const courseTitle = courses[courseId];

  const [students] = useState(sampleStudents);
  const [search, setSearch] = useState('');

  const filteredStudents = students.filter((student) => {
    const fullName = `${student.firstName} ${student.lastName}`;

    return (
      fullName.includes(search) ||
      student.nationalCode.includes(search) ||
      student.email.toLowerCase().includes(search.toLowerCase())
    );
  });

  if (!courseTitle) {
    return (
      <div className="rounded-2xl bg-[#EDF1F8] p-20 text-[12px] font-bold text-[#1C2B4A] shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        دوره موردنظر پیدا نشد.
      </div>
    );
  }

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

          <p className="mt-8 text-[12px] text-[#8A96B0]">{courseTitle}</p>
        </div>

        <div className="rounded-xl bg-[#E4E9F2] px-16 py-12 text-[12px] font-bold text-[#1C2B4A] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
          تعداد دانشجوها: {students.length}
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
            placeholder="جستجو بر اساس نام، کد ملی یا ایمیل..."
            className="w-full rounded-xl border-none bg-[#E4E9F2] py-12 pr-40 pl-16 text-[12px] text-[#1C2B4A] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666] transition outline-none placeholder:text-[#8A96B0] focus:shadow-[inset_-1px_-1px_3px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]"
          />
        </div>

        <div className="space-y-12">
          {filteredStudents.map((student) => (
            <div
              key={student.id}
              className="flex flex-col gap-16 rounded-xl bg-[#EDF1F8] p-16 shadow-[-3px_-3px_8px_0px_#FFFFFFCC,_4px_4px_10px_0px_#A3B1C666] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <h3 className="text-[13px] font-black text-[#1C2B4A]">
                  {student.firstName} {student.lastName}
                </h3>

                <p className="mt-6 text-[11px] text-[#8A96B0]">
                  کد ملی: {student.nationalCode}
                </p>

                <p className="mt-4 text-[11px] text-[#8A96B0]">
                  {student.email}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-10">
                <div
                  className={`inline-flex items-center gap-6 rounded-xl px-14 py-10 text-[11px] font-bold shadow-[inset_-2px_-2px_3px_0px_#FFFFFFCC,_inset_2px_2px_4px_0px_#A3B1C666] ${
                    student.completed
                      ? 'bg-success-100 text-success-600'
                      : 'bg-[#E4E9F2] text-[#8A96B0]'
                  }`}
                >
                  <span
                    className={`h-6 w-6 rounded-full ${
                      student.completed ? 'bg-success-300' : 'bg-[#A3B1C6]'
                    }`}
                  />

                  {student.completed ? 'دوره تکمیل شده' : 'در حال آموزش'}
                </div>

                {!student.completed ? (
                  <button
                    type="button"
                    disabled
                    className="inline-flex w-fit cursor-not-allowed items-center gap-5 rounded-xl bg-[#E4E9F2] px-16 py-10 text-[11px] font-black whitespace-nowrap text-[#A3B1C6] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]"
                  >
                    صدور گواهی
                  </button>
                ) : student.certificateIssued ? (
                  <Link
                    to={`/panel-admin/courses/${courseId}/students/${student.id}/certificate`}
                    className="to-primary-600 inline-flex w-fit cursor-pointer items-center gap-5 rounded-xl bg-gradient-to-br from-[#1E4D9C] px-16 py-10 text-[11px] font-black whitespace-nowrap text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 hover:brightness-110"
                  >
                    مشاهده گواهی
                  </Link>
                ) : (
                  <Link
                    to={`/panel-admin/courses/${courseId}/students/${student.id}/certificate`}
                    className="to-primary-600 inline-flex w-fit cursor-pointer items-center gap-5 rounded-xl bg-gradient-to-br from-[#1E4D9C] px-16 py-10 text-[11px] font-black whitespace-nowrap text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 hover:brightness-110"
                  >
                    صدور گواهی
                  </Link>
                )}
              </div>
            </div>
          ))}

          {filteredStudents.length === 0 && (
            <div className="rounded-xl bg-[#E4E9F2] px-16 py-30 text-center text-[12px] text-[#8A96B0] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
              دانشجویی پیدا نشد.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
