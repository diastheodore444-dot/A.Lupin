import * as THREE from 'three';

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
/** HDR scene -> bloom -> comic print: ink lines from the depth buffer, colour grade, halftone dots in the shadows. */
export class Post {
  rt!: THREE.WebGLRenderTarget; private a!: THREE.WebGLRenderTarget; private b!: THREE.WebGLRenderTarget; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad: THREE.Mesh; private scn = new THREE.Scene();
  u = { uExpo: { value: 1 }, uBloom: { value: 0.75 }, uSat: { value: 1.16 }, uVig: { value: 0.32 }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uDanger: { value: 0 }, uIris: { value: 1 }, uIrisC: { value: new THREE.Vector2(0.5, 0.5) }, uSpeed: { value: 0 }, uFocus: { value: 0 }, uTime: { value: 0 }, uGrey: { value: 0 }, uLevels: { value: 36 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uHurt: { value: 0 }, uInk: { value: 1 }, uTone: { value: 1 }, uNF: { value: new THREE.Vector2(0.2, 700) } }; samples = 4;
  private bright: THREE.ShaderMaterial; private blur: THREE.ShaderMaterial; private final: THREE.ShaderMaterial; bloomOn = true;
  constructor() {
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scn.add(this.quad); const base = { vertexShader: VS, depthTest: false, depthWrite: false };
    this.bright = new THREE.ShaderMaterial({ ...base, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = -1; i <= 1; i += 2) for (int j = -1; j <= 1; j += 2) c += min(texture2D(t, vUv + vec2(i, j) * px).rgb, vec3(4.)); c *= .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.72, 1.25, l), 1.); }` });
    this.blur = new THREE.ShaderMaterial({ ...base, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .204; c += (texture2D(t, vUv + d * 1.4).rgb + texture2D(t, vUv - d * 1.4).rgb) * .304; c += (texture2D(t, vUv + d * 3.3).rgb + texture2D(t, vUv - d * 3.3).rgb) * .094; gl_FragColor = vec4(c, 1.); }` });
    this.final = new THREE.ShaderMaterial({ ...base, uniforms: { t: { value: null }, tb: { value: null }, td: { value: null }, uRes: { value: new THREE.Vector2() }, ...this.u }, fragmentShader: /* glsl */`
      varying vec2 vUv; uniform sampler2D t, tb; uniform highp sampler2D td; uniform vec2 uRes, uIrisC, uNF; uniform float uInk, uTone; uniform float uExpo, uBloom, uSat, uVig, uDanger, uIris, uSpeed, uFocus, uTime, uGrey, uLevels, uHurt; uniform vec4 uFlash; uniform vec3 uTint;
      float hash(float n){ return fract(sin(n * 91.345) * 47453.5453); }
      float bayer(vec2 p){ ivec2 i = ivec2(p) & 3; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i.y*4+i.x]) + .5) / 16.; }
      float iz(vec2 p){ return (1. - texture2D(td, p).x * (1. - uNF.x / uNF.y)) / uNF.x; }
      void main(){
        vec2 uv = vUv, q = uv - .5; float asp = uRes.x / uRes.y; float r2 = dot(q, q);
        vec3 c; if (uFocus > .01 || uHurt > .01) { vec2 o = q * (.012 * uFocus + .02 * uHurt) * (r2 * 3. + .2); c = vec3(texture2D(t, uv + o).r, texture2D(t, uv).g, texture2D(t, uv - o).b); } else c = texture2D(t, uv).rgb;
        float ink = 0.; if (uInk > .01) { float w = max(1., uRes.y / 760.); vec2 p = w / uRes; float d0 = iz(uv), l = iz(uv - vec2(p.x, 0.)), r = iz(uv + vec2(p.x, 0.)), u = iz(uv + vec2(0., p.y)), b = iz(uv - vec2(0., p.y)); float m = min(d0, min(min(l, r), min(u, b))), z = 1. / max(d0, 1e-4); float lap = (abs(l + r - 2. * d0) + abs(u + b - 2. * d0)) * z; float k = w / uRes.y; ink = max(smoothstep(.02, .07, lap) * .92, smoothstep(1.1, 2.6, lap / k * .5) * .5) * smoothstep(150., 26., 1. / max(max(max(l, r), max(u, b)), 1e-4)) * uInk; }
        c += texture2D(tb, uv).rgb * uBloom * (1. - ink * .4); c *= uExpo * uTint;
        float L = dot(c, vec3(.2126, .7152, .0722)); float Lm = 1. - exp(-L * 1.32); c *= Lm / max(L, 1e-4); c = mix(c, vec3(Lm), smoothstep(.75, 1., Lm) * .55 * step(1., max(c.r, max(c.g, c.b)))); c = min(c, vec3(1.));
        c = pow(c, vec3(1. / 2.2)); float g = dot(c, vec3(.299, .587, .114)); c = mix(vec3(g), c, uSat * (1. - uGrey)); c = mix(c, c * c * (3. - 2. * c), .32);
        c = mix(c, c * vec3(.1, .07, .16), ink);
        if (uTone > .01) { float cell = uRes.y / 210.; mat2 ro = mat2(.7071, -.7071, .7071, .7071); vec2 h = fract(ro * gl_FragCoord.xy / cell) - .5; float dark = smoothstep(.36, .04, g); float dot_ = 1. - smoothstep(-.06, .06, length(h) - .58 * dark); c *= 1. - .2 * dot_ * uTone * smoothstep(.02, .3, dark); }
        if (uFocus > .001) { vec3 f = mix(vec3(.05, .1, .26), vec3(.55, .85, 1.), g) * (.93 + .07 * step(.5, fract(gl_FragCoord.y * .25))); float keep = smoothstep(.12, .5, max(c.r, c.g) - c.b * .85) * .9; c = mix(c, mix(f, c * 1.1, keep), uFocus * .86); }
        c *= 1. - uVig * smoothstep(.12, .75, r2 * 1.6); c = mix(c, vec3(.85, .06, .12), uDanger * smoothstep(.1, .5, r2) * .75);
        if (uSpeed > .01) { float a = atan(q.y, q.x * asp); float k = floor(a * 38.); float h = hash(k + floor(uTime * 18.) * 7.); float ln = smoothstep(.62 - uSpeed * .22, .9, length(q * vec2(asp, 1.)) + h * .22 - .1) * step(.72, h); c = mix(c, vec3(1.), ln * uSpeed * .5); }
        c = mix(c, uFlash.rgb, uFlash.a); float d = length((uv - uIrisC) * vec2(asp, 1.)); float R = uIris * uIris * (.55 * asp + .55); if (uIris < .999) c *= step(d, R); c = mix(c, vec3(1., .78, .25), step(d, R) * step(R - .012, d) * step(uIris, .995));
        float lv = uTone > .5 ? 255. : uLevels; c = floor(c * lv + bayer(gl_FragCoord.xy)) / lv; gl_FragColor = vec4(c, 1.);
      }` });
  }
  setSize(w: number, h: number) {
    this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.a?.dispose(); this.b?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, samples: this.samples }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2), o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.a = new THREE.WebGLRenderTarget(bw, bh, o); this.b = new THREE.WebGLRenderTarget(bw, bh, o);
    this.final.uniforms.uRes.value.set(w, h); this.bright.uniforms.px.value.set(1 / w, 1 / h);
  }
  private pass(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; r.setRenderTarget(to); r.render(this.scn, this.cam); }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (this.bloomOn) { this.bright.uniforms.t.value = this.rt.texture; this.pass(r, this.bright, this.a); for (let i = 0; i < 2; i++) { const k = i + 1; this.blur.uniforms.t.value = this.a.texture; this.blur.uniforms.d.value.set(k / this.a.width, 0); this.pass(r, this.blur, this.b); this.blur.uniforms.t.value = this.b.texture; this.blur.uniforms.d.value.set(0, k / this.a.height); this.pass(r, this.blur, this.a); } }
    this.final.uniforms.t.value = this.rt.texture; this.final.uniforms.tb.value = this.a.texture; this.final.uniforms.td.value = this.rt.depthTexture; const pc = cam as THREE.PerspectiveCamera; this.u.uNF.value.set(pc.near ?? 0.2, pc.far ?? 700); this.pass(r, this.final, null); r.shadowMap.autoUpdate = sh;
  }
}
