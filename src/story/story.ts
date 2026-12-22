import { mark, save, seen, type News } from '../core/save';
import { fmtMoney } from '../core/math';
import type { Line } from '../ui/dialogue';
import type { HeistResult } from '../heist/play';
import type { ChaseResult } from '../chase/kind';
import { heist, type HeistId } from './heists';
import { CAST } from './cast';
import { favourite } from '../core/save';

/* ---------- conversations in the hideout ---------- */
interface Scene { id: string; when: () => boolean; lines: Line[] }
const done = (h: string) => (save.heists[h]?.done ?? 0) > 0, tries = (h: string) => save.heists[h]?.tries ?? 0;
const SCENES: Scene[] = [
  { id: 'home', when: () => true, lines: [
    ['victoire', 'Arsène! You wrote to a NEWSPAPER? “I shall steal the smile, the necklace, the gold and the train.” Signed with your real name!', 'angry'], ['lupin', 'It would be rude to surprise them.', 'happy'],
    ['gilbert', 'Boss, every betting shop in Paris gives you terrible odds. If we bet on ourselves, one good night pays for everything.', 'happy'], ['victoire', 'And if we lose?', 'sus'], ['lupin', 'Then I shall be terribly embarrassed. Gilbert, what do we need?'],
    ['gilbert', 'Secrets! Guard rosters, camera boxes, that sort of thing. They are marked on your map. Two or three of them, and the blueprint on this table comes alive.'], ['victoire', 'And buy decent gloves. Your hands are freezing.', 'happy']] },
  { id: 'plan', when: () => (save.intel.louvre?.length ?? 0) >= 2 && !tries('louvre'), lines: [['gilbert', 'We know enough about the Louvre to draw a route. The plan table is ready when you are.', 'happy'], ['lupin', 'A plan is a promise to be broken elegantly.', 'happy']] },
  { id: 'caught', when: () => save.stats.caught > 0, lines: [['victoire', 'Prison! Before supper!', 'angry'], ['lupin', 'Only for an hour. I left through the laundry, and their sheets are a disgrace.'], ['gilbert', 'I kept the blueprint exactly as you drew it. The stake is still on the table too. Change one thing and go again.', 'happy']] },
  { id: 'louvre', when: () => done('louvre'), lines: [
    ['gilbert', 'She is smaller than I thought.', 'awe'], ['lupin', 'Everybody says so. She hates it.', 'happy'], ['victoire', 'Over the armchair. She can watch the door.'], ['grognard', 'Hrm. You are the one with the hat.', 'sus'], ['lupin', 'And you are the one who opened the safe of the Crédit Lyonnais.', 'awe'], ['grognard', 'It was open when I left.'],
    ['lupin', 'Grognard, the Opéra is giving a masked ball. The Countess will wear the Queen’s Necklace.'], ['grognard', 'I do not dance.', 'angry'], ['lupin', 'You will be opening the box office.', 'happy'], ['grognard', 'Hrm. I dance a little.', 'happy']] },
  { id: 'opera', when: () => done('opera'), lines: [
    ['josine', 'That necklace was mine, Arsène. I had been planning it for a year.', 'angry'], ['lupin', 'Joséphine Balsamo. How did you get in?', 'shock'], ['josine', 'Your exit is also an entrance. You should really look into that.', 'happy'], ['victoire', 'I let her in. She brought macarons.', 'happy'], ['josine', 'Forty gold bars under the Banque de France. You will need somebody who can keep a guard busy.'], ['lupin', 'And your price?'], ['josine', 'The truth about whose idea it was. In the newspaper.', 'happy'],
    ['gilbert', 'Boss? They took Ganimard off the case. They sent for the Englishman.', 'shock'], ['lupin', 'Herlock Sholmes. At last, somebody to talk to.', 'happy']] },
  { id: 'bank', when: () => done('bank'), lines: [
    ['victoire', 'They were here, Arsène. A man with a pipe and forty policemen. He was very polite. He wiped his feet.', 'dizzy'], ['gilbert', 'He took everything! The painting, the necklace, the gold. He took my good keyboard!', 'angry'], ['grognard', 'Left a letter.', 'sus'],
    ['sholmes', '“My dear Lupin. Your habits are as legible as a railway timetable. Your collection leaves for London on the Blue Express. I shall be travelling with it. Do come and wave. H. S.”'], ['lupin', 'He told us the train?', 'awe'], ['josine', 'It is a trap, obviously.'], ['lupin', 'It is an invitation. Nobody has ever sent me such a nice one.', 'happy']] },
  { id: 'train', when: () => done('train'), lines: [
    ['victoire', 'All of it. You brought back all of it.', 'happy'], ['gilbert', 'My keyboard!', 'happy'], ['lupin', 'With Mr Sholmes’s compliments. He is a very good loser. He has had to become one.', 'happy'],
    ['josine', 'And now? There is nothing left in Paris to steal.'], ['lupin', 'My dear, I did it in a hurry. Think how well I could do it if I took my time.', 'happy'], ['grognard', 'Hrm. Again, then.', 'happy']] },
  { id: 'cards', when: () => save.cards.length >= 8, lines: [['victoire', 'You keep finding your own calling cards all over the city.'], ['lupin', 'I was young. I thought it was good advertising.', 'happy'], ['gilbert', 'Half of them are out there still. I am just saying.']] },
  { id: 'rich', when: () => save.money >= 500000, lines: [['victoire', 'There is half a million in that wagon, and you eat your omelette standing up.', 'sus'], ['lupin', 'It keeps me humble.'], ['victoire', 'Buy a chandelier, Arsène.', 'happy']] },
];
/** Next conversation that has not been told yet. */
export function pending(): Scene | null { if (save.free) return null; for (const s of SCENES) if (!seen('t_' + s.id) && s.when()) return s; return null; }
export const told = (s: Scene) => mark('t_' + s.id);
/** Between the bank and the train Sholmes has emptied the gallery. */
export const raided = () => done('bank') && !done('train');

