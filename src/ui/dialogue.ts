import { Screen, esc, h, key } from './ui';
import { portrait } from '../gfx/portrait';
import { CAST, type CastId } from '../story/cast';
import { FACE } from '../gfx/textures';
import { input } from '../core/input';
import { sfx } from '../audio/audio';

export type Line = [CastId, string, (keyof typeof FACE)?];
/** Conversation box with a rendered portrait and typewriter text. Resolves when it is over. */
export function talk(lines: Line[], o: { pauses?: boolean } = {}): Promise<void> {
  return new Promise(res => {
    const s = new Screen('clear'); s.pauses = o.pauses ?? true; s.el.style.zIndex = '20'; const box = h('dlg px'); box.innerHTML = `<canvas width="96" height="96"></canvas><div class="who"></div><div class="tx"></div><div class="nx">${input.device === 'touch' ? 'Tap to go on &nbsp; <button class="alt" data-skip>Skip</button>' : `${key('use')} next &nbsp; ${key('back')} skip`}</div>`; s.el.append(box); let i = -1, n = 0, full = '', t = 0, mt = 0; const who = box.querySelector<HTMLElement>('.who')!, tx = box.querySelector<HTMLElement>('.tx')!, cv = box.querySelector('canvas')!;
    const end = () => { s.close(); res(); }; const draw = (face: number) => { const [w] = lines[i]; cv.getContext('2d')!.drawImage(portrait(w, face), 0, 0); };
    const next = () => { if (i >= 0 && n < full.length) { n = full.length; tx.textContent = full; return; } i++; if (i >= lines.length) return end(); const [w, text, f] = lines[i]; full = text; n = 0; t = 0; who.textContent = CAST[w].name; who.style.color = '#' + (CAST[w].col ?? 0xffc83a).toString(16).padStart(6, '0'); tx.innerHTML = `<span style="opacity:0">${esc(text)}</span>`; draw(FACE[f ?? 'neutral']); };
    s.onBack = end; s.el.addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-skip]')) end(); else next(); }); s.onUpdate = dt => { if (input.hit('use') || input.hit('jump') || input.hit('ok')) { input.consume('use'); input.consume('jump'); input.consume('ok'); next(); if (s.closed) return; } if (n < full.length) { t += dt * 46; mt -= dt; const m = Math.min(full.length, Math.floor(t)); if (m !== n) { n = m; tx.innerHTML = `${esc(full.slice(0, n))}<span style="opacity:0">${esc(full.slice(n))}</span>`; if (mt <= 0 && /\w/.test(full[n - 1] ?? '')) { mt = 0.075; const w = lines[i][0]; sfx('mumble', { vol: 0.35, rate: { lupin: 1, victoire: 1.45, gilbert: 1.25, grognard: 0.65, josine: 1.35, ganimard: 0.78, sholmes: 0.92, wilson: 0.85, countess: 1.5, announcer: 0.7 }[w] * (0.94 + Math.random() * 0.12) }); } } } }; next();
  });
}
