// import fs from 'node:fs';
// import path from 'node:path';
// import crypto from 'node:crypto';
// import mongoose from 'mongoose';
// import { config } from '../config/env.js';
// import { defaultSettings, INCOME_TYPES, ROOT } from '../config/constants.js';
// import { r4 } from '../utils/helpers.js';
// import { collections, LegacySnapshot, Package, Settings } from '../models/index.js';

// // The in-memory store keeps the existing business logic independent of the persistence backend.
// const COLS = ['users', 'stakes', 'ledger', 'deposits', 'withdrawals', 'audit', 'jobs'];
// const blank = () => ({ users: [], stakes: [], ledger: [], deposits: [], withdrawals: [], audit: [], jobs: [], settings: null });
// let state = blank();
// let mode = 'json';
// let mongoReady = false;
// let migrateSnapshots = false;
// let timer = null;
// let mongoRetry = 0;
// let closing = false;
// let keys = new Set();
// const byCode = new Map();
// const byWallet = new Map();
// const nonces = new Map();

// export const getMode = () => mode;
// export const uid = (p) => `${p}_${crypto.randomBytes(7).toString('hex')}`;

// function reindex() {
//   keys = new Set(state.ledger.filter((e) => e.key).map((e) => e.key));
//   byCode.clear(); byWallet.clear();
//   for (const u of state.users) { byCode.set(u.referralCode, u); byWallet.set(u.walletAddress, u); }
// }
// function readJson() {
//   try { if (fs.existsSync(config.dataFile)) return { ...blank(), ...JSON.parse(fs.readFileSync(config.dataFile, 'utf8')) }; }
//   catch (e) { console.error('JSON store unreadable:', e.message); }
//   return null;
// }

// export async function init() {
//   if (config.mongoUri) {
//     try {
//       await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
//       // Drop old indexes left from earlier versions (e.g. users.userId_1) and create the current ones.
//       // An old unique index on a field we no longer write makes every insert fail with E11000 duplicate key.
//       for (const Model of [...Object.values(collections), Package]) {
//         try { await Model.syncIndexes(); } catch (e) { console.warn(`[store] index sync ${Model.collection.name}:`, e.message); }
//       }
//       const [stored, settingsDoc, snapshots] = await Promise.all([
//         Promise.all(COLS.map((name) => collections[name].find().lean({ flattenMaps: true }))),
//         Settings.findById('settings').lean({ flattenMaps: true }),
//         LegacySnapshot.find().lean(),
//       ]);
//       const legacy = new Map(snapshots.map((doc) => [doc._id, doc.data]));
//       state = blank();
//       COLS.forEach((name, index) => {
//         const rows = stored[index].map(({ _id, ...row }) => row);
//         state[name] = rows.length ? rows : (legacy.get(name) || []);
//       });
//       if (settingsDoc) {
//         const { _id, ...settingsData } = settingsDoc;
//         state.settings = settingsData;
//       } else state.settings = legacy.get('settings') || null;
//       migrateSnapshots = snapshots.length > 0;
//       // MongoDB is empty: import the existing JSON file data into MongoDB once.
//       if (!COLS.some((name) => state[name].length) && !state.settings) state = readJson() || blank();
//       mongoReady = true;
//       mode = 'mongo';
//       console.log('[store] MongoDB connected');
//     } catch (e) {
//       // MongoDB is required: never fall back silently to the JSON file, or data would be saved in the wrong place.
//       throw new Error(`[store] Could not connect to MongoDB (${e.message}). Check MONGO_URI in backend/.env and your Atlas Network Access (IP whitelist).`);
//     }
//   } else {
//     if (!config.allowJsonStore) throw new Error('[store] MONGO_URI is empty. Set MONGO_URI in backend/.env (or USE_JSON_STORE=true for a local JSON-only test).');
//     state = readJson() || blank();
//   }
//   for (const c of COLS) if (!Array.isArray(state[c])) state[c] = [];
//   const d = defaultSettings();
//   state.settings = { ...d, ...(state.settings || {}), terms: { ...d.terms, ...(state.settings?.terms || {}) } };
//   if (!state.users.some((u) => u.referralCode === ROOT.code)) {
//     state.users.push(newUser({ fullName: ROOT.name, walletAddress: ROOT.wallet, referralCode: ROOT.code, referredBy: null, isRoot: true }));
//   }
//   reindex();
//   await flush();
// }

