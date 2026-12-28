// What is on today: the day's tide, the week's three mountains, and the six yetis anyone may borrow.
import type { CaptainKind, CardKind, LevelId, Mode, Save, Shell, TowerKind, Traits } from '../shared/seam.ts';
import { BOSS_IDS, bossOf, nth, RARE, WALKING, yeti } from '../shared/book.ts';
import { CLIMBS, daily, dice, ENDLESS, expedition, PRACTICE, seedOf } from '../sim/climbs.ts';
import { opsOf, type Ops } from '../sim/powers.ts';
import type { Setup } from '../sim/sim.ts';
import type { Begin } from './friend.ts';
import type { Layout } from '../shared/seam.ts';

export const LEVEL_ORDER: LevelId[] = ['cork', 'glass', 'baths', 'drydock', 'cistern', 'whirl', 'cascade', 'dam'];
const LATER: TowerKind[] = ['bathhouse', 'brazier', 'kettle', 'harpoon', 'organ', 'vault', 'prism', 'noodle'], FIRST: TowerKind[] = ['siphon', 'mortar', 'bell', 'wheel'], CAPTAINS: CaptainKind[] = ['lofi', 'tashi', 'bram', 'sora', 'kael', 'mina'];
const some = <T>(from: T[], n: number, roll: () => number) => { const left = [...from], out: T[] = []; while (out.length < n && left.length) out.push(left.splice(Math.floor(roll() * left.length), 1)[0]); return out; };

/** The same everywhere on Earth: days and weeks turn over at midnight UTC. */
export function today(now = new Date()): Shell['today'] {
  const day = now.toISOString().slice(0, 10), monday = new Date(now.getTime() - (now.getUTCDay() + 6) % 7 * 864e5).toISOString().slice(0, 10), three = some(LEVEL_ORDER, 3, dice(seedOf('week ' + monday)));
  return { day, daily: LEVEL_ORDER[Math.floor(dice(seedOf('level ' + day))() * 8)], week: monday, expedition: LEVEL_ORDER.filter(l => three.includes(l)) as [LevelId, LevelId, LevelId] };
}
const plain = (y: Traits) => y.head === 'None' && y.clothes === 'None' && y.aura === 'None', no = (y: Traits, o: Ops) => !plain(y) && o.every.length > 0;
const ROLES: ((y: Traits, o: Ops) => boolean)[] = [plain, plain, (y, o) => no(y, o) && (o.rain > 0 || o.dry > .4), (y, o) => no(y, o) && o.clear, (y, o) => no(y, o) && o.range > 1.2, (y, o) => no(y, o) && ((o.vs.boss ?? 1) > 1 || (o.when.boss ?? 1) > 1 || (o.vs.heavy ?? 1) > 1)];
/** Two plain springs and four with traits: one for water, one that sees through steam, one that reaches far, one for bosses. */
export function bench(day: string): number[] { const roll = dice(seedOf('bench ' + day)), out: number[] = []; for (const fits of ROLES) for (let n = Math.floor(roll() * WALKING), i = 0; i < WALKING; i++) { const y = nth(n + i); if (!out.includes(y.id) && fits(y, opsOf(y))) { out.push(y.id); break; } } return out; }

const crowdOf = (seed: number) => { const roll = dice(seed); return Array.from({ length: 60 }, () => nth(Math.floor(roll() * WALKING))); };
/** This fight's one-of-a-kind guest: somebody new while there is anybody new. */
const guestOf = (seed: number, met: number[] = []) => { const left = RARE.filter(id => !met.includes(id)), from = left.length ? left : RARE; return yeti(from[Math.floor(dice(seedOf('guest ' + seed))() * from.length)])!; };
const bosses = Object.fromEntries((Object.keys(BOSS_IDS) as (keyof typeof BOSS_IDS)[]).map(k => [k, bossOf(k)]));
/** Everything a fight needs. Two people with the same day get exactly the same tide. */
export function setupFor(mode: Mode, level: LevelId, layout: Layout, save: Save /* the daily never looks at it */, now: Shell['today'], seed: number, duo?: Begin): Setup {
  if (duo) return { layout, climb: CLIMBS[level], crew: duo.crew.flatMap(id => yeti(id) ?? []), crowd: crowdOf(duo.seed), rare: guestOf(duo.seed), bosses, seed: duo.seed, machines: duo.machines, captain: duo.captain, mate: duo.mate };
  if (mode === 'daily') { const s = seedOf('tide ' + now.day), roll = dice(s), six = bench(now.day); return { layout, climb: daily(now.day, layout.ways.length), crew: [six[0], six[2], six[5]].map(id => yeti(id)!), crowd: crowdOf(s), rare: guestOf(s), bosses, seed: s, machines: [...FIRST, ...some(LATER, 5, roll)], captain: CAPTAINS[Math.floor(roll() * 6)] }; }
  const crew = save.crew.flatMap(id => yeti(id) ?? []), mine = { layout, crew, bosses, captain: save.captain, machines: save.machines, sight: save.village.lookout ?? 0 };
  if (mode === 'lesson') return { ...mine, climb: PRACTICE, machines: PRACTICE.machines, crowd: crowdOf(seed), seed };
  if (mode === 'endless') return { ...mine, climb: ENDLESS, crowd: crowdOf(seed), rare: guestOf(seed, save.met), seed };
  if (mode === 'expedition') { const half = save.expedition, at = half?.at ?? 0; return { ...mine, climb: expedition(level, at), crowd: crowdOf(seed), rare: guestOf(seed, save.met), seed, cards: half?.cards as CardKind[] | undefined, lives: half?.lives }; }
  return { ...mine, climb: CLIMBS[level], crowd: crowdOf(seed), rare: guestOf(seed, save.met), seed };
}
