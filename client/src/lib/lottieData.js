// Small Lottie animations generated in code (no external files needed).
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1]; };
const ease = { i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } };
const base = (layers, op = 120) => ({ v: '5.7.4', fr: 60, ip: 0, op, w: 100, h: 100, nm: 'sg', ddd: 0, assets: [], layers });
const ks = (extra = {}) => ({ o: { a: 0, k: 100 }, r: { a: 0, k: 0 }, p: { a: 0, k: [50, 50, 0] }, a: { a: 0, k: [0, 0, 0] }, s: { a: 0, k: [100, 100, 100] }, ...extra });
const tr = { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } };
const stroke = (c, w) => ({ ty: 'st', c: { a: 0, k: rgb(c) }, o: { a: 0, k: 100 }, w: { a: 0, k: w }, lc: 2, lj: 2 });
const layer = (shapes, k, op = 120) => ({ ddd: 0, ind: 1, ty: 4, nm: 'l', sr: 1, ks: k, ao: 0, shapes, ip: 0, op, st: 0, bm: 0 });

export const spinnerLottie = (color = '#22D3EE') => base([layer(
  [{ ty: 'gr', it: [{ ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [56, 56] }, d: 1 }, { ty: 'tm', s: { a: 0, k: 0 }, e: { a: 0, k: 72 }, o: { a: 0, k: 0 }, m: 1 }, stroke(color, 7), tr] }],
  ks({ r: { a: 1, k: [{ t: 0, s: [0], e: [360], ...ease }, { t: 90, s: [360] }] } }), 90)], 90);

export const successLottie = (color = '#34D399') => base([
  layer([{ ty: 'gr', it: [{ ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [64, 64] }, d: 1 }, { ty: 'tm', s: { a: 0, k: 0 }, e: { a: 1, k: [{ t: 0, s: [0], e: [100], ...ease }, { t: 30, s: [100] }] }, o: { a: 0, k: 0 }, m: 1 }, stroke(color, 6), tr] }], ks(), 120),
  { ...layer([{ ty: 'gr', it: [{ ty: 'sh', ks: { a: 0, k: { c: false, v: [[-16, 2], [-5, 13], [17, -12]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] } } }, { ty: 'tm', s: { a: 0, k: 0 }, e: { a: 1, k: [{ t: 20, s: [0], e: [100], ...ease }, { t: 50, s: [100] }] }, o: { a: 0, k: 0 }, m: 1 }, stroke(color, 7), tr] }], ks(), 120), ind: 2 },
], 120);

export const pulseLottie = (color = '#22D3EE') => base([
  layer([{ ty: 'gr', it: [{ ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [18, 18] }, d: 1 }, { ty: 'fl', c: { a: 0, k: rgb(color) }, o: { a: 0, k: 100 } }, tr] }], ks(), 120),
  { ...layer([{ ty: 'gr', it: [{ ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [70, 70] }, d: 1 }, stroke(color, 3), tr] }],
    ks({ s: { a: 1, k: [{ t: 0, s: [25, 25, 100], e: [100, 100, 100], ...ease }, { t: 120, s: [100, 100, 100] }] }, o: { a: 1, k: [{ t: 0, s: [90], e: [0], ...ease }, { t: 120, s: [0] }] } }), 120), ind: 2 },
], 120);