// export async function flush() {
//   clearTimeout(timer); timer = null;
//   try {
//     fs.mkdirSync(path.dirname(config.dataFile), { recursive: true });
//     const tmp = `${config.dataFile}.tmp`;
//     fs.writeFileSync(tmp, JSON.stringify(state));
//     fs.renameSync(tmp, config.dataFile);
//   } catch (e) { console.error('[store] JSON persist failed:', e.message); }
//   if (mode === 'mongo' && mongoReady) {
//     try {
//       await Promise.all(COLS.map(async (name) => {
//         const Model = collections[name];
//         const rows = state[name];
//         const idf = name === 'jobs' ? 'key' : 'id';   // job records are identified by their key
//         await Model.deleteMany({ [idf]: { $nin: rows.map((row) => row[idf]) } });
//         if (rows.length) {
//           await Model.bulkWrite(rows.map((row) => ({
//             replaceOne: { filter: { [idf]: row[idf] }, replacement: row, upsert: true },
//           })), { ordered: false });
//         }
//       }));
//       await Settings.replaceOne({ _id: 'settings' }, { ...state.settings, _id: 'settings' }, { upsert: true });
//       // Mirror every package (with live purchase numbers) into the "packages" collection.
//       const pkgs = (state.settings.packages || []).map((p) => {
//         const own = state.stakes.filter((x) => x.packageId === p.id);
//         const live = own.filter((x) => x.status === 'active');
//         return { ...p, sold: own.length, activeStakes: live.length, totalStaked: r4(own.reduce((t, x) => t + (Number(x.amount) || 0), 0)) };
//       });
//       await Package.deleteMany({ id: { $nin: pkgs.map((p) => p.id) } });
//       if (pkgs.length) await Package.bulkWrite(pkgs.map((p) => ({ replaceOne: { filter: { id: p.id }, replacement: p, upsert: true } })), { ordered: false });
//       if (migrateSnapshots) {
//         await LegacySnapshot.deleteMany({});
//         migrateSnapshots = false;
//       }
//       if (mongoRetry) { console.log('[store] MongoDB save recovered'); mongoRetry = 0; }
//     } catch (e) {
//       mongoRetry++;
//       if (closing) throw new Error(`MongoDB save failed: ${e.message}`);
//       // Keep retrying until the data is in MongoDB (in-memory state is the source until then).
//       console.error(`[store] Mongo persist failed (retry ${mongoRetry} in 5s):`, e.message);
//       if (!timer) timer = setTimeout(() => { flush(); }, 5000);
//     }
//   }
// }
// // Used by scripts: save once more, then disconnect. If the save fails, stop with a clear error instead of retrying forever.
// export async function close() {
//   closing = true;
//   clearTimeout(timer); timer = null;
//   try {
//     await flush();
//     console.log('[store] Saved to MongoDB');
//   } catch (e) {
//     console.error(`[store] ${e.message}`);
//     process.exitCode = 1;
//   } finally {
//     if (mongoose.connection.readyState) await mongoose.disconnect();
//   }
// }
// export const persist = () => { if (!closing && !timer) timer = setTimeout(() => { flush(); }, 300); };

// export const settings = () => state.settings;
// export const setSection = (name, value) => { state.settings[name] = value; persist(); };
// export const users = () => state.users;
// export const stakes = () => state.stakes;
// export const ledger = () => state.ledger;
// export const deposits = () => state.deposits;
// export const withdrawals = () => state.withdrawals;
// export const auditLog = () => state.audit;
// export const jobs = () => state.jobs;
// export const userByCode = (c) => byCode.get(String(c || '').trim().toUpperCase());
// export const userByWallet = (w) => byWallet.get(String(w || '').toLowerCase());
// export const realUsers = () => state.users.filter((u) => !u.isRoot);

// export function newUser({ fullName, walletAddress, referralCode, referredBy, isRoot = false }) {
//   return {
//     id: uid('u'), fullName, walletAddress: String(walletAddress).toLowerCase(), referralCode, referredBy: referredBy || null,
//     createdAt: Date.now(), depositBalance: 0, incomeBalance: 0, totalIncome: 0, totalWithdrawn: 0, rank: '-', blocked: false, isRoot,
//   };
// }
// export function generateCode() {
//   const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
//   for (;;) {
//     let c = 'SG';
//     for (let i = 0; i < 6; i++) c += abc[crypto.randomInt(abc.length)];
//     if (!byCode.has(c)) return c;
//   }
// }
// export function addUser(u) { state.users.push(u); byCode.set(u.referralCode, u); byWallet.set(u.walletAddress, u); persist(); return u; }

