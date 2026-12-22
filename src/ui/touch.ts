import './mobile.css';
import { device } from '../core/device';
import { engine } from '../core/engine';
import { input, type Action } from '../core/input';
import { save } from '../core/save';
import { icon } from '../gfx/icons';
import { room } from '../online/room';
import { FINGER, h } from './ui';

export type Slot = { a?: string; icon: string; key: string; n?: number | string; sel?: boolean; no?: boolean; cd?: number };
/** A thumb button: rem from the right and bottom edge to its middle, and its size. `need`: only there while the scene lists it. */
type Pad = { a: string; x: number; y: number; s: number; ic?: string; need?: boolean; want?: boolean; left?: boolean; t?: string };
const USE: Pad = { a: 'use', x: 13.6, y: 4.7, s: 7.2 }, JUMP: Pad = { a: 'jump', x: 5.2, y: 5.4, s: 7.2 }, LOW: Pad = { a: 'low', x: 4.5, y: 12.8, s: 5.6 }, GO: Pad = { a: 'low', x: 9, y: 5, s: 6, left: true, ic: 'cross', t: 'Let go' };
const PADS: Record<string, Pad[]> = {
  street: [USE, JUMP, LOW, { a: 'grapple', x: 11.2, y: 11.9, s: 5.6 }, { a: 'gadget', x: 17.6, y: 10.9, s: 4.7 }, { a: 'disguise', x: 20.6, y: 5, s: 4.7 }, { a: 'focus', x: 10.2, y: 17.7, s: 4.4 }],
  heist: [USE, JUMP, LOW, { a: 'g1', x: 11, y: 11.8, s: 5, need: true }, { a: 'g2', x: 16.7, y: 11.2, s: 5, need: true }, { a: 'g3', x: 20.8, y: 7, s: 5, need: true }, { a: 'focus', x: 9.8, y: 17.4, s: 4.3 }, { a: 'signal', x: 15.2, y: 16.8, s: 4.7, need: true }, { a: 'disguise', x: 20.6, y: 13.4, s: 4.7, need: true }],
  roof: [{ ...USE, a: 'grapple' }, JUMP, LOW, { a: 'gadget', x: 11.6, y: 11.9, s: 5.2 }],
  car: [{ a: 'jump', x: 5.2, y: 5.4, s: 7.2 }, { a: 'low', x: 13.6, y: 4.7, s: 7.2 }, { a: 'gadget', x: 4.7, y: 12.8, s: 5.6 }, { a: 'use', x: 12, y: 13, s: 6.4, ic: 'cane', want: true }],
  balloon: [{ ...USE, ic: 'bottle' }, { ...JUMP, ic: 'burner' }, { a: 'gadget', x: 4.5, y: 12.8, s: 5.6 }, { a: 'low', x: 11.6, y: 11.9, s: 5.2, ic: 'balloon', t: 'Down' }],
  hideout: [USE, JUMP, LOW], lift: [GO], dial: [USE, GO],
  dance: [{ a: 'left', x: 6, y: 6, s: 8, left: true, t: '◀' }, { a: 'up', x: 15.5, y: 6, s: 8, left: true, t: '▲' }, { a: 'down', x: 15.5, y: 6, s: 8, t: '▼' }, { a: 'right', x: 6, y: 6, s: 8, t: '▶' }],
};
const DOWN: Record<string, string> = { left: 'arr', up: 'arr', down: 'arr', right: 'arr' };

