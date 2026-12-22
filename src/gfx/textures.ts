import { Px, TS, mul, mix, type C } from './px';

type Paint = (p: Px) => void;
const defs: [string, Paint][] = [];
const index = new Map<string, number>();
const def = (name: string, paint: Paint) => { index.set(name, defs.length); defs.push([name, paint]); };
export const tex = (name: string): number => { const i = index.get(name); if (i === undefined) throw new Error('Unknown texture ' + name); return i; };
export const hasTex = (name: string) => index.has(name);
export const texNames = () => defs.map(d => d[0]);
const K = 0x1c1a26, W = 0xffffff; // ink, white
const E = (s: number) => Math.round(254 - 126 * s); // emissive alpha for strength 0..1

/* ---------- plain & fabric ---------- */
def('white', p => p.fill(W).noise(0.02));
def('cloth', p => { p.fill(0xf4f4f4).noise(0.05); for (let y = 0; y < 64; y += 2) p.shade(0, y, 64, 1, 0.97); });
def('glow', p => p.fill(W, E(1)));
def('glowSoft', p => p.fill(W, E(0.55)));

/* ---------- ground ---------- */
def('asphalt', p => { p.fill(0x565a78).noise(0.09).speck(0x6d7192, 90).speck(0x44476180 >>> 8, 0).speck(0x474a64, 80); p.line(6, 50, 20, 42, 0x474a64); p.line(20, 42, 26, 46, 0x474a64); p.rect(40, 8, 14, 10, 0x4f5270).noise(0.02); });
def('cobble', p => { p.fill(0x57506e); for (let r = 0; r < 8; r++) for (let c = -1; c < 7; c++) { const x = c * 10 + (r % 2) * 5 + (r % 3), y = r * 8, b = mul(0x9188a8, p.r.range(0.84, 1.1)); p.rect(x + 1, y + 1, 8, 6, b); p.rect(x + 1, y + 1, 1, 1, 0x57506e); p.rect(x + 8, y + 1, 1, 1, 0x57506e); p.rect(x + 1, y + 6, 1, 1, 0x57506e); p.rect(x + 8, y + 6, 1, 1, 0x57506e); p.rect(x + 2, y + 1, 6, 1, mul(b, 1.16)); p.rect(x + 2, y + 6, 6, 1, mul(b, 0.8)); } });
def('paving', p => { p.fill(0x8d8699); for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) p.bevel(c * 32 + (r % 2) * 16, r * 16, 31, 15, mul(0xb9b0bf, p.r.range(0.93, 1.05)), 1.08, 0.88); p.noise(0.03); });
def('plaza', p => { p.fill(0xb9a88f); for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) p.bevel(c * 32, r * 32, 31, 31, mul(0xddcfb4, p.r.range(0.95, 1.04)), 1.07, 0.88); p.noise(0.035).speck(0xcbbb9d, 40); });
def('plaza2', p => { p.fill(0x8f7f9c); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) p.bevel(c * 16, r * 16, 15, 15, (r + c) % 2 ? 0xc9b8c4 : 0xa794ae, 1.07, 0.88); p.noise(0.03); });
def('grass', p => { p.fill(0x4c9a4f).noise(0.1, 2); for (let i = 0; i < 150; i++) { const x = p.r.int(0, 63), y = p.r.int(2, 63), c = p.r.pick([0x5fb558, 0x3f8748, 0x78c866, 0x468f4c]); p.rect(x, y - 2, 1, 3, c); } p.speck(0xfff2a8, 4).speck(0xffb3d1, 3); });
def('gravel', p => p.fill(0xe0c89c).noise(0.09).speck(0xf4e2bc, 120).speck(0xc3a878, 110));
def('dirt', p => p.fill(0x7a5a48).noise(0.12, 2).speck(0x94705a, 60, 2).speck(0x5e4438, 50, 2));
def('curb', p => { p.fill(0xcfc8d2).noise(0.05); p.rect(0, 0, 1, 64, 0x9f98a6); p.rect(32, 0, 1, 64, 0x9f98a6); });
def('crosswalk', p => { p.fill(0x565a78).noise(0.07); p.rect(4, 0, 24, 64, 0xeeeaf2); p.rect(36, 0, 24, 64, 0xeeeaf2); p.noise(0.05).speck(0x9a98b0, 60); });
def('lane', p => { p.fill(0x565a78).noise(0.08).speck(0x474a64, 60); p.rect(29, 8, 6, 40, 0xe9e6ef).noise(0.03); });
def('planks', p => { for (let i = 0; i < 4; i++) { const c = mul(0xb07a4c, p.r.range(0.85, 1.12)); p.rect(0, i * 16, 64, 15, c); p.rect(0, i * 16, 64, 1, mul(c, 1.2)); p.rect(0, i * 16 + 15, 64, 1, 0x5e3b26); for (let k = 0; k < 5; k++) p.rect(p.r.int(0, 50), i * 16 + p.r.int(3, 12), p.r.int(6, 16), 1, mul(c, 0.86)); const j = p.r.int(6, 58); p.rect(j, i * 16, 1, 15, 0x5e3b26); p.px(j + 2, i * 16 + 3, 0x3b2418); p.px(j + 2, i * 16 + 11, 0x3b2418); } });
def('quay', p => p.bricks(32, 16, 0x5f5870, 0x9a90a6, 0.1).noise(0.05).speck(0x6f8a70, 50));

/* ---------- facades ---------- */
const LIME = 0xf0dfbd;
const stone = (p: Px, c = LIME) => { p.bricks(32, 16, mul(c, 0.84), c, 0.035, 0.5).noise(0.02); };
def('lime', p => stone(p));
def('limebase', p => { p.fill(mul(LIME, 0.62)); for (let y = 0; y < 64; y += 16) for (let x = -16; x < 64; x += 32) p.bevel(x + ((y / 16) % 2) * 16, y, 31, 14, mul(LIME, p.r.range(0.86, 0.94)), 1.08, 0.8); });
def('cornice', p => { p.fill(mul(LIME, 1.03)); p.rect(0, 0, 64, 8, mul(LIME, 1.08)); p.rect(0, 8, 64, 4, mul(LIME, 0.72)); for (let x = 2; x < 64; x += 8) p.bevel(x, 12, 5, 14, mul(LIME, 0.96), 1.1, 0.7); p.rect(0, 28, 64, 3, mul(LIME, 0.75)); p.rect(0, 44, 64, 2, mul(LIME, 0.82)); });
type Win = 'dark' | 'lit' | 'who' | 'tv' | 'shut' | 'open' | 'party';
const windowPane = (p: Px, kind: Win, x: number, y: number, w: number, h: number, frame = 0xfaf3e2) => {
  p.rect(x - 2, y - 2, w + 4, h + 3, mul(LIME, 0.7)); p.rect(x - 2, y - 3, w + 4, 2, mul(LIME, 1.06));
  const g = kind === 'dark' || kind === 'open' ? null : 0;
  if (g === null) { p.grad(x, y, w, h, 0x46639c, 0x22315a, 5); p.line(x + 3, y + h - 8, x + w - 6, y + 6, 0x7fa0d6, 2); }
  if (kind === 'lit' || kind === 'who' || kind === 'party') {
    p.grad(x, y, w, h, 0xffe08a, 0xffb347, 4, E(0.95));
    if (kind === 'lit') { p.rect(x, y, 6, h, 0xd9654f, E(0.5)); p.rect(x + w - 6, y, 6, h, 0xd9654f, E(0.5)); for (let i = 0; i < h; i += 3) { p.px(x + 6, y + i, 0xd9654f, E(0.5)); p.px(x + w - 7, y + i, 0xd9654f, E(0.5)); } }
    if (kind === 'who') { p.disc(x + w / 2 + 2, y + h * 0.5, 5, 0x5a2d3c, E(0.1)); p.rect(x + w / 2 - 5, y + h * 0.5 + 4, 15, h * 0.5 - 4, 0x5a2d3c, E(0.1)); p.rect(x + w / 2 - 4, y + h * 0.5 - 6, 11, 3, 0x5a2d3c, E(0.1)); }
    if (kind === 'party') for (let i = 0; i < 12; i++) p.rect(x + p.r.int(1, w - 4), y + p.r.int(1, h - 4), 3, 3, p.r.pick([0xff5fa2, 0x5fe0ff, 0xa6ff6b, 0xb78bff]), E(1));
  }
  if (kind === 'tv') { p.grad(x, y, w, h, 0x7fd8ff, 0x3f7fd9, 4, E(0.9)); p.rect(x + 4, y + h - 14, 12, 9, 0xd9f6ff, E(1)); }
  if (kind === 'shut') { for (const sx of [x, x + w / 2]) { p.bevel(sx, y, w / 2, h, 0x7f95b8, 1.15, 0.7); for (let j = y + 3; j < y + h - 3; j += 3) p.rect(sx + 2, j, w / 2 - 4, 1, 0x5b6f92); } return; }
  p.frame(x, y, w, h, frame, 255, 2); p.rect(x + w / 2 - 1, y, 2, h, frame); p.rect(x, y + Math.floor(h * 0.3), w, 2, frame); p.rect(x, y + Math.floor(h * 0.65), w, 1, frame);
};
const win = (name: string, kind: Win, shutters = false, flowers = false) => def(name, p => {
  stone(p); windowPane(p, kind, 19, 9, 26, 46);
  if (shutters) for (const sx of [4, 47]) { p.bevel(sx, 8, 13, 48, 0x7f95b8, 1.15, 0.7); for (let j = 11; j < 53; j += 3) p.rect(sx + 2, j, 9, 1, 0x5b6f92); }
  if (flowers) { p.rect(17, 50, 30, 6, 0x9c5a3c); for (let i = 0; i < 16; i++) p.rect(p.r.int(17, 45), p.r.int(44, 50), 2, 2, p.r.pick([0xff5f7a, 0xffd34d, 0x59b05a, 0x3f8748, 0xff8fc0])); }
  p.rect(16, 57, 32, 3, mul(LIME, 1.08)); p.rect(16, 60, 32, 1, mul(LIME, 0.66));
});
win('winDark', 'dark'); win('winDark2', 'dark', true); win('winLit', 'lit'); win('winLit2', 'lit', true); win('winWho', 'who'); win('winTv', 'tv', true); win('winShut', 'shut'); win('winFlower', 'open', true, true); win('winParty', 'party');
def('brick', p => p.bricks(16, 8, 0x8b6a68, 0xc4705a, 0.12).noise(0.03));
def('plaster', p => { p.fill(0xf3ead9).noise(0.03); p.speck(0xe2d5bd, 40, 2); p.rect(0, 62, 64, 2, 0xd9ccb4); });
def('zinc', p => { p.fill(0x7f93b8).noise(0.04); for (let x = 0; x < 64; x += 16) { p.rect(x, 0, 2, 64, 0xa3b6d8); p.rect(x + 2, 0, 1, 64, 0x5c6f94); } p.rect(0, 31, 64, 1, 0x6a7da3); p.rect(0, 63, 64, 1, 0x6a7da3); });
def('slate', p => p.bricks(8, 8, 0x3f4a6b, 0x5f6f98, 0.14).noise(0.02));
def('roofflat', p => { p.fill(0x8a93ad).noise(0.06); p.frame(0, 0, 64, 64, 0x737c98); p.speck(0x9aa3bd, 60).speck(0x747d99, 60); });
const dorm = (name: string, lit: boolean) => def(name, p => { p.fill(0x7f93b8).noise(0.04); for (let x = 0; x < 64; x += 16) { p.rect(x, 0, 2, 64, 0xa3b6d8); p.rect(x + 2, 0, 1, 64, 0x5c6f94); } p.rect(16, 6, 32, 5, 0xb7c7e4); p.rect(18, 4, 28, 2, 0xcfdcf2); p.rect(18, 11, 28, 48, 0xf4ead2); if (lit) p.grad(22, 15, 20, 38, 0xffe08a, 0xffb347, 4, E(0.95)); else p.grad(22, 15, 20, 38, 0x46639c, 0x22315a, 5); p.rect(31, 15, 2, 38, 0xf4ead2); p.rect(22, 30, 20, 2, 0xf4ead2); p.rect(16, 57, 32, 3, 0x5c6f94); });
dorm('dormer', false); dorm('dormerLit', true);
def('chimney', p => p.bricks(16, 8, 0x9a7a66, 0xd98f66, 0.1).noise(0.03));
const door = (name: string, c: C) => def(name, p => { p.fill(mul(LIME, 0.62)); for (let y = 0; y < 64; y += 16) for (const x of [-20, 52]) p.bevel(x, y, 31, 14, mul(LIME, 0.92), 1.08, 0.8); p.disc(32, 22, 20, mul(LIME, 1.06)); p.rect(12, 22, 40, 42, mul(LIME, 1.06)); p.disc(32, 22, 17, mul(c, 0.7)); p.rect(15, 22, 34, 42, c); p.rect(15, 21, 34, 2, mul(c, 1.35)); p.disc(32, 20, 13, 0xffd27a, E(0.7), 11); p.rect(15, 21, 34, 43, c); for (const x of [17, 33]) { p.bevel(x, 25, 14, 15, c, 1.35, 0.6); p.bevel(x, 43, 14, 18, c, 1.35, 0.6); } p.rect(31, 23, 2, 41, mul(c, 0.5)); p.rect(29, 42, 2, 3, 0xffd34d); p.rect(33, 42, 2, 3, 0xffd34d); });
door('doorGreen', 0x1f7a5c); door('doorRed', 0xa62a3a); door('doorBlue', 0x2a56a6);

