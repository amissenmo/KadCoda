import { useState } from 'react';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';

import Spinner from '../../../../components/ui/Spinner';
import { formatCertificateDate } from '../../../../lib/utils';
import {
  extractCertificateApiError,
  getAdminCertificateDetail,
  issueOrUpdateCertificate,
} from '../../../../services/certificateApi';
import CertificateHeader from './CertificateHeader';
import CertificatePreview from './CertificatePreview';
import CertificateStatus from './CertificateStatus';
import { translations } from './data/translations';
import LanguageSelector from './LanguageSelector';
import SignatureManager from './SignatureManager';

const GRADE_PRESETS = ['عالی', 'خوب', 'قابل قبول'];

function CertificateBuilderWorkspace({ courseId, studentId, detail }) {
  const queryClient = useQueryClient();

  const [language, setLanguage] = useState('fa');
  const [grade, setGrade] = useState(() => detail.certificate?.grade || '');
  const [signatures, setSignatures] = useState(
    () => detail.certificate?.signatures || [],
  );
  const [isUploadingSignature, setIsUploadingSignature] = useState(false);

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      issueOrUpdateCertificate(courseId, studentId, payload),
    onSuccess: (res) => {
      const msg =
        res.status === 201
          ? res.message || 'گواهی‌نامه با موفقیت صادر شد.'
          : res.message || 'گواهی‌نامه با موفقیت بروزرسانی شد.';
      toast.success(msg);
      queryClient.invalidateQueries({
        queryKey: ['admin-certificate', courseId, studentId],
      });
      queryClient.invalidateQueries({
        queryKey: ['admin-course-students', courseId],
      });
    },
    onError: (err) => {
      const status = err?.response?.status;
      const fallback =
        status === 409
          ? 'برای صدور گواهی‌نامه ابتدا باید وضعیت دوره دانشجو به «تکمیل شده» تغییر یابد.'
          : 'خطا در صدور یا بروزرسانی گواهی‌نامه.';
      toast.error(extractCertificateApiError(err, fallback));
    },
  });

  const student = detail.student || {};
  const course = detail.course || {};
  const certificate = detail.certificate || null;
  const isIssued = Boolean(
    detail.certificate_issued && certificate?.credential_id,
  );
  const completed = Boolean(detail.completed);

  const t = translations[language];
  const fullName = student.full_name || '—';
  const credentialId = certificate?.credential_id || '';
  const formattedDate = formatCertificateDate(
    certificate?.issue_date || null,
    language,
  );

  const missingEnglishInfo = !student.english_name || !course.english_title;

  const handleSave = () => {
    if (!completed) {
      toast.error(
        'برای صدور گواهی‌نامه ابتدا وضعیت تکمیل دوره دانشجو را فعال کنید.',
      );
      return;
    }

    const hasBlankSigner = signatures.some(
      (sig) => !String(sig.name || '').trim(),
    );
    if (hasBlankSigner) {
      toast.error('لطفاً برای همه امضاها نام امضاکننده را وارد کنید.');
      return;
    }

    saveMutation.mutate({
      grade: grade.trim(),
      signatures,
    });
  };

  return (
    <section dir="rtl" className="space-y-20">
      {/* Header */}
      <CertificateHeader
        courseId={courseId}
        student={student}
        fullName={fullName}
        completed={completed}
        isIssued={isIssued}
        credentialId={credentialId}
        isSaving={saveMutation.isPending}
        isUploading={isUploadingSignature}
        onSave={handleSave}
        onPrint={() => window.print()}
      />

      {/* Incomplete enrollment warning */}
      {!completed && (
        <div className="flex flex-wrap items-center justify-between gap-12 rounded-2xl border border-amber-300 bg-[#FFF8E6] p-16 text-xs font-bold text-[#92600A] print:hidden">
          <p>
            این دانشجو هنوز دوره را تکمیل نکرده است. برای صدور گواهی‌نامه ابتدا
            در فهرست دانشجویان دوره، وضعیت او را به «دوره تکمیل شده» تغییر دهید.
          </p>
          <Link
            to={`/panel-admin/courses/${courseId}/students`}
            className="rounded-xl bg-[#F7B928] px-14 py-8 text-[11px] font-black text-[#1C2B4A]"
          >
            رفتن به فهرست دانشجویان
          </Link>
        </div>
      )}

      {/* Non-blocking English info reminder */}
      {missingEnglishInfo && (
        <div className="rounded-2xl border border-[#C7D7F2] bg-[#E8F0FC] px-16 py-12 text-xs text-[#1E4D9C] print:hidden">
          توجه: {!student.english_name && 'نام انگلیسی دانشجو'}
          {!student.english_name && !course.english_title && ' و '}
          {!course.english_title && 'عنوان انگلیسی دوره'} ثبت نشده است. برای
          نمایش کامل‌تر نسخه انگلیسی گواهی‌نامه، می‌توانید این فیلدها را در صفحه
          ویرایش کاربر و ویرایش دوره تکمیل کنید.
        </div>
      )}

      {/* Language + Grade controls */}
      <div className="grid grid-cols-1 gap-20 lg:grid-cols-2 print:hidden">
        <LanguageSelector language={language} setLanguage={setLanguage} />

        <div className="rounded-2xl bg-[#EDF1F8] p-20 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
          <div className="mb-14">
            <h2 className="text-sm font-black text-[#1C2B4A]">
              رتبه یا نمره گواهی‌نامه (اختیاری)
            </h2>
            <p className="mt-6 text-xs text-[#8A96B0]">
              می‌توانید رتبه ارزشیابی یا نمره نهایی دانشجو را وارد کنید (حداکثر
              ۶۴ کاراکتر).
            </p>
          </div>

          <input
            type="text"
            maxLength={64}
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            placeholder="مثلاً عالی، ۹۸ از ۱۰۰ یا A+"
            className="w-full rounded-xl bg-[#E4E9F2] px-14 py-10 text-xs text-[#1C2B4A] shadow-[inset_-2px_-2px_4px_0px_#FFFFFFCC,_inset_2px_2px_5px_0px_#A3B1C666] outline-none placeholder:text-[#8A96B0]"
          />

          <div className="mt-10 flex flex-wrap items-center gap-8">
            <span className="text-[10px] font-bold text-[#8A96B0]">
              پیشنهاد سریع:
            </span>
            {GRADE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setGrade(preset)}
                className={`cursor-pointer rounded-lg px-10 py-4 text-[11px] font-bold transition ${
                  grade.trim() === preset
                    ? 'bg-[#1E4D9C] text-white'
                    : 'bg-[#E4E9F2] text-[#1C2B4A] hover:bg-[#DCE5F4]'
                }`}
              >
                {preset}
              </button>
            ))}
            {grade && (
              <button
                type="button"
                onClick={() => setGrade('')}
                className="cursor-pointer rounded-lg bg-[#FEE2E2] px-10 py-4 text-[11px] font-bold text-[#B91C1C]"
              >
                پاک کردن
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Signatures Management */}
      <SignatureManager
        signatures={signatures}
        setSignatures={setSignatures}
        disabled={saveMutation.isPending}
        onUploadingChange={setIsUploadingSignature}
      />

      {/* Certificate Preview */}
      <CertificatePreview
        student={student}
        course={course}
        language={language}
        signatures={signatures}
        t={t}
        fullName={fullName}
        certificateNumber={credentialId}
        formattedDate={formattedDate}
        grade={grade}
        isIssued={isIssued}
      />

      {/* Print CSS */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 5mm;
          }

          html,
          body {
            background: white !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }

          body * {
            visibility: hidden;
          }

          .certificate,
          .certificate * {
            visibility: visible;
          }

          .certificate {
            position: absolute;
            inset: 0;
            width: 100%;
            max-width: none;
            height: 190mm;
            min-height: 0;
            margin: 0;
            padding: 5mm;
            box-shadow: none;
            break-inside: avoid;
            overflow: hidden;
          }

          .certificate > div {
            min-height: 180mm;
            padding-top: 4mm;
            padding-bottom: 4mm;
          }

          .certificate img {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>
    </section>
  );
}

