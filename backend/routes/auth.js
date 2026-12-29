import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { protect, session } from '../middleware/auth.js';
import { asyncRoute, invalid, text, emailAddress, phoneNumber, newPassword } from '../utils/validation.js';
import { requestReset, digest } from '../utils/recovery.js';

const router = express.Router();

router.get('/config', (req, res) => {
  const { sendReset, googleClientId } = req.app.locals.auth;
  res.json({ passwordRecovery: Boolean(sendReset), googleClientId });
});

router.post('/signup', asyncRoute(async (req, res) => {
  const name = text(req.body.name, 'full name', 100, 2);
  const email = emailAddress(req.body.email);
  const phone = phoneNumber(req.body.phone);
  const password = newPassword(req.body.password, req.body.confirmPassword);
  const user = await User.create({
    name, email, phone, password_hash: await bcrypt.hash(password, 12), role: 'citizen',
  });
  res.status(201).json(session(user, req.app.locals.auth));
}));

router.post('/login', asyncRoute(async (req, res) => {
  const email = text(req.body.username ?? req.body.email, 'email address', 254).toLowerCase();
  const { password } = req.body;
  if (typeof password !== 'string' || !password || password.length > 4096) invalid('Enter your password.');
  const user = await User.findOne({ email }).select('+password_hash +session_version');
  if (!user?.password_hash || !await bcrypt.compare(password, user.password_hash)) {
    invalid('Incorrect email or password.', 401);
  }
  res.json(session(user, req.app.locals.auth));
}));

router.post('/google', asyncRoute(async (req, res) => {
  const auth = req.app.locals.auth;
  if (!auth.google) invalid('Google sign-in is unavailable.', 503);
  const { credential } = req.body;
  const denied = () => invalid('Invalid Google sign-in. Please try again.', 401);
  if (typeof credential !== 'string' || credential.length > 8192 || credential.split('.').length !== 3) denied();
  let claims;
  try {
    const ticket = await auth.google.verifyIdToken({ idToken: credential, audience: auth.googleClientId });
    claims = ticket.getPayload();
  } catch { denied(); }
  if (!claims || typeof claims.sub !== 'string' || !claims.sub.trim() || claims.sub.length > 255 ||
      !claims.email || claims.email_verified !== true || claims.exp * 1000 <= Date.now()) denied();

  let user = await User.findOne({ google_sub: claims.sub }).select('+session_version');
  if (!user) {
    const email = emailAddress(claims.email);
    // Only an existing subject authenticates an existing user. Email collisions never link accounts.
    if (await User.exists({ email })) invalid('This email already has an account. Use your original sign-in method.', 409);
    user = await User.create({
      google_sub: claims.sub, email, role: 'citizen',
      name: text(claims.name || email.split('@')[0], 'name', 100),
    });
  }
  res.json(session(user, auth));
}));

router.get('/me', protect, (req, res) => res.json(req.user));

router.put('/me', protect, asyncRoute(async (req, res) => {
  const changes = {};
  if (req.body.name !== undefined) changes.name = text(req.body.name, 'full name', 100, 2);
  if (req.body.phone !== undefined) changes.phone = phoneNumber(req.body.phone);
  if (!Object.keys(changes).length) invalid('Provide a name or phone number.');
  const update = { $set: changes };
  if ('phone' in changes && !changes.phone) {
    delete changes.phone;
    update.$unset = { phone: 1 };
  }
  const user = await User.findByIdAndUpdate(req.user.id, update, { returnDocument: 'after', runValidators: true });
  res.json(user);
}));

router.use('/forgot-password', (req, res, next) => {
  if (!req.app.locals.auth.sendReset) return res.status(503).json({ detail: 'Password recovery is unavailable.' });
  next();
});

router.post('/forgot-password/request', (req, res) => {
  const email = emailAddress(req.body.email);
  // Respond independently of whether a password account exists or mail is delivered.
  requestReset(email, req.app.locals.auth.sendReset).catch(() => console.warn('Password reset request failed.'));
  res.status(202).json({ message: 'If this account uses a password, a reset link will be sent by email.' });
});

router.post('/forgot-password/reset', asyncRoute(async (req, res) => {
  const { token, new_password, confirmPassword } = req.body;
  const password = newPassword(new_password, confirmPassword);
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) invalid('Invalid or expired link.', 400);
  const password_hash = await bcrypt.hash(password, 12);
  const user = await User.findOneAndUpdate({
    reset_digest: digest(token), reset_expires: { $gt: new Date() }, password_hash: { $type: 'string' },
  }, {
    $set: { password_hash }, $unset: { reset_digest: 1, reset_expires: 1 }, $inc: { session_version: 1 },
  }, { returnDocument: 'after', projection: { email: 1, name: 1 } });
  if (!user) invalid('Invalid or expired link.', 400);

  // Notify only the winning reset. SMTP delays or failures cannot affect the saved password.
  const notify = req.app.locals.auth.sendPasswordChanged;
  const changedAt = new Date();
  if (notify) Promise.resolve().then(() => notify(user.email, user.name, changedAt))
    .catch(() => console.warn('Password change notification failed.'));
  res.json({ message: 'Password changed. Sign in with your new password.' });
}));

export default router;