/* ---------- the front page ---------- */
const pick = <X>(a: X[], k: number) => a[Math.abs(Math.floor(k)) % a.length];
export const INTRO: News = { night: 1, head: 'Lupin Announces Four Thefts', sub: 'Gentleman thief sends his programme to this newspaper', img: 'hat', body: [
  '“Monsieur le Directeur, before the season is over I shall relieve the Louvre of a smile, the Opéra of a necklace, the Banque de France of its gold, and one very comfortable train of everything else.”',
  '“I mention it so that your readers may book good seats. Yours sincerely, A.Lupin.”', 'Inspector Ganimard says he has everything under control. His hat was later found on the statue of Molière.'] };
const HEAD: Record<string, [string, string][]> = {
  louvre: [['The Smile Has Left the Building', 'Mona Lisa replaced by a forgery. Nobody noticed until breakfast'], ['She Smiles No More', 'Louvre visitors queue for hours to look at a copy']],
  opera: [['The Countess Danced, the Diamonds Left', 'Queen’s Necklace vanishes in front of six hundred witnesses in masks'], ['A Waltz to Remember', 'Palais Garnier loses a necklace and most of its dignity']],
  bank: [['Forty Bars Short', 'Banque de France opens its deepest vault and finds a hat'], ['All That Glittered', 'Governor blames mice. Very strong mice']],
  train: [['Express Arrives Early, Empty', 'Herlock Sholmes escorted a train full of nothing to the sea'], ['Next Stop: Nowhere', 'The Treasure of the Kings gets off before its station']],
};
export function paper(r: HeistResult, gates: { in: string; out: string }, c: ChaseResult | null, marks: number): News {
  const n = save.heists[r.id]?.done ?? 1, d = heist(r.id), rv = r.rival === 'sholmes' ? 'Herlock Sholmes' : 'Inspector Ganimard', k = save.night + n; if (r.caught) return { night: save.night, head: pick(['Lupin in Handcuffs, Briefly', 'We Had Him for an Hour', 'Prisoner Leaves Without Paying'], k), sub: `${d.prize} safe, says ${rv}, who is less sure about the prisoner`, img: r.photo || 'cuffs', body: [`A.Lupin was arrested last night at ${place(d.place)}. He congratulated everybody, asked for a coffee, and was gone before it arrived.`, `“The handcuffs were empty but still warm,” said ${rv}.`, 'The city’s betting shops have not changed their odds.'] };
  const own = d.prize, [head, sub] = HEAD[r.id]?.[(n - 1) % 2] ?? pick<[string, string]>([[`${own}: Gone`, `${d.place} is missing something. Its owner is missing sleep`], [`Lupin Visits ${d.place}`, `He took ${own} and left the biscuits`], [`Who Has ${own}?`, 'Everybody knows. Nobody can prove it'], ['He Did It Again', `${d.place} counts its treasures and comes up one short`], ['A Card Where the Treasure Was', `“Thank you for your hospitality,” writes A.Lupin to ${d.place}`]], k); const b: string[] = []; b.push(`${r.announce ? 'He had announced it by post, with the date and a pressed violet. ' : ''}A.Lupin came in by ${low(gates.in)} and left by ${low(gates.out)}${r.exit === r.entry ? ', which guards had been told to watch, and which they had stopped watching' : ''}. He needed ${Math.floor(r.time / 60) ? `${Math.floor(r.time / 60)} minute${r.time >= 120 ? 's' : ''} and ` : ''}${Math.floor(r.time % 60)} seconds.`);
  b.push(r.peak === 0 ? pick(['No alarm rang. The guards describe an unusually pleasant evening.', 'Nobody saw anything. The guest book, however, has been signed.'], k) : r.peak < 3 ? pick(['One guard reports “a very elegant shadow”. He has been told to rest.', 'Several guards chased a tall hat through several rooms. The hat won.'], k) : pick(['The alarm was heard as far as Versailles, where several people applauded.', 'The alarm rang all night. The neighbours have asked Lupin to be quieter next time.'], k));
  if (c && r.chase) b.push(r.chase === 'car' ? `A small car, driven by an elderly lady, then left ${Math.max(2, 3 + c.tricks)} police vehicles in ${pick(['a fountain', 'a flower market', 'the Seine'], k)}.` : r.chase === 'roof' ? 'He was last seen over the rooftops of the ninth, bowing to a helicopter.' : 'He was last seen under a balloon, waving. The Eiffel Tower has asked for its flag back.');
  b.push(marks >= 5 ? `“I am going fishing,” said ${rv}.` : r.id === 'train' ? '“A most satisfactory failure,” said Mr Sholmes, and lit his pipe the wrong way round.' : pick([`“I had him,” said ${rv}, and walked into a revolving door, twice.`, `${rv} has a theory. It involves a balloon, two Lupins and a cheese.`, `“He is somewhere in France,” said ${rv}. Experts call it a breakthrough.`], k)); return { night: save.night, head, sub, img: r.photo || d.icon, body: b };
}
const place = (s: string) => (s === 'The Louvre' ? 'the Louvre' : s === 'Banque de France' || s === 'Gare du Nord' ? 'the ' + s : s === 'Palais Garnier' ? 'the ' + s : s), low = (s: string) => (/^(The|A|An) /.test(s) ? s[0].toLowerCase() + s.slice(1) : /^(Porter|Victoire)/.test(s) ? (s[0] === 'P' ? 'a porter’s trolley' : s) : 'the ' + s[0].toLowerCase() + s.slice(1));
/** Keeps the save small: only the latest pages keep their photograph. */
export function print(n: News) { save.news.push(n); if (save.news.length > 30) save.news.shift(); const p = save.news.filter(q => q.img.startsWith('data:')); for (const q of p.slice(0, -4)) q.img = 'camera'; }

