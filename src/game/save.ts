// What a player keeps between fights, on this phone. No account and no wallet: everything here can be earned by playing.
import type { BuildingKind, CaptainKind, LevelId, Save, TowerKind } from '../shared/seam.ts';
import { PRICES } from '../sim/data.ts';

export const LEVEL_ORDER: LevelId[] = ['cork', 'glass', 'baths', 'drydock', 'cistern', 'whirl', 'cascade', 'dam'];
export const keep = { get: (k: string) => { try { return localStorage.getItem('tidepeak.' + k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem('tidepeak.' + k, v); } catch { /* private page */ } } };
const START: Save = { stars: {}, frost: 0, village: {}, captain: 'lofi', captains: ['lofi'], machines: ['siphon', 'mortar', 'bell', 'wheel'], crew: [52, 194, 524], met: [], bosses: [], tunes: ['keys'], mix: ['keys'], endless: 0, daily: null, expedition: null, wearing: [] };
export function open(): Save { try { return { ...structuredClone(START), ...JSON.parse(keep.get('save') ?? '{}') }; } catch { return structuredClone(START); } }

const CLIMB_OPENS: Partial<Record<LevelId, TowerKind[]>> = { cork: ['bathhouse', 'harpoon'], glass: ['brazier'], baths: ['kettle'] };
const VILLAGE_OPENS: Partial<Record<BuildingKind, TowerKind>> = { noodles: 'noodle', falls: 'vault', workshop: 'prism', porch: 'organ' };
const TEAHOUSE: CaptainKind[][] = [['tashi', 'mina'], ['bram', 'sora'], ['kael']];
export const reached = (s: Save, id: LevelId) => id === 'cork' || !!s.stars[LEVEL_ORDER[LEVEL_ORDER.indexOf(id) - 1]];
const add = <T>(list: T[], more: T[]) => { for (const m of more) if (!list.includes(m)) list.push(m); };

/** After a fight on the climb: stars for lives saved, frost for the village, and what the level opens. */
export function finish(s: Save, id: LevelId, won: boolean, lives: number, wave: number) {
  const stars = !won ? 0 : lives >= 18 ? 3 : lives >= 10 ? 2 : 1, before = s.stars[id] ?? 0, lamps = 1 + .1 * (s.village.lanterns ?? 0);
  s.frost += Math.round((won ? 40 + lives + 20 * Math.max(0, stars - before) : 3 * wave) * lamps);
  if (stars > before) s.stars[id] = stars as 1 | 2 | 3; if (won) add(s.machines, CLIMB_OPENS[id] ?? []); store(s);
}
export function raise(s: Save, what: BuildingKind): boolean {
  const level = s.village[what] ?? 0, price = (PRICES.village[what] as number[])[level] as number | undefined; if (price === undefined || s.frost < price) return false;
  s.frost -= price; s.village[what] = (level + 1) as 1 | 2 | 3; const machine = VILLAGE_OPENS[what]; if (machine) add(s.machines, [machine]); if (what === 'teahouse') add(s.captains, TEAHOUSE[level]); store(s); return true;
}
export const store = (s: Save) => keep.set('save', JSON.stringify(s));