/** The mobile version's controls. The left thumb walks (a gentle push sneaks), the right thumb looks, and the buttons take over the icons, counts and cooldowns that the computer version shows in the corner. */
class Touch {
  el!: HTMLElement; private pads!: HTMLElement; private top!: HTMLElement; private ring!: HTMLElement; private kind = ''; private list: Slot[] = []; private memo = new Map<string, string>(); private wheel = false; private seen = '';
  private stick: { id: number; x: number; y: number } | null = null; private looks = new Map<number, { x: number; y: number; d: number; t: number; b?: HTMLElement }>(); private held = new Map<number, { a: string; b: HTMLElement }>();
  init() {
    const e = (this.el = h('touch')); e.id = 'touch'; e.innerHTML = '<div class="stick"><i></i></div><div class="pads"></div><div class="trow"></div>'; document.body.insertBefore(e, document.getElementById('ui')); this.ring = e.querySelector('.stick')!; this.pads = e.querySelector('.pads')!; this.top = e.querySelector('.trow')!;
    const turn = h('turn', `<div>${icon('phone', 5)}</div><b>Turn your phone sideways</b><span>If nothing happens, switch off the rotation lock.</span>`); turn.id = 'turn'; document.body.append(turn); try { matchMedia('(orientation: portrait)').addEventListener('change', q => { if (q.matches && device.mobile && !input.ui) input.onLockLost?.(); }); } catch { /* old browser */ }
    e.addEventListener('pointerdown', q => this.down(q)); e.addEventListener('pointermove', q => this.move(q)); for (const n of ['pointerup', 'pointercancel'] as const) e.addEventListener(n, q => this.up(q)); e.addEventListener('contextmenu', q => q.preventDefault()); document.addEventListener('gesturestart', q => { if (device.mobile) q.preventDefault(); });
    input.onClear = () => { for (const q of this.held.values()) q.b.classList.remove('on'); this.held.clear(); this.knob(0, 0); };
  }
  private get rem() { return parseFloat(document.documentElement.style.fontSize) || 12; }
  private knob(x: number, y: number) { (this.ring.firstChild as HTMLElement).style.transform = `translate(${x * 3.4}rem,${-y * 3.4}rem)`; }
  private down(e: PointerEvent) {
    e.preventDefault(); try { this.el.setPointerCapture(e.pointerId); } catch { /* gone already */ } const b = (e.target as HTMLElement).closest<HTMLElement>('[data-b]');
    if (b) { const a = b.dataset.b!; if (a === 'emote') { this.wheel = !this.wheel; this.seen = ''; return; } if (/^e\d$/.test(a)) { this.wheel = false; this.seen = ''; input.tapped(a as Action); return; } b.classList.add('on'); try { if (save.set.shake > 0) navigator.vibrate?.(8); } catch { /* not allowed */ } if (/^g\d$/.test(a)) { input.tapped(a as Action); input.tapped('gadget'); } else input.finger(a as Action, true); this.held.set(e.pointerId, { a, b }); this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, d: 0, t: e.timeStamp, b }); return; }
    if (input.tap === 'lift') { input.tapped('use'); return; }
    if (e.clientX < innerWidth * 0.42 && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const r = this.rem, m = 5 * r; this.ring.style.left = Math.max(m, e.clientX) + 'px'; this.ring.style.top = Math.min(innerHeight - m, Math.max(m, e.clientY)) + 'px'; this.ring.classList.add('on'); }
    else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, d: 0, t: e.timeStamp });
  }
  private move(e: PointerEvent) {
    const s = this.stick; if (s?.id === e.pointerId) {
      if (input.ui) return; const R = 4.2 * this.rem; let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy); if (d > R * 1.4) { const k = (d - R * 1.4) / d; s.x += dx * k; s.y += dy * k; dx *= 1 - k; dy *= 1 - k; } const l = Math.min(1, d / R), q = d ? (l < 0.14 ? 0 : Math.min(1, l / 0.86)) / Math.hypot(dx, dy) : 0; let x = dx * q, y = -dy * q; if (this.kind === 'car' && Math.abs(y) < 0.6) y = 0; input.stick.x = x || 0; input.stick.y = y || 0; this.knob((dx / R) * Math.min(1, R / Math.max(1, d)), (-dy / R) * Math.min(1, R / Math.max(1, d))); return;
    }
    const q = this.looks.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.d += Math.hypot(dx, dy); q.x = e.clientX; q.y = e.clientY; if (!input.ui && (!q.b || q.d > 14)) input.swipe(dx, dy);
  }
  private up(e: PointerEvent) {
    if (this.stick?.id === e.pointerId) { this.stick = null; input.stick.x = input.stick.y = 0; this.knob(0, 0); this.ring.classList.remove('on'); this.ring.style.left = this.ring.style.top = ''; }
    const b = this.held.get(e.pointerId); if (b) { b.b.classList.remove('on'); this.held.delete(e.pointerId); if (!/^g\d$/.test(b.a)) input.finger(b.a as Action, false); }
    const q = this.looks.get(e.pointerId); this.looks.delete(e.pointerId); if (q && !q.b && input.tap === 'dial' && q.d < 12 && e.timeStamp - q.t < 350) input.tapped('use');
  }
  slots(list: Slot[]) { this.list = list; }
  update() {
    const on = device.mobile, s = engine.current, kind = on && input.device === 'touch' && !input.ui && s?.touch ? (input.arrows ? 'dance' : input.tap || s.touch) : ''; this.el.style.display = on ? '' : 'none'; if (!on) return;
    if (kind !== this.kind) { this.kind = kind; this.memo.clear(); this.seen = ''; if (!kind) this.list = []; this.pads.innerHTML = (PADS[kind] ?? []).map(p => `<div class="tb ${DOWN[p.a] ?? ''}" data-b="${p.a}" style="${p.left ? 'left' : 'right'}:${p.x - p.s / 2}rem;bottom:${p.y - p.s / 2}rem;width:${p.s}rem;height:${p.s}rem"></div>`).join(''); this.el.classList.toggle('live', !!kind); this.el.classList.toggle('nostick', kind === 'lift' || kind === 'dance'); }
    if (!kind) { this.top.style.display = 'none'; return; }
    for (const p of PADS[kind]) { const q = this.list.find(l => l.a === p.a), hot = input.want === p.a, show = p.need ? !!q : p.want ? !!input.want : true, ic = q?.icon ?? p.ic ?? FINGER[p.a as Action] ?? 'glove', key = [show, hot, ic, q?.n, q?.sel, q?.no, q?.cd].join(); if (this.memo.get(p.a) === key) continue; this.memo.set(p.a, key); const b = this.pads.querySelector<HTMLElement>(`[data-b="${p.a}"]`)!; b.style.display = show ? '' : 'none'; b.classList.toggle('hot', hot); b.classList.toggle('sel', !!q?.sel); b.classList.toggle('no', !!q?.no); b.innerHTML = p.t && DOWN[p.a] ? p.t : `${q?.cd ? `<u style="transform:scaleY(${q.cd})"></u>` : ''}${icon(ic, p.s * 0.62)}${p.t ? `<small>${p.t}</small>` : ''}${q?.n !== undefined && q.n !== '' ? `<b>${q.n}</b>` : ''}`; }
    const street = s!.touch === 'street', E = String(save.look.emotes ?? 'Bow,Dance,Taunt,Cheer').split(','), row = kind === 'lift' || kind === 'dial' || kind === 'dance' ? '' : `${this.wheel && street ? E.map((n, i) => `<div class="tb em" data-b="e${i + 1}">${n}</div>`).join('') : ''}${street && room.code ? `<div class="tb" data-b="party">${icon('phonering', 2)}</div>` : ''}${street ? `<div class="tb" data-b="emote">${icon('dance', 2)}</div>` : ''}${s!.touch === 'hideout' ? `<div class="tb" data-b="map">${icon('pin', 2)}</div>` : ''}<div class="tb" data-b="pause">${icon('pauseb', 2)}</div>`;
    if (row !== this.seen) { this.seen = row; this.top.innerHTML = row; this.top.style.display = row ? '' : 'none'; }
  }
}
export const touch = new Touch();
