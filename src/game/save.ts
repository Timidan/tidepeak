// What a player keeps between fights, on this phone. No account and no wallet: everything here can be earned by playing.
import type { BuildingKind, CaptainKind, CardKind, LevelId, Mode, Save, Shell, TowerKind, TuneKind } from '../shared/seam.ts';
import { PRICES } from '../sim/data.ts';
import { LEVEL_ORDER } from './today.ts';

export const keep = { get: (k: string) => { try { return localStorage.getItem('tidepeak.' + k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem('tidepeak.' + k, v); } catch { /* private page */ } } };
const START: Save = { stars: {}, frost: 0, village: {}, captain: 'lofi', captains: ['lofi'], machines: ['siphon', 'mortar', 'bell', 'wheel'], crew: [52, 194, 524], met: [], bosses: [], tunes: [], mix: [], endless: 0, daily: null, expedition: null, wearing: [] };
export function open(): Save { try { return { ...structuredClone(START), ...JSON.parse(keep.get('save') ?? '{}') }; } catch { return structuredClone(START); } }

const CLIMB_OPENS: Partial<Record<LevelId, TowerKind[]>> = { cork: ['bathhouse', 'harpoon'], glass: ['brazier'], baths: ['kettle'] };
const VILLAGE_OPENS: Partial<Record<BuildingKind, TowerKind>> = { noodles: 'noodle', falls: 'vault', workshop: 'prism', porch: 'organ' };
const TEAHOUSE: CaptainKind[][] = [['tashi', 'mina'], ['bram', 'sora'], ['kael']];
export const reached = (s: Save, id: LevelId) => id === 'cork' || !!s.stars[LEVEL_ORDER[LEVEL_ORDER.indexOf(id) - 1]];
const TUNES: TuneKind[] = ['keys', 'harp', 'drums', 'bass', 'bells', 'flute', 'shaker', 'crackle']; // one from each level, in the order of the climb
const add = <T>(list: T[], more: T[]) => { for (const m of more) if (!list.includes(m)) list.push(m); };

export interface Ended { mode: Mode; level: LevelId; won: boolean; lives: number; wave: number; score: number; cards: CardKind[]; today: Shell['today'] }
/** What a fight brings home: stars, frost for the village, new machines and a part of the music, and which mountain is next. */
export function finish(s: Save, f: Ended): NonNullable<Shell['reward']> {
  const lamps = 1 + .1 * (s.village.lanterns ?? 0), had = [...s.machines], pay = (n: number) => { const frost = Math.round(n * lamps); s.frost += frost; return frost; }, out: NonNullable<Shell['reward']> = { stars: 0, frost: 0, machines: [], tune: null, next: null };
  if (f.mode === 'climb' || f.mode === 'together') {
    const stars = !f.won ? 0 : f.lives >= 18 ? 3 : f.lives >= 10 ? 2 : 1, before = s.stars[f.level] ?? 0, at = LEVEL_ORDER.indexOf(f.level); out.stars = stars; out.frost = pay(f.won ? 40 + f.lives + 20 * Math.max(0, stars - before) : 3 * f.wave);
    if (stars > before) s.stars[f.level] = stars as 1 | 2 | 3;
    if (f.won) { add(s.machines, CLIMB_OPENS[f.level] ?? []); const tune = TUNES[at]; if (!s.tunes.includes(tune)) { s.tunes.push(tune); s.mix.push(tune); out.tune = tune; } out.next = LEVEL_ORDER[at + 1] ?? null; }
  } else if (f.mode === 'daily') { out.frost = pay(6 * f.wave + (f.won ? 30 : 0)); s.daily = { day: f.today.day, score: Math.max(f.score, s.daily?.day === f.today.day ? s.daily.score : 0) }; }
  else if (f.mode === 'endless') { out.frost = pay(6 * f.wave); s.endless = Math.max(s.endless, f.wave); }
  else { const at = s.expedition?.at ?? 0; out.frost = pay(f.won ? 50 + 50 * at : 4 * f.wave); s.expedition = f.won && at < 2 ? { at: (at + 1) as 1 | 2, cards: f.cards, lives: f.lives } : null; if (s.expedition) out.next = f.today.expedition[s.expedition.at]; }
  out.machines = s.machines.filter(m => !had.includes(m)); store(s); return out;
}
export function raise(s: Save, what: BuildingKind): boolean {
  const level = s.village[what] ?? 0, price = (PRICES.village[what] as number[])[level] as number | undefined; if (price === undefined || s.frost < price) return false;
  s.frost -= price; s.village[what] = (level + 1) as 1 | 2 | 3; const machine = VILLAGE_OPENS[what]; if (machine) add(s.machines, [machine]); if (what === 'teahouse') add(s.captains, TEAHOUSE[level]); store(s); return true;
}
let real: Save | null = null; // while everything is open: what the player has truly earned
/** Opens every dam, machine, captain, building and tune to look around, or closes them again. What was earned is kept as it was; only the day's score and the looks being worn carry over. */
export function tour(s: Save): boolean {
  if (real) { Object.assign(s, real, { daily: s.daily, wearing: s.wearing }); real = null; return false; }
  real = structuredClone(s);
  Object.assign(s, { stars: Object.fromEntries(LEVEL_ORDER.map(l => [l, s.stars[l] ?? 1])), village: Object.fromEntries(Object.keys(PRICES.village).map(b => [b, 3])), machines: Object.keys(PRICES.build), captains: ['lofi', ...TEAHOUSE.flat()], tunes: [...TUNES], mix: s.mix.length ? s.mix : [...TUNES] }); return true;
}
export const store = (s: Save) => keep.set('save', JSON.stringify(real ? { ...real, daily: s.daily, wearing: s.wearing } : s));
