import apiClient from './apiClient';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.docx'];

const normalizePersianDigits = (raw = '') =>
  String(raw)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));

const normalizeIranianPhone = (raw = '') =>
  normalizePersianDigits(raw).replace(/[\s-\u200c]/g, '');

const extractPublicApiError = (error, fallbackMessage) => {
  const status = error?.response?.status;
  if (status === 429) {
    return 'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً یک دقیقه دیگر مجدداً تلاش کنید.';
  }
  if (status === 413) {
    return 'حجم فایل رزومه نباید بیشتر از ۵ مگابایت باشد.';
  }

  const data = error?.response?.data;
  if (typeof data?.detail === 'string' && data.detail.trim()) {
    return data.detail.trim();
  }
  if (typeof data?.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }
  if (typeof data?.error === 'string' && data.error.trim()) {
    return data.error.trim();
  }
  return fallbackMessage;
};

const submitContact = async ({ name, email, contact_info, message }) => {
  const payload = {
    name: String(name || '').trim(),
    email: String(email || '').trim(),
    contact_info: String(contact_info || '').trim(),
    message: String(message || '').trim(),
  };

  const response = await apiClient.post('/contact', payload);
  return response.data;
};

const submitCollab = async (formData) => {
  const response = await apiClient.post('/collab', formData, {
    headers: {
      'Content-Type': undefined,
    },
  });
  return response.data;
};

export {
  ALLOWED_RESUME_EXTENSIONS,
  extractPublicApiError,
  MAX_RESUME_BYTES,
  normalizeIranianPhone,
  submitCollab,
  submitContact,
};
