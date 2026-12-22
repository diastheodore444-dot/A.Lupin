export interface News { night: number; head: string; sub: string; img: string; body?: string[] }
/** Everything that survives between sessions. */
export interface Save {
  v: number; /** This career, when it was last saved, and the careers it replaced. */ id: string; at: number; over: string[]; money: number; rep: number; night: number; up: Record<string, number>; gear: Record<string, number>; disguises: string[]; intel: Record<string, string[]>; heists: Record<string, { tries: number; done: number; best: number; grade: string }>; trophies: string[]; cards: string[];
  /** Own look, cosmetics, techniques, renown, garage, hideout style, contracts and the choice to skip the story. */ look: Record<string, string | number>; own: string[]; tech: Record<string, number>; fame: number; legend: number; car: string; cars: string[]; carUp: Record<string, number>; home: Record<string, string>; jobs: { done: number; tier: number; best: Record<string, number>; streak: number }; free: boolean; name: string;
  habits: Record<string, Record<string, number>>; story: string[]; tips: string[]; news: News[]; wear: string; target: string | null; decor: string[]; plans: Record<string, unknown>; paid: string[]; stats: Record<string, number>; set: { music: number; sfx: number; sens: number; invert: boolean; shake: number; res: number; shadows: boolean; assist: boolean; /** Picture and thumb speed of the mobile version. */ mres: number; mshadows: boolean; msens: number };
}
const KEY = 'a-lupin-save-1';
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
export const fresh = (): Save => ({ v: 1, id: Math.random().toString(36).slice(2, 10), at: 0, over: [], money: 0, rep: 0, night: 1, up: {}, gear: {}, disguises: ['tux', 'tourist'], intel: {}, heists: {}, trophies: [], cards: [], habits: {}, story: [], tips: [], news: [], wear: 'tourist', target: null, decor: [], plans: {}, paid: [], stats: {}, look: {}, own: [], tech: {}, fame: 0, legend: 0, car: 'citron', cars: ['citron'], carUp: {}, home: {}, jobs: { done: 0, tier: 1, best: {}, streak: 0 }, free: false, name: '', set: { music: 0.7, sfx: 0.8, sens: 1, invert: false, shake: calm() ? 0 : 1, res: 1080, shadows: true, assist: false, mres: 640, mshadows: true, msens: 1 } });
export let save: Save = fresh(); export let hasSave = false;
export function loadSave(raw?: string | null) { try { const t = raw ?? localStorage.getItem(KEY); if (t) { const d = JSON.parse(t) as Partial<Save>; const f = fresh(); save = { ...f, ...d, set: { ...f.set, ...d.set }, jobs: { ...f.jobs, ...d.jobs } }; hasSave = save.stats.nights > 0 || save.money > 0 || save.story.length > 0; } } catch { /* private mode or damaged data: start fresh */ } return save; }
let copy: (() => void) | null = null; /** Called after every save, to copy it elsewhere. */ export const onStore = (f: () => void) => { copy = f; };
export function store() { save.at = Date.now(); copy?.(); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage may be blocked */ } }
export function resetSave() { const s = save.set, over = [...save.over, save.id].slice(-30); save = fresh(); save.set = s; save.over = over; hasSave = false; store(); }
/** Whether career a should be played on rather than b: the later copy of the same one, the one that replaced the other, or else the longer one. */
export const better = (a: Save, b: Save) => { if (a.id === b.id) return a.at > b.at; if (a.over?.includes(b.id)) return true; if (b.over?.includes(a.id)) return false; const n = (s: Save) => (s.stats?.nights ?? 0) * 1e3 + (s.rep ?? 0) * 500 + (s.story?.length ?? 0); return n(a) > n(b); };
/** Plays on with a career from elsewhere, but with the settings that suit this computer. */
export function adopt(c: Save) { const s = hasSave ? save.set : { ...save.set, ...c.set }; loadSave(JSON.stringify(c)); save.set = { ...fresh().set, ...s }; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage may be blocked */ } }
export const stat = (k: string, n = 1) => { save.stats[k] = (save.stats[k] ?? 0) + n; return save.stats[k]; }; export const statMax = (k: string, n: number) => { save.stats[k] = Math.max(save.stats[k] ?? 0, n); };
export const up = (k: string) => save.up[k] ?? 0; export const seen = (k: string) => save.story.includes(k); export const mark = (k: string) => { if (!save.story.includes(k)) save.story.push(k); };
/** What a job still costs: the bet stays on the table until the job is done. */
export const owed = (h: { id: string; stake: number }) => (save.paid.includes(h.id) ? 0 : h.stake);
export const intelOf = (h: string) => (save.intel[h] ??= []); export const habit = (kind: string, v: string) => { const h = (save.habits[kind] ??= {}); h[v] = (h[v] ?? 0) + 1; };
/** Most repeated choice of a kind, if it has been used at least `min` times. */
export function favourite(kind: string, min = 2): string | null { let b: string | null = null, n = min - 1; for (const [k, v] of Object.entries(save.habits[kind] ?? {})) if (v > n) { n = v; b = k; } return b; }
