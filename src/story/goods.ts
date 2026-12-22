/** Everything money can buy. */
export interface Good { id: string; name: string; icon: string; price: number[]; text: string[] }
export const UPGRADES: Good[] = [
  { id: 'gloves', name: 'Velvet gloves', icon: 'glove', price: [3000, 9000, 26000], text: ['Longer reach when picking pockets', 'Even longer reach', 'Arms like a pianist'] },
  { id: 'slippers', name: 'Felt slippers', icon: 'shoe', price: [3000, 9000, 26000], text: ['People notice later. Quieter, faster sneaking in heists', 'Even quieter', 'Not even the mice hear you'] },
  { id: 'boots', name: 'Seven-league boots', icon: 'bolt', price: [5000, 15000, 42000], text: ['Run 3% faster everywhere', 'Run 6% faster', 'Run 9% faster'] },
  { id: 'cape', name: 'Silk cape', icon: 'cape', price: [5000, 15000, 42000], text: ['Glide a little longer', 'Glide longer still', 'Glide like a bat'] },
  { id: 'cane', name: 'Telescopic cane', icon: 'cane', price: [6000, 18000, 48000], text: ['Grapple 3 m further and more often', 'Grapple 6 m further', 'Grapple 9 m further'] },
  { id: 'heart', name: 'Iron nerves', icon: 'heart', price: [14000, 70000], text: ['One more heart in the streets and in heists', 'And another one'] },
  { id: 'smoke', name: 'Smoke pouch', icon: 'smoke', price: [6000, 22000], text: ['Carry one more smoke bomb', 'Carry two more smoke bombs'] },
  { id: 'hat', name: 'Quick-change hat', icon: 'hat', price: [6000, 18000, 50000], text: ['Street disguises last longer', 'Last longer, ready sooner', 'A man of a hundred faces'] },
  { id: 'luck', name: 'Lucky monocle', icon: 'monocle', price: [8000, 24000, 72000], text: ['Better upgrade cards appear more often', 'Even better cards', 'Fortune winks at you'] },
  { id: 'fence', name: 'A better fence', icon: 'coin0', price: [10000, 30000, 90000], text: ['Street loot is worth 10% more', 'Worth 20% more', 'Worth 30% more'] },
  { id: 'reroll', name: 'Loaded dice', icon: 'dice', price: [10000, 36000], text: ['Redraw the upgrade cards once a night', 'Redraw them twice a night'] },
];
export const GADGETS: (Good & { how: string })[] = [
  { id: 'smoke', name: 'Smoke bomb', icon: 'smoke', price: [0, 12000, 40000], text: ['Guards lose sight of you', 'One more per heist', 'And another'], how: 'Guards inside the cloud see nothing for a few seconds.' },
  { id: 'decoy', name: 'Clockwork Lupin', icon: 'decoy', price: [6000, 20000, 60000], text: ['A noisy toy that lures guards to it', 'One more per heist', 'And another'], how: 'Drop it and walk away. Guards within earshot come to look.' },
  { id: 'cutter', name: 'Diamond cutter', icon: 'cutter', price: [8000, 25000, 70000], text: ['Opens glass cases and locks without a sound', 'One more per heist', 'And another'], how: 'Opens a display case or a lock at once, in silence.' },
  { id: 'emp', name: 'Pocket EMP', icon: 'emp', price: [12000, 40000, 110000], text: ['Knocks out cameras and lasers close by', 'One more per heist', 'And another'], how: 'Cameras and lasers within 10 metres go dark for 9 seconds.' },
  { id: 'perfume', name: 'Sleeping perfume', icon: 'perfume', price: [15000, 48000, 130000], text: ['Sends the nearest guard to sleep', 'One more per heist', 'And another'], how: 'The nearest guard naps for 30 seconds. Others may find him.' },
  { id: 'banana', name: 'Banana peel', icon: 'banana', price: [4000, 14000, 40000], text: ['A classic for corridors', 'One more per heist', 'And another'], how: 'The next guard to step on it goes flying.' },
];
export const DECOR: Good[] = [
  { id: 'rug', name: 'Persian rug', icon: 'card', price: [6000], text: ['It really ties the station together'] }, { id: 'cat', name: 'Raffles the cat', icon: 'cat', price: [9000], text: ['Not stolen. He simply moved in'] }, { id: 'neon', name: 'Neon sign', icon: 'bulb', price: [30000], text: ['Subtle, for a secret hideout'] }, { id: 'arcade', name: 'Arcade cabinet', icon: 'mouse', price: [45000], text: ['Gilbert says it is for training'] },
  { id: 'chandelier', name: 'Crystal chandelier', icon: 'gem', price: [90000], text: ['It fell off a palace'] }, { id: 'piano', name: 'Grand piano', icon: 'music', price: [140000], text: ['Joséphine knows one song'] }, { id: 'aquarium', name: 'Aquarium', icon: 'drop', price: [220000], text: ['Forty fish, no questions asked'] }, { id: 'nike', name: 'Winged Victory', icon: 'trophy', price: [600000], text: ['The one in the museum is the copy. Probably'] },
];
export interface CrewDef { id: 'victoire' | 'gilbert' | 'grognard' | 'josine'; name: string; job: string; icon: string; rep: number; price: number[]; skill: string[]; cue: string; cut: number }
export const CREW: CrewDef[] = [
  { id: 'gilbert', name: 'Gilbert', job: 'Hacker', icon: 'laptop', rep: 0, price: [18000, 60000], cut: 5, skill: ['Loops every camera for 20 seconds, once', 'Loops cameras for 30 seconds, twice', 'Lasers go down as well'], cue: 'Loop the cameras' },
  { id: 'victoire', name: 'Victoire', job: 'Getaway driver', icon: 'car', rep: 0, price: [18000, 60000], cut: 5, skill: ['Waits outside: calmer getaways, 10% more loot carried', 'Phones a guard room: every guard freezes for 6 seconds', 'Two phone calls and a faster car'], cue: 'Phone the guards' },
  { id: 'grognard', name: 'Grognard', job: 'Safecracker', icon: 'vault', rep: 2, price: [30000, 90000], cut: 8, skill: ['Locks and dials take half the time. One loud bang on your signal', 'Carries twice as much gold', 'Two bangs, and dials nearly open themselves'], cue: 'Make a big bang' },
  { id: 'josine', name: 'Joséphine Balsamo', job: 'Acrobat', icon: 'mask', rep: 3, price: [40000, 120000], cut: 8, skill: ['Charms the nearest guard away from his round for 20 seconds', 'Charms for 30 seconds, twice', 'Charms two guards at once'], cue: 'Charm a guard' },
];
