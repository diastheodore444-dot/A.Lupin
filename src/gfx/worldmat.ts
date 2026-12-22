import * as THREE from 'three';
import { paintAll } from './textures';
import { TS } from './px';
import { smooth4 } from './smooth';

/** Uniforms shared by every world/character material. */
export const shared = {
  uTex: { value: null as THREE.DataArrayTexture | null },
  uTime: { value: 0 },
  uLight: { value: null as THREE.Texture | null },
  uLightRect: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** x: strength, y: falloff per metre of height above the lamp-lit ground */
  uLightK: { value: new THREE.Vector2(1, 0.16) },
  uEmis: { value: 1 },
  /** Camera cut-away: xyz = focus point, w = radius (0 = off) */
  uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Only surfaces of cut-away levels with z inside this range are drawn. */
  uStrip: { value: new THREE.Vector2(-1e5, 1e5) },
  /** Eiffel-style twinkle 0..1 */
  uSparkle: { value: 0 },
  /** Monocle focus 0..1 (dims the world, highlights stay) */
  uFocus: { value: 0 },
  /** Car chases: the road ahead (towards -z) curls away. x: sideways, y: up/down, z: where it starts */
  uBend: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Weather outdoors: shining wet ground, snow on everything that faces up. */
  uWet: { value: 0 }, uSnow: { value: 0 }, uShine: { value: new THREE.Color(0x3b3f90) },
  /** Two moving searchlights. P: position and cosine of the outer edge, D: direction and cosine of the inner edge, C: colour (black = off) */
  uSpotP: { value: [new THREE.Vector4(0, -999, 0, 1), new THREE.Vector4(0, -999, 0, 1)] }, uSpotD: { value: [new THREE.Vector4(0, -1, 0, 1), new THREE.Vector4(0, -1, 0, 1)] }, uSpotC: { value: [new THREE.Vector3(), new THREE.Vector3()] },
};
/** Points searchlight `i` from one place at another; k = 0 switches it off. */
export function setSpot(i: number, x: number, y: number, z: number, tx: number, ty: number, tz: number, r: number, color: [number, number, number], k: number) { const dx = tx - x, dy = ty - y, dz = tz - z, L = Math.hypot(dx, dy, dz) || 1; shared.uSpotP.value[i].set(x, y, z, L / Math.hypot(L, r)); shared.uSpotD.value[i].set(dx / L, dy / L, dz / L, L / Math.hypot(L, r * 0.84)); shared.uSpotC.value[i].set(color[0] * k, color[1] * k, color[2] * k); }
export const noSpots = () => { for (const c of shared.uSpotC.value) c.set(0, 0, 0); };

export function initTextures(renderer: THREE.WebGLRenderer) {
  const { data: raw, count } = paintAll(); const S = TS * 4, data = new Uint8Array(S * S * 4 * count); for (let i = 0; i < count; i++) data.set(smooth4(raw.subarray(i * TS * TS * 4, (i + 1) * TS * TS * 4), TS, TS, true), i * S * S * 4);
  const t = new THREE.DataArrayTexture(data, S, S, count);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
  shared.uTex.value = t;
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true; shared.uLight.value = blank;
}
export function resetLightmap() { const b = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); b.needsUpdate = true; shared.uLight.value = b; shared.uLightRect.value.set(0, 0, 1, 1); }

/** Purely visual: positions, light and shadows are all worked out on the straight road. */
export const GLSL_BEND = /* glsl */`uniform vec4 uBend; vec3 bendAt(float z){ float d = max(0., uBend.z - z); return vec3(uBend.xy, 0.) * d * d; }`;
export const GLSL_LIGHT_PARS = /* glsl */`
precision highp sampler2DArray;
uniform sampler2D uLight; uniform vec4 uLightRect; uniform vec2 uLightK; uniform vec4 uSpotP[2], uSpotD[2]; uniform vec3 uSpotC[2];
vec3 spotLight(vec3 wp, float up){ vec3 s = vec3(0.); for (int i = 0; i < 2; i++) { if (uSpotC[i].r + uSpotC[i].b <= 0.) continue; vec3 d = wp - uSpotP[i].xyz; float c = dot(normalize(d), uSpotD[i].xyz); s += uSpotC[i] * smoothstep(uSpotP[i].w, uSpotD[i].w, c); } return s * (.45 + .55 * up); }
vec3 lampLight(vec3 wp, float up){
  vec2 lu = (wp.xz - uLightRect.xy) * uLightRect.zw;
  if (lu.x < 0. || lu.y < 0. || lu.x > 1. || lu.y > 1.) return vec3(0.);
  vec4 l = texture2D(uLight, lu); float h = max(0., wp.y - l.a * 64.);
  return l.rgb * uLightK.x * exp(-h * uLightK.y) * (0.72 + 0.28 * up);
}
/** One tile of the shared array. Close by, the alpha channel is read exactly: it marks cut-outs and glowing parts. */
vec4 tile(sampler2DArray t, vec2 uv, float l){ vec4 c = texture(t, vec3(uv, l)); vec2 q = uv * 256., a = dFdx(q), b = dFdy(q); if (max(dot(a, a), dot(b, b)) < 6.) c.a = texelFetch(t, ivec3(ivec2(fract(uv) * 256.), int(l)), 0).a; return c; }
float bayer(vec2 p){ ivec2 i = ivec2(p) & 3; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x]) + .5) / 16.; }
`;
export const GLSL_CUT = /* glsl */`
uniform vec4 uCut; uniform vec2 uStrip;
void cutAway(vec3 wp){
  if (wp.z < uStrip.x || wp.z > uStrip.y) discard;
  if (uCut.w <= 0.) return;
  vec3 toP = uCut.xyz - cameraPosition; float L = length(toP); vec3 d = toP / L; vec3 r = wp - cameraPosition; float a = dot(r, d);
  if (a > L - .3 || wp.y < uCut.y - .55) return;
  float rad = length(r - d * a); float k = smoothstep(uCut.w, uCut.w * .55, rad) * smoothstep(L - .3, L - .95, a);
  if (k * .93 > bayer(gl_FragCoord.xy)) discard;
}
`;

