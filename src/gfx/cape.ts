import * as THREE from 'three';
import { makeWorldMaterial } from './worldmat';
import { tex } from './textures';
import type { Character } from './chars';

const NX = 6, NY = 6;
/** Colours of A.Lupin's own cape, chosen in the wardrobe. */
export const CAPE = { on: true, outer: null as number | null, inner: null as number | null };
/** Small verlet cloth pinned to a character's shoulders. */
export class Cape {
  mesh: THREE.Mesh; private p: Float32Array; private o: Float32Array; private pos: Float32Array; private nor: Float32Array; private geo: THREE.BufferGeometry; private init = false; private rest: number; wind = new THREE.Vector3(); visible = true;
  constructor(private c: Character, private len = 1.22, private outer = 'cCape', private inner = 'cCapeIn') {
    const n = NX * NY; this.p = new Float32Array(n * 3); this.o = new Float32Array(n * 3); this.pos = new Float32Array(n * 6); this.nor = new Float32Array(n * 6); this.rest = this.len / (NY - 1);
    const g = (this.geo = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); const uv: number[] = [], lay: number[] = [], col: number[] = []; for (const t of [this.outer, this.inner]) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { uv.push(i / (NX - 1), j / (NY - 1)); lay.push(tex(t)); col.push(1, 1, 1); }
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('aLayer', new THREE.BufferAttribute(new Float32Array(lay), 1)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('aEmis', new THREE.BufferAttribute(new Float32Array(n * 2), 1));
    const idx: number[] = []; for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i, b = a + 1, c = a + NX + 1, d = a + NX; idx.push(a, b, c, a, c, d, a + n, c + n, b + n, a + n, d + n, c + n); } g.setIndex(idx); this.mesh = new THREE.Mesh(g, makeWorldMaterial({ double: false })); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; if (this.outer === 'cCape') { this.paint(CAPE.outer, CAPE.inner); this.visible = CAPE.on; }
  }
  /** Recolours the cloth; null keeps the classic black with red lining. */
  paint(outer: number | null, inner: number | null) { const n = NX * NY, L = this.geo.attributes.aLayer as THREE.BufferAttribute, C = this.geo.attributes.color as THREE.BufferAttribute, c = new THREE.Color(); [[outer, this.outer], [inner, this.inner]].forEach(([v, t], k) => { c.set(v === null ? 0xffffff : (v as number)); for (let i = 0; i < n; i++) { L.setX(k * n + i, tex(v === null ? (t as string) : 'cloth')); C.setXYZ(k * n + i, c.r, c.g, c.b); } }); L.needsUpdate = C.needsUpdate = true; }
  reset() { this.init = false; }
  /** Carries the cloth along with a moving vehicle, so that only the wind bends it. */
  shift(dx: number, dy: number, dz: number) { for (const a of [this.p, this.o]) for (let k = 0; k < a.length; k += 3) { a[k] += dx; a[k + 1] += dy; a[k + 2] += dz; } }
  update(dt: number, floorY = -999) {
    this.mesh.visible = this.visible && this.c.visible && this.c.onScreen; dt = Math.min(dt, 1 / 30); if (!dt) return; const P = this.p, O = this.o, c = this.c, v = new THREE.Vector3(), a = new THREE.Vector3(); const cx = new THREE.Vector3(), cz = new THREE.Vector3(); c.bone('chest', cx, 0, 0.06, 0); c.bone('chest', cz, 0, 0.06, 1).sub(cx).normalize(); // cz: forward
    const top: THREE.Vector3[] = []; for (let i = 0; i < NX; i++) { const t = i / (NX - 1) - 0.5, ang = t * 2.5; v.set(-Math.sin(ang) * 0.3, 1.2 - Math.abs(t) * 0.05, -Math.cos(ang) * 0.205 - 0.02); top.push(c.attach('chest', v, new THREE.Vector3())); }
    if (!this.init || top[0].distanceTo(a.set(P[0], P[1], P[2])) > 2.5) { this.init = true; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; P[k] = O[k] = top[i].x; P[k + 1] = O[k + 1] = top[i].y - j * this.rest * c.scale; P[k + 2] = O[k + 2] = top[i].z; } }
    const g = -15 * dt * dt, s = c.scale, t = performance.now() / 1000; for (let j = 1; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; const w = Math.sin(t * 5 + i * 0.8 + j * 0.6) * 0.0016 * j; const vx = (P[k] - O[k]) * 0.93, vy = (P[k + 1] - O[k + 1]) * 0.93, vz = (P[k + 2] - O[k + 2]) * 0.93; O[k] = P[k]; O[k + 1] = P[k + 1]; O[k + 2] = P[k + 2]; P[k] += vx + w + this.wind.x * dt * dt; P[k + 1] += vy + g + this.wind.y * dt * dt; P[k + 2] += vz + w * 0.5 + this.wind.z * dt * dt; }
    const body = new THREE.Vector3(c.x, 0, c.z), bx = c.bone('hips', new THREE.Vector3(), 0, 0.1, 0); const rw = (0.6 / (NX - 1)) * s * 1.25;
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < NX; i++) { P[i * 3] = top[i].x; P[i * 3 + 1] = top[i].y; P[i * 3 + 2] = top[i].z; }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; if (j > 0) this.link(k - NX * 3, k, this.rest * s, j === 1 ? 0 : 0.5); if (i > 0 && j > 0) this.link(k - 3, k, rw * (0.7 + j * 0.13), 0.5); }
      for (let j = 1; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; const f = Math.min(1, j / 3); const ox = cx.x + (bx.x - cx.x) * f, oz = cx.z + (bx.z - cx.z) * f; let dx = P[k] - ox, dz = P[k + 2] - oz; const r = 0.3 * s, d = Math.hypot(dx, dz) || 1e-4; if (d < r) { P[k] = ox + (dx / d) * r; P[k + 2] = oz + (dz / d) * r; dx = P[k] - ox; dz = P[k + 2] - oz; } const fr = dx * cz.x + dz * cz.z; if (fr > 0.02) { P[k] -= cz.x * (fr - 0.02); P[k + 2] -= cz.z * (fr - 0.02); } if (P[k + 1] < floorY + 0.03) P[k + 1] = floorY + 0.03; }
    }
    void body; const n = NX * NY; for (let i = 0; i < n * 3; i++) { this.pos[i] = P[i]; this.pos[i + n * 3] = P[i]; } const N = this.nor; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const l = (j * NX + Math.max(0, i - 1)) * 3, r = (j * NX + Math.min(NX - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * NX + i) * 3, d = (Math.min(NY - 1, j + 1) * NX + i) * 3; a.set(P[r] - P[l], P[r + 1] - P[l + 1], P[r + 2] - P[l + 2]); v.set(P[d] - P[u], P[d + 1] - P[u + 1], P[d + 2] - P[u + 2]); a.cross(v).normalize().negate(); const k = (j * NX + i) * 3; N[k] = -a.x; N[k + 1] = -a.y; N[k + 2] = -a.z; N[k + n * 3] = a.x; N[k + 1 + n * 3] = a.y; N[k + 2 + n * 3] = a.z; }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
  }
  private link(a: number, b: number, len: number, share: number) { const P = this.p; const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.hypot(dx, dy, dz) || 1e-5, f = (d - len) / d; P[a] += dx * f * share; P[a + 1] += dy * f * share; P[a + 2] += dz * f * share; const q = 1 - share; P[b] -= dx * f * q; P[b + 1] -= dy * f * q; P[b + 2] -= dz * f * q; }
}
