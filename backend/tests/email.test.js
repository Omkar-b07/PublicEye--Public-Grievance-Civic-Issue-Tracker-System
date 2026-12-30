import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTransport } from 'nodemailer';
import { passwordChanged, passwordReset } from '../email/password.js';
import { emailLayout } from '../email/layout.js';

const origin = 'https://publiceye.example.com';
const name = 'Mira <img onerror="x"> & Friends';
const token = 'a'.repeat(64);
const date = new Date('2026-12-28T10:35:00Z');

test('reset email escapes names and provides identical single-use links in HTML and text', () => {
  const { html, text, subject } = passwordReset(origin, name, token);
  const url = origin + '/reset-password#' + token;
  assert.equal(html.split('href="' + url + '"').length - 1, 2);
  assert.ok(text.includes(url));
  assert.ok(html.includes('Mira &lt;img onerror=&quot;x&quot;&gt; &amp; Friends'));
  assert.ok(!html.includes(name));
  assert.ok(!subject.includes(token) && !subject.includes(name));
  for (const part of [html, text]) {
    assert.match(part, /15 minutes/);
    assert.match(part, /Never share/);
  }
  assert.throws(() => emailLayout({ url: 'javascript:alert(1)' }), /Invalid email link/);
});

test('password change message includes a timestamp, sign-in link and security guidance', () => {
  const { html, text } = passwordChanged(origin, 'Mira', date);
  for (const part of [html, text]) {
    assert.ok(part.includes('Hello Mira,'));
    assert.match(part, /28 Dec 2026.*10:35 UTC/);
    assert.ok(part.includes(origin + '/login'));
    assert.match(part, /Secure your email account/);
    assert.doesNotMatch(part, /reset-password#/);
  }
});

test('both messages serialize as multipart mail with an inline PNG without SMTP', async () => {
  const transport = createTransport({ streamTransport: true, buffer: true, disableFileAccess: true, disableUrlAccess: true });
  for (const mail of [passwordReset(origin, name, token), passwordChanged(origin, name, date)]) {
    const { message } = await transport.sendMail({ from: 'service@example.org', to: 'person@example.org', ...mail });
    const mime = message.toString();
    for (const type of ['multipart/alternative', 'text/plain', 'text/html', 'image/png']) {
      assert.ok(mime.includes('Content-Type: ' + type));
    }
    assert.match(mime, /Content-Disposition: inline/);
    assert.ok(mime.includes('Content-ID: <' + mail.attachments[0].cid + '>'));
    assert.ok(mail.html.includes('cid:' + mail.attachments[0].cid));
  }
});
