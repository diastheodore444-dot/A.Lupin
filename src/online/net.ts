import type { Auth, User } from 'firebase/auth';
import type { Database } from 'firebase/database';
import { attach, cloud, detach, flushNow, follow, newer } from '../core/cloud';
import { adopt, fresh, save, store, type Save } from '../core/save';
import { dayKey, renown, weekKey } from '../story/jobs';
import { onScore } from '../story/results';
/** Logins, cloud saves and world rankings in the owner's own Firebase project. Without settings in firebase-config.js none of this is ever loaded, and the game runs offline. */
interface Cfg { apiKey?: string; authDomain?: string; databaseURL?: string; projectId?: string; appId?: string }
const emu = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('emu');
const cfg = (): Cfg => (emu ? { apiKey: 'demo', projectId: 'demo-lupin', authDomain: 'localhost', databaseURL: 'https://demo-lupin-default-rtdb.firebaseio.com' } : ((window as unknown as { FIREBASE?: Cfg }).FIREBASE ?? {}));
export const configured = () => !!cfg().apiKey?.trim();
export let A: typeof import('firebase/auth'); export let D: typeof import('firebase/database'); export let db: Database; let auth: Auth;
export const net = { state: 'off' as 'off' | 'load' | 'out' | 'in' | 'fail', why: '', uid: '', guest: false, mail: '', skew: 0 };
/** Set by the start-up code: whether a career can be swapped right now, and how. */
export const hooks = { free: () => false, load: (_c: Save) => {}, change: () => {} };
/** The server's clock, the same for everybody. */
export const now = () => Date.now() + net.skew;
const OWN = 'a-lupin-owner', read = () => { try { return localStorage.getItem(OWN) ?? ''; } catch { return ''; } }, write = (v: string) => { try { if (v) localStorage.setItem(OWN, v); else localStorage.removeItem(OWN); } catch { /* storage may be blocked */ } };
const set = (s: typeof net.state, why = '') => { net.state = s; net.why = why; hooks.change(); };
let booting: Promise<void> | null = null;
/** Loads the online part and picks up the last login of this browser. */
export function boot(): Promise<void> {
  return (booting ??= (async () => {
    if (!configured()) return; const c = cfg(); if (!c.databaseURL) { set('fail', 'The settings have no databaseURL. Create the Realtime Database in Firebase first, then copy the settings again.'); return; } set('load');
    try {
      const [app, a, d] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/database')]); A = a; D = d; const x = app.initializeApp(c); auth = a.getAuth(x); db = d.getDatabase(x); if (emu) { a.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); d.connectDatabaseEmulator(db, '127.0.0.1', 9000); }
      d.onValue(d.ref(db, '.info/serverTimeOffset'), s => { net.skew = Number(s.val()) || 0; }); await auth.authStateReady(); if (auth.currentUser) await enter(auth.currentUser); else set('out');
    } catch (e) { console.warn(e); booting = null; set('fail', reason(e) || 'No connection to the server. The game goes on offline.'); }
  })());
}
/** After a login: fetches the career kept online and decides which one to play on with. */
async function enter(u: User) {
  net.uid = u.uid; net.guest = u.isAnonymous; net.mail = u.email ?? ''; const [who, g] = read().split('|'), other = !!who && who !== u.uid, ref = D.ref(db, `users/${u.uid}/save`); let c: Save | null = null;
  try { c = await attach({ get: async () => { const s = await D.get(ref); return { exists: s.exists(), data: () => (s.val() ?? undefined) as Record<string, unknown> | undefined, metadata: { fromCache: false } }; }, set: d => D.set(ref, d) }); } catch (e) { console.warn(e); detach(); set('in', 'Your career could not be read. It is safe in this browser.'); return; }
  const load = other ? c ?? (g === 'g' ? null : fresh()) : newer(c) ? c : null; if (load) { if (!hooks.free()) { detach(); set('in', 'A newer career is waiting online. Go back to the title screen to load it.'); return; } hooks.load(load); }
  write(u.uid + (u.isAnonymous ? '|g' : '|')); follow(); if (!save.name) { save.name = `Thief ${100 + Math.floor(Math.random() * 900)}`; store(); } set('in'); void scores();
}
const WHY: Record<string, string> = { 'invalid-credential': 'Wrong e-mail or password.', 'wrong-password': 'Wrong e-mail or password.', 'user-not-found': 'Wrong e-mail or password.', 'email-already-in-use': 'This e-mail already has an account. Sign in instead.', 'weak-password': 'Use at least 6 characters.', 'missing-password': 'Type a password too.', 'invalid-email': 'That is not an e-mail address.', 'popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.', 'popup-closed-by-user': '', 'cancelled-popup-request': '', 'unauthorized-domain': 'This website is not on Firebase’s list of authorised domains yet.', 'operation-not-allowed': 'This way of signing in is not switched on in Firebase yet.', 'configuration-not-found': 'Authentication is not switched on in Firebase yet.', 'admin-restricted-operation': 'Guest logins are not switched on in Firebase yet.', 'api-key-not-valid.-please-pass-a-valid-api-key.': 'The apiKey in firebase-config.js is not right.', 'network-request-failed': 'No connection. Try again.', 'too-many-requests': 'Too many tries. Wait a minute.', 'requires-recent-login': 'Sign out, sign in again and then delete.' };
export const reason = (e: unknown) => { const c = String((e as { code?: string })?.code ?? '').replace('auth/', ''); return c in WHY ? WHY[c] : /permission/i.test(String(e)) ? 'The database refused. Its rules are probably not published yet.' : c || 'Something went wrong. Try again.'; };
/** Runs one login step. Answers with a message for the player, or an empty string when all went well. */
const step = async (f: () => Promise<User | null>) => { try { const u = await f(); if (u) await enter(u); return ''; } catch (e) { console.warn(e); return reason(e); } };
export const guest = () => step(async () => (await A.signInAnonymously(auth)).user);
export const google = () => step(async () => { const p = new A.GoogleAuthProvider(), u = auth.currentUser; if (u?.isAnonymous) try { return (await A.linkWithPopup(u, p)).user; } catch (e) { const c = A.GoogleAuthProvider.credentialFromError(e as Parameters<typeof A.GoogleAuthProvider.credentialFromError>[0]); if (!/already-in-use/.test(String((e as { code?: string }).code)) || !c) throw e; return (await A.signInWithCredential(auth, c)).user; } return (await A.signInWithPopup(auth, p)).user; });
export const mail = (m: string, pw: string, make: boolean) => step(async () => { const u = auth.currentUser; if (!make) return (await A.signInWithEmailAndPassword(auth, m, pw)).user; if (u?.isAnonymous) return (await A.linkWithCredential(u, A.EmailAuthProvider.credential(m, pw))).user; return (await A.createUserWithEmailAndPassword(auth, m, pw)).user; });
export const forgot = (m: string) => step(async () => { await A.sendPasswordResetEmail(auth, m); return null; });
/** The career must be safe online before this browser forgets it. */
export async function signOut(): Promise<string> { if (cloud.state === 'on' && !(await flushNow())) return 'Your career could not be saved online just now, so you stay signed in. Try again in a moment.'; detach(); await A.signOut(auth); write(''); adopt(fresh()); net.uid = net.mail = ''; set('out'); return ''; }
export async function erase(): Promise<string> { const u = auth.currentUser; if (!u) return ''; try { detach(); await D.remove(D.ref(db, `users/${u.uid}`)); await Promise.all([['daily', 'd' + dayKey()], ['weekly', weekKey()], ['fame', 'all']].map(([b, k]) => D.remove(D.ref(db, `boards/${b}/${k}/${u.uid}`)))); await A.deleteUser(u); write(''); net.uid = net.mail = ''; set('out'); return ''; } catch (e) { return reason(e); } }

