import { angleDiff, clamp, clamp01, lerp, smooth, wrapAngle } from '../core/math';
import { T, type CamDef, type DoorDef, type GuardDef, type LaserDef, type Level, type NodeDef, type Way } from './level';

/* ---------- security as pure functions of heist time ---------- */
interface Seg { t0: number; t1: number; x0: number; z0: number; x1: number; z1: number; yaw: number; wait: boolean; look?: number; act?: string }
interface Track0 { t: number; segs: Seg[]; loop: number; lead: number }
export interface GuardPose { x: number; z: number; yaw: number; moving: boolean; act?: string }
/** Pre-computed timetable of one guard. */
export class Round {
  parts: Track0[] = [];
  constructor(public L: Level, public g: GuardDef) { const all: { t: number; route: Way[] }[] = [{ t: 0, route: g.route }, ...(g.shift ?? [])]; let at: GuardPose | null = null; for (const s of all) { this.parts.push(this.make(s.t, s.route, at)); if (s !== all[all.length - 1]) { const n = all[all.indexOf(s) + 1]; at = this.pose(this.parts[this.parts.length - 1], n.t); } } }
  private make(t: number, route: Way[], from: GuardPose | null): Track0 {
    const segs: Seg[] = []; let k = 0; const v = this.g.speed; const walk = (ax: number, az: number, bx: number, bz: number) => { const p = this.L.path(ax, az, bx, bz) ?? [[ax, az], [bx, bz]]; for (let i = 0; i < p.length - 1; i++) { const d = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (d < 0.01) continue; segs.push({ t0: k, t1: k + d / v, x0: p[i][0], z0: p[i][1], x1: p[i + 1][0], z1: p[i + 1][1], yaw: Math.atan2(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), wait: false }); k += d / v; } };
    let lead = 0; if (from) { walk(from.x, from.z, route[0].x, route[0].z); lead = k; }
    route.forEach((w, i) => { const y = w.look ?? segs[segs.length - 1]?.yaw ?? 0; if (w.wait || route.length === 1) { const d = w.wait ?? 10; segs.push({ t0: k, t1: k + d, x0: w.x, z0: w.z, x1: w.x, z1: w.z, yaw: y, wait: true, look: w.look, act: w.act }); k += d; } if (route.length > 1) { const n = route[(i + 1) % route.length]; walk(w.x, w.z, n.x, n.z); } });
    // stretch the round so that it divides the level period exactly
    const P = this.L.period, raw = k - lead; let loop = this.g.loop ?? P; if (!this.g.loop) for (const q of [P / 6, P / 5, P / 4, P / 3, P / 2, P, P * 2, P * 3]) if (q >= raw - 0.01) { loop = q; break; } const last = route[0]; if (loop > raw + 0.05) { const e = segs[segs.length - 1]; const pad = loop - raw; const waits = segs.filter(s => s.wait && s.t0 >= lead); if (waits.length) { const add = pad / waits.length; let sh = 0; for (const s of segs) { s.t0 += sh; if (s.wait && s.t0 >= lead) sh += add; s.t1 += sh; } k += pad; } else { segs.push({ t0: k, t1: k + pad, x0: last.x, z0: last.z, x1: last.x, z1: last.z, yaw: e?.yaw ?? 0, wait: true }); k += pad; } } return { t, segs, loop: Math.max(loop, 0.1), lead };
  }
  private pose(p: Track0, t: number): GuardPose { let u = t - p.t + (p.t === 0 ? this.g.phase : 0); if (u > p.lead) u = p.lead + ((((u - p.lead) % p.loop) + p.loop) % p.loop); const S = p.segs; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (S[m].t0 <= u) a = m; else b = m - 1; } const s = S[a], f = clamp01((u - s.t0) / Math.max(1e-3, s.t1 - s.t0)), pr = S[(a + S.length - 1) % S.length]; let yaw = s.yaw; const tu = u - s.t0; if (s.wait) yaw += Math.sin(tu * 0.9) * (s.act ? 0.12 : 0.55) * Math.min(1, tu / 1.5); const turn = 0.45; if (tu < turn && pr !== s) { const py = pr.yaw + (pr.wait ? Math.sin((pr.t1 - pr.t0) * 0.9) * (pr.act ? 0.12 : 0.55) : 0); yaw = py + angleDiff(py, yaw) * smooth(tu / turn); } return { x: lerp(s.x0, s.x1, f), z: lerp(s.z0, s.z1, f), yaw: wrapAngle(yaw), moving: !s.wait, act: s.act }; }
  at(t: number): GuardPose { let p = this.parts[0]; for (const q of this.parts) if (t >= q.t) p = q; return this.pose(p, t); }
}
export const camYaw = (c: CamDef, t: number) => { const u = (((t + c.phase) % c.period) + c.period) % c.period / c.period; const k = u < 0.5 ? smooth(clamp01((u - 0.06) / 0.38)) : 1 - smooth(clamp01((u - 0.56) / 0.38)); return c.yaw + (k * 2 - 1) * c.sweep; };
export const laserOn = (l: LaserDef, t: number) => { if (!l.off) return true; const p = l.on + l.off; return (((t + l.phase) % p) + p) % p < l.on; };
export const laserIn = (l: LaserDef, t: number) => { const p = l.on + l.off, u = (((t + l.phase) % p) + p) % p; return u < l.on ? 0 : p - u; };
export const laserAt = (l: LaserDef, t: number) => { if (!l.mv) return { x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1 }; const k = Math.sin((t / l.mv.period) * Math.PI * 2); return { x0: l.x0 + l.mv.dx * k, z0: l.z0 + l.mv.dz * k, x1: l.x1 + l.mv.dx * k, z1: l.z1 + l.mv.dz * k }; };
export const crosses = (ax: number, az: number, bx: number, bz: number, l: { x0: number; z0: number; x1: number; z1: number }) => { const d = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); const a = d(ax, az, bx, bz, l.x0, l.z0), b = d(ax, az, bx, bz, l.x1, l.z1), c = d(l.x0, l.z0, l.x1, l.z1, ax, az), e = d(l.x0, l.z0, l.x1, l.z1, bx, bz); return a * b < 0 && c * e <= 0 && (c !== 0 || e !== 0); };

