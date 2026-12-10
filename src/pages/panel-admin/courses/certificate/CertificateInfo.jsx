export default function CertificateInfo({
  t,
  certificateNumber,
  formattedDate,
}) {
  return (
    <div className="mt-16 grid w-full max-w-[720px] grid-cols-2 gap-16">
      <div className="rounded-xl border border-[#E8DFC9] bg-white/70 p-16">
        <p className="text-xs font-bold text-[#8992A2]">
          {t.certificateNumber}
        </p>

        <p
          className="mt-10 text-sm font-black tracking-wider text-[#1E4D9C]"
          dir="ltr"
        >
          {certificateNumber}
        </p>
      </div>

      <div className="rounded-xl border border-[#E8DFC9] bg-white/70 p-16">
        <p className="text-xs font-bold text-[#8992A2]">{t.issueDate}</p>

        <p className="mt-10 text-sm font-black text-[#1E4D9C]">
          {formattedDate}
        </p>
      </div>
    </div>
  );
}
