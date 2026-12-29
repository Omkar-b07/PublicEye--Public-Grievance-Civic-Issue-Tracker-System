import { readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import User from '../models/User.js';
import Issue from '../models/Issue.js';
import { local, accounts, credentials, uploads } from './local.js';
import { records } from './records.js';
import { check } from './check.js';

async function photos() {
  const base = new URL('../../frontend/src/assets/issues/', import.meta.url);
  const files = await readdir(base);
  const sources = { pothole: 'pothole_issue', lamp: 'broken_streetlight', leak: 'water_leak',
    bin: 'overflowing_garbage', branch: 'fallen_branch', track: null };
  const encode = url => sharp(fileURLToPath(url)).resize({ width: 960, withoutEnlargement: true }).webp().toBuffer();
  for (const [key, prefix] of Object.entries(sources)) {
    const source = prefix ? new URL(files.find(f => f.startsWith(prefix)), base)
      : new URL('./assets/track-before.jpg', import.meta.url);
    const data = await encode(source);
    try {
      await writeFile(path.join(uploads, 'demo-' + key + '.webp'), data, { flag: 'wx' });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  return encode(new URL('./assets/track-after.jpg', import.meta.url));
}

await local(async () => {
  const existing = await User.countDocuments({ _id: { $in: accounts.map(a => a._id) } });
  const { anchor, accounts: logins } = await credentials(!existing);
  const reports = records(anchor);
  assert.equal(new Set(reports.map(r => r._id)).size, 50);
  assert.deepEqual(['PENDING','IN_PROGRESS','RESOLVED','REJECTED'].map(s =>
    reports.filter(r => r.status === s).length), [10,18,18,4]);
  const repair = await photos();
  await User.createIndexes();
  let users = 0, issues = 0;
  for (const account of accounts) {
    const { password } = logins.find(a => a._id === account._id && a.email === account.email);
    const prior = await User.findOne({ $or: [{ _id: account._id }, { email: account.email }] }).select('+password_hash');
    if (prior) {
      assert(prior.id === account._id && prior.role === account.role && prior.email === account.email &&
        await bcrypt.compare(password, prior.password_hash), 'Demo account conflict. No credentials overwritten.');
      continue;
    }
    await User.create({ ...account, created_at: new Date(Date.parse(anchor) - 200 * 86400000),
      password_hash: await bcrypt.hash(password, 12) });
    users++;
  }
  for (const report of reports) {
    if (await Issue.exists({ _id: report._id })) continue;
    if (report.has_repair_photo) report.repair_photo = repair;
    await Issue.create(report);
    issues++;
  }
  console.log('Inserted', users, 'users and', issues, 'reports.');
  await check(anchor);
});