/** Whether somebody who goes from a to b between two moments cuts the beam, which may be on the move itself. */
export const cuts = (l: LaserDef, t0: number, ax: number, az: number, t1: number, bx: number, bz: number) => { if (!l.mv) return crosses(ax, az, bx, bz, l); const w = (Math.PI * 2) / l.mv.period, k0 = Math.sin(t0 * w), k1 = Math.sin(t1 * w); return crosses(ax - l.mv.dx * k0, az - l.mv.dz * k0, bx - l.mv.dx * k1, bz - l.mv.dz * k1, l); };

/** Seconds since the front of the current sweep passed x; negative while it is still on its way. */
export const sweepU = (s: { first: number; every: number; x0: number; v: number }, t: number, x: number) => { const u = t - s.first - (s.x0 - x) / s.v; return u < 0 ? u : u % s.every; };
export const sweepOn = (L: Level, t: number, x: number) => { for (const s of L.sweeps) { const u = sweepU(s, t, x); if (u >= 0 && u < s.dur) return s; } return null; };
/** Seconds until something passes over x again, zero while it does. */
export const sweepIn = (L: Level, t: number, x: number) => { let b = 1e9; for (const s of L.sweeps) { const u = sweepU(s, t, x); b = Math.min(b, u < 0 ? -u : u < s.dur ? 0 : s.every - u); } return b; };

