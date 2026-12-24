import { useState } from 'react';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { extractPublicApiError, submitContact } from '../../services/publicApi';

const INITIAL_FORM = {
  name: '',
  email: '',
  contact_info: '',
  message: '',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ContactForm() {
  const [formState, setFormState] = useState(INITIAL_FORM);
  const [fieldError, setFieldError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const contactMutation = useMutation({
    mutationFn: submitContact,
    onSuccess: (data) => {
      setSubmitted(true);
      setFieldError('');
      setFormState(INITIAL_FORM);
      toast.success(
        data?.message ||
          'پیام شما با موفقیت ثبت شد. به زودی با شما تماس خواهیم گرفت.',
      );
    },
    onError: (error) => {
      const msg = extractPublicApiError(
        error,
        'خطا در ارسال پیام. لطفاً دقایقی دیگر مجدداً تلاش کنید.',
      );
      setFieldError(msg);
      toast.error(msg);
    },
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFieldError('');
    setFormState((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const name = formState.name.trim();
    const email = formState.email.trim();
    const contactInfo = formState.contact_info.trim();
    const message = formState.message.trim();

    if (name.length < 2 || name.length > 150) {
      const msg = 'نام و نام خانوادگی باید بین ۲ تا ۱۵۰ کاراکتر باشد.';
      setFieldError(msg);
      toast.error(msg);
      return;
    }

    if (!EMAIL_PATTERN.test(email)) {
      const msg = 'لطفاً یک آدرس ایمیل معتبر وارد کنید.';
      setFieldError(msg);
      toast.error(msg);
      return;
    }

    if (contactInfo.length > 150) {
      const msg = 'شماره تماس یا راه ارتباطی نباید بیشتر از ۱۵۰ کاراکتر باشد.';
      setFieldError(msg);
      toast.error(msg);
      return;
    }

    if (message.length < 10 || message.length > 3000) {
      const msg = 'متن پیام باید حداقل ۱۰ و حداکثر ۳۰۰۰ کاراکتر باشد.';
      setFieldError(msg);
      toast.error(msg);
      return;
    }

    contactMutation.mutate({
      name,
      email,
      contact_info: contactInfo,
      message,
    });
  };

  return (
    <div className="z-10 flex w-full flex-col justify-center rounded-t-3xl bg-white p-16 text-right sm:p-28 md:w-1/2 md:rounded-t-none md:rounded-r-3xl lg:p-32">
      <h2 className="text-primary-800 mb-8 text-xl font-bold tracking-tight sm:text-2xl md:text-[26px]">
        در تماس باشیم!
      </h2>

      <p className="mb-28 text-xs leading-relaxed text-gray-600 sm:text-sm lg:text-base">
        ما اینجا هستیم تا به شما کمک کنیم. چگونه می‌توانیم راهنماییتان کنیم؟
      </p>

      {submitted ? (
        <div className="flex flex-col items-center justify-center space-y-16 py-32 sm:py-40">
          <div className="bg-success-100 text-success-600 flex h-64 w-64 items-center justify-center rounded-full shadow-inner">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-36 w-36"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>

          <p className="text-center text-sm font-semibold text-gray-800 md:text-base">
            پیام شما با موفقیت دریافت شد!
          </p>

          <p className="text-center text-xs text-gray-500 md:text-sm">
            همکاران ما در کدکدا به‌زودی با شما تماس خواهند گرفت.
          </p>

          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="text-primary-600 hover:text-primary-800 mt-8 cursor-pointer text-xs font-semibold underline sm:text-sm"
          >
            ارسال پیام جدید
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-18">
          <div>
            <label className="mb-8 block text-xs font-bold text-gray-700 sm:text-sm">
              نام و نام خانوادگی
            </label>
            <input
              type="text"
              name="name"
              placeholder="مثال: علی محمدی"
              value={formState.name}
              onChange={handleChange}
              disabled={contactMutation.isPending}
              className="bg-primary-50 text-primary-900 focus:ring-primary-300 w-full rounded-xl px-16 py-12 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-8 block text-xs font-bold text-gray-700 sm:text-sm">
              ایمیل
            </label>
            <input
              type="email"
              name="email"
              placeholder="مثال: email@example.com"
              value={formState.email}
              onChange={handleChange}
              disabled={contactMutation.isPending}
              className="bg-primary-50 text-primary-900 focus:ring-primary-300 w-full rounded-xl px-16 py-12 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-8 block text-xs font-bold text-gray-700 sm:text-sm">
              شماره تماس یا راه ارتباطی (اختیاری)
            </label>
            <input
              type="text"
              name="contact_info"
              placeholder="مثال: 09123456789"
              value={formState.contact_info}
              onChange={handleChange}
              disabled={contactMutation.isPending}
              className="bg-primary-50 text-primary-900 focus:ring-primary-300 w-full rounded-xl px-16 py-12 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
            />
          </div>

          <div>
            <label className="mb-8 block text-xs font-bold text-gray-700 sm:text-sm">
              متن پیام
            </label>
            <textarea
              name="message"
              placeholder="پیام یا سوال خود را اینجا بنویسید (حداقل ۱۰ کاراکتر)..."
              value={formState.message}
              onChange={handleChange}
              disabled={contactMutation.isPending}
              className="bg-primary-50 focus:ring-primary-900 text-primary-900 border-primary-600 w-full resize-none rounded-xl border px-16 py-36 text-right text-xs outline-none placeholder:text-xs placeholder:text-gray-600 focus:ring-2 disabled:opacity-60 sm:text-sm placeholder:sm:text-sm"
              required
            />
          </div>

          {fieldError && (
            <p className="text-error-600 text-xs font-medium">{fieldError}</p>
          )}

          <button
            type="submit"
            disabled={contactMutation.isPending}
            className="bg-primary-600 hover:bg-primary-500 mt-12 flex h-44 w-full cursor-pointer items-center justify-center rounded-[10px] text-xs font-semibold text-white shadow-md transition-all duration-200 hover:shadow-lg active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:h-50 sm:text-sm md:text-base"
          >
            {contactMutation.isPending ? 'در حال ارسال...' : 'ارسال پیام'}
          </button>
        </form>
      )}
    </div>
  );
}

export default ContactForm;
