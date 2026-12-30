import { test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { setTimeout as delay } from 'node:timers/promises';
import { fixture } from './fixture.js';
import User from '../models/User.js';

const password = 'Registration test 1';
const fields = { name: 'Local test', email: 'person@example.org', password, confirmPassword: password };

test('password accounts and profile', async t => {
  const { request, app } = await fixture(t);
  const signup = extra => request('/auth/signup', { body: { ...fields, ...extra } });
  const login = extra => request('/auth/login', { body: { ...fields, ...extra } });


  await t.test('invalid fields and mismatched passwords fail before insertion', async () => {
    for (const invalid of [{ email: {} }, { email: 'bad' }, { name: ' ' }, { phone: 'x' },
      { password: 'short', confirmPassword: 'short' }, { confirmPassword: null }, { password: 'a'.repeat(73) }]) {
      assert.equal((await signup(invalid)).status, 422);
    }
    assert.equal(await User.countDocuments(), 0);
  });

  const first = await signup({ role: 'admin', email: ' Person@EXAMPLE.org ' });
  const token = first.data.access_token;
  const me = () => request('/auth/me', { token });
  const edit = phone => request('/auth/me', { method: 'PUT', token, body: { phone, role: 'admin' } });
  await t.test('registration issues a citizen JWT and hides authentication data', async () => {
    assert.equal(first.status, 201);
    assert.equal(first.data.user.role, 'citizen');
    assert.equal(first.data.user.email, fields.email);
    assert.deepEqual((await me()).data, first.data.user);
    const record = await User.findOne().select('+password_hash');
    assert.ok(await bcrypt.compare(password, record.password_hash));
    assert.equal(first.data.user.password_hash, undefined);
    assert.equal((await login({ password: 'incorrect' })).status, 401);
    assert.equal((await login({})).status, 200);
  });

  await t.test('unique email and optional phone survive registration and profile changes', async () => {
    assert.equal((await signup({})).status, 409);
    assert.equal((await signup({ email: 'second@example.org' })).status, 201);
    assert.equal((await edit('9123456780')).data.role, 'citizen');
    assert.equal((await signup({ email: 'third@example.org', phone: '91234 56780' })).status, 409);
    assert.equal((await edit('')).data.phone, undefined);
    assert.equal((await signup({ email: 'third@example.org', phone: '9123456780' })).status, 201);
    assert.equal((await edit('9123456780')).status, 409);
  });

  await t.test('legacy account, form login and unexpired V1 JWT still work', async () => {
    await User.collection.insertOne({ _id: 'legacy', role: 'department', email: 'old@example.org', name: 'Old',
      password_hash: await bcrypt.hash('oldpwd', 10) });
    const body = new URLSearchParams({ username: 'old@example.org', password: 'oldpwd' });
    assert.equal((await request('/auth/login', { body })).data.user.role, 'department');
    const expired = jwt.sign({ sub: 'legacy', version: 0 }, app.locals.auth.secret, { expiresIn: -60 });
    assert.equal((await request('/auth/me', { token: expired })).status, 401);
    const legacy = jwt.sign({ sub: 'old@example.org' }, app.locals.auth.secret, { expiresIn: 60 });
    assert.equal((await request('/auth/me', { token: legacy })).data.id, 'legacy');
  });

});

test('password recovery', async t => {
  const { request, app } = await fixture(t);
  const token = (await request('/auth/signup', { body: fields })).data.access_token;
  const me = () => request('/auth/me', { token });
  const login = extra => request('/auth/login', { body: { ...fields, ...extra } });
  const reset = token => request('/auth/forgot-password/reset', {
    body: { token, new_password: 'Changing password', confirmPassword: 'Changing password' },
  });
  const forgot = email => request('/auth/forgot-password/request', { body: { email } });

  await t.test('no mail configuration disables recovery and old code endpoints are gone', async () => {
    assert.equal((await forgot(fields.email)).status, 503);
    assert.equal((await reset('bad')).status, 503);
    assert.equal((await request('/auth/otp/send', { body: {} })).status, 404);
  });

  await t.test('reset email is private, time limited, single-use and revokes sessions', async () => {
    const sent = [];
    const confirmations = [];
    let greetingName;
    app.locals.auth.sendReset = async (email, link, name) => {
      sent.push(link);
      greetingName = name;
    };
    app.locals.auth.sendPasswordChanged = async (email, name, at) => {
      confirmations.push({ email, name, at });
      throw new Error('Simulated transport failure');
    };
    const known = await forgot(fields.email);
    const unknown = await forgot('unknown@example.org');
    assert.equal(known.status, 202);
    assert.deepEqual(unknown.data, known.data);
    for (let i = 0; i < 100 && !sent.length; i++) await delay(10);
    assert.equal(sent.length, 1);
    assert.equal(greetingName, fields.name);
    assert.equal(JSON.stringify(known.data).includes(sent[0]), false);
    const record = await User.findOne({ email: fields.email }).select('+reset_digest');
    assert.ok(record.reset_digest && record.reset_digest !== sent[0]);
    assert.equal((await me()).data.reset_digest, undefined);
    await User.updateOne({ email: fields.email }, { reset_expires: new Date(0) });
    assert.equal((await reset(sent[0])).status, 400);
    assert.equal(confirmations.length, 0);
    await forgot(fields.email);
    for (let i = 0; i < 100 && sent.length < 2; i++) await delay(10);
    const attempts = await Promise.all([reset(sent[1]), reset(sent[1])]);
    assert.deepEqual(attempts.map(r => r.status).sort(), [200, 400]);
    assert.equal(confirmations.length, 1);
    assert.equal(confirmations[0].email, fields.email);
    assert.equal(confirmations[0].name, fields.name);
    assert.ok(confirmations[0].at instanceof Date);
    assert.equal((await me()).status, 401);
    assert.equal((await login({})).status, 401);
    assert.equal((await login({ password: 'Changing password' })).status, 200);
  });
});
