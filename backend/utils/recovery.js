import { createHash, randomBytes } from 'node:crypto';
import { delivery } from '../email/delivery.js';
import { passwordReset, passwordChanged, resetMinutes } from '../email/password.js';
import User from '../models/User.js';

export function emailSender(env, adapters) {
  const { FRONTEND_URL } = env;
  let origin;
  try { origin = new URL(FRONTEND_URL); } catch { return null; }
  if (origin.username || origin.password) return null;
  const local = env.NODE_ENV !== 'production' && ['localhost', '127.0.0.1'].includes(origin.hostname);
  if (origin.protocol !== 'https:' && !(local && origin.protocol === 'http:')) return null;
  const deliver = delivery(env, origin.origin, adapters);
  if (!deliver) return null;
  return {
    sendReset: (email, token, name) => deliver(email, passwordReset(origin.origin, name, token), 'reset:' + token),
    sendPasswordChanged: (email, name, at) => deliver(email, passwordChanged(origin.origin, name, at), 'changed:' + at.toISOString()),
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
