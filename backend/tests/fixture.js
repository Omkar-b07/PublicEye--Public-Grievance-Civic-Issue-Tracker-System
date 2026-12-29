import jwt from 'jsonwebtoken';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { createApp } from '../app.js';

const host = '127.0.0.1';

export async function staffAccounts(password) {
  const password_hash = await bcrypt.hash(password, 10);
  for (const role of ['admin', 'department', 'senior_authority']) {
    await User.create({ role, name: role === 'department' ? 'Roads division' : 'Test supervisor',
      email: role + '@example.org', password_hash });
  }
}

export async function fixture(t, config = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'publiceye-test-'));
  const probe = createServer().listen(0, host);
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));

  const mongo = spawn(process.env.MONGOD_BIN || 'mongod', [
    '--dbpath', dir, '--port', String(port), '--bind_ip', host, '--quiet', '--logpath', join(dir, 'test.log'),
  ], { windowsHide: true, stdio: 'ignore' });
  let server;
  t.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
    if (mongo.pid && mongo.exitCode === null && mongo.signalCode === null) {
      const stopped = once(mongo, 'exit');
      mongo.kill();
      await stopped;
    }
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  await once(mongo, 'spawn');
  const uri = `mongodb://${host}:${port}/publiceye_test`;
  for (let i = 0; ; i++) {
    if (mongo.exitCode !== null) throw new Error('Temporary MongoDB exited during startup.');
    try {
      const client = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 300 }).asPromise();
      await client.close();
      break;
    } catch (error) {
      if (i >= 45) throw error;
      await delay(100);
    }
  }
  await connectDB(uri);
  const app = createApp({ JWT_SECRET: randomBytes(32).toString('hex'), NODE_ENV: 'test', ...config, UPLOAD_DIR: join(dir, 'uploads') });
  server = app.listen(0, host);
  await once(server, 'listening');
  const base = `http://${host}:${server.address().port}`;
  async function request(path, { method, body, token, origin } = {}) {
    const headers = {};
    if (origin) headers.Origin = origin;
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body && !(body instanceof FormData) && !(body instanceof URLSearchParams)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const res = await fetch(base + path, { method: method || (body ? 'POST' : 'GET'), body, headers });
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    return { status: res.status, data, headers: res.headers };
  }
  return { base, request, app, dir };
}

export function googleCredentials(app, email) {
  const clientId = app.locals.auth.googleClientId;
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  // Replace only the certificate fetch. The Google library still checks the signature and claims.
  app.locals.auth.google.getFederatedSignonCertsAsync = async () => ({
    certs: { test: publicKey.export({ type: 'spki', format: 'pem' }) },
  });
  return (claims = {}) => jwt.sign({
    aud: clientId, iss: 'https://accounts.google.com', sub: '10001', name: 'Test User',
    email, email_verified: true, exp: Math.floor(Date.now() / 1000) + 3600, ...claims,
  }, privateKey, { keyid: 'test', algorithm: 'RS256' });
}
