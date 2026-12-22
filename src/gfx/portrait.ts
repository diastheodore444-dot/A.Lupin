import * as THREE from 'three';
import { engine } from '../core/engine';
import { CharSystem, Character } from './chars';
import { shared } from './worldmat';
import { CAST, type CastId } from '../story/cast';

let S: { scene: THREE.Scene; cam: THREE.PerspectiveCamera; sys: CharSystem; rt: THREE.WebGLRenderTarget } | null = null; const cache = new Map<string, HTMLCanvasElement>(); const N = 96;
/** Small rendered head-and-shoulders picture of a character with a given expression. */
export function portraitOf(parts: string[], tints: Record<string, number>, face = 0, bg = 0x4a3aa0): HTMLCanvasElement {
  const id = parts.join() + JSON.stringify(tints) + face + bg; const hit = cache.get(id); if (hit) return hit;
  if (!S) { const scene = new THREE.Scene(), sys = new CharSystem(), k = new THREE.DirectionalLight(0xfff0d8, 2.4); k.position.set(2, 3, 4); scene.add(new THREE.HemisphereLight(0xb8c4ff, 0x7a5a88, 2.1), k, sys.group); S = { scene, sys, cam: new THREE.PerspectiveCamera(24, 1, 0.1, 20), rt: new THREE.WebGLRenderTarget(N, N, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter }) }; }
  const { scene, cam, sys, rt } = S; sys.clear(); const c = new Character(parts, tints); c.always = true; c.yaw = 0.32; c.face = face; c.play('Idle', { fade: 0, at: 0.5, speed: 0 }); sys.add(c); cam.position.set(0, 1.5, 3.9); cam.lookAt(0, 1.42, 0); cam.updateMatrixWorld(); sys.update(0.01, cam);
  const r = engine.renderer, old = r.getRenderTarget(), cc = new THREE.Color(); r.getClearColor(cc); const ca = r.getClearAlpha(), lk = shared.uLightK.value.x; shared.uLightK.value.x = 0; r.setRenderTarget(rt); r.setClearColor(bg, 1); r.clear(); r.render(scene, cam); const px = new Uint8Array(N * N * 4); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(old); r.setClearColor(cc, ca); shared.uLightK.value.x = lk;
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d')!, im = g.createImageData(N, N), enc = (v: number) => 255 * Math.pow(v / 255, 1 / 2.2); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = ((N - 1 - y) * N + x) * 4, o = (y * N + x) * 4; im.data[o] = enc(px[a]); im.data[o + 1] = enc(px[a + 1]); im.data[o + 2] = enc(px[a + 2]); im.data[o + 3] = 255; } g.putImageData(im, 0, 0); cache.set(id, cv); return cv;
}
export function portrait(id: CastId, face = 0, bg?: number) { const r = CAST[id]; return portraitOf(r.parts, r.tints, face, bg ?? (id === 'ganimard' ? 0x2a4a8a : id === 'sholmes' || id === 'wilson' ? 0x2a6a4a : 0x4a3aa0)); }
