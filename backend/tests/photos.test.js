import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { fixture } from './fixture.js';
import { createApp } from '../app.js';
import Issue from '../models/Issue.js';

test('original photos survive a new application instance and legacy paths remain scoped', async t => {
  const { request, app, base } = await fixture(t);
  async function signup(email) {
    const password = 'Test account only 22';
    const { data } = await request('/auth/signup', { body: { name: 'Test Person', email, password, confirmPassword: password } });
    return { Authorization: 'Bearer ' + data.access_token };
  }
  const headers = await signup('reporter@example.org');
  const stranger = await signup('another@example.org');
  const fields = { title: 'Lighting fault', description: 'Failed lamp', category: 'Street Lighting', latitude: 19, longitude: 74 };
  const png = await sharp({ create: { width: 2000, height: 1200, channels: 3, background: 'navy' } }).png().toBuffer();
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.set('image', new Blob([png], { type: 'image/png' }), 'test.png');
  const upload = () => fetch(base + '/issues', { headers, body: form, method: 'POST' });
  const created = await (await upload()).json();
  assert.ok(created.image_url?.startsWith('/issues/'));
  const url = created.image_url;
  const before = await fetch(base + url, { headers });
  const bytes = Buffer.from(await before.arrayBuffer());
  const metadata = await sharp(bytes).metadata();
  assert.equal(metadata.format, 'webp');
  assert.equal(metadata.width, 1600);
  assert.ok(bytes.length <= 3 * 1024 * 1024);
  const restarted = createApp({ JWT_SECRET: app.locals.auth.secret }).listen(0, '127.0.0.1');
  t.after(() => restarted.close());
  await once(restarted, 'listening');
  const after = await fetch('http://127.0.0.1:' + restarted.address().port + url, { headers });
  assert.equal(after.status, 200);
  assert.deepEqual(Buffer.from(await after.arrayBuffer()), bytes);

  // Simulate pre-upgrade files in the isolated fixture directory only.
  await mkdir(app.locals.uploadDir, { recursive: true });
  await writeFile(join(app.locals.uploadDir, 'existing.png'), png);
  const legacy = '/static/uploads/existing.png';
  assert.equal((await fetch(base + legacy, { headers })).status, 404);
  await Issue.create({ ...fields, created_by: created.created_by, image_url: legacy });
  assert.equal((await fetch(base + legacy)).status, 401);
  assert.equal((await fetch(base + legacy, { headers: stranger })).status, 404);
  const original = await fetch(base + legacy, { headers });
  assert.equal(original.status, 200);
  assert.deepEqual(Buffer.from(await original.arrayBuffer()), png);
  form.set('image', new Blob([png], { type: 'image/jpeg' }), 'wrong.jpg');
  assert.equal((await upload()).status, 422);
  assert.equal(await Issue.countDocuments(), 2);
});
