import type { MeshBuilder } from '../gfx/builder';
import { RNG } from '../core/math';
import { P } from '../gfx/props';

export type P2 = [number, number];
export interface Anchor { x: number; y: number; z: number; nx: number; nz: number }
export interface Light { x: number; z: number; y: number; r: number; c: [number, number, number]; k: number }
export interface Bouncer { x: number; y: number; z: number; r: number; power: number; kind: 'awning' | 'vent' | 'parasol' }
export interface CityOut { anchors: Anchor[]; lights: Light[]; bouncers: Bouncer[]; footprints: P2[][]; roofs: { poly: P2[]; y: number; party?: number[] }[]; halos: { x: number; y: number; z: number; s: number; c: number }[]; shopDoors: { x: number; z: number; nx: number; nz: number; kind: string }[] }
export const newOut = (): CityOut => ({ anchors: [], lights: [], bouncers: [], footprints: [], roofs: [], halos: [], shopDoors: [] });
const inside = (poly: P2[], x: number, z: number) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; } return c; };
/** Hooks for the cane on walls between neighbours, wherever the house next door is clearly lower. Call once the whole street stands. */
export function partyAnchors(out: CityOut): number {
  let n = 0; for (const h of out.roofs) for (const e of h.party ?? []) { const a = h.poly[e], c = h.poly[(e + 1) % h.poly.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.round(L / 3)); if (L < 1) continue; const nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L; for (let i = 0; i < k; i++) { const t = (i + 0.5) / k, x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t; const low = out.roofs.find(q => q !== h && inside(q.poly, x + nx * 3.4, z + nz * 3.4)); if (low && h.y - low.y > 1.2) { out.anchors.push({ x, y: h.y, z, nx, nz }); n++; } } } return n;
}

/** Polygons run counter-clockwise on the map (x right, z down), so the outward normal of a->b is (-dz, dx). */
export const ccw = (p: P2[]): P2[] => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s > 0 ? [...p].reverse() : p; };
export const rectP = (x0: number, z0: number, x1: number, z1: number): P2[] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
/** Moves every edge inwards by k (negative grows the shape). */
export function inset(p: P2[], k: number): P2[] {
  const n = p.length, L = p.map((a, i) => { const b = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); const nx = -dz / l, nz = dx / l; return { x: a[0] - nx * k, z: a[1] - nz * k, dx, dz }; });
  return p.map((_, i) => { const a = L[(i + n - 1) % n], b = L[i], det = a.dx * b.dz - a.dz * b.dx; if (Math.abs(det) < 1e-6) return [b.x, b.z]; const t = ((b.x - a.x) * b.dz - (b.z - a.z) * b.dx) / det; return [a.x + a.dx * t, a.z + a.dz * t]; });
}
export const centroid = (p: P2[]): P2 => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];

export const SHOPS = ['shopCafe', 'shopBread', 'shopBooks', 'shopMode', 'shopFlower', 'shopJewel', 'shopSouvenir', 'shopPharma', 'shopWine', 'shopTech'];
const SHOPLIGHT: Record<string, [number, number, number]> = { shopPharma: [0.35, 1, 0.6], shopTech: [0.5, 0.8, 1], shopJewel: [0.8, 0.6, 1], shopFlower: [1, 0.75, 0.7] };
const AWN = ['awnRed', 'awnGreen', 'awnBlue', 'awnGold', 'awnPink']; const DOORS = ['doorGreen', 'doorRed', 'doorBlue'];
export interface BOpts { floors: number; tint?: number; faces?: ('street' | 'party')[]; shops?: number; y?: number; roof?: 'mansard' | 'flat' | 'slate'; r: RNG; g0?: number; fh?: number; lit?: number; props?: boolean; bay?: number; noAnchor?: boolean; roofH?: number }

