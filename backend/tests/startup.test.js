import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { startupFailure } from '../config/startupFailure.js';

const sensitive = 'mongodb+srv://fake:private@example.invalid/private-db person@example.invalid';
const mongo = error => startupFailure('MongoDB connection', error);

test('startup failures identify only known settings', () => {
  assert.equal(startupFailure('configuration', new Error('Set CLIENT_ORIGINS to explicit HTTPS origins.')), 'invalid CLIENT_ORIGINS');
  assert.equal(startupFailure('configuration', new Error('Configure JWT_SECRET with at least 32 random characters.')), 'invalid JWT_SECRET');
  assert.equal(startupFailure('missing MONGODB_URI'), 'missing MONGODB_URI');
  assert.equal(startupFailure('HTTP listener', new Error(sensitive)), 'HTTP listener failed');
});

test('unknown errors never expose driver messages, codes, stacks or index values', () => {
  const error = Object.assign(new Error(sensitive), { name: sensitive, code: sensitive, keyValue: { email: sensitive } });
  assert.equal(mongo(error), 'MongoDB connection failed');
  assert.equal(startupFailure('configuration', error), 'configuration error');
  assert.equal(startupFailure(sensitive, error), 'unknown startup error');
});

test('MongoDB errors distinguish credentials, permissions, invalid URI and DNS', () => {
  for (const [code, label] of [[18, 'authentication failed'], [13, 'insufficient database permissions'],
    ['ERR_INVALID_URL', 'invalid URI'], ['ENOTFOUND', 'DNS lookup failed'], ['ETIMEDOUT', 'network failure']]) {
    assert.equal(mongo({ code, message: sensitive }), 'MongoDB connection: ' + label);
  }
  assert.equal(mongo({ code: 8000, message: 'bad auth ' + sensitive }), 'MongoDB connection: authentication failed');
  assert.equal(mongo({ code: 8000, message: sensitive }), 'MongoDB connection failed');
});

test('server selection can contain a nested network or certificate cause', () => {
  const error = { name: 'MongooseServerSelectionError', message: sensitive };
  assert.equal(mongo(error), 'MongoDB connection: server selection failed');
  const servers = new Map([[sensitive, { error: { cause: { code: 'CERT_HAS_EXPIRED', message: sensitive } } }]]);
  assert.equal(mongo({ ...error, reason: { servers } }), 'MongoDB connection: TLS error');
});

test('index failures preserve the stage without revealing duplicate values', () => {
  for (const [code, label] of [[11000, 'duplicate key'], [85, 'index conflict'], [86, 'index conflict'], [13, 'insufficient database permissions']]) {
    const cause = { code, message: sensitive, keyValue: { email: sensitive } };
    assert.equal(mongo(new Error('MongoDB index initialization failed', { cause })), 'MongoDB index initialization: ' + label);
  }
});

test('Docker allowlist includes the startup modules imported by server.js', () => {
  const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const rules = read('.dockerignore').split(/\r?\n/);
  for (const [, path] of read('server.js').matchAll(/from ['"]\.\/(.+?)['"]/g)) {
    assert.ok(rules.includes('!' + path), 'Missing Docker allowlist entry for ' + path);
  }
});
