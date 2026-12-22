import * as THREE from 'three';
import type { CityOut, P2 } from './buildings';
import { clamp } from '../core/math';

/** Tests a point against a convex or concave polygon. */
export function inPoly(p: P2[], x: number, z: number) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

/**
 * Bakes every lamp, shop window and sign into one top-down colour map (2 texels per metre).
 * RGB = light, A = height of the surface the light belongs to, so street lamps do not light roofs and the other way round.
 */
export function paintLightmap(out: CityOut, groundY: (x: number, z: number) => number, shrink: (p: P2[]) => P2[], R = { x0: -156, z0: -166, x1: 156, z1: 222 }, res = 2) {
  const W = Math.round((R.x1 - R.x0) * res), H = Math.round((R.z1 - R.z0) * res); const base = new Float32Array(W * H), acc = new Float32Array(W * H * 3);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) base[j * W + i] = groundY(R.x0 + (i + 0.5) / res, R.z0 + (j + 0.5) / res);
  for (const q of out.roofs) { const p = shrink(q.poly); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const a = clamp(Math.floor((x0 - R.x0) * res), 0, W - 1), b = clamp(Math.ceil((x1 - R.x0) * res), 0, W - 1), c = clamp(Math.floor((z0 - R.z0) * res), 0, H - 1), d = clamp(Math.ceil((z1 - R.z0) * res), 0, H - 1); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (inPoly(p, R.x0 + (i + 0.5) / res, R.z0 + (j + 0.5) / res)) base[j * W + i] = q.y; }
  for (const l of out.lights) { const cx = (l.x - R.x0) * res, cz = (l.z - R.z0) * res, r = l.r * res; for (let j = Math.max(0, Math.floor(cz - r)); j <= Math.min(H - 1, cz + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(W - 1, cx + r); i++) { const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / r; if (d >= 1) continue; const k = j * W + i; if (Math.abs(base[k] - l.y) > 3.6) continue; const f = (1 - d) * (1 - d) * (1 + 0.6 * d) * l.k; acc[k * 3] += l.c[0] * f; acc[k * 3 + 1] += l.c[1] * f; acc[k * 3 + 2] += l.c[2] * f; } }
  const px = new Uint8Array(W * H * 4); for (let k = 0; k < W * H; k++) { for (let c = 0; c < 3; c++) { const v = acc[k * 3 + c]; px[k * 4 + c] = 255 * clamp(v / (1 + v * 0.28), 0, 1); } px[k * 4 + 3] = clamp(Math.round((Math.max(0, base[k]) / 64) * 255), 0, 255); }
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, rect: [R.x0, R.z0, 1 / (R.x1 - R.x0), 1 / (R.z1 - R.z0)] as [number, number, number, number] };
}
