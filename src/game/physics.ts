import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { clamp } from '../core/math';

/** A solid box that moves (car, boat, gondola, crate). The player can stand on it and is carried along. */
export interface Mover { x: number; y: number; z: number; yaw: number; hx: number; hy: number; hz: number; px: number; py: number; pz: number; pyaw: number; kind: string; on: boolean; ref?: unknown }
export const makeMover = (kind: string, hx: number, hy: number, hz: number, ref?: unknown): Mover => ({ x: 0, y: -999, z: 0, yaw: 0, hx, hy, hz, px: 0, py: -999, pz: 0, pyaw: 0, kind, on: true, ref });
export interface Spinner { x: number; z: number; r: number; y0: number; y1: number; omega: number }
export interface RayHit { d: number; x: number; y: number; z: number; nx: number; ny: number; nz: number; mover: Mover | null }

const _tri = new THREE.Triangle(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _box = new THREE.Box3(), _seg = new THREE.Line3(), _ray = new THREE.Ray(), _n = new THREE.Vector3();

export class Physics {
  bvh: MeshBVH | null = null; movers: Mover[] = []; spinners: Spinner[] = [];
  setStatic(tris: number[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris), 3)); this.bvh = new MeshBVH(g, { maxLeafSize: 8 } as never); }
  /** Distance along a ray to the first solid thing, or null. */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, movers = true): RayHit | null {
    let best: RayHit | null = null; if (this.bvh) { _ray.origin.set(ox, oy, oz); _ray.direction.set(dx, dy, dz); const h = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, max); if (h && h.distance <= max) { const n = h.face!.normal; const s = n.x * dx + n.y * dy + n.z * dz > 0 ? -1 : 1; best = { d: h.distance, x: h.point.x, y: h.point.y, z: h.point.z, nx: n.x * s, ny: n.y * s, nz: n.z * s, mover: null }; } }
    if (movers) for (const m of this.movers) { if (!m.on) continue; const c = Math.cos(m.yaw), s = Math.sin(m.yaw), rx = ox - m.x, rz = oz - m.z, lx = rx * c - rz * s, lz = rx * s + rz * c, ly = oy - m.y, ex = dx * c - dz * s, ez = dx * s + dz * c; let t0 = 0, t1 = best ? best.d : max, ax = -1, sg = 0; const o = [lx, ly, lz], e = [ex, dy, ez], h = [m.hx, m.hy, m.hz]; let ok = true; for (let k = 0; k < 3; k++) { if (Math.abs(e[k]) < 1e-8) { if (Math.abs(o[k]) > h[k]) { ok = false; break; } continue; } let a = (-h[k] - o[k]) / e[k], b = (h[k] - o[k]) / e[k], g = -1; if (a > b) { const t = a; a = b; b = t; g = 1; } if (a > t0) { t0 = a; ax = k; sg = g; } if (b < t1) t1 = b; if (t0 > t1) { ok = false; break; } } if (!ok || ax < 0) continue; const nl = [0, 0, 0]; nl[ax] = sg; best = { d: t0, x: ox + dx * t0, y: oy + dy * t0, z: oz + dz * t0, nx: nl[0] * c + nl[2] * s, ny: nl[1], nz: -nl[0] * s + nl[2] * c, mover: m }; }
    return best;
  }
  /** Highest floor at or below y. */
  floor(x: number, y: number, z: number, max = 60) { const h = this.ray(x, y, z, 0, -1, 0, max); return h ? h.y : -Infinity; }
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number, movers = false) { const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz); if (L < 1e-4) return false; return !!this.ray(ax, ay, az, dx / L, dy / L, dz / L, L - 0.05, movers); }
}

