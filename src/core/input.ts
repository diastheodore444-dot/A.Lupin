import { clamp } from './math';
import { device } from './device';

export type Action = 'jump' | 'low' | 'use' | 'grapple' | 'gadget' | 'disguise' | 'signal' | 'focus' | 'map' | 'pause' | 'g1' | 'g2' | 'g3' | 'g4' | 'left' | 'right' | 'up' | 'down' | 'ok' | 'back' | 'party' | 'e1' | 'e2' | 'e3' | 'e4';

const KEYS: Record<string, Action[]> = {
  Space: ['jump', 'ok'], ShiftLeft: ['low'], ShiftRight: ['low'], KeyC: ['low'], KeyE: ['use', 'ok'], KeyQ: ['grapple'], KeyF: ['gadget'], KeyR: ['disguise'], KeyG: ['signal'], KeyV: ['focus'],
  Tab: ['map'], KeyM: ['map'], Escape: ['pause', 'back'], KeyP: ['pause'], Digit1: ['g1'], Digit2: ['g2'], Digit3: ['g3'], Digit4: ['g4'], Digit5: ['e1'], Digit6: ['e2'], Digit7: ['e3'], Digit8: ['e4'], KeyT: ['party'], Enter: ['ok'],
  ArrowLeft: ['left'], ArrowRight: ['right'], ArrowUp: ['up'], ArrowDown: ['down'], KeyA: ['left'], KeyD: ['right'], KeyW: ['up'], KeyS: ['down'], Backspace: ['back'],
};
const PAD: Record<number, Action[]> = { 0: ['jump', 'ok'], 1: ['low', 'back'], 2: ['use'], 3: ['disguise'], 4: ['signal'], 5: ['gadget'], 6: ['grapple'], 7: ['use'], 8: ['map'], 9: ['pause'], 10: ['focus'], 11: ['focus'], 12: ['up', 'e1'], 13: ['down', 'e2'], 14: ['left', 'g1', 'e3'], 15: ['right', 'g2', 'e4'] };

class Input {
  move = { x: 0, y: 0 };
  look = { x: 0, y: 0 };
  /** Last thing the player used: drives which button names the HUD shows. */
  device: 'kb' | 'pad' | 'touch' = device.mobile ? 'touch' : 'kb';
  /** Mobile version: the left thumb, and what a tap on the free screen does while a lock or a pocket is open. */
  stick = { x: 0, y: 0 }; tap: '' | 'lift' | 'dial' = ''; arrows = false; want: Action | null = null; onClear: (() => void) | null = null;
  finger(a: Action, on: boolean) { if (on) this.press(a); else this.release(a); } tapped(a: Action) { this.press(a); this.release(a); }
  /** A swipe across the height of the screen turns the view by about half a circle. */
  swipe(dx: number, dy: number) { const k = 3.3 / (0.0022 * Math.min(innerHeight, 620)); this.mx += dx * k; this.my += dy * k * 0.6; }
  sensitivity = 1; invertY = false;
  locked = false;
  /** While a menu is open the game ignores movement and clicks do not re-lock the mouse. */
  ui = true;
  private el!: HTMLElement;
  private keys = new Set<string>();
  private down = new Map<Action, number>();
  private pressed = new Set<Action>(); private released = new Set<Action>();
  private padDown = new Set<Action>();
  private mx = 0; private my = 0; private dragging = false;
  private lockFailed = false; private edge = 0; private refused = 0;
  /** The mouse is loose although the game wants it, and a click may still catch it. */
  get loose() { return !this.ui && !this.locked && !device.mobile && this.device === 'kb' && this.refused < 4; }
  wheel = 0;
  onLockLost: (() => void) | null = null;
  onAnyInput: (() => void) | null = null;

