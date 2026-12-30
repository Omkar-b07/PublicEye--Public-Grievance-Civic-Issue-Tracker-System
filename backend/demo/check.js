import assert from 'node:assert/strict';
import sharp from 'sharp';
import path from 'node:path';
import Issue from '../models/Issue.js';
import User from '../models/User.js';
import { slaTarget } from '../utils/sla.js';
import { findSimilarIssues } from '../utils/duplicateDetection.js';
import { accounts, uploads } from './local.js';
import { records } from './records.js';
import { services } from './scenarios.js';

export async function check(anchor) {
  const expected = records(anchor);
  const rows = await Issue.find({ _id: { $in: expected.map(r => r._id) } }).select('+repair_photo');
  assert.equal(rows.length, 50);
  for (const account of accounts) assert(await User.exists(account), 'Missing or changed demo identity');
  const counts = {}, departments = {}, months = new Set(), ratings = new Set();
  for (const row of rows) {
    const original = expected.find(r => r._id === row.id);
    assert.equal(row.created_by, original.created_by);
    assert.equal(row.category, original.category);
    assert.equal(row.image_url, original.image_url);
    if (row.image_url) await sharp(path.join(uploads, path.basename(row.image_url))).stats();
    if (row.has_repair_photo) await sharp(row.repair_photo).stats();
    if (original.has_repair_photo) assert(row.has_repair_photo);
    if (row.assigned_to) {
      const service = services[row.assigned_to.slice(5)];
      assert.equal(service, row.category);
      departments[service] = (departments[service] || 0) + 1;
    } else assert(['PENDING','REJECTED','VERIFIED'].includes(row.status));
    counts[row.status] = (counts[row.status] || 0) + 1;
    months.add(row.created_at.toISOString().slice(0, 7));
    let last = row.created_at;
    for (const { event, at } of row.work_history) {
      assert(at >= last && at <= Date.now(), 'Invalid event sequence');
      if (event === 'Automatically escalated') assert(at > slaTarget(row));
      last = at;
    }
    if (row.feedback_rating) {
      assert(row.resolved_at && row.feedback_text);
      ratings.add(row.feedback_rating);
    }
  }
  const first = rows.find(r => r.id === expected[0]._id);
  assert(findSimilarIssues(first, rows, first.id).length);
  assert.equal(ratings.size, 5);
  console.log('Validated 18 identities and 50 seeded reports', counts, departments, [...months].sort());
  return rows;
}
