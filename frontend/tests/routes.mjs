import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

// Verify client-side guards and empty states without connecting to the configured API.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const base = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(8000);
  let role;
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href.startsWith(base)) return route.continue();
    if (!['xhr', 'fetch'].includes(route.request().resourceType())) return route.abort();
    const json = url.pathname.endsWith('/auth/me') ? { name: 'Route test', role }
      : url.pathname.endsWith('/escalation/overview') ? { issues: [], departments: [] }
      : url.pathname.endsWith('/config') ? {} : [];
    return route.fulfill({ json, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.goto(base + 'admin');
  await page.waitForURL(base + 'login');
  await page.evaluate(() => localStorage.setItem('token', 'route-test'));
  for (const [kind, path, title] of [
    ['citizen', 'dashboard', 'Welcome, Route!'], ['admin', 'admin', 'Admin dashboard'],
    ['department', 'department', 'Department dashboard'], ['senior_authority', 'senior-authority', 'Senior authority'],
  ]) {
    role = kind;
    await page.goto(base + (kind === 'citizen' ? 'department' : 'dashboard'));
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    await page.locator(kind === 'citizen' ? '.empty h3' : '.state h2').waitFor();
    assert.equal(page.url(), base + path);
    if (kind === 'citizen') {
      await page.goto(base + 'report');
      await page.getByRole('heading', { name: 'Report an issue' }).waitFor();
    }
    console.log(kind, 'redirect and dashboard OK');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
