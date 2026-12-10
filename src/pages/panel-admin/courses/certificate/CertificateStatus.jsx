export default function CertificateStatus({ message, error = false }) {
  return (
    <div
      className={`rounded-2xl bg-[#EDF1F8] p-24 text-sm font-bold shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] ${
        error ? 'text-red-600' : 'text-[#1C2B4A]'
      }`}
    >
      {message}
    </div>
  );
}
