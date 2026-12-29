import assert from 'node:assert/strict';
import { local, credentials, reportId } from './local.js';
import { check } from './check.js';
import { browse } from './browser.js';
import Issue from '../models/Issue.js';
import { deadlineFor } from '../utils/sla.js';

async function verify({ pages, tokens, api, login }) {
  const [citizen, admin, parks, senior] = pages;
  const rows = await Issue.find();
  const mine = rows.filter(r => r.created_by === 'demo-citizen0');
  const team = rows.filter(r => r.assigned_to === 'demo-parks');
  const late = r => !!deadlineFor(r) && deadlineFor(r) < new Date();
  const counts = list => [list.length, ...['PENDING','IN_PROGRESS','RESOLVED'].map(s => list.filter(r => r.status === s).length)];
  const done = rows.filter(r => r.status === 'RESOLVED' && !r.is_false_resolution);
  const active = rows.filter(r => !done.includes(r) && r.status !== 'REJECTED');
  async function totals(page, expected, selector = '.admin-metrics strong') {
    const values = page.locator(selector);
    await values.first().waitFor();
    const numbers = (await values.allTextContents()).map(Number);
    assert.deepEqual(numbers, expected, page.url() + ' totals ' + numbers + ' vs DB ' + expected);
    console.log(page.url(), numbers);
  }
  const view = (page, key) => page.goto(new URL('?view=' + key, page.url()).href, { waitUntil: 'domcontentloaded' });
  await totals(admin, [...counts(rows), rows.filter(late).length]);
  await totals(parks, [team.length, team.filter(r => r.status === 'IN_PROGRESS' && r.work_started_at).length,
    team.filter(r => done.includes(r)).length, team.filter(late).length, team.filter(r => active.includes(r) && r.escalated_at).length]);
  await totals(senior, [rows.length, active.length, done.length, rows.filter(late).length,
    active.filter(r => r.escalated_at).length, rows.filter(r => r.is_false_resolution).length]);
  await view(citizen, 'map');
  await totals(citizen, counts(mine), '.stats dd');
  await citizen.waitForFunction(n => document.querySelectorAll('.leaflet-marker-icon').length === n, mine.length);
  const id = reportId('finished0');
  await citizen.goto(new URL('/issue/' + id, citizen.url()).href);
  for (const alt of ['Before repair', 'After repair']) await citizen.getByAltText(alt).evaluate(img => img.decode());
  await citizen.getByText('Work resolved', { exact: true }).first().waitFor();
  await citizen.getByText('Report false resolution').waitFor();
  const get = (path, token) => fetch(api + path, { headers: { Authorization: 'Bearer ' + token } });
  assert.equal((await get('/demo/repairs/' + id, await login('citizen1'))).status, 404);
  assert.equal((await fetch(api + '/demo/repairs/' + id)).status, 401);
  const duplicates = await (await get('/admin/issues/' + reportId('pending0') + '/duplicates', tokens[1])).json();
  assert(duplicates.duplicates.length);
  for (const r of rows.filter(r => r.image_url)) assert((await get(r.image_url, tokens[1])).ok);
  await admin.locator('.admin-metrics button').nth(1).click();
  await admin.getByText('Deep pothole beside the bus bay', { exact: true }).first().waitFor();
  for (const [page, key] of [[admin,'analytics'], [parks,'performance'], [senior,'analytics']]) {
    await view(page, key);
    await page.locator('.recharts-surface').first().waitFor();
    console.log('Chart ready', page.url());
  }
  await view(senior, 'reports');
  for (const name of ['Analytics CSV','Department CSV']) {
    const downloaded = senior.waitForEvent('download');
    await senior.getByRole('button', { name }).click();
    const file = await downloaded;
    assert.equal(await file.failure(), null);
    let data = '';
    for await (const chunk of await file.createReadStream()) data += chunk.toString();
    assert(data.includes('Parks & Recreation') || data.includes('Resolved'));
    assert(!data.includes('@example.com'));
  }
  console.log('Map, images, protected access, history, pending queue, duplicates and CSV downloads passed.');
}

await local(async () => {
  const { anchor, accounts } = await credentials();
  await check(anchor);
  await browse(accounts, verify);
});