/** Upright capsule that slides along the world. Position is the feet. */
export class Capsule {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; r = 0.38; h = 1.75; grounded = false; gx = 0; gy = 1; gz = 0; ground: Mover | null = null; wall = false; wx = 0; wz = 0; ceil = false; steep = false; slopeMin = 0.66; hitMover: Mover | null = null;
  constructor(public ph: Physics) {}
  private push(px: number, py: number, pz: number, nx: number, ny: number, nz: number, depth: number, m: Mover | null) {
    this.x += nx * depth; this.y += ny * depth; this.z += nz * depth; void px; void py; void pz; if (ny > this.slopeMin) { if (!this.grounded || ny > this.gy) { this.gx = nx; this.gy = ny; this.gz = nz; } this.grounded = true; this.ground = m; } else if (ny > 0.15) { this.steep = true; this.gx = nx; this.gy = ny; this.gz = nz; } else if (ny < -0.5) this.ceil = true; else { this.wall = true; this.wx = nx; this.wz = nz; } if (m) this.hitMover = m;
  }
  private depen(): boolean {
    let any = false; const { r, h } = this; const bvh = this.ph.bvh; if (bvh) { for (let it = 0; it < 4; it++) {
      _seg.start.set(this.x, this.y + r, this.z); _seg.end.set(this.x, this.y + h - r, this.z); _box.makeEmpty(); _box.expandByPoint(_seg.start); _box.expandByPoint(_seg.end); _box.min.addScalar(-r); _box.max.addScalar(r); let bd = 0, bx = 0, by = 0, bz = 0; let found = false;
      bvh.shapecast({ intersectsBounds: b => b.intersectsBox(_box), intersectsTriangle: (t: THREE.Triangle) => { const d = (t as unknown as { closestPointToSegment(s: THREE.Line3, a: THREE.Vector3, b: THREE.Vector3): number }).closestPointToSegment(_seg, _p, _q); if (d < r) { const depth = r - d; if (depth > bd) { if (d > 1e-5) { _n.subVectors(_q, _p).multiplyScalar(1 / d); } else { t.getNormal(_n); } bd = depth; bx = _n.x; by = _n.y; bz = _n.z; found = true; } } return false; } });
      if (!found || bd < 1e-4) break; any = true; this.push(0, 0, 0, bx, by, bz, bd, null); } void _tri; }
    for (const m of this.ph.movers) { if (!m.on || Math.abs(m.x - this.x) > m.hx + m.hz + r || Math.abs(m.z - this.z) > m.hx + m.hz + r || this.y > m.y + m.hy + 0.3 || this.y + h < m.y - m.hy) continue; const c = Math.cos(m.yaw), s = Math.sin(m.yaw), rx = this.x - m.x, rz = this.z - m.z, lx = rx * c - rz * s, lz = rx * s + rz * c; const cy = clamp(m.y, this.y + r, this.y + h - r); const qx = clamp(lx, -m.hx, m.hx), qy = clamp(cy, m.y - m.hy, m.y + m.hy), qz = clamp(lz, -m.hz, m.hz); let sy = clamp(qy, this.y + r, this.y + h - r); let dx = lx - qx, dy = sy - qy, dz = lz - qz; const d = Math.hypot(dx, dy, dz); if (d >= r) continue; let depth: number; if (d > 1e-5) { dx /= d; dy /= d; dz /= d; depth = r - d; } else { const up = m.y + m.hy - this.y, ex = m.hx - Math.abs(lx), ez = m.hz - Math.abs(lz); if (up < Math.min(ex, ez) + r) { dx = 0; dy = 1; dz = 0; depth = up; } else if (ex < ez) { dx = Math.sign(lx) || 1; dy = 0; dz = 0; depth = ex + r; } else { dx = 0; dy = 0; dz = Math.sign(lz) || 1; depth = ez + r; } } any = true; this.push(0, 0, 0, dx * c + dz * s, dy, -dx * s + dz * c, depth, m); }
    return any;
  }
  /** Moves by velocity*dt with sub-steps; updates contact flags. */
  move(dt: number, snap = 0) {
    const was = this.grounded, wasM = this.ground; if (was && wasM && wasM.on) { const c0 = Math.cos(wasM.pyaw), s0 = Math.sin(wasM.pyaw), rx = this.x - wasM.px, rz = this.z - wasM.pz, lx = rx * c0 - rz * s0, lz = rx * s0 + rz * c0, c = Math.cos(wasM.yaw), s = Math.sin(wasM.yaw); this.x = wasM.x + lx * c + lz * s; this.z = wasM.z - lx * s + lz * c; this.y += wasM.y - wasM.py; } if (was) for (const q of this.ph.spinners) { const dx = this.x - q.x, dz = this.z - q.z; if (dx * dx + dz * dz < q.r * q.r && this.y > q.y0 && this.y < q.y1) { const a = q.omega * dt, c = Math.cos(a), s = Math.sin(a); this.x = q.x + dx * c + dz * s; this.z = q.z - dx * s + dz * c; } }
    this.grounded = this.wall = this.ceil = this.steep = false; this.ground = null; this.hitMover = null; this.gx = 0; this.gy = 0; this.gz = 0; const L = Math.hypot(this.vx, this.vy, this.vz) * dt, n = Math.max(1, Math.min(8, Math.ceil(L / (this.r * 0.75)))), s = dt / n;
    for (let i = 0; i < n; i++) { this.x += this.vx * s; this.y += this.vy * s; this.z += this.vz * s; this.depen(); if (this.grounded && this.vy < 0) this.vy = 0; if (this.ceil && this.vy > 0) this.vy = 0; if (this.wall) { const d = this.vx * this.wx + this.vz * this.wz; if (d < 0) { this.vx -= this.wx * d; this.vz -= this.wz * d; } } }
    if (snap > 0 && was && !this.grounded && this.vy <= 0.01) { const f = this.ph.ray(this.x, this.y + this.r, this.z, 0, -1, 0, this.r + snap); if (f && f.ny > this.slopeMin) { this.y = f.y; this.grounded = true; this.ground = f.mover; this.gx = f.nx; this.gy = f.ny; this.gz = f.nz; } }
  }
}
