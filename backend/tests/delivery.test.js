import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emailSender } from '../utils/recovery.js';

const common = { FRONTEND_URL: 'https://civic.example.org', MAIL_FROM: 'PublicEye <mail@example.org>' };
const brevo = { ...common, EMAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'mock-only' };
const smtp = { ...common, SMTP_HOST: 'smtp.example.org', SMTP_USER: 'user', SMTP_PASS: 'mock-only' };
const recipient = 'citizen@example.org';
const token = 'c'.repeat(64);

test('Brevo uses HTTPS, a hosted logo, HTML and text, and stable event keys', async () => {
  const calls = [];
  const mail = emailSender(brevo, { request: async (url, options) => {
    calls.push({ url, options });
    return Response.json({ messageId: 'accepted' }, { status: 201 });
  } });
  await mail.sendReset(recipient, token, 'Mira <&>');
  await mail.sendReset(recipient, token, 'Mira <&>');
  await mail.sendPasswordChanged(recipient, 'Mira <&>', new Date('2026-12-30T11:00:00Z'));
  const messages = calls.map(({ url, options }) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers['api-key'], brevo.BREVO_API_KEY);
    assert.equal(options.headers['Content-Type'], 'application/json');
    assert.ok(options.signal instanceof AbortSignal);
    const body = JSON.parse(options.body);
    assert.deepEqual(body.sender, { name: 'PublicEye', email: 'mail@example.org' });
    assert.deepEqual(body.to, [{ email: recipient }]);
    assert.ok(body.htmlContent.includes('src="https://civic.example.org/publiceye-email.png"'));
    assert.ok(body.htmlContent.includes('Mira &lt;&amp;&gt;'));
    assert.doesNotMatch(body.htmlContent, /cid:/);
    assert.ok(!body.attachment && !options.body.includes(brevo.BREVO_API_KEY));
    assert.ok(!body.subject.includes(recipient) && !body.subject.includes(token));
    assert.ok(!body.headers.IdempotencyKey.includes(token));
    return body;
  });
  const [first, repeat, notice] = messages;
  assert.equal(first.headers.IdempotencyKey, repeat.headers.IdempotencyKey);
  assert.notEqual(first.headers.IdempotencyKey, notice.headers.IdempotencyKey);
  for (const part of ['htmlContent', 'textContent']) {
    assert.ok(first[part].includes(common.FRONTEND_URL + '/reset-password#' + token));
    assert.match(first[part], /15 minutes/);
    assert.ok(notice[part].includes(common.FRONTEND_URL + '/login'));
    assert.ok(!notice[part].includes(token));
  }
});

test('provider errors are sanitized and never retried or sent via the other transport', async () => {
  for (const [status, reason] of [[401, 'authorization failed'], [403, 'authorization failed'],
    [429, 'rate limit reached'], [500, 'delivery rejected'], [503, 'delivery rejected'],
    [400, 'delivery rejected'], [201, 'acceptance could not be confirmed'], [0, 'transport unavailable']]) {
    let calls = 0;
    const mail = emailSender({ ...smtp, ...brevo }, {
      transport: () => assert.fail('Unexpected SMTP fallback'),
      request: async () => {
        calls++;
        if (!status) throw new Error('private diagnostics');
        return new Response('private diagnostics', { status });
      },
    });
    await assert.rejects(mail.sendReset(recipient, token), { message: 'Mail ' + reason + '.' });
    assert.equal(calls, 1);
  }
});

test('Brevo aborts slow requests with a bounded timeout', async t => {
  const controller = new AbortController();
  let timeout;
  t.mock.method(AbortSignal, 'timeout', ms => { timeout = ms; return controller.signal; });
  const mail = emailSender(brevo, { request: (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
    controller.abort();
  }) });
  await assert.rejects(mail.sendReset(recipient, token), { message: 'Mail request timed out.' });
  assert.equal(timeout, 10000);
});

test('incomplete and invalid configurations disable recovery without provider fallback', () => {
  for (const override of [{ BREVO_API_KEY: '' }, { BREVO_API_KEY: ' ' }, { MAIL_FROM: '' },
    { MAIL_FROM: 'bad' }, { FRONTEND_URL: '' }, { FRONTEND_URL: 'https://a:b@example.org' },
    { FRONTEND_URL: 'http://example.org' }, { EMAIL_PROVIDER: 'other' }]) {
    assert.equal(emailSender({ ...smtp, ...brevo, ...override }), null);
  }
  assert.equal(emailSender({ ...smtp, SMTP_PASS: '' }), null);
});

test('SMTP stays the default with TLS and inline CID mail', async () => {
  for (const settings of [smtp, { ...smtp, EMAIL_PROVIDER: 'smtp', SMTP_PORT: '465' }]) {
    let config;
    const mail = emailSender(settings, {
      request: () => assert.fail('Unexpected HTTPS request'),
      transport: options => {
        config = options;
        return { sendMail: async message => message };
      },
    });
    const result = await mail.sendReset(recipient, token, 'Mira');
    assert.equal(config.port, Number(settings.SMTP_PORT || 587));
    assert.equal(config.secure, config.port === 465);
    assert.ok(config.requireTLS && config.socketTimeout && config.connectionTimeout);
    assert.equal(result.from, common.MAIL_FROM);
    assert.ok(result.html.includes('cid:' + result.attachments[0].cid));
    assert.ok(result.text.includes('/reset-password#' + token));
  }
});
