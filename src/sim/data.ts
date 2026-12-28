import type { CardKind, EnemyKind, Prices, TowerKind } from '../shared/seam.ts';

export const PRICES: Prices = {
  build: { siphon: 85, mortar: 125, bell: 110, wheel: 100, bathhouse: 130, brazier: 115, kettle: 120, harpoon: 145, organ: 140, vault: 150, prism: 160, noodle: 145 },
  upgrade: { siphon: [70, 120], mortar: [100, 160], bell: [85, 130], wheel: [80, 130], bathhouse: [100, 150], brazier: [90, 140], kettle: [95, 150], harpoon: [110, 165], organ: [105, 160], vault: [110, 160], prism: [120, 180], noodle: [100, 155] },
  final: { siphon: [240, 260], mortar: [300, 320], bell: [250, 280], wheel: [260, 280], bathhouse: [290, 270], brazier: [270, 300], kettle: [280, 260], harpoon: [290, 300], organ: [270, 310], vault: [280, 300], prism: [320, 290], noodle: [270, 280] },
  supply: { portableWeir: 60, bucketBrigade: 70, bathMat: 50, glacierMirror: 90, corkPlug: 45, chilledLadle: 80 }, trap: { stickyRice: 40, teaStand: 55, soapstone: 50, iceGrate: 45 },
  village: { tubs: [40, 90, 160], lanterns: [40, 80, 140], noodles: [60, 100, 160], falls: [90, 130, 190], teahouse: [50, 110, 180], workshop: [120, 160, 220], porch: [80, 120, 180], lookout: [50, 90, 150] },
};
export const RARE_PAYS = 40; // shards for the one-of-a-kind guest
/** heat to cool, walking speed on the ground a second, lives it takes from the well, shards when cooled, and how far a flood and a push move it (1 unless it is heavy) */
export interface Foe { heat: number; speed: number; lives: number; shards: number; flood?: number; knock?: number; boss?: true }
const boss = (heat: number, speed: number, lives = 12, shards = 160): Foe => ({ heat, speed, lives, shards, flood: .25, knock: .15, boss: true });
export const ENEMIES: Record<EnemyKind, Foe> = {
  walker: { heat: 96, speed: 64, lives: 1, shards: 6 }, boilover: { heat: 230, speed: 48, lives: 2, shards: 14, flood: .7, knock: .6 }, sprinter: { heat: 67, speed: 115, lives: 3, shards: 7 },
  boulder: { heat: 330, speed: 44, lives: 2, shards: 16, flood: .5, knock: .4 }, glider: { heat: 96, speed: 76, lives: 1, shards: 9, flood: 0 }, wraith: { heat: 134, speed: 60, lives: 1, shards: 10 },
  furnace: { heat: 384, speed: 42, lives: 2, shards: 18, flood: .6, knock: .5 }, sponge: { heat: 260, speed: 50, lives: 2, shards: 16, flood: .6, knock: .6 }, blower: { heat: 268, speed: 46, lives: 1, shards: 14, flood: .8, knock: .8 },
  cinder: { heat: 33, speed: 88, lives: .34, shards: 1, flood: 1.2, knock: 1.3 }, stack: { heat: 230, speed: 52, lives: 3, shards: 8, flood: .8, knock: .7 }, mini: { heat: 58, speed: 104, lives: 1, shards: 3 },
  medic: { heat: 210, speed: 56, lives: 1, shards: 15 }, skater: { heat: 152, speed: 68, lives: 1, shards: 9 }, mirror: { heat: 220, speed: 55, lives: 2, shards: 14, flood: .9, knock: .9 },
  volcanic: boss(2600, 30), jackfrost: boss(1200, 30), bubble: boss(1100, 32, 8, 110), phantom: boss(1900, 32), diamond: boss(1150, 31, 8, 110), matrix: boss(2000, 32), slime: boss(1900, 27),
  queen: boss(2700, 31), zeues: boss(2700, 32), origami: boss(1050, 36, 8, 110), legend: boss(2000, 32, 8, 130), dam: { ...boss(3900, 24, 20, 400), flood: .1, knock: .05 },
};
export const RANGE: Record<TowerKind, number> = { siphon: 360, mortar: 390, bell: 260, wheel: 230, bathhouse: 300, brazier: 225, kettle: 330, harpoon: 520, organ: 300, vault: 300, prism: 330, noodle: 390 };
/** amount at levels 1, 2 and 3, and for each final form */
export const FORCE: Record<TowerKind, [number, number, number, number, number]> = { siphon: [9, 13, 16, 23, 13], mortar: [40, 58, 80, 117, 97], bell: [6, 9, 13, 20, 20], wheel: [5, 8, 11, 12, 28],
  bathhouse: [15, 22, 31, 44, 38], brazier: [7, 10, 14, 18, 20], kettle: [23, 33, 46, 48, 66], harpoon: [36, 52, 72, 100, 124], organ: [23, 34, 47, 60, 64], vault: [190, 270, 370, 560, 540], prism: [9, 13, 18, 20, 28], noodle: [24, 34, 46, 60, 52] };
export const REST: Record<TowerKind, [number, number, number]> = { siphon: [.4, .4, .36], mortar: [2.2, 2.2, 2], bell: [2.6, 2.6, 2.4], wheel: [.5, .5, .5], // seconds: level 1-3, final 1, final 2
  bathhouse: [1, 1, 1], brazier: [.5, .5, .5], kettle: [1.7, 1.6, 1.6], harpoon: [3.2, 2.8, 3], organ: [1, 1, 1], vault: [1, 1, 1], prism: [.5, .5, .5], noodle: [2.5, 2.3, 2.4] };

export type Group = [EnemyKind, number, number, number, number]; // who, how many, which way in, seconds between, seconds before the first
/** One fight: who comes, what can be built, and when things change. */
export interface Climb { waves: Group[][]; cards: CardKind[]; cardsAfter: number[]; cork?: number /* the wave after which the old ice cork bursts */; shards: number; machines: TowerKind[]; held?: boolean /* the practice: no clock, and nobody who reaches the well costs a life */; hard?: number /* heat of everyone here, against The Cork Terrace */; /** waves without end, made up as they come: which wave, how many ways in, the seed */ endless?(wave: number, ways: number, seed: number): Group[] }
export const CORK: Climb = { shards: 270, hard: .9, machines: ['siphon', 'mortar', 'bell', 'wheel'], cards: ['flashFreeze', 'steamToSnow', 'upwardSiphon'], cardsAfter: [2, 6], cork: 5, waves: [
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
] };
export const tougher = (wave: number) => 1 + .1 * (wave - 1) + .026 * (wave - 1) * (wave - 1);
