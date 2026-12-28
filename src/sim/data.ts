import type { CardKind, EnemyKind, Prices, Side, TowerKind } from '../shared/seam.ts';

export const PRICES: Prices = {
  build: { siphon: 85, mortar: 125, bell: 110, wheel: 100 },
  upgrade: { siphon: [70, 120], mortar: [100, 160], bell: [85, 130], wheel: [80, 130] },
  final: { siphon: [240, 260], mortar: [300, 320], bell: [250, 280], wheel: [260, 280] }, portableWeir: 60,
};
/** heat to cool, walking speed on the ground a second, lives it takes from the well, shards when cooled */
export const ENEMIES: Record<EnemyKind, { heat: number; speed: number; lives: number; shards: number }> = {
  walker: { heat: 100, speed: 64, lives: 1, shards: 6 }, boilover: { heat: 240, speed: 48, lives: 2, shards: 14 },
  sprinter: { heat: 70, speed: 115, lives: 3, shards: 7 }, volcanic: { heat: 2600, speed: 30, lives: 12, shards: 160 },
};
export const RANGE: Record<TowerKind, number> = { siphon: 360, mortar: 390, bell: 260, wheel: 230 };
/** amount at levels 1, 2 and 3, and for each final form */
export const FORCE: Record<TowerKind, [number, number, number, number, number]> = { siphon: [9, 13, 18, 29, 13], mortar: [36, 52, 72, 106, 88], bell: [6, 9, 13, 20, 16], wheel: [5, 8, 11, 12, 24] };
export const REST: Record<TowerKind, [number, number, number]> = { siphon: [.4, .4, .36], mortar: [2.2, 2.2, 2], bell: [2.6, 2.6, 2.4], wheel: [.5, .5, .5] }; // seconds: level 1-3, final 1, final 2
export const CARDS: CardKind[] = ['flashFreeze', 'steamToSnow', 'upwardSiphon'];
export const CARD_AFTER = [2, 6], CORK_AFTER = 5;

type Group = [EnemyKind, number, Side, number, number]; // who, how many, which road, seconds between, seconds before the first
export const WAVES: Group[][] = [
  [['walker', 6, 0, 3.1, 0]],
  [['walker', 5, 1, 2.8, 0], ['walker', 4, 0, 2.8, 5], ['boilover', 1, 0, 1.4, 12]],
  [['walker', 8, 1, 2, 0], ['sprinter', 4, 0, 2, 7]],
  [['boilover', 2, 0, 6.2, 0], ['walker', 9, 1, 1.9, 3], ['sprinter', 3, 1, 1.5, 15]],
  [['walker', 9, 0, 1.8, 0], ['sprinter', 6, 1, 1.8, 5], ['boilover', 2, 1, 6.2, 9]],
  [['boilover', 3, 1, 5, 0], ['walker', 11, 0, 1.5, 2], ['sprinter', 4, 0, 1.2, 17]],
  [['sprinter', 7, 0, 1.4, 0], ['sprinter', 7, 1, 1.4, 6], ['walker', 10, 1, 1.4, 10]],
  [['boilover', 3, 0, 4.4, 0], ['boilover', 3, 1, 4.4, 4], ['walker', 8, 0, 1.2, 8], ['walker', 8, 1, 1.2, 12]],
  [['walker', 12, 0, 1, 0], ['walker', 12, 1, 1, 6], ['sprinter', 5, 0, 1.1, 12], ['sprinter', 5, 1, 1.1, 15], ['boilover', 3, 1, 3.8, 18]],
  [['volcanic', 1, 0, 1.2, 2], ['walker', 10, 1, 1.8, 4], ['sprinter', 6, 1, 1.5, 20], ['boilover', 3, 0, 5, 16], ['walker', 10, 0, 1.8, 26], ['boilover', 3, 1, 5, 34]],
];
export const tougher = (wave: number) => 1 + .1 * (wave - 1) + .026 * (wave - 1) * (wave - 1);
