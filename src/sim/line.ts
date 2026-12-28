import { GROUND, type Pt } from '../shared/seam.ts';

/** Distance as walked on the slanted ground. Square roots only: they give the same bits on every machine, which replays need. */
export const far = (x1: number, y1: number, x2: number, y2: number) => { const dx = x2 - x1, dy = (y2 - y1) / GROUND; return Math.sqrt(dx * dx + dy * dy); };

export class Line {
  readonly pts: Pt[]; readonly len: number; private readonly sums: number[];
  constructor(pts: Pt[]) { this.pts = pts; this.sums = [0]; for (let i = 1; i < pts.length; i++) this.sums.push(this.sums[i - 1] + far(...pts[i - 1], ...pts[i])); this.len = this.sums[pts.length - 1]; }
  /** The point at share t (0..1) of the line. */
  at(t: number): Pt { const d = Math.min(Math.max(t, 0), 1) * this.len; let i = 1; while (i < this.pts.length - 1 && this.sums[i] < d) i++;
    const [a, b] = [this.pts[i - 1], this.pts[i]], k = (d - this.sums[i - 1]) / (this.sums[i] - this.sums[i - 1] || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  /** Share of the line nearest to a point, and how far away it is. */
  near(x: number, y: number): { t: number; d: number } { let best = { t: 0, d: Infinity }; const n = Math.ceil(this.len / 12); for (let i = 0; i <= n; i++) { const p = this.at(i / n), d = far(x, y, p[0], p[1]); if (d < best.d) best = { t: i / n, d }; } return best; }
}
