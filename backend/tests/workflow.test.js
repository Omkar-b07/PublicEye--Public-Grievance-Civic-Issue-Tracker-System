import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixture.js';
import { session } from '../middleware/auth.js';
import User from '../models/User.js';
import Issue from '../models/Issue.js';
import Upvote from '../models/Upvote.js';

test('report lifecycle', async t => {
  const { app, request } = await fixture(t);
  async function account(role, key = role) {
    const user = await User.create({ name: key, email: key + '@example.org', role, password_hash: 'unused' });
    const token = session(user, app.locals.auth).access_token;
    return { id: user.id, get: path => request(path, { token }),
      post: (path, body = {}) => request(path, { token, body }),
      put: (path, body = {}) => request(path, { token, method: 'PUT', body }),
      remove: path => request(path, { token, method: 'DELETE' }) };
  }
  const citizen = await account('citizen');
  const other = await account('citizen', 'other');
  const admin = await account('admin');
  const roads = await account('department');
  const water = await account('department', 'water');
  const senior = await account('senior_authority');
  const report = { title: 'Lamp damaged', description: 'A loose streetlight', category: 'Street Lighting',
    latitude: '18.54', longitude: '73.8', priority: 'HIGH', address: 'Town square' };

  await t.test('role gates and validation', async () => {
    for (const path of ['/admin/issues', '/department/issues', '/escalation/issues']) {
      assert.equal((await citizen.get(path)).status, 403);
    }
    assert.equal((await roads.get('/admin/departments')).status, 403);
    assert.equal((await senior.get('/department/issues')).status, 403);
    assert.equal((await admin.post('/issues', report)).status, 403);
    for (const invalid of [{ title: '' }, { latitude: '90N' }, { longitude: 181 }, { category: {} }, { priority: 'bad' }]) {
      assert.equal((await citizen.post('/issues', { ...report, ...invalid })).status, 422);
    }
    for (const query of ['status=bad', 'priority=bad', 'limit=-1', 'search[a]=b', 'category[a]=b']) {
      assert.equal((await admin.get('/admin/issues?' + query)).status, 422);
    }
  });

  await t.test('only admins can page through limited directory fields', async () => {
    for (const actor of [citizen, roads, senior]) assert.equal((await actor.get('/admin/users')).status, 403);
    const first = await admin.get('/admin/users?limit=1');
    assert.equal(first.data.length, 1);
    assert.deepEqual(Object.keys(first.data[0]).sort(), ['created_at', 'id', 'name', 'role']);
    const second = await admin.get('/admin/users?limit=1&skip=1');
    assert.notEqual(first.data[0].id, second.data[0].id);
    assert.equal((await admin.get('/admin/users?limit=101')).status, 422);
    assert.equal((await admin.get('/admin/users?skip=-1')).status, 422);
  });

  const upload = bytes => {
    const body = new FormData();
    for (const [key, value] of Object.entries(report)) body.set(key, value);
    body.set('image', new Blob([bytes], { type: 'image/png' }), 'photo.png');
    return citizen.post('/issues', body);
  };
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  const created = await upload(png);
  assert.equal(created.status, 201);
  const { id, image_url } = created.data;
  const path = '/issues/' + id;
  const management = '/admin' + path;
  const assigned = '/department' + path;
  const escalation = '/escalation' + path;
  await t.test('upload, private report, scoped map and votes', async () => {
    assert.equal((await upload('wrong file')).status, 422);
    assert.equal((await upload(Buffer.alloc(10 * 1024 ** 2 + 1))).status, 413);
    assert.equal((await upload(png.subarray(0, 14))).status, 422);
    assert.equal(image_url, path + '/photo');
    assert.equal((await request(image_url)).status, 401);
    for (const actor of [other, roads, water]) assert.equal((await actor.get(image_url)).status, 404);
    for (const actor of [citizen, admin, senior]) {
      const photo = await actor.get(image_url);
      assert.equal(photo.status, 200);
      assert.equal(photo.headers.get('content-type'), 'image/webp');
      assert.match(photo.headers.get('cache-control'), /private, no-store/);
    }
    assert.equal(created.data.original_photo, undefined);
    assert.equal((await citizen.get(path)).data.original_photo, undefined);
    assert.equal((await citizen.get('/issues')).data[0].original_photo, undefined);
    assert.equal((await Issue.findById(id)).original_photo, undefined);
    assert.ok((await Issue.findById(id).select('+original_photo')).original_photo.length);
    assert.equal(created.data.creator.email, undefined);
    assert.equal((await other.get(path)).status, 403);
    assert.equal((await other.post(path + '/upvote')).status, 403);
    const marker = (await citizen.get('/issues/map')).data[0];
    assert.deepEqual([marker.id, marker.latitude, marker.longitude], [id, 18.54, 73.8]);
    assert.equal((await other.get('/issues/map')).data.length, 0);
    assert.equal((await admin.get('/issues/map')).data.length, 0);
    assert.equal((await citizen.post(path + '/upvote')).data.upvotes, 1);
    assert.equal((await citizen.get(path)).data.user_has_upvoted, true);
    assert.equal((await citizen.post(path + '/upvote')).data.upvotes, 0);
    assert.equal((await citizen.get('/issues?search=lamp&priority=high')).data.length, 1);
    assert.equal((await citizen.get('/issues?search=.*')).data.length, 0);
  });

  await t.test('duplicate review, rejection, status and deletion', async () => {
    const second = await other.post('/issues', report);
    const duplicate = '/issues/' + second.data.id;
    assert.equal((await admin.get(management + '/duplicates')).data.duplicates[0].id, second.data.id);
    assert.equal((await citizen.remove(duplicate)).status, 403);
    const rejected = (await admin.put('/admin' + duplicate + '/reject')).data;
    assert.equal(rejected.status, 'REJECTED');
    assert.equal(rejected.work_history.at(-1).event, 'Rejected by administrator');
    assert.equal((await admin.put('/admin' + duplicate + '/status', { status: 'bad' })).status, 422);
    assert.equal((await admin.put(duplicate + '/status', { status: 'pending' })).data.status, 'PENDING');
    await other.post(duplicate + '/upvote');
    assert.equal((await admin.remove('/admin' + duplicate)).status, 204);
    assert.equal(await Upvote.countDocuments(), 0);
  });

  await t.test('verified reports can be assigned and reviewed only by the assigned department', async () => {
    assert.equal((await admin.put(management + '/verify')).data.status, 'VERIFIED');
    assert.equal((await admin.get('/issues/map')).data.length, 1);
    assert.equal((await admin.get('/admin/departments')).data.length, 2);
    assert.equal((await admin.put(management + '/assign', { assigned_to: citizen.id })).status, 400);
    assert.equal((await admin.put(management + '/assign', { assigned_to: roads.id })).data.status, 'IN_PROGRESS');
    assert.equal((await roads.get('/department/issues')).data[0].id, id);
    assert.equal((await roads.get(image_url)).status, 200);
    assert.equal((await water.get(image_url)).status, 404);
    assert.equal((await water.get('/department/issues')).data.length, 0);
    assert.equal((await water.get(path)).status, 403);
    assert.equal((await water.put(assigned + '/resolve')).status, 403);
    assert.equal((await water.put(assigned + '/start')).status, 403);
    assert.equal((await citizen.put(assigned + '/start')).status, 403);
    assert.equal((await senior.put(assigned + '/resolve')).status, 403);
    assert.equal((await request(assigned + '/start', { method: 'PUT' })).status, 401);
    assert.equal((await roads.put(assigned + '/resolve')).status, 409);
    const starts = await Promise.all([roads.put(assigned + '/start'), roads.put(assigned + '/start')]);
    assert.deepEqual(starts.map(r => r.status).sort(), [200, 409]);
    const started = starts.find(r => r.status === 200).data;
    assert.equal(Date.parse(started.deadline_at) - Date.parse(started.created_at), 24 * 3600000);
    assert.deepEqual(started.work_history.map(entry => entry.event), ['Verified', 'Assigned to department', 'Work started']);
    assert.equal((await water.put(assigned + '/escalate')).status, 403);
    assert.equal((await roads.put(assigned + '/escalate')).status, 200);
    assert.equal((await roads.put(assigned + '/escalate')).status, 409);
    assert.equal((await senior.get('/escalation/issues')).data[0].id, id);
  });

  const repair = (bytes, type = 'image/png') => {
    const form = new FormData();
    form.set('remarks', 'Replaced the lamp');
    form.set('image', new Blob([bytes], { type }), 'after.png');
    return form;
  };
  await t.test('invalid or unauthorized repairs leave assignments intact', async () => {
    const resolve = assigned + '/resolve';
    assert.equal((await water.put(resolve, repair(png))).status, 403);
    assert.equal((await roads.put(resolve, repair(png.subarray(0, 12)))).status, 422);
    assert.equal((await roads.put(resolve, repair(png, 'image/jpeg'))).status, 422);
    assert.equal((await roads.put(resolve, repair(Buffer.alloc(10 * 1024 ** 2 + 1)))).status, 413);
    assert.equal((await roads.put(resolve, { remarks: 'x'.repeat(2001) })).status, 422);
    assert.equal((await roads.get(path)).data.status, 'IN_PROGRESS');
    assert.equal((await roads.get(assigned + '/photo')).status, 404);
  });

  await t.test('rejected assignments stay read-only and never receive an active SLA', async () => {
    const rejected = (await other.post('/issues', report)).data.id;
    const route = '/admin/issues/' + rejected;
    assert.equal((await admin.put(route + '/assign', { assigned_to: roads.id })).status, 409);
    await admin.put(route + '/verify');
    await admin.put(route + '/assign', { assigned_to: roads.id });
    await admin.put(route + '/reject');
    const item = (await roads.get('/department/issues')).data.find(i => i.id === rejected);
    assert.equal(item.deadline_at, null);
    assert.equal(item.work_history.at(-1).event, 'Rejected by administrator');
    for (const action of ['start', 'resolve', 'escalate']) {
      assert.equal((await roads.put('/department/issues/' + rejected + '/' + action)).status, 409);
    }
  });

  await t.test('a stale verification cannot undo work already started', async () => {
    assert.equal((await admin.put(management + '/verify')).status, 409);
    assert.equal((await roads.get(path)).data.status, 'IN_PROGRESS');
  });

  await t.test('authority reporting and actions require a privileged role and validated input', async () => {
    assert.equal((await request('/escalation/overview')).status, 401);
    for (const actor of [citizen, roads, water]) {
      assert.equal((await actor.get('/escalation/overview')).status, 403);
      assert.equal((await actor.get(escalation + '/photo')).status, 403);
      assert.equal((await actor.post('/escalation/auto-escalate')).status, 403);
      assert.equal((await actor.put(escalation + '/intervene')).status, 403);
      assert.equal((await actor.put(escalation + '/reopen', { remarks: 'Redo' })).status, 403);
    }
    assert.equal((await senior.get('/escalation/overview?department=bad')).status, 422);
    const overview = (await senior.get('/escalation/overview')).data;
    assert.equal(overview.issues.length, await Issue.countDocuments());
    assert.equal(overview.departments.length, 2);
    assert.ok(overview.issues.every(i => !i.created_by && !i.repair_photo));
    assert.ok(overview.departments.every(d => !d.email && !d.phone));
    for (const ids of [[], 'all', [{ $ne: null }], ['bad id']]) {
      assert.equal((await senior.post('/escalation/auto-escalate', { ids })).status, 422);
    }
    assert.equal((await senior.put(escalation + '/reopen', { remarks: 'Redo' })).status, 409);
    assert.equal((await senior.put(escalation + '/intervene', { remarks: {} })).status, 422);
  });

  await t.test('overdue escalation, resolution, dispute, intervention and feedback', async () => {
    await Issue.updateOne({ _id: id }, { escalated_at: null, created_at: new Date(Date.now() - 25 * 3600000) });
    assert.equal((await senior.get('/escalation/overdue')).data[0].id, id);
    const runs = await Promise.all([senior.post('/escalation/auto-escalate', { ids: [id] }),
      senior.post('/escalation/auto-escalate')]);
    assert.deepEqual(runs.map(r => r.data.count).sort(), [0, 1]);
    assert.equal((await Issue.findById(id)).work_history.filter(e => e.event === 'Automatically escalated').length, 1);
    const resolved = await roads.put(assigned + '/resolve', repair(png));
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.status, 'RESOLVED');
    assert.equal(resolved.data.work_history.at(-1).remarks, 'Replaced the lamp');
    assert.equal(resolved.data.has_repair_photo, true);
    assert.equal((await roads.get(image_url)).status, 200);
    assert.equal(resolved.data.repair_photo, undefined);
    assert.equal((await roads.get(assigned + '/photo')).headers.get('content-type'), 'image/webp');
    assert.equal((await water.get(assigned + '/photo')).status, 404);
    assert.equal((await citizen.get(assigned + '/photo')).status, 403);
    assert.equal((await roads.put(assigned + '/resolve')).status, 409);
    assert.equal((await roads.put(assigned + '/escalate')).status, 409);
    assert.equal((await other.post(path + '/flag-false')).status, 403);
    assert.equal((await citizen.post(path + '/flag-false')).data.is_false_resolution, true);
    assert.equal((await senior.get('/escalation/issues')).data[0].id, id);
    assert.equal((await roads.put(assigned + '/start')).status, 409);
    assert.equal((await roads.put(assigned + '/resolve')).status, 409);
    assert.equal((await senior.get(escalation + '/photo')).headers.get('content-type'), 'image/webp');
    assert.equal((await senior.put(escalation + '/reopen', { remarks: ' ' })).status, 422);
    assert.equal((await citizen.post(path + '/feedback', { rating: 3 })).status, 409);
    const reopened = (await senior.put(escalation + '/reopen', { remarks: 'Inspect again' })).data;
    assert.equal(reopened.status, 'IN_PROGRESS');
    assert.equal(reopened.assigned_to, roads.id);
    assert.equal(reopened.resolved_at, null);
    assert.equal(reopened.escalated_at, null);
    assert.equal(reopened.work_started_at, null);
    assert.equal(reopened.work_history.at(-1).remarks, 'Inspect again');
    assert.ok(reopened.work_history.at(-1).at);
    assert.equal((await senior.put(escalation + '/reopen', { remarks: 'Again' })).status, 409);
    assert.equal((await roads.put(assigned + '/start')).status, 200);
    assert.equal((await roads.put(assigned + '/resolve')).status, 200);
    assert.equal((await senior.put(escalation + '/intervene')).status, 409);
    assert.equal((await citizen.post(path + '/flag-false', { reason: {} })).status, 422);
    const dispute = await citizen.post(path + '/flag-false', { reason: 'Lamp still flickers' });
    assert.equal(dispute.data.work_history.at(-1).remarks, 'Lamp still flickers');
    const reviewed = (await senior.put(escalation + '/intervene')).data;
    assert.equal(reviewed.status, 'RESOLVED');
    assert.deepEqual(reviewed.work_history.slice(-2).map(e => e.event), ['Resolution disputed', 'Resolved by senior authority']);
    assert.equal((await senior.get('/escalation/issues')).data.length, 0);
    const feedback = { rating: 5, text: 'Fixed' };
    assert.equal((await other.post(path + '/feedback', feedback)).status, 403);
    assert.equal((await citizen.post(path + '/feedback', feedback)).data.feedback_rating, 5);
    assert.equal((await citizen.post(path + '/feedback', feedback)).status, 400);
    const final = (await citizen.get(path)).data;
    const times = [final.created_at, ...final.work_history.map(e => e.at)].map(Date.parse);
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
    assert.equal(final.work_history.filter(e => e.event === 'Work resolved').length, 2);
    assert.equal(final.work_history.at(-1).event, 'Citizen feedback');
    assert.equal((await admin.remove(path)).status, 204);
  });

  await t.test('normal repair accepts a single rating and records the final event', async () => {
    const issue = (await other.post('/issues', report)).data;
    const route = '/issues/' + issue.id;
    await admin.put('/admin' + route + '/verify');
    await admin.put('/admin' + route + '/assign', { assigned_to: water.id });
    await water.put('/department' + route + '/start');
    await water.put('/department' + route + '/resolve', { remarks: 'Completed' });
    assert.equal((await other.get(route)).data.status, 'RESOLVED');
    const results = await Promise.all([4, 5].map(rating => other.post(route + '/feedback', { rating })));
    assert.equal(results.filter(r => r.status === 200).length, 1);
    const saved = (await other.get(route)).data;
    assert.equal(saved.feedback_rating, results.find(r => r.status === 200).data.feedback_rating);
    assert.equal(saved.work_history.filter(e => e.event === 'Citizen feedback').length, 1);
    assert.equal((await other.post(route + '/flag-false')).status, 409);
  });
});
