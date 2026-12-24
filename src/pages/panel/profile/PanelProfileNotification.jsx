import { useState } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../../../services/studentApi';

const slideFromLeft = {
  hidden: { opacity: 0, x: -80 },
  show: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.55, ease: 'easeOut' },
  },
};

const textDrop = {
  hidden: { opacity: 0, y: -25 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: 'easeOut' },
  },
};

const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.25,
    },
  },
};

function Toggle({ checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={[
        'relative inline-flex h-24 w-42 items-center rounded-full transition-colors duration-300',
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        checked
          ? 'bg-primary-600 shadow-[0px_2px_8px_0px_#193B7359]'
          : 'bg-[#DCE5F0] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C680]',
      ].join(' ')}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className="absolute h-16 w-16 rounded-full bg-white shadow-[0px_1px_3px_0px_#00000033]"
        style={{ left: checked ? 22 : 4, top: 4 }}
      />
    </button>
  );
}

export default function PanelProfileNotification() {
  const queryClient = useQueryClient();
  const [optimisticPrefs, setOptimisticPrefs] = useState(null);

  const {
    data: fetchedPrefs,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: getNotificationPreferences,
  });

  const prefs =
    optimisticPrefs ?? fetchedPrefs ?? DEFAULT_NOTIFICATION_PREFERENCES;

  const updateMutation = useMutation({
    mutationFn: updateNotificationPreferences,
    onSuccess: (result) => {
      if (result?.preferences) {
        queryClient.setQueryData(
          ['notification-preferences'],
          result.preferences,
        );
      }
      queryClient.invalidateQueries({ queryKey: ['student-profile'] });
      toast.success(result?.message || 'تنظیمات اعلان‌ها با موفقیت ذخیره شد.');
    },
    onError: (error) => {
      const message =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        'خطا در ذخیره تنظیمات اعلان‌ها. لطفاً مجدداً تلاش کنید.';
      toast.error(message);
    },
    onSettled: () => {
      setOptimisticPrefs(null);
    },
  });

  const handleToggle = (key) => (nextValue) => {
    if (updateMutation.isPending) return;
    const nextPrefs = { ...prefs, [key]: nextValue };
    setOptimisticPrefs(nextPrefs);
    updateMutation.mutate(nextPrefs);
  };

  if (isLoading) {
    return (
      <div className="space-y-16 rounded-2xl bg-[#EDF1F8] px-26 py-25 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="flex animate-pulse items-center justify-between border-b border-b-[#A3B1C64D] py-16 last:border-b-0"
          >
            <div className="space-y-8">
              <div className="h-14 w-120 rounded bg-[#DCE5F0]" />
              <div className="h-10 w-180 rounded bg-[#DCE5F0]" />
            </div>
            <div className="h-24 w-42 rounded-full bg-[#DCE5F0]" />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-12 rounded-2xl bg-[#EDF1F8] px-26 py-32 text-center shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        <p className="text-sm font-bold text-[#1C2B4A]">
          دریافت تنظیمات اعلان‌ها با خطا مواجه شد.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="bg-primary-600 hover:bg-primary-700 cursor-pointer rounded-xl px-18 py-8 text-xs font-semibold text-white transition-colors"
        >
          تلاش مجدد
        </button>
      </div>
    );
  }

  return (
    <motion.div
      variants={slideFromLeft}
      initial="hidden"
      animate="show"
      className="rounded-2xl bg-[#EDF1F8] px-26 py-25 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]"
    >
      <motion.div variants={container} initial="hidden" animate="show">
        <motion.div
          variants={textDrop}
          className="flex items-center justify-between border-b border-b-[#A3B1C64D] py-16"
        >
          <div>
            <p className="text-sm font-black text-[#1C2B4A]">اعلان‌های ایمیل</p>
            <p className="pt-2 text-xs text-[#8A96B0]">
              دریافت خبرنامه از طریق ایمیل
            </p>
          </div>
          <Toggle
            checked={prefs.email_notifications}
            onChange={handleToggle('email_notifications')}
            disabled={updateMutation.isPending}
          />
        </motion.div>

        <motion.div
          variants={textDrop}
          className="flex items-center justify-between border-b border-b-[#A3B1C64D] py-16"
        >
          <div>
            <p className="text-sm font-black text-[#1C2B4A]">
              اعلان‌های پیامکی
            </p>
            <p className="pt-2 text-xs text-[#8A96B0]">
              پیامک برای تیکت‌های مهم
            </p>
          </div>
          <Toggle
            checked={prefs.sms_notifications}
            onChange={handleToggle('sms_notifications')}
            disabled={updateMutation.isPending}
          />
        </motion.div>

        <motion.div
          variants={textDrop}
          className="flex items-center justify-between py-16"
        >
          <div>
            <p className="text-sm font-black text-[#1C2B4A]">
              اعلان‌های بروزرسانی دوره
            </p>
            <p className="pt-2 text-xs text-[#8A96B0]">
              آگاهی از بروزرسانی محتوای دوره‌ها
            </p>
          </div>
          <Toggle
            checked={prefs.course_updates}
            onChange={handleToggle('course_updates')}
            disabled={updateMutation.isPending}
          />
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
