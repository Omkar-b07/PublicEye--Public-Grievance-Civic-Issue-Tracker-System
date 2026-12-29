import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, googleCredentials } from './fixture.js';
import User from '../models/User.js';

test('Google Identity Services credentials', async t => {
  const clientId = 'publiceye-test.apps.googleusercontent.com';
  const { app, request } = await fixture(t, { GOOGLE_CLIENT_ID: clientId });
  const email = 'google@example.org';
  const credential = googleCredentials(app, email);
  const signIn = token => request('/auth/google', { body: { credential: token, role: 'admin' } });

  await t.test('invalid, expired, wrong audience, issuer and unverified email are denied', async () => {
    for (const token of ['invalid', credential({ exp: 1 }), credential({ aud: 'another-client' }),
      credential({ iss: 'example.org' }), credential({ email_verified: false }), credential({ sub: '' })]) {
      assert.equal((await signIn(token)).status, 401);
    }
    assert.equal(await User.countDocuments(), 0);
  });
  await t.test('new account is passwordless, citizen only and keyed by Google subject', async () => {
    const created = await signIn(credential());
    assert.equal(created.status, 200);
    assert.equal(created.data.user.role, 'citizen');
    assert.equal(created.data.user.google_sub, undefined);
    const record = await User.findOne().select('+google_sub +password_hash');
    assert.equal(record.google_sub, '10001');
    assert.equal(record.password_hash, undefined);
    const me = await request('/auth/me', { token: created.data.access_token });
    assert.deepEqual(me.data, created.data.user);
    const again = await signIn(credential({ email: 'new@example.org' }));
    assert.deepEqual(again.data.user, me.data);
    assert.equal((await request('/auth/login', { body: { email, password: 'nopassword' } })).status, 401);
    assert.equal((await signIn(credential({ sub: '10002' }))).status, 409);
    assert.equal(await User.countDocuments(), 1);
  });
  await t.test('reset requests never add a password to a Google-only account', async () => {
    let sent = false;
    app.locals.auth.sendReset = async () => { sent = true; };
    const result = await request('/auth/forgot-password/request', { body: { email } });
    assert.equal(result.status, 202);
    const user = await User.findOne({ email }).select('+reset_digest +password_hash');
    assert.equal(user.reset_digest, undefined);
    assert.equal(user.password_hash, undefined);
    assert.equal(sent, false);
  });
  await t.test('matching password account is never linked or modified', async () => {
    const admin = await User.create({ role: 'admin', name: 'Existing', email: 'admin@example.org', password_hash: 'unused' });
    assert.equal((await signIn(credential({ sub: '10003', email: admin.email }))).status, 409);
    assert.equal((await User.findById(admin.id).select('+google_sub')).google_sub, undefined);
  });
});
