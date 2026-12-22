import * as THREE from 'three';
import type { Physics } from './physics';
import { clamp, damp, dampAngle, lerp, angleDiff } from '../core/math';

const FEEL = [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.18]];
/** Mouse-orbit chase camera that avoids walls and opens up with speed. */
export class ThirdCam {
  cam = new THREE.PerspectiveCamera(60, 1.7, 0.15, 700); yaw = 0; pitch = 0.22; dist = 5.4; want = 5.4; height = 1.55; fov = 60; side = 0; private tx = 0; private ty = 0; private tz = 0; cur = 5.4; private idle = 0; private init = false; private sd = 0; minPitch = -0.95; maxPitch = 1.35; collide = true; kick = 0; private lift = 0; autoTurn = 1; fovAdd = 0;
  snap(yaw = this.yaw) { this.yaw = yaw; this.init = false; }
  update(dt: number, look: { x: number; y: number }, t: { x: number; y: number; z: number; vx: number; vz: number; vy: number; speed: number; ground: boolean }, ph: Physics | null, raw = dt) {
    this.yaw -= look.x; this.pitch = clamp(this.pitch + look.y, this.minPitch, this.maxPitch); if (Math.abs(look.x) + Math.abs(look.y) > 1e-4) this.idle = 0; else this.idle += raw;
    if (this.autoTurn > 0 && this.idle > 0.9 && t.speed > 4) { const d = angleDiff(this.yaw + Math.PI, Math.atan2(t.vx, t.vz)); if (Math.abs(d) < 2.4) this.yaw = dampAngle(this.yaw, Math.atan2(t.vx, t.vz) - Math.PI, 0.9 * this.autoTurn * Math.min(1, this.idle - 0.9), raw); }
    if (!this.init) { this.tx = t.x; this.ty = t.y; this.tz = t.z; this.cur = this.want; this.lift = 0; this.init = true; } const fast = clamp((t.speed - 7) / 9, 0, 1);
    this.tx = damp(this.tx, t.x, 22, dt); this.tz = damp(this.tz, t.z, 22, dt); this.ty = damp(this.ty, t.y, t.ground ? 11 : Math.abs(t.y - this.ty) > 2.2 ? 14 : 7, dt); this.dist = damp(this.dist, this.want + fast * 1.1, 3, dt); this.kick = damp(this.kick, 0, 8, raw); const f = this.fov + fast * 11 + this.fovAdd - this.kick; if (Math.abs(this.cam.fov - f) > 0.02) { this.cam.fov = damp(this.cam.fov, f, 6, raw); this.cam.updateProjectionMatrix(); }
    this.sd = damp(this.sd, this.side, 7, raw); const ox = this.tx + Math.cos(this.yaw) * this.sd, oy = this.ty + this.height, oz = this.tz - Math.sin(this.yaw) * this.sd; const free = (p: number, reach: number) => { const c = Math.cos(p), ux = Math.sin(this.yaw) * c, uy = Math.sin(p), uz = Math.cos(this.yaw) * c; let hit = reach + 0.3; for (const [a, b] of FEEL) { const h = ph!.ray(ox + Math.cos(this.yaw) * a, oy + b, oz - Math.sin(this.yaw) * a, ux, uy, uz, reach + 0.3, false); if (h) hit = Math.min(hit, h.d); } return Math.max(0.7, Math.min(reach, hit - 0.28)); };
    // squeezed between walls: rise and look down over the hat instead of staring at bricks
    let d = this.dist, up = 0; if (ph && this.collide) { d = free(this.pitch, this.dist); if (d < 2.3 && this.want > 3) { let b = d; for (const l of [0.35, 0.7, 1.05]) { const p = Math.min(1.42, this.pitch + l), q = free(p, this.dist); if (q > b + 0.6) { b = q; up = p - this.pitch; } if (b > 3.6) break; } } }
    this.lift = damp(this.lift, up, up > this.lift ? 7 : 2.5, raw); const pt = this.pitch + this.lift; if (ph && this.collide && this.lift > 0.02) d = free(pt, this.dist); const cp = Math.cos(pt), sx = Math.sin(this.yaw) * cp, sy = Math.sin(pt), sz = Math.cos(this.yaw) * cp;
    this.cur = d < this.cur ? lerp(this.cur, d, 1 - Math.exp(-30 * raw)) : damp(this.cur, d, 5, raw); this.cam.position.set(ox + sx * this.cur, oy + sy * this.cur, oz + sz * this.cur); this.cam.lookAt(ox, oy + 0.12, oz);
  }
  /** Turns stick/keys into a world direction. */
  wish(mx: number, my: number) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: -s * my + c * mx, z: -c * my - s * mx }; }
}
