import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Link } from 'react-router';

import Spinner from '../../../components/ui/Spinner';
import {
  buildLinkedInAddCertUrl,
  formatCertificateDate,
} from '../../../lib/utils';
import {
  extractCertificateApiError,
  getMyCertificates,
} from '../../../services/certificateApi';
import { enToFaDigits } from '../../../services/courseApi';

const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.08,
    },
  },
};

const slideFromLeft = {
  hidden: { opacity: 0, x: -60 },
  show: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.45, ease: 'easeOut' },
  },
};

const textDrop = {
  hidden: { opacity: 0, y: -20 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: 'easeOut' },
  },
};

const textContainer = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.15,
    },
  },
};

export default function PanelCertificates() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-certificates'],
    queryFn: getMyCertificates,
  });

  const items = data?.items || [];
  const total = data?.total ?? items.length;
  const origin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://kadcoda.ir';

  return (
    <>
      <motion.section initial="hidden" animate="show" variants={textContainer}>
        <motion.h2
          variants={textDrop}
          className="text-xl font-black text-[#1C2B4A]"
        >
          گواهی‌نامه‌ها
        </motion.h2>
        <motion.p
          variants={textDrop}
          className="pt-4 text-xs font-normal text-[#8A96B0]"
        >
          {isLoading
            ? 'در حال بارگذاری گواهی‌نامه‌ها...'
            : `${enToFaDigits(total)} گواهی دریافت شده`}
        </motion.p>
      </motion.section>

      {isLoading && (
        <div className="mt-32 flex min-h-200 w-full items-center justify-center rounded-2xl bg-[#EDF1F8] p-32 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
          <Spinner className="text-primary-600 h-32 w-32" />
        </div>
      )}

      {!isLoading && isError && (
        <div className="mt-32 flex flex-col items-center justify-center gap-12 rounded-2xl bg-[#EDF1F8] p-28 text-center shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
          <p className="text-xs font-bold text-red-600">
            {extractCertificateApiError(
              error,
              'خطا در دریافت لیست گواهی‌نامه‌های شما.',
            )}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="cursor-pointer rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#193B73] px-18 py-10 text-xs font-bold text-white"
          >
            تلاش مجدد
          </button>
        </div>
      )}

      {!isLoading && !isError && items.length > 0 && (
        <motion.section
          variants={container}
          initial="hidden"
          animate="show"
          className="mt-32 flex flex-col gap-20"
        >
          {items.map((cert) => {
            const certPath = `/certificate/${cert.credential_id}`;
            const certUrl = `${origin}${certPath}`;
            const linkedInUrl = buildLinkedInAddCertUrl({
              name:
                cert.course?.english_title ||
                cert.course?.title ||
                'KadCoda Certificate',
              organizationName: 'KadCoda',
              issueDate: cert.issue_date,
              certUrl,
              certId: cert.credential_id,
            });
            const formattedDate = formatCertificateDate(cert.issue_date, 'fa');

            return (
              <motion.div
                key={cert.id || cert.credential_id}
                variants={slideFromLeft}
                className="flex flex-col justify-between gap-16 rounded-2xl bg-[#EDF1F8] p-14 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680] sm:flex-row sm:items-center sm:p-20"
              >
                <div className="flex items-center gap-12 sm:gap-16">
                  <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-xl shadow-[-2px_-2px_6px_0px_#FFFFFFE5,_3px_3px_8px_0px_#A3B1C673]">
                    <img src="/icons/medal-brown.svg" alt="مدال گواهی‌نامه" />
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-xs font-black text-[#1C2B4A] sm:text-sm">
                      گواهی تکمیل دوره {cert.course?.title || 'آموزشی کدکدا'}
                    </h3>

                    <p className="mt-4 flex flex-wrap items-center gap-6 text-[11px] text-[#8A96B0]">
                      <span>{formattedDate}</span>
                      <span>·</span>
                      <span dir="ltr" className="font-bold text-[#1E4D9C]">
                        {cert.credential_id}
                      </span>
                    </p>

                    {cert.grade && (
                      <span className="mt-6 inline-block rounded-full bg-[#FFF3DC] px-10 py-2 text-[10px] font-bold text-[#B07D00]">
                        {cert.grade}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-8 sm:shrink-0">
                  <Link
                    to={`${certPath}?print=1`}
                    className="flex cursor-pointer items-center justify-center gap-6 rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#193B73] px-16 py-10 text-center shadow-[-2px_-2px_6px_0px_#FFFFFF80,_4px_4px_12px_0px_#193B7359] transition duration-200 hover:-translate-y-2 sm:px-20"
                  >
                    <span className="text-[11px] font-bold text-white sm:text-xs">
                      دانلود PDF / مشاهده
                    </span>
                    <img src="/icons/download.svg" alt="دانلود" />
                  </Link>

                  <a
                    href={linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex cursor-pointer items-center justify-center gap-6 rounded-xl bg-gradient-to-br from-[#2ec898] to-[#187769] px-16 py-10 text-center shadow-[-2px_-2px_6px_0px_#FFFFFF80,_4px_4px_12px_0px_#18776959] transition duration-200 hover:-translate-y-2 sm:px-20"
                  >
                    <span className="text-[11px] font-bold text-white sm:text-xs">
                      اشتراک گذاری در لینکدین
                    </span>
                  </a>
                </div>
              </motion.div>
            );
          })}
        </motion.section>
      )}

      {!isLoading && !isError && items.length === 0 && (
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="mt-32"
        >
          <div className="flex flex-col items-center justify-center gap-16 rounded-2xl bg-[#EDF1F8] p-32 text-center shadow-[inset_-3px_-3px_8px_0px_#FFFFFFD9,_inset_4px_4px_10px_0px_#A3B1C68C]">
            <div className="flex h-48 w-48 items-center justify-center rounded-full shadow-[-2px_-2px_5px_0px_#FFFFFFE5,_3px_3px_8px_0px_#A3B1C673]">
              <img src="/icons/medal-active.svg" alt="گواهی‌نامه" />
            </div>
            <p className="text-sm font-black text-[#1C2B4A]">
              هنوز گواهینامه‌ای برای شما صادر نشده است
            </p>
            <p className="text-xs text-[#8A96B0]">
              پس از تکمیل دوره‌ها و تایید مدرس، گواهی‌نامه رسمی شما در این بخش
              نمایش داده می‌شود.
            </p>
            <Link
              to="/panel/courses"
              className="rounded-xl bg-gradient-to-br from-[#1E4D9C] to-[#193B73] px-18 py-10 text-xs font-bold text-white"
            >
              مشاهده دوره‌های من
            </Link>
          </div>
        </motion.section>
      )}
    </>
  );
}