/* ---------- being seen ---------- */
export type Mode = 'sneak' | 'walk' | 'run';
export const SPEED: Record<Mode, number> = { sneak: 3, walk: 4.6, run: 6.4 }; export const NOISE: Record<Mode, number> = { sneak: 0, walk: 2.4, run: 5.8 };
export interface Eye { x: number; z: number; yaw: number; range: number; half: number; near: number; k: number }
export const eyeOf = (kind: GuardDef['kind'], range = 0): Omit<Eye, 'x' | 'z' | 'yaw'> => ({ guard: { range: range || 8.4, half: 0.74, near: 1.5, k: 1 }, steward: { range: range || 7, half: 0.7, near: 1.2, k: 0.75 }, chief: { range: range || 9.2, half: 0.8, near: 1.8, k: 1.25 }, elite: { range: range || 9.6, half: 0.78, near: 1.8, k: 1.35 }, dog: { range: range || 4.6, half: 1.6, near: 3.4, k: 1.1 }, sholmes: { range: range || 9, half: 0.85, near: 2.2, k: 1.3 }, ganimard: { range: range || 8, half: 0.7, near: 1.6, k: 1.1 }, vip: { range: 0.1, half: 0.1, near: 0, k: 0 } })[kind];
/** Sharper eyes than anybody has, for plans that should not depend on a hair's breadth. */
export const wary = (e: Eye): Eye => ({ ...e, range: e.range * 1.04, half: e.half * 1.18, near: e.near * 2 });
/** How fast someone notices you, per second. 1 = spotted after a second. */
export function exposure(L: Level, e: Eye, x: number, z: number, low: boolean, dark: number, shut?: (d: number) => boolean): number { const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d > e.range) return 0; const a = Math.abs(angleDiff(e.yaw, Math.atan2(dx, dz))); const close = d < e.near * (low ? 0.55 : 1); if (a > e.half && !close) return 0; if (!L.sees(e.x, e.z, x, z, low, shut)) return 0; const f = 1 - d / e.range; let r = lerp(0.36, 2.9, f * f * 0.6 + f * 0.4) * e.k; if (a > e.half * 0.72) r *= 0.6; if (low) r *= 0.58; r *= lerp(1, 0.52, dark); return close ? Math.max(r, 2) : r; }

const SHARP = new Set(['chief', 'sholmes', 'ganimard']);
/** What a disguise does to a pair of eyes. `open`: the costume belongs in this room. 0 = nobody cares, 1 = no help at all. */
export const blend = (kind: string, d: number, open: boolean, gait: Mode, cover: number, known = false) => (open ? (gait === 'walk' ? ((SHARP.has(kind) && d < 2.2) || (known && d < 3) ? 0.45 : 0) : 0.35) : cover < 1 ? (SHARP.has(kind) || known || d < 2 ? 0.9 : cover) : 1);

