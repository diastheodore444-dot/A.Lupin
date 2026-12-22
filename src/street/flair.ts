import { tech } from '../story/jobs';
import { clamp, clamp01 } from '../core/math';
import type { Street } from './street';
import { statMax } from '../core/save';
import { sfx } from '../audio/audio';
/** Style is money: varied acrobatics and bold thefts fill the meter, standing around empties it. */
export const RANKS = [{ n: 'DISCREET', k: 1, c: 0xbfb2cc }, { n: 'ELEGANT', k: 1.15, c: 0x9fe0ff }, { n: 'DARING', k: 1.35, c: 0x6fe0c0 }, { n: 'MAGNIFIQUE', k: 1.6, c: 0xffc62e }, { n: 'LEGENDARY', k: 1.9, c: 0xff8a3a }, { n: 'ARSÈNE!', k: 2.3, c: 0xff3048 }];
const WORD: Record<string, [string, number]> = { wall: ['WALL RUN', 7], kick: ['WALL KICK', 9], dash: ['DASH', 5], grind: ['GRIND', 9], zip: ['TIGHTROPE', 10], swing: ['LAMP SWING', 13], roll: ['PERFECT ROLL', 11], mantle: ['', 1], grapple: ['', 5], hop: ['HOP LÀ!', 11], steal: ['', 5], air: ['MID-AIR PINCH', 14], counter: ['VOILÀ!', 24], perfect: ['PARFAIT!', 34], bowl: ['', 9], lift: ['', 14], ring: ['', 8], act: ['', 6] };
export class Flair {
  v = 0; rank = 0; hot = 0; private recent: string[] = []; private hold = 0; private acc: Record<string, number> = {}; k = 1;
  constructor(private s: Street) {}
  /** `k` is 1 for a new trick, or a slice of time while one is held. */
  trick(id: string, k = 1, quiet = false) {
    const [word, pts] = WORD[id] ?? ['', 4]; const s = this.s; if (k < 1) { this.add(pts * 0.75 * k); return; } const n = this.recent.filter(r => r === id).length, fresh = 1 / (1 + n * 0.55); this.recent.push(id); if (this.recent.length > 6) this.recent.shift(); this.add(pts * fresh * (1 + new Set(this.recent).size * 0.09)); this.hold = 2.6;
    if (word && !quiet && n < 3) { this.acc[id] = (this.acc[id] ?? 0) + 1; s.w.fx.label(word, s.pl.x, s.pl.y + 2.5, s.pl.z, { color: RANKS[this.rank].c, size: 0.46 + fresh * 0.2, life: 0.8 }); }
  }
  add(p: number) { const b = this.rank; this.v = clamp(this.v + p * (1 + 0.12 * tech('style')) * (1 - this.rank * 0.09), 0, 100); this.rank = Math.min(5, Math.floor(this.v / 17)); this.k = RANKS[this.rank].k; if (this.rank > b) { this.hot = 1; sfx('announce', { rate: 0.95 + this.rank * 0.09, vol: 0.8 }); statMax('flair', this.rank); this.s.events.count('flair', this.rank, true); } }
  drop(f = 0.4) { this.v *= f; this.rank = Math.min(5, Math.floor(this.v / 17)); this.k = RANKS[this.rank].k; }
  update(dt: number) { this.hold -= dt; this.hot = Math.max(0, this.hot - dt * 1.6); if (this.hold < 0) { this.v = Math.max(0, this.v - dt * (3 + this.rank * 1.5) * (1 - 0.1 * tech('style'))); this.rank = Math.min(this.rank, Math.min(5, Math.floor(this.v / 17 + 0.35))); this.k = RANKS[this.rank].k; } }
  get part() { return this.rank >= 5 ? 1 : clamp01((this.v - this.rank * 17) / 17); }
}
