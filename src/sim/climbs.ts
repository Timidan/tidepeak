// Who climbs each mountain, and the mountains that never end.
import type { BossKind, CardKind, ClimberKind, LevelId } from '../shared/seam.ts';
import { CORK, ENEMIES, type Climb, type Group } from './data.ts';

const FIRST: Climb['machines'] = ['siphon', 'mortar', 'bell', 'wheel'], early: CardKind[] = ['flashFreeze', 'steamToSnow', 'upwardSiphon', 'chillEcho', 'tuskBowling', 'cetusUndertow'];
const every: CardKind[] = [...early, 'kettleShrapnel', 'bassQuake', 'mirrorPuddles', 'walrusOverflow', 'tubVolley', 'boilingBackfire'];
const climb = (hard: number, cards: CardKind[], cardsAfter: number[], waves: Group[][]): Climb => ({ shards: 280, machines: FIRST, hard, cards, cardsAfter, waves });

export const CLIMBS: Record<LevelId, Climb> = {
  cork: CORK,
  glass: climb(.92, early, [2, 6], [
    [['walker', 7, 0, 2.8, 0]],
    [['walker', 6, 1, 2.6, 0], ['glider', 3, 0, 2.4, 8]],
    [['boulder', 2, 0, 5, 0], ['walker', 7, 1, 2, 3]],
    [['glider', 7, 1, 1.7, 0], ['sprinter', 4, 0, 2, 8]],
    [['origami', 1, 0, 1, 3], ['walker', 8, 1, 1.8, 0], ['glider', 4, 1, 2, 12]],
    [['boulder', 3, 1, 4, 0], ['walker', 10, 0, 1.6, 2], ['boilover', 2, 0, 5, 12]],
    [['sprinter', 8, 1, 1.3, 0], ['glider', 8, 0, 1.4, 5], ['boulder', 2, 0, 4, 10]],
    [['boilover', 3, 0, 4.4, 0], ['boulder', 3, 1, 4, 2], ['walker', 14, 1, 1.1, 10]],
    [['glider', 10, 0, 1, 0], ['walker', 14, 0, 1, 6], ['boulder', 4, 1, 3.4, 4], ['sprinter', 8, 1, 1.1, 16]],
    [['jackfrost', 1, 1, 1, 2], ['walker', 14, 0, 1.4, 3], ['glider', 8, 1, 1.6, 14], ['boulder', 4, 0, 4.5, 20], ['sprinter', 8, 1, 1.3, 34]],
  ]),
  baths: climb(.82, [...early, 'boilingBackfire', 'tubVolley'], [2, 5, 8], [
    [['walker', 7, 1, 2.6, 0]],
    [['wraith', 4, 0, 2.4, 0], ['walker', 6, 0, 2.2, 7]],
    [['furnace', 2, 1, 7, 0], ['walker', 7, 0, 2, 4]],
    [['boilover', 3, 0, 4.6, 0], ['medic', 2, 0, 6, 3], ['walker', 6, 1, 1.8, 8]],
    [['bubble', 1, 1, 1, 3], ['wraith', 6, 0, 1.8, 0], ['walker', 8, 1, 1.7, 10]],
    [['furnace', 3, 0, 6, 0], ['sprinter', 8, 1, 1.4, 6]],
    [['wraith', 10, 1, 1.3, 0], ['medic', 2, 0, 5, 4], ['boulder', 3, 0, 4, 2]],
    [['furnace', 3, 1, 5, 0], ['medic', 3, 1, 4.6, 3], ['walker', 14, 0, 1.1, 6]],
    [['glider', 8, 1, 1.2, 0], ['wraith', 8, 0, 1.2, 4], ['boilover', 4, 1, 3.8, 8], ['walker', 12, 0, 1.1, 14]],
    [['phantom', 1, 0, 1, 2], ['walker', 14, 1, 1.4, 4], ['furnace', 3, 0, 6, 14], ['wraith', 8, 1, 1.4, 24], ['medic', 3, 0, 5, 16]],
  ]),
  drydock: climb(.85, [...early, 'kettleShrapnel', 'boilingBackfire', 'tubVolley'], [2, 5, 8], [
    [['walker', 8, 0, 2.4, 0]],
    [['skater', 5, 1, 2.2, 0], ['walker', 5, 0, 2, 6]],
    [['sponge', 2, 0, 6, 0], ['walker', 8, 1, 1.8, 3]],
    [['cinder', 14, 0, .5, 0], ['skater', 5, 1, 1.8, 6]],
    [['blower', 2, 1, 7, 0], ['walker', 10, 0, 1.6, 2], ['sponge', 2, 1, 6, 9]],
    [['skater', 10, 0, 1.2, 0], ['boulder', 3, 1, 4.4, 3]],
    [['cinder', 22, 1, .4, 0], ['sponge', 3, 0, 5, 4], ['medic', 2, 0, 5, 7]],
    [['blower', 3, 0, 5, 0], ['skater', 8, 0, 1.3, 5], ['furnace', 3, 1, 5, 3]],
    [['sponge', 4, 1, 4, 0], ['cinder', 20, 0, .4, 4], ['walker', 14, 0, 1.1, 10], ['glider', 8, 1, 1.2, 14]],
    [['slime', 1, 0, 1, 2], ['skater', 10, 1, 1.4, 4], ['sponge', 3, 1, 5, 16], ['cinder', 20, 0, .5, 22], ['blower', 2, 0, 8, 12], ['walker', 10, 1, 1.4, 34]],
  ]),
  cistern: climb(.84, every, [2, 5, 8], [
    [['walker', 8, 1, 2.4, 0]],
    [['stack', 2, 0, 6, 0], ['walker', 6, 1, 2, 3]],
    [['mirror', 3, 1, 4.4, 0], ['sprinter', 5, 0, 1.7, 6]],
    [['stack', 4, 1, 4, 0], ['wraith', 5, 0, 1.8, 5]],
    [['diamond', 1, 0, 1, 3], ['walker', 10, 1, 1.6, 0], ['mirror', 2, 0, 5, 10]],
    [['mirror', 4, 0, 3.6, 0], ['stack', 3, 1, 4, 3], ['boulder', 2, 1, 5, 5]],
    [['skater', 10, 1, 1.2, 0], ['wraith', 8, 0, 1.3, 4], ['boulder', 3, 0, 4, 8]],
    [['stack', 5, 0, 3, 0], ['mirror', 3, 1, 4, 0], ['furnace', 3, 1, 5, 2], ['boulder', 3, 0, 4, 9]],
    [['mirror', 5, 1, 3, 0], ['mirror', 3, 0, 4, 2], ['glider', 8, 0, 1, 4], ['boulder', 3, 1, 4, 8], ['walker', 8, 1, 1.1, 14]],
    [['matrix', 1, 0, 1, 2], ['walker', 12, 1, 1.3, 3], ['stack', 3, 0, 4.4, 12], ['boulder', 3, 0, 5, 16], ['mirror', 4, 1, 4, 20], ['mirror', 3, 0, 5, 26], ['walker', 8, 0, 1.3, 34]],
  ]),
  whirl: climb(.82, every, [2, 5, 8], [
    [['skater', 7, 0, 2.2, 0]],
    [['glider', 6, 1, 1.8, 0], ['walker', 6, 0, 1.8, 4]],
    [['sponge', 3, 0, 5, 0], ['skater', 6, 1, 1.7, 4]],
    [['boulder', 3, 1, 4.4, 0], ['cinder', 16, 0, .45, 5]],
    [['wraith', 8, 0, 1.4, 0], ['stack', 3, 1, 4.4, 3], ['medic', 1, 1, 1, 6]],
    [['blower', 3, 0, 5, 0], ['sponge', 3, 1, 4.6, 3], ['walker', 10, 0, 1.4, 8]],
    [['mirror', 4, 1, 3.6, 0], ['skater', 10, 0, 1.1, 3], ['glider', 6, 1, 1.4, 12]],
    [['furnace', 3, 0, 5, 0], ['medic', 3, 0, 4.6, 3], ['boulder', 4, 1, 3.6, 2], ['sprinter', 8, 1, 1.2, 14]],
    [['stack', 5, 0, 3, 0], ['sponge', 4, 1, 4, 2], ['cinder', 24, 0, .4, 10], ['wraith', 8, 1, 1.2, 12]],
    [['queen', 1, 1, 1, 2], ['walker', 16, 1, 1.2, 3], ['sprinter', 8, 0, 1.4, 10], ['skater', 8, 1, 1.4, 22], ['boulder', 4, 0, 4, 16], ['glider', 8, 0, 1.3, 34]],
  ]),
  cascade: climb(.96, every, [2, 5, 8], [
    [['walker', 8, 0, 2, 0], ['sprinter', 3, 1, 2, 8]],
    [['mirror', 3, 0, 4, 0], ['cinder', 12, 1, .5, 5]],
    [['stack', 3, 1, 4.4, 0], ['glider', 6, 0, 1.6, 4]],
    [['furnace', 3, 0, 5, 0], ['skater', 7, 1, 1.5, 3]],
    [['boilover', 4, 1, 3.8, 0], ['blower', 2, 0, 6, 2], ['wraith', 6, 0, 1.5, 6]],
    [['medic', 3, 0, 4.4, 1], ['boulder', 4, 0, 3.6, 0], ['walker', 10, 1, 1.3, 5]],
    [['sponge', 4, 1, 4, 0], ['mirror', 4, 0, 3.4, 2], ['sprinter', 8, 0, 1.2, 14]],
    [['cinder', 30, 0, .35, 0], ['stack', 5, 1, 3.2, 3], ['glider', 8, 0, 1.2, 14]],
    [['furnace', 4, 1, 4, 0], ['medic', 3, 1, 4, 2], ['wraith', 10, 0, 1.1, 4], ['skater', 10, 0, 1.1, 16]],
    [['zeues', 1, 0, 1, 2], ['walker', 16, 1, 1.2, 3], ['mirror', 4, 0, 4, 12], ['stack', 4, 1, 4, 20], ['boulder', 4, 0, 4, 28], ['glider', 8, 1, 1.3, 36]],
  ]),
  dam: climb(1, every, [2, 5, 8, 10], [
    [['walker', 9, 0, 2, 0]],
    [['boulder', 2, 1, 5, 0], ['skater', 5, 0, 1.8, 3]],
    [['glider', 7, 0, 1.6, 0], ['stack', 2, 1, 5, 3]],
    [['furnace', 2, 1, 6, 0], ['cinder', 16, 0, .45, 4]],
    [['mirror', 4, 0, 3.6, 0], ['sprinter', 7, 1, 1.4, 6]],
    [['legend', 1, 1, 1, 3], ['walker', 12, 0, 1.4, 0], ['wraith', 6, 1, 1.6, 12]],
    [['sponge', 4, 0, 4, 0], ['blower', 2, 1, 6, 2], ['skater', 8, 1, 1.3, 8]],
    [['stack', 5, 1, 3.2, 0], ['medic', 3, 1, 4, 3], ['glider', 8, 0, 1.2, 8]],
    [['boilover', 5, 0, 3.4, 0], ['boulder', 5, 1, 3.4, 2], ['sprinter', 8, 0, 1.2, 16]],
    [['furnace', 4, 0, 4, 0], ['wraith', 10, 1, 1.1, 2], ['mirror', 5, 1, 3, 10], ['cinder', 20, 0, .4, 18]],
    [['stack', 6, 0, 2.8, 0], ['skater', 10, 1, 1, 4], ['glider', 10, 0, 1, 12], ['medic', 3, 1, 4, 6], ['boulder', 4, 1, 3.4, 18]],
    [['dam', 1, 0, 1, 2], ['walker', 18, 1, 1.2, 4], ['sprinter', 10, 1, 1.3, 28], ['furnace', 3, 0, 6, 14], ['stack', 4, 1, 4.4, 20], ['glider', 8, 0, 1.4, 34], ['walker', 12, 0, 1.2, 46]],
  ]),
};

