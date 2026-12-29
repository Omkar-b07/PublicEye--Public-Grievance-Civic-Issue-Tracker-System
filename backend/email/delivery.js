import { createHmac } from 'node:crypto';
import { createTransport } from 'nodemailer';
import { emailAddress } from '../utils/validation.js';

const endpoint = 'https://api.brevo.com/v3/smtp/email';
const timeoutMs = 10000;

function senderFrom(value) {
  if (!value || /[\r\n]/.test(value)) return null;
  const parts = value.match(/^([^<>]+)\s*<([^<>]+)>$/);
  try {
    const email = emailAddress(parts ? parts[2] : value);
    const name = parts?.[1].trim().replace(/^"(.*)"$/, '$1');
    return name ? { email, name } : { email };
  } catch { return null; }
}

function brevo(key, sender, origin, request) {
  return async (email, message, event) => {
    // Stable for this event across requests, without sending the reset token as metadata.
    const IdempotencyKey = createHmac('sha256', key).update(JSON.stringify([email, event])).digest('hex');
    // Brevo's attachment schema has no CID field. Reuse the frontend copy of the same logo.
    const htmlContent = message.html.replace('cid:' + message.attachments[0].cid, origin + '/publiceye-email.png');
    const payload = { sender, to: [{ email }], subject: message.subject, htmlContent,
      textContent: message.text, headers: { IdempotencyKey } };
    const signal = AbortSignal.timeout(timeoutMs);
    let response;
    try {
      response = await request(endpoint, {
        method: 'POST', redirect: 'error', signal,
        headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error(signal.aborted ? 'Mail request timed out.' : 'Mail transport unavailable.');
    }
    // Never forward provider details or retry ambiguous deliveries (including via SMTP).
    if (response.status !== 201) {
      await response.body?.cancel().catch(() => {});
      if ([401, 403].includes(response.status)) throw new Error('Mail authorization failed.');
      if (response.status === 429) throw new Error('Mail rate limit reached.');
      throw new Error('Mail delivery rejected.');
    }
    try {
      const data = await response.json();
      if (typeof data?.messageId === 'string' && data.messageId.trim()) return;
    } catch { /* Discard untrusted responses and parsing details. */ }
    throw new Error('Mail acceptance could not be confirmed.');
  };
}

export function delivery(env, origin, { request = globalThis.fetch, transport = createTransport } = {}) {
  const provider = (env.EMAIL_PROVIDER ?? 'smtp').trim().toLowerCase();
  const from = env.MAIL_FROM?.trim();
  const sender = senderFrom(from);
  if (!sender) return null;
  if (provider === 'brevo') {
    const key = env.BREVO_API_KEY?.trim();
    if (!key || /\s/.test(key)) return null;
    return brevo(key, sender, origin, request);
  }
  if (provider !== 'smtp') return null;
  const port = Number(env.SMTP_PORT || 587);
  if (![env.SMTP_HOST, env.SMTP_USER, env.SMTP_PASS].every(v => v?.trim()) ||
      !Number.isInteger(port) || port < 1 || port > 65535) return null;
  const client = transport({
    host: env.SMTP_HOST, port, secure: port === 465, requireTLS: true,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: timeoutMs, greetingTimeout: timeoutMs, socketTimeout: 30000,
    disableFileAccess: true, disableUrlAccess: true,
  });
  return (email, message) => client.sendMail({ from, to: { address: email }, ...message });
}
