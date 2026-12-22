import * as THREE from 'three';
import rig from '../data/rig.json';
import { clamp01, smooth } from '../core/math';

export const NB = 23;
export const BONE: Record<string, number> = {}; (rig.names as string[]).forEach((n, i) => (BONE[n] = i));
export const PARENT = rig.parent as number[];
export interface Clip { name: string; nf: number; dur: number; q: Float32Array; tb: number[]; t: Float32Array }
export class Pose { q = new Float32Array(NB * 4); p = new Float32Array(NB * 3); copy(o: Pose) { this.q.set(o.q); this.p.set(o.p); return this; } }

export const REST = new Pose(); (rig.rest as [number[], number[]][]).forEach(([t, r], i) => { REST.p.set(t, i * 3); REST.q.set(r, i * 4); });
export const clips = new Map<string, Clip>();
{
  const bin = atob(rig.data as string), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const i16 = new Int16Array(u8.buffer);
  for (const [name, [nf, dur, off, tb]] of Object.entries(rig.clips as unknown as Record<string, [number, number, number, number[]]>)) {
    let o = off / 2; const q = new Float32Array(nf * NB * 4); for (let i = 0; i < q.length; i++) q[i] = i16[o++] / 32767; const t = new Float32Array(nf * tb.length * 3); for (let i = 0; i < t.length; i++) t[i] = i16[o++] / 8192;
    clips.set(name, { name, nf, dur, q, tb, t });
  }
}
export function sampleClip(c: Clip, time: number, loop: boolean, out: Pose) {
  let f = (loop ? ((time % c.dur) + c.dur) % c.dur : Math.min(Math.max(time, 0), c.dur)) / c.dur * (c.nf - 1); let i = Math.floor(f); if (i >= c.nf - 1) i = Math.max(0, c.nf - 2); const w = c.nf > 1 ? f - i : 0, a = i * NB * 4, b = (c.nf > 1 ? i + 1 : i) * NB * 4, Q = c.q, o = out.q;
  for (let k = 0; k < NB * 4; k += 4) {
    const ax = Q[a + k], ay = Q[a + k + 1], az = Q[a + k + 2], aw = Q[a + k + 3]; let bx = Q[b + k], by = Q[b + k + 1], bz = Q[b + k + 2], bw = Q[b + k + 3]; if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
    const x = ax + (bx - ax) * w, y = ay + (by - ay) * w, z = az + (bz - az) * w, s = aw + (bw - aw) * w, l = 1 / Math.sqrt(x * x + y * y + z * z + s * s); o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = s * l;
  }
  out.p.set(REST.p); const n = c.tb.length; for (let j = 0; j < n; j++) { const k = c.tb[j] * 3, A = (i * n + j) * 3, B = ((c.nf > 1 ? i + 1 : i) * n + j) * 3; for (let d = 0; d < 3; d++) out.p[k + d] = c.t[A + d] + (c.t[B + d] - c.t[A + d]) * w; }
}
/** out = lerp(a, b, w); mask (per bone 0..1) scales the weight. */
export function blendPose(a: Pose, b: Pose, w: number, out: Pose, mask?: Float32Array) {
  for (let i = 0; i < NB; i++) {
    const m = mask ? w * mask[i] : w, k = i * 4; if (m <= 0) { if (out !== a) { for (let d = 0; d < 4; d++) out.q[k + d] = a.q[k + d]; for (let d = 0; d < 3; d++) out.p[i * 3 + d] = a.p[i * 3 + d]; } continue; }
    const ax = a.q[k], ay = a.q[k + 1], az = a.q[k + 2], aw = a.q[k + 3]; let bx = b.q[k], by = b.q[k + 1], bz = b.q[k + 2], bw = b.q[k + 3]; if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
    const x = ax + (bx - ax) * m, y = ay + (by - ay) * m, z = az + (bz - az) * m, s = aw + (bw - aw) * m, l = 1 / Math.sqrt(x * x + y * y + z * z + s * s); out.q[k] = x * l; out.q[k + 1] = y * l; out.q[k + 2] = z * l; out.q[k + 3] = s * l;
    for (let d = 0; d < 3; d++) out.p[i * 3 + d] = a.p[i * 3 + d] + (b.p[i * 3 + d] - a.p[i * 3 + d]) * m;
  }
}
/** Solves world matrices (3x4 rows) for each bone. `root` is a 12-float 3x4 matrix. */
export function solve(pose: Pose, root: Float32Array, W: Float32Array) {
  const q = pose.q, p = pose.p;
  for (let i = 0; i < NB; i++) {
    const k = i * 4, x = q[k], y = q[k + 1], z = q[k + 2], w = q[k + 3], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    const a = 1 - (yy + zz), b = xy - wz, c = xz + wy, d = p[i * 3], e = xy + wz, f = 1 - (xx + zz), g = yz - wx, h = p[i * 3 + 1], l = xz - wy, m = yz + wx, n = 1 - (xx + yy), o = p[i * 3 + 2]; const pr = PARENT[i]; const M = pr < 0 ? root : W, s = pr < 0 ? 0 : pr * 12, t = i * 12;
    for (let r = 0; r < 12; r += 4) { const m0 = M[s + r], m1 = M[s + r + 1], m2 = M[s + r + 2], m3 = M[s + r + 3]; W[t + r] = m0 * a + m1 * e + m2 * l; W[t + r + 1] = m0 * b + m1 * f + m2 * m; W[t + r + 2] = m0 * c + m1 * g + m2 * n; W[t + r + 3] = m0 * d + m1 * h + m2 * o + m3; }
  }
}
/** Inverse bind matrices, 3x4 rows. */
export const BIND = new Float32Array(NB * 12), INV = new Float32Array(NB * 12);
{
  // The bind pose equals the rest pose of the source rig (a T-pose).
  solve(REST, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), BIND); const m = new THREE.Matrix4();
  for (let i = 0; i < NB; i++) { const b = i * 12; m.set(BIND[b], BIND[b + 1], BIND[b + 2], BIND[b + 3], BIND[b + 4], BIND[b + 5], BIND[b + 6], BIND[b + 7], BIND[b + 8], BIND[b + 9], BIND[b + 10], BIND[b + 11], 0, 0, 0, 1).invert(); const e = m.elements; INV.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], b); }
}

