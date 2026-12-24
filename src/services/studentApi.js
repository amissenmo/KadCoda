import { normalizeNationalCode } from '../lib/utils';
import apiClient from './apiClient';
import { getUserEnrolledCourses } from './courseApi';

const getDashboardStats = async () => {
  const response = await apiClient.get('/user/dashboard');
  const stats = response.data?.stats || response.data || {};
  return {
    enrolled_courses_count: Number(stats.enrolled_courses_count ?? 0),
    completed_courses_count: Number(stats.completed_courses_count ?? 0),
    in_progress_courses_count: Number(stats.in_progress_courses_count ?? 0),
    certificates_count: Number(stats.certificates_count ?? 0),
    active_tickets_count: Number(stats.active_tickets_count ?? 0),
    total_learning_hours: Number(stats.total_learning_hours ?? 0),
  };
};

const getProfile = async () => {
  const response = await apiClient.get('/user/profile');
  return response.data?.user || response.data || null;
};

const updateProfile = async (data) => {
  const payload = {
    full_name: data.full_name?.trim(),
    email: data.email?.trim() || '',
    bio: data.bio?.trim() ?? '',
  };

  if (data.english_name !== undefined) {
    payload.english_name = String(data.english_name || '').trim();
  }
  if (data.national_code !== undefined) {
    payload.national_code = normalizeNationalCode(data.national_code);
  }
  if (data.gender !== undefined) {
    payload.gender = String(data.gender || '').trim();
  }

  if (data.avatar_url?.trim()) {
    payload.avatar_url = data.avatar_url.trim();
  }

  const response = await apiClient.put('/user/profile', payload);
  return response.data;
};

const changePassword = async (data) => {
  const payload = {
    current_password: data.current_password,
    new_password: data.new_password,
  };
  const response = await apiClient.put('/user/password', payload);
  return response.data;
};

const DEFAULT_NOTIFICATION_PREFERENCES = {
  email_notifications: true,
  sms_notifications: false,
  course_updates: true,
};

const normalizeNotificationPreferences = (prefs = {}) => ({
  email_notifications:
    typeof prefs?.email_notifications === 'boolean'
      ? prefs.email_notifications
      : DEFAULT_NOTIFICATION_PREFERENCES.email_notifications,
  sms_notifications:
    typeof prefs?.sms_notifications === 'boolean'
      ? prefs.sms_notifications
      : DEFAULT_NOTIFICATION_PREFERENCES.sms_notifications,
  course_updates:
    typeof prefs?.course_updates === 'boolean'
      ? prefs.course_updates
      : DEFAULT_NOTIFICATION_PREFERENCES.course_updates,
});

const getNotificationPreferences = async () => {
  const response = await apiClient.get('/user/notifications/preferences');
  const raw = response.data?.preferences || response.data || {};
  return normalizeNotificationPreferences(raw);
};

const updateNotificationPreferences = async (prefs) => {
  const payload = {
    email_notifications: Boolean(prefs.email_notifications),
    sms_notifications: Boolean(prefs.sms_notifications),
    course_updates: Boolean(prefs.course_updates),
  };
  const response = await apiClient.put(
    '/user/notifications/preferences',
    payload,
  );
  const raw = response.data?.preferences || payload;
  return {
    message: response.data?.message || 'تنظیمات اعلان‌ها با موفقیت ذخیره شد.',
    preferences: normalizeNotificationPreferences(raw),
  };
};

export {
  changePassword,
  DEFAULT_NOTIFICATION_PREFERENCES,
  getDashboardStats,
  getNotificationPreferences,
  getProfile,
  getUserEnrolledCourses,
  updateNotificationPreferences,
  updateProfile,
};
