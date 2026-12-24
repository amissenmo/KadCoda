import { Link } from 'react-router';

import CertificateInfo from './CertificateInfo';
import CertificateSignatures from './CertificateSignatures';

export default function CertificatePreview({
  student = {},
  course = {},
  language = 'fa',
  signatures = [],
  t,
  fullName,
  certificateNumber = '',
  formattedDate = '',
  grade = '',
  isIssued = true,
}) {
  const isEnglish = language === 'en';

  const resolvedFullName =
    String(fullName || student?.full_name || '').trim() || '—';
  const resolvedEnglishName =
    String(student?.english_name || '').trim() || resolvedFullName;

  const studentGender = String(student?.gender || '').toLowerCase();
  const studentTitle =
    studentGender === 'female' ? t.ms : studentGender === 'male' ? t.mr : '';

  const displayName = isEnglish
    ? studentTitle
      ? `${studentTitle} ${resolvedEnglishName}`
      : resolvedEnglishName
    : studentTitle
      ? `${studentTitle} ${resolvedFullName}`
      : resolvedFullName;

  const nationalCode = String(student?.national_code || '').trim();

  const courseFaTitle = String(course?.title || '').trim() || '—';
  const courseEnTitle =
    String(course?.english_title || '').trim() || courseFaTitle;
  const courseHours = Number(course?.total_hours ?? 0) || 0;
  const instructorFa = String(course?.instructor_name || '').trim();
  const instructorEn =
    String(course?.instructor_english_name || '').trim() || instructorFa;

  const trimmedCredentialId = String(certificateNumber || '').trim();
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://kadcoda.ir';
  const verificationUrl =
    isIssued && trimmedCredentialId
      ? `${origin}/certificate/${trimmedCredentialId}`
      : '';

  return (
    <div className="rounded-2xl bg-[#EDF1F8] p-12 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:p-20 print:bg-white print:p-0 print:shadow-none">
      <div
        dir={isEnglish ? 'ltr' : 'rtl'}
        lang={isEnglish ? 'en' : 'fa'}
        className={`certificate relative mx-auto flex min-h-[760px] max-w-[1100px] items-center justify-center overflow-hidden bg-[#FCFBF7] px-16 text-center shadow-[0_12px_45px_#192C4D12] sm:px-24 ${
          isEnglish ? 'font-sans' : ''
        }`}
      >
        {/* Frames */}
        <div className="absolute inset-8 border border-[#C5A45D]" />
        <div className="absolute inset-12 border border-[#E6D8B5]" />

        {/* Corners */}
        <div className="absolute top-16 left-16 h-32 w-32 border-t-[3px] border-l-[3px] border-[#B18D49]" />
        <div className="absolute top-16 right-16 h-32 w-32 border-t-[3px] border-r-[3px] border-[#B18D49]" />
        <div className="absolute bottom-16 left-16 h-32 w-32 border-b-[3px] border-l-[3px] border-[#B18D49]" />
        <div className="absolute right-16 bottom-16 h-32 w-32 border-r-[3px] border-b-[3px] border-[#B18D49]" />

        {/* Ornaments */}
        <div className="pointer-events-none absolute -top-40 -right-40 h-[340px] w-[340px] rounded-full border border-[#E8DDBF]/60" />
        <div className="pointer-events-none absolute -top-32 -right-32 h-[280px] w-[280px] rounded-full border border-[#E8DDBF]/60" />

        <div className="pointer-events-none absolute -bottom-40 -left-40 h-[340px] w-[340px] rounded-full border border-[#E8DDBF]/60" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-[280px] w-[280px] rounded-full border border-[#E8DDBF]/60" />

        {/* Content */}
        <div className="relative z-10 flex w-full flex-col items-center px-16 py-32">
          {/* Logo */}
          <img src="/logo.png" alt="KadCoda" className="max-w-200" />

          {/* Divider */}
          <div className="my-20 flex w-full max-w-[420px] items-center gap-12">
            <div className="h-px flex-1 bg-[#C5A45D]" />
            <div className="h-10 w-10 rotate-45 border border-[#C5A45D]" />
            <div className="h-px flex-1 bg-[#C5A45D]" />
          </div>

          {/* Title */}
          <p className="text-sm font-medium text-[#8992A2]">{t.hereby}</p>

          {/* Student */}
          <div className="mt-24 w-full">
            <h3 className="text-2xl font-black text-[#1C2B4A] sm:text-3xl">
              {displayName}
            </h3>

            <div className="mx-auto mt-10 h-[3px] w-96 max-w-full bg-gradient-to-r from-transparent via-[#C5A45D] to-transparent" />
          </div>

          {/* National ID */}
          {nationalCode && (
            <p className="mt-16 text-sm font-bold text-[#8992A2]">
              {t.nationalCode}:
              <span
                className="mx-6 inline-block font-black tracking-wider text-[#344563]"
                dir="ltr"
              >
                {nationalCode}
              </span>
            </p>
          )}

          {/* Course Description */}
          <div className="mt-24 max-w-[800px] text-base leading-32 font-medium">
            {isEnglish ? (
              <>
                {t.successfully}{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {courseEnTitle}
                </strong>
                {courseHours > 0 && (
                  <>
                    , consisting of{' '}
                    <strong className="font-black text-[#1C2B4A]">
                      {courseHours} hours
                    </strong>
                  </>
                )}
                {instructorEn && (
                  <>
                    , under the instruction and guidance of{' '}
                    <strong className="font-black text-[#1C2B4A]">
                      {instructorEn}
                    </strong>
                  </>
                )}
                , {t.completed}
              </>
            ) : (
              <>
                {t.successfully}{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {courseFaTitle}
                </strong>{' '}
                {courseHours > 0 && (
                  <>
                    را به مدت{' '}
                    <strong className="font-black text-[#1C2B4A]">
                      {courseHours} ساعت
                    </strong>
                  </>
                )}
                {instructorFa && (
                  <>
                    ، تحت آموزش و راهنمایی استاد{' '}
                    <strong className="font-black text-[#1C2B4A]">
                      {instructorFa}
                    </strong>
                  </>
                )}{' '}
                {t.completed}
              </>
            )}
          </div>

          {/* Certificate Info */}
          <CertificateInfo
            t={t}
            certificateNumber={trimmedCredentialId}
            formattedDate={formattedDate}
            grade={grade}
            isEnglish={isEnglish}
          />

          {/* Signatures */}
          <CertificateSignatures
            signatures={signatures}
            signatureLabel={t.signature}
          />

          {/* Management */}
          <div className="mt-12 flex flex-col items-center gap-10">
            <div className="h-px w-48 bg-[#C5A45D]" />

            <p className="text-sm font-black tracking-wide text-[#1C2B4A]">
              {t.manager}
            </p>

            {verificationUrl ? (
              <Link
                to={`/certificate/${trimmedCredentialId}`}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="mt-4 text-[10px] font-medium tracking-wide text-[#8992A2] transition-colors hover:text-[#1C2B4A]"
              >
                {verificationUrl}
              </Link>
            ) : (
              <p className="mt-4 text-[10px] font-medium text-[#8992A2]">
                {isEnglish
                  ? 'Verification URL will be generated once issued'
                  : 'لینک استعلام پس از صدور گواهی فعال می‌شود'}
              </p>
            )}
          </div>

          {/* Footer */}
          <div className="mt-8 flex items-center gap-8 text-[#C5A45D]">
            <div className="h-px w-32 bg-[#C5A45D]" />
            <span className="text-lg">✦</span>
            <div className="h-px w-32 bg-[#C5A45D]" />
          </div>
        </div>
      </div>
    </div>
  );
}
