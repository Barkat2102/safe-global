import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { ROOT } from '../config/constants.js';
import * as store from '../services/store.js';
import { HttpError } from '../utils/helpers.js';

export const signToken = (user, admin = false) => jwt.sign({ sub: user.walletAddress, uid: user.referralCode, admin }, config.jwtSecret, { expiresIn: '7d' });
// Read-only token an admin uses to look at a member's dashboard.
export const signImpersonationToken = (user, adminEmail) => jwt.sign({ sub: user.walletAddress, uid: user.referralCode, admin: false, imp: adminEmail || true }, config.jwtSecret, { expiresIn: config.impersonationTtl });

export function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Sign in to continue.'));
  try {
    const p = jwt.verify(token, config.jwtSecret);
    const user = p.admin ? store.userByCode(ROOT.code) : store.userByWallet(p.sub);
    if (!user) return next(new HttpError(401, 'Session is no longer valid. Please sign in again.'));
    if (user.blocked && !p.admin && !p.imp) return next(new HttpError(403, 'This account has been suspended. Contact support.'));
    req.user = user; req.isAdmin = Boolean(p.admin); req.impersonatedBy = p.imp || null;
    return next();
  } catch { return next(new HttpError(401, 'Your session expired. Please sign in again.')); }
}
export const requireAdmin = (req, _res, next) => (req.isAdmin ? next() : next(new HttpError(403, 'Admin access only.')));
export const blockImpersonatedWrites = (req, _res, next) => {
  if (!req.impersonatedBy) return next();
  store.audit({ action: 'IMPERSONATED_WRITE_BLOCKED', admin: String(req.impersonatedBy), member: req.user.referralCode, path: req.originalUrl.split('?')[0] });
  return next(new HttpError(403, 'Admin view is read-only. Actions must be done by the member.'));
};
