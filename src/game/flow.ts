import { addFame } from '../story/jobs';
import { engine } from '../core/engine';
import { input } from '../core/input';
import { hasSave, mark, owed, save, seen, stat, store } from '../core/save';
import { Screen } from '../ui/ui';
import { nightResults, pauseMenu, titleMenu } from '../ui/menus';
import { newspaper } from '../ui/news';
import { talk } from '../ui/dialogue';
import { TitleScene } from './title';
import { Street, type NightResult } from '../street/street';
import { Hideout } from '../hideout/hideout';
import { heist, type HeistId } from '../story/heists';
import { INTRO, nightCall, paper, pending, print, told } from '../story/story';
import { heistResults, settle } from '../story/results';
import { Planner } from '../heist/planner';
import { HeistScene, type HeistResult } from '../heist/play';
import { HOOKS } from '../heist/hooks';
import { crewLevel, rivalNow, skillOf, type Rival } from '../heist/kit';
import type { Level } from '../heist/level';
import type { Plan } from '../heist/sim';
import type { ChaseResult } from '../chase/kind';
import { startChase } from '../chase/start';
import { ending } from '../story/ending';
import { onlineMenu, partyPanel } from '../online/lobby';
import { room } from '../online/room';

/** Moves the player between title, streets, hideout, planning table, heists and getaways. */
export function toTitle() { Screen.closeAll(); store(); void engine.swap(() => new TitleScene()).then(() => { const c = room.on ? '' : (new URLSearchParams(location.search).get('room') ?? ''); if (c && !asked) { asked = true; online(front, c); } else front(); }); }
let asked = false; const front = () => { titleMenu({ cont: hasSave || save.night > 1 || save.story.length > 0, onCont: () => (save.rep ? toHideout() : toStreet('opera')), onNew: begin, onOnline: () => online(front) }); };
function online(onBack: () => void, code = '', tab = 0) { input.setUI(true); onlineMenu({ code, tab, onBack, onEnter: toParty }); }
/** Paris with friends: no dawn, no lost loot, and games whenever the host feels like it. */
function toParty() { Screen.closeAll(); mark('intro'); let S: Street; const shut = () => { if (!Screen.top) input.setUI(false); }; void engine.swap(() => (S = new Street({ heist: null, start: 'opera', boss: rivalNow(), onEnd: nightOver, onParty: () => { input.setUI(true); partyPanel({ onClose: shut, onLeave: () => (save.rep ? toHideout() : toTitle()), busy: () => !!S.party?.busy, wins: () => S.party?.w ?? 0 }); }, onPause: () => pauseMenu({ give: 'Party', onGive: () => S.o.onParty?.(), onQuit: toTitle, onResume: shut }) }))).then(() => { input.setUI(false); if (save.rep < 1) save.rep = 1; }); }
function begin() { mark('intro'); print({ ...INTRO }); store(); newspaper(INTRO, () => toStreet('opera'), 'Go out and earn a living'); }
export function toStreet(start: string) { Screen.closeAll(); void engine.swap(() => new Street({ heist: save.target as HeistId | null, start, boss: rivalNow(), onEnd: nightOver, onPause: () => pauseMenu({ onQuit: toTitle }) })).then(() => { const c = nightCall(); if (c) { store(); input.setUI(true); void talk(c).then(() => { if (!Screen.top) input.setUI(false); }); } else input.setUI(false); }); }
function nightOver(r: NightResult) { save.money += r.banked; addFame(Math.min(90, 4 + Math.sqrt(r.banked) / 3)); stat('nights'); save.night++; if (save.rep < 1) save.rep = 1; store(); engine.setScene(new TitleScene()); engine.irisIn(); nightResults(r, () => toHideout()); }
/** The lair. Conversations that are due are played on arrival. */
export function toHideout(then?: (h: Hideout) => void) {
  Screen.closeAll(); void engine.swap(() => new Hideout({ onStreet: toStreet, onPlan: id => toPlan(id as HeistId), onPause: () => pauseMenu({ give: 'Play with friends', onGive: () => online(() => { input.setUI(false); }), onQuit: toTitle }) })).then(async () => {
    const h = engine.current as Hideout; const s = pending(); if (s) { h.busy = true; input.setUI(true); await new Promise(r => setTimeout(r, 500)); if (engine.current !== h) return; await talk(s.lines); told(s); store(); h.busy = false; if (s.id === 'train' && !seen('ending')) { mark('ending'); store(); ending(() => toHideout()); return; } } if (engine.current !== h) return; if (!Screen.top) input.setUI(false); then?.(h);
  });
}
export function toPlan(id: HeistId) { const h = engine.current instanceof Hideout ? engine.current : null; if (h) h.busy = true; new Planner(id, { onBack: () => { if (h) h.closed(); else toHideout(); }, onGo: (plan, L, rival) => { const d = heist(id); save.money -= owed(d); if (!save.paid.includes(id)) save.paid.push(id); store(); toHeist(id, plan, L, rival); } }); }
export function toHeist(id: HeistId, plan: Plan, L: Level, rival: Rival | null) {
  Screen.closeAll(); let S: HeistScene; void engine.swap(() => (S = new HeistScene({ def: heist(id), L, plan, skill: skillOf(id, plan), hooks: (HOOKS as Record<string, (typeof HOOKS)['louvre']>)[id], rival: rival?.who, onEnd: r => { if (r.ok && r.chase) getaway(r, rival, L); else after(r, rival, L, null); }, onPause: () => pauseMenu({ give: 'Give yourself up', onGive: () => S.giveUp(), onQuit: toTitle }) }))).then(() => input.setUI(false));
}
function getaway(r: HeistResult, rival: Rival | null, L: Level) {
  const extras = r.loot.filter(l => l.name !== heist(r.id).prize).reduce((a, l) => a + l.v, 0); startChase(r.chase!, { level: r.peak >= 3 ? 3 : r.peak || r.announce ? 2 : 1, extras, who: rivalNow(), heist: r.id, hearts: 3, driver: r.crew.includes('victoire') ? crewLevel('victoire') : 0, onEnd: c => after(r, rival, L, c), onPause: () => pauseMenu({ onQuit: toTitle }) });
}
function after(r: HeistResult, rival: Rival | null, L: Level, c: ChaseResult | null) {
  const s = settle(r, rival, c); const gate = (id: string) => L.gates.find(g => g.id === id)?.name ?? 'the window'; const news = r.prize || r.caught ? paper(r, { in: gate(r.entry), out: gate(r.exit) }, c, s.good) : null; if (news && (r.prize || !seen('n_caught'))) { if (r.caught) mark('n_caught'); print(news); } store(); Screen.closeAll(); engine.setScene(new TitleScene()); engine.irisIn(); input.setUI(true); heistResults(r, s, { onDone: () => (r.prize && news ? newspaper(news, () => toHideout()) : toHideout()), onRetry: () => { toHideout(h => { void h; toPlan(r.id); }); } });
}
