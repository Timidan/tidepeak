// The seam between the rules (src/sim, src/game) and everything you see (src/view, art).
// The view only reads GameState and the events of each step, and sends Commands. It never changes state.

/** World size in pixels, upright. The play area is the middle 1080 x 1920; paintings are 1080 x 2400 so tall phones see more, never bars. */
export const WORLD = { w: 1080, h: 2400, playTop: 240, playH: 1920 } as const;
export const STEP = 1 / 30; // seconds per rules step; the view blends between steps
/** The level is seen from above at a slant: a circle on the ground is drawn GROUND times as tall as it is wide. Distances, ranges and rings use this too. */
export const GROUND = 0.6;
/** Water: the trunk and each channel are cut into cells of equal length along their line. Cell c covers from c / n to (c + 1) / n of the line, counted from the wellhead (trunk) or the valve (channels). */
export const CELLS = 48, TRUNK_CELLS = 8;
export type Side = 0 | 1; // 0 left road and channel, 1 right
export type Pt = [number, number]; // world pixels

/** Everything placed on a painting. The painting is made over a flat guide of this plan (tools/plan-cork.mjs), so rules and picture agree.
 *  Where a channel meets a road the water runs across it: a shallow ford that the yetis wade through. */
export interface Layout {
  id: string; painting: string;
  roads: Pt[][];       // one per side, from the bottom of the picture to the well's rim
  trunk: Pt[];         // water from the wellhead to the valve
  channels: Pt[][];    // one per side, from the valve down to where it leaves the picture
  valve: Pt; well: Pt;
  weirs: Pt[];         // one per side, a gate across that side's channel
  pads: { at: Pt; kind: 'land' | 'water'; side: Side }[]; // 'water' pads stand in a channel (wheels, vaults)
  tubs: Pt[];          // where cooled yetis soak, 8 or more
  depth: [number, number]; // drawing scale at the top and the bottom of the road, e.g. [0.8, 1.1]
}

export type TowerKind = 'siphon' | 'mortar' | 'bell' | 'wheel';
export type EnemyKind = 'walker' | 'boilover' | 'sprinter' | 'volcanic';
export type YetiPose = 'walk' | 'pant' | 'cooled' | 'tub' | 'operate' | 'cheer';
export type CardKind = 'flashFreeze' | 'steamToSnow' | 'upwardSiphon';

/** A real yeti's traits, as written on Sui. `one` is set for the one-of-a-kind yetis. */
export interface Traits { id: number; fur: string; eyes: string; mouth: string; head: string; clothes: string; aura: string; face: string; one?: string }

