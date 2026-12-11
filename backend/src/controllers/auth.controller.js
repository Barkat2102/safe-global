import crypto from 'node:crypto';
import { ethers } from 'ethers';
import * as store from '../services/store.js';
import { HttpError, asyncHandler } from '../utils/helpers.js';
import { signToken } from '../middleware/auth.js';
import { ROOT } from '../config/constants.js';
import { config } from '../config/env.js';
import { cleanName } from '../utils/name.js';

const NONCE_TTL = 10 * 60 * 1000;
const shortWallet = (w) => `${String(w).slice(0, 6)}…${String(w).slice(-4)}`;
// The member's own name is shown everywhere; the short wallet is only a fallback for old accounts without a name.
const displayName = (u) => String(u.fullName || '').trim() || (u.walletAddress ? shortWallet(u.walletAddress) : u.referralCode);
// ---- admin brute-force lock (on top of the per-IP limiter) ----
const MAX_FAILS = 5; const LOCK_MS = 15 * 60 * 1000; const fails = new Map();
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const lockedFor = (e) => { const f = fails.get(e); return f && f.lockedUntil > Date.now() ? Math.ceil((f.lockedUntil - Date.now()) / 1000) : 0; };
function recordFail(e) {
  const now = Date.now(); const f = fails.get(e);
  const cur = f && now - f.firstAt < LOCK_MS ? f : { count: 0, firstAt: now, lockedUntil: 0 };
  cur.count += 1; if (cur.count >= MAX_FAILS) cur.lockedUntil = now + LOCK_MS; fails.set(e, cur);
}

export const adminLogin = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase(); const password = String(req.body?.password || '');
  if (!email) throw new HttpError(400, 'Admin email address is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (!password) throw new HttpError(400, 'Admin password is required.');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters long.');
  const wait = lockedFor(email);
  if (wait) { store.audit({ action: 'ADMIN_LOGIN_LOCKED', email, ip: req.ip }); throw new HttpError(429, `Too many failed attempts. Try again in ${Math.ceil(wait / 60)} minute(s).`); }
  const emailOk = safeEqual(email, config.adminEmail); const passOk = safeEqual(password, config.adminPassword);
  if (!(emailOk && passOk)) { recordFail(email); store.audit({ action: 'ADMIN_LOGIN_FAILED', email, ip: req.ip }); throw new HttpError(401, 'Invalid admin email or password.'); }
  fails.delete(email); store.audit({ action: 'ADMIN_LOGIN_OK', email, ip: req.ip });
  const root = store.userByCode(ROOT.code);
  const adminUser = { fullName: 'Platform Admin', walletAddress: root.walletAddress, referralCode: root.referralCode, email: config.adminEmail, isAdmin: true };
  res.json({ success: true, token: signToken(adminUser, true), isAdmin: true, user: adminUser });
});

export const getAuthStatus = asyncHandler(async (_req, res) => {
  const n = store.realUsers().length;
  res.json({ success: true, userCount: n, requiresSponsor: true, registrationOpen: store.settings().terms.registrationOpen });
});
export const getSponsor = asyncHandler(async (req, res) => {
  const s = store.userByCode(req.params.code);
  if (!s) throw new HttpError(404, 'Sponsor code not found. Check the code and try again.');
  res.json({ success: true, sponsor: { fullName: displayName(s), referralCode: s.referralCode, rank: s.rank, verified: true } });
});
export const getNonce = asyncHandler(async (req, res) => {
  const { address } = req.query; const isRegistration = req.query.isRegistration === 'true';
  if (!address || !ethers.isAddress(address)) throw new HttpError(400, 'A valid wallet address is required.');
  const wallet = address.toLowerCase(); const existing = store.userByWallet(wallet);
  if (!isRegistration && !existing) throw new HttpError(404, 'This wallet is not registered yet.', { notRegistered: true });
  if (isRegistration && existing) throw new HttpError(409, 'This wallet is already registered. Sign in instead.', { alreadyRegistered: true });
  const nonce = crypto.randomBytes(16).toString('hex'); const issuedAt = new Date().toISOString();
  const message = `Safe Global ${isRegistration ? 'Registration' : 'Sign-in'}\nWallet: ${wallet}\nNonce: ${nonce}\nIssued At: ${issuedAt}`;
  store.setNonce(wallet, { nonce, message, isRegistration, expiresAt: Date.now() + NONCE_TTL });
  res.json({ success: true, nonce, message, issuedAt });
});

function register({ wallet, sponsorCode, fullName }) {
  const name = cleanName(fullName);   // name is mandatory and validated (letters + spaces only)
  if (!store.settings().terms.registrationOpen) throw new HttpError(403, 'Registration is currently closed.');
  // A sponsor referral code is mandatory for EVERY new account (including the very first member).
  if (!sponsorCode) throw new HttpError(400, 'A valid sponsor referral code is mandatory.');
  const sp = store.userByCode(String(sponsorCode).trim().toUpperCase());
  if (!sp) throw new HttpError(400, 'A valid sponsor referral code is required.');
  const referredBy = sp.referralCode;
  return store.addUser(store.newUser({ fullName: name, walletAddress: wallet, referralCode: store.generateCode(), referredBy }));
}

export const verify = asyncHandler(async (req, res) => {
  const { address, signature, sponsorCode, fullName } = req.body || {};
  if (!address || !ethers.isAddress(address) || !signature) throw new HttpError(400, 'Wallet address and signature are required.');
  const wallet = address.toLowerCase(); const rec = store.takeNonce(wallet);
  if (!rec || rec.expiresAt < Date.now()) throw new HttpError(400, 'Sign-in challenge expired. Request a new one.');
  let rec2; try { rec2 = ethers.verifyMessage(rec.message, signature).toLowerCase(); } catch { throw new HttpError(401, 'Invalid signature.'); }
  if (rec2 !== wallet) throw new HttpError(401, 'Signature does not match this wallet.');
  let user = store.userByWallet(wallet);
  if (rec.isRegistration) { if (user) throw new HttpError(409, 'This wallet is already registered. Sign in instead.'); user = register({ wallet, sponsorCode, fullName }); }
  else if (!user) throw new HttpError(404, 'This wallet is not registered yet.', { notRegistered: true });
  if (user.blocked) throw new HttpError(403, 'This account has been suspended.');
  res.json({ success: true, token: signToken(user), user });
});