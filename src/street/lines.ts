import * as THREE from 'three';
import type { City } from './citymap';
import type { Physics } from '../game/physics';
import { RNG } from '../core/math';
/** Something to grind or ride: the edge of a roof, or a cable between two of them. */
export interface Rail { ax: number; ay: number; az: number; bx: number; by: number; bz: number; len: number; kind: 'edge' | 'zip'; next: number; prev: number }
export interface Post { x: number; y: number; z: number }
export class Lines {
  rails: Rail[] = []; posts: Post[] = []; mesh: THREE.Group = new THREE.Group();
  constructor(city: City, ph: Physics) {
    const R = this.rails; for (const r of city.out.roofs) { const base = R.length, n = r.poly.length; if (r.y < 3) continue; for (let i = 0; i < n; i++) { const a = r.poly[i], b = r.poly[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]); R.push({ ax: a[0], ay: r.y, az: a[1], bx: b[0], by: r.y, bz: b[1], len, kind: 'edge', next: base + ((i + 1) % n), prev: base + ((i + n - 1) % n) }); } }
    for (const h of city.out.halos) if (h.s === 2.6) this.posts.push({ x: h.x, y: h.y - 4.75, z: h.z });
    // cables over the streets: always a little downhill, never through a wall
    const rg = new RNG(1905), A = city.out.anchors, zips: Rail[] = []; for (let k = 0; k < 9000 && zips.length < 30; k++) { const a = rg.pick(A), b = rg.pick(A), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), dy = b.y - a.y; if (L < 16 || L > 44 || dy > -1.2 || dy < -L * 0.34 || a.y < 9) continue; const ux = dx / L, uz = dz / L; if (a.nx * ux + a.nz * uz < 0.45 || b.nx * ux + b.nz * uz > -0.45) continue; if (zips.some(z => Math.hypot(z.ax - a.x, z.az - a.z) < 22 || Math.hypot(z.bx - b.x, z.bz - b.z) < 14)) continue; const p = [a.x + a.nx * 0.2, a.y + 2.5, a.z + a.nz * 0.2], q = [b.x - ux * 0.4, b.y + 2.2, b.z - uz * 0.4]; if (ph.blocked(p[0], p[1], p[2], q[0], q[1], q[2]) || ph.blocked(p[0] + ux, p[1] - 1.9, p[2] + uz, q[0], q[1] - 1.9, q[2])) continue; zips.push({ ax: p[0], ay: p[1], az: p[2], bx: q[0], by: q[1], bz: q[2], len: Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), kind: 'zip', next: -1, prev: -1 }); }
    const cab = new THREE.CylinderGeometry(0.035, 0.035, 1, 5), pole = new THREE.CylinderGeometry(0.07, 0.09, 2.7, 6), bulb = new THREE.SphereGeometry(0.1, 6, 5), n = zips.length, dark = new THREE.MeshBasicMaterial({ color: 0x1a1420 }), warm = new THREE.MeshBasicMaterial({ color: 0xffd07a }); const ci = new THREE.InstancedMesh(cab, dark, n), pi = new THREE.InstancedMesh(pole, dark, n * 2), bi = new THREE.InstancedMesh(bulb, warm, n * 9), m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    zips.forEach((z, i) => { v.set(z.bx - z.ax, z.by - z.ay, z.bz - z.az); q.setFromUnitVectors(up, v.clone().normalize()); m.compose(new THREE.Vector3((z.ax + z.bx) / 2, (z.ay + z.by) / 2, (z.az + z.bz) / 2), q, new THREE.Vector3(1, z.len, 1)); ci.setMatrixAt(i, m); q.identity(); m.compose(new THREE.Vector3(z.ax, z.ay - 1.3, z.az), q, s); pi.setMatrixAt(i * 2, m); m.compose(new THREE.Vector3(z.bx, z.by - 1.3, z.bz), q, s); pi.setMatrixAt(i * 2 + 1, m); for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9; m.compose(new THREE.Vector3(z.ax + (z.bx - z.ax) * t, z.ay + (z.by - z.ay) * t - 0.14, z.az + (z.bz - z.az) * t), q, s); bi.setMatrixAt(i * 9 + k, m); } }); this.mesh.add(ci, pi, bi); for (const c of [ci, pi, bi]) c.frustumCulled = false; R.push(...zips);
  }
}
