import * as THREE from 'three';
import { shared } from '../gfx/worldmat';
import { RIVER } from './citymap';

/** The Seine: pixel ripples that smear the baked lamp colours of both banks into long reflections. */
export function makeWater(fog: THREE.Fog): THREE.Mesh {
  const g = new THREE.PlaneGeometry(420, RIVER.z1 - RIVER.z0 - RIVER.ledge * 2 + 0.6, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, RIVER.water, (RIVER.z0 + RIVER.z1) / 2);
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime, uLight: shared.uLight, uLightRect: shared.uLightRect, uFog: { value: fog.color }, uNear: { value: fog.near }, uFar: { value: fog.far }, uSky: { value: new THREE.Color(0x2b3a9a) } }, vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: /* glsl */`
    varying vec3 w; uniform float uTime, uNear, uFar; uniform sampler2D uLight; uniform vec4 uLightRect; uniform vec3 uFog, uSky;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    vec3 lit(float x, float z){ return texture2D(uLight, (vec2(x, z) - uLightRect.xy) * uLightRect.zw).rgb; }
    void main(){ vec2 p = floor(w.xz * vec2(4., 8.)) / vec2(4., 8.); float t = floor(uTime * 8.) / 8.;
      float a = n(vec2(p.x * .5 + t * .3, p.y * 1.7 - t * .3)), b = n(vec2(p.x * 1.1 - t * .5, p.y * 3.1 + t * .25)); float wave = a * .6 + b * .4;
      vec3 c = mix(vec3(.02, .045, .17), vec3(.045, .11, .33), smoothstep(.3, .7, wave)); c = mix(c, vec3(.12, .2, .5), step(.66, wave) * .55);
      float wob = (wave - .5) * 2.6; float nb = p.y - ${(RIVER.z0 + RIVER.ledge).toFixed(1)}, sb = ${(RIVER.z1 - RIVER.ledge).toFixed(1)} - p.y; float brk = smoothstep(.34, .6, wave);
      vec3 r = (lit(p.x + wob, ${(RIVER.z0 + 4).toFixed(1)}) * exp(-nb * .09) + lit(p.x + wob, ${(RIVER.z0 - 3).toFixed(1)}) * .8 * exp(-nb * .055) + lit(p.x + wob, ${(RIVER.z1 - 4).toFixed(1)}) * exp(-sb * .09) + lit(p.x + wob, ${(RIVER.z1 + 3).toFixed(1)}) * .8 * exp(-sb * .055)); c += r * brk * .95;
      c += step(.985, h(p + floor(t * 2.))) * vec3(.5, .6, .9) * .5; float d = length(w - cameraPosition); c = mix(c, uFog, smoothstep(uNear, uFar, d)); gl_FragColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
