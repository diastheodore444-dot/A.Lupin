import type { Save } from '../core/save';
/** Pieces on display in the hideout. The first four are the great heists. */
export interface Trophy { id: string; name: string; icon: string; how: string; done: (s: Save) => boolean }
const st = (s: Save, k: string) => s.stats[k] ?? 0, h = (s: Save, k: string) => s.heists[k]?.done ?? 0;
export const PRIZES: Trophy[] = [
  { id: 'louvre', name: 'La Joconde', icon: 'painting', how: 'Pull off the Louvre heist', done: s => h(s, 'louvre') > 0 }, { id: 'opera', name: 'The Queen’s Necklace', icon: 'necklace', how: 'Pull off the Opéra heist', done: s => h(s, 'opera') > 0 },
  { id: 'bank', name: 'Forty gold bars', icon: 'goldbar', how: 'Pull off the bank heist', done: s => h(s, 'bank') > 0 }, { id: 'train', name: 'The Treasure of the Kings', icon: 'gem', how: 'Pull off the train heist', done: s => h(s, 'train') > 0 },
];
export const TROPHIES: Trophy[] = [
  { id: 'p100', name: 'A hundred wallets', icon: 'wallet', how: 'Pick 100 pockets', done: s => st(s, 'pockets') >= 100 }, { id: 'p1000', name: 'The golden hand', icon: 'glove', how: 'Pick 1,000 pockets', done: s => st(s, 'pockets') >= 1000 },
  { id: 'c20', name: 'Butterfly in amber', icon: 'gem', how: 'Reach a ×20 combo', done: s => st(s, 'combo') >= 20 }, { id: 'c50', name: 'The conductor’s baton', icon: 'music', how: 'Reach a ×50 combo', done: s => st(s, 'combo') >= 50 },
  { id: 'perfect', name: 'Surgeon’s scalpel', icon: 'cutter', how: 'Make 10 perfect lifts', done: s => st(s, 'perfect') >= 10 }, { id: 'heat5', name: 'Bent police badge', icon: 'badge', how: 'Reach five stars', done: s => st(s, 'heat') >= 5 },
  { id: 'escape', name: 'Ganimard’s hat', icon: 'hat', how: 'Escape 15 chases', done: s => st(s, 'escapes') >= 15 }, { id: 'best', name: 'The egg', icon: 'egg', how: 'Pinch one thing worth €5,000', done: s => st(s, 'best') >= 5000 },
  { id: 'cards', name: 'The calling cards', icon: 'card', how: 'Find all 16 calling cards', done: s => s.cards.length >= 16 }, { id: 'golden', name: 'The golden pigeon', icon: 'pigeon', how: 'Catch the golden pigeon', done: s => st(s, 'golden') > 0 },
  { id: 'ghost', name: 'An empty footprint', icon: 'ghost', how: 'Finish a heist without raising an alarm', done: s => st(s, 'ghost') > 0 }, { id: 'exact', name: 'The perfect watch', icon: 'watch', how: 'Follow a plan to within ten seconds', done: s => st(s, 'exact') > 0 },
  { id: 'showman', name: 'The engraved invitation', icon: 'ticket', how: 'Announce a heist, then pull it off', done: s => st(s, 'showman') > 0 }, { id: 'sholmes', name: 'Sholmes’s violin', icon: 'music', how: 'Outsmart Herlock Sholmes', done: s => st(s, 'outsmart') > 0 },
  { id: 'rich', name: 'The first million', icon: 'bill', how: 'Own €1,000,000', done: s => st(s, 'peak') >= 1e6 }, { id: 'train', name: 'Every trick in the book', icon: 'news', how: 'Earn an S on all four heists', done: s => ['louvre', 'opera', 'bank', 'train'].every(k => s.heists[k]?.grade === 'S') },
];
/** Newly earned trophy ids, recorded in the save. */
export function newTrophies(s: Save): Trophy[] { s.stats.peak = Math.max(s.stats.peak ?? 0, s.money); const r = [...PRIZES.map(p => ({ ...p, id: 'prize-' + p.id })), ...TROPHIES].filter(t => !s.trophies.includes(t.id) && t.done(s)); for (const t of r) s.trophies.push(t.id); return r; }
