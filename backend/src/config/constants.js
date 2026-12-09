export const ROOT = {
  wallet: '0x000000000000000000000000000000000000dead',
  code: 'SAFE-ROOT',
  name: 'Safe Global Genesis',
};
export const INCOME_TYPES = ['ROI', 'DIRECT', 'LEVEL', 'RANK', 'CTO', 'STAR'];
export const MAX_LEVELS = 25;

// Seed values taken from the Safe Global PDF. Everything here lives in the database afterwards and is
// edited by the admin (Packages / Plans tabs) - nothing in the code reads these constants at runtime
// except the first-boot seed.
export const defaultSettings = () => ({
  terms: {
    tokenSymbol: 'SFP',
    minDeposit: 1,
    minWithdraw: 10,
    withdrawFeePct: 10,
    validCount: 200,
    monthlyOtherLegPct: 10,
    oneXRule: true,
    depositsOpen: true,
    withdrawalsOpen: true,
    registrationOpen: true,
  },
  packages: [
    { id: 'safe-staking', name: 'Safe Staking', type: 'flexible', minAmount: 1, maxAmount: 0, roiMin: 0.2, roiMax: 1, ctoMin: 0, ctoMax: 0, lockMonths: 18, earlyExit: true, slots: 0, sold: 0, active: true, desc: 'Flexible staking. Principal can be withdrawn any time (earned income is deducted) until 1X is reached; full capital after 18 months.' },
    { id: 'safe-trade', name: 'Safe Trade', type: 'flexible', minAmount: 100, maxAmount: 0, roiMin: 0.2, roiMax: 1, ctoMin: 0, ctoMax: 0, lockMonths: 18, earlyExit: true, slots: 0, sold: 0, active: true, desc: 'Trading package (terms not specified in the PDF - edit in Admin > Packages).' },
    { id: 'safe-bond', name: 'Safe Bond', type: 'flexible', minAmount: 1, maxAmount: 0, roiMin: 0.2, roiMax: 0.2, ctoMin: 0, ctoMax: 0, lockMonths: 0, earlyExit: true, slots: 0, sold: 0, active: true, desc: 'Fixed 0.2% per day (6% monthly). Principal withdrawal any time.' },
    { id: 'royal', name: 'Royal Package', type: 'fixed', minAmount: 9000, maxAmount: 9000, roiMin: 0.2, roiMax: 1, ctoMin: 1, ctoMax: 3, lockMonths: 12, earlyExit: false, slots: 100, sold: 100, active: true, desc: 'Special offer - only 100 packages. 12 month locking period.' },
    { id: 'premium', name: 'Premium Package', type: 'fixed', minAmount: 5000, maxAmount: 5000, roiMin: 0.2, roiMax: 1, ctoMin: 1, ctoMax: 2, lockMonths: 18, earlyExit: false, slots: 1000, sold: 0, active: true, desc: 'Special offer - only 1000 packages. 18 month locking period.' },
  ],
  directBonus: [
    { level: 1, pct: 3 }, { level: 2, pct: 0.5 }, { level: 3, pct: 0.5 }, { level: 4, pct: 0.5 }, { level: 5, pct: 0.5 },
  ],
  levelBonus: [
    { from: 1, to: 1, pct: 15 }, { from: 2, to: 2, pct: 8 }, { from: 3, to: 3, pct: 5 }, { from: 4, to: 4, pct: 3 },
    { from: 5, to: 20, pct: 2 }, { from: 21, to: 25, pct: 4 },
  ],
  levelOpen: [
    { from: 1, to: 1, directs: 1 }, { from: 2, to: 2, directs: 2 }, { from: 3, to: 3, directs: 3 }, { from: 4, to: 4, directs: 4 },
    { from: 5, to: 5, directs: 5 }, { from: 6, to: 7, directs: 6 }, { from: 8, to: 9, directs: 7 }, { from: 10, to: 11, directs: 8 },
    { from: 12, to: 13, directs: 9 }, { from: 14, to: 15, directs: 10 }, { from: 16, to: 17, directs: 11 }, { from: 18, to: 19, directs: 12 },
    { from: 20, to: 21, directs: 13 }, { from: 22, to: 23, directs: 14 }, { from: 24, to: 25, directs: 15 },
  ],
  selfBusiness: [200, 400, 600, 800, 1000, 1200, 1500, 1800, 2100, 2500, 3000, 3500, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 14000, 16000, 18000, 20000]
    .map((amount, i) => ({ level: i + 1, amount })),
  ranks: [
    { rank: 'F1', self: 400, hi: 12500, other: 12500, reward: 15 },
    { rank: 'F2', self: 1000, hi: 25000, other: 25000, reward: 25 },
    { rank: 'F3', self: 2000, hi: 55000, other: 55000, reward: 50 },
    { rank: 'F4', self: 3500, hi: 110000, other: 110000, reward: 105 },
    { rank: 'F5', self: 5500, hi: 250000, other: 250000, reward: 250 },
    { rank: 'F6', self: 12000, hi: 500000, other: 500000, reward: 450 },
    { rank: 'F7', self: 14000, hi: 1250000, other: 1250000, reward: 1000 },
    { rank: 'F8', self: 16000, hi: 2500000, other: 2500000, reward: 2000 },
    { rank: 'F9', self: 18000, hi: 5000000, other: 5000000, reward: 4000 },
    { rank: 'F10', self: 20000, hi: 12500000, other: 12500000, reward: 10000 },
    { rank: 'F11', self: 22000, hi: 25000000, other: 25000000, reward: 25000 },
  ],
  starClub: [
    { stars: 1, pct: 2, ranks: 'F4,F5' },
    { stars: 2, pct: 1.5, ranks: 'F6,F7' },
    { stars: 3, pct: 1, ranks: 'F8,F9' },
    { stars: 4, pct: 0.75, ranks: 'F10' },
    { stars: 5, pct: 0.5, ranks: 'F11' },
  ],
  rateOverrides: {},
});
