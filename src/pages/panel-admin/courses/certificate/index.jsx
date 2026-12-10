import { useState } from 'react';

import { useParams } from 'react-router';

import CertificateHeader from './CertificateHeader';
import CertificatePreview from './CertificatePreview';
import CertificateStatus from './CertificateStatus';
import { courses } from './data/courses';
import { sampleStudents } from './data/students';
import { translations } from './data/translations';
import LanguageSelector from './LanguageSelector';
import SignatureManager from './SignatureManager';

export default function PanelAdminCertificate() {
  const { courseId, studentId } = useParams();

  const [signatures, setSignatures] = useState([]);
  const [language, setLanguage] = useState('fa');

  const student = sampleStudents.find((item) => String(item.id) === studentId);

  const course = courses[courseId];

  const isEnglish = language === 'en';
  const t = translations[language];

  // Validation
  if (!student) {
    return <CertificateStatus message="اطلاعات دانشجو پیدا نشد." />;
  }

  if (!student.completed) {
    return (
      <CertificateStatus
        message="این دانشجو هنوز دوره را تکمیل نکرده است."
        error
      />
    );
  }

  if (!course) {
    return <CertificateStatus message="اطلاعات دوره آموزشی پیدا نشد." error />;
  }

  // Certificate Data
  const fullName = `${student.firstName} ${student.lastName}`;

  const certificateNumber = `CERT-${courseId}-${student.id}`;

  const formattedDate = isEnglish
    ? new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date())
    : new Intl.DateTimeFormat('fa-IR').format(new Date());

  return (
    <section dir="rtl" className="space-y-20">
      {/* Header */}
      <CertificateHeader
        courseId={courseId}
        student={student}
        fullName={fullName}
        onPrint={() => window.print()}
      />

      {/* Language */}
      <LanguageSelector language={language} setLanguage={setLanguage} />

      {/* Signatures Management */}
      <SignatureManager signatures={signatures} setSignatures={setSignatures} />

      {/* Certificate Preview */}
      <CertificatePreview
        student={student}
        course={course}
        language={language}
        signatures={signatures}
        t={t}
        fullName={fullName}
        certificateNumber={certificateNumber}
        formattedDate={formattedDate}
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
