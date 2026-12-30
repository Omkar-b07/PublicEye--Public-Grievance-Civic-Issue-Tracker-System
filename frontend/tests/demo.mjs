import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { createSandbox } from '../src/demo/store.js';

const isolated = createSandbox('admin');
await assert.rejects(isolated.request({ method: 'delete', url: '/admin/issues/PE-1024' }));
await assert.rejects(isolated.request({ method: 'get', url: '/auth/me' }));
assert.equal(createSandbox('__proto__').user.role, 'citizen');

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const base = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH } : { channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let demo = false;
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (['xhr', 'fetch'].includes(request.resourceType())) {
      if (demo) errors.push('Unexpected network request ' + url.pathname);
      return route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return url.href.startsWith(base) ? route.continue() : route.abort();
  });
  await page.goto(base + 'login');
  const entry = page.getByRole('region', { name: 'Explore PublicEye' });
  assert.equal(await entry.getByRole('link').count(), 4);
  await page.evaluate(() => localStorage.setItem('token', 'untouched-session'));
  demo = true;
  await entry.getByText('Admin').click();
  const select = page.getByLabel('Switch demo role');
  const title = 'Pothole beside the bus stop';
  const row = page.locator('article').filter({ hasText: title });
  await row.getByText('Verify', { exact: true }).click();
  await page.getByLabel('Assign ' + title).selectOption('team-0');
  await row.getByText('In progress', { exact: true }).waitFor();
  await select.selectOption('department');
  await row.getByText('Start work').click();
  await row.getByText('Mark resolved').click();
  await page.getByPlaceholder('Describe the completed repair').fill('Resurfaced the bus lane.');
  await page.getByText('Confirm resolution').click();
  await row.getByText('Resolved', { exact: true }).first().waitFor();
  await select.selectOption('citizen');
  await page.getByText(title, { exact: true }).first().click();
  await page.getByText('Resolution feedback').waitFor();
  await select.selectOption('senior_authority');
  await page.getByText('Total complaints', { exact: true }).first().waitFor();
  await select.selectOption('admin');
  await page.getByText('Reset', { exact: true }).click();
  await row.getByText('Verify', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('token')), 'untouched-session');
  for (const [role, label] of Object.entries({ citizen: title, admin: title,
    department: 'Broken kerb at crossing', senior_authority: 'Total complaints' })) {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(base + 'demo?role=' + role);
    await page.getByText(label, { exact: true }).first().waitFor();
    assert.equal(await select.inputValue(), role);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), role);
  }
  assert.deepEqual(errors, []);
  console.log('Four demo roles, assignment, resolution, reset and isolation passed');
} finally {
  await browser?.close();
  server.httpServer.close();
}