export default function PanelAdminCertificate() {
  const { courseId, studentId } = useParams();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin-certificate', courseId, studentId],
    queryFn: () => getAdminCertificateDetail(courseId, studentId),
    enabled: Boolean(courseId && studentId),
  });

  if (isLoading) {
    return (
      <div className="flex min-h-240 w-full items-center justify-center rounded-2xl bg-[#EDF1F8] p-32 shadow-[-4px_-4px_12px_0px_#FFFFFFE5,_6px_6px_16px_0px_#A3B1C680]">
        <Spinner className="text-primary-600 h-32 w-32" />
      </div>
    );
  }

  if (isError || !data) {
    const status = error?.response?.status;
    const message =
      status === 404
        ? 'اطلاعات دوره یا ثبت‌نام این دانشجو پیدا نشد.'
        : extractCertificateApiError(
            error,
            'خطا در دریافت اطلاعات گواهی‌نامه دانشجو.',
          );

    return (
      <CertificateStatus
        message={message}
        error
        actionTo={`/panel-admin/courses/${courseId}/students`}
        actionLabel="بازگشت به فهرست دانشجوها"
      />
    );
  }

  const workspaceKey = `${courseId}-${studentId}-${data.certificate?.id || 'draft'}-${data.certificate?.grade || ''}-${(data.certificate?.signatures || []).length}`;

  return (
    <CertificateBuilderWorkspace
      key={workspaceKey}
      courseId={courseId}
      studentId={studentId}
      detail={data}
    />
  );
}
