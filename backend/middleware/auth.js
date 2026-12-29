import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export function session(user, config) {
  const access_token = jwt.sign({ sub: user.id, version: user.session_version ?? 0 }, config.secret, {
    algorithm: 'HS256', expiresIn: config.expiresIn,
  });
  return { access_token, token_type: 'bearer', user };
}

export async function protect(req, res, next) {
  const unauthorized = () => res.status(401).json({ detail: 'Please sign in again.' });
  const token = req.headers.authorization?.match(/^Bearer ([^ ]+)$/i)?.[1];
  if (!token) return unauthorized();
  let claims;
  try {
    claims = jwt.verify(token, req.app.locals.auth.secret, { algorithms: ['HS256'] });
  } catch { return unauthorized(); }
  if (typeof claims.sub !== 'string' || !Number.isFinite(claims.exp)) return unauthorized();

  // V1 tokens used the account email. A reset retires both V1 and V2 tokens.
  const lookup = claims.version === undefined ? { email: claims.sub } : { _id: claims.sub };
  try {
    const user = await User.findOne(lookup).select('+session_version');
    if (!user || (user.session_version ?? 0) !== (claims.version ?? 0)) return unauthorized();
    req.user = user;
    next();
  } catch (error) { next(error); }
}

const allow = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) return res.status(403).json({ detail: 'Access denied.' });
  next();
};

export const citizenOnly = allow('citizen');
export const adminOnly = allow('admin');
export const departmentOrAdmin = allow('department', 'admin');
export const seniorOrAdmin = allow('senior_authority', 'admin');