/** A Haussmann building on any convex footprint: shopfronts, windows, balconies, mansard roof you can run on. */
export function building(b: MeshBuilder, poly: P2[], out: CityOut, o: BOpts): number {
  const r = o.r, y0 = o.y ?? 0, g0 = o.g0 ?? 3.5, fh = o.fh ?? 2.8, n = o.floors, H = y0 + g0 + n * fh, tint = o.tint ?? 0xffffff, bay = o.bay ?? 2.4, lit = o.lit ?? 0.42; const E = poly.length;
  for (let e = 0; e < E; e++) {
    const a = poly[e], c = poly[(e + 1) % E], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.2) continue; const ux = dx / L, uz = dz / L, nx = -uz, nz = ux; const pt = (s: number, d: number, y: number): [number, number, number] => [a[0] + ux * s + nx * d, y, a[1] + uz * s + nz * d];
    b.quad(pt(0, 0, y0 - 1), pt(L, 0, y0 - 1), pt(L, 0, H), pt(0, 0, H), 'white', { vis: false, solid: true });
    if ((o.faces?.[e] ?? 'street') === 'party') { b.quad(pt(0, 0, y0), pt(L, 0, y0), pt(L, 0, H), pt(0, 0, H), r.chance(0.5) ? 'brick' : 'plaster', { tint, scale: 4 }); continue; }
    // Ground floor
    const m = Math.max(1, Math.round(L / 3.7)), w = L / m; let doorDone = false;
    for (let i = 0; i < m; i++) {
      const s0 = i * w, s1 = s0 + w; const isShop = r.chance(o.shops ?? 0.6) && w > 2.4; if (isShop) {
        const t = r.pick(SHOPS); b.quad(pt(s0, 0.06, y0), pt(s1, 0.06, y0), pt(s1, 0.06, y0 + g0), pt(s0, 0.06, y0 + g0), t, { fit: true, emis: 0.95 }); const lc = SHOPLIGHT[t] ?? [1, 0.72, 0.38]; const mid = pt((s0 + s1) / 2, 1.5, 0); out.lights.push({ x: mid[0], z: mid[2], y: y0, r: 4.6, c: lc, k: 0.55 }); out.shopDoors.push({ x: mid[0], z: mid[2], nx, nz, kind: t });
        if (r.chance(0.55)) { const aw = r.pick(AWN), q0 = pt(s0 + 0.1, 0.08, y0 + 2.86), q1 = pt(s1 - 0.1, 0.08, y0 + 2.86), q2 = pt(s1 - 0.1, 1.45, y0 + 2.4), q3 = pt(s0 + 0.1, 1.45, y0 + 2.4); b.group = 'dbl:'; b.quad(q3, q2, q1, q0, aw, { fit: true, solid: true }); b.group = ''; const mm = pt((s0 + s1) / 2, 0.8, y0 + 2.6); out.bouncers.push({ x: mm[0], y: mm[1], z: mm[2], r: w * 0.55, power: 13.5, kind: 'awning' }); }
      } else if (!doorDone && r.chance(0.5)) { doorDone = true; b.quad(pt(s0, 0, y0), pt(s1, 0, y0), pt(s1, 0, y0 + g0), pt(s0, 0, y0 + g0), r.pick(DOORS), { fit: true, tint, emis: 0.7 }); } else { b.quad(pt(s0, 0, y0), pt(s1, 0, y0), pt(s1, 0, y0 + g0), pt(s0, 0, y0 + g0), 'limebase', { tint, scale: 3 }); const k = s0 + w / 2; b.quad(pt(k - 0.8, 0.03, y0 + 0.7), pt(k + 0.8, 0.03, y0 + 0.7), pt(k + 0.8, 0.03, y0 + 2.9), pt(k - 0.8, 0.03, y0 + 2.9), r.chance(lit) ? 'winLit' : 'winShut', { uv: [0.26, 0.08, 0.74, 0.94], tint }); }
    }
    { const q = pt(L / 2, 0.1, y0 + g0 - 0.06); b.at(q[0], q[1], q[2], Math.atan2(nx, nz), () => b.box(0, 0, 0, L + 0.2, 0.22, 0.36, 'cornice', { tint, uv: [0, 0, L / 2, 0.3] })); }
    // Upper floors
    const k = Math.max(1, Math.round(L / bay)), bw = L / k;
    for (let f = 0; f < n; f++) { const yb = y0 + g0 + f * fh; const bal = f === (n > 3 ? 1 : 0) || (f === n - 1 && n > 2); for (let i = 0; i < k; i++) { const s0 = i * bw; let t: string; if (r.chance(lit)) t = r.weighted(['winLit', 'winLit2', 'winWho', 'winTv', 'winParty'], x => ({ winLit: 5, winLit2: 5, winWho: 2, winTv: 1.4, winParty: 0.35 } as Record<string, number>)[x]); else t = r.weighted(['winDark', 'winDark2', 'winShut', 'winFlower'], x => ({ winDark: 4, winDark2: 3, winShut: 2.5, winFlower: 1.6 } as Record<string, number>)[x]); b.quad(pt(s0, 0, yb), pt(s0 + bw, 0, yb), pt(s0 + bw, 0, yb + fh), pt(s0, 0, yb + fh), t, { fit: true, tint }); }
      if (bal && L > 3) { const q = pt(L / 2, 0.42, yb - 0.12); b.at(q[0], q[1], q[2], Math.atan2(nx, nz), () => { b.box(0, 0, 0, L - 0.3, 0.14, 0.84, 'lime', { tint, solid: true, scale: 3 }); b.group = 'dbl:'; b.quad([-(L - 0.3) / 2, 0.14, 0.4], [(L - 0.3) / 2, 0.14, 0.4], [(L - 0.3) / 2, 0.98, 0.4], [-(L - 0.3) / 2, 0.98, 0.4], 'rail', { uv: [0, 0, Math.max(1, Math.round(L / 1.4)), 1] }); b.group = ''; }); } }
    { const q = pt(L / 2, 0.2, H - 0.34); b.at(q[0], q[1], q[2], Math.atan2(nx, nz), () => b.box(0, 0, 0, L + 0.5, 0.42, 0.62, 'cornice', { tint, solid: true, uv: [0, 0, L / 2.2, 0.62] })); }
  }
  // Roof
  const kind = o.roof ?? 'mansard', rh = kind === 'flat' ? 0 : o.roofH ?? 2.3, ins = kind === 'flat' ? 0 : 1.25; const top = ins ? inset(poly, ins) : poly, Y = H + rh; const tx = kind === 'slate' ? 'slate' : 'zinc';
  if (rh > 0) for (let e = 0; e < E; e++) { const a = poly[e], c = poly[(e + 1) % E], ta = top[e], tc = top[(e + 1) % E]; const L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.round(L / bay)); for (let i = 0; i < k; i++) { const s = i / k, t = (i + 1) / k, l = (p: P2, q: P2, w: number): P2 => [p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w]; const A = l(a, c, s), B = l(a, c, t), C = l(ta, tc, t), D = l(ta, tc, s); const dm = (o.faces?.[e] ?? 'street') === 'street' && i % 2 === (k > 2 ? 1 : 0) && kind === 'mansard'; b.quad([A[0], H, A[1]], [B[0], H, B[1]], [C[0], Y, C[1]], [D[0], Y, D[1]], dm ? (r.chance(lit) ? 'dormerLit' : 'dormer') : tx, dm ? { fit: true, solid: true } : { scale: 2.6, solid: true }); } }
  b.floor(top, Y, 'roofflat', { solid: true, scale: 3 }); out.roofs.push({ poly: top, y: Y, party: poly.map((_, e) => e).filter(e => (o.faces?.[e] ?? 'street') === 'party') }); out.footprints.push(poly);
  if (!o.noAnchor) for (let e = 0; e < E; e++) { if ((o.faces?.[e] ?? 'street') === 'party') continue; const a = top[e], c = top[(e + 1) % E], L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.round(L / 3)); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k; out.anchors.push({ x: a[0] + (c[0] - a[0]) * t, y: Y, z: a[1] + (c[1] - a[1]) * t, nx: -(c[1] - a[1]) / L, nz: (c[0] - a[0]) / L }); } }
  // Parapet + chimneys + roof clutter
  if (o.props !== false) { const [cx, cz] = centroid(top); const R = Math.min(...top.map(p => Math.hypot(p[0] - cx, p[1] - cz))); const nC = r.int(1, 2); for (let i = 0; i < nC; i++) { const e = r.int(0, E - 1), a = top[e], c = top[(e + 1) % E], t = r.range(0.25, 0.75), x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t, L = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L; if (L < 5) continue; b.at(x - nx * 0.75, Y, z - nz * 0.75, Math.atan2(nx, nz), () => { b.box(0, 0, 0, 2.2, 1.5, 0.7, 'chimney', { solid: true, scale: 1.6 }); b.box(0, 1.5, 0, 2.4, 0.14, 0.9, 'lime', { scale: 2, solid: true }); for (let p = 0; p < 4; p++) b.cyl(-0.78 + p * 0.52, 1.64, 0, 0.15, 0.12, 0.45, 6, 'chimney', { fit: true, wrap: 1 }); }); }
    if (R > 4) { const k = r.int(0, 5), a = r.range(0, 6.28), d = R * 0.32, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (k === 0) b.at(x, Y, z, a, () => { b.box(0, 0, 0, 2.2, 0.5, 1.5, 'zinc', { solid: true }); b.quad([-1, 0.55, 0.65], [1, 0.55, 0.65], [1, 0.85, -0.65], [-1, 0.85, -0.65], 'glassgrid', { fit: true, tint: 0xffd9a0 }); }); else if (k === 1) b.at(x, Y, z, a, () => { b.box(0, 0, 0, 1.5, 1.1, 1.1, 'vent', { fit: true, solid: true }); b.box(1.6, 0, 0.3, 0.9, 0.8, 0.9, 'vent', { fit: true, solid: true }); }); else if (k === 2) b.at(x, Y, z, a, () => { b.box(0, 0, 0, 2.4, 2.2, 2.4, 'plaster', { tint, solid: true, scale: 3 }); b.quad([-0.55, 0, 1.22], [0.55, 0, 1.22], [0.55, 2, 1.22], [-0.55, 2, 1.22], 'metalDark', { fit: true }); b.box(0, 2.2, 0, 2.7, 0.12, 2.7, 'zinc', { solid: true }); }); else if (k === 3) { P.cafeSet(b, x, Y, z, a, r, true); P.planter(b, x + 2, Y, z + 1, 1.6, 0.6, r); out.lights.push({ x, z, y: Y, r: 5, c: [1, 0.7, 0.4], k: 0.7 }); } else if (k === 4) b.at(x, Y, z, a, () => { b.box(0, 0, 0, 0.07, 2.6, 0.07, 'metal'); for (let i = 0; i < 4; i++) b.box(0, 1.3 + i * 0.32, 0, 1.3 - i * 0.22, 0.04, 0.04, 'metal'); }); else b.at(x, Y, z, a, () => { for (const s of [-2, 2]) b.box(s, 0, 0, 0.08, 1.9, 0.08, 'planks'); b.box(0, 1.85, 0, 4, 0.02, 0.02, 'white'); for (let i = 0; i < 5; i++) b.quad([-1.7 + i * 0.75, 1.0 + (i % 2) * 0.15, 0], [-1.15 + i * 0.75, 1.0 + (i % 2) * 0.15, 0], [-1.15 + i * 0.75, 1.85, 0], [-1.7 + i * 0.75, 1.85, 0], 'cloth', { tint: r.pick([0xffffff, 0xe23b4a, 0x5fb0e8, 0xffd34d, 0xff8fc0]), double: true }); }); } }
  return Y;
}
export const TINTS = [0xffffff, 0xfff0dc, 0xffe6d6, 0xf3e8ff, 0xe8f0ff, 0xfff6e0, 0xffdcd0];
/** Splits a rectangular city block into neighbouring buildings of varying height. */
export function block(b: MeshBuilder, x0: number, z0: number, x1: number, z1: number, out: CityOut, r: RNG, o: Partial<BOpts> & { base?: number; w?: number; vary?: number } = {}) {
  const W = x1 - x0, D = z1 - z0, nx = Math.max(1, Math.round(W / (o.w ?? 15))), nz = D > 27 ? 2 : 1; const xs = [x0], zs = [z0]; for (let i = 1; i < nx; i++) xs.push(x0 + (W * (i + r.range(-0.12, 0.12))) / nx); xs.push(x1); for (let i = 1; i < nz; i++) zs.push(z0 + (D * (i + r.range(-0.08, 0.08))) / nz); zs.push(z1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) building(b, rectP(xs[i], zs[j], xs[i + 1], zs[j + 1]), out, { r, floors: Math.max(1, (o.base ?? 3) + r.int(-(o.vary ?? 1), o.vary ?? 1)), tint: r.pick(TINTS), faces: [j === nz - 1 ? 'street' : 'party', i === nx - 1 ? 'street' : 'party', j === 0 ? 'street' : 'party', i === 0 ? 'street' : 'party'], ...o });
}
