import { Link } from 'react-router';

export default function CertificateStatus({
  message,
  error = false,
  actionTo = '',
  actionLabel = '',
}) {
  return (
    <div
      dir="rtl"
      className="flex flex-col gap-12 rounded-2xl bg-[#EDF1F8] p-24 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
    >
      <p
        className={`text-sm font-bold ${
          error ? 'text-red-600' : 'text-[#1C2B4A]'
        }`}
      >
        {message}
      </p>

      {actionTo && actionLabel && (
        <Link
          to={actionTo}
          className="text-primary-600 w-fit text-xs font-bold transition hover:text-[#1C2B4A]"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
