import { rng } from '../core/math';
import { up } from '../core/save';

export interface PerkDef { id: string; name: string; icon: string; r: 0 | 1 | 2 | 3; max: number; d: string[] }
export const RARITY = ['Common', 'Rare', 'Epic', 'Legendary'];
const P = (id: string, name: string, icon: string, r: 0 | 1 | 2 | 3, ...d: string[]): PerkDef => ({ id, name, icon, r, max: d.length, d });
export const PERKS: PerkDef[] = [
  P('fingers', 'Quick Fingers', 'glove', 0, 'Reach pockets from 0.6 m further away', 'Reach 1.2 m further', 'Reach 1.8 m further'),
  P('silk', 'Silk Slippers', 'mask', 0, 'Victims take 50% longer to notice', 'Twice as long to notice', 'Three times as long to notice'),
  P('rubber', 'Rubber Soles', 'shoe', 0, 'Run 8% faster', 'Run 16% faster', 'Run 24% faster'),
  P('pockets', 'Deep Pockets', 'bag', 0, 'All loot is worth 15% more', 'Worth 30% more', 'Worth 50% more'),
  P('spring', 'Spring Heels', 'spring', 0, 'Jump 12% higher', 'Jump 24% higher', 'Jump 36% higher'),
  P('cape', 'Satin Cape', 'cape', 0, 'Glide for 1 second longer', 'Glide 2 seconds longer', 'Glide almost forever'),
  P('cane', 'Telescopic Cane', 'cane', 0, 'Grapple 7 m further, reload faster', 'Grapple 14 m further, reload much faster'),
  P('wax', 'Waxed Soles', 'steps', 0, 'Slide faster and further', 'Slide a lot faster', 'You are basically a tram'),
  P('school', 'Fast Learner', 'star', 0, 'Gain 20% more experience', 'Gain 40% more', 'Gain 60% more'),
  P('lucky', 'Lucky Sou', 'dice', 0, 'Better cards turn up more often', 'Much better cards'),
  P('extra', 'Feather Boots', 'spring', 1, 'Jump once more in mid-air', 'Jump twice more in mid-air'),
  P('brush', 'Brush Pass', 'wallet', 1, 'Bumping into people picks a pocket (40%)', 'Bumping picks a pocket (70%)', 'Every bump picks a pocket'),
  P('vanish', 'Vanishing Act', 'smoke', 1, 'The police give up 40% faster', 'Give up 80% faster', 'Give up twice as fast, and more'),
  P('show', 'Showman', 'music', 1, 'Combos last 1.5 s longer and pay more', 'Combos last 3 s longer and pay a lot more'),
  P('heart', 'Double Espresso', 'espresso', 1, 'Heal fully and gain 1 heart', 'Heal fully and gain another heart'),
  P('jackpot', 'Jackpot!', 'coin0', 1, '8% chance of loot worth 5 times more', '16% chance', '25% chance'),
  P('perfume', 'Sleepy Perfume', 'perfume', 1, 'Half of all victims never notice at all', '75% never notice'),
  P('magnet', 'Magnetic Cufflinks', 'magnet', 1, 'Sprinting past people sometimes pulls a coin from their pocket', 'Happens twice as often'),
  P('gloves', 'Ghost Glove', 'ghost', 2, 'A phantom glove steals for you', 'Two phantom gloves', 'Three phantom gloves'),
  P('chain', 'Chain Snatch', 'spark', 2, 'Each steal also hits 1 person nearby', 'Also hits 2 people', 'Also hits 3 people'),
  P('pigeon', 'Pigeon Squad', 'pigeon', 2, 'A trained pigeon fetches loot from afar', 'Two pigeons', 'Three pigeons'),
  P('hat', 'Boomerang Hat', 'hat', 2, 'Your top hat knocks out a chasing officer now and then', 'It does so more often', 'It hardly ever comes home'),
  P('banana', 'Banana Trail', 'banana', 2, 'Drop banana peels behind you when chased', 'Drop twice as many'),
  P('puff', 'Smoke Soles', 'steam', 2, 'Sliding leaves smoke that blinds the police', 'Bigger clouds'),
  P('mint', 'Midas Monocle', 'monocle', 3, 'All loot is worth twice as much'),
  P('time', 'Stopped Watch', 'clock', 3, 'Every 10th steal in a combo slows down time'),
  P('phantom', 'Phantom of Paris', 'eyeOff', 3, 'After a perfect lift, nobody can see you for 6 seconds'),
  P('double', 'Body Double', 'balloon', 3, 'The first hit each hour only pops a balloon of you'),
];
export const perk = (id: string) => PERKS.find(p => p.id === id)!;
export type PerkSet = Record<string, number>;

export function streetStats(k: PerkSet) {
  const L = (i: string) => k[i] ?? 0; return {
    reach: 2 + L('fingers') * 0.6 + up('gloves') * 0.25, notice: [1, 1.5, 2, 3][L('silk')] * (1 + up('slippers') * 0.15), speed: 8.2 * (1 + L('rubber') * 0.08 + up('boots') * 0.03), jump: 10.4 * (1 + L('spring') * 0.06), glide: 1.1 + L('cape') * 1 + (L('cape') > 2 ? 4 : 0) + up('cape') * 0.35, glideFall: 2.6 - L('cape') * 0.2, cane: 26 + L('cane') * 7 + up('cane') * 3, caneCd: 0.9 / (1 + L('cane') * 0.7 + up('cane') * 0.2), slide: 1 + L('wax') * 0.35, cap: 16.5 + L('wax') * 1.4,
    loot: [1, 1.15, 1.3, 1.5][L('pockets')] * (L('mint') ? 2 : 1) * (1 + up('fence') * 0.1), luck: L('lucky') * 0.7 + up('luck') * 0.35, xp: 1 + L('school') * 0.2, airJumps: L('extra'), brush: [0, 0.4, 0.7, 1][L('brush')], decay: [1, 1.4, 1.8, 2.3][L('vanish')] * (1 + up('hat') * 0.12), comboT: 4 + L('show') * 1.5, comboK: 0.06 + L('show') * 0.03, comboMax: 2.2 + L('show') * 0.6, hearts: 3 + L('heart') + up('heart'), jackpot: [0.03, 0.11, 0.19, 0.28][L('jackpot')], perfume: [0, 0.5, 0.75][L('perfume')], magnet: L('magnet'), gloves: L('gloves'), chain: L('chain'), pigeon: L('pigeon'), hat: L('hat'), banana: L('banana'), puff: L('puff'), time: L('time'), phantom: L('phantom'), double: L('double'),
  };
}
export type Stats = ReturnType<typeof streetStats>;

/** Three different cards; better luck shifts the odds towards rare ones. */
export function drawCards(k: PerkSet, n: number, luck: number, floor = 0): PerkDef[] {
  const out: PerkDef[] = []; const w = [60, 30 + luck * 12, 10 + luck * 9, 2.4 + luck * 3]; for (let i = 0; i < n; i++) { const pool = PERKS.filter(p => p.r >= floor && (k[p.id] ?? 0) < p.max && !out.includes(p)); if (!pool.length) break; const have = new Set(pool.map(p => p.r)); let r = rng.weighted([0, 1, 2, 3].filter(q => have.has(q as 0)), q => w[q]); const c = pool.filter(p => p.r === r); out.push(rng.weighted(c, p => (k[p.id] ? 1.5 : 1))); } return out;
}
