import { RNG } from '../core/math';
import type { P2 } from './buildings';

export interface NavNode { x: number; z: number; y: number; e: number[] }
/** Cell codes: 0 blocked, 1 pavement, 2 road, 3 crossing, 4 grass slope. */
export class Nav {
  readonly x0 = -146; readonly z0 = -156; readonly w = 292; readonly h = 368; grid = new Uint8Array(292 * 368); nodes: NavNode[] = []; private hash = new Map<number, number[]>();
  private cell(x: number, z: number) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  at(x: number, z: number) { const c = this.cell(x, z); return c < 0 ? 0 : this.grid[c]; }
  private each(x0: number, z0: number, x1: number, z1: number, fn: (k: number, x: number, z: number) => void) { const a = Math.max(0, Math.floor(x0 - this.x0)), b = Math.min(this.w - 1, Math.ceil(x1 - this.x0)), c = Math.max(0, Math.floor(z0 - this.z0)), d = Math.min(this.h - 1, Math.ceil(z1 - this.z0)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) fn(j * this.w + i, this.x0 + i + 0.5, this.z0 + j + 0.5); }
  rect(x0: number, z0: number, x1: number, z1: number, v: number) { this.each(x0, z0, x1, z1, (k, x, z) => { if (x >= x0 && x <= x1 && z >= z0 && z <= z1) this.grid[k] = v; }); }
  disc(x: number, z: number, r: number, v: number) { if (r < 0.75) { const c = this.cell(x, z); if (c >= 0) this.grid[c] = v; return; } this.each(x - r, z - r, x + r, z + r, (k, a, b) => { if (Math.hypot(a - x, b - z) <= r) this.grid[k] = v; }); }
  poly(p: P2[], grow: number, v: number) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    this.each(x0 - 1, z0 - 1, x1 + 1, z1 + 1, (k, x, z) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (((x - a[0]) * -dz + (z - a[1]) * dx) / l > grow) return; } this.grid[k] = v; });
  }
  /** True when a disc around the point is all pavement. */
  clear(x: number, z: number, r: number) { for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2; if (this.at(x + Math.sin(t) * r, z + Math.cos(t) * r) !== 1) return false; } return this.at(x, z) === 1; }
  /** Straight walk without touching walls (or roads unless allowed). */
  line(ax: number, az: number, bx: number, bz: number, roads = false) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.5); for (let i = 0; i <= n; i++) { const t = i / n, v = this.at(ax + (bx - ax) * t, az + (bz - az) * t); if (v === 0 || (v === 2 && !roads)) return false; } return true; }
  build(groundY: (x: number, z: number) => number, r: RNG) {
    const S = 5.2, key = (x: number, z: number) => Math.floor((x - this.x0) / 14) * 1000 + Math.floor((z - this.z0) / 14);
    for (let z = this.z0 + 6; z < this.z0 + this.h - 6; z += S) for (let x = this.x0 + 6; x < this.x0 + this.w - 6; x += S) { const px = x + r.range(-1.6, 1.6), pz = z + r.range(-1.6, 1.6), v = this.at(px, pz); if (v !== 1 && v !== 3) continue; if (v === 1 && this.at(px + 0.8, pz) * this.at(px - 0.8, pz) * this.at(px, pz + 0.8) * this.at(px, pz - 0.8) === 0) continue; const id = this.nodes.length; this.nodes.push({ x: px, z: pz, y: groundY(px, pz), e: [] }); const k = key(px, pz); (this.hash.get(k) ?? this.hash.set(k, []).get(k)!).push(id); }
    this.nodes.forEach((n, i) => { const cand: [number, number][] = []; this.near(n.x, n.z, 11, j => { if (j === i) return; const m = this.nodes[j], d = Math.hypot(m.x - n.x, m.z - n.z); if (Math.abs(m.y - n.y) < d * 0.75) cand.push([d, j]); }); cand.sort((a, b) => a[0] - b[0]); for (const [, j] of cand) { if (n.e.length >= 7) break; const m = this.nodes[j]; if (!n.e.includes(j) && this.line(n.x, n.z, m.x, m.z)) { n.e.push(j); if (!m.e.includes(i)) m.e.push(i); } } });
    // keep only the biggest connected part
    const comp = new Int32Array(this.nodes.length).fill(-1); let best = -1, bestN = 0, c = 0; for (let i = 0; i < this.nodes.length; i++) { if (comp[i] >= 0) continue; const st = [i]; comp[i] = c; let n = 0; while (st.length) { const k = st.pop()!; n++; for (const e of this.nodes[k].e) if (comp[e] < 0) { comp[e] = c; st.push(e); } } if (n > bestN) { bestN = n; best = c; } c++; } this.main = comp; this.mainId = best;
  }
  private main!: Int32Array; private mainId = 0; reachable(i: number) { return this.main[i] === this.mainId; }
  near(x: number, z: number, r: number, fn: (id: number) => void) { const a = Math.floor((x - r - this.x0) / 14), b = Math.floor((x + r - this.x0) / 14), c = Math.floor((z - r - this.z0) / 14), d = Math.floor((z + r - this.z0) / 14); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (const id of this.hash.get(i * 1000 + j) ?? []) { const n = this.nodes[id]; if (Math.hypot(n.x - x, n.z - z) <= r) fn(id); } }
  nearest(x: number, z: number, r = 16) { let b = -1, bd = 1e9; this.near(x, z, r, id => { if (!this.reachable(id)) return; const n = this.nodes[id], d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = id; } }); return b; }
  private open: number[] = []; private g = new Float32Array(0); private from = new Int32Array(0); private mark = new Int32Array(0); private stamp = 0;
  /** A* over the street graph. Returns node ids from a to b (empty if none). */
  path(a: number, b: number, limit = 2500): number[] {
    const n = this.nodes; if (a < 0 || b < 0) return []; if (this.g.length !== n.length) { this.g = new Float32Array(n.length); this.from = new Int32Array(n.length); this.mark = new Int32Array(n.length); } this.stamp++; const { g, from, mark, open } = this; const f = new Map<number, number>(); open.length = 0; open.push(a); g[a] = 0; from[a] = -1; mark[a] = this.stamp; const h = (i: number) => Math.hypot(n[i].x - n[b].x, n[i].z - n[b].z); f.set(a, h(a));
    while (open.length && limit-- > 0) { let bi = 0; for (let i = 1; i < open.length; i++) if (f.get(open[i])! < f.get(open[bi])!) bi = i; const c = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (c === b) { const p: number[] = []; let k = c; while (k >= 0) { p.push(k); k = from[k]; } return p.reverse(); } for (const e of n[c].e) { const q = g[c] + Math.hypot(n[e].x - n[c].x, n[e].z - n[c].z); if (mark[e] !== this.stamp || q < g[e]) { if (mark[e] !== this.stamp || !open.includes(e)) open.push(e); mark[e] = this.stamp; g[e] = q; from[e] = c; f.set(e, q + h(e)); } } } return [];
  }
}