/** A small dice for one day, one week or one wave: the same number always rolls the same. */
export function dice(seed: number) { let r = seed >>> 0; return () => { let t = r = r + 0x6d2b79f5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const seedOf = (word: string) => { let h = 2166136261; for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619); return h >>> 0; };

const KINDS: [ClimberKind, number, number][] = [['walker', 1, 1.2], ['sprinter', 2, 1.3], ['boilover', 3, 4], ['glider', 3, 1.3], ['skater', 4, 1.3], ['wraith', 5, 1.4], ['boulder', 5, 3.8], ['cinder', 6, .4], ['stack', 7, 3.6], ['sponge', 8, 4.2], ['medic', 9, 4], ['mirror', 9, 3.6], ['furnace', 10, 4.6], ['blower', 11, 4.6]]; // who, from which wave, seconds apart
const GUESTS: BossKind[] = ['volcanic', 'origami', 'jackfrost', 'bubble', 'phantom', 'slime', 'diamond', 'matrix', 'queen', 'zeues', 'legend', 'dam'];
/** Waves made up as they come, a little more each time. A boss leads every fifth. */
function more(wave: number, ways: number, seed: number): Group[] {
  const roll = dice(seed ^ Math.imul(wave, 0x9e3779b1)), known = KINDS.filter(k => k[1] <= wave), out: Group[] = []; let heat = 480 + 230 * wave + 6 * wave * wave, at = 0;
  if (wave % 5 === 0) { const boss = GUESTS[(Math.floor(dice(seed)() * 12) + wave / 5) % 12]; out.push([boss, 1, Math.floor(roll() * ways), 1, 2]); heat *= .7; at = 4; }
  for (let n = 0, parts = Math.min(5, 2 + Math.floor(wave / 4)); n < parts; n++) { const [kind, , apart] = known[Math.floor(roll() * known.length)], many = Math.min(40, Math.max(1, Math.round(heat / parts / ENEMIES[kind].heat))); out.push([kind, many, n % ways, apart * Math.max(.6, 1 - wave * .02), at]); at += 3 + roll() * 6; }
  return out;
}
export const ENDLESS: Climb = { shards: 320, machines: FIRST, cards: every, cardsAfter: [], waves: [], endless: more };
/** The day's tide: five waves, the same for everyone. It opens gently, so a first visit gets as far as choosing a card. */
export function daily(day: string, ways: number): Climb { const seed = seedOf(day); return { shards: 600, machines: FIRST, cards: every, cardsAfter: [1, 3], waves: [1, 3, 6, 8, 10].map(w => more(w, ways, seed)) }; }
/** One mountain of the week's three: six waves of that level, harder each time. */
export function expedition(id: LevelId, at: number): Climb { const c = CLIMBS[id], w = c.waves; return { ...c, shards: 420 + 80 * at, hard: (c.hard ?? 1) * (.9 + .12 * at), cardsAfter: [2], cork: id === 'cork' ? 3 : undefined, waves: [w[1], w[3], w[5], w[6], w[7], w[w.length - 1]] }; }
/** The practice on The Cork Terrace: src/game/school.ts says when each of these comes. */
export const PRACTICE: Climb = { shards: 400, machines: ['siphon'], hard: .75, held: true, cards: [], cardsAfter: [], waves: [], endless: w => ([[['walker', 3, 0, 1.6, 0]], [['walker', 3, 1, 1.6, 0]], [['walker', 4, 1, 1.2, 0]], [['walker', 5, 1, 1.1, 0]], [['boilover', 1, 1, 1, 0], ['walker', 3, 1, 1.2, 2]], [['sprinter', 4, 1, 1.3, 0]], [['volcanic', 1, 1, 1, 0], ['walker', 4, 1, 3, 3]]] as Group[][])[w - 1] ?? [] /* school.ts says which comes */ };
