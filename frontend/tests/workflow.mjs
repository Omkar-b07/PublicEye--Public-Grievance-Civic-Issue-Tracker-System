import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, readFile } from 'node:fs/promises';
import { queueFor, sortReports, timeLeft, history } from '../src/utils/department.js';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { fixture, staffAccounts, googleCredentials } from '../../backend/tests/fixture.js';


test('PublicEye browser workflow', { timeout: 120000 }, async t => {
  const port = 5243;
  const origin = 'http://127.0.0.1:' + port;
  const { app, base } = await fixture(t, { CLIENT_ORIGINS: origin, GOOGLE_CLIENT_ID: 'local-test-client' });
  const credential = googleCredentials(app, 'google@example.org')();
  const resetDelivery = new Promise(resolve => {
    app.locals.auth.sendReset = async (_, token) => resolve(token);
  });
  const server = await createServer({
    server: { host: '127.0.0.1', port, strictPort: true, hmr: false },
    define: { 'import.meta.env.VITE_API_URL': JSON.stringify(base) },
  });
  await server.listen();
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(45000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', d => d.accept());
  // No remote Google, geocoding or tile traffic in automated tests.
  await context.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith(base + '/') || url.startsWith(origin + '/') || url.startsWith('blob:')) return route.continue();
    if (url === 'https://accounts.google.com/gsi/client') return route.fulfill({
      contentType: 'application/javascript',
      body: `window.google = {accounts: {id: {
        initialize(config) { this.receive = config.callback },
        renderButton(el, options) {
          const button = document.createElement('button');
          button.textContent = options.text === 'continue_with' ? 'Continue with Google' : 'Unexpected button';
          button.className = 'btn w-full';
          button.onclick = () => this.receive({credential: window.location.pathname === '/signup' ? '${credential}' : 'invalid'});
          el.append(button);
        },
        disableAutoSelect() {}
      }}}`,
    });
    if (url.startsWith('https://nominatim.openstreetmap.org/')) return route.fulfill({ json: { display_name: 'Test street' } });
    return route.abort();
  });
  const heading = name => page.getByRole('heading', { name, exact: true }).first().waitFor();
  const button = name => page.getByRole('button', { name, exact: true }).first();
  const click = name => button(name).click();
  const link = name => page.getByRole('link', { name, exact: true }).first().click();
  const fill = (name, value) => page.locator('input[name="' + name + '"]').fill(value);
  const csv = async name => {
    const download = page.waitForEvent('download');
    await click(name);
    const file = await download;
    assert.equal(await file.failure(), null);
    return (await readFile(await file.path(), 'utf8')).split('\r\n');
  };
  const password = 'BrowserTest!1';
  const email = 'browser@example.org';
  const resize = (width, height = 844) => page.setViewportSize({ width, height });
  const checkLayout = async selector => {
    const initial = page.viewportSize();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await resize(width);
      const image = await page.locator(selector).evaluate(el => getComputedStyle(el, '::before').backgroundImage);
      assert.match(image, /cityscape/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), selector + ' at ' + width);
    }
    await page.setViewportSize(initial);
  };
  const snapshot = async label => {
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, label + ' overflow ' + overflow);
    await page.screenshot({ path: 'test-results/' + label + '.png', fullPage: true });
  };
  const logout = async () => {
    await click('Account menu');
    await page.locator('.pop').getByText('Log out').click();
    await heading('Welcome back');
    assert.equal(await page.evaluate(() => localStorage.getItem('token')), null);
  };
  const signIn = async (account, title, pass = password) => {
    await fill('email', account);
    await fill('password', pass);
    await click('Sign in');
    await heading(title);
  };
  await staffAccounts(password);
  await mkdir('test-results', { recursive: true });
  try {
    await page.goto(origin + '/dashboard');
    await heading('Welcome back');
    await button('Continue with Google').waitFor();
    await checkLayout('.poster');
    await snapshot('login');
    await page.evaluate(() => localStorage.setItem('token', 'expired'));
    await page.reload();
    await heading('Welcome back');
    assert.equal(await page.evaluate(() => localStorage.getItem('token')), null);
    await click('Continue with Google');
    await page.getByText(/Invalid Google/).waitFor();
    await resize(375);
    await link('Create an account');
    await button('Continue with Google').waitFor();
    await checkLayout('.poster');
    await snapshot('signup');
    await fill('name', 'Test citizen');
    await fill('email', email);
    await fill('password', password);
    await fill('confirmPassword', password);
    await click('Create account');
    await heading('My reports');
    await page.reload();
    await heading('My reports');
    await page.getByText('What needs fixing near you?').waitFor();
    await checkLayout('.hero');
    await snapshot('mobile-empty');
    await button('How it works').focus();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    assert.ok(await button('How it works').evaluate(el => document.activeElement === el));
    await click('Account menu');
    await click('Profile settings');
    await fill('name', 'New citizen');
    await fill('phone', '9876543210');
    await click('Save changes');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    console.log('login, Google rejection, signup, persistence, profile OK');

    await logout();
    await signIn(email, 'My reports');
    for (const [label, value] of [
      ['Roads', 'Roads & Sidewalks'], ['Waste', 'Sanitation & Waste'],
      ['Streetlights', 'Street Lighting'], ['Parks & trees', 'Parks & Recreation'],
    ]) {
      await click(label);
      assert.equal(await page.locator('select[name=category]').inputValue(), value);
      await click('Overview');
    }
    await click('Water supply');
    const category = page.locator('select[name=category]');
    assert.equal(await category.inputValue(), 'Water & Plumbing');
    await category.selectOption('Roads & Sidewalks');
    await heading('Report an issue');
    await page.locator('.leaflet-container').waitFor();
    await fill('title', 'Broken pavement on Main Road');
    await page.locator('textarea[name="description"]').fill('A paving slab has lifted near the crossing.');
    await page.locator('input[type=file]').setInputFiles('public/public-eye.png');
    await click('Submit report');
    await page.getByText('Select a location on the map.').waitFor();
    await click('Pin centre');
    const coordinates = await page.locator('small[role=status]').filter({ hasText: /-?\d+\.\d{5}, -?\d+\.\d{5}/ }).innerText();
    await click('Look up address');
    await page.waitForFunction(() => document.querySelector('[name=address]').value === 'Test street');
    await resize(320);
    await snapshot('mobile-report');
    await resize(768, 1024);
    await snapshot('tablet-report');
    await resize(320);
    // Hold only this request so the loading state is deterministic on fast machines.
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route(base + '/issues', async route => {
      await gate;
      await route.continue();
    }, { times: 1 });
    const created = page.waitForResponse(r => r.url() === base + '/issues' && r.request().method() === 'POST');
    try {
      await click('Submit report');
      await button('Submitting…').waitFor();
      assert.ok(await button('Submitting…').isDisabled());
    } finally { release(); }
    const saved = await (await created).json();
    assert.equal([saved.latitude, saved.longitude].map(n => n.toFixed(5)).join(', '), coordinates);
    await heading('My reports');
    await page.locator('.feed .report').waitFor();
    await checkLayout('.hero');
    await page.locator('.map-area .leaflet-marker-icon').waitFor();
    await click('View all');
    await heading('Broken pavement on Main Road');
    await click('Upvote');
    await page.locator('[aria-label="Upvote"][aria-pressed=true]').waitFor();
    await resize(390);
    await snapshot('mobile-citizen');
    await page.getByLabel('Search reports').fill('no such record');
    await heading('No matching reports');
    await click('Clear filters');
    await page.getByLabel('Filter by status').selectOption('PENDING');
    await heading('Broken pavement on Main Road');
    await click('Map');
    await page.locator('.leaflet-marker-icon').click();
    await link('Broken pavement on Main Road');
    await heading('Broken pavement on Main Road');
    await page.locator('.attachment').waitFor();
    await snapshot('mobile-detail');
    await resize(1366, 768);
    await link('Back to dashboard');
    await page.locator('.feed .report').waitFor();
    await snapshot('citizen');
    await logout();
    console.log('report, image, location, map, details, upvote and logout OK');

    await signIn('admin@example.org', 'Admin dashboard');
    const staffNav = async name => {
      if (page.viewportSize().width <= 950) await click('Open menu');
      await link(name);
    };
    const checkStaffWidths = async () => {
      const start = page.viewportSize();
      for (const width of [320, 390, 768, 960, 1024, 1280, 1440, 1920]) {
        await resize(width);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), page.url() + ' overflow at ' + width);
        if (!page.url().includes('/department')) assert.ok(await page.locator('.admin-actions').evaluateAll(groups => groups.every(group => {
          const centres = [...group.children].map(el => {
            const rect = el.getBoundingClientRect();
            return rect.top + rect.height / 2;
          });
          return Math.max(...centres) - Math.min(...centres) < 2;
        })), 'Actions misaligned at ' + width);
      }
      await page.setViewportSize(start);
    };
    await page.locator('.admin-record img').waitFor();
    await page.locator('.admin-record img').evaluate(img => img.decode());
    assert.equal(await page.locator('.admin-metrics button').count(), 5);
    await checkStaffWidths();
    await snapshot('admin-overview');
    const row = page.locator('article.admin-record');
    const reportId = (await row.locator('h3 a').getAttribute('href')).split('/').pop();
    assert.equal(reportId, saved.id);
    assert.equal(await row.locator('.admin-reference span').textContent(), '#' + reportId.slice(0, 8));
    assert.match(await row.locator('.admin-location').textContent(), /Test street/);
    assert.match(await row.locator('.admin-location a').getAttribute('href'), /^https:\/\/www.openstreetmap.org\/\?mlat=/);
    assert.equal(await row.locator('.admin-priority').textContent(), 'Medium priority');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async value => { window.copiedReport = value; },
      } });
    });
    await click('Copy full report ID');
    assert.equal(await page.evaluate(() => window.copiedReport), reportId);
    await page.evaluate(() => { delete navigator.clipboard; delete window.copiedReport; });
    await click('More actions');
    await page.keyboard.press('Escape');
    assert.equal(await button('More actions').getAttribute('aria-expanded'), 'false');
    await staffNav('Pending Verification');
    await heading('Pending Verification');
    await staffNav('Overview');
    await click('Profile Settings');
    await heading('Profile settings');
    await click('Cancel');
    for (const [card, query] of [['1 Total Reports', 'view=reports'], ['0 In Progress', 'status=IN_PROGRESS'],
      ['0 Resolved', 'status=RESOLVED'], ['0 Overdue', 'overdue=1']]) {
      await click(card);
      await heading('All Reports');
      assert.ok(page.url().includes(query));
      if (card.startsWith('0')) await heading('No matching reports');
      await staffNav('Overview');
    }
    await click('1 Pending Verification');
    await heading('Pending Verification');
    await page.getByLabel('Filter by category').selectOption('Roads & Sidewalks');
    await page.getByLabel('Filter by priority').selectOption('HIGH');
    await heading('No matching reports');
    await click('Clear filters');
    await click('Reject');
    await heading('Reject report?');
    await click('Cancel');
    await click('More actions');
    await click('Delete report');
    await heading('Delete report?');
    await click('Cancel');
    await staffNav('Duplicate Reports');
    await click('Check duplicates');
    await heading('Possible duplicates');
    await click('Close');
    await staffNav('User Management');
    await page.getByLabel('Filter by role').selectOption('citizen');
    await page.getByLabel('Search users').fill('New citizen');
    await link('View reports (1)');
    await page.getByLabel('Search reports').fill('pavement');
    await page.getByLabel('Filter by status').selectOption('PENDING');
    await page.locator('article.admin-record').waitFor();
    await staffNav('Analytics');
    await heading('Analytics · 1 report');
    await page.locator('.recharts-pie').first().waitFor();
    await checkStaffWidths();
    await snapshot('analytics');
    await resize(360);
    await snapshot('mobile-analytics');
    await staffNav('All Reports');
    await click('More actions');
    await click('Check duplicates');
    await heading('Possible duplicates');
    await click('Close');
    await click('Verify');
    await page.getByLabel('Assign Broken pavement on Main Road').waitFor();
    await staffNav('Department Management');
    await page.getByLabel('Assign Broken pavement on Main Road').selectOption({ label: 'Roads division' });
    await link('Roads division');
    await page.locator('.admin-record .IN_PROGRESS').waitFor();
    await checkStaffWidths();
    await snapshot('mobile-admin');
    await logout();
    await signIn('department@example.org', 'Department dashboard');
    await button('Start work').waitFor();
    await page.getByText('Roads division', { exact: true }).first().waitFor();
    await checkStaffWidths();
    await snapshot('mobile-department');
    await resize(1440);
    await snapshot('department');
    await click('1 Assigned');
    await heading('Assigned Reports');
    await page.getByLabel('Search reports').fill('pavement');
    await page.getByLabel('Filter by status').selectOption('Assigned');
    await page.getByLabel('Filter by priority').selectOption('HIGH');
    await heading('No matching reports');
    await click('Clear filters');
    await page.getByLabel('Submitted from').fill('2099-01-01');
    await heading('No matching reports');
    await click('Clear filters');
    for (const sort of ['oldest', 'urgency', 'deadline', 'newest']) {
      await page.getByLabel('Sort reports').selectOption(sort);
      await button('Start work').waitFor();
    }
    await click('Start work');
    await button('Mark resolved').waitFor();
    await staffNav('Overview');
    await click('1 In Progress');
    await heading('Work in Progress');
    await click('Escalate');
    await click('Confirm escalation');
    await page.locator('.admin-flags').getByText(/Escalated/).waitFor();
    await staffNav('Escalated Reports');
    await resize(320);
    await click('Mark resolved');
    await page.getByLabel('Resolution remarks').fill('Repaired the paving.');
    await page.locator('input[type=file]').setInputFiles('public/public-eye.png');
    await page.locator('.preview img').waitFor();
    await click('Confirm resolution');
    await heading('No assignments in this view');
    await staffNav('Resolved Reports');
    await click('History');
    await page.getByText('Repaired the paving.').waitFor();
    for (const name of ['Before repair', 'After repair']) {
      await page.getByAltText(name).evaluate(img => img.decode());
    }
    await click('Close');
    await staffNav('Overdue Reports');
    await heading('No assignments in this view');
    await staffNav('Performance');
    await page.getByText('100% resolved').waitFor();
    await checkStaffWidths();
    await logout();
    await signIn(email, 'My reports');
    await page.locator('.feed .report').click();
    await click('Report false resolution');
    await page.getByText('Resolution disputed').waitFor();
    assert.equal(await button('Submit feedback').count(), 0);
    await logout();
    await signIn('department@example.org', 'Department dashboard');
    await page.getByText('Awaiting senior review').waitFor();
    assert.equal(await button('Mark resolved').count(), 0);
    await click('1 Escalated');
    await page.locator('.work-row').getByText('Disputed', { exact: true }).waitFor();
    await logout();
    await signIn('senior_authority@example.org', 'Senior authority');
    await button('1 Disputed complaints').waitFor();
    assert.ok(await button('Escalate overdue (0)').isDisabled());
    await checkStaffWidths();
    await snapshot('mobile-senior');
    await resize(1440);
    await snapshot('senior-overview');
    await staffNav('Department Performance');
    await page.getByRole('button', { name: 'Assigned', exact: true }).click();
    await checkStaffWidths();
    await click('Roads division');
    await heading('Reports and Export');
    assert.equal(await page.getByRole('combobox', { name: 'Department', exact: true }).locator('option:checked').textContent(), 'Roads division');
    const download = page.waitForEvent('download');
    await click('Department CSV');
    assert.equal((await download).suggestedFilename(), 'PublicEye-departments.csv');
    const pendingCSV = await readFile(await (await download).path(), 'utf8');
    assert.ok(pendingCSV.includes('"Roads division","1","1","0","0","","0","",""'));
    await staffNav('Analytics');
    // A single recorded month produces a point without a line segment.
    await page.locator('.authority-charts section:first-child svg circle').first().waitFor();
    await page.locator('.authority-plot .recharts-rectangle').first().waitFor();
    await page.locator('.recharts-pie').first().waitFor();
    await checkStaffWidths();
    await page.getByLabel('Submitted from (UTC)').fill('2099-01-01');
    await heading('No data to analyse');
    await click('Clear filters');
    await staffNav('Overdue Complaints');
    await heading('No matching complaints');
    await staffNav('Escalated Complaints');
    await button('Review').waitFor();
    await staffNav('Disputed Complaints');
    await click('Review');
    await page.getByText('Repaired the paving.').waitFor();
    await page.getByAltText('After repair').evaluate(img => img.decode());
    await click('Reopen');
    await click('Confirm reopening');
    await page.getByText(/Explain why/).waitFor();
    await page.getByLabel(/Decision remarks/).fill('Inspect the crossing again');
    await click('Confirm reopening');
    await heading('No matching complaints');
    await logout();
    await signIn('department@example.org', 'Department dashboard');
    await click('History');
    await page.getByText('Inspect the crossing again').waitFor();
    await click('Close');
    await click('Start work');
    await click('Mark resolved');
    await page.getByLabel('Resolution remarks').fill('Secured the remaining slab');
    await page.locator('input[type=file]').setInputFiles('public/public-eye.png');
    await click('Confirm resolution');
    await button('1 Resolved').waitFor();
    await logout();
    await signIn(email, 'My reports');
    await page.locator('.feed .report').click();
    await click('Report false resolution');
    await page.getByText('Resolution disputed').waitFor();
    await logout();
    await signIn('senior_authority@example.org', 'Senior authority');
    await staffNav('Disputed Complaints');
    await click('Review');
    await page.getByText('Secured the remaining slab').waitFor();
    await click('Reopen');
    await click('Back');
    await click('Intervene & resolve');
    await page.getByLabel(/Decision remarks/).fill('Repair confirmed');
    await click('Confirm resolution');
    await heading('No matching complaints');
    await staffNav('Overview');
    await heading('No reports need review');
    await logout();
    await signIn('admin@example.org', 'Admin dashboard');
    await button('1 Resolved').waitFor();
    await staffNav('Analytics');
    await page.locator('.admin-average strong').waitFor();
    assert.notEqual(await page.locator('.admin-average strong').textContent(), 'Not available');
    await logout();
    await signIn(email, 'My reports');
    await page.locator('.feed .report').click();
    await click('5 out of 5');
    await click('Submit feedback');
    await page.getByText(/Rating 5/).waitFor();
    await logout();
    await signIn('department@example.org', 'Department dashboard');
    await staffNav('Performance');
    await page.getByText('5.0 / 5').waitFor();
    await logout();
    await signIn('senior_authority@example.org', 'Senior authority');
    await button('1 Resolved complaints').waitFor();
    await staffNav('Reports and Export');
    const summary = await csv('Analytics CSV');
    for (const [key, value] of Object.entries({ total: 1, active: 0, resolved: 1, disputed: 0, completion: 100, rating: 5 })) {
      assert.ok(summary.includes('"Summary","' + key + '","' + value + '"'), key);
    }
    const teams = await csv('Department CSV');
    assert.match(teams[1], /^"Roads division","1","0","1","0","[0-9.]+","100","5","100"$/);
    await logout();
    console.log('analytics, verify, assignment, department work, escalation, review and feedback OK');

    await link('Forgot password?');
    await fill('email', email);
    await click('Send reset link');
    await page.getByText(/a reset link will be sent/).waitFor();
    // The API returns 202 before delivery to avoid disclosing whether an account exists.
    const reset = await Promise.race([
      resetDelivery,
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Mock reset email did not arrive')), 10000).unref();
      }),
    ]);
    await page.goto(origin + '/reset-password#' + reset);
    await fill('password', password + 'new');
    await fill('confirmPassword', password + 'new');
    await click('Save password');
    await page.getByText(/Password changed/).waitFor();
    await link('Back to sign in');
    await signIn(email, 'My reports', password + 'new');
    await logout();
    await link('Create an account');
    await click('Continue with Google');
    await heading('My reports');
    await page.getByText('What needs fixing near you?').waitFor();
    await logout();
    assert.deepEqual(errors, []);
    console.log('password recovery, new login, no browser exceptions OK');
  } catch (error) {
    await page.screenshot({ path: 'test-results/failure.png', fullPage: true });
    console.log('Browser errors', errors);
    throw error;
  }
});

test('department queues distinguish active work from disputes, rejections and completed escalations', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  const earlier = '2026-01-08T00:00:00Z';
  const later = '2026-01-11T00:00:00Z';
  const assigned = { status: 'IN_PROGRESS', created_at: earlier, deadline_at: earlier, priority: 'LOW' };
  const working = { ...assigned, priority: 'HIGH', work_started_at: earlier, deadline_at: later, escalated_at: earlier };
  const resolved = { ...working, status: 'RESOLVED', resolved_at: earlier };
  const disputed = { ...resolved, is_false_resolution: true };
  const rejected = { ...working, status: 'REJECTED' };
  const items = [assigned, working, resolved, disputed, rejected];
  assert.deepEqual(queueFor(items, 'working', now), [working]);
  assert.deepEqual(queueFor(items, 'overdue', now), [assigned]);
  assert.deepEqual(queueFor(items, 'escalated', now), [working, disputed]);
  assert.deepEqual(queueFor(items, 'resolved', now), [resolved]);
  assert.equal(sortReports([assigned, working], 'urgency')[0], working);
  assert.equal(sortReports([working, assigned], 'deadline')[0], assigned);
  assert.equal(timeLeft(NaN), null);
  assert.deepEqual(history({}), []);
});
