import * as THREE from 'three';
import { Post } from '../gfx/post';
import { initTextures, shared } from '../gfx/worldmat';
import { device } from './device';
import { input } from './input';
import { clamp, damp, rng } from './math';

export interface GameScene { /** Which thumb buttons the mobile version shows. */ touch?: 'street' | 'heist' | 'roof' | 'car' | 'balloon' | 'hideout'; scene: THREE.Scene; camera: THREE.PerspectiveCamera; enter?(): void; exit?(): void; update(dt: number, raw: number): void; dispose?(): void }

/** Frees what finished things left on the graphics card. Shared pieces are simply uploaded again when they are next needed. */
export function release(...roots: THREE.Object3D[]) { for (const r of roots) r.traverse(o => { const m = o as THREE.InstancedMesh; m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); const l = o as THREE.DirectionalLight; if (l.isLight) { l.shadow?.dispose(); if (l.shadow?.map) l.shadow.map = null; } }); }
class Engine {
  renderer!: THREE.WebGLRenderer; post!: Post; canvas!: HTMLCanvasElement; current: GameScene | null = null; time = 0; frame = 0; paused = false;
  timeScale = 1; private slow = 0; private slowTo = 1; private stop = 0; private shakeAmt = 0; private last = 0; private irisTarget = 1; irisSpeed = 2.4; private irisCb: (() => void) | null = null;
  /** Target internal height in pixels; lower = chunkier. */
  resH = 1080; shadows = true; fps = 60; onFrame: ((dt: number, raw: number) => void)[] = []; private flashT = 0; private flashD = 0.3; private flashA = 0; manual = false; autoQuality = true; private snapCb: ((url: string) => void) | null = null; private lowT = 0; private low = 0;
  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas; this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.autoClear = false; this.post = new Post(); initTextures(this.renderer);
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 3); const crisp = this.resH >= 600 || device.mobile, k = crisp ? Math.max(1, (h * dpr) / this.resH) : Math.max(1, Math.round((h * dpr) / this.resH)); this.post.samples = this.resH >= 1000 && !this.low ? 4 : 0; this.post.u.uInk.value = crisp ? 1 : 0.55; this.post.u.uTone.value = crisp ? 1 : 0; this.canvas.style.imageRendering = crisp ? 'auto' : 'pixelated'; const W = Math.max(320, Math.ceil((w * dpr) / k)), H = Math.max(180, Math.ceil((h * dpr) / k)); this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.canvas.style.width = (W * k) / dpr + 'px'; this.canvas.style.height = (H * k) / dpr + 'px'; this.post.setSize(W, H); if (this.current) { this.current.camera.aspect = W / H; this.current.camera.updateProjectionMatrix(); } }
  get aspect() { return this.canvas.width / this.canvas.height; }
  setScene(s: GameScene | null) { const old = this.current; old?.exit?.(); if (old && old !== s && !old.scene.userData.keep) release(old.scene); this.current = s; this.timeScale = 1; this.slow = 0; this.shakeAmt = 0; this.post.u.uDanger.value = 0; this.post.u.uSpeed.value = 0; this.post.u.uFocus.value = 0; this.post.u.uGrey.value = 0; this.post.u.uHurt.value = 0; if (s) { s.camera.aspect = this.aspect; s.camera.updateProjectionMatrix(); s.enter?.(); } }
  start() { this.last = performance.now(); const loop = (t: number) => { requestAnimationFrame(loop); if (this.manual || (device.mobile && t - this.last < 10)) return; const raw = clamp((t - this.last) / 1000, 0, 0.1); this.last = t; this.step(raw); }; requestAnimationFrame(loop); }
  /** Advances and draws one frame. Tests call this directly. */
  step(raw: number, draw = true) {
    this.frame++; this.fps = damp(this.fps, 1 / Math.max(raw, 1e-3), 1.5, raw); input.update(raw); let ts = this.timeScale; if (this.slow > 0) { this.slow -= raw; ts *= this.slowTo; } if (this.stop > 0) { this.stop -= raw; ts = 0; } const dt = this.paused ? 0 : Math.min(raw, 1 / 20) * ts; this.time += dt; shared.uTime.value = this.time; this.post.u.uTime.value += raw;
    const u = this.post.u; if (u.uIris.value !== this.irisTarget) { const d = this.irisTarget - u.uIris.value; const s = raw * this.irisSpeed; if (Math.abs(d) <= s) { u.uIris.value = this.irisTarget; const cb = this.irisCb; this.irisCb = null; cb?.(); } else u.uIris.value += Math.sign(d) * s; }
    if (this.flashT > 0) { this.flashT -= raw; u.uFlash.value.w = this.flashA * clamp(this.flashT / this.flashD, 0, 1); } this.shakeAmt = damp(this.shakeAmt, 0, 7, raw);
    for (const f of this.onFrame) f(dt, raw); const s = this.current; if (s) { s.update(dt, raw); if (draw) { const c = s.camera, k = this.shakeAmt; let px = 0, py = 0, rz = 0; if (k > 0.001) { px = (rng.next() - 0.5) * k; py = (rng.next() - 0.5) * k; rz = (rng.next() - 0.5) * k * 0.05; c.translateX(px); c.translateY(py); c.rotateZ(rz); } c.updateMatrixWorld(); this.renderer.shadowMap.enabled = this.shadows; this.post.render(this.renderer, s.scene, c); if (this.snapCb) { const f = this.snapCb; this.snapCb = null; f(this.press()); } if (k > 0.001) { c.rotateZ(-rz); c.translateY(-py); c.translateX(-px); } } }
    input.endFrame();
    if (this.autoQuality && !this.manual && !this.paused && document.visibilityState === 'visible' && !this.pace(raw)) { this.lowT = this.fps < 38 ? this.lowT + raw : Math.max(0, this.lowT - raw * 2); if (this.lowT > 4) { this.lowT = 0; this.low++; if (this.low === 1 && this.resH >= 1000) this.resize(); else if (this.shadows && this.resH <= 720) { this.shadows = false; s?.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; }); } else if (this.resH > 300) { this.resH = Math.max(300, this.resH - 180); this.resize(); } } }
  }
  /** Phones: make the picture coarser while that really helps, and take the step back when it did not (a battery saver that holds every game at 30, for example). */
  private trial = 0; private fps0 = 0; private res0 = 0;
  private pace(raw: number) {
    if (!device.mobile) return false; if (this.trial > 0) { this.trial -= raw; if (this.trial <= 0 && this.fps < this.fps0 * 1.1) { this.resH = this.res0; this.resize(); this.autoQuality = false; } return true; }
    this.lowT = this.fps < 45 ? this.lowT + raw : Math.max(0, this.lowT - raw * 2); if (this.lowT < 2.5) return true; this.lowT = 0;
    if (this.resH > 420) { this.fps0 = this.fps; this.res0 = this.resH; this.resH = Math.max(420, Math.round(this.resH * 0.8)); this.resize(); this.trial = 3; } else if (this.shadows) { this.shadows = false; this.current?.scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; }); } return true;
  }
  /** Newspaper-style grey photograph of the next frame. */
  photo(cb: (url: string) => void) { this.snapCb = cb; }
  private press() { const c = document.createElement('canvas'); c.width = 288; c.height = 162; const g = c.getContext('2d')!; g.imageSmoothingEnabled = true; const W = this.canvas.width, H = this.canvas.height, w = Math.min(W, (H * 16) / 9), h = (w * 9) / 16; g.drawImage(this.canvas, (W - w) / 2, (H - h) / 2, w, h, 0, 0, 288, 162); const im = g.getImageData(0, 0, 288, 162), d = im.data, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let i = 0; i < d.length; i += 4) { const n = i / 4, x = n % 288, y = Math.floor(n / 288); let v = (d[i] * 0.35 + d[i + 1] * 0.5 + d[i + 2] * 0.15) / 255; v = Math.min(1, Math.max(0, (v - 0.04) * 1.45)); v = Math.floor(v * 5 + (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16) / 5; d[i] = 42 + v * 196; d[i + 1] = 34 + v * 194; d[i + 2] = 48 + v * 156; } g.putImageData(im, 0, 0); return c.toDataURL('image/png'); }
  shake(a: number) { this.shakeAmt = Math.min(1.2, Math.max(this.shakeAmt, a)); }
  hitstop(sec: number) { this.stop = Math.max(this.stop, sec); }
  slowmo(scale: number, sec: number) { this.slowTo = scale; this.slow = sec; }
  flash(color: number, a = 0.6, d = 0.3) { const c = new THREE.Color(color).convertLinearToSRGB(); this.post.u.uFlash.value.set(c.r, c.g, c.b, a); this.flashA = a; this.flashT = this.flashD = d; }
  /** Cartoon circle wipe. */
  irisOut(cb?: () => void, speed = 2.6) { this.irisSpeed = speed; this.irisTarget = 0; this.irisCb = cb ?? null; if (this.post.u.uIris.value === 0) { this.irisCb = null; cb?.(); } }
  irisIn(cb?: () => void, speed = 2.2) { this.irisSpeed = speed; this.irisTarget = 1; this.irisCb = cb ?? null; }
  async swap(make: () => GameScene | Promise<GameScene>) { await new Promise<void>(r => this.irisOut(r)); this.setScene(null); const s = await make(); this.setScene(s); this.irisIn(); return s; }
}
export const engine = new Engine();