/* ---------- shops ---------- */
const shop = (name: string, frame: C, sign: string, inside: (p: Px) => void, signC: C = 0xffe9a8, k = 1) => def(name, p => {
  p.fill(frame).noise(0.03); p.bevel(0, 0, 64, 64, frame, 1.25, 0.65); p.rect(1, 2, 62, 12, mul(frame, 0.72)); p.ctext(32, k === 2 ? 3 : 6, sign, signC, k, E(1));
  p.rect(4, 17, 56, 36, 0xffc766, E(0.75)); p.grad(4, 17, 56, 36, 0xffe6a3, 0xffb85c, 4, E(0.85)); inside(p); p.frame(3, 16, 58, 38, mul(frame, 1.3), 255, 1); p.rect(31, 17, 2, 36, mul(frame, 1.15)); p.bevel(3, 55, 58, 8, mul(frame, 0.9), 1.2, 0.7);
});
shop('shopCafe', 0x8c2f39, 'CAFE', p => { for (const x of [10, 40]) { p.rect(x, 40, 14, 2, K, E(0.05)); p.rect(x + 6, 42, 2, 11, K, E(0.05)); p.disc(x + 7, 32, 4, 0x6b3344, E(0.1)); p.rect(x + 2, 35, 10, 6, 0x6b3344, E(0.1)); } p.rect(24, 20, 16, 3, 0xff6f61, E(1)); }, 0xffe9a8, 2);
shop('shopBread', 0xc8872e, 'BOULANGERIE', p => { for (let i = 0; i < 6; i++) { p.line(8 + i * 4, 48, 11 + i * 4, 26, 0xb5702c, 3, E(0.35)); p.line(9 + i * 4, 44, 11 + i * 4, 30, 0xf0b765, 1, E(0.5)); } for (let i = 0; i < 4; i++) p.disc(39 + (i % 2) * 12, 32 + (i >> 1) * 11, 5, 0xc77c34, E(0.35), 4); });
shop('shopBooks', 0x24614c, 'LIBRAIRIE', p => { for (let r = 0; r < 3; r++) for (let x = 5; x < 58; x += 3) if (x < 30 || x > 33) p.rect(x, 19 + r * 12, 2, 9 + (x % 3), p.r.pick([0xc0392b, 0x2980b9, 0x8e44ad, 0x27ae60, 0xf39c12, 0xecf0f1]), E(0.3)); });
shop('shopMode', 0x2b2838, 'MODE', p => { for (const [x, c] of [[12, 0xe84393], [42, 0x3f6fd9]] as [number, C][]) { p.disc(x + 5, 23, 3, 0xf3d9c0, E(0.4)); p.rect(x + 1, 27, 9, 9, c, E(0.4)); for (let i = 0; i < 14; i++) p.rect(x + 3 - i / 3, 36 + i, 5 + (i * 2) / 3, 1, c, E(0.4)); } }, 0xffffff, 2);
shop('shopFlower', 0x3b8a5a, 'FLEURISTE', p => { for (let i = 0; i < 60; i++) p.rect(p.r.int(5, 57), p.r.int(26, 50), 3, 3, p.r.pick([0xff5f7a, 0xffd34d, 0xffffff, 0xff8fc0, 0xb06bff, 0x4fae57, 0x4fae57]), E(0.4)); });
shop('shopJewel', 0x1f2f5e, 'JOAILLIER', p => { p.rect(5, 18, 54, 34, 0x3b2350, E(0.35)); for (const x of [12, 25, 38, 51]) { p.rect(x - 3, 40, 7, 10, 0x6b3f8f, E(0.35)); p.ring(x + 0.5, 34, 4, 0xffe08a, 1, E(1)); p.rect(x - 1, 29, 3, 3, 0x9ff4ff, E(1)); } });
shop('shopSouvenir', 0x2a62b8, 'SOUVENIRS', p => { for (let i = 0; i < 5; i++) { const x = 9 + i * 11; for (let k = 0; k < 16; k++) p.rect(x - k / 5, 28 + k, 1 + k / 2.5, 1, 0x5a4632, E(0.1)); p.rect(x - 4, 45, 9, 1, 0x5a4632, E(0.1)); } p.rect(5, 19, 54, 5, 0xffffff, E(0.6)); p.rect(5, 19, 18, 5, 0x2a62d8, E(0.6)); p.rect(41, 19, 18, 5, 0xe23b4a, E(0.6)); });
shop('shopPharma', 0x1d9a6c, 'PHARMACIE', p => { p.rect(4, 17, 56, 36, 0xe8fff4, E(0.8)); p.rect(12, 24, 6, 18, 0x23d47f, E(1)); p.rect(6, 30, 18, 6, 0x23d47f, E(1)); for (let r = 0; r < 3; r++) for (let x = 36; x < 58; x += 5) p.rect(x, 22 + r * 10, 3, 7, p.r.pick([0x8fd6ff, 0xffffff, 0xffb3a7]), E(0.5)); });
shop('shopWine', 0x5e1f3a, 'VINS & FROMAGES', p => { for (let r = 0; r < 3; r++) for (let x = 6; x < 30; x += 5) { p.rect(x, 21 + r * 11, 3, 8, 0x3c5a34, E(0.15)); p.rect(x + 1, 18 + r * 11, 1, 3, 0x3c5a34, E(0.15)); } p.disc(45, 42, 9, 0xffd95e, E(0.6), 7); p.rect(45, 34, 10, 8, 0xffb85c, E(0.85)); p.disc(41, 42, 1.5, 0xd9a53a, E(0.4)); }, 0xffd9a0);
shop('shopTech', 0x3c4358, 'TELEPHONES', p => { p.rect(4, 17, 56, 36, 0xcfe9ff, E(0.85)); for (let i = 0; i < 8; i++) { p.rect(8 + (i % 4) * 13, 21 + (i >> 2) * 16, 7, 12, K, E(0.05)); p.rect(9 + (i % 4) * 13, 22 + (i >> 2) * 16, 5, 9, [0xff5fa2, 0x5fe0ff, 0xa6ff6b, 0xffd34d][i % 4], E(1)); } }, 0x9fe4ff);
const awn = (name: string, c: C) => def(name, p => { p.fill(0, 0); for (let i = 0; i < 8; i++) { const col = i % 2 ? 0xfff6e6 : c; p.rect(i * 8, 0, 8, 58, col); p.disc(i * 8 + 4, 58, 4, col); p.rect(i * 8, 0, 1, 58, mul(col, 0.88)); } p.shade(0, 52, 64, 2, 0.8); });
awn('awnRed', 0xe23b4a); awn('awnGreen', 0x2e9e63); awn('awnBlue', 0x3a6fd8); awn('awnGold', 0xf0a52e); awn('awnPink', 0xf06aa8);

/* ---------- cut-out ironwork & greenery ---------- */
def('rail', p => { p.fill(0, 0); p.rect(0, 0, 64, 6, 0x2b2c3f); p.rect(0, 56, 64, 8, 0x2b2c3f); p.rect(0, 0, 64, 1, 0x5a5d80); for (let x = 2; x < 64; x += 8) p.rect(x, 0, 3, 64, 0x2b2c3f); for (let x = 0; x < 64; x += 16) { p.ring(x + 8, 28, 8, 0x3a3c56, 2.5); p.rect(x + 7, 26, 3, 4, 0xe2b64a); } });
def('fence', p => { p.fill(0, 0); p.rect(0, 12, 64, 4, 0x24382f); p.rect(0, 54, 64, 5, 0x24382f); for (let x = 2; x < 64; x += 8) { p.rect(x, 5, 3, 59, 0x24382f); p.rect(x + 1, 1, 1, 4, 0xe2b64a); } });
def('lattice', p => { p.fill(0, 0); const c = 0xb07a45; p.frame(0, 0, 64, 64, c, 255, 6); for (const [a, b, d, e] of [[0, 0, 60, 60], [60, 0, 0, 60]]) p.line(a, b, d, e, mul(c, 0.88), 5); p.frame(0, 0, 64, 64, mul(c, 1.25), 255, 2); p.disc(32, 32, 7, mul(c, 1.1)); });
def('ironTan', p => { p.fill(0xb07a45).noise(0.05); for (let x = 4; x < 64; x += 12) { p.rect(x, 4, 2, 2, 0xd9a468); p.rect(x, 58, 2, 2, 0xd9a468); } p.rect(0, 0, 64, 2, 0xcf9a5e); p.rect(0, 62, 64, 2, 0x7d532c); });
def('glassgrid', p => { p.grad(0, 0, 64, 64, 0xbfeaff, 0x5fa8e8, 5, E(0.75)); for (let i = 0; i < 64; i += 16) { p.rect(i, 0, 2, 64, 0xeaf6ff); p.rect(0, i, 64, 2, 0xeaf6ff); } p.line(4, 14, 14, 4, 0xffffff, 1, E(1)); p.line(36, 46, 46, 36, 0xffffff, 1, E(1)); p.line(52, 28, 60, 20, 0xffffff, 1, E(1)); });
def('leaf', p => { p.fill(0x2f7a45, 0); for (let i = 0; i < 60; i++) p.disc(p.r.int(7, 57), p.r.int(7, 57), p.r.int(3, 6), p.r.pick([0x2f7a45, 0x3f9450, 0x56b05a, 0x276a40])); for (let i = 0; i < 26; i++) p.rect(p.r.int(4, 58), p.r.int(4, 58), 2, 2, 0x7ccf68); });
def('hedge', p => { p.fill(0x2f7a45).noise(0.12, 2); for (let i = 0; i < 90; i++) p.rect(p.r.int(0, 62), p.r.int(0, 62), 2, 2, p.r.pick([0x3f9450, 0x56b05a, 0x25613a, 0x4aa055])); });
def('bark', p => { p.fill(0x7a5b4c).noise(0.08); for (let i = 0; i < 26; i++) p.rect(p.r.int(0, 62), p.r.int(0, 50), 2, p.r.int(5, 16), p.r.pick([0x5d4438, 0x94705c])); });
def('grassTuft', p => { p.fill(0x3f8748, 0); for (let i = 0; i < 16; i++) { const x = p.r.int(8, 54), h = p.r.int(18, 46); p.line(x, 63, x + p.r.int(-8, 8), 63 - h, p.r.pick([0x5fb558, 0x3f8748, 0x78c866]), 3); } });