  init(el: HTMLElement) {
    this.el = el;
    addEventListener('keydown', e => {
      const t = e.target as HTMLElement | null, typing = !!t && /INPUT|TEXTAREA|SELECT/.test(t.tagName); if (!typing || !device.mobile) this.device = 'kb'; this.onAnyInput?.(); if (typing) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code); for (const a of KEYS[e.code] ?? []) this.press(a);
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); for (const a of KEYS[e.code] ?? []) this.release(a); });
    addEventListener('blur', () => this.clear());
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('pointerdown', e => { if (device.mobile && e.pointerType !== 'mouse') this.device = 'touch'; }, { capture: true }); device.onSwitch.push(() => { this.device = device.mobile ? 'touch' : 'kb'; this.clear(); });
    el.addEventListener('mousedown', e => {
      if (device.mobile) return;
      this.device = 'kb'; this.onAnyInput?.();
      if (this.ui) return;
      if (!this.locked) { const free = this.lockFailed; this.requestLock(); if (!free) return; }
      this.dragging = true;
      if (e.button === 0) this.press('use'); if (e.button === 2) this.press('grapple'); if (e.button === 1) { this.press('focus'); e.preventDefault(); }
    });
    addEventListener('mouseup', e => { this.dragging = false; if (e.button === 0) this.release('use'); if (e.button === 2) this.release('grapple'); if (e.button === 1) this.release('focus'); });
    document.addEventListener('mouseleave', () => { this.edge = 0; });
    addEventListener('mousemove', e => { if (device.mobile) return; this.edge = this.locked ? 0 : e.clientX < innerWidth * 0.05 ? -1 : e.clientX > innerWidth * 0.95 ? 1 : 0; if (this.locked || (this.lockFailed && !this.ui)) { this.mx += clamp(e.movementX, -180, 180); this.my += clamp(e.movementY, -180, 180); } });
    addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) { this.lockFailed = false; this.refused = 0; }
      if (was && !this.locked && !this.ui) { this.clear(); this.onLockLost?.(); }
    });
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; this.refused++; });
  }
  /** The browser may refuse to hold the mouse, for good or only for a moment after Esc. Until a click succeeds, the free pointer steers the view and the edges of the window keep it turning. */
  requestLock() {
    if (device.mobile) return;
    if (this.locked || !this.el.requestPointerLock) { if (!this.el.requestPointerLock) this.lockFailed = true; return; }
    try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.((err: Error) => { if (err?.name !== 'InvalidStateError') this.lockFailed = true; }); } catch { this.lockFailed = true; }
  }
  setUI(on: boolean) { this.ui = on; this.clear(); if (on) { if (document.pointerLockElement) document.exitPointerLock(); } else this.requestLock(); }
  private press(a: Action) { this.down.set(a, (this.down.get(a) ?? 0) + 1); this.pressed.add(a); }
  private release(a: Action) { const n = (this.down.get(a) ?? 0) - 1; if (n <= 0) { if (this.down.has(a)) this.released.add(a); this.down.delete(a); } else this.down.set(a, n); }
  clear() { this.keys.clear(); for (const a of this.down.keys()) this.released.add(a); this.down.clear(); this.padDown.clear(); this.mx = this.my = 0; this.stick.x = this.stick.y = 0; this.onClear?.(); }
  /** Pushing the thumb only a little is the same as holding the sneak key. */
  private get gentle() { const l = Math.hypot(this.stick.x, this.stick.y); return l > 0 && l < 0.6; }
  held(a: Action) { return this.down.has(a) || this.padDown.has(a) || (a === 'low' && this.gentle); }
  hit(a: Action) { return this.pressed.has(a); }
  up(a: Action) { return this.released.has(a); }
  /** Marks a press as handled so nothing else reacts to it this frame. */
  consume(a: Action) { this.pressed.delete(a); }

  /** Some hosts forbid gamepads, and then even asking is an error. */
  private noPads = false; private pads(): readonly (Gamepad | null)[] { if (this.noPads) return []; try { return navigator.getGamepads?.() ?? []; } catch { this.noPads = true; return []; } }
  update(dt: number) {
    let x = 0, y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1; if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1; if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (this.stick.x || this.stick.y) { x = this.stick.x; y = this.stick.y; }
    let lx = this.mx * 0.0022 * this.sensitivity, ly = this.my * 0.0022 * this.sensitivity; this.mx = this.my = 0; if (this.edge && !this.locked && this.lockFailed && !this.ui) lx += this.edge * 2.4 * dt * this.sensitivity;
    const pads = this.pads();
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
      const gx = dz(p.axes[0] ?? 0), gy = dz(p.axes[1] ?? 0), rx = dz(p.axes[2] ?? 0), ry = dz(p.axes[3] ?? 0);
      if (gx || gy) { x = gx; y = -gy; this.device = 'pad'; }
      if (rx || ry) { lx += Math.sign(rx) * rx * rx * 3.4 * dt * this.sensitivity; ly += Math.sign(ry) * ry * ry * 2.2 * dt * this.sensitivity; this.device = 'pad'; }
      p.buttons.forEach((b, i) => { for (const a of PAD[i] ?? []) { if (b.pressed) { if (!this.padDown.has(a)) { this.padDown.add(a); this.pressed.add(a); this.device = 'pad'; this.onAnyInput?.(); } } else if (this.padDown.has(a) && !(PAD_OTHERS(i, a, p))) { this.padDown.delete(a); this.released.add(a); } } });
      break;
    }
    this.move.x = x; this.move.y = y; this.look.x = lx; this.look.y = this.invertY ? -ly : ly;
  }
  endFrame() { this.pressed.clear(); this.released.clear(); this.wheel = 0; }
  /** Button label for on-screen prompts. */
  label(a: Action): string {
    if (this.device === 'pad') return ({ jump: 'A', low: 'B', use: 'X', disguise: 'Y', grapple: 'LT', gadget: 'RB', signal: 'LB', focus: 'R3', party: 'Menu', map: 'View', pause: 'Menu', ok: 'A', back: 'B', left: 'Stick', right: 'Stick', up: 'Stick', down: 'Stick' } as Record<string, string>)[a] ?? a;
    if (this.device === 'touch') return ({ jump: 'Jump', low: 'Slide', use: 'Hand', left: 'Left thumb', back: 'Back', pause: 'Pause' } as Record<string, string>)[a] ?? '';
    return ({ jump: 'Space', low: 'Shift', use: 'E', grapple: 'Q', gadget: 'F', disguise: 'R', signal: 'G', focus: 'V', party: 'T', map: 'Tab', pause: 'Esc', ok: 'Enter', back: 'Esc', left: 'A', right: 'D', up: 'W', down: 'S' } as Record<string, string>)[a] ?? a;
  }
}
function PAD_OTHERS(i: number, a: Action, p: Gamepad) { return p.buttons.some((b, k) => k !== i && b.pressed && (PAD[k] ?? []).includes(a)); }
export const input = new Input();
