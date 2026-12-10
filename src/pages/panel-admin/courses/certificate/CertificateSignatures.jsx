export default function CertificateSignatures({ signatures, signatureLabel }) {
  if (!signatures.length) return null;

  return (
    <div className="mt-2 flex w-full flex-wrap items-end justify-center gap-x-32 gap-y-20">
      {signatures.map((signature) => (
        <div
          key={signature.id}
          className="flex max-w-[280px] min-w-[180px] flex-col items-center"
        >
          <img
            src={signature.src}
            alt={signatureLabel}
            className="h-120 w-88 object-contain"
          />
        </div>
      ))}
    </div>
  );
}