// // Every money movement goes through here so the ledger is the single source of truth.
// // `key` makes a credit idempotent (the same key can only ever be written once).
// export function credit(user, bucket, amount, type, { note = '', ref = null, key = null } = {}) {
//   if (key && keys.has(key)) return null;
//   amount = r4(amount);
//   if (!amount) return null;
//   const f = bucket === 'deposit' ? 'depositBalance' : 'incomeBalance';
//   user[f] = r4((user[f] || 0) + amount);
//   if (INCOME_TYPES.includes(type) && amount > 0) user.totalIncome = r4((user.totalIncome || 0) + amount);
//   const e = { id: uid('le'), ts: Date.now(), userCode: user.referralCode, type, bucket, amount, balanceAfter: user[f], note, ref, key };
//   state.ledger.push(e);
//   if (key) keys.add(key);
//   persist();
//   return e;
// }
// export const hasKey = (k) => keys.has(k);
// export function audit(entry) { state.audit.push({ id: uid('au'), ts: Date.now(), ...entry }); if (state.audit.length > 5000) state.audit.splice(0, state.audit.length - 5000); persist(); }
// export const addStake = (s) => { state.stakes.push(s); persist(); return s; };
// export const addDeposit = (d) => { state.deposits.push(d); persist(); return d; };
// export const addWithdrawal = (w) => { state.withdrawals.push(w); persist(); return w; };
// export const getJob = (k) => state.jobs.find((j) => j.key === k);
// export const addJob = (j) => { state.jobs.push({ ts: Date.now(), ...j }); persist(); };
// export const setNonce = (w, rec) => nonces.set(w, rec);
// export const takeNonce = (w) => { const r = nonces.get(w); nonces.delete(w); return r; };
// export const resetAll = () => {
//   state = blank(); state.settings = defaultSettings(); nonces.clear();
//   state.users.push(newUser({ fullName: ROOT.name, walletAddress: ROOT.wallet, referralCode: ROOT.code, referredBy: null, isRoot: true }));
//   reindex();
// };
// export { persist as save };



import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { defaultSettings, INCOME_TYPES, ROOT } from '../config/constants.js';
import { r4 } from '../utils/helpers.js';
import { collections, LegacySnapshot, Package, Settings } from '../models/index.js';
import { emit } from './events.js';

// The in-memory store keeps the existing business logic independent of the persistence backend.
const COLS = ['users', 'stakes', 'ledger', 'deposits', 'withdrawals', 'audit', 'jobs'];
const blank = () => ({ users: [], stakes: [], ledger: [], deposits: [], withdrawals: [], audit: [], jobs: [], settings: null });
let state = blank();
let mode = 'json';
let mongoReady = false;
let migrateSnapshots = false;
let timer = null;
let mongoRetry = 0;
let closing = false;
let keys = new Set();
const byCode = new Map();
const byWallet = new Map();
const nonces = new Map();

export const getMode = () => mode;
export const uid = (p) => `${p}_${crypto.randomBytes(7).toString('hex')}`;

function reindex() {
  keys = new Set(state.ledger.filter((e) => e.key).map((e) => e.key));
  byCode.clear(); byWallet.clear();
  for (const u of state.users) { byCode.set(u.referralCode, u); byWallet.set(u.walletAddress, u); }
}
function readJson() {
  try { if (fs.existsSync(config.dataFile)) return { ...blank(), ...JSON.parse(fs.readFileSync(config.dataFile, 'utf8')) }; }
  catch (e) { console.error('JSON store unreadable:', e.message); }
  return null;
}

