import * as THREE from 'three';
import { release } from '../core/engine';
import { propGeometry } from '../gfx/builder';
import { setSpot, worldMat } from '../gfx/worldmat';
import { Beam } from '../gfx/beam';
import type { FX } from '../gfx/fx';
import { angleDiff, clamp, clamp01, damp, dampAngle, lerp } from '../core/math';
import { sfx } from '../audio/audio';

const body = () => propGeometry(b => {
  b.ball(0, 0, 0.2, 1.12, 1.05, 1.75, 10, 7, 'carPaint', { tint: 0xf2f5ff }); b.ball(0, -0.3, 0.12, 1.15, 0.84, 1.74, 10, 5, 'carPaint', { tint: 0x2a56c6 }); b.ball(0, 0.18, 1.05, 0.97, 0.78, 1.08, 10, 6, 'carGlass', { fit: true }); b.beam([0, 0.3, -1.1], [0, 0.78, -5.4], 0.4, 'carPaint', { tint: 0x2a56c6 }); b.box(0, 0.6, -5.5, 0.12, 1.55, 0.85, 'carPaint', { tint: 0xe2324a }); b.box(0, 0.7, -4.6, 1.9, 0.08, 0.5, 'carPaint', { tint: 0xf2f5ff });
  b.cyl(0, 0.95, 0, 0.2, 0.12, 0.55, 6, 'metalDark'); b.box(0, 0.9, -0.3, 0.8, 0.3, 1.5, 'carPaint', { tint: 0x2a56c6 }); for (const s of [-1, 1]) { b.beam([s * 1.05, -1.42, -1.6], [s * 1.05, -1.42, 1.9], 0.1, 'metal'); b.beam([s * 0.6, -0.75, -0.7], [s * 1.05, -1.42, -0.8], 0.08, 'metal'); b.beam([s * 0.6, -0.75, 0.9], [s * 1.05, -1.42, 1], 0.08, 'metal'); }
  b.at(0, 0, 0, 0, () => { for (const s of [-1, 1]) b.quad(s > 0 ? [1.16, -0.2, 0.9] : [-1.16, -0.2, -0.9], s > 0 ? [1.16, -0.2, -0.9] : [-1.16, -0.2, 0.9], s > 0 ? [1.12, 0.28, -0.9] : [-1.12, 0.28, 0.9], s > 0 ? [1.12, 0.28, 0.9] : [-1.12, 0.28, -0.9], 'policeCar', { uv: [0, 0.36, 1, 0.64], emis: 1 }); });
  b.ball(0, -1.12, 1.2, 0.36, 0.3, 0.36, 8, 5, 'glow', { tint: 0xe8f0ff, emis: 2 }); b.ball(0, 1.4, -5.6, 0.12, 0.12, 0.12, 6, 4, 'glow', { tint: 0xff3a4a, emis: 2 });
});
const blades = () => propGeometry(b => { b.box(0, 0, 0, 9.4, 0.05, 0.36, 'metalDark'); b.box(0, 0.01, 0, 0.36, 0.05, 9.4, 'metalDark'); for (const s of [-1, 1]) { b.box(s * 4.3, 0.005, 0, 0.8, 0.06, 0.38, 'white', { tint: 0xffd23a }); b.box(0, 0.015, s * 4.3, 0.38, 0.06, 0.8, 'white', { tint: 0xffd23a }); } });
const tailBlades = () => propGeometry(b => { b.box(0, -0.75, 0, 0.05, 1.5, 0.16, 'metalDark'); b.box(0, -0.08, 0, 0.05, 0.16, 1.5, 'metalDark'); });
let G: THREE.BufferGeometry[] | null = null;

