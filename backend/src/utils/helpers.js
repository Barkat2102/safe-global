export const r4 = (v) => Math.round((Number(v) + Number.EPSILON) * 1e4) / 1e4;
import { config } from '../config/env.js';
// "Business day" helpers. The names are historic: the day/month boundary is shifted by PAYOUT_TZ_OFFSET_MIN (default IST),
// so a day starts at 12:00 AM India time and every payout, report and job key uses the same boundary.
export const OFFSET_MS = config.payoutTzOffsetMin * 60000;
const shifted = (d) => new Date(new Date(d).getTime() + OFFSET_MS);
export const utcDate = (d = new Date()) => shifted(d).toISOString().slice(0, 10);
export const utcMonth = (d = new Date()) => shifted(d).toISOString().slice(0, 7);
export const dayStartMs = (date) => Date.parse(`${date}T00:00:00Z`) - OFFSET_MS;
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const isTxHash = (h) => typeof h === 'string' && /^0x[a-fA-F0-9]{64}$/.test(h);
export class HttpError extends Error {
  constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra; }
}
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const paginate = (arr, page = 1, limit = 20) => {
  const p = Math.max(1, Number(page) || 1); const l = Math.min(200, Math.max(1, Number(limit) || 20));
  return { items: arr.slice((p - 1) * l, p * l), page: p, limit: l, total: arr.length, pages: Math.max(1, Math.ceil(arr.length / l)) };
};