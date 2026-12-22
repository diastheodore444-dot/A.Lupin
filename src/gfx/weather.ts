import * as THREE from 'three';
import { shared } from './worldmat';
import { RNG, damp } from '../core/math';
export type Weather = 'clear' | 'snow' | 'rain' | 'fog';
export const WEATHER: Record<Weather, { name: string; icon: string; note: string }> = { clear: { name: 'Clear night', icon: 'star', note: 'Perfect visibility. For them, too.' }, snow: { name: 'Snow', icon: 'spark', note: 'Soft landings and muffled steps.' }, rain: { name: 'Rain', icon: 'drop', note: 'Slides go further. People hurry with their heads down.' }, fog: { name: 'Fog', icon: 'puff', note: 'The police see less far. So do you.' } };
/** The first night is always white. */
export function weatherOf(night: number): Weather { if (night <= 1) return 'snow'; const r = new RNG(night * 7919 + 11), v = r.next(); return v < 0.42 ? 'clear' : v < 0.62 ? 'snow' : v < 0.84 ? 'rain' : 'fog'; }
/** Rain streaks or snowflakes in a box that travels with the camera, animated entirely on the graphics card. */
export class Precip {
  mesh: THREE.Mesh; private u = { uCam: { value: new THREE.Vector3() }, uT: { value: 0 }, uSnow: { value: 0 }, uA: { value: 0 } }; kind: Weather = 'clear'; private wet = 0; private white = 0;
  constructor(scene: THREE.Scene, n = 1500) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const p = new Float32Array(n * 3), r = new RNG(5); for (let i = 0; i < n * 3; i++) p[i] = r.next(); g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 3)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute vec3 aP; uniform vec3 uCam; uniform float uT, uSnow; varying vec2 v; varying float vF; void main(){ vec3 B = vec3(38., 24., 38.); vec3 p = aP * B; p.y -= uT * mix(30., 2.4, uSnow) * (.75 + .5 * aP.x); p.x += uT * mix(3., .7, uSnow) + uSnow * sin(uT * 1.1 + aP.z * 60.) * .9; p.z += uSnow * cos(uT * .9 + aP.x * 50.) * .7; p = mod(p - uCam + B * .5, B) - B * .5 + uCam; vec4 mv = viewMatrix * vec4(p, 1.); float s = mix(.011, .035 + .04 * aP.y, uSnow); v = position.xy; mv.x += position.x * s + (1. - uSnow) * position.y * -.03; mv.y += position.y * mix(.42, s, uSnow); vF = smoothstep(19., 12., length(p - uCam)) * smoothstep(2.2, 5., -mv.z); gl_Position = projectionMatrix * mv; }`, fragmentShader: `uniform float uSnow, uA; varying vec2 v; varying float vF; void main(){ float a = mix(1. - abs(v.x), smoothstep(1., .55, length(v)), uSnow); gl_FragColor = vec4(mix(vec3(.55, .68, 1.), vec3(1.), uSnow), a * vF * uA * mix(.34, .95, uSnow)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; this.mesh.visible = false; scene.add(this.mesh);
  }
  set(k: Weather, now = false) { this.kind = k; if (now) { this.wet = k === 'rain' ? 1 : 0; this.white = k === 'snow' ? 1 : 0; } this.u.uSnow.value = k === 'snow' ? 1 : 0; }
  update(dt: number, cam: THREE.Vector3) { const on = this.kind === 'rain' || this.kind === 'snow'; this.u.uT.value += dt; this.u.uCam.value.copy(cam); this.u.uA.value = damp(this.u.uA.value, on ? 1 : 0, 2, dt); this.mesh.visible = this.u.uA.value > 0.01; this.wet = damp(this.wet, this.kind === 'rain' ? 1 : 0, 1, dt); this.white = damp(this.white, this.kind === 'snow' ? 1 : 0, 1, dt); shared.uWet.value = this.wet; shared.uSnow.value = this.white; }
}