/** Police helicopter with a searchlight that has to swing after its target. */
export class Heli {
  group = new THREE.Group(); private rot: THREE.Mesh; private tail: THREE.Mesh; private disc: THREE.Mesh; beam = new Beam(0xcfe0ff, 0.34); x = 0; y = 60; z = 0; vx = 0; vy = 0; vz = 0; yaw = 0; pitch = 0; roll = 0; ax = 0; ay = 0; az = 0; hot = 0; lit = 1; radius = 3.4; rpm = 1; spin = 0; private t = 0; private thump = 0;
  constructor(private scene: THREE.Scene, private spot = 0) { G ??= [body(), blades(), tailBlades()]; const m = new THREE.Mesh(G[0], worldMat()); m.castShadow = true; this.rot = new THREE.Mesh(G[1], worldMat()); this.rot.position.y = 1.5; this.tail = new THREE.Mesh(G[2], worldMat()); this.tail.position.set(0.16, 1.3, -5.5); this.disc = new THREE.Mesh(new THREE.CircleGeometry(4.7, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbfd0ff, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.disc.position.y = 1.52; this.group.add(m, this.rot, this.tail, this.disc); this.group.rotation.order = 'YXZ'; for (const c of this.group.children) c.frustumCulled = false; scene.add(this.group, this.beam.mesh); }
  place(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = 0; }
  /** Flies towards a point with a little inertia, nose towards (lx, lz). */
  fly(dt: number, x: number, y: number, z: number, lx: number, lz: number, sp = 12, k = 1.6) { const dx = x - this.x, dy = y - this.y, dz = z - this.z, l = Math.hypot(dx, dy, dz) || 1, v = Math.min(sp, l * 1.3); this.vx = damp(this.vx, (dx / l) * v, k, dt); this.vy = damp(this.vy, (dy / l) * v, k, dt); this.vz = damp(this.vz, (dz / l) * v, k, dt); this.yaw = dampAngle(this.yaw, Math.atan2(lx - this.x, lz - this.z), 2.2, dt); }
  /** Swings the light; the lamp can only turn so fast. */
  aim(dt: number, x: number, y: number, z: number, sp: number) { const dx = x - this.ax, dz = z - this.az, l = Math.hypot(dx, dz), s = Math.min(l, sp * dt); if (l > 1e-3) { this.ax += (dx / l) * s; this.az += (dz / l) * s; } this.ay = damp(this.ay, y, 5, dt); }
  update(dt: number, fx: FX) {
    this.t += dt; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = this.vx * s + this.vz * c, r = this.vx * c - this.vz * s; this.pitch = damp(this.pitch, clamp(f * 0.028, -0.3, 0.34), 3, dt); this.roll = damp(this.roll, clamp(-r * 0.03, -0.34, 0.34), 3, dt); this.yaw += this.spin * dt; const g = this.group; g.position.set(this.x, this.y + Math.sin(this.t * 1.7) * 0.18, this.z); g.rotation.set(this.pitch, this.yaw, this.roll + Math.sin(this.t * 1.1) * 0.03); this.rot.rotation.y += dt * 26 * this.rpm; this.tail.rotation.x += dt * 38 * this.rpm; (this.disc.material as THREE.MeshBasicMaterial).opacity = 0.09 * clamp01(this.rpm);
    const lx = this.x + s * 1.2, ly = this.y - 1.1, lz = this.z + c * 1.2; const h = this.hot, col: [number, number, number] = [lerp(0.8, 1.15, h), lerp(0.9, 0.42, h), lerp(1.15, 0.36, h)]; this.beam.color.setRGB(...col); this.beam.k = 0.36 * this.lit; this.beam.set(lx, ly, lz, this.ax, this.ay, this.az, this.radius); setSpot(this.spot, lx, ly, lz, this.ax, this.ay, this.az, this.radius, col, 1.55 * this.lit);
    const bl = this.t % 1; if (bl < 0.16) fx.icon('glow', this.x - s * 5.4, this.y + 2.2, this.z - c * 5.4, 1.3, { color: 0xff3a4a, add: true }); if (bl > 0.5 && bl < 0.66) fx.icon('glow', this.x, this.y - 1, this.z, 1.5, { color: 0x4a8aff, add: true }); if (this.lit > 0.1) fx.icon('glow', lx, ly, lz, 2.6, { color: h > 0.5 ? 0xff8a6a : 0xdfe8ff, add: true, a: 0.8 * this.lit });
    this.thump -= dt * this.rpm; if (this.thump <= 0) { this.thump = 0.115; sfx('rotor', { x: this.x, y: this.y, z: this.z, vol: 0.5 }); }
  }
  facing(x: number, z: number) { return Math.abs(angleDiff(this.yaw, Math.atan2(x - this.x, z - this.z))); }
  dispose() { this.scene.remove(this.group, this.beam.mesh); release(this.group, this.beam.mesh); setSpot(this.spot, 0, -999, 0, 0, -1000, 0, 1, [0, 0, 0], 0); }
}

/** Flying police camera with an attitude. */
export const droneGeo = () => (D ??= propGeometry(b => { b.box(0, 0, 0, 0.8, 0.3, 0.8, 'carPaint', { tint: 0x2a3a6a }); b.box(0, 0.3, 0, 0.5, 0.1, 0.5, 'glow', { tint: 0x4a90ff, emis: 1.8 }); b.ball(0, -0.02, 0.36, 0.2, 0.2, 0.2, 7, 5, 'glow', { tint: 0xff4a5a, emis: 2 }); for (const x of [-1, 1]) for (const z of [-1, 1]) { b.beam([x * 0.3, 0.2, z * 0.3], [x * 0.85, 0.28, z * 0.85], 0.08, 'metal'); b.cyl(x * 0.85, 0.3, z * 0.85, 0.46, 0.46, 0.04, 10, 'metal', { tint: 0x9ab0e8 }); b.cyl(x * 0.85, 0.2, z * 0.85, 0.08, 0.08, 0.16, 6, 'metalDark'); } }));
let D: THREE.BufferGeometry | null = null;
