import { Screen, key } from './ui';
import { icon } from '../gfx/icons';
import { RARITY, type PerkDef, type PerkSet } from '../street/perks';
import { input } from '../core/input';
import { sfx } from '../audio/audio';

/** Level-up choice: click, arrows + Enter, or 1-3. */
export function pickCard(level: number, cards: PerkDef[], have: PerkSet, rerolls: number, onPick: (p: PerkDef) => void, onReroll: () => void) {
  const s = new Screen('', `<div class="col center" style="align-items:center;gap:1.4rem"><div class="deco gold sh" style="font-size:2.7rem">Level ${level}</div><div class="cards">${cards.map((p, i) => { const l = have[p.id] ?? 0; return `<div class="card r${p.r}" data-i="${i}">${icon(p.icon, 5)}<div class="nm">${p.name}</div><div class="rar">${RARITY[p.r]}${l ? ` · Level ${l + 1}` : ''}</div><div class="ds">${p.d[l]}</div><kbd>${i + 1}</kbd></div>`; }).join('')}</div>${rerolls > 0 ? `<button class="alt" data-r>${icon('dice', 1.5)} Deal again (${rerolls})</button>` : ''}</div>`);
  let done = false; const t0 = performance.now(); const pick = (i: number) => { if (done || !cards[i] || performance.now() - t0 < 180) return; done = true; sfx('card'); s.close(); onPick(cards[i]); };
  s.on('.card', e => pick(+e.dataset.i!)); s.on('[data-r]', () => { if (done) return; done = true; s.close(); onReroll(); }); s.onUpdate = () => { (['g1', 'g2', 'g3'] as const).forEach((a, i) => { if (input.hit(a) && input.device === 'kb') pick(i); }); }; void key; if (input.device === 'pad') s.focus(1, false); return s;
}
