import { favourite, intelOf, save, up } from '../core/save';
import { GADGETS } from '../story/goods';
import type { HeistId } from '../story/heists';
import { DIR, T, type GuardDef, type Level } from './level';
import type { Effects, Known, Plan, Skill, Track } from './sim';
import { louvre } from './levels/louvre';
import { opera } from './levels/opera';
import { bank } from './levels/bank';
import { train } from './levels/train';
import { jobLevel } from './levels/job';
import { currentJob, isJob, tech, type JobId } from '../story/jobs';

export const crewLevel = (id: string) => save.gear['crew_' + id] ?? 1;
export const crewUses = (id: string) => { const n = crewLevel(id); return id === 'victoire' ? n - 1 : id === 'grognard' ? (n > 2 ? 2 : 1) : n > 1 ? 2 : 1; };
export const gadgetUses = (id: string) => save.gear[id] ?? (GADGETS.find(g => g.id === id)?.price[0] === 0 ? 1 : 0);
export const joined = (id: string) => save.free || (id === 'grognard' ? save.rep >= 2 : id === 'josine' ? save.rep >= 3 : true);
/** What the thief can do tonight. */
export function skillOf(h: string, p: Plan): Skill { const intel = intelOf(h), gr = p.crew.includes('grognard'); const tk = 1 - 0.09 * tech('locks'); return { pick: (gr ? 0.5 : 1) * (1 - 0.08 * up('gloves')) * tk, dial: tk * (gr ? (crewLevel('grognard') > 2 ? 0.35 : 0.5) : intel.includes('codes') ? 0.75 : 1), badge: intel.includes('badge') || intel.includes('codes'), intel, cutter: p.gadgets.includes('cutter') ? gadgetUses('cutter') : 0, speed: 1 + 0.07 * up('slippers') }; }
export const knowOf = (h: string): Known => { if (h === 'daily' || h === 'weekly') return { guards: true, cams: true, lasers: true }; const i = intelOf(h); return { guards: i.includes('guards'), cams: i.includes('cams'), lasers: i.includes('lasers') || !HAS_LASER_INTEL.has(h) }; };
const HAS_LASER_INTEL = new Set(['louvre', 'bank', 'train', 'job']);
/** Where the loudest bang of the building would be, seen from (x, z). */
export function bangSpot(L: Level, x: number, z: number) { let b = { x, y: 0, z }, bd = -1; for (const r of L.rooms) { const cx = (r.x + r.w / 2) * T, cz = (r.z + r.d / 2) * T, d = Math.hypot(cx - x, cz - z), q = L.near(cx, cz); if (d > bd && q >= 0 && r.zone !== 'public') { bd = d; b = { x: ((q % L.w) + 0.5) * T, y: r.y, z: (Math.floor(q / L.w) + 0.5) * T }; } } return b; }
/** Turns crew cues and switches in the plan into time windows. */
export function effectsOf(L: Level, p: Plan, tr: Track, pose: (i: number, t: number) => { x: number; z: number }): Effects {
  const e: Effects = { cams: [], lasers: [], freeze: [], groups: {}, charm: [] }; for (const c of tr.cues) { const lv = crewLevel(c.id), q = tr.at(c.t); if (c.id === 'gilbert') { const s = lv > 1 ? 30 : 20; e.cams.push([c.t, c.t + s]); if (lv > 2) e.lasers.push([c.t, c.t + s]); } else if (c.id === 'victoire') e.freeze.push([c.t, c.t + 6]); else { const near = L.guards.map((g, i) => ({ g, i, ...pose(i, c.t) })).filter(g => !g.g.blind && g.g.kind !== 'vip').sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z)); if (c.id === 'josine') for (const g of near.slice(0, lv > 2 ? 2 : 1)) e.charm.push({ id: g.g.id, t0: c.t, t1: c.t + (lv > 1 ? 30 : 20) }); else { const b = bangSpot(L, q.x, q.z); for (const g of near) if (Math.hypot(g.x - b.x, g.z - b.z) < 32 && g.g.act0 !== false) e.charm.push({ id: g.g.id, t0: c.t + 0.6, t1: c.t + 13 }); } } }
  p.stops.forEach((s, k) => { const n = s.node ? L.nodeOf(s.node) : null, t = tr.stopEnd[k]; if (!n || t === undefined) return; if (n.id === 'dim') (e.dark ??= []).push([t, t + 15]); if (n.id === 'winch') { const c = L.roomAt(L.gateOf('grand').x - 30, L.gateOf('grand').z); for (let i = 0; i < L.guards.length; i++) { const g = L.guards[i], q = pose(i, t); if (g.kind !== 'vip' && L.roomAt(q.x, q.z)?.zone === 'public') e.charm.push({ id: g.id, t0: t + 0.5, t1: t + 14 }); } void c; } if (n.kind === 'terminal') (e.groups['cam:' + (n.group ?? '*')] ??= []).push([t, t + 45]); if (n.kind === 'power') (e.groups['laser:' + (n.group ?? '*')] ??= []).push([t, t + 45]); }); return e;
}
/** How far a disguise helps: which zones are free and how much slower guards react elsewhere. */
export const coverOf = (L: Level, d: string) => ({ zones: (L.zones[d] ?? []) as string[], cover: d === 'guard' || d === 'police' ? 0.45 : 1, known: d !== 'tux' && d === knownCostume() });
/** Sholmes tells every guard about the costume Lupin has worn most (twice or more). Up close it no longer fools anybody. */
export const knownCostume = () => (save.rep >= 3 ? favourite('disguise', 2) : null);

