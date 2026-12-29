import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fixture } from './fixture.js';
import User from '../models/User.js';
import { emailSender } from '../utils/recovery.js';

test('Brevo failures clear pending tokens and never revert a completed password reset', async t => {
  const { app, request } = await fixture(t);
  const email = 'local@example.org';
  const password = 'First test password';
  const registered = await request('/auth/signup', { body: { email, name: 'Mira', password, confirmPassword: password } });
  const calls = [];
  const warnings = [];
  t.mock.method(console, 'warn', (...args) => warnings.push(args.join(' ')));
  Object.assign(app.locals.auth, emailSender({
    EMAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'private-mock', MAIL_FROM: 'service@example.org',
    FRONTEND_URL: 'https://civic.example.org',
  }, { request: async (_, options) => {
    calls.push(JSON.parse(options.body));
    if (calls.length === 2) return Response.json({ messageId: 'accepted' }, { status: 201 });
    return new Response('private diagnostics', { status: calls.length === 1 ? 429 : 401 });
  } }));
  const waitUntil = async check => {
    for (let i = 0; i < 200; i++) {
      if (check()) return;
      await delay(10);
    }
    assert.fail('Mock delivery did not complete');
  };
  assert.deepEqual((await request('/auth/config')).data, { passwordRecovery: true, googleClientId: null });
  const forgot = address => request('/auth/forgot-password/request', { body: { email: address } });
  const failed = await forgot(email);
  assert.equal(failed.status, 202);
  assert.deepEqual(failed.data, (await forgot('unknown@example.org')).data);
  await waitUntil(() => warnings.length > 0);
  const record = await User.findOne({ email }).select('+reset_digest +reset_expires');
  assert.ok(!record.reset_digest && !record.reset_expires);
  const sendAgain = await Promise.all([forgot(email), forgot(email)]);
  assert.ok(sendAgain.every(r => r.status === 202));
  await waitUntil(() => calls.length >= 2);
  const token = calls[1].textContent.match(/#([a-f0-9]{64})/)[1];
  const newPassword = 'Replacement test password';
  const reset = () => request('/auth/forgot-password/reset', {
    body: { token, new_password: newPassword, confirmPassword: newPassword },
  });
  const results = await Promise.all([reset(), reset()]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 400]);
  await waitUntil(() => warnings.length >= 2);
  assert.equal(calls.length, 3);
  assert.ok(calls[2].textContent.includes('/login'));
  assert.equal((await request('/auth/me', { token: registered.data.access_token })).status, 401);
  assert.equal((await request('/auth/login', { body: { email, password: newPassword } })).status, 200);
  assert.ok(!JSON.stringify(warnings).includes(token));
  assert.deepEqual(warnings, ['Password reset delivery failed.', 'Password change notification failed.']);
});
