import { useEffect, useReducer, useRef, useState } from 'react';

import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { useAuth } from '../../contexts/AuthContext';
import {
  ALLOWED_RESUME_EXTENSIONS,
  extractPublicApiError,
  MAX_RESUME_BYTES,
  normalizeIranianPhone,
  submitCollab,
} from '../../services/publicApi';
import CollabFormFields from './CollabFormFields';
import CollabIllustration from './CollabIllustration';
import ContactInfo from './ContactInfo';

// ---------- Reducer ----------
const initialState = {
  fullName: '',
  phone: '',
  email: '',
  collabType: '',
  fileName: '',
  notes: '',
};

function formReducer(state, action) {
  switch (action.type) {
    case 'SET_FIELD':
      return { ...state, [action.field]: action.value };
    case 'PREFILL_USER':
      return {
        ...state,
        fullName: state.fullName || action.user?.full_name || '',
        phone: state.phone || action.user?.mobile || '',
        email: state.email || action.user?.email || '',
      };
    case 'RESET':
      return {
        ...initialState,
        fullName: action.user?.full_name || '',
        phone: action.user?.mobile || '',
        email: action.user?.email || '',
      };
    default:
      return state;
  }
}

const collabOptions = [
  'همکاری فروش',
  'طراحی و توسعه',
  'بازاریابی',
  'سرمایه‌گذاری',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^09\d{9}$/;

// ---------- Component ----------
export default function CollabForm({
  contact = {
    address: 'قزوین پارک علم فناوری',
    phone: '+98-933 151 6505',
    email: 'kadcoda.ir',
  },
  onSubmit,
}) {
  const { user, isAuthenticated } = useAuth();
  const [form, dispatch] = useReducer(formReducer, initialState);
  const [resumeFile, setResumeFile] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (user) {
      dispatch({ type: 'PREFILL_USER', user });
    }
  }, [user]);

  const collabMutation = useMutation({
    mutationFn: submitCollab,
    onSuccess: (data) => {
      const successMsg =
        data?.message ||
        'درخواست همکاری شما با موفقیت ثبت شد. تیم ما پس از بررسی با شما تماس خواهد گرفت.';
      setStatusMessage({ type: 'success', text: successMsg });
      toast.success(successMsg);

      if (onSubmit) {
        onSubmit({ ...form, hasResume: Boolean(resumeFile) });
      }

      setResumeFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      dispatch({ type: 'RESET', user });
    },
    onError: (error) => {
      const errMsg = extractPublicApiError(
        error,
        'خطا در ارسال درخواست همکاری. لطفاً دقایقی دیگر مجدداً تلاش کنید.',
      );
      setStatusMessage({ type: 'error', text: errMsg });
      toast.error(errMsg);
    },
  });

  const handleChange = (field) => (e) => {
    setStatusMessage({ type: '', text: '' });
    dispatch({ type: 'SET_FIELD', field, value: e.target.value });
  };

  const handleSelectType = (option) => {
    setStatusMessage({ type: '', text: '' });
    dispatch({ type: 'SET_FIELD', field: 'collabType', value: option });
    setDropdownOpen(false);
  };

  const handleClearFile = () => {
    setResumeFile(null);
    dispatch({ type: 'SET_FIELD', field: 'fileName', value: '' });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    setStatusMessage({ type: '', text: '' });

    if (!file) {
      handleClearFile();
      return;
    }

    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_RESUME_EXTENSIONS.some((ext) =>
      lowerName.endsWith(ext),
    );
    if (!hasAllowedExt) {
      const msg = 'تنها فایل‌های رزومه با فرمت PDF یا DOCX مجاز هستند.';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
      handleClearFile();
      return;
    }

    if (file.size === 0 || file.size > MAX_RESUME_BYTES) {
      const msg = 'حجم فایل رزومه باید بیشتر از ۰ و حداکثر ۵ مگابایت باشد.';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
      handleClearFile();
      return;
    }

    setResumeFile(file);
    dispatch({
      type: 'SET_FIELD',
      field: 'fileName',
      value: file.name,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const fullName = form.fullName.trim();
    const normalizedPhone = normalizeIranianPhone(form.phone);
    const email = form.email.trim();
    const collabType = form.collabType.trim();
    const message = form.notes.trim();

    if (fullName.length < 2 || fullName.length > 150) {
      const msg = 'نام و نام خانوادگی باید بین ۲ تا ۱۵۰ کاراکتر باشد.';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
      return;
    }

    if (!MOBILE_PATTERN.test(normalizedPhone)) {
      const msg =
        'لطفاً یک شماره موبایل معتبر ایرانی وارد کنید (مثال: 09123456789).';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
      return;
    }

    if (!EMAIL_PATTERN.test(email)) {
      const msg = 'لطفاً یک آدرس ایمیل معتبر وارد کنید.';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
      return;
    }

    if (!collabOptions.includes(collabType)) {
      const msg = 'لطفاً نوع همکاری مورد نظر خود را انتخاب کنید.';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
      return;
    }

    if (message.length < 10 || message.length > 3000) {
      const msg = 'توضیحات درخواست همکاری باید حداقل ۱۰ کاراکتر باشد.';
      setStatusMessage({ type: 'error', text: msg });
      toast.error(msg);
      return;
    }

    const formData = new FormData();
    formData.append('full_name', fullName);
    formData.append('phone', normalizedPhone);
    formData.append('email', email);
    formData.append('collab_type', collabType);
    formData.append('message', message);
    if (resumeFile) {
      formData.append('resume', resumeFile);
    }

    collabMutation.mutate(formData);
  };

  return (
    <div className="relative container w-full overflow-hidden">
      <div className="absolute top-0 left-0 z-0 h-380 w-full overflow-hidden bg-linear-to-r from-[#393387] via-[#9aaeef] to-[#7982e1] md:h-460">
        <div className="bg-secondary-100 absolute top-[35%] left-[-10%] h-90 w-[120%] -rotate-6 opacity-14"></div>
        <div className="bg-secondary-100 absolute top-[60%] left-[-10%] h-35 w-[120%] -rotate-6 opacity-50"></div>
      </div>

      <div className="relative z-10 flex w-full flex-col pt-32 pb-40 sm:pb-56 md:pt-64">
        <div className="relative flex w-full max-w-980 flex-col rounded-3xl border border-white/20 bg-white shadow-2xl sm:mx-auto sm:w-[calc(100%-32px)] md:w-full md:flex-row">
          <div className="grid w-full gap-40 p-16 sm:p-32 md:grid-cols-2 lg:p-40">
            <form onSubmit={handleSubmit}>
              <h1 className="text-primary-800 mb-8 text-xl font-bold tracking-tight sm:text-2xl md:text-[26px]">
                فرم همکاری با ما!
              </h1>

              <p className="mb-28 text-xs leading-relaxed text-gray-600 sm:text-sm lg:text-base">
                لطفاً اطلاعات خود را برای بررسی همکاری تکمیل کنید.
              </p>

              <CollabFormFields
                form={form}
                dropdownOpen={dropdownOpen}
                collabOptions={collabOptions}
                handleChange={handleChange}
                handleSelectType={handleSelectType}
                setDropdownOpen={setDropdownOpen}
                handleFile={handleFile}
                handleClearFile={handleClearFile}
                fileInputRef={fileInputRef}
                disabled={collabMutation.isPending}
              />

              <p className="text-primary-500 mt-16 text-xs leading-24">
                {isAuthenticated
                  ? 'درخواست همکاری با اطلاعات حساب کاربری شما ثبت خواهد شد.'
                  : 'می‌توانید بدون ورود به حساب کاربری نیز درخواست خود را ارسال کنید.'}
              </p>

              {statusMessage.text && (
                <p
                  className={`mt-8 text-sm font-medium ${
                    statusMessage.type === 'error'
                      ? 'text-error-600'
                      : 'text-success-600'
                  }`}
                >
                  {statusMessage.text}
                </p>
              )}

              <button
                type="submit"
                disabled={collabMutation.isPending}
                className="bg-primary-600 text-primary-50 hover:bg-primary-800 mt-16 flex w-full cursor-pointer items-center justify-center gap-8 rounded-xl py-12 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 sm:text-base"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="h-12 w-12 sm:h-16 sm:w-16"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 12 3.27 3.125a.75.75 0 0 1 .99-.95l16.74 7.163a.75.75 0 0 1 0 1.374L4.26 17.875a.75.75 0 0 1-.99-.95L6 12Zm0 0h9.75"
                  />
                </svg>
                {collabMutation.isPending
                  ? 'در حال ارسال درخواست...'
                  : 'ارسال فرم کامل همکاری'}
              </button>
            </form>

            <div className="flex flex-col">
              <CollabIllustration />

              <ContactInfo contact={contact} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
