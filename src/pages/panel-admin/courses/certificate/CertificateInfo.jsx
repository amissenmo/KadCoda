export default function CertificateInfo({
  t,
  certificateNumber,
  formattedDate,
  grade = '',
  isEnglish = false,
}) {
  const trimmedGrade = String(grade || '').trim();

  return (
    <div
      className={`mt-16 grid w-full max-w-[760px] gap-16 ${
        trimmedGrade ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
      }`}
    >
      <div className="rounded-xl border border-[#E8DFC9] bg-white/70 p-16">
        <p className="text-xs font-bold text-[#8992A2]">
          {t.certificateNumber}
        </p>

        <p
          className="mt-10 text-sm font-black tracking-wider text-[#1E4D9C]"
          dir="ltr"
        >
          {certificateNumber ||
            (isEnglish ? 'Pending Issuance' : 'در انتظار صدور')}
        </p>
      </div>

      <div className="rounded-xl border border-[#E8DFC9] bg-white/70 p-16">
        <p className="text-xs font-bold text-[#8992A2]">{t.issueDate}</p>

        <p className="mt-10 text-sm font-black text-[#1E4D9C]">
          {formattedDate || '—'}
        </p>
      </div>

      {trimmedGrade && (
        <div className="rounded-xl border border-[#E8DFC9] bg-white/70 p-16">
          <p className="text-xs font-bold text-[#8992A2]">
            {isEnglish ? 'Grade / Distinction' : 'رتبه / نمره'}
          </p>

          <p className="mt-10 text-sm font-black text-[#1E4D9C]">
            {trimmedGrade}
          </p>
        </div>
      )}
    </div>
  );
}
