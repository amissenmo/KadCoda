import apiClient from './apiClient';

const extractCertificateApiError = (
  err,
  fallback = 'خطایی در ارتباط با سرور رخ داد.',
) =>
  err?.response?.data?.detail ||
  err?.response?.data?.message ||
  err?.response?.data?.title ||
  err?.message ||
  fallback;

const normalizeSignature = (sig, index = 0) => ({
  id: sig?.id || `sig-${index + 1}`,
  name: String(sig?.name || '').trim(),
  src: String(sig?.src || '').trim(),
});

const normalizeCourseSummary = (raw) => {
  if (!raw) return null;
  return {
    id: raw.id || '',
    slug: raw.slug || '',
    title: raw.title || '',
    english_title: raw.english_title || '',
    total_hours: Number(raw.total_hours ?? 0) || 0,
    course_type: raw.course_type || '',
    instructor_name: raw.instructor_name || '',
    instructor_english_name: raw.instructor_english_name || '',
  };
};

const normalizeStudentSummary = (raw) => {
  if (!raw) return null;
  return {
    id: raw.id || raw.student_id || '',
    full_name: raw.full_name || '',
    english_name: raw.english_name || '',
    gender: raw.gender || '',
    national_code: raw.national_code || '',
    email: raw.email || '',
  };
};

const normalizeCertificate = (raw) => {
  if (!raw) return null;
  return {
    id: raw.id || '',
    credential_id: raw.credential_id || '',
    issue_date: raw.issue_date || '',
    grade: raw.grade || '',
    pdf_url: raw.pdf_url || '',
    verification_hash: raw.verification_hash || '',
    signatures: Array.isArray(raw.signatures)
      ? raw.signatures.map(normalizeSignature)
      : [],
    student: normalizeStudentSummary(raw.student),
    course: normalizeCourseSummary(raw.course),
  };
};

const getCourseStudents = async (courseId) => {
  const response = await apiClient.get(
    `/admin/courses/${encodeURIComponent(courseId)}/students`,
  );
  const data = response.data || {};
  const rawItems = Array.isArray(data.items) ? data.items : [];

  return {
    course: normalizeCourseSummary(data.course),
    items: rawItems.map((item) => ({
      student_id: item.student_id || '',
      full_name: item.full_name || '',
      english_name: item.english_name || '',
      national_code: item.national_code || '',
      email: item.email || '',
      gender: item.gender || '',
      enrolled_at: item.enrolled_at || '',
      completed: Boolean(item.completed),
      completed_at: item.completed_at || null,
      certificate_issued: Boolean(item.certificate_issued),
      credential_id: item.credential_id || '',
    })),
    total: Number(data.total ?? rawItems.length),
  };
};

const updateStudentCompletion = async (courseId, studentId, completed) => {
  const response = await apiClient.patch(
    `/admin/courses/${encodeURIComponent(courseId)}/students/${encodeURIComponent(studentId)}/completion`,
    { completed: Boolean(completed) },
  );
  return {
    message:
      response.data?.message ||
      'وضعیت تکمیل دوره دانشجو با موفقیت بروزرسانی شد',
    completed: Boolean(response.data?.completed ?? completed),
  };
};

const getAdminCertificateDetail = async (courseId, studentId) => {
  const response = await apiClient.get(
    `/admin/courses/${encodeURIComponent(courseId)}/students/${encodeURIComponent(studentId)}/certificate`,
  );
  const data = response.data || {};

  return {
    completed: Boolean(data.completed),
    completed_at: data.completed_at || null,
    certificate_issued: Boolean(data.certificate_issued),
    student: normalizeStudentSummary(data.student),
    course: normalizeCourseSummary(data.course),
    certificate: normalizeCertificate(data.certificate),
  };
};

const issueOrUpdateCertificate = async (courseId, studentId, payload = {}) => {
  const body = {
    grade: payload.grade !== undefined ? String(payload.grade).trim() : '',
    signatures: Array.isArray(payload.signatures)
      ? payload.signatures.map((sig) => ({
          ...(sig.id ? { id: String(sig.id) } : {}),
          name: String(sig.name || '').trim(),
          src: String(sig.src || '').trim(),
        }))
      : [],
  };

  const response = await apiClient.post(
    `/admin/courses/${encodeURIComponent(courseId)}/students/${encodeURIComponent(studentId)}/certificate`,
    body,
  );

  return {
    status: response.status,
    message: response.data?.message || 'گواهی‌نامه با موفقیت ثبت شد',
    certificate: normalizeCertificate(
      response.data?.certificate ?? response.data,
    ),
  };
};

const uploadSignature = async (file) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await apiClient.post('/admin/uploads/signatures', formData, {
    headers: {
      'Content-Type': undefined,
    },
  });

  const data = response.data || {};
  return {
    url: data.url || '',
    filename: data.filename || '',
    content_type: data.content_type || '',
    size: Number(data.size ?? 0),
  };
};

const getMyCertificates = async () => {
  const response = await apiClient.get('/user/certificates');
  const data = response.data || {};
  const rawItems = Array.isArray(data.items) ? data.items : [];

  return {
    items: rawItems.map(normalizeCertificate),
    total: Number(data.total ?? rawItems.length),
  };
};

const getPublicCertificate = async (credentialId) => {
  const response = await apiClient.get(
    `/certificates/${encodeURIComponent(credentialId)}`,
  );
  const raw = response.data?.certificate ?? response.data;
  return normalizeCertificate(raw);
};

export {
  extractCertificateApiError,
  getAdminCertificateDetail,
  getCourseStudents,
  getMyCertificates,
  getPublicCertificate,
  issueOrUpdateCertificate,
  updateStudentCompletion,
  uploadSignature,
};
