import { device } from '../core/device';
import * as THREE from 'three';
import { Precip } from './weather';
import { shared } from './worldmat';
import { RNG, clamp01, lerp, smooth } from '../core/math';

interface Key { h: number; top: number; mid: number; low: number; fog: number; hemi: number; ground: number; hk: number; moon: number; mk: number }
/** Hours run 22..29 (29 = 5 am). Deep violet night, warm dawn. */
const KEYS: Key[] = [
  { h: 22, top: 0x1b2270, mid: 0x4a3aa0, low: 0xd86a8a, fog: 0x5a4a9c, hemi: 0x8f9cff, ground: 0x6a4a78, hk: 1.55, moon: 0xb8c8ff, mk: 1.25 },
  { h: 23.5, top: 0x121a5c, mid: 0x2f3390, low: 0x7a5ab0, fog: 0x3b3f90, hemi: 0x8494ff, ground: 0x5a4474, hk: 1.45, moon: 0xb4c6ff, mk: 1.4 },
  { h: 26, top: 0x0f1650, mid: 0x2a3088, low: 0x5f5ab8, fog: 0x343c8c, hemi: 0x7f90ff, ground: 0x544070, hk: 1.42, moon: 0xb4c6ff, mk: 1.45 },
  { h: 28, top: 0x1a2468, mid: 0x4a489c, low: 0xb878a8, fog: 0x51509c, hemi: 0x909cff, ground: 0x6a4e78, hk: 1.55, moon: 0xc0c8ff, mk: 1.25 },
  { h: 29, top: 0x3a56b0, mid: 0xa07ab8, low: 0xffa868, fog: 0xa07fae, hemi: 0xc0b4ff, ground: 0x8a6a78, hk: 1.9, moon: 0xffc89a, mk: 1.8 },
  { h: 30, top: 0x5a8ad8, mid: 0xf0a8a0, low: 0xffd08a, fog: 0xe0b0a8, hemi: 0xe0d0ff, ground: 0xa08a80, hk: 2.3, moon: 0xffd8a8, mk: 2.4 },
];

let skyline: THREE.CanvasTexture | null = null;
function skylineTexture(): THREE.CanvasTexture {
  if (skyline) return skyline;
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const g = c.getContext('2d')!; const r = new RNG(77);
  for (const [layer, col, h0, h1] of [[0, '#4a4290', 30, 44], [1, '#3a3580', 20, 36], [2, '#2a2864', 12, 26]] as [number, string, number, number][]) { let x = 0; while (x < 2048) { const w = r.int(18, 46), h = r.int(h0, h1); g.fillStyle = col; g.fillRect(x, 128 - h, w, h); g.fillRect(x + 3, 128 - h - 5, w - 6, 5); if (r.chance(0.5)) g.fillRect(x + r.int(4, w - 8), 128 - h - 11, 4, 8); if (layer > 0) for (let wy = 128 - h + 4; wy < 124; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5) if (r.chance(0.2)) { g.fillStyle = r.pick(['#ffc870', '#ffe0a0', '#ff9a60', '#9ad0ff']); g.fillRect(wx, wy, 2, 3); } x += w; } }
  g.fillStyle = '#332f72'; const dome = (x: number, w: number, h: number) => { g.fillRect(x - w / 2, 128 - h, w, h); g.beginPath(); g.ellipse(x, 128 - h, w / 2, w * 0.7, 0, Math.PI, 0); g.fill(); g.fillRect(x - 2, 128 - h - w * 0.7 - 10, 4, 12); }; dome(420, 30, 42); dome(1500, 38, 40); g.fillRect(980, 128 - 74, 20, 74);
  for (let y = 58; y < 126; y += 5) for (let x = 983; x < 998; x += 5) if (r.chance(0.35)) { g.fillStyle = '#ffd890'; g.fillRect(x, y, 2, 3); }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; return (skyline = t);
}

