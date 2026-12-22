import * as THREE from 'three';
import { shared } from '../gfx/worldmat';
import { CharSystem } from '../gfx/chars';
import { FX } from '../gfx/fx';
import { makeHalos } from '../gfx/halos';
import { Sky } from '../gfx/sky';
import { Physics } from '../game/physics';
import { buildCity, METROS, type City } from './citymap';
import { CityLife } from './life';
import { makeWater } from './water';
import { Lines } from './lines';
import { weatherOf } from '../gfx/weather';
import { save } from '../core/save';

/** Paris is expensive to build, so one copy is shared by the streets and every chase. */
export class World {
  scene = new THREE.Scene(); city: City; ph = new Physics(); fx = new FX(); life: CityLife; sky: Sky; sys = new CharSystem(); map: HTMLCanvasElement; lines: Lines;
  constructor() { /* the city outlives every scene that plays in it */ this.scene.userData.keep = true; this.city = buildCity(); this.life = new CityLife(this.city, this.ph, this.fx); this.ph.setStatic(this.city.solid); this.sky = new Sky(this.scene); this.lines = new Lines(this.city, this.ph); this.scene.add(this.lines.mesh, this.city.group, makeHalos(this.city.out.halos), this.life.group, this.fx.group, makeWater(this.sky.fog), this.sys.group); this.map = this.drawMap(); }
  light() { shared.uLight.value = this.city.lightTex; shared.uLightRect.value.set(...this.city.lightRect); shared.uLightK.value.set(1, 0.16); shared.uEmis.value = 1; shared.uCut.value.w = 0; }
  reset() { this.sys.clear(); this.fx.clear(); this.life.carsStopped = false; this.life.obstacles.length = 0; this.life.onHonk = null; this.life.onScatter = null; this.sky.precip.set(weatherOf(save.night), true); }
  /** Street map, 2 px per metre, with (0,0) at world (-146,-156). */
  private drawMap() {
    const nav = this.city.nav, S = 2, c = document.createElement('canvas'); c.width = nav.w * S; c.height = nav.h * S; const g = c.getContext('2d')!; const im = g.createImageData(nav.w, nav.h); const pal: Record<number, number[]> = { 0: [44, 32, 92], 1: [124, 108, 178], 2: [70, 60, 112], 3: [168, 156, 214], 4: [58, 122, 92] };
    for (let i = 0; i < nav.w * nav.h; i++) { const z = nav.z0 + Math.floor(i / nav.w), x = nav.x0 + (i % nav.w); let p = pal[nav.grid[i]]; if (z >= 98 && z < 140 && nav.grid[i] === 0) p = z < 103 || z >= 135 ? [96, 84, 146] : [40, 92, 196]; if (nav.grid[i] === 1 && x < -46 && z > 27 && z < 88) p = [74, 134, 104]; im.data.set([p[0], p[1], p[2], 255], i * 4); }
    const t = document.createElement('canvas'); t.width = nav.w; t.height = nav.h; t.getContext('2d')!.putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, c.width, c.height); const P = (x: number, z: number): [number, number] => [(x - nav.x0) * S, (z - nav.z0) * S];
    for (const r of this.city.out.roofs) { g.beginPath(); r.poly.forEach(([x, z], i) => { const q = P(x, z); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.closePath(); const k = Math.min(1, r.y / 26); g.fillStyle = `rgb(${52 + k * 34},${38 + k * 26},${108 + k * 56})`; g.fill(); g.strokeStyle = '#1a1238'; g.lineWidth = 1; g.stroke(); }
    const land = (x: number, z: number, w: number, h: number, col: string) => { const q = P(x, z); g.fillStyle = col; g.fillRect(q[0], q[1], w * S, h * S); }; land(-120, -69, 40, 30, '#c98a3a'); land(-4, -17, 44, 21, '#c9b06a'); land(66, -142, 60, 44, '#b8703a'); land(-4, 50, 16, 16, '#7ad0ff'); land(-8, -136, 16, 18, '#fff1d0'); for (const [a, b] of [[-104, 164], [-82, 164], [-104, 186], [-82, 186]]) land(a, b, 6, 6, '#ffb84a');
    return c;
  }
}
let W: World | null = null; export const getWorld = () => (W ??= new World()); export { METROS };
