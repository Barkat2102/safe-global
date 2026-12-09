import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../utils/helpers.js';

export const securityHeaders = helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false });
const limiter = ({ windowMs, limit, message, skipSuccessfulRequests = false }) => rateLimit({
  windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false, skipSuccessfulRequests,
  handler: (_req, _res, next) => next(new HttpError(429, message)),
});
export const apiLimiter = limiter({ windowMs: 60_000, limit: 600, message: 'Too many requests. Please slow down.' });
export const authLimiter = limiter({ windowMs: 10 * 60_000, limit: 60, message: 'Too many sign-in attempts. Try again in a few minutes.' });
export const adminLoginLimiter = limiter({ windowMs: 15 * 60_000, limit: 8, skipSuccessfulRequests: true, message: 'Too many failed admin login attempts. Try again in 15 minutes.' });
export const writeLimiter = limiter({ windowMs: 60_000, limit: 40, message: 'Too many requests. Please wait a moment.' });
