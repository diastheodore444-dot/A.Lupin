import './style.css';
import { icon, iconAtlas } from '../gfx/icons';
import { device } from '../core/device';
import { input } from '../core/input';
import { sfx } from '../audio/audio';

export const root = () => document.getElementById('ui')!;
export function initUI() { const f = () => { const fs = device.mobile ? Math.max(9.5, Math.min(17, innerHeight / 33, innerWidth / 62)) : Math.max(9, Math.min(innerHeight / 54, innerWidth / 92)); const s = document.documentElement.style; s.fontSize = fs + 'px'; s.setProperty('--ip', (device.mobile ? fs * 0.8 : 16 * Math.max(0.75, Math.round((fs / 20) * 4) / 4)) + 'px'); }; f(); device.onSwitch.push(f); addEventListener('resize', f); document.documentElement.style.setProperty('--atlas', `url(${iconAtlas().toDataURL()})`); }
export function h(cls: string, html = '', tag = 'div'): HTMLElement { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; }
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Icons on the thumb buttons of the mobile version. */
export const FINGER: Partial<Record<Parameters<typeof input.label>[0], string>> = { use: 'glove', jump: 'up', low: 'foot', grapple: 'cane', gadget: 'smoke', disguise: 'mask', focus: 'monocle', signal: 'talk', map: 'pin', party: 'phonering', pause: 'pauseb' };
export const key = (a: Parameters<typeof input.label>[0]) => (input.device === 'touch' ? (a === 'back' ? '' : FINGER[a] ? `<kbd class="tk">${icon(FINGER[a]!, 1.5)}</kbd>` : `<kbd>${input.label(a)}</kbd>`) : `<kbd>${input.label(a)}</kbd>`);
/** The keys (or the stick) that steer: sideways only, or in every direction. */
export const steer = (all = false) => (input.device !== 'kb' ? key('left') : (all ? (['up', 'left', 'down', 'right'] as const) : (['left', 'right'] as const)).map(key).join(''));

/** Full-screen menus. Handles mouse, keyboard and gamepad focus in one place. */
export class Screen {
  el: HTMLElement; private items: HTMLElement[] = []; private idx = -1; onBack: (() => void) | null = null; closed = false; static stack: Screen[] = []; grid = 1; pauses = true; onUpdate: ((dt: number) => void) | null = null; private prevUI = false;
  constructor(cls = '', html = '') { this.el = h('screen fade ' + cls, html); root().append(this.el); this.prevUI = input.ui; Screen.stack.push(this); input.setUI(true); this.refresh(); }
  /** Re-reads the focusable buttons after the content has changed. */
  refresh(sel = -1) { this.items = [...this.el.querySelectorAll<HTMLElement>('button:not(:disabled),.card,[data-nav]')]; this.items.forEach((b, i) => { if (b.dataset.wired) return; b.dataset.wired = '1'; b.addEventListener('mouseenter', () => { this.focus(this.items.indexOf(b), false); void i; }); b.addEventListener('click', () => sfx('ui_ok')); }); if (sel >= 0) this.focus(sel, false); else if (input.device === 'pad' && this.items.length) this.focus(0, false); }
  focus(i: number, snd = true) { if (!this.items.length) return; i = (i + this.items.length) % this.items.length; if (i === this.idx && this.items[i].classList.contains('sel')) return; this.items.forEach(b => b.classList.remove('sel')); this.idx = i; this.items[i].classList.add('sel'); if (snd) this.items[i].scrollIntoView({ block: 'nearest' }); sfx('ui_move', { vol: 0.5 }); }
  on(sel: string, fn: (e: HTMLElement) => void) { this.el.querySelectorAll<HTMLElement>(sel).forEach(e => e.addEventListener('click', () => { if (!this.closed) fn(e); })); return this; }
  update(dt: number) { this.onUpdate?.(dt); if (this.closed) return; const t = document.activeElement; if (t && /INPUT/.test(t.tagName)) return; const k = this.grid; if (input.hit('right') || (k === 1 && input.hit('down'))) this.focus(this.idx + 1); else if (input.hit('left') || (k === 1 && input.hit('up'))) this.focus(this.idx - 1); else if (input.hit('down')) this.focus(this.idx < 0 ? 0 : Math.min(this.items.length - 1, this.idx + k)); else if (input.hit('up')) this.focus(Math.max(0, this.idx - k)); if (input.hit('ok') && this.idx >= 0 && this.items[this.idx]?.classList.contains('sel')) { input.consume('ok'); input.consume('use'); input.consume('jump'); this.items[this.idx].click(); } else if (input.hit('back') && this.onBack) { input.consume('back'); input.consume('pause'); sfx('ui_back'); this.onBack(); } }
  close() { if (this.closed) return; this.closed = true; this.el.remove(); const i = Screen.stack.indexOf(this); if (i >= 0) Screen.stack.splice(i, 1); if (!Screen.stack.length && !this.prevUI) input.setUI(false); }
  static get top() { return Screen.stack[Screen.stack.length - 1] ?? null; } static get paused() { return Screen.stack.some(s => s.pauses); } static closeAll() { for (const s of [...Screen.stack]) s.close(); }
}
/** Runs the open menu; true while one is open. */
let grab: HTMLElement | null = null, looseT = 0;
export function updateScreens(dt: number) { looseT = input.loose && !Screen.top ? looseT + dt : 0; if (looseT > 1.2 && !grab) { grab = document.createElement('div'); grab.className = 'grab px'; grab.textContent = 'Click to look around with the mouse'; document.getElementById('ui')!.append(grab); } else if (!looseT && grab) { grab.remove(); grab = null; } const s = Screen.top; if (!s) return false; s.update(dt); return true; }