/* ---------- metal, stone, interiors ---------- */
def('metal', p => { p.fill(0xb9c2d6).noise(0.03); p.rect(0, 0, 64, 1, 0xdfe6f5); p.rect(0, 63, 64, 1, 0x8d97b0); });
def('metalDark', p => { p.fill(0x4b5069).noise(0.05); p.rect(0, 0, 64, 1, 0x6e7494); p.rect(0, 63, 64, 1, 0x33374c); });
def('rivet', p => { p.fill(0x8792ad).noise(0.04); p.frame(0, 0, 64, 64, 0x626d8a, 255, 2); p.frame(2, 2, 60, 60, 0xa9b4cf); for (const x of [6, 20, 34, 48, 56]) for (const y of [6, 56]) { p.rect(x, y, 3, 3, 0xcfd8ec); p.rect(x + 1, y + 2, 2, 1, 0x59637f); } });
def('steel', p => { p.fill(0x9aa6bf); for (let y = 0; y < 64; y++) p.shade(0, y, 64, 1, p.r.range(0.94, 1.05)); });
def('hazard', p => { p.fill(0xffc933); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (((x + y) >> 3) % 2) p.px(x, y, 0x2a2735); });
def('concrete', p => { p.fill(0x9f9aa8).noise(0.06).speck(0x8b8695, 60, 2).speck(0xb4afbd, 40, 2); p.rect(0, 0, 64, 1, 0x837e8d); p.rect(0, 0, 1, 64, 0x837e8d); });
def('carpet', p => { p.fill(0xb3203a).noise(0.06); for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { const ox = x + ((y / 16) % 2) * 8; p.rect(ox + 6, y + 4, 3, 7, 0xd64a55); p.rect(ox + 4, y + 6, 7, 3, 0xd64a55); p.rect(ox + 7, y + 7, 1, 1, 0xffd27a); } });
def('carpetEdge', p => { p.fill(0xb3203a).noise(0.06); p.rect(0, 0, 64, 4, 0xe8b64a); p.rect(0, 60, 64, 4, 0xe8b64a); p.rect(0, 6, 64, 2, 0x7d1329); p.rect(0, 56, 64, 2, 0x7d1329); });
def('parquet', p => { for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) { const f = ((x + y) / 16) % 2; for (let i = 0; i < 4; i++) { const c = mul(0xc98f56, p.r.range(0.86, 1.1)); if (f) p.bevel(x + i * 4, y, 4, 16, c, 1.08, 0.82); else p.bevel(x, y + i * 4, 16, 4, c, 1.08, 0.82); } } });
def('marble', p => { p.fill(0xf1e8ea).noise(0.02); for (let i = 0; i < 7; i++) { let x = p.r.int(0, 63), y = 0; const c = p.r.pick([0xd8c8d0, 0xe2d3c6]); while (y < 64) { p.px(x, y, c); x += p.r.int(-1, 1); y++; } } p.frame(0, 0, 64, 64, 0xd9ccd2); });
def('marbleDark', p => { p.fill(0x4a4668).noise(0.04); for (let i = 0; i < 6; i++) { let x = p.r.int(0, 63), y = 0; while (y < 64) { p.px(x, y, 0x6d6894); x += p.r.int(-1, 1); y++; } } p.frame(0, 0, 64, 64, 0x3a3656); });
def('checker', p => { p.rect(0, 0, 64, 64, 0xf3e9ee); p.rect(0, 0, 32, 32, 0x4c4870); p.rect(32, 32, 32, 32, 0x4c4870); p.noise(0.03); for (const [x, y] of [[0, 0], [32, 0], [0, 32], [32, 32]]) { p.shade(x, y, 32, 1, 1.12); p.shade(x, y + 31, 32, 1, 0.85); } });
const damask = (name: string, c: C) => def(name, p => { p.fill(c).noise(0.025); for (let y = 0; y < 64; y += 32) for (let x = 0; x < 64; x += 32) for (const [ox, oy] of [[0, 0], [16, 16]]) { const X = x + ox + 8, Y = y + oy + 8, l = mul(c, 1.16); p.disc(X, Y - 3, 3, l, 255, 4); p.disc(X - 4, Y + 2, 2.4, l); p.disc(X + 4, Y + 2, 2.4, l); p.rect(X - 1, Y, 2, 8, l); } });
damask('damaskRed', 0x9e2f44); damask('damaskGreen', 0x2f6b5c); damask('damaskBlue', 0x34508f); damask('damaskPlum', 0x66407e);
def('wainscot', p => { p.fill(0x7a4a34).noise(0.04); p.rect(0, 0, 64, 5, 0xa36a48); p.rect(0, 5, 64, 2, 0x523020); for (const x of [2, 34]) { p.bevel(x, 12, 28, 44, 0x8a573c, 1.2, 0.7); p.bevel(x + 5, 18, 18, 32, 0x7a4a34, 0.75, 1.2); } });
def('trimGold', p => { p.fill(0xe8b64a).noise(0.04); p.rect(0, 0, 64, 6, 0xffe08a); p.rect(0, 54, 64, 10, 0xb07d28); for (let x = 0; x < 64; x += 8) p.rect(x, 24, 4, 14, 0xffd97a); });
def('tileMetro', p => { p.fill(0xc9d2dc); for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { const x = c * 16 + (r % 2) * 8, y = r * 8; p.rect(x, y, 15, 7, 0xfaf7ee); p.rect(x, y, 15, 2, 0xffffff); p.rect(x, y + 5, 15, 2, 0xdfe3e6); } });
def('tileTeal', p => { p.fill(0x1f6670); for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { const x = c * 16 + (r % 2) * 8, y = r * 8; p.rect(x, y, 15, 7, 0x2f97a0); p.rect(x, y, 15, 2, 0x5cc4c8); } });
def('bones', p => { p.fill(0x3e2f2c).noise(0.08); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = c * 16 + (r % 2) * 8 - 4, y = r * 16; if (r % 2 === 0) { p.disc(x + 8, y + 7, 6.5, 0xe2d2b0); p.rect(x + 4, y + 10, 8, 5, 0xe2d2b0); p.rect(x + 4, y + 6, 3, 3, K); p.rect(x + 9, y + 6, 3, 3, K); p.rect(x + 7, y + 10, 2, 1, K); for (let i = 0; i < 3; i++) p.rect(x + 5 + i * 3, y + 13, 1, 2, K); } else for (let i = 0; i < 4; i++) { p.disc(x + 3 + i * 4, y + 5, 2.2, 0xd6c39d); p.disc(x + 1 + i * 4, y + 11, 2.2, 0xc7b38c); } } });
def('rock', p => { p.fill(0x7c6a72).noise(0.1, 4).noise(0.06); p.line(0, 20, 30, 28, 0x5c4e57); p.line(30, 28, 63, 18, 0x5c4e57); p.line(20, 28, 14, 63, 0x5c4e57); p.line(44, 24, 50, 50, 0x5c4e57); });
def('vault', p => { p.fill(0x6f7c9a).noise(0.03); p.frame(0, 0, 64, 64, 0x4a5673, 255, 3); for (let i = 8; i < 64; i += 16) { p.rect(i, 8, 4, 4, 0xa9b6d4); p.rect(i, 52, 4, 4, 0xa9b6d4); } p.rect(8, 28, 48, 8, 0x59667f); p.rect(8, 28, 48, 1, 0x8f9dbb); });
def('goldbar', p => { p.fill(0x8a5a14); for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) p.bevel(c * 20 + (r % 2) * 10, r * 8, 19, 7, 0xffc93a, 1.2, 0.72); });
def('money', p => { p.fill(0x3d7a55); for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) { p.bevel(c * 32, r * 8, 31, 7, 0x8fd19a, 1.15, 0.8); p.rect(c * 32 + 12, r * 8, 6, 7, 0xfff2c9); } });

