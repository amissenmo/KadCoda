export default function CollabFormFields({
  form,
  dropdownOpen,
  collabOptions,
  handleChange,
  handleSelectType,
  setDropdownOpen,
  handleFile,
  handleClearFile,
  fileInputRef,
  disabled = false,
}) {
  return (
    <div className="flex flex-col gap-12">
      <input
        type="text"
        placeholder="نام و نام‌خانوادگی"
        value={form.fullName}
        onChange={handleChange('fullName')}
        disabled={disabled}
        required
        className="bg-primary-50 text-primary-900 focus:ring-primary-300 w-full rounded-xl px-16 py-12 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
      />

      <div className="grid grid-cols-1 gap-12 md:grid-cols-2">
        <input
          type="text"
          placeholder="شماره تماس (مثال: 09123456789)"
          value={form.phone}
          onChange={handleChange('phone')}
          disabled={disabled}
          required
          className="bg-primary-50 text-primary-900 focus:ring-primary-300 w-full rounded-xl px-16 py-12 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
        />

        <input
          type="email"
          placeholder="ایمیل"
          value={form.email}
          onChange={handleChange('email')}
          disabled={disabled}
          required
          className="bg-primary-50 text-primary-900 focus:ring-primary-300 w-full rounded-xl px-16 py-12 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
        />
      </div>

      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setDropdownOpen((v) => !v)}
          className="bg-primary-50 flex w-full cursor-pointer flex-row-reverse items-center justify-between rounded-xl px-16 py-12 text-right text-xs placeholder:text-xs disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className={`text-primary-400 h-16 w-16 transition-transform ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m19.5 8.25-7.5 7.5-7.5-7.5"
            />
          </svg>

          <span
            className={
              form.collabType ? 'text-primary-800' : 'text-primary-400'
            }
          >
            {form.collabType || 'نوع همکاری: انتخاب کنید'}
          </span>
        </button>

        {dropdownOpen && (
          <div className="border-primary-200 absolute z-10 mt-4 w-full overflow-hidden rounded-xl border bg-gray-100 text-right text-xs shadow-lg sm:text-sm">
            {collabOptions.map((opt) => (
              <button
                type="button"
                key={opt}
                onClick={() => handleSelectType(opt)}
                className="text-primary-700 w-full cursor-pointer px-16 py-8 text-right text-sm hover:bg-blue-50"
              >
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-8">
        <label className="border-primary-600 bg-primary-50 flex w-full cursor-pointer flex-row-reverse items-center justify-between rounded-xl border px-16 py-12 text-xs placeholder:text-xs sm:text-sm placeholder:sm:text-sm">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="text-primary-400 h-16 w-16 shrink-0"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-.88-8.914 5.25 5.25 0 0 1 10.26-1.35 5.75 5.75 0 0 1 2.37 10.264"
            />
          </svg>

          <span
            className={`truncate ${
              form.fileName ? 'text-primary-800' : 'text-primary-400'
            }`}
          >
            {form.fileName || 'بارگذاری فایل رزومه (PDF / DOCX)'}
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={handleFile}
            disabled={disabled}
            className="hidden"
          />
        </label>

        {form.fileName && handleClearFile && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleClearFile}
            aria-label="حذف فایل انتخاب‌شده"
            className="border-error-300 text-error-600 hover:bg-error-50 shrink-0 cursor-pointer rounded-xl border px-12 py-12 text-xs font-semibold transition-colors disabled:opacity-60"
          >
            حذف
          </button>
        )}
      </div>

      <p className="text-primary-400 -mt-8 text-xs">
        فایل رزومه (اختیاری — فرمت PDF یا DOCX، حداکثر ۵ مگابایت)
      </p>

      <textarea
        placeholder="توضیحات همکاری و سوابق خود را بنویسید (حداقل ۱۰ کاراکتر)"
        value={form.notes}
        onChange={handleChange('notes')}
        disabled={disabled}
        required
        rows={3}
        className="bg-primary-50 focus:ring-primary-900 text-primary-900 border-primary-600 w-full resize-none rounded-xl border px-16 py-12 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
      />
    </div>
  );
}
