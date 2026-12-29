import { OAuth2Client } from 'google-auth-library';
import express from 'express';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import authRouter from './routes/auth.js';
import issuesRouter, { legacyPhoto } from './routes/issues.js';
import adminRouter from './routes/admin.js';
import departmentRouter from './routes/department.js';
import escalationRouter from './routes/escalation.js';
import { emailSender } from './utils/recovery.js';

const root = path.dirname(fileURLToPath(import.meta.url));

export function createApp(env = process.env) {
  const app = express();
  const production = env.NODE_ENV === 'production';
  const secret = env.JWT_SECRET;
  if (!secret?.trim() || (production && secret.trim().length < 32)) {
    throw new Error('Configure JWT_SECRET with at least 32 random characters.');
  }
  const minutes = Number(env.ACCESS_TOKEN_EXPIRE_MINUTES || 10080);
  if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 525600) throw new Error('Invalid access token expiry.');
  const googleClientId = env.GOOGLE_CLIENT_ID?.trim() || null;
  app.locals.auth = {
    secret, expiresIn: minutes * 60, ...emailSender(env), googleClientId,
    google: googleClientId ? new OAuth2Client(googleClientId) : null,
  };

  const origins = (env.CLIENT_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (production && (!origins.length || origins.some(value => {
    try {
      const url = new URL(value);
      return url.protocol !== 'https:' || url.origin !== value || value.includes('*');
    } catch { return true; }
  }))) throw new Error('Set CLIENT_ORIGINS to explicit HTTPS origins.');
  if (!production && !origins.length) origins.push('http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000');
  const proxyHops = Number(env.TRUST_PROXY_HOPS || 0);
  if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 10) throw new Error('Invalid proxy configuration.');
  if (proxyHops) app.set('trust proxy', proxyHops);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const origin = req.get('Origin');
    if (origin && !origins.includes(origin)) return res.status(403).json({ detail: 'Origin not allowed.' });
    next();
  });
  app.use(cors({ origin: origins }));
  const throttle = limit => rateLimit({
    windowMs: 15 * 60000, limit, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { detail: 'Too many attempts. Please try again later.' },
  });
  app.post('/auth/forgot-password/request', throttle(5));
  app.post('/auth/forgot-password/reset', throttle(5));
  app.post('/auth/*', throttle(25));
  app.put('/auth/me', throttle(25));
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  app.locals.uploadDir = env.UPLOAD_DIR || path.join(root, 'static', 'uploads');
  app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!req.body || Array.isArray(req.body)) return res.status(400).json({ detail: 'Invalid request body.' });
    next();
  });
  app.get('/health/live', (req, res) => res.json({ status: 'ok' }));
  app.get('/health/ready', async (req, res) => {
    const db = mongoose.connection;
    if (db.readyState === 1) {
      try {
        await db.db.command({ ping: 1 }, { timeoutMS: 2000 });
        return res.json({ status: 'ready' });
      } catch { /* Do not return connection details. */ }
    }
    res.status(503).json({ status: 'unavailable' });
  });
  app.use('/auth', authRouter);
  app.get('/static/uploads/:filename', legacyPhoto);
  app.use('/issues', issuesRouter);
  app.use('/admin', adminRouter);
  app.use('/department', departmentRouter);
  app.use('/escalation', escalationRouter);
  app.get('/', (req, res) => res.json({ message: 'PublicEye API', version: '2.0.0' }));
  app.use((req, res) => res.status(404).json({ detail: 'Not found.' }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.code === 11000) return res.status(409).json({ detail: 'This email or phone number is already in use.' });
    if (err.publicMessage) return res.status(err.status).json({ detail: err.publicMessage });
    if (err.code === 'LIMIT_FILE_SIZE' || err.status === 413) return res.status(413).json({ detail: 'Upload or request too large.' });
    if (err.name === 'MulterError' || err.name === 'ValidationError' || err.status === 400) {
      return res.status(400).json({ detail: 'Invalid request.' });
    }
    res.status(500).json({ detail: 'Internal server error.' });
  });
  return app;
}