/* ---------- plans ---------- */
export interface Stop { x: number; z: number; wait: number; mode: Mode; node?: string; cue?: string[] }
export interface Plan { heist: string; entry: string; exit: string; disguise: string; gadgets: string[]; crew: string[]; announce: boolean; stops: Stop[] }
export interface PathSeg { t0: number; t1: number; x0: number; z0: number; x1: number; z1: number; mode: Mode; stop: number; act?: string; idle?: boolean }
export interface TrackPose { x: number; z: number; yaw: number; mode: Mode; act?: string; stop: number; idle: boolean }
export interface Skill { pick: number; dial: number; badge: boolean; intel: string[]; cutter: number; speed: number }
export const doorTime = (d: DoorDef, s: Skill) => (d.kind === 'lock' ? 4 * s.pick : d.kind === 'wall' ? 8 * s.pick : d.kind === 'badge' ? (s.badge ? 0.6 : 7 * s.pick) : d.kind === 'vault' ? 0 : 0);
/** Seconds between the two ends of a ladder, shaft or rope. */
export const rideTime = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.max(0.9, Math.hypot(a.x - b.x, a.z - b.z) / 9);
export const nodeTime = (n: NodeDef, s: Skill) => (n.kind === 'hide' ? 0.6 : n.kind === 'vent' ? 0.3 : n.kind === 'door' ? n.time * s.pick : n.game === 'dial' ? n.time * s.dial : n.time);
/** First moment after `t` when somebody on a timetable stands still next to (x, z). */
export function meet(L: Level, id: string, x: number, z: number, t: number) { const g = L.guards.find(q => q.id === id); if (!g) return t; const r = (L.memo.rounds[id] ??= new Round(L, g)) as Round; for (let k = 0; k < 520; k++) { const p = r.at(t + k * 0.5); if (!p.moving && Math.hypot(p.x - x, p.z - z) < 2.4) return t + k * 0.5 + (k ? 0.8 : 0); } return t; }
/** Turns a list of stops into exact positions over time. */
export class Track {
  segs: PathSeg[] = []; total = 0; cues: { t: number; id: string; stop: number }[] = []; arrive: number[] = []; broken = -1; done = false; stopEnd: number[] = [];
  constructor(public L: Level, public p: Plan, public skill: Skill, opened: Set<string> = new Set()) {
    const s = skill, e = L.gateOf(p.entry), zones = (L.zones[p.disguise] ?? []) as string[], open = (x: number, z: number) => { const r = L.roomAt(x, z); return !!r && zones.includes(r.zone); }; let x = e.x, z = e.z, t = 0; const seen = new Set(opened); p.stops.forEach((st, k) => {
      if (this.broken >= 0) return; const q = L.route(x, z, st.x, st.z, seen); if (!q) { this.broken = k; return; }
      for (let i = 0; i < q.length - 1; i++) {
        const [ax, az] = q[i], [bx, bz] = q[i + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz); if (len < 0.01) continue; const n = Math.ceil(len / 0.4); let from = 0, mode: Mode = open(ax, az) ? 'walk' : st.mode;
        const go = (g: number) => { if (g <= from) return; const d = (len * (g - from)) / (SPEED[mode] * (mode === 'sneak' ? s.speed : 1)); this.segs.push({ t0: t, t1: t + d, x0: ax + dx * from, z0: az + dz * from, x1: ax + dx * g, z1: az + dz * g, mode, stop: k }); t += d; from = g; };
        for (let m = 1; m <= n; m++) { const f = m / n, px = ax + dx * f, pz = az + dz * f, c = L.idx(px, pz), d = c >= 0 && L.door[c] >= 0 ? L.doors[L.door[c]] : null; if (d && !seen.has(d.id)) { const w = doorTime(d, s); seen.add(d.id); if (w > 0) { go(Math.max(0, (m - 2) / n)); const wx = ax + dx * from, wz = az + dz * from; this.segs.push({ t0: t, t1: t + w, x0: wx, z0: wz, x1: wx + dx * 1e-4, z1: wz + dz * 1e-4, mode: 'sneak', stop: k, act: d.name, idle: true }); t += w; } } const md = open(px, pz) ? 'walk' : st.mode; if (md !== mode) { go((m - 1) / n); mode = md; } }
        go(1);
      }
      x = st.x; z = st.z; this.arrive[k] = t; for (const c of st.cue ?? []) this.cues.push({ t: t + 0.05, id: c, stop: k }); const n = st.node ? L.nodeOf(st.node) : null; const hide = n?.kind === 'hide'; if (n?.follow && s.intel.includes('countess')) { const w = meet(L, n.follow, st.x, st.z, t + st.wait) - t; if (w > 0.05) { this.segs.push({ t0: t, t1: t + w, x0: x, z0: z, x1: x, z1: z, mode: 'sneak', stop: k, act: 'wait', idle: true }); t += w; } } else if (st.wait > 0 && !hide) { this.segs.push({ t0: t, t1: t + st.wait, x0: x, z0: z, x1: x, z1: z, mode: 'sneak', stop: k, idle: true }); t += st.wait; } if (n) { const w = nodeTime(n, s); this.segs.push({ t0: t, t1: t + w, x0: x, z0: z, x1: x, z1: z, mode: 'sneak', stop: k, act: n.id, idle: true }); t += w; if (n.kind === 'vent' && n.to) { const o = L.nodeOf(n.to)!, r = rideTime({ x, z }, o); this.segs.push({ t0: t, t1: t + r, x0: x, z0: z, x1: o.x, z1: o.z, mode: 'sneak', stop: k, act: 'vent' }); t += r; x = o.x; z = o.z; } if (hide && st.wait > 0) { this.segs.push({ t0: t, t1: t + st.wait, x0: x, z0: z, x1: x, z1: z, mode: 'sneak', stop: k, act: 'hidden', idle: true }); t += st.wait; } if (n.door) seen.add(n.door); } this.stopEnd[k] = t;
    }); this.total = t; const o = L.gateOf(p.exit), l = p.stops[p.stops.length - 1]; this.done = this.broken < 0 && !!l && Math.hypot(l.x - o.x, l.z - o.z) < T * 1.2;
  }
  at(t: number): TrackPose { const S = this.segs; if (!S.length) { const e = this.L.gateOf(this.p.entry); return { x: e.x, z: e.z, yaw: e.yaw, mode: 'sneak', stop: 0, idle: true }; } let a = 0, b = S.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (S[m].t0 <= t) a = m; else b = m - 1; } const s = S[a], f = clamp01((t - s.t0) / Math.max(1e-3, s.t1 - s.t0)); let k = a; while (k > 0 && Math.hypot(S[k].x1 - S[k].x0, S[k].z1 - S[k].z0) < 1e-3) k--; return { x: lerp(s.x0, s.x1, f), z: lerp(s.z0, s.z1, f), yaw: Math.atan2(S[k].x1 - S[k].x0, S[k].z1 - S[k].z0), mode: s.mode, act: s.act, stop: s.stop, idle: !!s.idle }; }
}

