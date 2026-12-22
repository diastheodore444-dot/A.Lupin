import * as THREE from 'three';
import { h, root, Screen } from '../ui/ui';
import { sfx } from '../audio/audio';

/** A Christmas greeting from Lupin on the title screen, for whoever clicks or taps him. It works on 24 and 25 December 2026 only, by the player's own clock, and never again. */
const FROM = +new Date(2026, 11, 24), TO = +new Date(2026, 11, 26);
export const isNoel = () => { const t = Date.now(); return t >= FROM && t < TO; };

const BULBS = ['#ff3048', '#ffc62e', '#5fdc8a', '#4ae0d0'], INK = '#0d0a14';
/** One swag of fairy lights; the bulbs hang on the curve of the wire. */
const swag = (n: number) => `<svg viewBox="0 0 200 56"><path d="M0 3Q100 63 200 3" fill="none" stroke="${INK}" stroke-width="3"/>${[20, 60, 100, 140, 180].map((x, i) => { const u = x / 200, y = 3 + 120 * u * (1 - u), k = n * 5 + i; return `<g class="b${k % 3}" fill="${BULBS[k % 4]}" transform="translate(${x} ${y.toFixed(1)}) rotate(${(0.5 - u) * 28})"><circle cy="9" r="13" opacity=".28"/><path d="M-3 0h6v4h-6z" fill="${INK}"/><path d="M0 19C-7 14-6 4 0 3C6 4 7 14 0 19Z" stroke="${INK}" stroke-width="2"/></g>`; }).join('')}</svg>`;
const BALLOON = 'M228 134C190 143 110 144 62 132C14 120 4 96 6 70C8 30 50 8 148 6C240 4 290 26 292 68C293 88 284 104 268 115C278 146 304 184 340 206C296 196 252 168 228 134Z', LEAF = 'M0 0C6-10 13-7 18-13C23-7 30-10 36 0C30 10 23 7 18 13C13 7 6 10 0 0Z';
const HOLLY = `<g transform="translate(40 22)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><g fill="#1f9d5a"><path d="${LEAF}" transform="rotate(-152)"/><path d="${LEAF}" transform="rotate(-24)"/></g><g fill="#ff3048"><circle cx="-5" cy="-3" r="6"/><circle cx="6" cy="-2" r="6"/><circle cx="0" cy="7" r="6"/></g></g>`;

/** Fairy lights along the top, and a comic balloon whose tail stays beside Lupin's mouth. Both appear for ten seconds after a click on him. */
export class Noel {
  private el = h('noel', `<div class="lights">${[...Array(14)].map((_, n) => swag(n)).join('')}</div><div class="say"><div class="pop"><svg viewBox="0 0 346 212"><path d="${BALLOON}" fill="#d3152f" stroke="${INK}" stroke-width="5" transform="translate(5 5)"/><path d="${BALLOON}" fill="#fff4dc" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>${HOLLY}</svg><p>Merry Christmas <b>${[...'Augustin!'].map((c, i) => `<i style="--i:${i};color:${['#e0182f', '#1f9d5a', '#f5a800'][i % 3]}">${c}</i>`).join('')}</b></p></div></div>`);
  private say = this.el.querySelector<HTMLElement>('.say')!; private v = new THREE.Vector3();
  private box = [0, 0, 0, 0]; private timer = 0;
  private over = (e: MouseEvent) => { const [l, t, r, b] = this.box; return !!Screen.top?.el.querySelector('.title1') && !(e.target as Element | null)?.closest?.('button') && e.clientX > l && e.clientX < r && e.clientY > t && e.clientY < b; };
  private move = (e: MouseEvent) => { document.documentElement.classList.toggle('onlupin', this.over(e)); };
  private click = (e: MouseEvent) => { if (!this.over(e)) return; sfx('sparkle'); this.el.remove(); root().prepend(this.el); clearTimeout(this.timer); this.timer = window.setTimeout(() => this.el.remove(), 10000); };
  constructor() { addEventListener('click', this.click); addEventListener('pointermove', this.move); }
  place(cam: THREE.Camera, x: number, y: number, z: number) { cam.updateMatrixWorld(); const v = this.v, at = (dx: number, dy: number) => { v.set(x + dx, y + dy, z).project(cam); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; }; const [l, t] = at(0.75, 2.9), [r, b] = at(-0.75, -0.1); this.box = [l, t, r, b]; v.set(x + 0.42, y + 1.16, z + 0.1).project(cam); this.say.style.transform = `translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - v.y * 0.5) * innerHeight).toFixed(1)}px)`; }
  remove() { clearTimeout(this.timer); removeEventListener('click', this.click); removeEventListener('pointermove', this.move); document.documentElement.classList.remove('onlupin'); this.el.remove(); }
}
