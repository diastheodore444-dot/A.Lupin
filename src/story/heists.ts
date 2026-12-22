/** Facts about the four big jobs that the streets, the hideout and the planning table all share. */
import { isJob, jobDef } from './jobs';
export type HeistId = 'louvre' | 'opera' | 'bank' | 'train' | 'job' | 'daily' | 'weekly';
export interface IntelDef { id: string; name: string; hint: string; gives: string; kind: 'photo' | 'mark' | 'listen' | 'stash'; x: number; z: number; roof?: boolean; who?: string; look?: string; lines?: string[] }
export interface HeistDef { id: HeistId; name: string; place: string; prize: string; icon: string; blurb: string; take: number; stake: number; need: number; rep: number; intel: IntelDef[] }

export const HEISTS: HeistDef[] = [
  { id: 'louvre', name: 'The Smile Goes Missing', place: 'The Louvre', prize: 'La Joconde', icon: 'painting', take: 150000, stake: 4000, need: 2, rep: 1, blurb: 'Swap the Mona Lisa for a forgery so good that nobody notices until breakfast.', intel: [
    { id: 'guards', name: 'Night roster', hint: 'Lift it from the off-duty guard by the pyramid', gives: 'Guard patrols appear on the blueprint', kind: 'mark', x: -14, z: 47, who: 'Off-duty guard', look: 'guard' },
    { id: 'cams', name: 'Camera junction box', hint: 'Photograph it on the roof of the south wing', gives: 'Cameras and their sweep appear on the blueprint', kind: 'photo', x: -20, z: 78.5, roof: true },
    { id: 'lasers', name: 'Laser timings', hint: 'Eavesdrop on two technicians in the courtyard', gives: 'Laser grids and their rhythm appear on the blueprint', kind: 'listen', x: 34, z: 44.5, lines: ['THREE SECONDS ON...', 'THEN TWO OFF.', 'EVERY NIGHT THE SAME.', 'DO NOT TELL ANYONE!'] },
    { id: 'skylight', name: 'Skylight latch', hint: 'Photograph it from the roof of the north wing', gives: 'New way in: the skylight', kind: 'photo', x: -20, z: 35.5, roof: true },
    { id: 'badge', name: 'Staff keycard', hint: 'Lift it from the curator near the fountains', gives: 'New way in: the staff door. Keycard doors open', kind: 'mark', x: 28, z: 60, who: 'The curator', look: 'curator' },
    { id: 'copy', name: 'Leonardo’s pigments', hint: 'Find the forger’s stash among the easels of Montmartre', gives: 'A perfect forgery: the swap makes no sound at all', kind: 'stash', x: -50, z: -110 },
  ] },
  { id: 'opera', name: 'The Queen’s Necklace', place: 'Palais Garnier', prize: 'The Queen’s Necklace', icon: 'necklace', take: 300000, stake: 25000, need: 2, rep: 2, blurb: 'Six hundred masked guests, one necklace, and a chandelier with a loose bolt.', intel: [
    { id: 'guest', name: 'Gala invitation', hint: 'Lift it from the impresario on the Opéra steps', gives: 'New way in: the grand staircase, dressed as a guest', kind: 'mark', x: -96, z: -28, who: 'The impresario', look: 'impresario' },
    { id: 'guards', name: 'Security rota', hint: 'Eavesdrop on two stewards beside the Opéra', gives: 'Guard patrols appear on the blueprint', kind: 'listen', x: -120, z: -31, lines: ['BOX FIVE IS EMPTY.', 'IT IS NEVER EMPTY...', 'I DO TWO ROUNDS, THEN COFFEE.', 'SAME AS EVERY GALA.'] },
    { id: 'cams', name: 'Camera wiring', hint: 'Photograph the relay on the Opéra roof', gives: 'Cameras appear on the blueprint', kind: 'photo', x: -114, z: -44, roof: true },
    { id: 'countess', name: 'The Countess’s programme', hint: 'Lift it from her maid on the avenue', gives: 'Shows where the Countess will be, minute by minute', kind: 'mark', x: -70, z: -4, who: 'The Countess’s maid', look: 'maid' },
    { id: 'cues', name: 'Stagehand’s cue book', hint: 'Find it stashed behind the Moulin Rose', gives: 'Chandelier and trapdoors can be triggered on your signal', kind: 'stash', x: -78, z: -88 },
    { id: 'lake', name: 'Key to the hidden lake', hint: 'Find it down on the quay by the river', gives: 'New way in and out: the lake under the stage', kind: 'stash', x: -40, z: 100.6 },
  ] },
  { id: 'bank', name: 'All the Gold in France', place: 'Banque de France', prize: 'Forty gold bars', icon: 'goldbar', take: 600000, stake: 80000, need: 3, rep: 3, blurb: 'Twenty-seven metres under Paris sits La Souterraine. Lupin has a shovel and a stethoscope.', intel: [
    { id: 'quarry', name: 'Map of the old quarries', hint: 'Find it in the Latin Quarter', gives: 'New way in: the tunnel from the catacombs', kind: 'stash', x: 36, z: 194 },
    { id: 'guards', name: 'Changing of the guard', hint: 'Eavesdrop on two guards outside the bank', gives: 'Guard patrols and the shift change appear on the blueprint', kind: 'listen', x: 9, z: 10.5, lines: ['TWO MINUTES PAST...', 'EVERYBODY SWAPS.', 'NOBODY IN THE CORRIDOR?', 'ONLY FOR A MOMENT!'] },
    { id: 'cams', name: 'Camera plan', hint: 'Photograph it on the roof of the bank', gives: 'Cameras appear on the blueprint', kind: 'photo', x: 26, z: -3, roof: true },
    { id: 'dial', name: 'Vault maker’s notebook', hint: 'Lift it from the locksmith in the Marais', gives: 'One number of the vault dial is already known', kind: 'mark', x: 106, z: 3, who: 'The locksmith', look: 'locksmith' },
    { id: 'lasers', name: 'Alarm engineer’s drawing', hint: 'Photograph it on the roof of the station', gives: 'Laser grids appear on the blueprint', kind: 'photo', x: 74, z: -104, roof: true },
    { id: 'badge', name: 'Cashier’s keycard', hint: 'Lift it from the head cashier', gives: 'New way in: the staff entrance. Keycard doors open', kind: 'mark', x: 28, z: 9, who: 'The head cashier', look: 'cashier' },
  ] },
  { id: 'train', name: 'The Blue Express', place: 'Gare du Nord', prize: 'The Treasure of the Kings', icon: 'train', take: 1200000, stake: 200000, need: 3, rep: 4, blurb: 'Everything you ever stole, on one armoured train, guarded by Herlock Sholmes himself.', intel: [
    { id: 'guards', name: 'Escort orders', hint: 'Eavesdrop on the soldiers outside the station', gives: 'Guard patrols appear on the blueprint', kind: 'listen', x: 100, z: -92.5, lines: ['MONSIEUR SHOLMES IS ABOARD.', 'HE PLAYS THE VIOLIN ALL NIGHT.', 'THEN NOBODY SLEEPS!', 'NOT EVEN THE THIEF...'] },
    { id: 'cams', name: 'Carriage plans', hint: 'Photograph them on the station roof', gives: 'Cameras appear on the blueprint', kind: 'photo', x: 118, z: -101, roof: true },
    { id: 'codes', name: 'Strongroom cipher', hint: 'Lift it from the colonel by the station', gives: 'Keycard doors open and the strongroom dial is easier', kind: 'mark', x: 84, z: -91, who: 'The colonel', look: 'colonel' },
    { id: 'route', name: 'Signalman’s timetable', hint: 'Find it stashed in Belleville', gives: 'Tunnels are marked on the timeline', kind: 'stash', x: 112, z: -34 },
    { id: 'lasers', name: 'Sholmes’s shopping list', hint: 'Lift it from a very nervous assistant in Bastille', gives: 'Laser grids appear on the blueprint', kind: 'mark', x: 108, z: 78, who: 'Doctor Wilson', look: 'wilson' },
    { id: 'balloon', name: 'Balloon rendezvous', hint: 'Signal the balloonist from the Eiffel Tower', gives: 'New way out: a hot-air balloon', kind: 'photo', x: -90, z: 172, roof: true },
  ] },
];
/** What the betting shops pay for a job that Lupin has pulled off before. */
export const winnings = (h: HeistDef, done: number) => (isJob(h.id) ? h.take : done ? Math.round(h.take * 0.4) : h.take);
export const heist = (id: string) => (isJob(id) ? jobDef(id) : HEISTS.find(h => h.id === id)!);
