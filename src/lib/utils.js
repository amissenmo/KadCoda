import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const cn = (...inputs) => twMerge(clsx(inputs));

const getDefaultApiBaseUrl = () => {
  try {
    return import.meta.env?.VITE_API_URL || '/api/v1';
  } catch {
    return '/api/v1';
  }
};

const UNSAFE_URL_SCHEMES = ['data:', 'javascript:', 'vbscript:'];

const resolveMediaUrl = (url, apiBaseUrl = getDefaultApiBaseUrl()) => {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  if (
    UNSAFE_URL_SCHEMES.some((scheme) => lower.startsWith(scheme)) ||
    trimmed.startsWith('//')
  ) {
    return '';
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return trimmed;
      }
      return '';
    } catch {
      return '';
    }
  }

  if (trimmed.startsWith('/uploads/')) {
    const base = typeof apiBaseUrl === 'string' ? apiBaseUrl.trim() : '';
    if (
      base.toLowerCase().startsWith('http://') ||
      base.toLowerCase().startsWith('https://')
    ) {
      const stripped = base.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
      return `${stripped}${trimmed}`;
    }
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  return '';
};

const normalizeNationalCode = (raw) => {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
};

const formatCertificateDate = (isoString, language = 'fa') => {
  const date = isoString ? new Date(isoString) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;

  if (language === 'en') {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(safeDate);
  }

  return new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(safeDate);
};

const buildLinkedInAddCertUrl = ({
  name,
  organizationName = 'KadCoda',
  issueDate,
  certUrl,
  certId,
}) => {
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: String(name || '').trim(),
    organizationName,
  });

  if (issueDate) {
    const parsed = new Date(issueDate);
    if (!Number.isNaN(parsed.getTime())) {
      params.set('issueYear', String(parsed.getUTCFullYear()));
      params.set('issueMonth', String(parsed.getUTCMonth() + 1));
    }
  }

  if (certUrl) {
    params.set('certUrl', String(certUrl).trim());
  }
  if (certId) {
    params.set('certId', String(certId).trim());
  }

  return `https://www.linkedin.com/profile/add?${params.toString()}`;
};

export {
  buildLinkedInAddCertUrl,
  cn,
  formatCertificateDate,
  normalizeNationalCode,
  resolveMediaUrl,
};
