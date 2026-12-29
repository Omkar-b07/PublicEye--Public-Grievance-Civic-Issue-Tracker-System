import { createHash, randomBytes } from 'node:crypto';
import { createTransport } from 'nodemailer';
import { passwordReset, passwordChanged, resetMinutes } from '../email/password.js';
import User from '../models/User.js';

export function emailSender(env) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, FRONTEND_URL } = env;
  const port = Number(SMTP_PORT || 587);
  if (![SMTP_HOST, SMTP_USER, SMTP_PASS, MAIL_FROM, FRONTEND_URL].every(Boolean)) return null;
  let origin;
  try { origin = new URL(FRONTEND_URL); } catch { return null; }
  const local = env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(origin.hostname);
  if (origin.protocol !== 'https:' && !(local && origin.protocol === 'http:')) return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  const transport = createTransport({
    host: SMTP_HOST, port, secure: port === 465, requireTLS: true,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    disableFileAccess: true, disableUrlAccess: true,
  });
  const deliver = (email, message) => transport.sendMail({ from: MAIL_FROM, to: { address: email }, ...message });
  return {
    sendReset: (email, token, name) => deliver(email, passwordReset(origin.origin, name, token)),
    sendPasswordChanged: (email, name, at) => deliver(email, passwordChanged(origin.origin, name, at)),
  };
}

export const digest = token => createHash('sha256').update(token).digest('hex');

export async function requestReset(email, send) {
  const token = randomBytes(32).toString('hex');
  const reset_digest = digest(token);
  const user = await User.findOneAndUpdate({
    email, password_hash: { $type: 'string' },
    $or: [{ reset_expires: null }, { reset_expires: { $lte: new Date(Date.now() + (resetMinutes - 1) * 60000) } }],
  }, { $set: { reset_digest, reset_expires: new Date(Date.now() + resetMinutes * 60000) } });
  if (!user) return;
  try {
    await send(user.email, token, user.name);
  } catch {
    await User.updateOne({ _id: user.id, reset_digest }, { $unset: { reset_digest: 1, reset_expires: 1 } });
    console.warn('Password reset delivery failed.');
  }
}
