import { RNG, lerp } from '../core/math';
export type C = number;
export const TS = 64;
const G: Record<string, number[]> = {
  A: [3, 2, 5, 7, 5, 5], B: [3, 6, 5, 6, 5, 6], C: [3, 3, 4, 4, 4, 3], D: [3, 6, 5, 5, 5, 6], E: [3, 7, 4, 6, 4, 7], F: [3, 7, 4, 6, 4, 4], G: [4, 7, 8, 11, 9, 7], H: [3, 5, 5, 7, 5, 5], I: [1, 1, 1, 1, 1, 1], J: [3, 1, 1, 1, 5, 2],
  K: [3, 5, 5, 6, 5, 5], L: [3, 4, 4, 4, 4, 7], M: [5, 17, 27, 21, 17, 17], N: [4, 9, 13, 11, 9, 9], O: [4, 6, 9, 9, 9, 6], P: [3, 6, 5, 6, 4, 4], Q: [4, 6, 9, 9, 10, 5], R: [3, 6, 5, 6, 5, 5], S: [3, 3, 4, 2, 1, 6], T: [3, 7, 2, 2, 2, 2],
  U: [4, 9, 9, 9, 9, 6], V: [5, 17, 17, 10, 10, 4], W: [5, 17, 17, 21, 27, 17], X: [3, 5, 5, 2, 5, 5], Y: [3, 5, 5, 2, 2, 2], Z: [3, 7, 1, 2, 4, 7], ' ': [2, 0, 0, 0, 0, 0],
  0: [3, 7, 5, 5, 5, 7], 1: [2, 1, 3, 1, 1, 1], 2: [3, 6, 1, 2, 4, 7], 3: [3, 7, 1, 3, 1, 7], 4: [3, 5, 5, 7, 1, 1], 5: [3, 7, 4, 6, 1, 6], 6: [3, 3, 4, 7, 5, 7], 7: [3, 7, 1, 2, 2, 2], 8: [3, 7, 5, 7, 5, 7], 9: [3, 7, 5, 7, 1, 6],
  '.': [1, 0, 0, 0, 0, 1], '-': [3, 0, 0, 7, 0, 0], "'": [1, 1, 1, 0, 0, 0], '!': [1, 1, 1, 1, 0, 1], '?': [3, 6, 1, 2, 0, 2], '&': [4, 4, 10, 4, 10, 5], '€': [4, 7, 8, 14, 8, 7], '%': [3, 5, 1, 2, 4, 5], ':': [1, 0, 1, 0, 1, 0], '+': [3, 0, 2, 7, 2, 0], '*': [3, 5, 2, 7, 2, 5], '/': [3, 1, 1, 2, 4, 4],
};
export const textW = (s: string, k = 1) => [...s].reduce((a, c) => a + ((G[c]?.[0] ?? 2) + 1) * k, 0) - k;