/* ---------- screens & electronics ---------- */
def('cctv', p => { p.fill(0x16202e, E(0.3)); for (let i = 0; i < 4; i++) { const x = (i % 2) * 32 + 1, y = (i >> 1) * 32 + 1; p.grad(x, y, 30, 30, 0x4f8f8a, 0x1f4a4c, 4, E(0.85)); p.rect(x + 3, y + 18, 24, 1, 0x9fe8d8, E(0.9)); p.rect(x + 8 + i * 3, y + 12, 4, 8, 0x0f2a2c, E(0.4)); p.rect(x + 2, y + 2, 3, 3, 0xff4a5a, E(1)); } });
def('server', p => { p.fill(0x272c3f); for (let y = 2; y < 64; y += 8) { p.bevel(2, y, 60, 7, 0x343b54, 1.3, 0.7); for (let i = 0; i < 7; i++) p.rect(6 + i * 5, y + 3, 2, 2, p.r.pick([0x4dff9a, 0x4dff9a, 0x5fc8ff, 0xffc93a, 0xff5a5a]), E(1)); p.rect(44, y + 2, 14, 3, 0x1a1e2c); } });
def('keypad', p => { p.fill(0x3a4058).noise(0.03); p.frame(0, 0, 64, 64, 0x596285, 255, 3); p.rect(10, 8, 44, 12, 0x7dffb0, E(0.9)); p.ctext(32, 11, '****', 0x0f3a24, 1, E(0.1)); for (let i = 0; i < 9; i++) p.bevel(12 + (i % 3) * 14, 25 + Math.floor(i / 3) * 12, 11, 9, 0xd5dcee, 1.1, 0.7); });
def('screenBlue', p => { p.grad(0, 0, 64, 64, 0x3f8fe8, 0x1c4a9a, 5, E(0.85)); for (let i = 0; i < 7; i++) p.rect(6, 8 + i * 7, p.r.int(14, 50), 3, 0xd5ecff, E(1)); });
def('exitSign', p => { p.fill(0x18a35c, E(0.9)); p.ctext(34, 22, 'SORTIE', W, 2, E(1)); p.frame(0, 0, 64, 64, 0x0f6b3c, E(0.5), 3); p.rect(24, 44, 16, 4, W, E(1)); p.line(36, 39, 43, 46, W, 2, E(1)); p.line(36, 52, 43, 46, W, 2, E(1)); });
def('vent', p => { p.fill(0x59607c); p.frame(0, 0, 64, 64, 0x828bab, 255, 5); for (let y = 10; y < 56; y += 7) { p.rect(8, y, 48, 4, 0x2b2f44); p.rect(8, y, 48, 1, 0x767f9e); } });
def('clock', p => { p.fill(0, 0); p.disc(32, 32, 31, 0x3a3550); p.disc(32, 32, 27, 0xfff3cf, E(0.9)); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.rect(32 + Math.cos(a) * 22 - 1, 32 + Math.sin(a) * 22 - 1, 3, 3, K, E(0.1)); } p.line(32, 32, 32, 15, K, 3, E(0.1)); p.line(32, 32, 44, 38, K, 3, E(0.1)); p.disc(32.5, 32.5, 3, 0xe23b4a, E(0.4)); });
def('metroSign', p => { p.fill(0x1d6b4e); p.frame(0, 8, 64, 48, 0x7fd19a, 255, 2); p.rect(3, 14, 58, 36, 0xffe9a8, E(0.95)); p.ctext(32, 26, 'METRO', 0xc02a3a, 2, E(0.4)); p.rect(21, 22, 2, 2, 0xc02a3a, E(0.4)); p.rect(23, 20, 2, 2, 0xc02a3a, E(0.4)); });
def('stationSign', p => { p.fill(0x1d3f9a).noise(0.03); p.frame(1, 14, 62, 36, W, 255, 2); p.ctext(32, 27, 'ARSENE', W, 2); p.rect(28, 21, 2, 2, W); p.rect(26, 23, 2, 2, W); });
def('carPaint', p => { p.fill(0xffffff, E(0.34)); });
def('signPassage', p => { p.fill(0x24614c); p.frame(0, 0, 64, 64, 0xe8b84a, 255, 3); p.ctext(32, 14, 'PASSAGE', 0xffe9a8, 2, E(0.9)); p.ctext(32, 34, 'DES', 0xffe9a8, 1, E(0.9)); p.ctext(32, 44, 'PANORAMAS', 0xffe9a8, 1, E(0.9)); });
def('signTurn', p => { p.fill(0x1a1f3e); p.frame(0, 0, 64, 64, W, 255, 3); for (let k = 0; k < 3; k++) for (let i = 0; i < 24; i++) { const y = 8 + i, w = i < 24 ? i : 48 - i; p.rect(8 + k * 16 + Math.floor(w / 2), y, 8, 1, 0xffd23a, E(1)); p.rect(8 + k * 16 + Math.floor(w / 2), 55 - i, 8, 1, 0xffd23a, E(1)); } });
def('signBlock', p => { p.fill(W); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (((x + y) >> 4) % 2) p.px(x, y, 0xe2324a, E(0.25)); p.rect(4, 22, 56, 20, W); p.ctext(32, 27, 'POLICE', 0x1d3f9a, 2); });
def('signRoute', p => { p.fill(0x1d4fb8); p.frame(0, 8, 64, 48, W, 255, 2); p.ctext(32, 16, 'PARIS', W, 2, E(0.8)); p.ctext(32, 34, '12 KM', W, 2, E(0.8)); });
def('plateAL', p => { p.fill(0xf4f0e0); p.frame(0, 16, 64, 32, K, 255, 2); p.ctext(32, 25, 'AL 1905', K, 2); });
def('wicker', p => { p.fill(0x6e4020); for (let y = 0; y < 64; y += 4) for (let x = 0; x < 64; x += 8) { if ((x / 8 + y / 4) % 2) { p.rect(x, y, 8, 3, 0xd09850); p.rect(x + 1, y, 6, 3, 0xe0ac62); p.rect(x + 2, y, 4, 1, 0xf6d090); } else { p.rect(x, y, 8, 3, 0xa06a34); p.rect(x + 3, y - 1, 2, 5, 0xc88c48); } } });
def('emblem', p => { const g = 0xffd24a, d = 0xb87a1c; p.rect(18, 8, 28, 26, g); p.rect(18, 26, 28, 5, 0xc02a3a); p.rect(8, 34, 48, 6, g); p.rect(8, 38, 48, 2, d); p.rect(18, 8, 4, 18, 0xfff0a8); p.ring(40, 50, 8, g, 2.4); p.line(48, 52, 54, 62, g, 1); });
def('hay', p => { p.fill(0xd8a94a).noise(0.16); for (let i = 0; i < 60; i++) { const x = p.r.int(0, 60), y = p.r.int(0, 60); p.line(x, y, x + p.r.int(-6, 6), y + p.r.int(-3, 3), p.r.pick([0xf0c86a, 0xb8883a, 0xe8bc5a]), 1); } });
def('field', p => { p.fill(0x55803f).noise(0.12); for (let x = 0; x < 64; x += 8) { p.rect(x, 0, 3, 64, 0x456c36); p.rect(x + 4, 0, 1, 64, 0x6c9a4c); } });
def('step', p => { p.bricks(32, 16, 0x8d86a0, 0xc8c0d2, 0.08, 0.5); p.rect(0, 0, 64, 3, 0xf0e8f4); p.rect(0, 60, 64, 4, 0x6d6684); });
def('taxi', p => { p.fill(0xffe08a, E(1)); p.ctext(32, 24, 'TAXI', K, 3, E(0.1)); });
def('neonMoulin', p => { p.fill(0x2a1426); p.frame(1, 16, 62, 32, 0xff4fa0, E(1), 2); p.ctext(32, 20, 'LE MOULIN', 0xffd2ec, 1, E(1)); p.ctext(32, 32, 'ROSE', 0xff6fb5, 2, E(1)); });
def('neonBar', p => { p.fill(0x1b1c33); p.ctext(32, 12, 'BAR', 0x6ff0ff, 3, E(1)); p.ctext(32, 38, 'OUVERT', 0xffe36b, 2, E(1)); });
def('neonHotel', p => { p.fill(0x1b1c33); 'HOTEL'.split('').forEach((c, i) => p.ctext(32, 2 + i * 12, c, 0xff7a6b, 2, E(1))); });
const poster = (name: string, bg: C, paint: Paint) => def(name, p => { p.fill(bg); paint(p); p.frame(0, 0, 64, 64, 0xf4ead2, 255, 2); p.noise(0.02); });
poster('posterCat', 0xf4b942, p => { p.disc(32, 40, 13, K, 255, 17); p.disc(32, 20, 9, K); p.rect(24, 8, 5, 8, K); p.rect(36, 8, 5, 8, K); p.rect(27, 18, 4, 3, 0xffe36b); p.rect(34, 18, 4, 3, 0xffe36b); p.line(44, 52, 54, 34, K, 3); p.ctext(32, 55, 'CHAT NOIR', 0xb3203a, 1); });
poster('posterOpera', 0x5e1f3a, p => { p.disc(32, 26, 13, 0xfff3e0, 255, 15); p.rect(24, 22, 6, 4, K); p.rect(35, 22, 6, 4, K); p.line(27, 34, 37, 34, 0xb3203a, 2); p.rect(32, 10, 14, 32, 0xe8b64a); p.rect(35, 22, 6, 4, K); p.ctext(32, 46, 'BAL MASQUE', 0xffe9a8, 1); p.ctext(32, 54, 'OPERA', 0xffe9a8, 1); });
poster('posterWanted', 0xf1e3c3, p => { p.ctext(32, 4, 'RECHERCHE', 0xb3203a, 1); p.rect(16, 13, 32, 32, 0xd2bf97); p.rect(23, 14, 18, 11, K); p.rect(19, 24, 26, 3, K); p.rect(24, 27, 16, 14, 0xf0c8a0); p.rect(27, 31, 3, 3, K); p.ring(36, 32.5, 4, 0xd9a02e, 1); p.rect(28, 37, 8, 1, K); p.ctext(32, 48, 'A. LUPIN', K, 1); p.ctext(32, 56, '€ 1000000', 0xb3203a, 1); });
poster('posterLouvre', 0x3b6fa8, p => { for (let i = 0; i < 26; i++) p.rect(32 - i, 14 + i, i * 2, 1, i % 6 ? 0xbfeaff : 0xffffff); p.rect(6, 40, 52, 4, 0xe8d3a8); p.ctext(32, 49, 'LOUVRE', W, 2); });

/* ---------- paintings ---------- */
const frameP = (p: Px) => { p.frame(0, 0, 64, 64, 0xe8b64a, 255, 5); p.frame(0, 0, 64, 64, 0xffe08a, 255, 1); p.frame(4, 4, 56, 56, 0x9a6a1f); };
def('mona', p => { p.grad(0, 0, 64, 64, 0x8fae8c, 0x5b6a4a, 6); p.line(6, 30, 24, 24, 0x74936f, 4); p.line(42, 26, 60, 34, 0x6f8a63, 4); p.line(8, 40, 20, 34, 0xc2b07a, 2); p.disc(32, 26, 12, 0x3a2519, 255, 16); p.rect(20, 26, 24, 22, 0x3a2519); p.disc(32, 25, 8, 0xe9bd86, 255, 11); p.rect(28, 34, 8, 8, 0xdca973); p.disc(32, 54, 18, 0x40322a, 255, 13); p.disc(32, 43, 8, 0xe2b27c, 255, 5); p.disc(32, 57, 12, 0xd9a672, 255, 4); p.rect(27, 23, 3, 2, 0x4a2f20); p.rect(34, 23, 3, 2, 0x4a2f20); p.rect(31, 25, 2, 4, 0xc78f5c); p.rect(29, 31, 6, 1, 0x9a4f3c); p.px(28, 30, 0x9a4f3c); p.px(35, 30, 0x9a4f3c); p.noise(0.03); frameP(p); });
def('paint1', p => { p.grad(0, 0, 64, 40, 0x24407f, 0x5d88c9, 6); for (const [x, y, r] of [[14, 14, 5], [30, 20, 6], [47, 12, 7]]) { p.ring(x, y, r + 2, 0x9cc4ee, 1); p.disc(x, y, r - 2, 0xffe36b); } p.rect(0, 42, 64, 22, 0x2a4a5e); for (let i = 0; i < 12; i++) p.rect(p.r.int(4, 54), p.r.int(42, 52), 5, 6, 0x1f3244); p.speck(0xffe36b, 9, 1); for (let i = 0; i < 30; i++) p.rect(10 + (i % 4), 58 - i, 5 - i / 8, 1, 0x1a2e2a); frameP(p); });
def('paint2', p => { p.fill(0xf2c45a).noise(0.05, 2); p.rect(0, 46, 64, 18, 0xc98a3a); p.bevel(24, 38, 17, 18, 0xe8dcb0, 1.1, 0.8); for (const [x, y] of [[20, 26], [32, 18], [44, 26], [26, 34], [39, 35]]) { p.disc(x, y, 7, 0xf09a1e); p.disc(x, y, 3.4, 0x7a4418); } frameP(p); });
def('paint3', p => { p.grad(0, 0, 64, 34, 0xffb07a, 0xffe2a8, 6); p.disc(44, 20, 5, 0xff5f3a); p.grad(0, 34, 64, 30, 0x5a7fb0, 0x2f4a78, 6); for (let i = 0; i < 16; i++) p.rect(38 + p.r.int(-4, 6), 35 + i * 2, p.r.int(3, 9), 1, 0xff8a5a); p.line(20, 44, 32, 44, 0x1c2a44, 3); p.line(24, 30, 24, 44, 0x1c2a44, 1); frameP(p); });
def('paint4', p => { p.fill(0x2b2226); p.disc(32, 26, 9, 0xe8c39a, 255, 11); p.rect(20, 40, 24, 24, 0x5c1f2c); p.rect(22, 36, 20, 6, 0xf4efe2); p.disc(32, 15, 13, 0x1f1a1e, 255, 5); p.rect(28, 24, 2, 2, K); p.rect(35, 24, 2, 2, K); p.rect(29, 32, 7, 1, 0x7a3a2a); p.rect(26, 29, 12, 2, 0x6b3a24); frameP(p); });
def('paint5', p => { p.fill(0xf6efe2); p.rect(5, 5, 26, 30, 0xe23b4a); p.rect(33, 5, 26, 18, W); p.rect(33, 25, 26, 34, 0x2a56c6); p.rect(5, 37, 14, 22, 0xffd34d); p.rect(31, 5, 3, 54, K); p.rect(5, 35, 27, 3, K); p.rect(33, 23, 26, 3, K); p.rect(19, 37, 3, 22, K); frameP(p); });
def('paint6', p => { p.grad(0, 0, 64, 64, 0x9fd3b0, 0x4f8f8c, 5); for (let i = 0; i < 26; i++) { const x = p.r.int(5, 54), y = p.r.int(18, 56); p.rect(x, y, p.r.int(5, 9), 2, 0x3f7a5a); if (i % 3 === 0) { p.rect(x + 1, y - 2, 4, 2, 0xffb3d1); p.rect(x + 2, y - 3, 2, 1, W); } } p.ring(32, 28, 26, 0x6b4a34, 2); frameP(p); });
def('paint7', p => { p.fill(0x6b7f9a); p.grad(0, 0, 64, 64, 0xc9b27a, 0x5a4a3a, 5); p.rect(12, 34, 40, 14, 0x3a2a24); p.line(32, 10, 32, 40, 0x3a2a24, 2); p.rect(33, 10, 14, 9, 0x2a56c6); p.rect(37, 10, 5, 9, W); p.rect(42, 10, 6, 9, 0xe23b4a); for (const x of [16, 24, 40, 47]) { p.disc(x, 31, 3, 0xe8c39a); p.rect(x - 3, 34, 6, 7, 0x8a3a3a); } frameP(p); });
def('tapestry', p => { p.fill(0x8a2438).noise(0.05); for (let i = 0; i < 26; i++) { const x = p.r.int(6, 56), y = p.r.int(6, 56); p.rect(x, y, 2, 2, 0xffd27a); p.rect(x + 2, y + 2, 1, 1, 0x4f9a6a); } p.disc(32, 34, 10, 0xf6efe2, 255, 7); p.rect(38, 20, 5, 12, 0xf6efe2); p.line(42, 20, 46, 8, 0xffe9a8, 1); p.frame(0, 0, 64, 64, 0x2a3f7a, 255, 4); });
def('sand', p => { p.fill(0xdcb274).noise(0.07); for (let i = 0; i < 26; i++) { const x = p.r.int(0, 60), y = p.r.int(0, 63); p.rect(x, y, p.r.int(2, 5), 1, p.r.chance(0.5) ? 0xc69a5e : 0xeecb90); } for (let y = 0; y < 64; y += 32) p.rect(0, y, 64, 1, 0xb88a52); for (let x = 0; x < 64; x += 32) p.rect(x, 0, 1, 64, 0xb88a52); });
def('hiero', p => { p.fill(0xe2c07a).noise(0.05); for (let y = 6; y < 60; y += 14) for (let x = 5; x < 58; x += 11) { const k = p.r.int(0, 4), c = p.r.pick([0x7a4a2a, 0x2a5a8a, 0x9a3a2a]); if (k === 0) p.ring(x + 4, y + 4, 4, c); if (k === 1) { p.rect(x + 3, y, 2, 9, c); p.rect(x, y + 3, 8, 2, c); } if (k === 2) { p.disc(x + 4, y + 4, 4, c, 255, 2); p.px(x + 4, y + 4, 0xe2c07a); } if (k === 3) { p.rect(x, y + 6, 8, 2, c); p.rect(x + 1, y, 2, 6, c); p.rect(x + 5, y + 2, 2, 4, c); } if (k === 4) p.line(x, y + 8, x + 7, y, c, 2); } });

