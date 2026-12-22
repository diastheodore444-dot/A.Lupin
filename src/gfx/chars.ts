import * as THREE from 'three';
import { shared, GLSL_BEND, GLSL_LIGHT_PARS } from './worldmat';
import { SkinBuilder } from './skin';
import { partDefs } from './parts';
import { BIND, BONE, INV, MASK_ARMR, MASK_UPPER, NB, Pose, blendPose, clips, sampleClip, solve, type Clip } from './rig';
import { clamp, clamp01, damp, lerp, rng } from '../core/math';
import { FACE } from './textures';

export const CHAR_SCALE = 0.82;
const MAX = 256, ROW = NB * 3 + 8;
const VERT_PARS = /* glsl */`
attribute vec4 aSkin; attribute float aLayer; attribute float aFace; attribute float iSlot; attribute vec3 aSm; uniform sampler2D uChar;
mat4 bn(float b, int s){ int i = int(b + .5) * 3; vec4 a = texelFetch(uChar, ivec2(i, s), 0), c = texelFetch(uChar, ivec2(i + 1, s), 0), d = texelFetch(uChar, ivec2(i + 2, s), 0); return mat4(a.x, c.x, d.x, 0., a.y, c.y, d.y, 0., a.z, c.z, d.z, 0., a.w, c.w, d.w, 1.); }
mat4 skinM(int s){ return bn(aSkin.x, s) * aSkin.z + bn(aSkin.y, s) * (1. - aSkin.z); }
vec4 info(int k, int s){ return texelFetch(uChar, ivec2(${NB * 3} + k, s), 0); }
`;

