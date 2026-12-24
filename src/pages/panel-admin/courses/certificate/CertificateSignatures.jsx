import { resolveMediaUrl } from '../../../../lib/utils';

export default function CertificateSignatures({
  signatures = [],
  signatureLabel = 'امضا',
}) {
  const validSignatures = (Array.isArray(signatures) ? signatures : [])
    .map((sig, index) => ({
      id: sig?.id || `sig-${index}`,
      name: String(sig?.name || '').trim(),
      resolvedSrc: resolveMediaUrl(sig?.src),
    }))
    .filter((sig) => Boolean(sig.resolvedSrc));

  if (!validSignatures.length) return null;

  return (
    <div className="mt-10 flex w-full flex-wrap items-end justify-center gap-x-32 gap-y-16">
      {validSignatures.map((signature) => (
        <div
          key={signature.id}
          className="flex max-w-[240px] min-w-[150px] flex-col items-center gap-6"
        >
          <img
            src={signature.resolvedSrc}
            alt={signature.name || signatureLabel}
            className="h-96 w-120 object-contain"
          />
          {signature.name && (
            <span className="text-[11px] font-bold text-[#344563]">
              {signature.name}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
