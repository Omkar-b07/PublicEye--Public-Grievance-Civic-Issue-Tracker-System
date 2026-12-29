export function invalid(detail, status = 422) {
  const error = new Error(detail);
  error.status = status;
  error.publicMessage = detail;
  throw error;
}

export function text(value, field, max, min = 1) {
  if (typeof value !== 'string' || value.trim().length < min || value.length > max || value.includes('\0')) {
    invalid(`Enter a valid ${field} (${min}–${max} characters).`);
  }
  return value.trim();
}

export function emailAddress(value) {
  const email = text(value, 'email address', 254).toLowerCase();
  if (!/^[^\s@<>(),;:\\"]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) invalid('Enter a valid email address.');
  return email;
}

export function phoneNumber(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const number = text(value, 'phone number', 28).replace(/[\s()-]/g, '');
  if (!/^\+?[0-9]{7,15}$/.test(number)) invalid('Enter a phone number with 7 to 15 digits.');
  return number;
}

export function newPassword(value, confirmation) {
  if (typeof value !== 'string' || value.trim().length < 8 || Buffer.byteLength(value) > 72 || value.includes('\0')) {
    invalid('Use at least 8 characters and at most 72 bytes for your password.');
  }
  if (value !== confirmation) invalid('Passwords do not match.');
  return value;
}

export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
