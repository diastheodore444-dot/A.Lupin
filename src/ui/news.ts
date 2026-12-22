import { Screen } from './ui';
import { icon } from '../gfx/icons';
import { sfx } from '../audio/audio';
import type { News } from '../core/save';
export const pic = (img: string) => (img.startsWith('data:') ? `<img src="${img}">` : icon(img || 'hat', 6));
export const paperHtml = (n: News) => `<div class="paper"><div class="mast">L’Écho de France</div><div class="date"><span>Paris, morning edition</span><span>No. ${1905 + n.night}</span><span>Night ${n.night}</span></div><h2>${n.head}</h2><h3>${n.sub}</h3><div class="cols"><div class="pic">${pic(n.img)}</div><div>${(n.body ?? []).map(p => `<p>${p}</p>`).join('')}</div></div></div>`;
/** Spinning front page. */
export function newspaper(n: News, onClose: () => void, label = 'Put it on the wall') { sfx('paper'); const s = new Screen('', `<div class="col center" style="gap:1.6rem;align-items:center">${paperHtml(n)}<button data-x>${label}</button></div>`); const c = () => { s.close(); onClose(); }; s.on('[data-x]', c); s.onBack = c; return s; }
/** Browse old front pages. */
export function archive(list: News[], onClose: () => void) { let i = list.length - 1; const s = new Screen('', ''); const draw = () => { s.el.innerHTML = list.length ? `<div class="col center" style="gap:1.6rem;align-items:center">${paperHtml(list[i])}<div class="row"><button class="alt" data-p ${i <= 0 ? 'disabled' : ''}>Older</button><button data-x>Close</button><button class="alt" data-n ${i >= list.length - 1 ? 'disabled' : ''}>Newer</button></div></div>` : `<div class="panel px col center" style="gap:1rem;max-width:26rem"><div class="deco gold" style="font-size:2rem">No news yet</div><div>Do something worth printing.</div><button data-x>Close</button></div>`; s.refresh(); s.on('[data-p]', () => { i--; sfx('paper'); draw(); }); s.on('[data-n]', () => { i++; sfx('paper'); draw(); }); s.on('[data-x]', close); }; const close = () => { s.close(); onClose(); }; s.onBack = close; draw(); return s; }