/** All animated people share one bone texture; each body part is a single instanced mesh. */
export class CharSystem {
  data = new Float32Array(MAX * ROW * 4); texture: THREE.DataTexture; uChar: { value: THREE.DataTexture };
  chars: Character[] = []; free: number[] = []; group = new THREE.Group();
  private parts = new Map<string, { mesh: THREE.Mesh; out: THREE.Mesh; slots: Float32Array; attr: THREE.InstancedBufferAttribute; geo: THREE.InstancedBufferGeometry; n: number }>();
  private mat: THREE.MeshLambertMaterial; private outMat: THREE.ShaderMaterial; private depth: THREE.MeshDepthMaterial; private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4(); private sph = new THREE.Sphere(new THREE.Vector3(), 1.7); private frame = 0;
  constructor() {
    for (let i = MAX - 1; i >= 0; i--) this.free.push(i);
    this.texture = new THREE.DataTexture(this.data, ROW, MAX, THREE.RGBAFormat, THREE.FloatType); this.texture.magFilter = this.texture.minFilter = THREE.NearestFilter; this.uChar = { value: this.texture };
    this.mat = new THREE.MeshLambertMaterial(); this.mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, shared, { uChar: this.uChar });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS} varying vec3 vTx; varying vec4 vTint; varying vec3 vWp; varying float vUp; varying vec4 vFx; varying vec4 vHi; varying vec3 vWn; ${GLSL_BEND}`)
        .replace('#include <beginnormal_vertex>', `int sl = int(iSlot + .5); mat4 sk = skinM(sl); vec3 objectNormal = normalize(mat3(sk) * normal);`)
        .replace('#include <begin_vertex>', `vec3 transformed = (sk * vec4(position, 1.)).xyz;`)
        .replace('#include <project_vertex>', `#include <project_vertex>
        mvPosition.xyz += mat3(viewMatrix) * bendAt(transformed.z); gl_Position = projectionMatrix * mvPosition;
        vWp = transformed; vUp = objectNormal.y; vWn = objectNormal; int ti = int(aSkin.w + .5); vec4 i0 = info(0, sl), i1 = info(1, sl), i2 = info(2, sl), i3 = info(3, sl);
        vTx = vec3(uv, aLayer + aFace * i0.w); vTint = vec4(ti > 4 ? vec3(1.) : info(ti, sl).rgb, 1.); vFx = vec4(i1.w, i2.w, i3.w, 0.); vHi = info(5, sl);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2DArray uTex; uniform float uEmis, uTime, uFocus; varying vec3 vTx; varying vec4 vTint; varying vec3 vWp; varying float vUp; varying vec4 vFx; varying vec4 vHi; varying vec3 vWn;\n${GLSL_LIGHT_PARS}`)
        .replace('#include <map_fragment>', `if (vFx.z > .001 && vFx.z > bayer(gl_FragCoord.xy)) discard;
        vec4 tx = tile(uTex, vTx.xy, floor(vTx.z + .5)); if (tx.a < .3) discard; diffuseColor.rgb = tx.rgb * mix(vec3(1.), vTint.rgb, step(.9, tx.a));`)
        .replace('#include <emissivemap_fragment>', `float em = tx.a < .55 ? 1. : 0.; totalEmissiveRadiance += diffuseColor.rgb * em;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { float nl = max(0., dot(normal, directionalLights[0].direction)); reflectedLight.directDiffuse *= (smoothstep(.04, .1, nl) * .5 + smoothstep(.46, .54, nl) * .5) / max(nl, .22); }
        #endif
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (lampLight(vWp, max(0., vUp)) + spotLight(vWp, .6 + .4 * vUp) * .8);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * .2; float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6); reflectedLight.indirectDiffuse += rim * (vec3(.32, .42, .75) + vHi.rgb * vHi.w * .55);
        totalEmissiveRadiance += vHi.rgb * vHi.w * .035; totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.5), vFx.x);
        if (vFx.y > .001) { float ln = step(.5, fract(vWp.y * 9. - uTime * 2.)); totalEmissiveRadiance = vec3(.18, .55, 1.) * (.55 + .5 * rim + .35 * ln); diffuseColor.rgb *= 0.; reflectedLight.indirectDiffuse *= 0.; reflectedLight.directDiffuse *= 0.; }`);
    };
    this.depth = new THREE.MeshDepthMaterial(); this.depth.onBeforeCompile = s => { s.uniforms.uChar = this.uChar; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <begin_vertex>', `vec3 transformed = (skinM(int(iSlot + .5)) * vec4(position, 1.)).xyz;`); };
    this.outMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uChar: this.uChar, uBend: shared.uBend }, vertexShader: `${VERT_PARS} ${GLSL_BEND} varying vec3 vC; varying float vD; void main(){ int s = int(iSlot + .5); mat4 sk = skinM(s); vec4 hi = info(5, s), h2 = info(4, s); vec4 wp = sk * vec4(position, 1.); wp.xyz += bendAt(wp.z); vec4 v = viewMatrix * wp; vec3 n = normalize(mat3(viewMatrix) * mat3(sk) * aSm); float w = mix(.0032, .0075, clamp(hi.w, 0., 1.)) * clamp(-v.z, 2.5, 18.); v.xyz += n * w; vC = mix(vec3(.018, .014, .04), hi.rgb * 1.5, clamp(hi.w, 0., 1.)); vD = max(info(3, s).w, info(2, s).w > .001 ? 1. : 0.); gl_Position = projectionMatrix * v; }`, fragmentShader: `varying vec3 vC; varying float vD; void main(){ if (vD > .5) discard; gl_FragColor = vec4(vC, 1.); }` });
  }
  private getPart(name: string) {
    let p = this.parts.get(name); if (p) return p; const def = partDefs.get(name); if (!def) throw new Error('Unknown part ' + name); const b = new SkinBuilder(); def(b); const geo = b.build(); const slots = new Float32Array(MAX), attr = new THREE.InstancedBufferAttribute(slots, 1); attr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iSlot', attr); geo.instanceCount = 0;
    const mesh = new THREE.Mesh(geo, this.mat), out = new THREE.Mesh(geo, this.outMat); for (const m of [mesh, out]) { m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); } mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = this.depth; p = { mesh, out, slots, attr, geo, n: 0 }; this.parts.set(name, p); return p;
  }
  add(c: Character) { const s = this.free.pop(); if (s === undefined) throw new Error('Too many characters'); c.slot = s; c.sys = this; this.chars.push(c); return c; }
  remove(c: Character) { const i = this.chars.indexOf(c); if (i >= 0) { this.chars.splice(i, 1); this.free.push(c.slot); } }
  clear() { for (const c of [...this.chars]) this.remove(c); }
  /** For good: the scene is over. */
  dispose() { this.clear(); this.texture.dispose(); for (const p of this.parts.values()) p.geo.dispose(); }
  update(dt: number, cam: THREE.Camera) {
    this.frame++; cam.updateMatrixWorld(); this.pm.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pm); for (const p of this.parts.values()) p.n = 0;
    for (const c of this.chars) {
      if (!c.visible) { c.acc += dt; continue; } this.sph.center.set(c.x, c.y + 0.9, c.z); const d = this.sph.center.distanceTo(cam.position); this.sph.radius = 1.7 * (c.scale / CHAR_SCALE); const seen = this.frustum.intersectsSphere(this.sph) && d < c.maxDist; c.acc += dt; c.onScreen = seen; c.near = c.always ? 0 : clamp01((2.1 - d) / 0.9) * 0.9; if (!seen && !c.always) continue;
      const every = d > 45 ? 4 : d > 24 ? 2 : 1; if (every === 1 || (this.frame + c.slot) % every === 0 || !c.solved) { c.animate(c.acc); c.acc = 0; } c.write(this.data);
      if (seen) for (const n of c.parts) { const p = this.getPart(n); p.slots[p.n++] = c.slot; }
    }
    for (const p of this.parts.values()) { p.geo.instanceCount = p.n; p.mesh.visible = p.out.visible = p.n > 0; if (p.n) { p.attr.clearUpdateRanges(); p.attr.addUpdateRange(0, p.n); p.attr.needsUpdate = true; } } this.texture.needsUpdate = true;
  }
}

const pA = new Pose(), pB = new Pose(), pC = new Pose(); const root = new Float32Array(12); const col = new THREE.Color();
const lin = (hex: number): [number, number, number] => { col.setHex(hex); return [col.r, col.g, col.b]; };
interface Over { clip: Clip; t: number; speed: number; loop: boolean; w: number; in: number; out: number; mask: Float32Array; done: boolean }

export class Character {
  sys!: CharSystem; slot = 0; parts: string[] = []; visible = true; always = false; maxDist = 95; onScreen = false; solved = false; acc = 0;
  x = 0; y = 0; z = 0; yaw = 0; scale = CHAR_SCALE;
  /** Procedural extras layered on top of clips. */
  pitch = 0; roll = 0; squash = 0; spin = 0; headYaw = 0; headPitch = 0; lift = 0;
  tint: [number, number, number][] = [lin(0xf2c6a0), lin(0x4a6fb8), lin(0x3a3f5a), lin(0x4a3226), lin(0xc02a3a)];
  face = 0; flash = 0; ghost = 0; dissolve = 0; near = 0; hi: [number, number, number, number] = [1, 0.8, 0.2, 0];
  private cur: Clip = clips.get('Idle')!; private curLoop = true; t = 0; speed = 1; private prev: Clip | null = null; private prevLoop = true; private pt = 0; private fade = 1; private fadeD = 0.15; private over: Over | null = null; private onEnd: (() => void) | null = null;
  private blinkT = rng.range(1, 5); private faceHold = 0; private faceTmp = -1; W = new Float32Array(NB * 12);
  constructor(parts: string[] = [], tints?: Partial<Record<'skin' | 'top' | 'bottom' | 'hair' | 'accent', number>>) { this.parts = parts; if (tints) this.setTint(tints); }
  setTint(t: Partial<Record<'skin' | 'top' | 'bottom' | 'hair' | 'accent', number>>) { if (t.skin !== undefined) this.tint[0] = lin(t.skin); if (t.top !== undefined) this.tint[1] = lin(t.top); if (t.bottom !== undefined) this.tint[2] = lin(t.bottom); if (t.hair !== undefined) this.tint[3] = lin(t.hair); if (t.accent !== undefined) this.tint[4] = lin(t.accent); return this; }
  swap(from: string, to: string) { this.parts = this.parts.map(p => (p.startsWith(from) ? to : p)); }
  setFace(f: number, hold = 0) { if (hold > 0) { this.faceTmp = f; this.faceHold = hold; } else this.face = f; }
  get looping() { return this.curLoop; } get clip() { return this.cur.name; } get clipDone() { return !this.curLoop && this.t >= this.cur.dur; }
  play(name: string, o: { fade?: number; speed?: number; loop?: boolean; restart?: boolean; onEnd?: () => void; at?: number } = {}) {
    const c = clips.get(name); if (!c) throw new Error('No clip ' + name); this.speed = o.speed ?? 1; if (c === this.cur && !o.restart) { this.curLoop = o.loop ?? true; return this; }
    this.prev = this.cur; this.prevLoop = this.curLoop; this.pt = this.t; this.cur = c; this.t = o.at ?? 0; this.curLoop = o.loop ?? true; this.fadeD = o.fade ?? 0.14; this.fade = this.fadeD > 0 ? 0 : 1; this.onEnd = o.onEnd ?? null; return this;
  }
  /** Plays a clip over the top of the current one (upper body by default). */
  overlay(name: string, o: { speed?: number; loop?: boolean; in?: number; out?: number; arm?: boolean } = {}) { this.over = { clip: clips.get(name)!, t: 0, speed: o.speed ?? 1, loop: !!o.loop, w: 0, in: o.in ?? 0.05, out: o.out ?? 0.14, mask: o.arm ? MASK_ARMR : MASK_UPPER, done: false }; }
  stopOverlay() { if (this.over) this.over.done = true; } get overlaying() { return this.over && !this.over.done ? this.over.clip.name : null; }
  animate(dt: number) {
    this.solved = true; this.t += dt * this.speed; if (!this.curLoop && this.t >= this.cur.dur && this.onEnd) { const f = this.onEnd; this.onEnd = null; f(); } sampleClip(this.cur, this.t, this.curLoop, pA);
    if (this.fade < 1 && this.prev) { this.pt += dt * this.speed; this.fade = Math.min(1, this.fade + dt / this.fadeD); sampleClip(this.prev, this.pt, this.prevLoop, pB); blendPose(pB, pA, this.fade * this.fade * (3 - 2 * this.fade), pA); }
    const o = this.over; if (o) { o.t += dt * o.speed; if (!o.loop && o.t > o.clip.dur) o.done = true; o.w = clamp01(o.w + (o.done ? -dt / o.out : dt / o.in)); sampleClip(o.clip, o.t, o.loop, pC); blendPose(pA, pC, o.w, pA, o.mask); if (o.done && o.w <= 0) this.over = null; }
    if (this.headYaw || this.headPitch) { const k = BONE.head * 4, hy = clamp(this.headYaw, -1.25, 1.25) / 2, hp = clamp(this.headPitch, -0.8, 0.8) / 2; const cy = Math.cos(hy), sy = Math.sin(hy), cp = Math.cos(hp), sp = Math.sin(hp); const bx = cy * sp, by = sy * cp, bz = -sy * sp, bw = cy * cp; const ax = pA.q[k], ay = pA.q[k + 1], az = pA.q[k + 2], aw = pA.q[k + 3]; pA.q[k] = aw * bx + ax * bw + ay * bz - az * by; pA.q[k + 1] = aw * by - ax * bz + ay * bw + az * bx; pA.q[k + 2] = aw * bz + ax * by - ay * bx + az * bw; pA.q[k + 3] = aw * bw - ax * bx - ay * by - az * bz; }
    // Root: yaw * pitch * roll * scale, with squash and stretch
    const y = this.yaw + this.spin, cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(this.pitch), sx = Math.sin(this.pitch), cz = Math.cos(this.roll), sz = Math.sin(this.roll); const s = this.scale, vy = s * (1 + this.squash), vx = s / Math.sqrt(Math.max(0.2, 1 + this.squash));
    root[0] = (cy * cz + sy * sx * sz) * vx; root[1] = (-cy * sz + sy * sx * cz) * vy; root[2] = sy * cx * vx; root[3] = this.x; root[4] = cx * sz * vx; root[5] = cx * cz * vy; root[6] = -sx * vx; root[7] = this.y + this.lift; root[8] = (-sy * cz + cy * sx * sz) * vx; root[9] = (sy * sz + cy * sx * cz) * vy; root[10] = cy * cx * vx; root[11] = this.z; solve(pA, root, this.W);
    if (this.faceHold > 0) { this.faceHold -= dt; if (this.faceHold <= 0) this.faceTmp = -1; } this.blinkT -= dt; if (this.blinkT < -0.13) this.blinkT = rng.range(1.6, 5.5);
  }
  write(D: Float32Array) {
    const W = this.W; let o = this.slot * ROW * 4; const dx = 0; for (let i = 0; i < NB; i++) { const b = i * 12; for (let r = 0; r < 12; r += 4) { const a = W[b + r], c = W[b + r + 1], d = W[b + r + 2], e = W[b + r + 3]; D[o++] = a * INV[b] + c * INV[b + 4] + d * INV[b + 8]; D[o++] = a * INV[b + 1] + c * INV[b + 5] + d * INV[b + 9]; D[o++] = a * INV[b + 2] + c * INV[b + 6] + d * INV[b + 10]; D[o++] = a * INV[b + 3] + c * INV[b + 7] + d * INV[b + 11] + e + dx; } }
    let f = this.faceTmp >= 0 ? this.faceTmp : this.face; if (this.blinkT < 0 && (f === FACE.neutral || f === FACE.sus)) f = FACE.blink; const t = this.tint, ex = [f, this.flash, this.ghost, Math.max(this.dissolve, this.near), 0]; for (let i = 0; i < 5; i++) { D[o++] = t[i][0]; D[o++] = t[i][1]; D[o++] = t[i][2]; D[o++] = ex[i]; } D[o++] = this.hi[0]; D[o++] = this.hi[1]; D[o++] = this.hi[2]; D[o++] = this.hi[3];
  }
  /** World position of a bone, with an optional offset in bone space. */
  bone(name: string, out: THREE.Vector3, ox = 0, oy = 0, oz = 0) { const b = BONE[name] * 12, W = this.W; return out.set(W[b] * ox + W[b + 1] * oy + W[b + 2] * oz + W[b + 3], W[b + 4] * ox + W[b + 5] * oy + W[b + 6] * oz + W[b + 7], W[b + 8] * ox + W[b + 9] * oy + W[b + 10] * oz + W[b + 11]); }
  /** Transforms a T-pose point rigidly attached to a bone into world space. */
  attach(name: string, p: THREE.Vector3, out: THREE.Vector3) { const b = BONE[name] * 12; const lx = INV[b] * p.x + INV[b + 1] * p.y + INV[b + 2] * p.z + INV[b + 3], ly = INV[b + 4] * p.x + INV[b + 5] * p.y + INV[b + 6] * p.z + INV[b + 7], lz = INV[b + 8] * p.x + INV[b + 9] * p.y + INV[b + 10] * p.z + INV[b + 11]; return this.bone(name, out, lx, ly, lz); }
  look(tx: number, ty: number, tz: number, dt: number, k = 8, w = 1) { const a = Math.atan2(tx - this.x, tz - this.z); let d = a - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const h = Math.hypot(tx - this.x, tz - this.z); const lim = Math.abs(d) > 2 ? 0 : 1; this.headYaw = damp(this.headYaw, clamp(d, -1.1, 1.1) * w * lim, k, dt); this.headPitch = damp(this.headPitch, clamp(-Math.atan2(ty - (this.y + 1.5), h), -0.6, 0.6) * w * lim, k, dt); }
  unlook(dt: number, k = 6) { this.headYaw = damp(this.headYaw, 0, k, dt); this.headPitch = damp(this.headPitch, 0, k, dt); }
}
void BIND; void lerp;