// ---- rankings ----
export type Board = 'daily' | 'weekly' | 'fame'; export interface Rank { id: string; n: string; s: number }
export const boardKey = (b: Board) => (b === 'daily' ? 'd' + dayKey() : b === 'weekly' ? weekKey() : 'all');
export async function submit(b: Board, k: string, s: number) { if (net.state !== 'in' || !s) return; const r = D.ref(db, `boards/${b}/${k}/${net.uid}`), v = (await D.get(r)).val() as { s: number; n: string } | null; s = Math.min(5e6, Math.round(s)); if (v && v.s >= s && v.n === save.name) return; await D.set(r, { n: save.name, s: Math.max(s, v?.s ?? 0), t: D.serverTimestamp() }); }
/** Fame counts a retired legend above everybody who has not retired yet. */
export async function scores() { try { for (const b of ['daily', 'weekly'] as const) { const k = boardKey(b); await submit(b, k, save.jobs.best[k] ?? 0); } await submit('fame', 'all', save.legend * 1000 + renown().lv); } catch (e) { console.warn(e); } }
export async function top(b: Board, n = 25): Promise<Rank[]> { const s = await D.get(D.query(D.ref(db, `boards/${b}/${boardKey(b)}`), D.orderByChild('s'), D.limitToLast(n))), l: Rank[] = []; s.forEach(c => { const v = c.val() as Rank; l.push({ id: c.key!, n: v.n, s: v.s }); }); return l.reverse(); }
onScore.f = (b, k, p) => void submit(b, k, p).catch(e => console.warn(e));