/* ---------- lines on the phone at the start of a night ---------- */
export function nightCall(): Line[] | null { if (save.free) return null;
  if (!seen('t_call1')) { mark('t_call1'); return [['victoire', 'Four thefts, Arsène! FOUR! We have eleven euros and half a baguette.', 'angry'], ['lupin', 'Then I had better go for a walk.', 'happy'], ['victoire', 'Bring back wallets. And bring them to a Métro station before you do anything clever!', 'sus']]; }
  if (save.rep >= 3 && !seen('t_call2')) { mark('t_call2'); return [['sholmes', 'Good evening, Lupin. I am the voice you do not recognise on your telephone.'], ['lupin', 'Mr Sholmes! How do you like Paris?', 'happy'], ['sholmes', `It is full of footprints. You favour ${favour()}. I should vary that, if I were you.`, 'sus'], ['lupin', 'If you were me, you would have a better hat.', 'happy']]; }
  return null;
}
const DN: Record<string, string> = { tux: 'evening dress', guard: 'a guard’s uniform', guest: 'a mask', waiter: 'a waiter’s apron', police: 'a policeman’s cap', tourist: 'a tourist’s sandals', chef: 'a chef’s hat' }; const favour = () => DN[favourite('disguise', 1) ?? 'tux'] ?? 'evening dress'; void CAST; void fmtMoney;
