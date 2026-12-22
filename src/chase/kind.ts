/** What every getaway needs to know, and what it reports back. */
export type ChaseKind = 'roof' | 'car' | 'balloon';
export interface ChaseResult { ok: boolean; hits: number; lost: number; bonus: number; time: number; tricks: number; tries: number }
export interface ChaseOpts { level: 1 | 2 | 3; extras: number; who: 'ganimard' | 'sholmes'; heist: string; hearts: number; driver: number; onEnd: (r: ChaseResult) => void; onPause: () => void }
