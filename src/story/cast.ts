import { LUPIN_PARTS, LUPIN_TINT } from '../game/player';
/** Everybody with a name. */
export interface Role { name: string; parts: string[]; tints: Record<string, number>; idle?: string; col?: number }
const R = (name: string, parts: string[], tints: Record<string, number> = {}, idle = 'Idle', col = 0xffc83a): Role => ({ name, parts, tints, idle, col });
export const CAST = {
  lupin: R('A.Lupin', LUPIN_PARTS, LUPIN_TINT),
  victoire: R('Victoire', ['head:fVictoire', 'hair:bun', 'top:apron', 'legs:bare'], { hair: 0xe6e3ea, accent: 0x8f3a5a }, 'Idle', 0xff9ac0),
  gilbert: R('Gilbert', ['head:fGilbert', 'hair:spiky', 'top:hack', 'legs:jeans', 'acc:headphones'], { hair: 0xe0703a, bottom: 0x2f3a4f, accent: 0x5fe0ff }, 'Type', 0x5fe0ff),
  grognard: R('Grognard', ['head:fGrognard', 'hair:short', 'hat:beanie', 'top:overall', 'legs:jeans'], { hair: 0x3a2a24, bottom: 0x3f62a8, accent: 0xc02a3a }, 'Idle_B', 0xf0a04a),
  josine: R('Joséphine Balsamo', ['head:fJosine', 'hair:pony', 'top:cat', 'legs:cat'], { hair: 0x2a1a24, accent: 0x9a2a5a }, 'Unarmed_Idle', 0xd08aff),
  ganimard: R('Inspector Ganimard', ['head:fGanimard', 'hair:under', 'hat:bowler', 'top:trench', 'legs:pants'], { bottom: 0x4a4048, hair: 0x9a94a2, accent: 0x5e4026 }, 'Idle', 0x7fb0ff),
  sholmes: R('Herlock Sholmes', ['head:fSholmes', 'hair:under', 'hat:deer', 'top:tweed', 'legs:pants', 'acc:pipe'], { bottom: 0x6b4f34, hair: 0x5a4030, accent: 0x3a2a24 }, 'Idle', 0x9fe0a0),
  wilson: R('Doctor Wilson', ['head:fBeard', 'hair:short', 'hat:bowler', 'top:suit', 'legs:pants'], { top: 0x6a5a4a, bottom: 0x4a4048, hair: 0x8a5a3a, accent: 0x8a3a2a }, 'Idle', 0xc8b090),
  countess: R('The Countess', ['head:fMaskW', 'hair:bun', 'hat:feather', 'top:gown', 'legs:bare', 'acc:necklace'], { top: 0x3a1f7a, hair: 0xf0e0c0, accent: 0xffffff }, 'Idle', 0xffb0e0),
  announcer: R('Loudspeaker', ['head:fCop2', 'hair:under', 'hat:guard', 'top:guard', 'legs:pants'], { bottom: 0x2a3358 }, 'Idle', 0xb0b8d0),
} satisfies Record<string, Role>;
export type CastId = keyof typeof CAST;
