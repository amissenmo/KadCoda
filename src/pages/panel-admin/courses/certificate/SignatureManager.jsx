import { useRef, useState } from 'react';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import Spinner from '../../../../components/ui/Spinner';
import { resolveMediaUrl } from '../../../../lib/utils';
import {
  extractCertificateApiError,
  uploadSignature,
} from '../../../../services/certificateApi';

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024;
const MAX_SIGNATURES_COUNT = 6;

const createSignatureId = () => {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `sig-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
};

const defaultSignerNameFromFile = (filename) => {
  const base = String(filename || '')
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return (base || 'امضاکننده گواهی').slice(0, 100);
};

export default function SignatureManager({
  signatures,
  setSignatures,
  disabled = false,
  onUploadingChange,
}) {
  const inputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);

  const uploadMutation = useMutation({
    mutationFn: (file) => uploadSignature(file),
  });

  const handleUpload = async (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selectedFiles.length) return;

    let remainingSlots = MAX_SIGNATURES_COUNT - signatures.length;
    if (remainingSlots <= 0) {
      toast.error(
        `حداکثر ${MAX_SIGNATURES_COUNT} امضا برای هر گواهی مجاز است.`,
      );
      return;
    }

    const validFiles = [];
    for (const file of selectedFiles) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        toast.error(
          `فرمت فایل «${file.name}» مجاز نیست. فقط PNG، JPEG و WebP پذیرفته می‌شود.`,
        );
        continue;
      }
      if (file.size > MAX_SIGNATURE_BYTES) {
        toast.error(`حجم فایل «${file.name}» بیش از ۲ مگابایت است.`);
        continue;
      }
      if (remainingSlots <= 0) {
        toast.error(
          `حداکثر ${MAX_SIGNATURES_COUNT} امضا قابل ثبت است؛ سایر فایل‌ها نادیده گرفته شدند.`,
        );
        break;
      }
      validFiles.push(file);
      remainingSlots -= 1;
    }

    if (!validFiles.length) return;

    setIsUploading(true);
    onUploadingChange?.(true);

    try {
      for (const file of validFiles) {
        try {
          const uploaded = await uploadMutation.mutateAsync(file);
          if (!uploaded?.url) {
            toast.error(`پاسخ نامعتبر از سرور هنگام آپلود «${file.name}».`);
            continue;
          }

          setSignatures((previous) => {
            if (previous.length >= MAX_SIGNATURES_COUNT) return previous;
            return [
              ...previous,
              {
                id: createSignatureId(),
                name: defaultSignerNameFromFile(file.name),
                src: uploaded.url,
              },
            ];
          });
          toast.success(`تصویر امضای «${file.name}» با موفقیت آپلود شد.`);
        } catch (err) {
          const status = err?.response?.status;
          const fallback =
            status === 413
              ? 'حجم فایل امضا نباید بیشتر از ۲ مگابایت باشد.'
              : status === 400
                ? 'تنها فایل‌های تصویری PNG، JPEG و WebP مجاز هستند.'
                : `خطا در آپلود تصویر «${file.name}».`;
          toast.error(extractCertificateApiError(err, fallback));
        }
      }
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
    }
  };

  const updateSignatureName = (id, nextName) => {
    setSignatures((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, name: nextName } : item,
      ),
    );
  };

  const removeSignature = (id) => {
    setSignatures((previous) => previous.filter((item) => item.id !== id));
  };

  const isAtLimit = signatures.length >= MAX_SIGNATURES_COUNT;

  return (
    <div className="rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] print:hidden">
      <div className="mb-16 flex flex-wrap items-start justify-between gap-12">
        <div>
          <h2 className="text-sm font-black text-[#1C2B4A]">
            مدیریت امضاهای گواهی
          </h2>

          <p className="mt-8 text-xs text-[#8A96B0]">
            تصاویر امضا (PNG، JPEG یا WebP، حداکثر ۲ مگابایت، تا ۶ امضا) را
            آپلود کنید و نام امضاکننده را تنظیم نمایید.
          </p>
        </div>

        <span className="rounded-xl bg-[#E4E9F2] px-12 py-6 text-[11px] font-bold text-[#1C2B4A]">
          {signatures.length} / {MAX_SIGNATURES_COUNT} امضا
        </span>
      </div>

      <button
        type="button"
        disabled={disabled || isUploading || isAtLimit}
        onClick={() => inputRef.current?.click()}
        className="inline-flex cursor-pointer items-center gap-8 rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#163B78] px-20 py-12 text-xs font-black text-white shadow-[3px_3px_8px_0px_#193B734D] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isUploading ? (
          <>
            <Spinner className="h-14 w-14" />
            <span>در حال آپلود امضا...</span>
          </>
        ) : (
          <span>افزودن امضا</span>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={handleUpload}
        className="hidden"
      />

      <p className="mt-8 text-[10px] text-[#8A96B0]">
        تصاویر بلافاصله روی سرور ذخیره می‌شوند و تنها پس از ثبت گواهی‌نامه به آن
        متصل خواهند شد.
      </p>

      {signatures.length > 0 && (
        <div className="mt-20 grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-3">
          {signatures.map((signature, index) => {
            const previewUrl = resolveMediaUrl(signature.src);
            const isNameEmpty = !String(signature.name || '').trim();

            return (
              <div
                key={signature.id}
                className="flex flex-col gap-10 rounded-xl bg-[#E4E9F2] p-12 shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]"
              >
                <div className="flex items-center gap-12">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={signature.name || `امضای ${index + 1}`}
                      className="h-56 w-72 shrink-0 rounded-lg bg-white object-contain p-4"
                    />
                  ) : (
                    <div className="flex h-56 w-72 shrink-0 items-center justify-center rounded-lg bg-white text-[10px] text-[#8A96B0]">
                      بدون تصویر
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#1C2B4A]">
                      امضای {index + 1}
                    </p>
                    <p
                      className="mt-4 truncate text-[10px] text-[#8A96B0]"
                      dir="ltr"
                    >
                      {signature.src}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={disabled || isUploading}
                    onClick={() => removeSignature(signature.id)}
                    className="cursor-pointer rounded-lg bg-[#FEE2E2] px-10 py-6 text-[11px] font-bold text-[#B91C1C] transition hover:brightness-95 disabled:opacity-50"
                  >
                    حذف
                  </button>
                </div>

                <div>
                  <label className="mb-4 block text-[10px] font-bold text-[#8A96B0]">
                    نام یا سمت امضاکننده
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={signature.name}
                    onChange={(e) =>
                      updateSignatureName(signature.id, e.target.value)
                    }
                    placeholder="مثلاً مدرس دوره / مدیر آموزش"
                    className={`w-full rounded-lg bg-[#EDF1F8] px-10 py-8 text-xs text-[#1C2B4A] outline-none ${
                      isNameEmpty ? 'ring-1 ring-red-400' : ''
                    }`}
                  />
                  {isNameEmpty && (
                    <p className="mt-4 text-[10px] font-medium text-red-500">
                      وارد کردن نام امضاکننده الزامی است.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
