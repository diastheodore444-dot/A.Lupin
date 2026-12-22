import * as THREE from 'three';
import { tex } from './textures';
import { worldMat } from './worldmat';
import { TAU } from '../core/math';

export type V3 = [number, number, number];
export type TexSpec = string | { side?: string; top?: string; bottom?: string; front?: string; back?: string; left?: string; right?: string };
export interface FaceOpts { tint?: number; emis?: number; uv?: [number, number, number, number]; scale?: number; solid?: boolean; fit?: boolean; double?: boolean; noTop?: boolean; noBottom?: boolean; vis?: boolean; noise?: number }

class Grow {
  n = 0; q = 0; pos = new Float32Array(3072); nor = new Int8Array(4096); uv = new Float32Array(2048); lay = new Uint16Array(1024); col = new Uint8Array(4096); emi = new Uint8Array(1024); idx: Uint32Array = new Uint32Array(1536); ni = 0;
  private g<T extends Float32Array | Int8Array | Uint8Array | Uint16Array | Uint32Array>(a: T, need: number): T { if (need <= a.length) return a; const b = new (a.constructor as new (n: number) => T)(Math.max(need, a.length * 2)); b.set(a as never); return b; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, layer: number, c: number, em: number) {
    const n = this.n++; this.pos = this.g(this.pos, n * 3 + 3); this.nor = this.g(this.nor, n * 4 + 4); this.uv = this.g(this.uv, n * 2 + 2); this.lay = this.g(this.lay, n + 1); this.col = this.g(this.col, n * 4 + 4); this.emi = this.g(this.emi, n + 1);
    this.pos[n * 3] = x; this.pos[n * 3 + 1] = y; this.pos[n * 3 + 2] = z; this.nor[n * 4] = nx * 127; this.nor[n * 4 + 1] = ny * 127; this.nor[n * 4 + 2] = nz * 127; this.uv[n * 2] = u; this.uv[n * 2 + 1] = v; this.lay[n] = layer;
    this.col[n * 4] = c >> 16; this.col[n * 4 + 1] = (c >> 8) & 255; this.col[n * 4 + 2] = c & 255; this.col[n * 4 + 3] = 255; this.emi[n] = Math.min(255, em * 127); return n;
  }
  tri(a: number, b: number, c: number) { this.idx = this.g(this.idx, this.ni + 3); this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aLayer', new THREE.BufferAttribute(this.lay.slice(0, n), 1)); g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true)); g.setAttribute('aEmis', new THREE.BufferAttribute(new Float32Array(this.emi.slice(0, n)).map(v => v / 127), 1));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.idx.slice(0, this.ni) : new Uint16Array(this.idx.slice(0, this.ni)), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3();
/** Collects textured faces into a few big static meshes, plus collision triangles for the solid ones. */
export class MeshBuilder {
  chunks = new Map<string, Grow>(); solidTris: number[] = [];
  m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = [];
  /** Defaults applied to every face until changed. */
  tint = 0xffffff; emis = 1; solid = false; visible = true; scale = 2; group = '';
  constructor(public cell = 48) {}

  at(x: number, y: number, z: number, ry: number, fn: () => void, s = 1) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); if (s !== 1) this.m.multiply(new THREE.Matrix4().makeScale(s, s, s)); fn(); this.m.copy(this.stack.pop()!); }
  xf(mat: THREE.Matrix4, fn: () => void) { this.stack.push(this.m.clone()); this.m.multiply(mat); fn(); this.m.copy(this.stack.pop()!); }
  asSolid(fn: () => void) { const s = this.solid; this.solid = true; fn(); this.solid = s; }
  private chunk(x: number, z: number) { const k = this.group + (this.cell ? Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell) : ''); let g = this.chunks.get(k); if (!g) this.chunks.set(k, (g = new Grow())); return g; }

  /** Quad seen from its front: bottom-left, bottom-right, top-right, top-left. */
  quad(p0: V3, p1: V3, p2: V3, p3: V3, t: string, o: FaceOpts = {}) {
    _a.set(...p0).applyMatrix4(this.m); _b.set(...p1).applyMatrix4(this.m); _c.set(...p2).applyMatrix4(this.m); _d.set(...p3).applyMatrix4(this.m);
    _n.copy(_c).sub(_a).cross(_f.copy(_d).sub(_b)).normalize();
    if (o.solid ?? this.solid) this.solidTris.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, _c.x, _c.y, _c.z, _a.x, _a.y, _a.z, _c.x, _c.y, _c.z, _d.x, _d.y, _d.z);
    if (!(o.vis ?? this.visible)) return;
    const g = this.chunk((_a.x + _c.x) / 2, (_a.z + _c.z) / 2), L = tex(t), c = o.tint ?? this.tint, em = o.emis ?? this.emis;
    let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
    if (o.uv) [u0, v0, u1, v1] = o.uv; else if (!o.fit) { const s = o.scale ?? this.scale; u1 = _a.distanceTo(_b) / s; v1 = _a.distanceTo(_d) / s; }
    const i0 = g.vert(_a.x, _a.y, _a.z, _n.x, _n.y, _n.z, u0, v1, L, c, em), i1 = g.vert(_b.x, _b.y, _b.z, _n.x, _n.y, _n.z, u1, v1, L, c, em), i2 = g.vert(_c.x, _c.y, _c.z, _n.x, _n.y, _n.z, u1, v0, L, c, em), i3 = g.vert(_d.x, _d.y, _d.z, _n.x, _n.y, _n.z, u0, v0, L, c, em);
    g.tri(i0, i1, i2); g.tri(i0, i2, i3);
    if (o.double) this.quad(p1, p0, p3, p2, t, { ...o, double: false, solid: false });
  }
  tri(p0: V3, p1: V3, p2: V3, t: string, o: FaceOpts = {}) {
    _a.set(...p0).applyMatrix4(this.m); _b.set(...p1).applyMatrix4(this.m); _c.set(...p2).applyMatrix4(this.m); _n.copy(_b).sub(_a).cross(_e.copy(_c).sub(_a)).normalize();
    if (o.solid ?? this.solid) this.solidTris.push(_a.x, _a.y, _a.z, _b.x, _b.y, _b.z, _c.x, _c.y, _c.z);
    if (!(o.vis ?? this.visible)) return;
    const g = this.chunk((_a.x + _b.x) / 2, (_a.z + _b.z) / 2), L = tex(t), c = o.tint ?? this.tint, em = o.emis ?? this.emis, s = o.scale ?? this.scale;
    const w = o.fit ? 1 : _a.distanceTo(_b) / s, h = o.fit ? 1 : _c.distanceTo(_e.copy(_a).add(_b).multiplyScalar(0.5)) / s;
    const i0 = g.vert(_a.x, _a.y, _a.z, _n.x, _n.y, _n.z, 0, h, L, c, em), i1 = g.vert(_b.x, _b.y, _b.z, _n.x, _n.y, _n.z, w, h, L, c, em), i2 = g.vert(_c.x, _c.y, _c.z, _n.x, _n.y, _n.z, w / 2, 0, L, c, em); g.tri(i0, i1, i2);
    if (o.double) this.tri(p1, p0, p2, t, { ...o, double: false, solid: false });
  }
  /** Box standing on y, centred on x/z. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, t: TexSpec, o: FaceOpts = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h; const T = typeof t === 'string' ? { side: t } : t; const s = T.side ?? T.front ?? 'white', f = (k?: string) => k ?? s;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], f(T.front), o); this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], f(T.back), o);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], f(T.right), o); this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], f(T.left), o);
    if (!o.noTop) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], f(T.top), o); if (!o.noBottom) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], f(T.bottom ?? T.top), o);
  }
  /** Tapered prism/cylinder/cone. r1 = top radius. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, t: TexSpec, o: FaceOpts & { cap?: boolean; base?: boolean; rot?: number; wrap?: number } = {}) {
    const T = typeof t === 'string' ? { side: t } : t, side = T.side ?? 'white', y1 = y + h, rot = o.rot ?? Math.PI / seg; const s = o.scale ?? this.scale, circ = TAU * Math.max(r0, r1), uW = o.wrap ?? (o.fit ? 1 : Math.max(1, Math.round(circ / s))), vH = o.fit ? 1 : Math.hypot(h, r0 - r1) / s;
    for (let i = 0; i < seg; i++) {
      const a = rot + (i / seg) * TAU, b = rot + ((i + 1) / seg) * TAU, ca = Math.sin(a), sa = Math.cos(a), cb = Math.sin(b), sb = Math.cos(b); const uv: [number, number, number, number] = [(i / seg) * uW, 0, ((i + 1) / seg) * uW, vH];
      if (r1 <= 0.0001) this.tri([x + ca * r0, y, z + sa * r0], [x + cb * r0, y, z + sb * r0], [x, y1, z], side, o);
      else this.quad([x + ca * r0, y, z + sa * r0], [x + cb * r0, y, z + sb * r0], [x + cb * r1, y1, z + sb * r1], [x + ca * r1, y1, z + sa * r1], side, { ...o, uv });
      if (o.cap !== false && r1 > 0.0001) this.tri([x + ca * r1, y1, z + sa * r1], [x + cb * r1, y1, z + sb * r1], [x, y1, z], T.top ?? side, o);
      if (o.base) this.tri([x + cb * r0, y, z + sb * r0], [x + ca * r0, y, z + sa * r0], [x, y, z], T.bottom ?? side, o);
    }
  }
  /** Low-poly ellipsoid. v0..v1 select a band (0 = bottom pole, 1 = top pole). */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, seg: number, rings: number, t: string, o: FaceOpts & { v0?: number; v1?: number } = {}) {
    const v0 = o.v0 ?? 0, v1 = o.v1 ?? 1; const P = (i: number, j: number): V3 => { const a = (i / seg) * TAU, p = -Math.PI / 2 + (v0 + (v1 - v0) * (j / rings)) * Math.PI; return [x + Math.sin(a) * Math.cos(p) * rx, y + Math.sin(p) * ry, z + Math.cos(a) * Math.cos(p) * rz]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (j === 0 && v0 === 0) this.tri(d, a, c, t, o); else if (j === rings - 1 && v1 === 1) this.tri(a, b, c, t, o); else this.quad(a, b, c, d, t, o); }
  }
  /** Convex polygon (counter-clockwise seen from above) as a flat floor with world-aligned texture. */
  floor(pts: [number, number][], y: number, t: string, o: FaceOpts = {}) {
    const s = o.scale ?? this.scale; if (o.solid ?? this.solid) for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { _a.set(p[0], y, p[1]).applyMatrix4(this.m); this.solidTris.push(_a.x, _a.y, _a.z); }
    if (!(o.vis ?? this.visible)) return; let cx = 0, cz = 0; for (const p of pts) { cx += p[0] / pts.length; cz += p[1] / pts.length; } _b.set(cx, y, cz).applyMatrix4(this.m);
    const g = this.chunk(_b.x, _b.z), L = tex(t); const ids = pts.map(p => { _a.set(p[0], y, p[1]).applyMatrix4(this.m); return g.vert(_a.x, _a.y, _a.z, 0, 1, 0, p[0] / s, p[1] / s, L, o.tint ?? this.tint, o.emis ?? this.emis); }); for (let i = 1; i < ids.length - 1; i++) g.tri(ids[0], ids[i], ids[i + 1]);
  }
  /** Flat rectangle on the ground, split so big areas stay in their chunk. */
  rect(x0: number, z0: number, x1: number, z1: number, y: number, t: string, o: FaceOpts = {}, max = 24) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / max)), nz = Math.max(1, Math.ceil((z1 - z0) / max));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * j) / nz, d = z0 + ((z1 - z0) * (j + 1)) / nz; this.floor([[a, d], [b, d], [b, c], [a, c]], y, t, o); }
  }
  /** Square beam between two points. */
  beam(p: V3, q: V3, w: number, t: string, o: FaceOpts = {}, h = w) {
    const P = new THREE.Vector3(...p), Q = new THREE.Vector3(...q), L = P.distanceTo(Q), M = new THREE.Matrix4(), dir = Q.clone().sub(P).normalize(); const up = Math.abs(dir.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const x = new THREE.Vector3().crossVectors(up, dir).normalize(), y = new THREE.Vector3().crossVectors(dir, x);
    M.makeBasis(x, y, dir).setPosition(P); this.xf(M, () => this.box(0, -h / 2, L / 2, w, h, L, t, o));
  }
  /** Builds the visible meshes. */
  build(mat: THREE.Material | ((group: string) => THREE.Material) = worldMat(), cast = true): THREE.Group {
    const g = new THREE.Group(); for (const [k, c] of this.chunks) { if (!c.n) continue; const mesh = new THREE.Mesh(c.geometry(), typeof mat === 'function' ? mat(k.replace(/[-\d,]+$/, '')) : mat); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; g.add(mesh); } return g;
  }
  geometry(): THREE.BufferGeometry { this.cell = 0; const c = [...this.chunks.values()][0]; return c ? c.geometry() : new THREE.BufferGeometry(); }
  get quads() { let n = 0; for (const c of this.chunks.values()) n += c.ni / 3; return n; }
}
/** Convenience: build one small mesh geometry (props, pickups). */
export function propGeometry(fn: (b: MeshBuilder) => void): THREE.BufferGeometry { const b = new MeshBuilder(0); fn(b); return b.geometry(); }
