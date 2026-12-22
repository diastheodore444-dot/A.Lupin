import { device } from '../core/device';
import * as THREE from 'three';
import { shared } from './worldmat';
import { clamp } from '../core/math';

export interface Lamp { x: number; z: number; r: number; c: number; k?: number }
export interface IRect { x0: number; z0: number; x1: number; z1: number }
/** Top-down light map for rooms. `sees` keeps lamp light from leaking through walls. */
export function bakeInterior(lamps: Lamp[], R: IRect, res: number, height: (x: number, z: number) => number, sees?: (ax: number, az: number, bx: number, bz: number) => boolean) {
  const W = Math.round((R.x1 - R.x0) * res), H = Math.round((R.z1 - R.z0) * res), acc = new Float32Array(W * H * 3), col = new THREE.Color();
  for (const l of lamps) { col.set(l.c); const k0 = l.k ?? 1, cx = (l.x - R.x0) * res, cz = (l.z - R.z0) * res, r = l.r * res; for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(H - 1, cz + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(W - 1, cx + r); i++) { const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / r; if (d >= 1) continue; if (sees && !sees(l.x, l.z, R.x0 + (i + 0.5) / res, R.z0 + (j + 0.5) / res)) continue; const f = (1 - d) * (1 - d) * (1 + 0.8 * d) * k0, o = (j * W + i) * 3; acc[o] += col.r * f; acc[o + 1] += col.g * f; acc[o + 2] += col.b * f; } }
  const px = new Uint8Array(W * H * 4); for (let k = 0; k < W * H; k++) { for (let c = 0; c < 3; c++) { const v = acc[k * 3 + c]; px[k * 4 + c] = 255 * clamp(v / (1 + v * 0.28), 0, 1); } const x = R.x0 + ((k % W) + 0.5) / res, z = R.z0 + (Math.floor(k / W) + 0.5) / res; px[k * 4 + 3] = clamp(Math.round((Math.max(0, height(x, z)) / 64) * 255), 0, 255); }
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; return { tex, rect: [R.x0, R.z0, 1 / (R.x1 - R.x0), 1 / (R.z1 - R.z0)] as [number, number, number, number] };
}
export interface IndoorOpts { sky?: number; ground?: number; hk?: number; sun?: number; sk?: number; span?: number; bg?: number; dir?: [number, number, number] }
/** Ambient, one shadow light and the baked lamps of an indoor scene. */
export class Indoor {
  hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; light: ReturnType<typeof bakeInterior> | null = null; private d: [number, number, number];
  constructor(scene: THREE.Scene, o: IndoorOpts = {}) {
    this.hemi = new THREE.HemisphereLight(o.sky ?? 0x8f9cff, o.ground ?? 0x5a4478, o.hk ?? 0.95); this.sun = new THREE.DirectionalLight(o.sun ?? 0xffe0c0, o.sk ?? 0.9); this.d = o.dir ?? [-7, 22, 9]; this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(device.mobile ? 1024 : 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.04; const s = o.span ?? 16, c = this.sun.shadow.camera; c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = 60; scene.background = new THREE.Color(o.bg ?? 0x140c2a); scene.add(this.hemi, this.sun, this.sun.target);
  }
  use(k = 1, fall = 0.13) { shared.uWet.value = shared.uSnow.value = 0; if (this.light) { shared.uLight.value = this.light.tex; shared.uLightRect.value.set(...this.light.rect); } shared.uLightK.value.set(k, fall); shared.uEmis.value = 1; shared.uCut.value.w = 0; shared.uFocus.value = 0; }
  follow(x: number, y: number, z: number) { const X = Math.round(x * 4) / 4, Y = Math.round(y * 2) / 2, Z = Math.round(z * 4) / 4; this.sun.target.position.set(X, Y, Z); this.sun.position.set(X + this.d[0], Y + this.d[1], Z + this.d[2]); }
  dispose() { this.light?.tex.dispose(); }
}
