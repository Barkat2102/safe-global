// import { Router } from 'express';
// import * as store from '../services/store.js';
// import * as auth from '../controllers/auth.controller.js';
// import * as m from '../controllers/member.controller.js';
// import * as a from '../controllers/admin.controller.js';
// import * as wdc from '../controllers/withdraw.controller.js';
// import * as notif from '../controllers/notifications.controller.js';
// import { sseHandler } from '../services/events.js';
// import { requireAuth, requireAdmin, blockImpersonatedWrites } from '../middleware/auth.js';
// import { authLimiter, adminLoginLimiter, writeLimiter } from '../middleware/security.js';

// const r = Router();
// r.get('/health', (_req, res) => res.json({ success: true, store: store.getMode(), time: new Date().toISOString() }));

// // public
// r.get('/public/stats', m.publicStats);
// r.get('/public/events', sseHandler);
// r.get('/public/payout-time', m.payoutTime);
// r.get('/packages', m.packages);

// // auth
// r.get('/auth/status', auth.getAuthStatus);
// r.get('/auth/sponsor/:code', authLimiter, auth.getSponsor);
// r.get('/auth/nonce', authLimiter, auth.getNonce);
// r.post('/auth/verify', authLimiter, auth.verify);
// r.post('/auth/admin-login', adminLoginLimiter, auth.adminLogin);

// // member panel
// const w = [writeLimiter, requireAuth, blockImpersonatedWrites];
// r.get('/me/dashboard', requireAuth, m.dashboard);
// r.get('/me/rank', requireAuth, m.rankProgress);
// r.get('/me/team', requireAuth, m.teamSummary);
// r.get('/me/team/level/:n', requireAuth, m.teamLevel);
// r.get('/me/team/children', requireAuth, m.teamChildren);
// r.get('/me/incomes', requireAuth, m.incomes);
// r.get('/me/transactions', requireAuth, m.transactions);
// r.get('/me/wallet', requireAuth, wdc.wallet);
// r.post('/me/purchase', ...w, m.purchase);
// r.post('/me/purchase/onchain', ...w, m.purchaseOnchain);
// r.post('/me/stakes/:id/withdraw-principal', ...w, m.withdrawPrincipal);
// r.post('/me/deposit', ...w, m.deposit);
// r.post('/me/withdraw', ...w, wdc.withdraw);
// r.post('/me/withdraw/:id/voucher', ...w, wdc.reissue);
// r.post('/me/withdraw/:id/confirm', ...w, wdc.confirm);

// // admin panel
// const ad = Router();
// ad.use(requireAuth, requireAdmin);
// ad.get('/overview', a.overview);
// ad.get('/notifications', notif.list);
// ad.get('/users', a.users);
// ad.get('/users/:code', a.userDetail);
// ad.post('/users/:code/block', a.toggleBlock);
// ad.post('/users/:code/adjust', a.adjustBalance);
// ad.post('/users/:code/access', a.accessUser);
// ad.get('/deposits', a.deposits);
// ad.post('/deposits/:id/approve', a.approveDeposit);
// ad.post('/deposits/:id/reject', a.rejectDeposit);
// ad.get('/withdrawals', wdc.adminList);
// ad.post('/withdrawals/:id/status', a.updateWithdrawal);
// ad.get('/ledger', a.ledger);
// ad.get('/ledger/export', a.ledgerExport);
// ad.get('/packages/:id/buyers', a.packageBuyers);
// ad.post('/stakes/:id/check-payment', a.checkStakePayment);
// ad.get('/settings', a.getSettings);
// ad.put('/settings/:section', a.putSection);
// ad.post('/rates', a.setRate);
// ad.get('/payouts', a.payouts);
// ad.get('/system', a.system);
// ad.get('/audit', a.auditList);
// r.use('/admin', ad);

// export default r;



import { Router } from 'express';

import * as store from '../services/store.js';

import * as auth from '../controllers/auth.controller.js';
import * as m from '../controllers/member.controller.js';
import * as a from '../controllers/admin.controller.js';
import * as wc from '../controllers/withdraw.controller.js';

import {
  requireAuth,
  requireAdmin,
  blockImpersonatedWrites,
} from '../middleware/auth.js';

