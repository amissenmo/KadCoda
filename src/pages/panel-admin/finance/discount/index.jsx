import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import Field from '../../../../components/ui/Field';
import SectionHeader from '../../../../components/ui/SectionHeader';
import ToggleSwitch from '../../../../components/ui/ToggleSwitch';
import { createDiscount } from '../../../../services/adminApi';
import { adminDiscountCreateSchema } from '../../../../validation/admin.schema';

const inputClass =
  'w-full rounded-xl bg-[#E4E9F2] px-12 py-10 text-[11px] text-[#1C2B4A] placeholder-[#8A96B0] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666] outline-none transition';

function PanelAdminDiscountCreate() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [generated, setGenerated] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adminDiscountCreateSchema),
    defaultValues: {
      code: '',
      percent: '',
      max_discount_amount: '',
      max_uses: '',
      expires_at: '',
      is_active: true,
    },
  });

  const watched = useWatch({ control });

  const canSubmit =
    (watched.code || '').trim() !== '' &&
    String(watched.percent ?? '').trim() !== '';

  const generateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setValue('code', code, { shouldValidate: true });
    setGenerated(true);
    setTimeout(() => setGenerated(false), 1500);
  };

  const createMutation = useMutation({
    mutationFn: (data) =>
      createDiscount({
        code: data.code.trim().toUpperCase(),
        percent: Math.min(Math.max(Number(data.percent) || 1, 1), 100),
        max_discount_amount: Number(data.max_discount_amount) || 0,
        max_uses: Number(data.max_uses) || 0,
        expires_at: data.expires_at ? data.expires_at.trim() : '',
        is_active: Boolean(data.is_active),
      }),
    onSuccess: (res) => {
      toast.success(res?.message || 'کد تخفیف با موفقیت ایجاد شد.');
      queryClient.invalidateQueries({ queryKey: ['admin-discounts'] });
      navigate('/panel-admin/finance');
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'خطا در ایجاد کد تخفیف.';
      toast.error(msg);
    },
  });

  const onSubmit = (data) => {
    createMutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="flex flex-col gap-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="relative text-lg font-black text-[#1C2B4A]">
            افزودن کد تخفیف
          </h1>
          <p className="pt-8 text-[12px] text-[#8A96B0]">
            کد تخفیف جدید بسازید و سقف و تاریخ اعتبار آن را تعیین کنید
          </p>
        </div>

        <span className="w-fit rounded-full bg-[#DCFCE7] px-14 py-6 text-[10px] font-bold text-[#15803D] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666]">
          کد جدید
        </span>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.05, ease: 'easeOut' }}
        className="mt-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <SectionHeader title="اطلاعات کد تخفیف" />
        <div className="grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field
            label="کد تخفیف"
            required
            hint="حروف بزرگ و اعداد"
            error={errors.code?.message}
          >
            <div className="flex gap-8">
              <input
                type="text"
                dir="ltr"
                value={watched.code || ''}
                onChange={(e) =>
                  setValue(
                    'code',
                    e.target.value.toUpperCase().replace(/\s/g, ''),
                    { shouldValidate: true },
                  )
                }
                placeholder="SUMMER30"
                className={`${inputClass} flex-1 tracking-widest`}
              />
              <button
                type="button"
                onClick={generateCode}
                aria-label="تولید کد تصادفی"
                className={`flex h-40 w-40 shrink-0 cursor-pointer items-center justify-center rounded-xl shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666] transition duration-200 ${
                  generated
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'text-primary-600 bg-[#E4E9F2] hover:brightness-105'
                }`}
              >
                {generated ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2.2}
                    stroke="currentColor"
                    className="h-18 w-18"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m4.5 12.75 6 6 9-13.5"
                    />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                    className="h-18 w-18"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
                    />
                  </svg>
                )}
              </button>
            </div>
          </Field>

          <Field
            label="درصد تخفیف"
            required
            hint="عددی بین ۱ تا ۱۰۰"
            error={errors.percent?.message}
          >
            <input
              type="number"
              min="1"
              max="100"
              {...register('percent')}
              placeholder="20"
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field
            label="حداکثر سقف تخفیف (تومان)"
            hint="اختیاری — ۰ یا خالی = بدون سقف"
            error={errors.max_discount_amount?.message}
          >
            <input
              type="number"
              min="0"
              {...register('max_discount_amount')}
              placeholder="500000"
              className={inputClass}
            />
          </Field>
          <Field
            label="سقف کل استفاده"
            hint="اختیاری — ۰ یا خالی = بدون محدودیت"
            error={errors.max_uses?.message}
          >
            <input
              type="number"
              min="0"
              {...register('max_uses')}
              placeholder="100"
              className={inputClass}
            />
          </Field>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: 'easeOut' }}
        className="mt-20 rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
      >
        <SectionHeader title="تاریخ اعتبار و وضعیت" />
        <div className="grid grid-cols-1 gap-20 md:grid-cols-2">
          <Field
            label="تاریخ انقضا (میلادی)"
            hint="اختیاری — خالی = بدون تاریخ انقضا"
            error={errors.expires_at?.message}
          >
            <input
              type="date"
              dir="ltr"
              {...register('expires_at')}
              className={inputClass}
            />
          </Field>
          <div className="flex items-end">
            <ToggleSwitch
              checked={Boolean(watched.is_active)}
              onChange={(v) => setValue('is_active', v)}
              label="کد تخفیف فعال باشد"
              description="در صورت خاموش بودن، کاربران نمی‌توانند از آن استفاده کنند"
            />
          </div>
        </div>
      </motion.div>

      <div className="mt-20 flex flex-col-reverse gap-12 sm:flex-row sm:justify-end">
        <Link
          to="/panel-admin/finance"
          className="rounded-xl bg-[#EDF1F8] px-20 py-12 text-center text-[11px] font-bold text-[#8A96B0] shadow-[-3px_-3px_7px_0px_#FFFFFFE5,_4px_4px_10px_0px_#A3B1C673] transition duration-200 hover:text-[#1C2B4A]"
        >
          انصراف
        </Link>
        <button
          type="submit"
          disabled={!canSubmit || createMutation.isPending}
          className={`to-primary-600 rounded-xl bg-gradient-to-br from-[#1E4D9C] px-20 py-12 text-[11px] font-black text-white shadow-[3px_3px_8px_0px_#193B734D] transition duration-200 ${canSubmit && !createMutation.isPending ? 'cursor-pointer hover:brightness-110' : 'cursor-not-allowed opacity-50'}`}
        >
          {createMutation.isPending ? 'در حال ثبت...' : 'ایجاد کد تخفیف'}
        </button>
      </div>
    </form>
  );
}

export default PanelAdminDiscountCreate;