/** A tiny pixel canvas with the drawing helpers used to paint every texture in the game. */
export class Px {
  d: Uint8ClampedArray; r = new RNG(7);
  constructor(public w = TS, public h = TS) { this.d = new Uint8ClampedArray(w * h * 4); }
  seed(s: number) { this.r = new RNG(s); return this; }
  px(x: number, y: number, c: C, a = 255) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = (y * this.w + x) * 4; this.d[i] = c >> 16; this.d[i + 1] = (c >> 8) & 255; this.d[i + 2] = c & 255; this.d[i + 3] = a; }
  get(x: number, y: number) { const i = (y * this.w + x) * 4; return (this.d[i] << 16) | (this.d[i + 1] << 8) | this.d[i + 2]; }
  fill(c: C, a = 255) { return this.rect(0, 0, this.w, this.h, c, a); }
  rect(x: number, y: number, w: number, h: number, c: C, a = 255) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.px(i, j, c, a); return this; }
  frame(x: number, y: number, w: number, h: number, c: C, a = 255, t = 1) { this.rect(x, y, w, t, c, a); this.rect(x, y + h - t, w, t, c, a); this.rect(x, y, t, h, c, a); this.rect(x + w - t, y, t, h, c, a); return this; }
  /** Raised panel: light top/left, dark bottom/right. */
  bevel(x: number, y: number, w: number, h: number, c: C, hi = 1.25, lo = 0.7, a = 255) { this.rect(x, y, w, h, c, a); this.rect(x, y, w, 1, mul(c, hi), a); this.rect(x, y, 1, h, mul(c, hi), a); this.rect(x, y + h - 1, w, 1, mul(c, lo), a); this.rect(x + w - 1, y, 1, h, mul(c, lo), a); return this; }
  noise(amt: number, k = 1) { for (let y = 0; y < this.h; y += k) for (let x = 0; x < this.w; x += k) { const f = 1 + (this.r.next() * 2 - 1) * amt; this.shade(x, y, k, k, f); } return this; }
  shade(x: number, y: number, w: number, h: number, f: number) { for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) { const k = (j * this.w + i) * 4; this.d[k] *= f; this.d[k + 1] *= f; this.d[k + 2] *= f; } return this; }
  speck(c: C, n: number, s = 1, a = 255) { for (let i = 0; i < n; i++) this.rect(this.r.int(0, this.w - s), this.r.int(0, this.h - s), s, s, c, a); return this; }
  line(x0: number, y0: number, x1: number, y1: number, c: C, t = 1, a = 255) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) this.rect(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), t, t, c, a); return this; }
  disc(cx: number, cy: number, rx: number, c: C, a = 255, ry = rx) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.px(x, y, c, a); return this; }
  ring(cx: number, cy: number, r: number, c: C, t = 1, a = 255) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d <= r && d > r - t) this.px(x, y, c, a); } return this; }
  /** Vertical gradient with ordered dithering so it stays chunky. */
  grad(x: number, y: number, w: number, h: number, a: C, b: C, steps = 6, al = 255) { const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = (j / Math.max(1, h - 1)) * steps + (B[(j & 3) * 4 + (i & 3)] / 16 - 0.5); this.px(x + i, y + j, mix(a, b, Math.max(0, Math.min(1, Math.round(t) / steps))), al); } return this; }
  text(x: number, y: number, s: string, c: C, k = 1, a = 255) { for (const ch of s) { const g = G[ch] ?? G['?']; for (let r = 0; r < 5; r++) for (let b = 0; b < g[0]; b++) if ((g[r + 1] >> (g[0] - 1 - b)) & 1) this.rect(x + b * k, y + r * k, k, k, c, a); x += (g[0] + 1) * k; } return this; }
  ctext(cx: number, y: number, s: string, c: C, k = 1, a = 255) { return this.text(Math.round(cx - textW(s, k) / 2), y, s, c, k, a); }
  /** Draws a sprite from rows of characters; '.' and ' ' are skipped. */
  art(rows: string[], pal: Record<string, C>, ox = 0, oy = 0, k = 1, a = 255) { rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch in pal) this.rect(ox + i * k, oy + j * k, k, k, pal[ch], a); })); return this; }
  bricks(bw: number, bh: number, mortar: C, base: C, v = 0.12, off = 0.5, a = 255) { this.fill(mortar, a); for (let r = 0, y = 0; y < this.h; y += bh, r++) for (let x = -bw; x < this.w + bw; x += bw) { const ox = x + (r % 2 ? Math.floor(bw * off) : 0); const c = mul(base, 1 + (this.r.next() * 2 - 1) * v); this.rect(ox, y, bw - 1, bh - 1, c, a); this.rect(ox, y, bw - 1, 1, mul(c, 1.13), a); this.rect(ox, y + bh - 2, bw - 1, 1, mul(c, 0.86), a); } return this; }
}
export const mul = (c: C, f: number): C => (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
export const mix = (a: C, b: C, t: number): C => (lerp((a >> 16) & 255, (b >> 16) & 255, t) << 16) | (lerp((a >> 8) & 255, (b >> 8) & 255, t) << 8) | lerp(a & 255, b & 255, t);
