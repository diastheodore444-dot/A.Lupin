import * as THREE from 'three';
import { engine, release, type GameScene } from '../core/engine';
import { getWorld } from '../street/world';
import { Player } from './player';
import { music, audio } from '../audio/audio';
import { FACE } from '../gfx/textures';

/** Lupin on a rooftop above Paris, behind the title menu. */
export class TitleScene implements GameScene {
  w = getWorld(); scene = this.w.scene; camera = new THREE.PerspectiveCamera(42, 1.7, 0.2, 700); pl: Player; private t = 0; private p = new THREE.Vector3(-20, 14.42, 32.4);
  constructor() { this.w.reset(); this.pl = new Player(this.w.ph, this.w.fx); this.w.sys.add(this.pl.ch); this.scene.add(this.pl.group); this.pl.place(this.p.x, this.p.y, this.p.z, 2.75); this.pl.state = 'locked'; }
  enter() { this.w.light(); music('title'); audio.setLayer('chase', 0); }
  exit() { this.scene.remove(this.pl.group); release(this.pl.group); this.w.reset(); }
  update(dt: number, raw: number) { this.t += raw; const w = this.w, p = this.p, s = Math.sin(this.t * 0.12); this.pl.ch.yaw = this.pl.yaw = 2.5; this.pl.ch.x = p.x; this.pl.ch.y = p.y; this.pl.ch.z = p.z; if (Math.floor(this.t / 9) % 2) { if (this.pl.ch.clip !== 'Bow') this.pl.ch.play('Bow', { restart: true, loop: false, onEnd: () => this.pl.ch.play('Idle') }); } else this.pl.ch.play('Idle'); this.pl.ch.setFace(FACE.happy); w.life.update(dt, this.t, p.x, p.z, p.y, 23.05); this.camera.position.set(p.x + 3.3 + s * 0.5, p.y + 1.55 + Math.sin(this.t * 0.2) * 0.1, p.z - 5.2 + s * 0.3); this.camera.lookAt(p.x + 1.9, p.y + 1.35, p.z + 1); w.sky.update(dt, 23.05, this.camera.position, p); w.sys.update(dt, this.camera); this.pl.cape.wind.set(-6 + Math.sin(this.t * 1.7) * 3, 3, -7); this.pl.cape.update(dt, p.y); w.fx.update(dt); engine.post.u.uExpo.value = 1; }
}
