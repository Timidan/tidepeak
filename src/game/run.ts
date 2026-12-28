// A daily run small enough for a link: its day and every tap. The rules play it again, so nobody can make up a score.
import type { Command } from '../shared/seam.ts';
import { PRICES } from '../sim/data.ts';
import type { Player } from '../sim/sim.ts';

export interface Run { day: string; steps: number; score: number /* what it came to when it was played; a different answer now means the rules have changed since */; log: [number, Command, Player][] }
const SHAPES: Record<string, string[]> = { build: ['pad', 'kind'], upgrade: ['tower', 'final'], sell: ['tower'], slot: ['tower', 'yeti'], tapTower: ['tower'], valve: ['valve'], weir: ['weir'], twist: ['spot'], move: ['x', 'y'], pop: [], card: ['pick'], pickup: ['drop'], supply: ['kind', 'bed', 'at', 'tower', 'x', 'y'], trap: ['kind', 'x', 'y'], next: [] };
const TAPS = Object.keys(SHAPES), WORDS = [PRICES.build, PRICES.supply, PRICES.trap].flatMap(p => Object.keys(p)), LONGEST = 30000, MOST = 4000;

/** A tap as the rules may meet it: a known name, only its own fields, whole numbers and known words. Everything that comes from another phone goes through here or through `unpack`. */
export const fair = (c: any): c is Command => !!c && Object.hasOwn(SHAPES, c.c) && Object.keys(c).every(k => k === 'c' || (SHAPES[c.c].includes(k) && (k === 'kind' ? WORDS.includes(c[k]) : Number.isInteger(c[k]) && Math.abs(c[k]) < 1e5)));

/** Each tap is the steps since the last one, a capital letter for what it was, and its numbers. */
export function pack({ day, steps, score, log }: Run): string {
  let last = 0;
  return [day, steps.toString(36), score.toString(36), ...log.map(([step, c]) => { const wait = step - last; last = step; return wait.toString(36) + String.fromCharCode(65 + TAPS.indexOf(c.c)) + SHAPES[c.c].map(k => { const v = (c as any)[k]; return v === undefined ? '' : (typeof v === 'string' ? WORDS.indexOf(v) : v).toString(36); }).join(',').replace(/,+$/, ''); })].join('.');
}
/** Reads a run from a stranger's link: only known taps with whole numbers get through, or none of it does. */
export function unpack(text: string | null): Run | null {
  const [day, long, points, ...taps] = (text ?? '').split('.'), steps = parseInt(long, 36), score = parseInt(points, 36), log: Run['log'] = []; let at = 0;
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day)) || !(steps > 0 && steps <= LONGEST) || !(score >= 0) || taps.length > MOST) return null;
  for (const tap of taps) {
    const [, wait, letter, rest] = /^([0-9a-z]{1,4})([A-Z])([-0-9a-z,]{0,40})$/.exec(tap) ?? [], name = TAPS[letter?.charCodeAt(0) - 65]; if (!name) return null;
    const c: Record<string, unknown> = { c: name }; at += parseInt(wait, 36);
    for (const [i, word] of (rest ? rest.split(',') : []).entries()) { const key = SHAPES[name][i], n = parseInt(word, 36); if (!key) return null; if (!word) continue; if (!(Math.abs(n) < 1e5)) return null; c[key] = key === 'kind' ? WORDS[n] : n; if (c[key] === undefined) return null; }
    log.push([at, c as unknown as Command, 0]);
  }
  return { day, steps, score, log };
}
