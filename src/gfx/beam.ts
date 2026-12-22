import * as THREE from 'three';

let _geo: THREE.BufferGeometry | null = null;
/** Visible shaft of a searchlight: an open cone from the lamp to where it points. */
export class Beam {
  mesh: THREE.Mesh; color = new THREE.Color(); private u = { c: { value: this.color }, k: { value: 0.3 } }; private static d = new THREE.Vector3(); private static dn = new THREE.Vector3(0, -1, 0);
  constructor(color = 0xcfe0ff, k = 0.3) {
    if (!_geo) { _geo = new THREE.CylinderGeometry(0.04, 1, 1, 24, 1, true); _geo.translate(0, -0.5, 0); } this.color.set(color); this.u.k.value = k;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'varying float h; varying vec3 n, v; void main(){ h = -position.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float h; varying vec3 n, v; uniform vec3 c; uniform float k; void main(){ float r = abs(dot(normalize(n), normalize(v))); float a = floor(pow(r, 1.7) * mix(1., .22, h) * 9. + .5) / 9.; gl_FragColor = vec4(c * a * k * smoothstep(.5, 5., length(v)), 1.); }' });
    this.mesh = new THREE.Mesh(_geo, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
  }
  set k(v: number) { this.u.k.value = v; this.mesh.visible = v > 0.003; }
  set(x: number, y: number, z: number, tx: number, ty: number, tz: number, r: number) { const d = Beam.d.set(tx - x, ty - y, tz - z), L = d.length() || 1; this.mesh.position.set(x, y, z); this.mesh.scale.set(r, L, r); this.mesh.quaternion.setFromUnitVectors(Beam.dn, d.divideScalar(L)); }
}
