import { CELLS, TRUNK_CELLS } from '../shared/seam.ts';

const SPEED = 9 / 30; // cells per step for a full bed
const CAP = 3, POOL = 9, WIDE = 3; // deepest water; how many cells the basin behind a gate has, and how much wider they are

/** Water as amounts moving from cell to cell, never made or lost on the way. Deep water runs faster, so a released pool arrives as a wave. */
export class Channel {
  v = new Float32Array(CELLS); flux = new Float32Array(CELLS + 1); cold = new Float32Array(CELLS); shut = new Set<number>(); wind = new Set<number>() /* cells where a dry wind holds the water back */; readonly wide: number[];
  /** what leaves its lower end, 1 = a full bed */ get out() { return this.flux[CELLS] / SPEED; }
  constructor(weirs: number[]) { this.wide = Array.from({ length: CELLS }, (_, i) => weirs.some(w => i <= w && i > w - POOL) ? WIDE : 1); }
  step(inflow: number, chill = 0): number { // returns the water that didn't fit
    const { v, wide, flux, cold } = this, full = (i: number) => Math.max(0, (CAP - v[i]) * wide[i]);
    flux[CELLS] = v[CELLS - 1] * SPEED * Math.sqrt(Math.max(v[CELLS - 1], .15));
    for (let i = CELLS - 1; i > 0; i--) { let f = v[i - 1] * SPEED * Math.sqrt(Math.max(v[i - 1], .15));
      if (this.shut.has(i - 1)) f = Math.min(f, .03 * v[i - 1] + SPEED * Math.max(0, this.held(i - 1) / this.room(i - 1) * 4 - 3)); // it leaks a little, and spills over once the basin is nearly full
      if (this.wind.has(i - 1) && v[i - 1] < CAP - .3) f *= .12;
      flux[i] = Math.min(f, v[i - 1] * wide[i - 1], full(i) + flux[i + 1]); }
    flux[0] = Math.min(inflow * SPEED, full(0) + flux[1]);
    for (let i = CELLS - 1; i >= 0; i--) { const have = v[i] * wide[i] - flux[i + 1], next = have + flux[i];
      cold[i] = next > 1e-4 ? (have * cold[i] + flux[i] * (i ? cold[i - 1] : chill)) / next : 0; v[i] = Math.max(0, next / wide[i]); if (v[i] < .004) v[i] = 0; }
    for (const w of this.shut) for (let i = Math.max(1, w - POOL); i <= w; i++) { const d = (v[i - 1] - v[i]) * .2 * Math.min(wide[i], wide[i - 1]); if (v[i] > .9 || v[i - 1] > .9) { v[i - 1] -= d / wide[i - 1]; v[i] += d / wide[i]; } }
    return inflow * SPEED - flux[0];
  }
  add(cell: number, amount: number) { this.v[cell] = Math.min(CAP, this.v[cell] + amount / this.wide[cell]); }
  /** How hard water runs through a cell: 1 is the plain stream. */
  push(cell: number) { return this.flux[cell + 1] / SPEED; }
  private room(cell: number) { let s = 0; for (let i = Math.max(0, cell - POOL); i <= cell; i++) s += (CAP - 1) * this.wide[i]; return s; }
  held(cell: number) { let s = 0; for (let i = Math.max(0, cell - POOL); i <= cell; i++) s += Math.max(0, this.v[i] - 1) * this.wide[i]; return s; }
}
export const trunk = () => new Float32Array(TRUNK_CELLS).fill(1);
export const cellAt = (t: number) => Math.min(CELLS - 1, Math.max(0, Math.floor(t * CELLS)));
