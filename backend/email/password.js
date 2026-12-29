import { emailLayout } from './layout.js';

export const resetMinutes = 15;

export function passwordReset(origin, name, token) {
  return emailLayout({
    subject: 'Reset your PublicEye password', section: 'Account security',
    title: 'Reset your password', name, status: `Expires in ${resetMinutes} minutes`,
    body: ['We received a request to reset your PublicEye password. Use the button below to choose a new one. This link works only once.'],
    action: 'Reset Password', url: origin + '/reset-password#' + encodeURIComponent(token), fallback: true,
    info: { title: 'Didn’t request a reset?', message: 'Ignore this email. Your password will stay the same. Never share this link with anyone.' },
  });
}

export function passwordChanged(origin, name, changedAt) {
  const when = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
  }).format(changedAt);
  return emailLayout({
    subject: 'Your PublicEye password was changed', section: 'Account security',
    title: 'Password changed', name, status: 'Update confirmed', success: true,
    body: ['Your PublicEye password was changed on ' + when + ' UTC.',
      'Your previous sessions have ended. Sign in again with your new password.'],
    action: 'Sign in to PublicEye', url: origin + '/login',
    info: { title: 'Wasn’t you?', message: 'Open PublicEye directly and use Forgot password to reset it immediately. Secure your email account and review recent activity.' },
  });
}