export async function init() {
  if (config.mongoUri) {
    try {
      await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
      // Drop old indexes left from earlier versions (e.g. users.userId_1) and create the current ones.
      // An old unique index on a field we no longer write makes every insert fail with E11000 duplicate key.
      for (const Model of [...Object.values(collections), Package]) {
        try { await Model.syncIndexes(); } catch (e) { console.warn(`[store] index sync ${Model.collection.name}:`, e.message); }
      }
      const [stored, settingsDoc, snapshots] = await Promise.all([
        Promise.all(COLS.map((name) => collections[name].find().lean({ flattenMaps: true }))),
        Settings.findById('settings').lean({ flattenMaps: true }),
        LegacySnapshot.find().lean(),
      ]);
      const legacy = new Map(snapshots.map((doc) => [doc._id, doc.data]));
      state = blank();
      COLS.forEach((name, index) => {
        const rows = stored[index].map(({ _id, ...row }) => row);
        state[name] = rows.length ? rows : (legacy.get(name) || []);
      });
      if (settingsDoc) {
        const { _id, ...settingsData } = settingsDoc;
        state.settings = settingsData;
      } else state.settings = legacy.get('settings') || null;
      migrateSnapshots = snapshots.length > 0;
      // MongoDB is empty: import the existing JSON file data into MongoDB once.
      if (!COLS.some((name) => state[name].length) && !state.settings) state = readJson() || blank();
      mongoReady = true;
      mode = 'mongo';
      console.log('[store] MongoDB connected');
    } catch (e) {
      // MongoDB is required: never fall back silently to the JSON file, or data would be saved in the wrong place.
      throw new Error(`[store] Could not connect to MongoDB (${e.message}). Check MONGO_URI in backend/.env and your Atlas Network Access (IP whitelist).`);
    }
  } else {
    if (!config.allowJsonStore) throw new Error('[store] MONGO_URI is empty. Set MONGO_URI in backend/.env (or USE_JSON_STORE=true for a local JSON-only test).');
    state = readJson() || blank();
  }
  for (const c of COLS) if (!Array.isArray(state[c])) state[c] = [];
  const d = defaultSettings();
  state.settings = { ...d, ...(state.settings || {}), terms: { ...d.terms, ...(state.settings?.terms || {}) } };
  if (!state.users.some((u) => u.referralCode === ROOT.code)) {
    state.users.push(newUser({ fullName: ROOT.name, walletAddress: ROOT.wallet, referralCode: ROOT.code, referredBy: null, isRoot: true }));
  }
  reindex();
  await flush();
}