/* ---------- vehicles ---------- */
def('carSide', p => { p.fill(0xfafafa); p.rect(0, 44, 64, 2, 0xcfd3dc); p.rect(31, 8, 1, 46, 0xc3c8d4); p.rect(24, 22, 5, 2, 0x8e94a6); });
def('carGlass', p => { p.grad(0, 0, 64, 64, 0x6f95cf, 0x2a3a66, 5); p.line(8, 50, 40, 10, 0xb9d6ff, 5); });
def('headlight', p => { p.fill(0xfff6d0, E(1)); p.frame(0, 0, 64, 64, 0xb9c2d6, 255, 8); });
def('taillight', p => { p.fill(0xff3a4a, E(0.9)); p.frame(0, 0, 64, 64, 0x7a1a28, 255, 8); });
def('tire', p => { p.fill(0x2a2935); p.disc(32, 32, 20, 0xb9c2d6); p.disc(32, 32, 7, 0x59607c); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; p.disc(32 + Math.cos(a) * 13, 32 + Math.sin(a) * 13, 3, 0x59607c); } });
def('policeCar', p => { p.fill(0xf6f7fb); p.rect(0, 26, 64, 16, 0x2a56c6); p.rect(0, 24, 64, 2, 0xe23b4a); p.ctext(32, 29, 'POLICE', W, 2); });
/* ---------- hideout & heist interiors ---------- */
def('blueprint', p => { p.fill(0x1f4fa8, E(0.35)).noise(0.03); for (let i = 0; i < 64; i += 8) { p.rect(i, 0, 1, 64, 0x3a6cc4, E(0.4)); p.rect(0, i, 64, 1, 0x3a6cc4, E(0.4)); } const c = 0xe4f0ff, e = E(0.75); p.frame(6, 8, 30, 22, c, e); p.frame(36, 8, 20, 34, c, e); p.frame(6, 30, 30, 26, c, e); p.rect(18, 29, 6, 3, 0x1f4fa8, E(0.35)); p.rect(35, 16, 3, 6, 0x1f4fa8, E(0.35)); p.ring(46, 24, 6, 0xffd86a, 1, e); p.line(20, 50, 20, 32, 0xff6a6a, 1, e); p.line(20, 20, 36, 19, 0xff6a6a, 1, e); p.line(20, 32, 20, 20, 0xff6a6a, 1, e); p.line(36, 19, 45, 23, 0xff6a6a, 1, e); });
def('blueGrid', p => { p.fill(0x173c86, E(0.3)); for (let i = 0; i < 64; i += 16) { p.rect(i, 0, 1, 64, 0x2f60b8, E(0.45)); p.rect(0, i, 64, 1, 0x2f60b8, E(0.45)); } p.rect(0, 0, 1, 64, 0x5f94e8, E(0.55)); p.rect(0, 0, 64, 1, 0x5f94e8, E(0.55)); });
def('cork', p => { p.fill(0xb98a5a).noise(0.12).speck(0x94683f, 120).speck(0xd8ab78, 80); p.frame(0, 0, 64, 64, 0x6a4430, 255, 2); const card = (x: number, y: number, w: number, h: number, c: C, d: C) => { p.rect(x + 1, y + 1, w, h, 0x7a5636); p.rect(x, y, w, h, 0xf6efe2); p.rect(x + 1, y + 1, w - 2, h - 4, c); p.disc(x + w / 2, y + h / 2 - 2, 2, d); p.rect(x + (w >> 1), y - 1, 2, 2, 0xe8384f); }; card(6, 8, 13, 14, 0x9fc4e8, 0x7a4a2a); card(26, 6, 15, 12, 0xe8c87a, 0x8a5a14); card(48, 10, 11, 14, 0xc8a0d8, 0x4a2a5a); card(8, 38, 15, 13, 0x9ad0a8, 0x2a4a3a); card(32, 34, 13, 16, 0xe89a8a, 0x5a1a1a); card(50, 40, 10, 12, 0xd8d8e8, 0x2a2a3a); const r = 0xd02038; p.line(13, 8, 33, 6, r); p.line(34, 6, 54, 10, r); p.line(33, 6, 38, 34, r); p.line(15, 38, 38, 34, r); p.line(38, 34, 55, 40, r); });
def('pegboard', p => { p.fill(0xa87a52).noise(0.05); for (let y = 4; y < 64; y += 8) for (let x = 4; x < 64; x += 8) p.rect(x, y, 1, 1, 0x4a3020); const m = 0xc6cee0, d = 0x3a3f58; p.rect(8, 8, 3, 20, 0x8a5a3a); p.rect(5, 8, 9, 5, m); p.line(24, 8, 24, 28, d, 2); p.disc(24, 9, 4, m); p.disc(24, 9, 2, 0xa87a52); p.line(36, 10, 48, 26, 0xc23a3a, 3); p.line(48, 10, 36, 26, 0xc23a3a, 3); p.line(36, 10, 40, 16, m, 2); p.line(48, 10, 44, 16, m, 2); p.rect(8, 38, 18, 4, m); p.rect(8, 42, 18, 1, d); p.rect(4, 36, 5, 8, 0x8a5a3a); p.ring(40, 46, 7, m, 2); p.rect(54, 36, 3, 20, 0xe8b64a); p.rect(53, 34, 5, 4, d); });
def('news', p => { p.fill(0xeee4cc).noise(0.03); p.ctext(32, 3, "L'ECHO", 0x2a2230, 2); p.rect(2, 15, 60, 1, 0x2a2230); p.rect(4, 18, 34, 20, 0x8a8494); p.disc(20, 27, 6, 0x4a4458); p.rect(14, 18, 13, 5, 0x2a2230); p.rect(11, 22, 19, 1, 0x2a2230); for (let y = 19; y < 62; y += 3) { p.rect(41, y, p.r.int(14, 20), 1, 0x6a6474); if (y > 40) p.rect(4, y, p.r.int(26, 34), 1, 0x6a6474); } });
def('curtain', p => { p.fill(0xb0203a); for (let x = 0; x < 64; x += 8) { p.rect(x, 0, 2, 64, 0x7a1228); p.rect(x + 2, 0, 1, 64, 0x941a32); p.rect(x + 5, 0, 2, 64, 0xd83a52); } p.noise(0.04); });
def('rug', p => { p.fill(0x8a2038).noise(0.05); p.frame(1, 1, 62, 62, 0xe8b64a, 255, 2); p.frame(5, 5, 54, 54, 0x2a3f7a, 255, 4); for (let i = 7; i < 58; i += 6) { p.rect(i, 6, 2, 2, 0xf6e2a8); p.rect(i, 56, 2, 2, 0xf6e2a8); p.rect(6, i, 2, 2, 0xf6e2a8); p.rect(56, i, 2, 2, 0xf6e2a8); } for (let r = 18; r > 2; r -= 4) p.disc(32, 32, r, r % 8 === 2 ? 0xe8b64a : 0x5a1428, 255, r * 0.72); });
def('books', p => { p.fill(0x4a2f22); for (let r = 0; r < 4; r++) { let x = 1; while (x < 62) { const w = p.r.int(3, 6), h = p.r.int(9, 13), c = p.r.pick([0x8a2438, 0x2a5a8a, 0x2e7a56, 0xc98a3a, 0x5a3a7a, 0xd8ccb0, 0x3a3048]); p.bevel(x, r * 16 + 14 - h, w, h, c, 1.2, 0.75); p.rect(x + 1, r * 16 + 16 - h, Math.max(1, w - 2), 1, 0xf0d890); x += w; } p.rect(0, r * 16 + 14, 64, 2, 0x7a5236); } });
def('grate', p => { p.fill(0x2a2f48); for (let i = 0; i < 64; i += 8) { p.rect(i, 0, 2, 64, 0x59638a); p.rect(0, i, 64, 2, 0x4a5376); } });
def('fishtank', p => { p.grad(0, 0, 64, 64, 0x5fd8f0, 0x1a5ab0, 7, E(0.8)); p.rect(0, 56, 64, 8, 0xe8cc8a, E(0.4)); for (let i = 0; i < 6; i++) { const x = p.r.int(4, 58); p.line(x, 56, x + p.r.int(-3, 3), p.r.int(30, 46), 0x2fae6a, 2, E(0.5)); } for (const [x, y, c] of [[14, 20, 0xffa03a], [36, 30, 0xff5a7a], [48, 14, 0xffe04a], [22, 42, 0xffffff]] as [number, number, number][]) { p.disc(x, y, 4, c, E(0.8), 2.5); p.rect(x - 7, y - 2, 3, 4, c, E(0.8)); p.px(x + 2, y - 1, K, E(0.2)); } });
def('neonLupin', p => { p.fill(0, 0); p.ctext(32, 24, 'LUPIN', 0xffd0f0, 3, E(1)); });
def('arcade', p => { p.fill(0x3a2a78); p.frame(6, 6, 52, 40, 0x15101f, 255, 4); p.rect(10, 10, 44, 32, 0x0f1a3a, E(0.5)); p.rect(18, 30, 6, 6, 0xffd23a, E(1)); p.rect(38, 16, 6, 6, 0xff5a7a, E(1)); for (let x = 12; x < 52; x += 6) p.rect(x, 38, 4, 2, 0x5fe0a0, E(1)); p.rect(12, 52, 8, 8, 0xe8384f); p.rect(30, 53, 5, 5, 0x5fe0ff); p.rect(42, 53, 5, 5, 0xffd23a); });
def('stage', p => { p.fill(0x6a4232); for (let y = 0; y < 64; y += 8) { p.bevel(0, y, 64, 7, mul(0xa06a48, p.r.range(0.9, 1.08)), 1.08, 0.8); p.rect(p.r.int(4, 58), y, 1, 7, 0x5a3426); } p.noise(0.05); });
def('waterDark', p => { p.fill(0x1c4a6a, E(0.25)); for (let i = 0; i < 22; i++) p.rect(p.r.int(0, 52), p.r.int(0, 63), p.r.int(4, 12), 1, p.r.pick([0x3a86a8, 0x5fc0d0, 0x2a6a8a]), E(0.4)); });
def('pipes', p => { p.fill(0x3a3448).noise(0.05); for (const [y, h, c] of [[6, 9, 0xb06a3a], [22, 7, 0x6a8a9a], [38, 11, 0x8a5a7a], [54, 6, 0xc98a3a]] as [number, number, number][]) { p.rect(0, y, 64, h, c); p.rect(0, y + 1, 64, 2, mul(c, 1.35)); p.rect(0, y + h - 2, 64, 2, mul(c, 0.6)); for (let x = 10; x < 64; x += 24) p.rect(x, y - 1, 4, h + 2, mul(c, 0.8)); } });
def('dialFace', p => { p.fill(0x59638a).noise(0.03); p.disc(32, 32, 28, 0xc6cee0); p.disc(32, 32, 24, 0x1c2036); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; p.line(32 + Math.sin(a) * 22, 32 - Math.cos(a) * 22, 32 + Math.sin(a) * (i % 5 ? 19 : 16), 32 - Math.cos(a) * (i % 5 ? 19 : 16), W); } p.disc(32, 32, 11, 0xc98a3a); p.disc(32, 32, 9, 0xffc93a); p.rect(31, 24, 2, 8, 0x7a4a14); });
def('mapParis', p => { p.fill(0xe8d8b0).noise(0.04); for (let i = 0; i < 14; i++) p.line(p.r.int(0, 63), p.r.int(0, 63), p.r.int(0, 63), p.r.int(0, 63), 0xc8b088); p.line(0, 40, 22, 30, 0x6aa8d8, 4); p.line(22, 30, 40, 38, 0x6aa8d8, 4); p.line(40, 38, 63, 26, 0x6aa8d8, 4); for (const [x, y] of [[14, 14], [34, 22], [46, 50], [54, 10]]) { p.rect(x, y, 3, 3, 0xe8384f); p.rect(x + 1, y + 3, 1, 3, 0x7a1228); } p.frame(0, 0, 64, 64, 0x9a7a4a, 255, 2); });

