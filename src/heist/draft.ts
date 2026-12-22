import { crewUses } from './kit';
import type { Level } from './level';
import { solve, type Mark } from './solve';
import { Track, type Effects, type Known, type Mode, type Plan, type Skill, type Stop, type Watch } from './sim';

export interface Judge { W: Watch; skill: Skill; know: Known; zones: string[]; cover: number; known?: boolean; fx: (p: Plan, t: Track) => Effects; free?: string }
/** Every pause has to be worth the trouble. */
const FUSS = 0.08;
/** Pain of the plan between two moments: how close everybody comes to noticing. */
function pain(J: Judge, p: Plan, tr: Track, from: number, to: number) { const a = J.W.analyse(tr, J.know, J.fx(p, tr), { zones: J.zones, cover: J.cover, known: J.known, free: J.free, margin: 0.4, dt: 0.25, from: Math.max(0, from - 1.5), to }); let s = 0; for (const r of a.sus) if (r > 0.22) s += (r - 0.22) * (r - 0.22) * (r >= 1 ? 6 : 1); return s + (a.peak >= 1 ? 6 : 0) + a.peak * 0.4; }
/** Best waiting time at stop `k` so that the way to the next stop stays unseen. */
export function bestWait(L: Level, p: Plan, k: number, J: Judge, max = 30): number {
  const st = p.stops[k], old = st.wait; let best = old, bs = 1e9; for (let w = 0; w <= max; w += 1) { st.wait = w; const tr = new Track(L, p, J.skill); if (tr.broken >= 0 && tr.broken <= k + 1) break; const s = pain(J, p, tr, tr.arrive[k], tr.stopEnd[k + 1] ?? tr.total) + w * 0.012; if (s < bs - 1e-6) { bs = s; best = w; } } st.wait = old; return best;
}
/** A first sketch of a route: vault doors, the prize and the way out, with pauses where the guards allow it. */
export async function draft(L: Level, base: Plan, J: Judge, goals: string[], tick?: (k: number) => void): Promise<Stop[]> {
  const rest = (() => { let clock = performance.now(); return async (k: number) => { if (!tick || performance.now() - clock < 20) return; tick(k); await new Promise(r => setTimeout(r)); clock = performance.now(); }; })(), look = J.know.guards || J.know.cams || J.know.lasers;
  let n = 0; const run = async (seconds: number) => { const gen = solve(L, base, J, goals, seconds), turns = 40 + goals.length * 40; let r = gen.next(); while (!r.done) { await rest(Math.min(0.75, (n++ / turns) * 0.75)); r = gen.next(); } return r.value; };
  // a bad result may only be a hurried one: look at a longer night as well
  let got = await run(150); if (!got || got.cost > 26) { const b = await run(230); if (b && (!got || b.cost < got.cost - 1)) got = b; } if (!got) return []; const legs = got.marks;
  // the search thinks in tiles and tenths of a second: settle the pauses with the exact clock, to half a second
  interface B { stops: Stop[]; s: number; t: number } let beam: B[] = [{ stops: [], s: 0, t: 0 }]; const near = (m: Mark, w: number) => { const f = Math.round(w * 2) / 2; return !look ? [0] : [...new Set([0, ...(w < 0.25 ? [] : [f - 1, f - 0.5, f, f + 0.5, f + 1, f + 2]), ...(m.key ? [0.5, 1, 2, 3, 5] : [])])].filter(v => v >= 0); };
  for (let i = 0; i < legs.length; i++) { const next: B[] = []; for (const b of beam) for (const w of i ? near(legs[i - 1], legs[i - 1].dep - b.t) : [0]) { await rest(0.75 + (i / legs.length) * 0.2); const st = b.stops.map(q => ({ ...q })); if (i) { const l = st[i - 1]; if (w && l.node && L.nodeOf(l.node)?.follow) continue; l.wait = w; } const { x, z, node } = legs[i]; st.push({ x, z, wait: 0, mode: 'sneak', ...(node ? { node } : {}) }); const p = { ...base, stops: st }, tr = new Track(L, p, J.skill); if (tr.broken >= 0) return b.stops; next.push({ stops: st, s: b.s + (w ? FUSS : 0) + pain(J, p, tr, i ? tr.arrive[i - 1] : 0, tr.total), t: tr.arrive[i] }); } next.sort((p, q) => p.s + p.t * 0.02 - (q.s + q.t * 0.02)); beam = []; for (const q of next) { if (beam.some(b => Math.abs(b.t - q.t) < 0.45)) continue; beam.push(q); if (beam.length >= 12) break; } }
  const plain: Stop[] = []; if (look) for (const { x, z, node, dep } of legs) { plain.push({ x, z, wait: 0, mode: 'sneak', ...(node ? { node } : {}) }); const t = new Track(L, { ...base, stops: plain }, J.skill).arrive[plain.length - 1], l = plain[plain.length - 1]; if (!(node && L.nodeOf(node)?.follow)) l.wait = Math.max(0, Math.round((dep - t) * 2) / 2); }
  const st = look ? await polish(L, base, J, [...beam.map(b => b.stops), plain], rest) : beam[0].stops; cues(L, base, J, st);
  // points that do no good only clutter the drawing
  const cost = (l: Stop[]) => { const p = { ...base, stops: l }, tr = new Track(L, p, J.skill); return tr.broken >= 0 ? 1e9 : pain(J, p, tr, 0, tr.total) + l.filter(q => q.wait).length * FUSS; }; let hurt = cost(st); for (let i = st.length - 2; i >= 0; i--) { const b = st[i]; if ((b.node && L.nodeOf(b.node)?.kind !== 'hide') || b.cue?.length) continue; await rest(0.98); const v = cost(st.filter(q => q !== b)); if (v < hurt + 0.03) { st.splice(i, 1); hurt = Math.min(hurt, v); } } return st;
}
/** Repairs the most promising sketches: finds the first tight moment, tries other pauses on the way there, then looks for the next one. */
async function polish(L: Level, base: Plan, J: Judge, sketches: Stop[][], rest: (k: number) => Promise<void>): Promise<Stop[]> {
  const TIGHT = 0.4, track = (st: Stop[]) => new Track(L, { ...base, stops: st }, J.skill), look = (st: Stop[], tr = track(st)) => J.W.analyse(tr, J.know, J.fx({ ...base, stops: st }, tr), { zones: J.zones, cover: J.cover, known: J.known, free: J.free, margin: 0.4, dt: 0.25 });
  const score = (st: Stop[]) => { const tr = track(st); return tr.broken >= 0 ? 1e9 : pain(J, { ...base, stops: st }, tr, 0, tr.total) + tr.total * 0.02 + st.filter(q => q.wait).length * FUSS; }; const list = sketches.map(st => ({ st, s: score(st) })).sort((a, b) => a.s - b.s).slice(0, 7); let best = list[0]; const t0 = performance.now();
  for (const b of list) {
    const st = b.st.map(q => ({ ...q })), n = st.length; let after = -1; for (let pass = 0; pass < 14; pass++) {
      const tr = track(st), sus = look(st, tr).sus; let q = Math.max(0, Math.ceil((after + 0.01) / 0.25)); while (q < sus.length && sus[q] < TIGHT) q++; if (q >= sus.length) break; while (q + 1 < sus.length && sus[q + 1] > sus[q]) q++; const t = q * 0.25; let k = 0; while (k + 1 < n && tr.arrive[k + 1] <= t) k++; const lo = Math.max(0, k - 4), hi = k + 2;
      const near = () => { const r = track(st); return r.broken >= 0 ? 1e9 : pain(J, { ...base, stops: st }, r, r.arrive[lo], r.arrive[hi] ?? r.total) + r.total * 0.02 + st.filter(v => v.wait).length * FUSS; }; let v = near(); const v0 = v;
      for (let round = 0; round < 2; round++) { const s0 = v; for (let i = k; i >= lo; i--) { if (i === n - 1 || (st[i].node && L.nodeOf(st[i].node!)?.follow)) continue; const w0 = st[i].wait; for (const d of [-6, -4, -3, -2, -1, -0.5, 0.5, 1, 2, 3, 4, 6, 8, 11]) { if (w0 + d < 0) continue; const old = st[i].wait; st[i].wait = w0 + d; const w = near(); if (w < v - 0.01) v = w; else st[i].wait = old; await rest(0.96); } } if (v > s0 - 0.02) break; } if (v > v0 - 0.02) { while (q < sus.length && sus[q] > TIGHT * 0.5) q++; after = q * 0.25; } }
    const s = score(st); if (s < best.s) best = { st, s }; const pk = look(best.st).peak, spent = performance.now() - t0; if (pk < TIGHT + 0.02 || (pk < 0.8 && (b === list[1] || spent > 2500)) || spent > 20000) break;
  } return best.st;
}
/** Gives every helper the moment where they are worth the most. */
function cues(L: Level, base: Plan, J: Judge, st: Stop[]) { for (const id of base.crew) for (let u = 0; u < crewUses(id); u++) { const score = () => { const p = { ...base, stops: st }, tr = new Track(L, p, J.skill); return pain(J, p, tr, 0, tr.total); }; const now = score(); let b = -1, bs = now - 0.5; for (let i = 0; i < st.length; i++) { const old = st[i].cue; st[i].cue = [...(old ?? []), id]; const v = score(); if (v < bs) { bs = v; b = i; } st[i].cue = old; } if (b >= 0) st[b].cue = [...(st[b].cue ?? []), id]; } }
/** Things that must happen on the way, in order. */
export const goalsOf = (h: string, p: Plan, L?: Level) => (L?.nodeOf('prize') ? [...['key', 'power', 'dial'].filter(k => L.nodeOf(k) && (k !== 'power' || L.nodeOf('prize')!.after === 'power')), 'prize'] : h === 'louvre' ? ['mona'] : h === 'opera' ? ['necklace'] : h === 'bank' ? ['dial', 'gold'] : [p.entry === 'porter' ? 'la2' : 'la1', 'lb5', 'crown', ...(p.exit === 'balloon' ? ['la5'] : p.exit === 'tail' ? ['la5', 'lb1'] : [])]);