export async function flush() {
  clearTimeout(timer); timer = null;
  try {
    fs.mkdirSync(path.dirname(config.dataFile), { recursive: true });
    const tmp = `${config.dataFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state));
    fs.renameSync(tmp, config.dataFile);
  } catch (e) { console.error('[store] JSON persist failed:', e.message); }
  if (mode === 'mongo' && mongoReady) {
    try {
      await Promise.all(COLS.map(async (name) => {
        const Model = collections[name];
        const rows = state[name];
        const idf = name === 'jobs' ? 'key' : 'id';   // job records are identified by their key
        await Model.deleteMany({ [idf]: { $nin: rows.map((row) => row[idf]) } });
        if (rows.length) {
          await Model.bulkWrite(rows.map((row) => ({
            replaceOne: { filter: { [idf]: row[idf] }, replacement: row, upsert: true },
          })), { ordered: false });
        }
      }));
      await Settings.replaceOne({ _id: 'settings' }, { ...state.settings, _id: 'settings' }, { upsert: true });
      // Mirror every package (with live purchase numbers) into the "packages" collection.
      const pkgs = (state.settings.packages || []).map((p) => {
        const own = state.stakes.filter((x) => x.packageId === p.id);
        const live = own.filter((x) => x.status === 'active');
        return { ...p, sold: own.length, activeStakes: live.length, totalStaked: r4(own.reduce((t, x) => t + (Number(x.amount) || 0), 0)) };
      });
      await Package.deleteMany({ id: { $nin: pkgs.map((p) => p.id) } });
      if (pkgs.length) await Package.bulkWrite(pkgs.map((p) => ({ replaceOne: { filter: { id: p.id }, replacement: p, upsert: true } })), { ordered: false });
      if (migrateSnapshots) {
        await LegacySnapshot.deleteMany({});
        migrateSnapshots = false;
      }
      if (mongoRetry) { console.log('[store] MongoDB save recovered'); mongoRetry = 0; }
    } catch (e) {
      mongoRetry++;
      if (closing) throw new Error(`MongoDB save failed: ${e.message}`);
      // Keep retrying until the data is in MongoDB (in-memory state is the source until then).
      console.error(`[store] Mongo persist failed (retry ${mongoRetry} in 5s):`, e.message);
      if (!timer) timer = setTimeout(() => { flush(); }, 5000);
    }
  }
}
// Used by scripts: save once more, then disconnect. If the save fails, stop with a clear error instead of retrying forever.
export async function close() {
  closing = true;
  clearTimeout(timer); timer = null;
  try {
    await flush();
    console.log('[store] Saved to MongoDB');
  } catch (e) {
    console.error(`[store] ${e.message}`);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  }
}
// Push a live 'packages' event to every open browser when package data (or ROI overrides) actually changed.
let pkgSig = null;
const notifyPackages = () => {
  try {
    const sig = JSON.stringify([state.settings?.packages, state.settings?.rateOverrides]);
    if (pkgSig !== null && sig !== pkgSig) emit('packages');
    pkgSig = sig;
  } catch { /* ignore */ }
};
export const persist = () => { notifyPackages(); if (!closing && !timer) timer = setTimeout(() => { flush(); }, 300); };

export const settings = () => state.settings;
export const setSection = (name, value) => { state.settings[name] = value; persist(); };
export const users = () => state.users;
export const stakes = () => state.stakes;
export const ledger = () => state.ledger;
export const deposits = () => state.deposits;
export const withdrawals = () => state.withdrawals;
export const auditLog = () => state.audit;
export const jobs = () => state.jobs;
export const userByCode = (c) => byCode.get(String(c || '').trim().toUpperCase());
export const userByWallet = (w) => byWallet.get(String(w || '').toLowerCase());
export const realUsers = () => state.users.filter((u) => !u.isRoot);

export function newUser({ fullName, walletAddress, referralCode, referredBy, isRoot = false }) {
  return {
    id: uid('u'), fullName, walletAddress: String(walletAddress).toLowerCase(), referralCode, referredBy: referredBy || null,
    createdAt: Date.now(), depositBalance: 0, incomeBalance: 0, totalIncome: 0, totalWithdrawn: 0, rank: '-', blocked: false, isRoot,
  };
}
export function generateCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    let c = 'SG';
    for (let i = 0; i < 6; i++) c += abc[crypto.randomInt(abc.length)];
    if (!byCode.has(c)) return c;
  }
}
export function addUser(u) { state.users.push(u); byCode.set(u.referralCode, u); byWallet.set(u.walletAddress, u); persist(); return u; }

// Every money movement goes through here so the ledger is the single source of truth.
// `key` makes a credit idempotent (the same key can only ever be written once).
export function credit(user, bucket, amount, type, { note = '', ref = null, key = null } = {}) {
  if (key && keys.has(key)) return null;
  amount = r4(amount);
  if (!amount) return null;
  const f = bucket === 'deposit' ? 'depositBalance' : 'incomeBalance';
  user[f] = r4((user[f] || 0) + amount);
  if (INCOME_TYPES.includes(type) && amount > 0) user.totalIncome = r4((user.totalIncome || 0) + amount);
  const e = { id: uid('le'), ts: Date.now(), userCode: user.referralCode, type, bucket, amount, balanceAfter: user[f], note, ref, key };
  state.ledger.push(e);
  if (key) keys.add(key);
  persist();
  return e;
}
export const hasKey = (k) => keys.has(k);
export function audit(entry) { state.audit.push({ id: uid('au'), ts: Date.now(), ...entry }); if (state.audit.length > 5000) state.audit.splice(0, state.audit.length - 5000); persist(); }
export const addStake = (s) => { state.stakes.push(s); persist(); return s; };
export const addDeposit = (d) => { state.deposits.push(d); persist(); return d; };
export const addWithdrawal = (w) => { state.withdrawals.push(w); persist(); return w; };
export const getJob = (k) => state.jobs.find((j) => j.key === k);
export const addJob = (j) => { state.jobs.push({ ts: Date.now(), ...j }); persist(); };
export const setNonce = (w, rec) => nonces.set(w, rec);
export const takeNonce = (w) => { const r = nonces.get(w); nonces.delete(w); return r; };
export const resetAll = () => {
  state = blank(); state.settings = defaultSettings(); nonces.clear();
  state.users.push(newUser({ fullName: ROOT.name, walletAddress: ROOT.wallet, referralCode: ROOT.code, referredBy: null, isRoot: true }));
  reindex();
};
export { persist as save };