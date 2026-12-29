import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, filterRows, filterError, performanceByTeam, breakdown, csv, teamCSV, analyticsCSV } from '../src/utils/authority.js';

const now = Date.parse('2026-03-01');
const teams = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
const base = { status: 'RESOLVED', assigned_to: 'a', category: 'Water', created_at: '2026-01-01',
  deadline_at: '2026-01-02', resolved_at: '2026-01-02', feedback_rating: 4 };
const rows = [base, { ...base, resolved_at: '2026-01-03', feedback_rating: 2 },
  { ...base, feedback_rating: null, is_false_resolution: true, escalated_at: '2026-01-04' },
  { ...base, status: 'IN_PROGRESS', feedback_rating: null, resolved_at: null },
  { status: 'REJECTED', created_at: '2026-02-28T23:59:59Z' }];

test('authority metrics distinguish open disputes and overdue work from timely resolutions', () => {
  const stats = summarize(rows, now);
  assert.deepEqual(stats, { total: 5, active: 2, resolved: 2, overdue: 1, escalated: 1, disputed: 1,
    hours: 36, completion: 40, compliance: 50, measured: 2, onTime: 1, rating: 3, ratings: 2 });
  const [a, b] = performanceByTeam(rows, teams, now);
  assert.equal(a.completion, 50);
  assert.equal(b.completion, null);
  assert.equal(b.compliance, null);
  assert.equal(b.rating, null);
  assert.equal(summarize([{ ...base, resolved_at: null }], now).hours, null);
  assert.equal(summarize([{ ...base, deadline_at: null }], now).compliance, null);
  assert.equal(summarize(Array(211).fill(base), now).total, 211);
  assert.deepEqual(breakdown(rows).months.map(m => m.value), [4, 1]);
  assert.equal(breakdown(rows).statuses.find(i => i.name === 'Disputed').value, 1);
});

test('inclusive UTC date filters, department isolation and invalid ranges', () => {
  assert.equal(filterRows(rows, { department: 'a' }).length, 4);
  assert.equal(filterRows(rows, { from: '2026-02-28', to: '2026-02-28' }).length, 1);
  assert.ok(filterError({ department: 'missing' }, teams));
  assert.ok(filterError({ from: '2026-02-30' }, teams));
  assert.ok(filterError({ from: '2026-02-02', to: '2026-02-01' }, teams));
});

test('CSV exports quote cells, neutralize formula prefixes and omit private fields', () => {
  for (const value of ['=1+2', ' +123', '-2', '@SUM(1)', '\t=1', '\r1', '\n2', '\u200B=3']) {
    assert.ok(csv([[value]]).startsWith('\uFEFF"\''));
  }
  assert.ok(csv([['a,"b"']]).includes('"a,""b"""'));
  const input = [{ ...base, feedback_text: 'private', category: '=1' }];
  const exported = analyticsCSV(summarize(input, now), breakdown(input));
  assert.ok(!exported.includes('private'));
  assert.ok(exported.includes("'=1"));
  const data = teamCSV([{ name: '@name', email: 'private', rating: null }]);
  assert.ok(data.includes("'@name") && !data.includes('private') && !data.includes('null'));
});