def('trainSide', p => { p.fill(0x2a3f7a).noise(0.02); p.rect(0, 0, 64, 6, 0xc9d2e8); p.rect(0, 44, 64, 4, 0xe8b64a); p.bevel(8, 12, 48, 24, 0x1c2540, 0.8, 1.2); p.grad(10, 14, 44, 20, 0xffe08a, 0xffb347, 3, E(0.85)); p.rect(31, 14, 2, 20, 0x1c2540); });
def('trainSteel', p => { p.fill(0x7c879f).noise(0.03); for (let x = 0; x < 64; x += 8) { p.rect(x, 0, 1, 64, 0xa3adc4); p.rect(x + 1, 0, 1, 64, 0x5d6780); } p.rect(0, 50, 64, 6, 0xe23b4a); });
def('trainRoof', p => { p.fill(0x626b84).noise(0.04); for (let y = 0; y < 64; y += 16) { p.rect(0, y, 64, 2, 0x8791ac); p.rect(0, y + 2, 64, 1, 0x474f66); } });
def('seat', p => { p.fill(0x7a2a4a).noise(0.05); for (let y = 4; y < 64; y += 12) for (let x = 4; x < 64; x += 12) { p.rect(x, y, 4, 4, 0xa84a6a); p.px(x + 1, y + 1, 0xffd27a); } });

/* ---------- characters ----------
   alpha 255 = multiplied by the character's tint, alpha 200 = fixed colour. Torso layers: left half front, right half back. */