/* ---------- risk ---------- */
export interface Known { guards: boolean; cams: boolean; lasers: boolean }
export interface Risk { t: number; level: number; x: number; z: number; who: string; kind: 'guard' | 'cam' | 'laser' | 'noise' }
/** Which security the crew switches off, and when. */
export interface Effects { cams: [number, number][]; lasers: [number, number][]; freeze: [number, number][]; groups: Record<string, [number, number][]>; charm: { id: string; t0: number; t1: number }[]; dark?: [number, number][] }
export const inside = (l: [number, number][] | undefined, t: number) => !!l && l.some(q => t >= q[0] && t < q[1]);
export class Watch {
  rounds: Round[]; constructor(public L: Level) { this.rounds = L.guards.map(g => new Round(L, g)); }
  /** Plays the plan against everything that is known and reports every moment somebody might notice. */
  analyse(tr: Track, know: Known, fx: Effects, o: { zones: string[]; cover: number; known?: boolean; dt?: number; from?: number; to?: number; free?: string; margin?: number }): { risks: Risk[]; peak: number; sus: Float32Array; steps: number; dt: number } {
    const L = this.L, dt = o.dt ?? 0.2, n = Math.ceil(tr.total / dt) + 1, sus = new Float32Array(n), risks: Risk[] = [], G = new Float32Array(L.guards.length), C = new Float32Array(L.cams.length); let peak = 0, px = 0, pz = 0; const doors = new Float32Array(L.doors.length).fill(-9); const loud = tr.p.stops.map((q, k) => ({ n: q.node ? L.nodeOf(q.node) : null, t: tr.stopEnd[k] ?? -9, x: q.x, z: q.z })).filter(q => q.n?.noisy && !(q.n.game === 'swap' && tr.skill.intel.includes('copy'))).map(q => ({ t: q.t, x: q.x, z: q.z, r: q.n!.noisy! })); const say = (r: Risk) => { const l = risks[risks.length - 1]; if (l && l.who === r.who && r.t - l.t < 1.2) { if (r.level > l.level) { l.level = r.level; } l.t = r.t; } else risks.push(r); };
    const k0 = Math.max(0, Math.floor((o.from ?? 0) / dt)), k1 = Math.min(n, Math.ceil((o.to ?? 1e9) / dt) + 1); for (let k = k0; k < k1; k++) {
      const t = k * dt, p = tr.at(t), room = L.roomAt(p.x, p.z), dark = inside(fx.dark, t) ? 1 : room?.dark ?? 0, open = room ? o.zones.includes(room.zone) : false, low = p.mode === 'sneak' && (!p.act || p.act === 'wait') && !open; const wait = p.act === 'wait'; const hid = p.act === 'hidden' || p.act === 'vent' || !!(p.act && L.nodeOf(p.act)?.kind === 'hide'); let top = 0; const q = L.idx(p.x, p.z); if (q >= 0 && L.door[q] >= 0) doors[L.door[q]] = t;
      const poses = this.rounds.map(r => r.at(t)); if (know.guards) for (const g of poses) { const i = L.idx(g.x, g.z); if (i >= 0 && L.door[i] >= 0) doors[L.door[i]] = t; } const shut = (d: number) => L.doors[d].kind !== 'arch' && L.doors[d].kind !== 'open' && t - doors[d] > 1.2;
      if (know.guards) L.guards.forEach((g, i) => { if (g.kind === 'vip' || inside(fx.freeze, t) || fx.charm.some(c => c.id === g.id && t >= c.t0 && t < c.t1)) { G[i] = Math.max(0, G[i] - dt * 0.4); return; } let e: Eye = { ...poses[i], ...eyeOf(g.kind, g.range) }; if (o.margin) e = wary(e); let r = hid || g.blind ? 0 : exposure(L, e, p.x, p.z, low, dark, shut); const d = Math.hypot(e.x - p.x, e.z - p.z); r *= p.act && !wait && p.act !== o.free ? 1 : blend(g.kind, d, open, 'walk', o.cover, o.known); if (!hid && !open && d < NOISE[p.mode] && !p.idle) { r = Math.max(r, 0.9); } G[i] = clamp(G[i] + (r > 0 ? r * dt : -0.35 * dt), 0, 1.4); if (r > 0 && G[i] > 0.3) say({ t, level: G[i], x: p.x, z: p.z, who: g.name, kind: 'guard' }); top = Math.max(top, G[i]); });
      if (know.cams) L.cams.forEach((c, i) => { if (inside(fx.cams, t) || inside(fx.groups['cam:' + c.group], t) || inside(fx.groups['cam:*'], t)) { C[i] = 0; return; } let r = hid ? 0 : exposure(L, { x: c.x, z: c.z, yaw: camYaw(c, t), range: c.range, half: 0.42, near: 0, k: 1.15 }, p.x, p.z, low, dark * 0.6, shut); r *= p.act && !wait && p.act !== o.free ? 1 : blend('cam', 9, open, 'walk', o.cover); C[i] = clamp(C[i] + (r > 0 ? r * dt : -0.5 * dt), 0, 1.4); if (r > 0 && C[i] > 0.3) say({ t, level: C[i], x: p.x, z: p.z, who: 'Camera', kind: 'cam' }); top = Math.max(top, C[i]); });
      if (know.lasers && k > k0) for (const l of L.lasers) { if (inside(fx.lasers, t) || inside(fx.groups['laser:' + l.group], t) || inside(fx.groups['laser:*'], t) || !(laserOn(l, t) || (o.margin && (laserOn(l, t - o.margin) || laserOn(l, t + o.margin)))) || p.act === 'vent') continue; if (cuts(l, t - dt, px, pz, t, p.x, p.z) && (l.h === 'full' || (l.h === 'high' && p.mode !== 'sneak'))) { say({ t, level: 1.3, x: p.x, z: p.z, who: 'Laser', kind: 'laser' }); top = 1.3; } } if (know.guards) for (const q of loud) if (t >= q.t && t < q.t + dt) L.guards.forEach((g, i) => { const d = Math.hypot(poses[i].x - q.x, poses[i].z - q.z); if (g.kind !== 'vip' && d < q.r && !inside(fx.freeze, t) && !fx.charm.some(c => c.id === g.id && t >= c.t0 && t < c.t1) && (d < q.r * 0.55 || L.roomAt(poses[i].x, poses[i].z) === room)) { say({ t, level: 0.8, x: p.x, z: p.z, who: g.name, kind: 'noise' }); top = Math.max(top, 0.8); } }); const sw = sweepOn(L, t, p.x); if (sw && p.z > sw.z0 * T && p.z < sw.z1 * T && p.mode !== 'sneak') { say({ t, level: 1.3, x: p.x, z: p.z, who: sw.name, kind: 'laser' }); top = 1.3; } sus[k] = top; peak = Math.max(peak, top); px = p.x; pz = p.z;
    } return { risks: risks.filter(r => r.level > 0.42), peak, sus, steps: n, dt };
  }
}