/* ---------- hand-authored clips ----------
   Limbs are posed by direction vectors in character space (x = character's left, y = up, z = forward). */
type D3 = [number, number, number];
export interface PoseSpec { hips?: D3; hipRot?: D3; spine?: D3; chest?: D3; head?: D3; armL?: [D3, D3]; armR?: [D3, D3]; legL?: [D3, D3, number?]; legR?: [D3, D3, number?]; handL?: D3; handR?: D3 }
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eul = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(); const deg = Math.PI / 180;
const restW: THREE.Quaternion[] = []; for (let i = 0; i < NB; i++) { const l = new THREE.Quaternion().fromArray(REST.q, i * 4); restW.push(PARENT[i] < 0 ? l : restW[PARENT[i]].clone().multiply(l)); }
const euler = (r: D3) => new THREE.Quaternion().setFromEuler(eul.set(r[0] * deg, r[1] * deg, r[2] * deg, 'YXZ'));
export function makePose(s: PoseSpec, mirror = false): Pose {
  const P = new Pose().copy(REST), W: THREE.Quaternion[] = []; const set = (i: number, w: THREE.Quaternion) => { W[i] = w.clone(); const l = PARENT[i] < 0 ? w.clone() : W[PARENT[i]].clone().invert().multiply(w); l.toArray(P.q as unknown as number[], i * 4); };
  const M = (d: D3): D3 => (mirror ? [-d[0], d[1], d[2]] : d), R = (d?: D3): D3 => (d ? (mirror ? [d[0], -d[1], -d[2]] : d) : [0, 0, 0]); const S = mirror ? { ...s, armL: s.armR, armR: s.armL, legL: s.legR, legR: s.legL, handL: s.handR, handR: s.handL } : s;
  if (s.hips) { const h = M(s.hips); P.p[BONE.hips * 3] += h[0]; P.p[BONE.hips * 3 + 1] += h[1]; P.p[BONE.hips * 3 + 2] += h[2]; }
  const hr = euler(R(s.hipRot)), sp = hr.clone().multiply(euler(R(s.spine))), ch = sp.clone().multiply(euler(R(s.chest))), hd = ch.clone().multiply(euler(R(s.head)));
  const delta: Record<string, THREE.Quaternion> = { hips: hr, spine: sp, chest: ch, head: hd };
  const aim = (bone: string, d: D3 | undefined, ref: THREE.Quaternion, extra?: D3) => { const i = BONE[bone]; if (!d) { set(i, ref.clone().multiply(restW[i])); return; } v1.set(0, 1, 0).applyQuaternion(restW[i]); v2.set(...M(d)).normalize(); q1.setFromUnitVectors(v1, v2); const w = ref.clone().multiply(q1).multiply(restW[i]); if (extra) w.multiply(q2.setFromEuler(eul.set(extra[0] * deg, extra[1] * deg, extra[2] * deg))); set(i, w); };
  for (let i = 0; i < NB; i++) {
    const n = rig.names[i] as string; if (delta[n]) { set(i, delta[n].clone().multiply(restW[i])); continue; }
    const side = n.endsWith('.l') ? 'L' : n.endsWith('.r') ? 'R' : ''; const arm = side === 'L' ? S.armL : S.armR, leg = side === 'L' ? S.legL : S.legR, hand = side === 'L' ? S.handL : S.handR;
    if (n.startsWith('upperarm')) aim(n, arm?.[0], ch); else if (n.startsWith('lowerarm')) aim(n, arm?.[1], ch); else if (n.startsWith('wrist') || n.startsWith('hand')) { const l = new THREE.Quaternion().fromArray(REST.q, i * 4); const w = W[PARENT[i]].clone().multiply(l); if (hand && n.startsWith('wrist')) w.multiply(q2.setFromEuler(eul.set(hand[0] * deg, hand[1] * deg, hand[2] * deg))); set(i, w); }
    else if (n.startsWith('upperleg')) aim(n, leg?.[0], hr); else if (n.startsWith('lowerleg')) aim(n, leg?.[1], hr); else if (n.startsWith('foot')) { const w = hr.clone().multiply(euler([leg?.[2] ?? 0, 0, 0])).multiply(restW[i]); set(i, w); } else { const l = new THREE.Quaternion().fromArray(REST.q, i * 4); set(i, PARENT[i] < 0 ? l : W[PARENT[i]].clone().multiply(l)); }
  }
  return P;
}
/** Bakes keyed poses into a clip. Loops should repeat the first pose at the end. */
export function authorClip(name: string, dur: number, keys: [number, PoseSpec | Pose][], ease: (t: number) => number = smooth) {
  const nf = Math.max(2, Math.round(dur * 30) + 1), ps = keys.map(([t, s]) => [t, s instanceof Pose ? s : makePose(s)] as [number, Pose]); const q = new Float32Array(nf * NB * 4), tb = [BONE.hips], t = new Float32Array(nf * 3), o = new Pose();
  for (let f = 0; f < nf; f++) { const T = (f / (nf - 1)) * dur; let k = 0; while (k < ps.length - 2 && ps[k + 1][0] <= T) k++; const [ta, a] = ps[k], [tc, b] = ps[Math.min(k + 1, ps.length - 1)]; blendPose(a, b, tc > ta ? ease(clamp01((T - ta) / (tc - ta))) : 0, o); q.set(o.q, f * NB * 4); t.set(o.p.subarray(BONE.hips * 3, BONE.hips * 3 + 3), f * 3); }
  clips.set(name, { name, nf, dur, q, tb, t });
}
const D: D3 = [0, -1, 0];
{
  // Cartoon burglar tiptoe
  const paw: Pick<PoseSpec, 'handL' | 'handR'> = { handL: [0, 0, 0], handR: [0, 0, 0] };
  const base = (lift: number, sway: number): PoseSpec => ({ hips: [sway * 0.03, -0.045 + lift * 0.05, 0], hipRot: [12, 0, sway * 4], spine: [16, sway * 8, 0], chest: [8, 0, -sway * 4], head: [-26, -sway * 10, sway * 3], ...paw });
  const A: PoseSpec = { ...base(0, 0), armL: [[0.55, -0.55, 0.55], [-0.15, 0.55, 0.85]], armR: [[-0.55, -0.65, 0.3], [0.15, 0.3, 0.95]], legL: [[0.05, -0.8, 0.65], [0, -0.95, 0.05], 0], legR: [[-0.05, -0.85, -0.4], [0, -0.55, -0.85], 45] };
  const Bp: PoseSpec = { ...base(1, 1), armL: [[0.55, -0.62, 0.42], [-0.15, 0.42, 0.9]], armR: [[-0.55, -0.6, 0.42], [0.15, 0.42, 0.9]], legL: [[0.05, -1, 0.05], [0, -0.98, -0.2], 0], legR: [[-0.05, -0.35, 0.95], [0, -0.85, -0.55], 25] };
  authorClip('Sneak', 0.9, [[0, A], [0.225, Bp], [0.45, makePose(A, true)], [0.675, makePose(Bp, true)], [0.9, A]]);
  const idle: PoseSpec = { ...base(0, 0), armL: [[0.55, -0.6, 0.5], [-0.15, 0.55, 0.85]], armR: [[-0.55, -0.6, 0.5], [0.15, 0.55, 0.85]], legL: [[0.12, -0.9, 0.42], [0, -0.92, -0.35], 0], legR: [[-0.12, -0.9, 0.2], [0, -0.92, -0.35], 0] };
  authorClip('Sneak_Idle', 1.6, [[0, idle], [0.8, { ...idle, hips: [0, -0.07, 0], head: [-24, 14, 0], chest: [10, 6, 0] }], [1.6, idle]]);
  // Slide: one leg out, leaning back, hand on hat
  const sl: PoseSpec = { hips: [0, -0.2, 0], hipRot: [-38, 18, 0], spine: [12, -6, 0], chest: [10, -8, 0], head: [16, -8, 0], armL: [[0.6, -0.1, -0.75], [0.35, -0.25, -0.9]], armR: [[-0.75, 0.55, 0.2], [0.55, 0.8, 0.1]], legL: [[0.12, 0.05, 1], [0, -0.1, 1], -30], legR: [[-0.25, -0.25, 0.9], [-0.1, -0.8, -0.5], 10] };
  authorClip('Slide', 0.4, [[0, sl], [0.2, { ...sl, hips: [0, -0.19, 0], armL: [[0.6, 0, -0.75], [0.35, -0.1, -0.9]] }], [0.4, sl]]);
  // Quick snatch (upper-body overlay)
  const r0: PoseSpec = { armR: [[-0.35, -0.75, -0.55], [-0.1, -0.35, 0.9]], armL: [[0.45, -0.8, -0.2], [0.1, -0.3, 0.9]], chest: [0, -28, 0] }, r1: PoseSpec = { armR: [[-0.25, -0.12, 1], [0.1, 0.05, 1]], armL: [[0.55, -0.7, -0.4], [0.2, -0.4, 0.8]], chest: [8, 34, 0], head: [0, -20, 0] }, r2: PoseSpec = { armR: [[-0.6, 0.35, 0.1], [0.1, 1, 0.1]], armL: [[0.45, -0.8, -0.2], [0.1, -0.3, 0.9]], chest: [-6, -14, 0], head: [-6, 8, 0] };
  authorClip('Snatch', 0.42, [[0, r0], [0.12, r1], [0.18, r1], [0.32, r2], [0.42, r2]], t => 1 - Math.pow(1 - t, 3));
  const l1: PoseSpec = { armR: [[-0.3, -0.35, 0.9], [0.15, -0.1, 1]], armL: [[0.55, -0.5, 0.3], [-0.2, 0.7, 0.6]], spine: [14, 0, 0], chest: [6, 12, 0], head: [-14, -8, 0], hips: [0, -0.04, 0] };
  authorClip('Lift', 0.8, [[0, l1], [0.4, { ...l1, armR: [[-0.3, -0.3, 0.92], [0.1, 0, 1]], chest: [8, 16, 0] }], [0.8, l1]]);
  // Tourist & crowd life
  const std: Pick<PoseSpec, 'legL' | 'legR'> = { legL: [[0.04, -1, 0], [0, -0.98, -0.1], 0], legR: [[-0.04, -1, 0], [0, -0.98, -0.1], 0] };
  const ph: PoseSpec = { ...std, armR: [[-0.3, -0.75, 0.35], [0.3, 0.45, 0.85]], armL: [[0.35, -0.9, 0.05], [0, -0.9, 0.3]], head: [24, 8, 0], chest: [6, 0, 0] };
  authorClip('Phone', 2.4, [[0, ph], [1.1, { ...ph, head: [27, 4, 3], hips: [0.015, 0, 0] }], [1.3, { ...ph, armR: [[-0.3, -0.72, 0.38], [0.32, 0.5, 0.82]] }], [2.4, ph]]);
  const se: PoseSpec = { ...std, armR: [[-0.35, 0.35, 0.85], [-0.05, 0.55, 0.85]], armL: [[0.55, -0.3, 0.2], [-0.5, 0.85, 0.1]], head: [-14, 14, 10], chest: [-6, -10, 0], hipRot: [0, 0, 5] };
  authorClip('Selfie', 2.2, [[0, se], [0.9, { ...se, head: [-10, -8, -10], chest: [-6, 4, 0], hipRot: [0, 0, -4] }], [1.2, { ...se, head: [-10, -8, -12] }], [2.2, se]]);
  const up: PoseSpec = { ...std, armR: [[-0.5, 0.15, 0.85], [0, 0.6, 0.8]], armL: [[0.4, -0.88, 0.05], [0.1, -0.9, 0.3]], head: [-38, 0, 0], spine: [-6, 0, 0], chest: [-8, 0, 0] };
  authorClip('LookUp', 2, [[0, up], [1, { ...up, armR: [[-0.45, 0.25, 0.85], [0.05, 0.65, 0.75]], head: [-42, 5, 0] }], [2, up]]);
  const pa = (k: number): PoseSpec => ({ ...std, hips: [0, k ? 0.05 : -0.03, 0], armL: [[0.7, 0.7, 0.1], [k ? 0.5 : -0.3, 1, 0]], armR: [[-0.7, 0.7, 0.1], [k ? 0.3 : -0.5, 1, 0]], head: [-6, k ? 14 : -14, 0], chest: [-4, 0, k ? 5 : -5] });
  authorClip('Panic', 0.5, [[0, pa(0)], [0.25, pa(1)], [0.5, pa(0)]]);
  const pr = (k: number, m: number): PoseSpec => ({ hips: [0, k * 0.05, 0], hipRot: [14, 0, 0], spine: [4, m * 8, 0], armL: [[0.6, 0.8, -0.1], [m * 0.4, 1, 0]], armR: [[-0.6, 0.8, -0.1], [m * 0.4, 1, 0]], head: [-14, m * 8, 0], legL: m > 0 ? [[0, -0.55, 0.85], [0, -0.7, -0.6], 10] : [[0, -0.8, -0.6], [0, -0.3, -0.95], 45], legR: m > 0 ? [[0, -0.8, -0.6], [0, -0.3, -0.95], 45] : [[0, -0.55, 0.85], [0, -0.7, -0.6], 10] });
  authorClip('PanicRun', 0.5, [[0, pr(1, 1)], [0.125, pr(0, 1)], [0.25, pr(1, -1)], [0.375, pr(0, -1)], [0.5, pr(1, 1)]]);
  const pk: PoseSpec = { ...std, armL: [[0.45, -0.85, 0.2], [-0.55, -0.45, 0.6]], armR: [[-0.45, -0.85, 0.2], [0.55, -0.45, 0.6]], head: [30, 0, 0], chest: [10, 0, 0] };
  authorClip('PatPockets', 0.7, [[0, pk], [0.18, { ...pk, chest: [10, 22, 0], armL: [[0.5, -0.7, -0.2], [0.2, -0.9, -0.3]] }], [0.35, pk], [0.53, { ...pk, chest: [10, -22, 0], armR: [[-0.5, -0.7, -0.2], [-0.2, -0.9, -0.3]] }], [0.7, pk]]);
  const wz = (r: number, k: number): PoseSpec => ({ hips: [r * 0.05, k * 0.05, 0], hipRot: [0, 0, r * 6], spine: [-4, r * 6, 0], head: [-4, r * 12, r * 5], armL: [[0.95, 0.12, 0.35], [0.5, 0.2, 0.85]], armR: [[-0.75, -0.15, 0.7], [0.5, 0.1, 0.9]], legL: r > 0 ? [[0.1, -0.95, 0.35], [0, -0.95, -0.2], 0] : std.legL, legR: r < 0 ? [[-0.1, -0.95, 0.35], [0, -0.95, -0.2], 0] : std.legR });
  authorClip('Waltz', 1.5, [[0, wz(1, 0)], [0.25, wz(1, 1)], [0.5, wz(0.3, 0)], [0.75, wz(-1, 0)], [1, wz(-1, 1)], [1.25, wz(-0.3, 0)], [1.5, wz(1, 0)]]);
  const dn = (r: number): PoseSpec => ({ hips: [r * 0.07, r ? 0 : -0.04, 0], hipRot: [0, r * 14, r * 9], chest: [0, -r * 18, -r * 9], head: [0, r * 10, r * 8], armL: [[0.6, r > 0 ? 0.7 : -0.6, 0.35], [0.1, r > 0 ? 1 : 0.1, 0.7]], armR: [[-0.6, r > 0 ? -0.6 : 0.7, 0.35], [-0.1, r > 0 ? 0.1 : 1, 0.7]], ...std });
  authorClip('Dance', 0.96, [[0, dn(0)], [0.24, dn(1)], [0.48, dn(0)], [0.72, dn(-1)], [0.96, dn(0)]]);
  // Statue: heroic discus-ish pose, held perfectly still
  const st: PoseSpec = { hipRot: [0, 20, 0], chest: [-8, -16, 0], head: [-14, -24, 0], armR: [[-0.55, 0.65, 0.5], [0.1, 1, 0.25]], armL: [[0.75, -0.5, 0], [-0.75, -0.5, 0.35]], legL: [[0.18, -0.95, 0.35], [0, -0.96, -0.2], 0], legR: [[-0.12, -1, -0.12], [0, -0.98, -0.12], 0] };
  authorClip('Statue', 0.2, [[0, st], [0.2, st]]);
  // Grapple hang/zip: one arm up
  const gr: PoseSpec = { hipRot: [18, 0, 8], spine: [4, 0, 0], chest: [-6, -14, 0], head: [-24, 6, 0], armR: [[-0.15, 0.95, 0.35], [0.05, 1, 0.3]], armL: [[0.7, -0.35, -0.6], [0.3, -0.6, -0.6]], legL: [[0.1, -0.75, 0.6], [0, -0.55, -0.85], 35], legR: [[-0.1, -0.95, -0.3], [0, -0.7, -0.7], 50] };
  authorClip('Grapple', 0.4, [[0, gr], [0.2, { ...gr, armL: [[0.7, -0.2, -0.65], [0.3, -0.5, -0.7]] }], [0.4, gr]]);
  // Carrying something heavy overhead / in front
  const ca = (m: number): PoseSpec => ({ hips: [m * 0.03, -0.05, 0], hipRot: [-6, 0, m * 7], spine: [-8, 0, 0], head: [6, 0, -m * 5], armL: [[0.35, -0.65, 0.6], [-0.35, 0.1, 0.95]], armR: [[-0.35, -0.65, 0.6], [0.35, 0.1, 0.95]], legL: m > 0 ? [[0.15, -0.9, 0.4], [0, -0.95, -0.1], 0] : [[0.1, -0.92, -0.3], [0, -0.8, -0.5], 25], legR: m > 0 ? [[-0.1, -0.92, -0.3], [0, -0.8, -0.5], 25] : [[-0.15, -0.9, 0.4], [0, -0.95, -0.1], 0] });
  authorClip('Carry', 0.9, [[0, ca(1)], [0.45, ca(-1)], [0.9, ca(1)]]);
  // Gentleman's bow, hat tip
  const b0: PoseSpec = { ...std, armR: [[-0.4, 0.4, 0.55], [0.55, 0.85, 0.2]], armL: [[0.4, -0.9, 0.1], [-0.4, -0.5, 0.6]] }, b1: PoseSpec = { ...std, hipRot: [16, 0, 0], spine: [22, 0, 0], chest: [14, 0, 0], head: [6, 0, 0], armR: [[-0.85, 0.05, 0.4], [-0.8, 0.1, 0.45]], armL: [[0.45, -0.75, -0.3], [-0.8, -0.2, -0.45]], legL: [[0.05, -0.98, 0.1], [0, -1, 0], 0], legR: [[-0.1, -0.95, -0.2], [0, -0.98, -0.1], 0] };
  authorClip('Bow', 1.8, [[0, { ...std, armL: [[0.35, -0.92, 0], [0, -0.9, 0.3]], armR: [[-0.35, -0.92, 0], [0, -0.9, 0.3]] }], [0.35, b0], [0.55, b0], [0.95, b1], [1.35, b1], [1.8, { ...std, armL: [[0.35, -0.92, 0], [0, -0.9, 0.3]], armR: [[-0.35, -0.92, 0], [0, -0.9, 0.3]] }]]);
  // Hands up, dive tackle, driving, salute-ish radio
  authorClip('HandsUp', 1, [[0, { ...std, armL: [[0.75, 0.35, 0.1], [0.1, 1, 0.05]], armR: [[-0.75, 0.35, 0.1], [-0.1, 1, 0.05]], head: [6, 0, 0] }], [0.5, { ...std, armL: [[0.75, 0.38, 0.1], [0.14, 1, 0.05]], armR: [[-0.75, 0.38, 0.1], [-0.14, 1, 0.05]], head: [8, 0, 0], hips: [0, -0.01, 0] }], [1, { ...std, armL: [[0.75, 0.35, 0.1], [0.1, 1, 0.05]], armR: [[-0.75, 0.35, 0.1], [-0.1, 1, 0.05]], head: [6, 0, 0] }]]);
  const dv: PoseSpec = { hips: [0, 0.1, 0], hipRot: [72, 0, 0], spine: [6, 0, 0], head: [-44, 0, 0], armL: [[0.25, 0.95, 0.15], [0, 1, 0]], armR: [[-0.25, 0.95, 0.15], [0, 1, 0]], legL: [[0.08, -1, 0], [0, -0.95, -0.3], 60], legR: [[-0.08, -1, 0], [0, -0.85, -0.5], 60] };
  authorClip('Dive', 0.3, [[0, dv], [0.3, dv]]);
  const dr: PoseSpec = { hips: [0, -0.1, 0], legL: [[0.1, -0.1, 1], [0, -0.85, 0.5], 0], legR: [[-0.1, -0.1, 1], [0, -0.85, 0.5], 0], armL: [[0.25, -0.35, 0.9], [-0.25, 0.2, 0.95]], armR: [[-0.25, -0.35, 0.9], [0.25, 0.2, 0.95]], head: [0, 0, 0] };
  authorClip('Drive', 0.4, [[0, dr], [0.2, { ...dr, hips: [0, -0.09, 0] }], [0.4, dr]]);
  const rd: PoseSpec = { ...std, armR: [[-0.5, -0.4, 0.4], [0.35, 0.95, 0.15]], armL: [[0.45, -0.75, -0.1], [-0.6, -0.35, 0.55]], head: [4, -10, -8] };
  authorClip('Radio', 1.2, [[0, rd], [0.6, { ...rd, head: [2, -14, -10] }], [1.2, rd]]);
  const ty = (k: number): PoseSpec => ({ ...std, armL: [[0.3, -0.7, 0.45], [-0.15, k ? 0.05 : 0.15, 1]], armR: [[-0.3, -0.7, 0.45], [0.15, k ? 0.15 : 0.05, 1]], head: [12, k ? 3 : -3, 0], spine: [6, 0, 0] });
  authorClip('Type', 0.3, [[0, ty(0)], [0.15, ty(1)], [0.3, ty(0)]]);
  const cl = (m: number): PoseSpec => ({ hipRot: [6, 0, m * 5], head: [-22, 0, 0], armL: [[0.3, m > 0 ? 0.95 : 0.4, 0.45], [-0.05, 1, 0.25]], armR: [[-0.3, m > 0 ? 0.4 : 0.95, 0.45], [0.05, 1, 0.25]], legL: m > 0 ? [[0.12, -0.95, 0.2], [0, -1, 0], 20] : [[0.15, -0.45, 0.85], [0, -0.9, -0.3], 10], legR: m > 0 ? [[-0.15, -0.45, 0.85], [0, -0.9, -0.3], 10] : [[-0.12, -0.95, 0.2], [0, -1, 0], 20] });
  authorClip('Climb', 0.6, [[0, cl(1)], [0.3, cl(-1)], [0.6, cl(1)]]);
  const df: PoseSpec = { hips: [0, 0.04, 0], hipRot: [8, 0, 0], armL: [[0.85, 0.35, 0], [0.8, 0.55, 0]], armR: [[-0.85, 0.35, 0], [-0.8, 0.55, 0]], legL: [[0.12, -0.8, 0.5], [0, -0.6, -0.8], 30], legR: [[-0.12, -0.9, -0.25], [0, -0.7, -0.7], 45], head: [8, 0, 0] };
  authorClip('Fall', 0.4, [[0, df], [0.2, { ...df, armL: [[0.85, 0.5, 0], [0.75, 0.75, 0]], armR: [[-0.85, 0.5, 0], [-0.75, 0.75, 0]] }], [0.4, df]]);
  const li: PoseSpec = { hipRot: [-90, 0, 0], hips: [0, -0.22, 0], head: [10, 20, 0], armL: [[0.8, -0.5, 0.1], [0.5, -0.8, 0.2]], armR: [[-0.8, 0.3, 0.1], [-0.3, 0.9, 0.2]], legL: [[0.2, -1, 0.1], [0.1, -1, 0], 0], legR: [[-0.2, -1, 0.1], [-0.1, -1, 0], 0] };
  authorClip('Sleep', 2.4, [[0, li], [1.2, { ...li, hips: [0, -0.2, 0], chest: [-4, 0, 0] }], [2.4, li]]);
  // Playing a part
  const tr = (k: number): PoseSpec => ({ ...std, hips: [k * 0.03, 0, 0], armL: [[0.75, -0.25, 0.3], [0.1, 0.95, 0.3]], armR: [[-0.35, -0.85, -0.3], [0.4, -0.3, -0.6]], handL: [0, 0, 0], chest: [-4, k * 6, 0], head: [-4, k * 12, 0] });
  authorClip('Tray', 1.6, [[0, tr(1)], [0.8, tr(-1)], [1.6, tr(1)]]);
  const vi = (k: number): PoseSpec => ({ ...std, hips: [k * 0.03, 0, 0], armL: [[0.55, -0.1, 0.75], [-0.35, 0.35, 0.85]], armR: [[-0.6, -0.1 + k * 0.12, 0.45], [0.75, 0.25 - k * 0.2, 0.6]], chest: [-4, -14 + k * 6, k * 4], head: [6, 24, 16] });
  authorClip('Violin', 0.7, [[0, vi(1)], [0.35, vi(-1)], [0.7, vi(1)]]);
  const pt = (k: number): PoseSpec => ({ ...std, armL: [[0.5, -0.65, 0.4], [-0.1, 0.1, 1]], armR: [[-0.4, 0.1 + k * 0.2, 0.9], [0.1 + k * 0.2, 0.25, 0.95]], chest: [2, k * 8, 0], head: [-4, k * 14, k * 6] });
  authorClip('Paint', 1.2, [[0, pt(1)], [0.4, pt(-0.6)], [0.7, pt(0.4)], [1.2, pt(1)]]);
  const sw = (k: number): PoseSpec => ({ ...std, hipRot: [10, k * 16, 0], spine: [12, k * 10, 0], armL: [[0.2, -0.6, 0.75], [-0.4, -0.5, 0.75]], armR: [[-0.35, -0.7, 0.5], [0.3 * k, -0.75, 0.6]], head: [14, -k * 10, 0] });
  authorClip('Sweep', 0.9, [[0, sw(1)], [0.45, sw(-1)], [0.9, sw(1)]]);
  const sa: PoseSpec = { ...std, armR: [[-0.65, 0.3, 0.45], [0.75, 0.6, 0.15]], armL: [[0.3, -0.95, 0], [0, -1, 0]], chest: [-8, 0, 0], head: [-4, 0, 0] };
  authorClip('Salute', 1, [[0, { ...sa, armR: [[-0.35, -0.9, 0.1], [0, -0.9, 0.3]] }], [0.2, sa], [0.8, sa], [1, { ...sa, armR: [[-0.35, -0.9, 0.1], [0, -0.9, 0.3]] }]]);
  const re = (k: number): PoseSpec => ({ hips: [0, -0.36, -0.02], legL: [[0.1, 0.05, 1], [0, -1, 0.05], 0], legR: [[-0.1, 0.25, 1], [0.35, -0.6, 0.6], 0], armL: [[0.4, -0.35, 0.75], [-0.15, 0.5, 0.9]], armR: [[-0.4, -0.35, 0.75], [0.15, 0.5, 0.9]], head: [10 + k * 4, k * 8, 0], spine: [-6, 0, 0] });
  authorClip('Read', 3, [[0, re(0)], [1.2, re(1)], [2, re(-1)], [3, re(0)]]);
  const co: PoseSpec = { hipRot: [4, -34, 0], chest: [0, 30, 0], armR: [[-0.75, 0.05, 0.55], [0.3, 0.05, 1]], armL: [[0.45, -0.5, -0.6], [-0.5, -0.3, -0.7]], legL: [[0.2, -0.85, 0.5], [0, -0.95, -0.2], 0], legR: [[-0.2, -0.9, -0.4], [0, -0.85, -0.5], 20], head: [-4, 10, 0] };
  authorClip('Counter', 0.5, [[0, { ...co, armR: [[-0.6, 0.7, -0.2], [0.2, 0.9, 0.4]], hipRot: [0, 40, 0] }], [0.14, co], [0.34, co], [0.5, { ...std }]], t => 1 - Math.pow(1 - t, 3));
  const kk: PoseSpec = { hips: [0, 0.02, 0], hipRot: [-22, 0, 0], chest: [6, 0, 0], armL: [[0.8, 0.1, -0.3], [0.6, 0.4, 0]], armR: [[-0.8, 0.1, -0.3], [-0.6, 0.4, 0]], legR: [[-0.05, 0.25, 1], [0, 0.2, 1], -20], legL: [[0.08, -1, -0.1], [0, -0.95, -0.25], 0], head: [10, 0, 0] };
  authorClip('Kick', 0.42, [[0, { ...kk, legR: [[-0.05, -0.2, 0.8], [0, -0.8, -0.5], 0] }], [0.12, kk], [0.28, kk], [0.42, { ...std }]], t => 1 - Math.pow(1 - t, 3));
}
export const mask = (...names: string[]) => { const m = new Float32Array(NB); for (let i = 0; i < NB; i++) for (const n of names) if ((rig.names[i] as string).startsWith(n)) m[i] = 1; return m; };
export const MASK_UPPER = mask('spine', 'chest', 'upperarm', 'lowerarm', 'wrist', 'hand', 'head'); MASK_UPPER[BONE.spine] = 0.5;
export const MASK_ARMR = (() => { const m = new Float32Array(NB); for (const n of ['upperarm.r', 'lowerarm.r', 'wrist.r', 'hand.r', 'handslot.r']) m[BONE[n]] = 1; m[BONE.chest] = 0.5; return m; })();