const U = 200;
const TORSO = (name: string, paint: (p: Px) => void) => def(name, p => { p.fill(W).noise(0.025); paint(p); });
const collar = (p: Px, c: C) => { p.rect(10, 0, 5, 5, c, U); p.rect(17, 0, 5, 5, c, U); };
const vee = (p: Px, c: C, h = 30, w = 9) => { for (let y = 0; y < h; y++) { const k = Math.round(w * (1 - y / h)); p.rect(16 - k, y, k * 2, 1, c, U); } };
const bow = (p: Px, c: C) => { p.rect(11, 3, 4, 6, c, U); p.rect(17, 3, 4, 6, c, U); p.rect(15, 4, 2, 4, mul(c, 0.7), U); };
const tie = (p: Px, c: C, h = 26) => { p.rect(14, 2, 4, 4, mul(c, 0.8), U); p.rect(14, 6, 4, h - 8, c, U); p.rect(15, h - 2, 2, 3, c, U); p.rect(15, 10, 2, 2, mul(c, 1.3), U); p.rect(15, 18, 2, 2, mul(c, 1.3), U); };
def('cTux', p => { p.fill(0x23212f, U).noise(0.05); vee(p, 0xfafafa, 40, 10); for (let y = 0; y < 40; y++) { const k = Math.round(10 * (1 - y / 40)); p.rect(16 - k - 4, y, 4, 1, 0x3d3850, U); p.rect(16 + k, y, 4, 1, 0x3d3850, U); } p.rect(15, 14, 2, 2, 0xe8b64a, U); p.rect(15, 22, 2, 2, 0xe8b64a, U); p.rect(15, 30, 2, 2, 0xe8b64a, U); bow(p, 0xe23b4a); p.rect(4, 16, 5, 3, 0xe23b4a, U); p.rect(5, 14, 3, 2, 0xff6a6a, U); p.rect(47, 20, 1, 44, 0x14121c, U); p.rect(0, 52, 32, 2, 0x14121c, U); });
def('cTux2', p => { p.fill(0x2a2838, U).noise(0.05); vee(p, 0xfafafa, 40, 9); for (let y = 0; y < 40; y++) { const k = Math.round(9 * (1 - y / 40)); p.rect(16 - k - 4, y, 4, 1, 0x4a465e, U); p.rect(16 + k, y, 4, 1, 0x4a465e, U); } for (const y of [14, 22, 30]) p.rect(15, y, 2, 2, K, U); bow(p, 0x15131c); });
TORSO('cSuit', p => { p.shade(0, 0, 64, 64, 0.94); vee(p, 0xfafafa, 28, 8); for (let y = 0; y < 30; y++) { const k = Math.round(8 * (1 - y / 30)); for (const x of [16 - k - 4, 16 + k]) p.shade(x, y, 4, 1, 0.8); } tie(p, 0xc02a3a); p.rect(15, 36, 2, 2, K, U); p.rect(15, 46, 2, 2, K, U); p.shade(5, 40, 7, 1, 0.7); p.shade(20, 40, 7, 1, 0.7); p.shade(47, 0, 1, 64, 0.85); });
TORSO('cShirt', p => { collar(p, 0xffffff); p.shade(16, 5, 1, 59, 0.75); for (let y = 10; y < 60; y += 10) p.rect(15, y, 2, 2, 0xf4ead2, U); p.shade(20, 16, 7, 8, 0.9); });
TORSO('cStripe', p => { p.fill(0xfaf7ee, U); for (let y = 6; y < 64; y += 8) p.rect(0, y, 64, 4, 0x2a3f8a, U); });
TORSO('cHoodie', p => { p.shade(8, 0, 16, 5, 0.75); p.rect(12, 5, 1, 12, W, U); p.rect(19, 5, 1, 12, W, U); p.shade(7, 40, 18, 14, 0.86); p.shade(7, 40, 18, 1, 0.75); p.shade(38, 0, 20, 14, 0.85); });
TORSO('cPuffer', p => { for (let y = 0; y < 64; y += 10) { p.shade(0, y, 64, 2, 0.72); p.shade(0, y + 2, 64, 2, 1.0); p.shade(0, y + 7, 64, 3, 0.88); } p.rect(15, 0, 2, 64, 0x4a4d66, U); });
TORSO('cDots', p => { for (let y = 3; y < 64; y += 8) for (let x = 2 + ((y >> 3) % 2) * 4; x < 64; x += 8) p.rect(x, y, 3, 3, W, U); p.shade(0, 34, 64, 3, 0.7); });
TORSO('cDress', p => { p.shade(8, 0, 16, 7, 0.9); p.rect(0, 33, 64, 5, K, U); p.rect(14, 33, 4, 5, 0xe8b64a, U); });
TORSO('cCoat', p => { vee(p, 0xf4ead2, 14, 6); p.shade(15, 14, 1, 50, 0.7); for (const y of [20, 32, 46]) { p.rect(10, y, 3, 3, 0xe8b64a, U); p.rect(19, y, 3, 3, 0xe8b64a, U); } p.shade(0, 38, 64, 4, 0.72); });
TORSO('cScarfCoat', p => { p.shade(15, 14, 1, 50, 0.7); p.rect(4, 0, 24, 9, 0xe2574a, U); p.rect(18, 8, 6, 22, 0xe2574a, U); p.rect(18, 26, 6, 1, 0xffd9a0, U); p.rect(36, 0, 24, 9, 0xe2574a, U); });
TORSO('cHawaii', p => { for (let i = 0; i < 26; i++) { const x = p.r.int(0, 59), y = p.r.int(0, 59), c = p.r.pick([0xffe36b, 0xff7ab0, 0xffffff, 0x6be08a]); p.rect(x + 1, y, 2, 4, c, U); p.rect(x, y + 1, 4, 2, c, U); } collar(p, 0xffffff); });
TORSO('cTee', p => { p.rect(9, 20, 14, 12, 0xf4ead2, U); p.text(10, 24, 'J', K, 1, U); p.rect(14, 24, 4, 3, 0xe23b4a, U); p.rect(15, 27, 2, 1, 0xe23b4a, U); p.text(19, 24, 'P', K, 1, U); });
def('cPolice', p => { p.fill(0x27407f, U).noise(0.04); p.rect(0, 20, 64, 9, 0xcfe0ff, U); p.rect(0, 29, 64, 2, 0xe23b4a, U); p.text(36, 22, 'POLICE', 0x1c2f63, 1, U); p.rect(6, 7, 6, 7, 0xffd34d, U); p.rect(8, 9, 2, 3, 0xfff2c0, U); p.rect(14, 0, 4, 60, 0x1c2f63, U); p.rect(0, 56, 64, 6, 0x15131c, U); p.rect(13, 56, 6, 6, 0xb9c2d6, U); p.rect(20, 36, 6, 9, K, U); });
def('cGuard', p => { p.fill(0x3a3f58, U).noise(0.04); vee(p, 0xe8eefc, 26, 8); tie(p, 0x8a2438); p.rect(4, 14, 7, 5, 0xe8b64a, U); p.rect(20, 14, 7, 5, 0xfafafa, U); p.rect(21, 15, 3, 3, 0xe8b08a, U); p.text(34, 14, 'SECURITE', 0xffe36b, 1, U); p.rect(0, 56, 64, 6, 0x15131c, U); p.rect(13, 56, 6, 6, 0xe8b64a, U); });
def('cElite', p => { p.fill(0x23252f, U).noise(0.05); p.bevel(3, 8, 26, 34, 0x343747, 1.3, 0.7, U); for (const x of [5, 13, 21]) p.bevel(x, 26, 6, 12, 0x43475c, 1.3, 0.7, U); p.text(12, 14, 'BRI', W, 1, U); p.text(42, 14, 'BRI', W, 2, U); });
def('cWaiter', p => { p.fill(0xfafafa, U); p.rect(0, 12, 10, 52, 0x2a2734, U); p.rect(22, 12, 10, 52, 0x2a2734, U); for (let y = 12; y < 40; y++) { const k = Math.round(6 * (1 - (y - 12) / 28)); p.rect(10, y, 6 - k, 1, 0x2a2734, U); p.rect(16 + k, y, 6 - k, 1, 0x2a2734, U); } p.rect(10, 40, 12, 24, 0x2a2734, U); p.rect(32, 10, 32, 54, 0x2a2734, U); bow(p, 0x15131c); for (const y of [44, 52]) p.rect(15, y, 2, 2, 0xe8b64a, U); });
def('cChef', p => { p.fill(0xfafafa, U).noise(0.02); for (const y of [12, 24, 36, 48]) { p.rect(11, y, 3, 3, 0x9aa3bd, U); p.rect(18, y, 3, 3, 0x9aa3bd, U); } p.rect(8, 0, 16, 6, 0xe23b4a, U); });
def('cTrench', p => { p.fill(0xc9a06a, U).noise(0.04); vee(p, 0xfafafa, 16, 6); tie(p, 0x3f6b4a, 15); p.rect(5, 2, 5, 20, 0xb58c58, U); p.rect(22, 2, 5, 20, 0xb58c58, U); p.rect(15, 18, 1, 46, 0x8f6b3e, U); for (const y of [24, 48]) { p.rect(10, y, 3, 3, 0x5e3b26, U); p.rect(19, y, 3, 3, 0x5e3b26, U); } p.rect(0, 36, 64, 6, 0x8f6b3e, U); p.rect(12, 35, 8, 8, 0xe8b64a, U); p.rect(14, 37, 4, 4, 0x8f6b3e, U); });
def('cTweed', p => { p.fill(0xa9855a, U); for (let i = 0; i < 64; i += 8) { p.rect(i, 0, 3, 64, 0x8f6d48, U); } for (let i = 0; i < 64; i += 8) { p.rect(0, i, 64, 2, 0x7d5c3c, U); } for (let i = 4; i < 64; i += 16) { p.rect(i, 0, 1, 64, 0xe0a85a, U); p.rect(0, i, 64, 1, 0xe0a85a, U); } vee(p, 0xfafafa, 14, 5); bow(p, 0x3f6b4a); p.rect(15, 14, 1, 50, 0x5e4026, U); });
def('cCat', p => { p.fill(0x2b2438, U).noise(0.04); p.rect(15, 0, 2, 42, 0xe8b64a, U); p.rect(0, 44, 64, 6, 0x9a2a5a, U); p.rect(13, 43, 6, 8, 0xe8b64a, U); p.rect(4, 0, 2, 44, 0x4a3d60, U); p.rect(26, 0, 2, 44, 0x4a3d60, U); });
def('cApron', p => { p.fill(0x8f6fc0, U); for (let i = 0; i < 34; i++) p.rect(p.r.int(0, 61), p.r.int(0, 61), 3, 3, p.r.pick([0xffd9ec, 0xffe36b, 0xc9b3ee]), U); p.rect(7, 14, 18, 50, 0xfafafa, U); p.rect(8, 0, 3, 14, 0xfafafa, U); p.rect(21, 0, 3, 14, 0xfafafa, U); p.rect(11, 40, 10, 9, 0xe8e0f0, U); p.rect(36, 34, 24, 5, 0xfafafa, U); p.rect(12, 0, 8, 5, 0xfafafa, U); });
def('cOverall', p => { p.fill(0xb8483a, U); for (let i = 0; i < 64; i += 8) { p.rect(i, 0, 2, 64, 0x8f3329, U); p.rect(0, i, 64, 2, 0x8f3329, U); } p.rect(6, 20, 20, 44, 0x3f62a8, U); p.rect(6, 0, 4, 20, 0x3f62a8, U); p.rect(22, 0, 4, 20, 0x3f62a8, U); p.rect(7, 19, 3, 3, 0xe8b64a, U); p.rect(22, 19, 3, 3, 0xe8b64a, U); p.bevel(10, 26, 12, 10, 0x4a70bc, 1.2, 0.7, U); p.rect(32, 26, 32, 38, 0x3f62a8, U); p.rect(40, 0, 4, 26, 0x3f62a8, U); p.rect(54, 0, 4, 26, 0x3f62a8, U); });
def('cHack', p => { p.fill(0x2f3a4f, U).noise(0.04); p.rect(8, 0, 16, 5, 0x1f2736, U); p.rect(12, 5, 1, 12, 0x5fe0ff, U); p.rect(19, 5, 1, 12, 0x5fe0ff, U); p.text(7, 24, '404', 0x5fff9a, 1, U); p.rect(6, 22, 19, 1, 0x5fe0ff, U); p.rect(6, 31, 19, 1, 0x5fe0ff, U); p.rect(7, 42, 18, 12, 0x283244, U); p.rect(38, 0, 20, 14, 0x1f2736, U); });
def('cGown', p => { p.fill(W).noise(0.03); for (let i = 0; i < 40; i++) p.rect(p.r.int(0, 62), p.r.int(20, 62), 2, 2, 0xffffff, U); p.rect(0, 30, 64, 3, 0xffe08a, U); p.shade(10, 0, 12, 8, 1); });
TORSO('cPants', p => { p.shade(15, 0, 2, 64, 0.82); p.shade(47, 0, 2, 64, 0.82); p.shade(0, 58, 64, 6, 0.85); });
TORSO('cJean', p => { p.noise(0.09); p.rect(2, 0, 1, 64, 0xe0a85a, U); p.rect(34, 0, 1, 64, 0xe0a85a, U); p.shade(0, 58, 64, 6, 1.12); });
def('cBoxers', p => { p.fill(0xfafafa, U); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) p.art(['.#.#.', '#####', '#####', '.###.', '..#..'], { '#': 0xff3a5a }, c * 16 + (r % 2) * 8 + 3, r * 16 + 4, 2, U); });
def('cSkin', p => p.fill(W).noise(0.02));
def('cShoe', p => { p.fill(W); p.rect(0, 46, 64, 18, 0xfafafa, U); p.rect(0, 46, 64, 3, 0xcfd3dc, U); p.shade(0, 0, 64, 6, 0.85); p.rect(24, 10, 16, 3, 0xfafafa, U); p.rect(24, 20, 16, 3, 0xfafafa, U); });
def('cSneakL', p => { p.fill(0xfafafa, U); p.rect(0, 50, 64, 14, 0xe23b4a, U); p.rect(0, 47, 64, 3, 0xcfd3dc, U); p.rect(24, 10, 16, 3, 0xcfd3dc, U); p.rect(24, 20, 16, 3, 0xcfd3dc, U); p.line(6, 40, 26, 24, 0xe23b4a, 4, U); });
def('cLeather', p => { p.fill(W).noise(0.03); p.rect(0, 52, 64, 12, K, U); p.shade(0, 0, 64, 5, 0.8); p.shade(20, 12, 24, 2, 0.75); });
def('cShoeBk', p => { p.fill(0x23212f, U).noise(0.04); p.rect(0, 52, 64, 12, 0x0f0e15, U); p.rect(18, 10, 28, 2, 0x4a465e, U); });
def('cShoeBr', p => { p.fill(0x7a4a2e, U).noise(0.05); p.rect(0, 52, 64, 12, 0x3a2418, U); p.rect(18, 10, 28, 2, 0xa56d48, U); });
def('cHair', p => { p.fill(W); for (let x = 0; x < 64; x += 2) p.shade(x, 0, 2, 64, p.r.range(0.72, 1)); for (let i = 0; i < 12; i++) p.rect(p.r.int(0, 62), p.r.int(0, 40), 1, p.r.int(8, 20), W); });
def('cCurl', p => { p.fill(0xe0e0e0); for (let i = 0; i < 70; i++) { const x = p.r.int(0, 60), y = p.r.int(0, 60); p.disc(x, y, 3.5, mul(W, p.r.range(0.75, 1))); p.shade(x, y + 2, 3, 1, 0.8); } });
def('cFelt', p => { p.fill(W).noise(0.05); });
def('cTopHat', p => { p.fill(0x23212f, U).noise(0.04); p.rect(0, 44, 64, 13, 0xe23b4a, U); p.rect(0, 44, 64, 2, 0xff6a6a, U); p.rect(6, 4, 4, 36, 0x4a465e, U); p.rect(12, 4, 2, 36, 0x3a3648, U); });
def('cCapPolice', p => { p.fill(0x1f3368, U).noise(0.03); p.rect(0, 40, 64, 10, 0x15131c, U); p.rect(26, 22, 12, 14, 0xffd34d, U); p.rect(30, 26, 4, 6, 0xfff6d0, U); });
def('cStraw', p => { p.fill(0xf2d58a, U); for (let y = 0; y < 64; y += 4) for (let x = (y % 8) / 2; x < 64; x += 8) p.rect(x, y, 5, 2, 0xd9b45e, U); p.rect(0, 42, 64, 12, 0xe23b4a, U); });
def('cPlaid', p => { p.fill(0xa9855a, U); for (let i = 0; i < 64; i += 16) { p.rect(i, 0, 6, 64, 0x86633f, U); p.rect(0, i, 64, 6, 0x7d5c3c, U); } for (let i = 11; i < 64; i += 16) { p.rect(i, 0, 1, 64, 0xe8b25e, U); p.rect(0, i, 64, 1, 0xe8b25e, U); } });
def('cGold', p => { p.fill(0xffc93a, U).noise(0.04); p.rect(0, 0, 64, 6, 0xffe69a, U); p.rect(0, 56, 64, 8, 0xc78a1e, U); });
def('cCape', p => { p.fill(0x262334, U).noise(0.05); p.rect(0, 58, 64, 3, 0xe8b64a, U); });
def('cCapeIn', p => { p.fill(0xc02a3a, U).noise(0.06); for (let x = 0; x < 64; x += 8) p.shade(x, 0, 2, 64, 0.86); });
def('cGlass', p => { p.fill(0x1c1a26, U); p.line(8, 40, 34, 12, 0x6f7fb8, 6, U); });
def('cCamera', p => { p.fill(0x3a3f55, U); p.disc(32, 34, 18, 0x15131c, U); p.disc(32, 34, 11, 0x4f7fd0, U); p.disc(27, 29, 4, 0xcfe6ff, U); p.rect(6, 6, 12, 6, 0xffe36b, U); });
def('cBack', p => { p.fill(W).noise(0.04); p.shade(8, 26, 48, 2, 0.65); p.shade(14, 34, 36, 22, 0.86); p.rect(28, 24, 8, 6, 0xe8b64a, U); });
def('cPhone', p => { p.fill(0x1c1a26, U); p.rect(5, 5, 54, 54, 0x7fd8ff, U); p.rect(10, 10, 44, 20, 0xffffff, U); p.rect(10, 34, 20, 20, 0xff7ab0, U); p.rect(34, 34, 20, 20, 0xffe36b, U); });
def('cBread', p => { p.fill(0xd99a4a, U).noise(0.06); for (let y = 6; y < 64; y += 14) p.line(8, y + 8, 56, y, 0xf7d08c, 4, U); });