/** Sky dome, moon, stars, clouds, far skyline and the two scene lights. */
export class Sky {
  group = new THREE.Group(); hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); sun = new THREE.DirectionalLight(0xffffff, 1); u = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uT: { value: 0 }, uMoon: { value: new THREE.Vector3(-0.42, 0.5, -0.75).normalize() }, uDawn: { value: 0 } }; fog = new THREE.Fog(0x3b3f90, 45, 250); private line: THREE.Mesh; private a = new THREE.Color(); private b = new THREE.Color(); shadowSpan = 34; rain = 0; precip: Precip; private far = 250; private nearF = 45;
  constructor(private scene: THREE.Scene, skyline = true) {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: /* glsl */`
      varying vec3 d; uniform vec3 uTop, uMid, uLow, uMoon; uniform float uT, uDawn;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ vec3 v = normalize(d); float y = v.y; vec2 sp = vec2(atan(v.x, v.z), asin(clamp(y, -1., 1.)));
        vec3 c = mix(uMid, uTop, smoothstep(.12, .75, y)); c = mix(uLow, c, smoothstep(-.03, .2, y)); 
        vec2 g = floor(sp * vec2(cos(sp.y) * 150. + 1., 150.)); float s = h(g); float tw = .55 + .45 * sin(uT * (1. + s * 3.) + s * 90.); c += step(.9945, s) * tw * (1. - uDawn) * smoothstep(.02, .3, y) * vec3(.85, .92, 1.) * (.4 + 1.1 * h(g + 3.));
        float md = dot(v, uMoon); vec3 mx = normalize(cross(vec3(0, 1, 0), uMoon)), my = cross(uMoon, mx); vec2 q = floor(vec2(dot(v, mx), dot(v, my)) * 190.) / 190.; float R = .072; float dist = length(q);
        if (md > 0.) { float disc = step(dist, R); float cr = step(length(q - vec2(.02, .018)), .016) + step(length(q - vec2(-.028, -.012)), .021) + step(length(q - vec2(.01, -.04)), .011) + step(length(q - vec2(-.02, .036)), .009); c = mix(c, vec3(1., .96, .82) * (1.25 - .2 * min(1., cr)) * (1. - uDawn * .4), disc); c += vec3(.5, .55, 1.) * .38 * exp(-max(0., dist - R) * 9.) * (1. - disc) * (1. - uDawn * .6); }
        vec2 cp = floor(vec2(sp.x * 34. + uT * .12, sp.y * 74.)) ; float cl = n(cp * vec2(.09, .21)) * .65 + n(cp * vec2(.21, .5) + 7.) * .35; float cm = smoothstep(.57, .72, cl) * smoothstep(.02, .14, y) * smoothstep(.72, .32, y); c = mix(c, mix(uMid * 1.5 + .06, uLow * 1.1, .35), cm * .5);
        gl_FragColor = vec4(c, 1.); }` });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), m); dome.renderOrder = -10; dome.frustumCulled = false; this.group.add(dome);
    const lt = new THREE.MeshBasicMaterial({ map: skylineTexture(), transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }); lt.map!.repeat.set(3, 1); this.line = new THREE.Mesh(new THREE.CylinderGeometry(300, 300, 74, 48, 1, true), lt); this.line.position.y = 26; this.line.renderOrder = -9; this.line.visible = skyline; this.group.add(this.line);
    this.precip = new Precip(scene); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(device.mobile ? 1024 : 2048); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.05; const s = this.sun.shadow.camera; s.near = 1; s.far = 170; scene.fog = this.fog; scene.add(this.group, this.hemi, this.sun, this.sun.target);
  }
  private c(t: THREE.Color, x: number, y: number, k: number) { t.copy(this.a.set(x)).lerp(this.b.set(y), k); }
  update(dt: number, hour: number, cam: THREE.Vector3, focus: THREE.Vector3) {
    this.u.uT.value += dt; let i = 0; while (i < KEYS.length - 2 && hour > KEYS[i + 1].h) i++; const a = KEYS[i], b = KEYS[i + 1], k = smooth(clamp01((hour - a.h) / (b.h - a.h)));
    this.c(this.u.uTop.value, a.top, b.top, k); this.c(this.u.uMid.value, a.mid, b.mid, k); this.c(this.u.uLow.value, a.low, b.low, k); this.c(this.fog.color, a.fog, b.fog, k); this.c(this.hemi.color, a.hemi, b.hemi, k); this.c(this.hemi.groundColor, a.ground, b.ground, k); this.hemi.intensity = lerp(a.hk, b.hk, k); this.c(this.sun.color, a.moon, b.moon, k); this.sun.intensity = lerp(a.mk, b.mk, k); this.u.uDawn.value = clamp01((hour - 27.8) / 1.4);
    const wk = this.precip.kind, foggy = wk === 'fog' ? 1 : wk === 'rain' ? 0.45 : wk === 'snow' ? 0.35 : 0; if (this.base !== this.fog.far) { this.far = this.fog.far; this.nearF = this.fog.near; } this.base = this.fog.far = lerp(this.far, wk === 'fog' ? 78 : 170, foggy); this.fog.near = lerp(this.nearF, wk === 'fog' ? 6 : 24, foggy); if (wk === 'snow') this.hemi.intensity *= 1.1; shared.uShine.value.copy(this.fog.color); this.precip.update(dt, cam); (this.line.material as THREE.MeshBasicMaterial).color.setRGB(1, 1, 1).lerp(this.fog.color, 0.25); this.group.position.set(cam.x, 0, cam.z); this.line.position.y = 26; const s = this.shadowSpan, sc = this.sun.shadow.camera; if (sc.right !== s) { sc.left = -s; sc.right = s; sc.top = s; sc.bottom = -s; sc.updateProjectionMatrix(); }
    const tx = Math.round(focus.x * 4) / 4, tz = Math.round(focus.z * 4) / 4, ty = Math.round(focus.y); this.sun.target.position.set(tx, ty, tz); this.sun.position.set(tx - 32, ty + 66, tz + 38);
  }
  private base = -1;
  dispose() { shared.uWet.value = shared.uSnow.value = 0; this.scene.remove(this.precip.mesh, this.group, this.hemi, this.sun, this.sun.target); }
}
