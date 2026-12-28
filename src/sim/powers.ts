import type { Traits } from '../shared/seam.ts';

/** What a yeti working inside a machine changes about it. */
export interface Ops { force: number; pace: number; range: number; spring: 0 | 1 | 2 | 3 /* water it pours into the channel */; rain: boolean; beam: boolean }
export function opsOf(y: Traits | null): Ops {
  const o: Ops = { force: 1, pace: 1, range: 1, spring: 0, rain: false, beam: false }; if (!y) return o;
  o.spring = ((y.head === 'None' ? 1 : 0) + (y.clothes === 'None' ? 1 : 0) + (y.aura === 'None' ? 1 : 0)) as Ops['spring']; if (y.clothes === 'None') o.pace *= 1.15;
  if (y.head === 'Storm Cloud') o.rain = true; if (y.eyes === 'Ice Laser') o.beam = true; return o;
}
