import { engine, type GameScene } from '../core/engine';
import { input } from '../core/input';
import { stat } from '../core/save';
import { Screen } from '../ui/ui';
import { icon } from '../gfx/icons';
import { fmtMoney } from '../core/math';
import type { ChaseKind, ChaseOpts, ChaseResult } from './kind';
import { CarChase } from './car';
import { RoofChase } from './roof';
import { BalloonChase } from './balloon';

type Make = (o: ChaseOpts & { win: (r: Omit<ChaseResult, 'tries'>) => void; fail: () => void }) => GameScene;
const SCENES: Partial<Record<ChaseKind, Make>> = { car: o => new CarChase(o), roof: o => new RoofChase(o), balloon: o => new BalloonChase(o) };
/** Runs the getaway that belongs to the way out. Losing one costs time, never the night. */
export function startChase(kind: ChaseKind, o: ChaseOpts) {
  let tries = 0; const go = () => {
    tries++; Screen.closeAll(); void engine.swap(() => (SCENES[kind] ?? SCENES.car!)({ ...o, hearts: o.hearts + Math.min(2, tries - 1), level: Math.max(1, o.level - (tries > 2 ? 1 : 0) - (tries > 4 ? 1 : 0)) as 1 | 2 | 3, win: r => { stat('getaways'); o.onEnd({ ...r, tries }); }, fail: () => failed(o, tries, go, () => o.onEnd({ ok: false, hits: 3, lost: 1, bonus: 0, time: 0, tricks: 0, tries })) })).then(() => { if (!Screen.top) input.setUI(false); });
  }; go();
}
/** Every new attempt is a little kinder: more hearts, later fewer police. */
function failed(o: ChaseOpts, tries: number, again: () => void, drop: () => void) {
  const s = new Screen('', `<div class="panel px col" style="width:40rem;gap:1.2rem;text-align:center"><div class="deco red" style="font-size:2.6rem">So close</div><div class="dim">The police have the street. You have about four seconds and one good idea.</div><button data-a>${icon('hat', 1.5)} Try the getaway again${tries < 3 ? ` <span style="margin-left:.6rem">${icon('heart', 1.3)} +1</span>` : ''}</button><button data-d>${icon('bag', 1.5)} Drop the bags and vanish</button><div class="dim" style="font-size:1.05rem;margin-top:-.6rem">You keep the prize either way. ${o.extras > 0 ? `The other loot, ${fmtMoney(o.extras)}, would stay in the gutter.` : 'There is nothing else to lose.'}</div></div>`);
  s.pauses = true; const end = (f: () => void) => { s.close(); f(); }; s.on('[data-a]', () => end(again)); s.on('[data-d]', () => end(drop)); s.refresh(0);
}
