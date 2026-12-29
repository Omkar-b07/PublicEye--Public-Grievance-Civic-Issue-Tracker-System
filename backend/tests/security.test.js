import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import { fixture } from './fixture.js';
import User from '../models/User.js';
import Issue from '../models/Issue.js';

test('startup refuses missing secrets and unsafe production configuration', () => {
  assert.throws(() => createApp({}), /JWT_SECRET/);
  assert.throws(() => createApp({ NODE_ENV: 'production', JWT_SECRET: 'short' }), /JWT_SECRET/);
  assert.throws(() => createApp({ JWT_SECRET: 'dev', TRUST_PROXY_HOPS: 'true' }), /proxy/);
});

test('production protections', async t => {
  const origin = 'https://civic.example.org';
  const { request } = await fixture(t, { NODE_ENV: 'production', CLIENT_ORIGINS: origin });
  assert.equal(await User.countDocuments(), 0);
  assert.equal(await Issue.countDocuments(), 0);
  assert.equal((await request('/', { origin: 'https://other.example.org' })).status, 403);
  const res = await request('/auth/config', { origin });
  assert.equal(res.headers.get('access-control-allow-origin'), origin);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(res.data, { passwordRecovery: false, googleClientId: null });
  assert.equal((await request('/issues')).status, 401);
  assert.equal((await request('/auth/me', { token: 'invalid' })).status, 401);
  assert.equal((await request('/auth/google', { body: {} })).status, 503);
  for (let i = 0; i < 5; i++) {
    assert.equal((await request('/auth/forgot-password/request', { body: {} })).status, 503);
  }
  assert.equal((await request('/auth/forgot-password/request', { body: {} })).status, 429);
  for (let i = 0; i < 19; i++) assert.equal((await request('/auth/login', { body: {} })).status, 422);
  assert.equal((await request('/auth/login', { body: {} })).status, 429);
});
