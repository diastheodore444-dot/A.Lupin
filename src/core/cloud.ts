import { better, onStore, save, type Save } from './save';
/** Keeps a private copy of the save with the player's own account, so that a cleared browser or another computer does not end a career. The game runs just as well without it. */
interface Snap { exists: boolean; data(): Record<string, unknown> | undefined; metadata: { fromCache: boolean } }
interface Doc { get(): Promise<Snap>; set(d: Record<string, unknown>): Promise<void> }
interface Host { use?(n: 'db'): Promise<{ doc(p: string): Doc } | null>; use?(n: 'user'): Promise<{ id(): Promise<string | null> } | null>; hot?: { snapshot?(f: () => unknown): void; ready?(f: (d: { json?: string }) => void): void; data?: { json?: string } } }
export const host = () => (window as unknown as { claude?: Host }).claude;
export const cloud = { state: 'off' as 'off' | 'wait' | 'on' };
let doc: Doc | null = null, timer = 0, busy = false, sent = '', fails = 0;
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** Newspaper photographs are large and stay in this browser. The time of saving alone is no reason to write. */
const slim = () => { const { at: _at, ...s } = save; return JSON.stringify({ ...s, news: s.news.map(n => (n.img.startsWith('data:') ? { ...n, img: 'camera' } : n)) }); };

/** Looks for a stored career. Null when there is none, or when the game runs outside its home page. Nothing is written before the store has answered. */
export async function connect(): Promise<Save | null> {
  const h = host(); if (!h?.use) return null; cloud.state = 'wait';
  try {
    const [db, user] = await Promise.all([h.use('db'), h.use('user')]), id = await user?.id(); if (!db || !id) { cloud.state = 'off'; return null; }
    const d = db.doc(`data/users/${id}/a-lupin`); let s = await d.get(); for (let i = 0; i < 5 && s.metadata.fromCache; i++) { await wait(1200); s = await d.get(); } if (s.metadata.fromCache) { cloud.state = 'off'; return null; }
    const b = s.data(); doc = d; if (typeof b?.json !== 'string') return null; sent = b.json; return { ...(JSON.parse(b.json) as Save), at: Number(b.at) || 0 };
  } catch { doc = null; cloud.state = 'off'; return null; }
}
/** Another home for the save: the player's own login on the game's website. Answers with the career kept there. */
export async function attach(d: Doc): Promise<Save | null> { detach(); cloud.state = 'wait'; const b = (await d.get()).data(); doc = d; sent = ''; fails = 0; if (typeof b?.json !== 'string') return null; sent = b.json; return { ...(JSON.parse(b.json) as Save), at: Number(b.at) || 0 }; }
export function detach() { clearTimeout(timer); doc = null; cloud.state = 'off'; }
/** Writes what is still open. True when everything is safe. */
export async function flushNow() { for (let i = 0; i < 6 && doc; i++) { await flush(); if (slim() === sent || !save.story.length) return true; await wait(500); } return !save.story.length; }
let wired = false;
/** From now on every save is copied. Not called when a longer career turned up too late to be loaded: that one must not be overwritten. */
export function follow() { if (!doc) return; cloud.state = 'on'; if (wired) { void flush(); return; } wired = true; onStore(() => { clearTimeout(timer); timer = window.setTimeout(flush, 1500); }); document.addEventListener('visibilitychange', () => { if (document.hidden) void flush(); }); void flush(); }
async function flush(): Promise<void> {
  if (!doc || busy) return; clearTimeout(timer); const json = slim(); if (json === sent || !save.story.length) return; busy = true;
  try { await doc.set({ at: save.at, json }); sent = json; fails = 0; } catch (e) { const c = (e as { code?: string })?.code ?? ''; if (++fails > 6 || /invalid|quota|revoked|granted|capability/.test(c)) { doc = null; cloud.state = 'off'; } } finally { busy = false; }
  if (doc && slim() !== sent) timer = window.setTimeout(flush, 1500 + fails * 4000 + Math.random() * 500);
}
/** What came from the account, if it should replace what this browser holds. */
export const newer = (c: Save | null): c is Save => !!c && better(c, save);