export interface Enemy { id: number; kind: EnemyKind; yeti: Traits; side: Side; pos: number /* 0 bottom .. 1 well */; x: number; y: number; heat: number; max: number; wet: number; frozen: number; slow: number; stun: number }
export interface Tower { id: number; pad: number; kind: TowerKind; level: 1 | 2 | 3; final: 0 | 1 | 2; x: number; y: number; aim: number /* radians */; power: number /* 0..1, water reaching it */; cooldown: number; range: number; yeti: Traits | null; blinded: number; cheaper?: number /* what its next upgrade costs against the price list: 1, or less with some yetis */ }
export interface Shot { id: number; kind: 'jet' | 'slush' | 'spray' | 'ladle' | 'beam'; x: number; y: number; z: number /* height above ground */; tx: number; ty: number }
export interface Patch { id: number; kind: 'ice' | 'snow' | 'puddle'; side: Side; x: number; y: number; r: number; left: number }
export interface Drop { id: number; side: Side; x: number; y: number }
export interface Water { trunk: Float32Array; side: [Float32Array, Float32Array]; cold: [Float32Array, Float32Array]; frozen: number } // volume per cell, 1 = a full bed, up to about 3 behind a closed weir
/** Around the fight rather than in it: the title, pause, speed and sound. `title` shows the living level behind the logo until the player starts. */
export interface Shell { title: boolean; paused: boolean; speed: 1 | 2; sound: boolean; best: number /* most lives ever saved, 0 if never won */ }
export interface GameState {
  t: number; phase: 'calm' | 'wave' | 'cards' | 'won' | 'lost'; wave: number; waves: number; countdown: number;
  lives: number; maxLives: number; shards: number; valve: Side; valveReady: number; weirs: [boolean, boolean] /* closed */; weirReady: [number, number];
  enemies: Enemy[]; towers: Tower[]; shots: Shot[]; patches: Patch[]; drops: Drop[]; soaking: { yeti: Traits; tub: number }[];
  lofi: { x: number; y: number; face: 1 | -1; act: 'idle' | 'walk' | 'splash' | 'pop'; at: number; pop: number /* 0..1 ready */ };
  cards: CardKind[]; offer: CardKind[]; crew: Traits[]; supply: { portableWeir: number }; surge: number; pressure: number; cork: number /* 0 shut .. 1 burst */;
  portable: { side: Side; cell: number; left: number }[] /* small gates the player dropped in, seconds left */;
  plugs: { side: Side; cell: number; left: number }[] /* lava crust Volcanic leaves in a ford: water stops there until it breaks */;
  coming: [EnemyKind[], EnemyKind[]] /* who climbs each road in the next wave, or still has to in this one */;
  water: Water; beat: number /* counts up at 85 a minute, in time with the music once it plays */;
  shell: Shell;
}
export type GameEvent =
  | { e: 'fire'; tower: number; kind: TowerKind; x: number; y: number } | { e: 'hit'; x: number; y: number; amount: number; kind: Shot['kind'] }
  | { e: 'evaporate' | 'snow' | 'slip'; x: number; y: number } | { e: 'cooled'; enemy: Enemy; tub: number } | { e: 'leak'; enemy: Enemy }
  | { e: 'ring'; tower: number; x: number; y: number; r: number } | { e: 'build' | 'upgrade' | 'sell' | 'slot'; tower: number; x: number; y: number }
  | { e: 'valve'; side: Side } | { e: 'weir'; side: Side; closed: boolean } | { e: 'burst'; side: Side; volume: number } | { e: 'freeze' } | { e: 'cork' }
  | { e: 'wave'; n: number } | { e: 'boss'; enemy: Enemy } | { e: 'offer' } | { e: 'card'; card: CardKind } | { e: 'pickup'; x: number; y: number } | { e: 'pop'; x: number; y: number; r: number } | { e: 'splash'; x: number; y: number }
  | { e: 'dry'; side: Side } | { e: 'nope'; why: 'shards' | 'busy' | 'wrongPad' | 'cooling' } | { e: 'won' | 'lost' };
export type Command =
  | { c: 'build'; pad: number; kind: TowerKind } | { c: 'upgrade'; tower: number; final?: 1 | 2 } | { c: 'sell'; tower: number } | { c: 'slot'; tower: number; yeti: number /* index in crew */ }
  | { c: 'valve' } | { c: 'weir'; side: Side } | { c: 'lofi'; x: number; y: number } | { c: 'pop' } | { c: 'card'; pick: 0 | 1 | 2 } | { c: 'pickup'; drop: number } | { c: 'portableWeir'; side: Side; at: number /* cell */ } | { c: 'next' }
  | { c: 'play' } | { c: 'again' } | { c: 'pause' } | { c: 'speed' } | { c: 'sound' } /* these five go to the shell, not the rules */;

/** What src/view must export. The game calls `frame` once per screen refresh; `blend` is 0..1 between the last two steps.
 *  `prev` and `now` are separate snapshots, safe to keep until the next call. Things keep their id, so match by id. Each event is handed over exactly once, in the frame after it happened. */
export interface View {
  start(host: HTMLElement, layout: Layout, prices: Prices, send: (c: Command) => void): Promise<void>;
  frame(prev: GameState, now: GameState, events: GameEvent[], blend: number, dt: number): void;
  resize(): void; destroy(): void;
}
export interface Prices { build: Record<TowerKind, number>; upgrade: Record<TowerKind, [number, number]>; final: Record<TowerKind, [number, number]>; portableWeir: number }
