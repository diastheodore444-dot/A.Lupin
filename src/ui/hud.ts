import { h, key, root } from './ui';
import { icon } from '../gfx/icons';
import { fmtMoney } from '../core/math';
import { input, type Action } from '../core/input';
import { FACE } from '../gfx/textures';
import { portrait } from '../gfx/portrait';
import { CAST, type CastId } from '../story/cast';
import { sfx } from '../audio/audio';
import { device } from '../core/device';
import { touch, type Slot } from './touch';

const PITCH: Partial<Record<CastId, number>> = { victoire: 1.45, gilbert: 1.25, grognard: 0.65, josine: 1.35, ganimard: 0.78, sholmes: 0.92, countess: 1.5 };

/** In-game overlay shared by streets, heists and chases. Only touches the DOM when a value changes. */
export class HUD {
  el = h('hud'); private c = new Map<string, unknown>(); private toastEl: HTMLElement; private feedEl: HTMLElement; private promptEl: HTMLElement; private comboEl: HTMLElement; private tipEl: HTMLElement; private tipT = 0; map: HTMLCanvasElement; private money: HTMLElement;
  constructor() {
    this.el.style.inset = '0'; this.el.innerHTML = `<div class="xp"><i></i></div><div class="tl sh"><div class="money">${icon('bag', 3)}<span></span></div><div class="bank"></div></div><div class="tc sh"><div class="clock"></div><div class="stars"></div><div class="evade"></div></div><canvas class="map" width="176" height="176"></canvas><div class="zone sh"></div><div class="goals sh"></div><div class="feed sh"></div><div class="bl"><div class="perks"></div><div class="pips"></div></div><div class="br"></div><div class="flair"><b></b><i><u></u></i></div><div class="cover" style="display:none"><span></span><i><u></u></i></div><div class="combo sh" style="display:none"><div class="n"></div><div class="w"></div><div class="bar"><i></i></div></div><div class="toast sh"></div><div class="prompt" style="display:none"></div><div class="tip" style="display:none"></div><div class="say px" style="display:none"><canvas width="96" height="96"></canvas><div><b></b><span></span></div></div>`;
    root().append(this.el); const q = (s: string) => this.el.querySelector<HTMLElement>(s)!; this.toastEl = q('.toast'); this.feedEl = q('.feed'); this.promptEl = q('.prompt'); this.comboEl = q('.combo'); this.tipEl = q('.tip'); this.map = q('.map') as HTMLCanvasElement; this.money = q('.money');
    const P = this.promptEl; let pd: Action | null = null; const off = () => { if (pd) input.finger(pd, false); pd = null; }; P.addEventListener('pointerdown', e => { if (!device.mobile || !input.want) return; e.preventDefault(); off(); pd = input.want; input.finger(pd, true); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) P.addEventListener(n, off); this.map.addEventListener('pointerdown', () => { if (device.mobile) input.tapped('map'); });
  }
  private set(k: string, v: unknown, fn: () => void) { if (this.c.get(k) === v) return; this.c.set(k, v); fn(); } private q(s: string) { return this.el.querySelector<HTMLElement>(s)!; }
  show(on: boolean) { this.el.style.display = on ? '' : 'none'; }
  hide(...parts: string[]) { for (const p of parts) this.q('.' + p).style.display = 'none'; }
  cash(bag: number, bank: number | null, greed = 1) { this.set('bag', Math.round(bag), () => { this.money.querySelector('span')!.textContent = fmtMoney(bag); this.money.classList.remove('bump'); void this.money.offsetWidth; this.money.classList.add('bump'); }); this.set('bank', bank + '|' + greed.toFixed(1), () => { this.q('.bank').innerHTML = (bank === null ? '' : `${icon('metro', 1)} ${fmtMoney(bank)} banked`) + (greed > 1.04 ? ` <span class="greed">Greed ×${greed.toFixed(1)}</span>` : ''); }); }
  xp(f: number, lvl: number) { this.set('xp', Math.round(f * 200), () => { this.q('.xp i').style.width = f * 100 + '%'; }); void lvl; }
  clock(t: string, cls = '') { this.set('clk', t + cls, () => { const e = this.q('.clock'); e.textContent = t; e.className = 'clock ' + cls; }); }
  stars(n: number, frac: number, seen: boolean, msg = '') { this.set('st', n + '|' + seen, () => { const e = this.q('.stars'); e.innerHTML = n > 0 ? Array.from({ length: 5 }, (_, i) => icon(i < n ? (seen ? 'starRed' : 'starBlue') : 'starOff', 1.5)).join('') : ''; e.className = 'stars' + (seen ? ' hot' : ''); }); this.set('ev', msg, () => { this.q('.evade').textContent = msg; }); void frac; }
  pips(n: number, max: number) { this.set('pip', n + '/' + max, () => { this.q('.pips').innerHTML = Array.from({ length: max }, (_, i) => icon(i < n ? 'heart' : 'heartOff', 2)).join(''); }); }
  perks(list: { icon: string; lv: number }[]) { this.set('pk', JSON.stringify(list), () => { this.q('.perks').innerHTML = list.map(p => `<div class="perk">${icon(p.icon, 1.5)}${p.lv > 1 ? `<b>${p.lv}</b>` : ''}</div>`).join(''); }); }
  slots(list: Slot[]) { if (device.mobile) { touch.slots(list); return; } this.set('sl', JSON.stringify(list), () => { this.q('.br').innerHTML = list.map(s => `<div class="slot${s.sel ? ' sel' : ''}${s.no ? ' no' : ''}">${s.cd ? `<div class="cd" style="transform:scaleY(${s.cd})"></div>` : ''}<small>${s.key}</small>${icon(s.icon, 2.5)}${s.n !== undefined ? `<b class="sh">${s.n}</b>` : ''}</div>`).join(''); }); }
  zone(n: string) { this.set('zn', n, () => { this.q('.zone').textContent = n; }); }
  goals(list: { t: string; done?: boolean; icon?: string }[]) { this.set('gl', JSON.stringify(list), () => { this.q('.goals').innerHTML = list.map(g => `<div class="${g.done ? 'done' : ''}">${g.t} ${icon(g.done ? 'check' : g.icon ?? 'pin', 1)}</div>`).join(''); }); }
  prompt(a: Action | null, text = '', o: { bad?: boolean; hold?: number } = {}) { const k = a ? a + text + !!o.bad : ''; input.want = o.bad ? null : a; this.set('pr', k, () => { this.promptEl.style.display = a ? '' : 'none'; if (a) { this.promptEl.className = 'prompt' + (o.bad ? ' bad' : ''); this.promptEl.innerHTML = `${o.bad ? '' : key(a)} ${text}<div class="bar" style="display:none"><i></i></div>`; } }); if (a) { const b = this.promptEl.querySelector<HTMLElement>('.bar')!; const v = o.hold ?? 0; this.set('ph', Math.round(v * 40), () => { b.style.display = v > 0 ? '' : 'none'; (b.firstChild as HTMLElement).style.width = v * 100 + '%'; }); } }
  combo(n: number, word: string, left: number) { this.set('cn', n + word, () => { this.comboEl.style.display = n > 1 ? '' : 'none'; this.q('.combo .n').textContent = '×' + n; this.q('.combo .w').textContent = word; this.comboEl.classList.remove('hit'); void this.comboEl.offsetWidth; this.comboEl.classList.add('hit'); }); this.set('cl', Math.round(left * 60), () => { this.q('.combo .bar i').style.width = left * 100 + '%'; }); }
  /** Style meter: rank word and how far to the next one. */
  flair(word: string, f: number, k: number, col: string, hot: number) { this.set('fl', word, () => { const e = this.q('.flair'); e.style.display = word ? '' : 'none'; e.querySelector('b')!.innerHTML = `${word}<small>×${k}</small>`; e.style.setProperty('--fc', col); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); }); this.set('flf', Math.round(f * 60), () => { this.q('.flair u').style.width = f * 100 + '%'; }); void hot; }
  cover(label: string, f: number, ic = 'mask') { this.set('cv', label + ic, () => { const e = this.q('.cover'); e.style.display = label ? '' : 'none'; e.querySelector('span')!.innerHTML = `${icon(ic, 1.4)} ${label}`; }); this.set('cvf', Math.round(f * 50), () => { const u = this.q('.cover u'); u.style.width = f * 100 + '%'; u.style.background = f < 0.35 ? 'var(--red)' : ''; }); }
  feed(ic: string, name: string, v?: string) { const e = h('', `${icon(ic, 1.5)}<span>${name}</span>${v ? `<b>${v}</b>` : ''}`); this.feedEl.prepend(e); while (this.feedEl.children.length > 6) this.feedEl.lastChild!.remove(); setTimeout(() => { e.style.opacity = '0'; setTimeout(() => e.remove(), 400); }, 2600); }
  toast(t1: string, t2 = '', ms = 2200) { for (const c of this.toastEl.children) if (c.firstElementChild?.textContent === t1 && (c as HTMLElement).style.opacity !== '0') return; const e = h('', `<div class="t1">${t1}</div>${t2 ? `<div class="t2">${t2}</div>` : ''}`); this.toastEl.append(e); while (this.toastEl.children.length > 2) this.toastEl.firstChild!.remove(); setTimeout(() => { e.style.opacity = '0'; setTimeout(() => e.remove(), 350); }, ms); }
  tip(html: string, sec = 6) { this.tipEl.innerHTML = html; this.tipEl.style.display = ''; this.tipT = sec; }
  private sayT = 0; private sayQ: { id: CastId; text: string; face: keyof typeof FACE }[] = []; private sayN = 0; private sayS = ''; private sayM = 0;
  /** A short remark in the corner. The game goes on. */
  say(id: CastId, text: string, face: keyof typeof FACE = 'neutral', now = true) { if (now) { this.sayQ.length = 0; this.sayT = 0; } if (this.sayQ.length < 3) this.sayQ.push({ id, text, face }); }
  get saying() { return this.sayT > 0 || this.sayQ.length > 0; }
  private speak(dt: number) {
    const e = this.q('.say'); if (this.sayT > 0) { this.sayT -= dt; if (this.sayN < this.sayS.length) { this.sayN = Math.min(this.sayS.length, this.sayN + dt * 48); this.set('say', Math.floor(this.sayN), () => { e.querySelector('span')!.textContent = this.sayS.slice(0, Math.floor(this.sayN)); }); this.sayM -= dt; if (this.sayM <= 0) { this.sayM = 0.09; sfx('mumble', { vol: 0.22, rate: (PITCH[e.dataset.who as CastId] ?? 1) * (0.94 + Math.random() * 0.12) }); } } if (this.sayT <= 0 && !this.sayQ.length) e.style.display = 'none'; return; }
    const q = this.sayQ.shift(); if (!q) return; e.style.display = ''; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); e.dataset.who = q.id; const c = e.querySelector('canvas')!; c.getContext('2d')!.clearRect(0, 0, 96, 96); c.getContext('2d')!.drawImage(portrait(q.id, FACE[q.face]), 0, 0); const b = e.querySelector('b')!; b.textContent = CAST[q.id].name; b.style.color = '#' + ((CAST[q.id] as { col?: number }).col ?? 0xffc83a).toString(16).padStart(6, '0'); this.sayS = q.text; this.sayN = 0; this.sayT = 1.7 + q.text.length * 0.045; e.querySelector('span')!.textContent = '';
  }
  update(dt: number) { this.speak(dt); if (this.tipT > 0) { this.tipT -= dt; if (this.tipT <= 0) this.tipEl.style.display = 'none'; } }
  get tipping() { return this.tipT > 0; }
  destroy() { this.el.remove(); }
}