const memo = (id: JobId) => () => jobLevel(currentJob(id)); const MAKE: Record<HeistId, () => Level> = { louvre, opera, bank, train, job: memo('job'), daily: memo('daily'), weekly: memo('weekly') };
export interface Rival { who: 'ganimard' | 'sholmes'; gate: string; why: string }
/** Ganimard has the case until Paris sends for the Englishman. After the finale they take turns. */
export const rivalNow = (): 'ganimard' | 'sholmes' => (save.rep < 3 || (save.rep > 4 && save.night % 2) ? 'ganimard' : 'sholmes');
/** The detective reads old plans: they wait where Lupin likes to come or go. */
export function rivalOf(h: HeistId, L: Level): Rival | null {
  if (isJob(h)) return null; const tries = save.heists[h]?.tries ?? 0, got = intelOf(h); if (h === 'louvre' && !tries) return null; const who = rivalNow(), ins = L.gates.filter(g => g.entry && (!g.need || got.includes(g.need))), a = favourite('exit_' + h, 1), b = favourite('entry_' + h, 1); let g = (tries % 2 ? b ?? a : a ?? b) ?? ins[0]?.id ?? ''; if (ins.length < 2 && ins.some(q => q.id === g)) g = L.gates.find(q => !ins.includes(q))?.id ?? g; const times = (save.habits['exit_' + h]?.[g] ?? 0) + (save.habits['entry_' + h]?.[g] ?? 0); return { who, gate: g, why: times ? `You have used it ${times === 1 ? 'once' : times + ' times'} before` : 'It is the obvious choice' };
}
/** Builds a heist location with everything tonight adds to it. */
export function makeLevel(h: HeistId, announce: boolean): { L: Level; rival: Rival | null } {
  const L = MAKE[h](); if (announce) L.guards.push(...L.extra); const rival = rivalOf(h, L); if (rival) { const g = L.gateOf(rival.gate), q = L.near(g.x + Math.sin(g.yaw) * 3, g.z + Math.cos(g.yaw) * 3), x = ((q % L.w) + 0.5) * T, z = (Math.floor(q / L.w) + 0.5) * T; const def: GuardDef = { id: 'rival', name: rival.who === 'sholmes' ? 'Sholmes' : 'Ganimard', kind: rival.who, speed: 1.8, phase: 0, route: [{ x, z, wait: 8, look: g.yaw }, { x: x + Math.cos(g.yaw) * 0.1, z: z + Math.sin(g.yaw) * 0.1, wait: 7, look: g.yaw + Math.PI }] }; if (h !== 'train') L.guards.push(def); } if (save.set.assist) for (const g of L.guards) g.range = (g.range ?? 8.4) * 0.85; void DIR; return { L, rival };
}
