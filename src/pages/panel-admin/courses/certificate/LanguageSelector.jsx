export default function LanguageSelector({ language, setLanguage }) {
  return (
    <div className="rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] print:hidden">
      <div className="mb-16">
        <h2 className="text-sm font-black text-[#1C2B4A]">زبان گواهی‌نامه</h2>

        <p className="mt-8 text-xs text-[#8A96B0]">
          زبان موردنظر را انتخاب کنید تا پیش‌نمایش و خروجی همان نسخه نمایش داده
          شود.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-8 rounded-xl bg-[#E4E9F2] p-6">
        {[
          { value: 'fa', label: 'فارسی' },
          { value: 'en', label: 'English' },
        ].map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setLanguage(item.value)}
            className={`rounded-lg px-12 py-12 text-sm font-black transition ${
              language === item.value
                ? 'bg-gradient-to-br from-[#1E4D9C] to-[#163B78] text-white shadow-[3px_3px_8px_0px_#193B734D]'
                : 'text-[#1C2B4A] hover:bg-white/50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
