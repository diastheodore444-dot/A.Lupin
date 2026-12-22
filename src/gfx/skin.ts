import * as THREE from 'three';
import { tex } from './textures';
import { BONE } from './rig';
import type { V3 } from './builder';

export type BW = [number, number, number];
export type Bone = string | BW | ((x: number, y: number, z: number) => BW);
export interface Ring { p: V3; r: [number, number]; b?: Bone; e?: number; tilt?: number }
/** Tint slots: 0 skin, 1 top, 2 bottom, 3 hair, 4 accent, 5 none */
export const T = { skin: 0, top: 1, bottom: 2, hair: 3, accent: 4, none: 5 } as const;
interface TubeOpts { seg?: number; tex: string; tint?: number; bone?: Bone; axis?: 'y' | 'x'; e?: number; uv?: 'torso' | 'wrap' | 'planar'; k?: number; v?: [number, number]; cap0?: boolean; cap1?: boolean; flat?: boolean; face?: string }
export const bw = (a: string, b?: string, w = 1): BW => [BONE[a], BONE[b ?? a], w];

/** Builds skinned low-poly parts in the rig's T-pose. */
export class SkinBuilder {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; skin: number[] = []; lay: number[] = []; fc: number[] = [];
  /** Default bone for boxes/balls. */
  bone: Bone = 'head';
  private rb(b: Bone, x: number, y: number, z: number): BW { return typeof b === 'string' ? bw(b) : typeof b === 'function' ? b(x, y, z) : b; }
  private v(p: V3, n: V3, u: number, w: number, b: Bone, tint: number, layer: number, face: number) { const s = this.rb(b, ...p); this.pos.push(...p); this.nor.push(...n); this.uv.push(u, w); this.skin.push(s[0], s[1], s[2], tint); this.lay.push(layer); this.fc.push(face); }
  /** Emits a triangle fan/quad with automatic outward winding. */
  poly(ps: V3[], uvs: [number, number][], ns: V3[] | null, out: V3, b: Bone, tint: number, layer: number, face = 0) {
    const A = new THREE.Vector3(...ps[0]), B = new THREE.Vector3(...ps[1]), C = new THREE.Vector3(...ps[2]); const n = B.clone().sub(A).cross(C.clone().sub(A)); if (n.lengthSq() < 1e-12 && ps[3]) n.copy(C).sub(A).cross(new THREE.Vector3(...ps[3]).sub(A)); n.normalize(); let ord = ps.map((_, i) => i);
    if (n.x * out[0] + n.y * out[1] + n.z * out[2] < 0) { ord = ord.reverse(); n.negate(); }
    for (let i = 1; i < ord.length - 1; i++) for (const k of [ord[0], ord[i], ord[i + 1]]) this.v(ps[k], ns ? ns[k] : [n.x, n.y, n.z], uvs[k][0], uvs[k][1], b, tint, layer, face);
  }
  tube(rings: Ring[], o: TubeOpts) {
    const seg = o.seg ?? 12, tint = o.tint ?? T.none, L = tex(o.tex), axis = o.axis ?? 'y'; const F = o.face ? tex(o.face) : 0; const th = (i: number) => -Math.PI / 2 + (i / seg) * Math.PI * 2; const pw = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
    const P = rings.map(r => Array.from({ length: seg + 1 }, (_, i): V3 => { const a = th(i), e = r.e ?? o.e ?? 2.4, s = pw(Math.sin(a), e), c = pw(Math.cos(a), e); return axis === 'y' ? [r.p[0] + s * r.r[0], r.p[1] + (r.tilt ?? 0) * c, r.p[2] + c * r.r[1]] : [r.p[0], r.p[1] + s * r.r[0], r.p[2] + c * r.r[1]]; }));
    const cen = (j: number) => rings[j].p; const acc = P.map(r => r.map(() => new THREE.Vector3()));
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = new THREE.Vector3(...P[j][i]), b = new THREE.Vector3(...P[j][i + 1]), c = new THREE.Vector3(...P[j + 1][i + 1]), d = new THREE.Vector3(...P[j + 1][i]); const n = c.clone().sub(a).cross(d.clone().sub(b)); const m = a.add(b).add(c).add(d).multiplyScalar(0.25), ce = new THREE.Vector3(...cen(j)).add(new THREE.Vector3(...cen(j + 1))).multiplyScalar(0.5); if (n.dot(m.sub(ce)) < 0) n.negate(); n.normalize(); for (const [y, x] of [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]]) { acc[y][x].add(n); if (x === 0) acc[y][seg].add(n); if (x === seg) acc[y][0].add(n); } }
    const yMax = Math.max(...rings.map(r => r.p[axis === 'y' ? 1 : 0])), yMin = Math.min(...rings.map(r => r.p[axis === 'y' ? 1 : 0])); const [v0, v1] = o.v ?? [0, 1];
    const uvOf = (j: number, i: number): [number, number] => { const p = P[j][i]; if (o.uv === 'planar') return [0.5 + p[0] / 0.94, (2.15 - p[1]) / 0.92]; const h = axis === 'y' ? (yMax - rings[j].p[1]) / (yMax - yMin || 1) : (Math.abs(p[0]) - Math.min(Math.abs(yMin), Math.abs(yMax))) / (yMax - yMin || 1); return [(i / seg) * (o.k ?? 1), v0 + (v1 - v0) * h]; };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
      const id: [number, number][] = [[j, i], [j, i + 1], [j + 1, i + 1], [j + 1, i]], ps = id.map(([y, x]) => P[y][x]), ns = o.flat ? null : id.map(([y, x]): V3 => { const n = acc[y][x].clone().normalize(); return [n.x, n.y, n.z]; }); const c0 = cen(j), c1 = cen(j + 1); const mid = ps.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4, a[2] + p[2] / 4] as V3, [0, 0, 0] as V3); const out: V3 = [mid[0] - (c0[0] + c1[0]) / 2, mid[1] - (c0[1] + c1[1]) / 2, mid[2] - (c0[2] + c1[2]) / 2]; if (axis === 'y' && Math.hypot(out[0], out[2]) < 1e-4) out[1] = 1;
      const b0 = rings[j].b ?? o.bone ?? this.bone, b1 = rings[j + 1].b ?? o.bone ?? this.bone; const isF = !!o.face && mid[2] - (c0[2] + c1[2]) / 2 > 0.16 && mid[1] > 1.22 && mid[1] < 2.16; const lay = isF ? F : L;
      const A = new THREE.Vector3(...ps[0]), B = new THREE.Vector3(...ps[1]), C = new THREE.Vector3(...ps[2]), Dv = new THREE.Vector3(...ps[3]); const n = C.clone().sub(A).cross(Dv.sub(B)).normalize(); let ord = [0, 1, 2, 3]; if (n.x * out[0] + n.y * out[1] + n.z * out[2] < 0) { ord = [3, 2, 1, 0]; n.negate(); }
      for (const t of [[0, 1, 2], [0, 2, 3]]) for (const q of t) { const k = ord[q]; const [y, x] = id[k]; const uvv = uvOf(y, x === 0 && i === seg - 1 ? seg : x); this.v(ps[k], ns ? ns[k] : [n.x, n.y, n.z], uvv[0], uvv[1], k < 2 ? b0 : b1, tint, lay, isF ? 1 : 0); }
    }
    const cap = (j: number, dir: number) => { const c = rings[j], b = c.b ?? o.bone ?? this.bone; const out: V3 = axis === 'y' ? [0, dir, 0] : [dir, 0, 0]; for (let i = 0; i < seg; i++) this.poly([c.p, P[j][i], P[j][i + 1]], [[0.5, 0.5], [0.4, 0.4], [0.6, 0.4]], null, out, b, tint, L); };
    const up = rings[rings.length - 1].p[axis === 'y' ? 1 : 0] > rings[0].p[axis === 'y' ? 1 : 0] ? 1 : -1; if (o.cap0) cap(0, -up); if (o.cap1) cap(rings.length - 1, up); return this;
  }
  /** Box with optional taper of the far (+y or +z) end and rotation around z then x. */
  box(c: V3, s: V3, o: { tex?: string; tint?: number; bone?: Bone; top?: number; rot?: V3; front?: string; back?: string; bevel?: number } = {}) {
    const h: V3 = [s[0] / 2, s[1] / 2, s[2] / 2], k = o.top ?? 1, R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))); const pt = (x: number, y: number, z: number): V3 => { const f = y > 0 ? k : 1, v = new THREE.Vector3(x * h[0] * f, y * h[1], z * h[2] * f).applyMatrix4(R); return [v.x + c[0], v.y + c[1], v.z + c[2]]; }; const L = tex(o.tex ?? 'white'), tint = o.tint ?? T.none, b = o.bone ?? this.bone; const uv: [number, number][] = [[0, 1], [1, 1], [1, 0], [0, 0]];
    const f = (a: V3[], n: V3, l = L) => { const v = new THREE.Vector3(...n).applyMatrix4(R); this.poly(a, uv, null, [v.x, v.y, v.z], b, tint, l); };
    f([pt(-1, -1, 1), pt(1, -1, 1), pt(1, 1, 1), pt(-1, 1, 1)], [0, 0, 1], o.front ? tex(o.front) : L); f([pt(1, -1, -1), pt(-1, -1, -1), pt(-1, 1, -1), pt(1, 1, -1)], [0, 0, -1], o.back ? tex(o.back) : L);
    f([pt(1, -1, 1), pt(1, -1, -1), pt(1, 1, -1), pt(1, 1, 1)], [1, 0, 0]); f([pt(-1, -1, -1), pt(-1, -1, 1), pt(-1, 1, 1), pt(-1, 1, -1)], [-1, 0, 0]); f([pt(-1, 1, 1), pt(1, 1, 1), pt(1, 1, -1), pt(-1, 1, -1)], [0, 1, 0]); f([pt(-1, -1, -1), pt(1, -1, -1), pt(1, -1, 1), pt(-1, -1, 1)], [0, -1, 0]); return this;
  }
  ball(c: V3, r: V3, o: { tex?: string; tint?: number; bone?: Bone; seg?: number; rings?: number; y0?: number; y1?: number; e?: number; k?: number } = {}) {
    const n = o.rings ?? 5, a0 = Math.asin(o.y0 ?? -1), a1 = Math.asin(o.y1 ?? 1); const rs: Ring[] = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; const q = Math.max(0.02, Math.cos(a)); rs.push({ p: [c[0], c[1] + Math.sin(a) * r[1], c[2]], r: [r[0] * q, r[2] * q] }); }
    return this.tube(rs, { seg: o.seg ?? 10, tex: o.tex ?? 'white', tint: o.tint, bone: o.bone, e: o.e ?? 2, k: o.k });
  }
  build(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry(); const f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); f('position', this.pos, 3); f('normal', this.nor, 3); f('uv', this.uv, 2); f('aSkin', this.skin, 4); f('aLayer', this.lay, 1); f('aFace', this.fc, 1);
    // Smoothed normals for the outline shell
    const map = new Map<string, THREE.Vector3>(), key = (i: number) => `${Math.round(this.pos[i] * 400)},${Math.round(this.pos[i + 1] * 400)},${Math.round(this.pos[i + 2] * 400)}`; for (let i = 0; i < this.pos.length; i += 3) { const k = key(i); let v = map.get(k); if (!v) map.set(k, (v = new THREE.Vector3())); v.x += this.nor[i]; v.y += this.nor[i + 1]; v.z += this.nor[i + 2]; }
    const sm: number[] = []; for (let i = 0; i < this.pos.length; i += 3) { const v = map.get(key(i))!.clone().normalize(); sm.push(v.x, v.y, v.z); } f('aSm', sm, 3); return g;
  }
}
