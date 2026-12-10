import { Link } from 'react-router';

import CertificateInfo from './CertificateInfo';
import CertificateSignatures from './CertificateSignatures';

export default function CertificatePreview({
  student,
  course,
  language,
  signatures,
  t,
  fullName,
  certificateNumber,
  formattedDate,
}) {
  const isEnglish = language === 'en';

  const studentTitle = student.gender === 'female' ? t.ms : t.mr;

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
          <img src="/logo.png" alt="logo" className="max-w-200" />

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
              {isEnglish ? student.englishName : `${studentTitle} ${fullName}`}
            </h3>

            <div className="mx-auto mt-10 h-[3px] w-96 max-w-full bg-gradient-to-r from-transparent via-[#C5A45D] to-transparent" />
          </div>

          {/* National ID */}
          <p className="mt-16 text-sm font-bold text-[#8992A2]">
            {t.nationalCode}:
            <span
              className="mx-6 font-black tracking-wider text-[#344563]"
              dir="ltr"
            >
              {student.nationalCode}
            </span>
          </p>

          {/* Course Description */}
          <div className="mt-24 max-w-[800px] text-base leading-32 font-medium">
            {isEnglish ? (
              <>
                {t.successfully}{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {course.en}
                </strong>
                , consisting of{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {course.hours} hours
                </strong>
                , under the instruction and guidance of{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {course.instructorEn}
                </strong>
                , {t.completed}
              </>
            ) : (
              <>
                {t.successfully}{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {course.fa}
                </strong>{' '}
                را به مدت{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {course.hours} ساعت
                </strong>
                ، تحت آموزش و راهنمایی استاد{' '}
                <strong className="font-black text-[#1C2B4A]">
                  {course.instructor}
                </strong>{' '}
                {t.completed}
              </>
            )}
          </div>

          {/* Certificate Info */}
          <CertificateInfo
            t={t}
            certificateNumber={certificateNumber}
            formattedDate={formattedDate}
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

            <Link
              to={`/certificate/${certificateNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="mt-4 text-[10px] font-medium tracking-wide text-[#8992A2] transition-colors hover:text-[#1C2B4A]"
            >
              www.kadcoda.com/certificate/{certificateNumber}
            </Link>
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
