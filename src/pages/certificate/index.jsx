import { useEffect, useRef, useState } from 'react';

import { useQuery } from '@tanstack/react-query';
import { Link, useParams, useSearchParams } from 'react-router';

import Spinner from '../../components/ui/Spinner';
import { formatCertificateDate } from '../../lib/utils';
import {
  extractCertificateApiError,
  getPublicCertificate,
} from '../../services/certificateApi';
import { enToFaDigits } from '../../services/courseApi';
import CertificatePreview from '../panel-admin/courses/certificate/CertificatePreview';
import { translations } from '../panel-admin/courses/certificate/data/translations';
import LanguageSelector from '../panel-admin/courses/certificate/LanguageSelector';

export default function PublicCertificate() {
  const { certificateId } = useParams();
  const [searchParams] = useSearchParams();
  const [language, setLanguage] = useState('fa');
  const hasAutoPrintedRef = useRef(false);

  const shouldAutoPrint = searchParams.get('print') === '1';

  const {
    data: certificate,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['public-certificate', certificateId],
    queryFn: () => getPublicCertificate(certificateId),
    enabled: Boolean(certificateId),
    retry: (failureCount, err) => {
      const status = err?.response?.status;
      if (status === 404 || status === 429) return false;
      return failureCount < 1;
    },
  });

  useEffect(() => {
    if (!shouldAutoPrint || !certificate || hasAutoPrintedRef.current) {
      return undefined;
    }
    hasAutoPrintedRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [shouldAutoPrint, certificate]);

  if (isLoading) {
    return (
      <section
        dir="rtl"
        className="container flex min-h-[60vh] items-center justify-center bg-[#E8EDF5] py-40"
      >
        <div className="flex flex-col items-center gap-12 rounded-2xl bg-[#EDF1F8] p-32 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
          <Spinner className="text-primary-600 h-32 w-32" />
          <p className="text-xs font-bold text-[#8A96B0]">
            در حال استعلام اصالت گواهی‌نامه...
          </p>
        </div>
      </section>
    );
  }

  if (isError || !certificate) {
    const status = error?.response?.status;
    let title = 'خطا در استعلام گواهی‌نامه';
    let detail = extractCertificateApiError(
      error,
      'در ارتباط با سرور خطایی رخ داد. لطفاً مجدداً تلاش کنید.',
    );

    if (!certificateId || status === 404) {
      title = 'گواهینامه‌ای با این شناسه یافت نشد';
      detail =
        'لطفاً شناسه گواهی‌نامه را بررسی کنید یا از لینک رسمی صادرشده توسط آکادمی کدکدا وارد شوید.';
    } else if (status === 429) {
      title = 'محدودیت تعداد استعلام';
      detail =
        'تعداد درخواست‌های استعلام شما در دقیقه اخیر بیش از حد مجاز بوده است. لطفاً کمی بعد دوباره تلاش کنید.';
    }

    return (
      <section dir="rtl" className="container bg-[#E8EDF5] py-60">
        <div className="mx-auto max-w-[520px] space-y-16 rounded-2xl bg-[#EDF1F8] p-28 text-center shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
          <h1 className="text-lg font-black text-[#1C2B4A]">{title}</h1>
          <p className="text-xs leading-24 text-[#8A96B0]">{detail}</p>

          <div className="flex flex-wrap items-center justify-center gap-12 pt-8">
            <Link
              to="/"
              className="rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#163B78] px-20 py-10 text-xs font-bold text-white"
            >
              بازگشت به صفحه اصلی
            </Link>
            {status !== 404 && (
              <button
                type="button"
                onClick={() => refetch()}
                className="cursor-pointer rounded-xl bg-[#E4E9F2] px-20 py-10 text-xs font-bold text-[#1C2B4A]"
              >
                تلاش مجدد
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const student = certificate.student || {};
  const course = certificate.course || {};
  const signatures = certificate.signatures || [];
  const t = translations[language];
  const fullName = student.full_name || '—';
  const credentialId = certificate.credential_id || certificateId || '';
  const formattedDate = formatCertificateDate(certificate.issue_date, language);

  const handlePrint = () => {
    window.print();
  };

  return (
    <section dir="rtl" className="container space-y-12 bg-[#E8EDF5] py-40">
      {/* Header */}
      <header className="space-y-8 text-center print:hidden">
        <h1 className="text-primary-800 text-2xl font-bold">
          استعلام و مشاهده گواهی‌نامه معتبر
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
              اصالت این گواهی‌نامه توسط سامانه رسمی کدکدا تایید شده است.
            </p>
          </div>

          <div className="space-y-16">
            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">نام دانشجو</p>
              <p className="text-primary-800 mt-6 text-xs font-semibold">
                {fullName}
              </p>
            </div>

            {student.national_code && (
              <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
                <p className="text-xs text-gray-500">کد ملی (محافظت‌شده)</p>
                <p
                  dir="ltr"
                  className="text-primary-800 mt-6 text-right text-xs font-semibold tracking-wider"
                >
                  {student.national_code}
                </p>
              </div>
            )}

            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">شماره گواهی‌نامه</p>
              <p
                dir="ltr"
                className="text-primary-800 mt-6 text-right text-xs font-semibold tracking-wider"
              >
                {credentialId}
              </p>
            </div>

            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">مدت دوره</p>
              <p className="text-primary-800 mt-6 text-xs font-semibold">
                {enToFaDigits(course.total_hours || 0)} ساعت
              </p>
            </div>

            {certificate.grade && (
              <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
                <p className="text-xs text-gray-500">رتبه / نمره</p>
                <p className="text-primary-800 mt-6 text-xs font-semibold">
                  {certificate.grade}
                </p>
              </div>
            )}

            <div className="rounded-xl bg-[#EDF1F8] p-12 shadow-[inset_-3px_-3px_7px_#FFFFFFB3,inset_3px_3px_7px_#A3B1C64D]">
              <p className="text-xs text-gray-500">وضعیت اصالت</p>
              <p className="mt-6 text-xs font-semibold text-[#15803D]">
                معتبر و تایید شده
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
            چاپ و ذخیره PDF گواهی‌نامه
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
            certificateNumber={credentialId}
            formattedDate={formattedDate}
            grade={certificate.grade}
            isIssued
          />
        </div>
      </div>

      <div className="pt-40 text-center print:hidden">
        <p className="text-xs text-gray-500">ساخته شده با ❤️ در کدکدا</p>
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