export interface WorldMatOpts { double?: boolean; transparent?: boolean; opacity?: number; cut?: boolean; sway?: boolean; sparkle?: boolean; far?: boolean }
/** Lambert material that reads one layer of the shared pixel-texture array per face. */
export function makeWorldMaterial(o: WorldMatOpts = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aLayer; attribute float aEmis; varying vec3 vTx; varying float vEm; varying vec3 vWp; varying float vUp; uniform float uTime; ${o.far ? '' : GLSL_BEND}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.sway ? 'transformed.x += sin(uTime*1.3 + position.x*.7 + position.z) * .05 * uv.y; transformed.z += cos(uTime*1.1 + position.z*.6) * .04 * uv.y;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vTx = vec3(uv, aLayer); vEm = aEmis;
      #ifdef USE_INSTANCING
        vWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y;
      #else
        vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vUp = normalize(mat3(modelMatrix) * objectNormal).y;
      #endif
      ${o.far ? '' : 'mvPosition.xyz += mat3(viewMatrix) * bendAt(vWp.z); gl_Position = projectionMatrix * mvPosition;'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2DArray uTex; uniform float uEmis, uTime, uSparkle, uWet, uSnow; uniform vec3 uShine; varying vec3 vTx; varying float vEm; varying vec3 vWp; varying float vUp; float emA;
      ${GLSL_LIGHT_PARS} ${o.cut ? GLSL_CUT : ''}`)
      .replace('#include <map_fragment>', `${o.cut ? 'cutAway(vWp);' : ''}
      vec4 tx = tile(uTex, vTx.xy, floor(vTx.z + .5)); if (tx.a < .3) discard; diffuseColor.rgb *= tx.rgb; ${o.far ? '' : `if (uSnow > .01 && vUp > .35 && vWp.y > -3.8) { float n = sin(vWp.x * 1.7 + sin(vWp.z * 1.3) * 1.4) * sin(vWp.z * 1.9 + sin(vWp.x * .9) * 1.6) * .5 + .5; float road = vWp.y < .06 ? .34 : vWp.y < .4 ? .62 : 1.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .9, 1.), uSnow * smoothstep(.35, .75, vUp) * road * smoothstep(.1, .5, n + road * .5)); }`} emA = clamp((1. - tx.a) * 2.02, 0., 1.) * vEm;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * emA * uEmis; diffuseColor.rgb *= 1. - emA * .75;
      ${o.sparkle ? `{ vec3 c = floor(vWp * 1.4); float r = fract(sin(dot(c, vec3(12.98, 78.23, 37.7))) * 43758.5); float tw = step(.86, fract(r * 7.13 + uTime * (1.7 + r * 2.)));
        float up = clamp(vWp.y / 88., 0., 1.); totalEmissiveRadiance += vec3(1., .7, .34) * diffuseColor.rgb * mix(.34, .95, up) * (.6 + .4 * step(.5, fract(vWp.y * .25))) + vec3(1., .96, .85) * tw * uSparkle * 2.6; }` : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (lampLight(vWp, max(0., vUp)) + spotLight(vWp, max(0., vUp)));
      ${o.far ? '' : `if (uWet > .01 && vUp > .8) { vec3 V = normalize(vWp - cameraPosition); float fr = pow(1. - abs(V.y), 3.); float pu = smoothstep(.35, .75, sin(vWp.x * .83 + sin(vWp.z * .51) * 2.) * sin(vWp.z * .67 + sin(vWp.x * .4) * 2.) * .5 + .5); vec2 st = normalize(V.xz + 1e-4); vec3 rf = vec3(0.); for (int i = 1; i <= 4; i++) rf += lampLight(vWp + vec3(st.x, 0., st.y) * float(i) * 1.5, 1.); reflectedLight.indirectDiffuse *= 1. - .3 * uWet; reflectedLight.indirectDiffuse += uWet * (.25 + .75 * pu) * (.12 + fr) * (rf * .2 + uShine * .9); }`}`);
  };
  if (o.sparkle) m.fog = false;
  m.customProgramCacheKey = () => 'world' + JSON.stringify(o);
  return m;
}

let _std: THREE.MeshLambertMaterial, _cut: THREE.MeshLambertMaterial, _dbl: THREE.MeshLambertMaterial;
export const worldMat = () => (_std ??= makeWorldMaterial());
export const worldMatCut = () => (_cut ??= makeWorldMaterial({ cut: true, double: true }));
export const worldMatDouble = () => (_dbl ??= makeWorldMaterial({ double: true }));