import {
  authLimiter,
  adminLoginLimiter,
  writeLimiter,
} from '../middleware/security.js';

const r = Router();

// ============================================================
// HEALTH
// ============================================================

r.get('/health', (_req, res) => {
  res.json({
    success: true,
    store: store.getMode(),
    time: new Date().toISOString(),
  });
});

// ============================================================
// PUBLIC
// ============================================================

r.get('/public/stats', m.publicStats);
r.get('/packages', m.packages);

// ============================================================
// AUTHENTICATION
// ============================================================

r.get('/auth/status', auth.getAuthStatus);
r.get('/auth/sponsor/:code', authLimiter, auth.getSponsor);
r.get('/auth/nonce', authLimiter, auth.getNonce);

r.post('/auth/verify', authLimiter, auth.verify);

r.post(
  '/auth/admin-login',
  adminLoginLimiter,
  auth.adminLogin
);

// ============================================================
// MEMBER PANEL
// ============================================================

const w = [
  writeLimiter,
  requireAuth,
  blockImpersonatedWrites,
];

r.get('/me/dashboard', requireAuth, m.dashboard);
r.get('/me/rank', requireAuth, m.rankProgress);

r.get('/me/team', requireAuth, m.teamSummary);
r.get('/me/team/level/:n', requireAuth, m.teamLevel);
r.get('/me/team/children', requireAuth, m.teamChildren);

r.get('/me/incomes', requireAuth, m.incomes);
r.get('/me/transactions', requireAuth, m.transactions);

// ============================================================
// MEMBER WALLET
// ============================================================

r.get('/me/wallet', requireAuth, wc.wallet);

// ============================================================
// PACKAGE PURCHASE
// ============================================================

r.post('/me/purchase', ...w, m.purchase);

r.post(
  '/me/purchase/onchain',
  ...w,
  m.purchaseOnchain
);

r.post(
  '/me/stakes/:id/withdraw-principal',
  ...w,
  m.withdrawPrincipal
);

// ============================================================
// DEPOSIT
// ============================================================

r.post('/me/deposit', ...w, m.deposit);

// ============================================================
// ON-CHAIN WITHDRAWAL
// ============================================================

// Create withdrawal and generate voucher
r.post(
  '/me/withdraw',
  ...w,
  wc.withdraw
);

// Reissue withdrawal voucher
r.post(
  '/me/withdraw/:id/voucher',
  ...w,
  wc.reissue
);

// Confirm on-chain withdrawal claim
r.post(
  '/me/withdraw/:id/confirm',
  ...w,
  wc.confirm
);

// ============================================================
// ADMIN PANEL
// ============================================================

const ad = Router();

ad.use(requireAuth, requireAdmin);

// Dashboard
ad.get('/overview', a.overview);

// Users
ad.get('/users', a.users);
ad.get('/users/:code', a.userDetail);

ad.post('/users/:code/block', a.toggleBlock);
ad.post('/users/:code/adjust', a.adjustBalance);
ad.post('/users/:code/access', a.accessUser);

// Deposits
ad.get('/deposits', a.deposits);
ad.post('/deposits/:id/approve', a.approveDeposit);
ad.post('/deposits/:id/reject', a.rejectDeposit);

// Withdrawals
ad.get('/withdrawals', a.withdrawals);

ad.post(
  '/withdrawals/:id/status',
  a.updateWithdrawal
);

// Ledger
ad.get('/ledger', a.ledger);
ad.get('/ledger/export', a.ledgerExport);

// Package buyers
ad.get('/packages/:id/buyers', a.packageBuyers);

// Stake payment verification
ad.post(
  '/stakes/:id/check-payment',
  a.checkStakePayment
);

// Settings
ad.get('/settings', a.getSettings);
ad.put('/settings/:section', a.putSection);
ad.post('/rates', a.setRate);

// Payouts
ad.get('/payouts', a.payouts);

// NOTE:
// runDaily and runMonthly routes are not registered
// because these controller functions are not currently exported.

// System
ad.get('/system', a.system);
ad.get('/audit', a.auditList);

// Register admin router
r.use('/admin', ad);

export default r;
