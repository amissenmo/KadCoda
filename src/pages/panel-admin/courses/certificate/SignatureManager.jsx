import { useRef } from 'react';

export default function SignatureManager({ signatures, setSignatures }) {
  const inputRef = useRef(null);

  const handleUpload = (event) => {
    const files = Array.from(event.target.files || []);

    const imageFiles = files.filter((file) => file.type.startsWith('image/'));

    const readers = imageFiles.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();

          reader.onload = () => {
            resolve({
              id: `${Date.now()}-${Math.random()}`,
              name: file.name,
              src: reader.result,
            });
          };

          reader.onerror = () => resolve(null);

          reader.readAsDataURL(file);
        }),
    );

    Promise.all(readers).then((results) => {
      setSignatures((previous) => [...previous, ...results.filter(Boolean)]);
    });

    event.target.value = '';
  };

  const removeSignature = (id) => {
    setSignatures((previous) => previous.filter((item) => item.id !== id));
  };

  return (
    <div className="rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] print:hidden">
      <div className="mb-16">
        <h2 className="text-sm font-black text-[#1C2B4A]">
          مدیریت امضاهای گواهی
        </h2>

        <p className="mt-8 text-xs text-[#8A96B0]">
          تصاویر امضا را اضافه کنید تا در قسمت پایین گواهی نمایش داده شوند.
        </p>
      </div>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#163B78] px-20 py-12 text-xs font-black text-white"
      >
        افزودن امضا
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleUpload}
        className="hidden"
      />

      <p className="mt-8 text-[10px] text-[#8A96B0]">
        امکان انتخاب چند تصویر به‌صورت هم‌زمان وجود دارد.
      </p>

      {signatures.length > 0 && (
        <div className="mt-20 grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-3">
          {signatures.map((signature, index) => (
            <div
              key={signature.id}
              className="flex items-center gap-12 rounded-xl bg-[#E4E9F2] p-12"
            >
              <img
                src={signature.src}
                alt={`امضای ${index + 1}`}
                className="h-56 w-72 rounded-lg bg-white object-contain p-4"
              />

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#1C2B4A]">
                  امضای {index + 1}
                </p>

                <p className="mt-4 truncate text-[10px] text-[#8A96B0]">
                  {signature.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => removeSignature(signature.id)}
                className="text-red-500"
              >
                حذف
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