/* ---------- faces: 32x32 logical pixels ---------- */
export const FACE = { neutral: 0, blink: 1, shock: 2, angry: 3, happy: 4, sus: 5, dizzy: 6, awe: 7 } as const;
interface FaceStyle { brow?: C; browT?: number; iris?: C; lash?: boolean; stache?: C; stacheKind?: 'thin' | 'big' | 'walrus'; beard?: C; lip?: C; cheek?: boolean; monocle?: boolean; glasses?: C; mask?: C; bags?: boolean; smirk?: boolean; freckle?: boolean }
const face = (name: string, s: FaceStyle) => { for (let e = 0; e < 8; e++) def(`${name}_${e}`, p => paintFace(p, s, e)); };
function paintFace(p: Px, s: FaceStyle, e: number) {
  p.fill(W);
  const R = (x: number, y: number, w: number, h: number, c: C, a: number = U) => p.rect(x * 2, y * 2, w * 2, h * 2, c, a);
  const brow = s.brow ?? 0x3a2a24, iris = s.iris ?? 0x2a2230, bt = s.browT ?? 2;
  if (s.cheek !== false) { p.rect(6, 42, 8, 6, 0xffb9a6, 255); p.rect(50, 42, 8, 6, 0xffb9a6, 255); }
  if (s.freckle) for (const [x, y] of [[4, 21], [6, 22], [5, 23], [26, 21], [28, 22], [27, 23]]) R(x, y, 1, 1, 0xd98f6a, 255);
  if (s.beard) { R(3, 23, 26, 9, s.beard); R(8, 21, 16, 2, s.beard); }
  if (s.mask) { R(2, 11, 28, 11, s.mask); R(0, 13, 32, 4, s.mask); R(3, 11, 26, 1, mul(s.mask, 1.3)); }
  const lx = 7, rx = 19, y = 13;
  const eye = (x: number, inner: number) => {
    if (e === 1) { R(x, y + 4, 6, 1, 0x4a3030); return; }
    if (e === 4) { R(x, y + 3, 1, 2, iris); R(x + 1, y + 2, 1, 1, iris); R(x + 2, y + 1, 2, 1, iris); R(x + 4, y + 2, 1, 1, iris); R(x + 5, y + 3, 1, 2, iris); return; }
    if (e === 6) { for (let i = 0; i < 6; i++) { R(x + i, y + i, 1, 1, iris); R(x + 5 - i, y + i, 1, 1, iris); } return; }
    const big = e === 2 || e === 7; const h = big ? 9 : e === 5 ? 4 : 7, w = big ? 8 : 6, X = big ? x - 1 : x, Y = big ? y - 1 : e === 5 ? y + 3 : y;
    R(X, Y, w, h, 0xfdfcff); R(X, Y, w, 1, 0xd9d3e4); if (!big) { R(X, Y, 1, 1, W, 255); R(X + w - 1, Y, 1, 1, W, 255); R(X, Y + h - 1, 1, 1, W, 255); R(X + w - 1, Y + h - 1, 1, 1, W, 255); }
    if (e === 2) R(X + 3, Y + 3, 2, 3, iris); else if (e === 7) { R(X + 2, Y + 1, 5, 5, iris); R(X + 2, Y + 1, 2, 2, 0xffffff); R(X + 5, Y + 4, 1, 1, 0xffffff); } else { const px = X + 1 + inner, ph = Math.min(4, h - 1); R(px, Y + h - ph - (e === 5 ? 0 : 1), 3, ph, iris); R(px, Y + h - ph - (e === 5 ? 0 : 1), 1, 1, 0xffffff); }
    if (s.lash) { R(X - 1, Y - 1, w + 2, 1, 0x2a1a24); R(inner ? X - 2 : X + w, Y - 2, 2, 1, 0x2a1a24); }
  };
  eye(lx, 2); eye(rx, 0);
  if (s.bags) { R(lx, 21, 6, 1, 0xd9a890, 255); R(rx, 21, 6, 1, 0xd9a890, 255); }
  const by = e === 2 || e === 7 ? 7 : 9;
  if (e === 3) { for (let i = 0; i < 7; i++) { R(lx - 1 + i, by + Math.floor(i / 2), 1, bt, brow); R(rx + 6 - i, by + Math.floor(i / 2), 1, bt, brow); } }
  else if (e === 5) { R(lx - 1, by + 3, 8, bt, brow); R(rx - 1, by - 1, 8, bt, brow); }
  else if (s.smirk && e !== 2) { R(lx - 1, by + 1, 7, bt, brow); R(rx - 1, by - 2, 4, bt, brow); R(rx + 3, by - 1, 4, bt, brow); }
  else { R(lx - 1, by, 7, bt, brow); R(rx, by, 7, bt, brow); }
  if (s.glasses) { for (const x of [lx - 2, rx - 2]) { R(x, y - 2, 10, 1, s.glasses); R(x, y + 8, 10, 1, s.glasses); R(x, y - 1, 1, 9, s.glasses); R(x + 9, y - 1, 1, 9, s.glasses); } R(lx + 8, y + 2, 2, 1, s.glasses); }
  if (s.monocle) { p.ring(44, 34, 12, 0xffc93a, 2.6, U); p.ring(44, 34, 12.8, 0xb07d28, 1, U); p.line(55, 40, 60, 62, 0xe8b64a, 1, U); }
  const m = s.lip ?? 0x7a2f35, my = 26;
  if (e === 2) { R(13, my - 1, 6, 5, 0x4a1a24); R(14, my + 2, 4, 2, 0xe2574a); } else if (e === 3) { R(11, my, 10, 3, 0x4a1a24); for (let i = 0; i < 5; i++) R(11 + i * 2, my, 1, 3, 0xfdfcff); }
  else if (e === 4) { R(10, my - 1, 12, 1, m); R(11, my, 10, 3, 0x4a1a24); R(12, my, 8, 1, 0xfdfcff); R(13, my + 2, 6, 1, 0xe2574a); } else if (e === 6) { for (let i = 0; i < 10; i++) R(11 + i, my + (i % 4 < 2 ? 0 : 1), 1, 1, m); }
  else if (e === 7) { R(14, my, 4, 3, 0x4a1a24); } else if (e === 5) { R(13, my + 1, 7, 1, m); } else if (s.smirk) { R(12, my + 1, 7, 1, m); R(19, my, 2, 1, m); R(21, my - 1, 1, 1, m); } else { R(12, my, 1, 1, m); R(13, my + 1, 6, 1, m); R(19, my, 1, 1, m); if (s.lip) R(13, my + 2, 6, 1, m); }
  if (s.stache) { const c = s.stache, k = s.stacheKind; if (k === 'thin') { R(11, 24, 4, 1, c); R(17, 24, 4, 1, c); R(9, 23, 2, 1, c); R(21, 23, 2, 1, c); } else if (k === 'walrus') { R(8, 23, 16, 3, c); R(7, 25, 5, 3, c); R(20, 25, 5, 3, c); R(9, 23, 14, 1, mul(c, 1.25)); } else { R(9, 23, 14, 2, c); R(8, 24, 4, 2, c); R(20, 24, 4, 2, c); } }
}
face('fLupin', { brow: 0x231d2a, iris: 0x2a4a8a, stache: 0x231d2a, stacheKind: 'thin', monocle: true, smirk: true, cheek: false });
face('fMan', { brow: 0x3a2a24 }); face('fMan2', { brow: 0x5a4030, stache: 0x5a4030, stacheKind: 'big' }); face('fMan3', { brow: 0x2a2230, glasses: 0x2a2230 }); face('fBeard', { brow: 0x4a3226, beard: 0x5a3f30 });
face('fWoman', { brow: 0x4a3226, lash: true, lip: 0xd2405a, browT: 1 }); face('fWoman2', { brow: 0x2a2230, lash: true, lip: 0xb03060, glasses: 0xc02a3a, browT: 1 }); face('fKid', { brow: 0x8a5a34, freckle: true, browT: 1 });
face('fOld', { brow: 0xd9d6de, stache: 0xe6e3ea, stacheKind: 'walrus', bags: true }); face('fCop', { brow: 0x2a2230, browT: 3, bags: true }); face('fCop2', { brow: 0x2a2230, browT: 3, stache: 0x3a2a24, stacheKind: 'big' });
face('fGanimard', { brow: 0x8f8a96, browT: 3, stache: 0x9a94a2, stacheKind: 'walrus', bags: true, iris: 0x3a2a24 }); face('fSholmes', { brow: 0x5a4030, browT: 2, iris: 0x3f6b4a, cheek: false, bags: true });
face('fVictoire', { brow: 0xd9d6de, lash: true, lip: 0xd2405a, glasses: 0x8f6fc0, browT: 1 }); face('fGrognard', { brow: 0x3a2a24, browT: 3, beard: 0x3a2a24 }); face('fGilbert', { brow: 0xc0703a, freckle: true, glasses: 0x2f9fb0 }); face('fJosine', { brow: 0x2a1a24, lash: true, lip: 0xc02a4a, browT: 1, smirk: true, cheek: false, iris: 0x4a2a7a });
face('fMaskM', { brow: 0x2a2230, mask: 0x2a2838 }); face('fMaskW', { brow: 0x4a3226, mask: 0xe8b64a, lash: true, lip: 0xc02a4a, browT: 1 }); face('fMaskL', { brow: 0x231d2a, iris: 0x2a4a8a, stache: 0x231d2a, stacheKind: 'thin', monocle: true, smirk: true, cheek: false, mask: 0xfafafa });
face('fMime', { brow: 0x15131c, lip: 0xc02a3a, browT: 1 });

export function paintAll(): { data: Uint8Array; count: number } {
  const n = defs.length, data = new Uint8Array(n * TS * TS * 4);
  defs.forEach(([, paint], i) => { const p = new Px().seed(i * 97 + 13); paint(p); data.set(p.d, i * TS * TS * 4); });
  return { data, count: n };
}
