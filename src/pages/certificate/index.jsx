import { useState } from 'react';

import CertificatePreview from '../panel-admin/courses/certificate/CertificatePreview';
import { translations } from '../panel-admin/courses/certificate/data/translations';
import LanguageSelector from '../panel-admin/courses/certificate/LanguageSelector';

export default function PublicCertificate() {
  const signatures = [];
  const [language, setLanguage] = useState('fa');

  const student = {
    id: 101,
    firstName: 'علی',
    lastName: 'محمدی',
    englishName: 'Ali Mohammadi',
    gender: 'male',
    nationalCode: '4377030556',
    email: 'ali@example.com',
    completed: true,
    certificateIssued: false,
  };

  const course = {
    fa: 'جامع پایتون از صفر تا پیشرفته',
    en: 'Complete Python Course: From Beginner to Advanced',
    hours: 60,
    instructor: 'علی رضایی',
    instructorEn: 'Ali Rezaei',
  };

  const isEnglish = language === 'en';
  const t = translations[language];

  const fullName = `${student.firstName} ${student.lastName}`;
  const certificateNumber = 'CERT-1-103';

  const formattedDate = isEnglish
    ? new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date())
    : new Intl.DateTimeFormat('fa-IR').format(new Date());

  const handlePrint = () => {
    window.print();
  };

  return (
    <section dir="rtl" className="container space-y-12 bg-[#E8EDF5] py-40">
      {/* Header */}
      <header className="space-y-8 text-center">
        <h1 className="text-primary-800 text-2xl font-bold">
          پیش‌نمایش گواهی‌نامه
        </h1>
      </header>

      <div className="mt-40 grid grid-cols-1 items-start gap-20 lg:grid-cols-4">
        {/* Sidebar */}
        <aside className="col-span-1 space-y-8 rounded-2xl bg-[#EDF1F8] p-12 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:p-16 print:hidden">
          <div className="space-y-4">
            <h2 className="text-primary-800 text-base font-bold">
              اطلاعات گواهی‌نامه
            </h2>
            <p className="text-xs leading-24 text-gray-500">
              مشخصات ثبت‌شده روی گواهی‌نامه را بررسی کنید.
            </p>
          </div>

          <div className="space-y-16">
            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">نام دانشجو</p>
              <p className="text-primary-800 mt-6 text-xs font-semibold">
                {fullName}
              </p>
            </div>

            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">شماره گواهی‌نامه</p>
              <p className="text-primary-800 mt-6 text-xs font-semibold">
                {certificateNumber}
              </p>
            </div>

            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">مدت دوره</p>
              <p className="text-primary-800 mt-6 text-xs font-semibold">
                {course.hours} ساعت
              </p>
            </div>

            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">وضعیت دوره</p>
              <p className="text-primary-800 mt-6 text-xs font-semibold">
                تکمیل شده
              </p>
            </div>
          </div>

          {/* Print Guide */}
          <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
            <p className="text-primary-800 text-sm font-semibold">
              راهنمای چاپ
            </p>
            <p className="mt-4 text-xs leading-24 text-gray-500">
              گواهی‌نامه در ابعاد A4 و به‌صورت افقی آماده چاپ است.
            </p>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="w-full cursor-pointer rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#163B78] p-16 text-sm font-semibold text-white shadow-[-3px_-3px_8px_#FFFFFF40,4px_4px_10px_#A3B1C680] transition hover:brightness-110 active:scale-[0.98]"
          >
            چاپ و مشاهده گواهی‌نامه
          </button>
        </aside>

        {/* Certificate Preview */}
        <div className="col-span-1 space-y-20 lg:col-span-3">
          <div className="print:hidden">
            <LanguageSelector language={language} setLanguage={setLanguage} />
          </div>

          <CertificatePreview
            student={student}
            course={course}
            language={language}
            signatures={signatures}
            t={t}
            fullName={fullName}
            certificateNumber={certificateNumber}
            formattedDate={formattedDate}
          />
        </div>
      </div>

      <div className="pt-40 text-center print:hidden">
        <p className="text-xs text-gray-500">ساخته شده با ❤️ در کدکدا </p>
      </div>

      {/* Print CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 5mm;
          }

          html,
          body {
            background: white !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }

          body * {
            visibility: hidden !important;
          }

          .certificate,
          .certificate * {
            visibility: visible !important;
          }

          .certificate {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: none !important;
            height: 190mm !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 5mm !important;
            box-shadow: none !important;
            break-inside: avoid !important;
            overflow: hidden !important;
          }

          .certificate > div {
            min-height: 180mm !important;
            padding-top: 4mm !important;
            padding-bottom: 4mm !important;
          }

          .certificate img {
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }
        }
      `}</style>
    </section>
  );
}
