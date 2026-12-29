import express from 'express';
import cors from 'cors';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { createApp } from '../app.js';
import Issue from '../models/Issue.js';
import { citizenOnly, protect } from '../middleware/auth.js';
import { uploads, reportId } from './local.js';

const requireFrontend = createRequire(new URL('../../frontend/package.json', import.meta.url));
const host = '127.0.0.1';
const routes = ['/dashboard', '/admin', '/department', '/senior-authority'];
const ids = ['citizen0', 'admin', 'parks', 'senior'];

export async function browse(accounts, verify) {
  const { chromium } = requireFrontend('playwright-core');
  const { createServer: viteServer } = await import(pathToFileURL(requireFrontend.resolve('vite')).href);
  const api = 'http://' + host + ':' + (verify ? 8021 : 8020);
  const ports = ids.map((_, i) => (verify ? 5200 : 5190) + i);
  const origins = ports.map(p => 'http://' + host + ':' + p);
  const app = createApp({ JWT_SECRET: randomBytes(48).toString('hex'), CLIENT_ORIGINS: origins.join(','), UPLOAD_DIR: uploads });
  // Expose only the illustrative pair to its reporter, never other repair uploads.
  const demo = express();
  demo.locals.auth = app.locals.auth;
  demo.get('/demo/repairs/' + reportId('finished0'), cors({ origin: origins }), protect, citizenOnly, async (req, res) => {
    try {
      const row = await Issue.findOne({ _id: reportId('finished0'), created_by: req.user.id }).select('+repair_photo');
      if (!row?.repair_photo) return res.sendStatus(404);
      res.set('Cache-Control', 'private, no-store').type('image/webp').send(row.repair_photo);
    } catch { res.sendStatus(500); }
  });
  demo.use(app);
  const servers = [];
  async function listen(handler, port) {
    const server = createServer(handler);
    servers.push(server);
    server.listen(port, host);
    await once(server, 'listening');
  }
  let vite, browser;
  try {
    await listen(demo, Number(new URL(api).port));
    const root = fileURLToPath(new URL('../../frontend/', import.meta.url));
    vite = await viteServer({
      root, envDir: false, logLevel: 'error', cacheDir: 'node_modules/.vite-demo-' + ports[0],
      server: { middlewareMode: true, hmr: false, cors: false, fs: { allow: [root] } },
      define: { 'import.meta.env.VITE_API_URL': JSON.stringify(api), 'import.meta.env.VITE_PUBLIC_EYE_DEMO': '"true"' },
    });
    for (const port of ports) await listen(vite.middlewares, port);
    async function login(key) {
      const { email, password } = accounts.find(a => a._id === 'demo-' + key);
      const response = await fetch(api + '/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
      });
      assert(response.ok, 'Local demo login failed for ' + key);
      const { access_token, user } = await response.json();
      assert.equal(user.id, 'demo-' + key);
      return access_token;
    }
    const tokens = await Promise.all(ids.map(login));
    browser = await chromium.launch({ channel: 'chrome', headless: !!verify, args: ['--start-maximized'] });
    const context = await browser.newContext({ viewport: verify ? { width: 1440, height: 950 } : null,
      storageState: { cookies: [], origins: origins.map((origin, i) =>
        ({ origin, localStorage: [{ name: 'token', value: tokens[i] }] })) } });
    if (verify) await context.route('**/*', route => {
      const url = route.request().url();
      return url.startsWith('http://127.0.0.1:') || url.startsWith('blob:') ? route.continue() : route.abort();
    });
    const pages = [];
    for (const [i, path] of routes.entries()) {
      const page = await context.newPage();
      pages.push(page);
      page.setDefaultTimeout(15000);
      await page.goto(origins[i] + path, { waitUntil: 'domcontentloaded' });
      await page.locator(i ? '.admin-metrics strong' : '.leaflet-marker-icon').first().waitFor();
      console.log('Ready', path);
    }
    if (verify) await verify({ pages, tokens, api, login });
    else {
      await pages[0].bringToFront();
      console.log('Demo ready. Close the demo browser to stop.');
      await once(browser, 'disconnected');
    }
  } finally {
    await browser?.close();
    for (const server of servers) { server.close(); server.closeAllConnections(); }
    await vite?.close();
  }
}
