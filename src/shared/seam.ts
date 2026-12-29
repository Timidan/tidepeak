// The seam between the rules (src/sim, src/game) and everything you see (src/view, art).
// The view only reads GameState and the events of each step, and sends Commands. It never changes state.

/** World size in pixels, upright. The play area is the middle 1080 x 1920; paintings are 1080 x 2400 so tall phones see more, never bars. */
export const WORLD = { w: 1080, h: 2400, playTop: 240, playH: 1920 } as const;
export const STEP = 1 / 30; // seconds per rules step; the view blends between steps
/** The level is seen from above at a slant: a circle on the ground is drawn GROUND times as tall as it is wide. Distances, ranges and rings use this too. */
export const GROUND = 0.6;
/** Water: the trunk and each channel are cut into cells of equal length along their line. Cell c covers from c / n to (c + 1) / n of the line, counted from where its water comes in. */
export const CELLS = 48, TRUNK_CELLS = 8;
export type Pt = [number, number]; // world pixels

export type LevelId = 'cork' | 'glass' | 'baths' | 'drydock' | 'cistern' | 'whirl' | 'cascade' | 'dam';
/** Everything placed on a painting. The painting is made over a flat guide of this plan (tools/plan.mjs), so rules and picture agree.
 *  Where a channel meets a road the water runs across it: a shallow ford that the yetis wade through, unless `over` says it passes above on a bridge. */
export interface Layout {
  id: LevelId; painting: string;
  roads: Pt[][];       // each from the bottom of the picture to the well's rim
  ways: number[][];    // where climbers come in. Each way lists the roads that start there: usually one, two where a road can be switched
  trunk: Pt[];         // water from the wellhead to the first valve
  channels: Pt[][];    // each from its valve down to where it leaves the picture or reaches the next valve
  over: [number, number][]; // [road, channel]: here the channel crosses above the road on a bridge
  valves: { at: Pt; from: number /* the channel that feeds it, -1 for the trunk */; to: [number, number] /* the two channels it chooses between */ }[];
  well: Pt; weirs: { at: Pt; bed: number }[]; // gates across a channel
  pads: { at: Pt; kind: 'land' | 'water'; road: number /* the road it guards */; bed: number /* the channel that feeds it */; locked?: boolean }[]; // 'water' pads stand in a channel (wheels, vaults)
  spots: Pt[];         // where this level's own thing is: floor plugs, vents, the rudder, locks, the whirlpool, the scale, cracks in the dam
  tubs: Pt[];          // where cooled yetis soak, 8 or more
  depth: [number, number]; // drawing scale at the top and the bottom of the road, e.g. [0.8, 1.1]
}

/** The first four are the starting machines, the next four come with the climb, the last four are built in the village. */
export type TowerKind = 'siphon' | 'mortar' | 'bell' | 'wheel' | 'bathhouse' | 'brazier' | 'kettle' | 'harpoon' | 'organ' | 'vault' | 'prism' | 'noodle';
export type ClimberKind = 'walker' | 'boilover' | 'sprinter' | 'boulder' | 'glider' | 'wraith' | 'furnace' | 'sponge' | 'blower' | 'cinder' | 'stack' | 'mini' /* what a stack falls into */ | 'medic' | 'skater' | 'mirror';
export type BossKind = 'volcanic' | 'jackfrost' | 'bubble' | 'phantom' | 'diamond' | 'matrix' | 'slime' | 'queen' | 'zeues' | 'origami' | 'legend' | 'dam';
export type EnemyKind = ClimberKind | BossKind;
export type YetiPose = 'walk' | 'pant' | 'cooled' | 'tub' | 'operate' | 'cheer';
export type CardKind = 'flashFreeze' | 'steamToSnow' | 'tuskBowling' | 'kettleShrapnel' | 'bassQuake' | 'upwardSiphon' | 'mirrorPuddles' | 'walrusOverflow' | 'cetusUndertow' | 'chillEcho' | 'tubVolley' | 'boilingBackfire';
export type SupplyKind = 'portableWeir' | 'bucketBrigade' | 'bathMat' | 'glacierMirror' | 'corkPlug' | 'chilledLadle';
export type TrapKind = 'stickyRice' | 'teaStand' | 'soapstone' | 'iceGrate' /* goes in a channel */;
export type CaptainKind = 'lofi' | 'tashi' | 'bram' | 'sora' | 'kael' | 'mina';

/** A real yeti's traits, as written on Sui. `one` is set for the one-of-a-kind yetis. */
export interface Traits { id: number; fur: string; eyes: string; mouth: string; head: string; clothes: string; aura: string; face: string; one?: string }

export interface Enemy { id: number; kind: EnemyKind; boss: boolean; yeti: Traits; road: number; pos: number /* 0 bottom .. 1 well */; x: number; y: number; heat: number; max: number; wet: number; frozen: number; slow: number; stun: number;
  high: number /* how far above the ground it flies, 0 on foot */; seen: number /* 1 plain to see .. 0 hidden in steam */; size: number /* 1, or more when a sponge has drunk */; guard: number /* a boss's bubble or fold, 0..1 left */; held: number /* seconds it stays put with a helper, a tea or a hook */; shake?: number /* .5 to 0 just after water bounced off it */ }
export interface Tower { id: number; pad: number; kind: TowerKind; level: 1 | 2 | 3; final: 0 | 1 | 2; x: number; y: number; aim: number /* radians */; power: number /* 0..1, water reaching it */; cooldown: number; range: number; yeti: Traits | null; blinded: number; cheaper?: number /* what its next upgrade costs against the price list: 1, or less with some yetis */;
  hot: number /* seconds a furnace has it too hot to work */; iced: number /* taps still needed to free it from Jack Frost, 0 when free */; store: number /* 0..1, how full a vault is */; copy: number /* seconds left for an ice copy, 0 for a real one */; beat: boolean /* working in time with an organ */ }
export type ShotKind = 'jet' | 'slush' | 'spray' | 'ladle' | 'beam' | 'cup' | 'hook' | 'net' | 'pulse' | 'icicle' | 'cube' /* thrown by a soaking yeti */ | 'pot' | 'tide' /* a vault let go */;
export interface Shot { id: number; kind: ShotKind; tower: number /* 0 when nobody's machine */; x: number; y: number; z: number /* height above ground */; tx: number; ty: number }
export interface Patch { id: number; kind: 'ice' | 'snow' | 'puddle' | 'shards' | 'broth' | 'ooze' | 'mirror' | 'mat' /* Tashi's steam mat */ | 'spring' /* his hot spring */; road: number; x: number; y: number; r: number; left: number }
/** Those who walk among the climbers on our side. They stand in a climber's way and splash it. */
export interface Helper { id: number; kind: 'flurry' | 'guard' /* on a walrus */ | 'runner' /* with a bucket */ | 'snowball' | 'walrus' /* stampeding */; tower: number; x: number; y: number; face: 1 | -1; act: 'walk' | 'hold' | 'splash' | 'down' | 'roll'; health: number /* 0..1 */; armour: boolean }
export interface Trap { id: number; kind: TrapKind; road: number; bed: number; x: number; y: number; left: number /* uses */ }
export interface Link { kind: 'aurora' | 'seal' | 'tether'; from: Pt; to: Pt; share: number /* 0..1 of the way to its moment */ }
export interface Drop { id: number; kind: 'drop' | 'vinyl'; bed: number; x: number; y: number }
export interface Water { trunk: Float32Array; beds: Float32Array[]; cold: Float32Array[]; frozen: number } // volume per cell, 1 = a full bed, up to about 3 behind a closed weir

/** Each level's own rule, drawn at `layout.spots`. */
export type Twist =
  | { k: 'cork' }                                                                            // Lofi's old ice cork bursts half way: twice the water
  | { k: 'glass'; plugs: { open: number /* seconds left */; ready: number }[]; cracks: { bed: number; cell: number }[] } // floor plugs in the ice bridges; heavy feet crack them for good
  | { k: 'baths'; vents: { rise: number /* 0..1, blows at 1 */; blow: number /* seconds left */; doused: boolean }[] }
  | { k: 'drydock'; tide: number /* 0 low .. 1 the lowest pads are under water */; rudder: number /* 0 long way .. 1 short cut open */ }
  | { k: 'cistern'; locks: { pad: number; pips: number /* 0..3 */; left: number /* seconds before the pips go out */; open: boolean }[] }
  | { k: 'whirl'; ring: 0 | 1 | 2; turn: number /* angle */; power: number }
  | { k: 'cascade'; heat: number; water: number /* the two pans, 0..1 */; level: boolean /* close enough to tap */; ready: number }
  | { k: 'dam'; cracks: { flow: number }[]; smashed: number[] /* pads broken for good */ };

/** Around the fight rather than in it. `title` shows the living level behind the logo until the player starts. */
export type Screen = 'title' | 'map' | 'fight' | 'village' | 'almanac' | 'jukebox' | 'captains' /* captain and crew */ | 'stall' /* what $LOFI buys: looks only */ | 'spring' /* the village's hot spring, where coins can be parked */ | 'board' /* today's ten best */;
export type Mode = 'climb' | 'daily' | 'endless' | 'expedition' | 'together' | 'lesson' /* the practice: no lives to lose, no clock, nothing to win */;
/** What the hand points at. A lesson lists these in the order the player gets to them (the stone, then the machine in its menu), and the last one that is on the screen now is the one to touch. */
export type Target = { at: 'pad' | 'valve' | 'weir' | 'spot' /* the level's own thing */; i: number } | { at: 'drop'; id: number } | { at: 'road'; x: number; y: number } | { at: 'build'; kind: TowerKind } | { at: 'upgrade' | 'crew' /* in a machine's menu */ | 'move' /* the captain's portrait */ | 'next' | 'bag' };
/** One line the captain says, and what it is about. In the practice they follow each other; on a mountain each is said once ever, when it first matters. */
export interface Lesson { n: number /* a new one for every new line */; say: string; at: Target[] /* empty: just watch */; end?: boolean /* the practice is over: one button leads into the climb */ }
export type BuildingKind = 'tubs' | 'lanterns' | 'noodles' | 'falls' | 'teahouse' | 'workshop' | 'porch' | 'lookout';
/** What the player keeps between fights, on this phone. */
/** The parts of the music a player can mix. One comes with each level. */
export type TuneKind = 'keys' | 'harp' | 'drums' | 'bass' | 'bells' | 'flute' | 'shaker' | 'crackle';
/** What the stall sells. Looks only: nothing here changes a fight. */
export type GoodKind = 'goldWater' | 'festivalDecks' | 'jadeTubs' | 'snowLanterns' | 'koiPond' | 'goldRecord';
export interface Save { stars: Partial<Record<LevelId, 1 | 2 | 3>>; frost: number /* shards to spend in the village */; village: Partial<Record<BuildingKind, 1 | 2 | 3>>; captain: CaptainKind; captains: CaptainKind[]; machines: TowerKind[]; crew: number[] /* yeti ids */; met: number[] /* yeti ids cooled, for the almanac */; bosses: BossKind[]; tunes: TuneKind[]; mix: TuneKind[] /* the ones switched on */; endless: number /* best wave */; daily: { day: string; score: number } | null; expedition: { at: 0 | 1 | 2; cards: CardKind[]; lives: number } | null /* half way through a weekly expedition */; wearing: GoodKind[] }
/** The Warm Spring. Amounts are whole numbers of the coin's smallest part, `decimals` figures of them after the point. Each was just read from Sui, so show no figure that isn't here. */
export interface Spring { coin: string /* SUI */; decimals: number; least: number /* the smallest amount that keeps the water warm */; purse: number /* what the wallet can put in */; parked: number; earned: number /* interest waiting to be sent */; free: number /* what the lending pool can pay out now, to everybody */; rate: number /* percent a year at this moment */; yeti: number | null /* sits beside the water and gets the tips */; warm: boolean; sent: { wells: number; yetis: number } /* by every spring so far */; doing: 'park' | 'take' | 'send' | 'release' | null; went: string | null /* a page about the last transaction */ }
/** One line of today's board. `run` is where its replay is kept on Walrus. */
export interface Row { player: string; score: number; run: string; mine: boolean }
export interface Shell { title: boolean; screen: Screen; mode: Mode; level: LevelId; paused: boolean; speed: 1 | 2 | 4 /* 4 only when watching */; watching?: boolean /* a finished run is playing itself: nothing on the mountain answers a tap */; tapes?: { last: boolean; daily: boolean; send: boolean /* the day's best can go to a friend as a link */ } /* the runs there are to watch */; rival?: { day: string; score: number | null /* still being played through */; old?: boolean /* recorded under other rules, so it can't be raced */; gap: number | null /* mine minus theirs at the end of the same wave */ } | null /* a friend's run, opened from a link */; sound: boolean; best: number /* most lives ever saved here, 0 if never won */; save: Save;
  bench: number[] /* the six yetis anyone may borrow today */; today: { day: string; daily: LevelId; expedition: [LevelId, LevelId, LevelId]; week: string };
  reward: { stars: 0 | 1 | 2 | 3; frost: number; machines: TowerKind[]; tune: TuneKind | null; next: LevelId | null } | null /* what the fight just finished brought */;
  wallet: { address: string; lofi: number; yetis: number[]; goods: GoodKind[]; jars: { yeti: number; lofi: number; sui: number }[] /* the tip jars this wallet may empty, one for each yeti it holds, and what is in them */ } | null; paying: 'no' | 'asking' | 'sent' | 'failed'; wallets?: string[] /* the Sui wallets this browser has */; note?: string /* why connecting or paying didn't work, ready to show */; selling?: boolean /* the stall's contract is live */;
  friend: { code: string; state: 'waiting' | 'here' | 'gone' } | null /* playing together: the code to send a friend */;
  lesson?: Lesson | null; tour?: boolean /* everything is open to look around; what was earned is kept apart and comes back when it ends */;
  test?: boolean /* the wallet's coins are free ones on Sui's test network and worth nothing */; coin?: string /* what the stall and the tips take, $LOFI or its stand-in */; trial?: 'no' | 'back' /* the kept one is being opened */ | 'making' | 'on' /* a free wallet for trying things, kept in this browser */;
  spring?: Spring | null /* null until it has been read */; rows?: Row[] | null; posting?: 'no' /* nothing to post */ | 'can' | 'asking' | 'posted' | 'failed' }

export interface Captain { kind: CaptainKind; x: number; y: number; face: 1 | -1; act: 'idle' | 'walk' | 'splash' | 'pop' /* its big move */; at: number /* seconds into it */; pop: number /* 0..1 ready */ }
export interface GameState {
  t: number; phase: 'calm' | 'wave' | 'cards' | 'won' | 'lost'; wave: number; waves: number /* 0 when it never ends */; countdown: number;
  lives: number; maxLives: number; shards: number; valves: { to: number /* the channel it feeds now */; ready: number }[]; weirs: { closed: boolean; ready: number }[];
  enemies: Enemy[]; towers: Tower[]; shots: Shot[]; patches: Patch[]; helpers: Helper[]; traps: Trap[]; links: Link[]; drops: Drop[]; soaking: { yeti: Traits; tub: number }[];
  captain: Captain; mate: Captain | null /* a friend's captain when two play */; score: number;
  machines: TowerKind[] /* what can be built here */; cards: CardKind[]; offer: CardKind[]; crew: Traits[]; supply: Partial<Record<SupplyKind, number>> /* owned; more can be bought */; surge: number; pressure: number; cork: number /* 0 shut .. 1 burst */;
  portable: { bed: number; cell: number; left: number }[] /* small gates the player dropped in, seconds left */;
  plugs: { bed: number; cell: number; left: number }[] /* lava crust Volcanic leaves in a ford: water stops there until it breaks */;
  coming: EnemyKind[][] /* who comes in each way in the next wave, or still has to in this one */; later: [EnemyKind, number][][] /* the waves after that, as far as the Lookout sees */;
  water: Water; twist: Twist; beat: number /* counts up at 85 a minute, in time with the music once it plays */;
  shell: Shell;
}
export type GameEvent =
  | { e: 'fire'; tower: number; kind: TowerKind; x: number; y: number } | { e: 'hit'; x: number; y: number; amount: number; kind: ShotKind }
  | { e: 'evaporate' | 'snow' | 'slip' | 'glint' /* a jet thrown back */ | 'unfold' | 'crack' | 'thaw' | 'steam' /* a vent */; x: number; y: number } | { e: 'cooled'; enemy: Enemy; tub: number } | { e: 'leak'; enemy: Enemy } | { e: 'split'; enemy: Enemy } | { e: 'reveal'; enemy: Enemy }
  | { e: 'ring'; tower: number; x: number; y: number; r: number } | { e: 'build' | 'upgrade' | 'sell' | 'slot' | 'overheat' | 'backfire' | 'ice' | 'smash'; tower: number; x: number; y: number }
  | { e: 'valve'; valve: number; bed: number } | { e: 'weir'; weir: number /* -1 for one the player dropped in */; bed: number; closed: boolean } | { e: 'burst'; bed: number; volume: number } | { e: 'freeze' } | { e: 'cork' }
  | { e: 'wave'; n: number } | { e: 'boss'; enemy: Enemy } | { e: 'offer' } | { e: 'card'; card: CardKind } | { e: 'pickup'; kind: Drop['kind']; x: number; y: number } | { e: 'pop'; captain: CaptainKind; x: number; y: number; r: number } | { e: 'splash'; x: number; y: number }
  | { e: 'supply'; kind: SupplyKind; x: number; y: number } | { e: 'trap'; kind: TrapKind; x: number; y: number; sprung: boolean } | { e: 'seal'; at: Pt[] } | { e: 'tide'; up: boolean } | { e: 'rudder'; open: boolean } | { e: 'unlock'; pad: number } | { e: 'ringMove'; ring: 0 | 1 | 2 } | { e: 'fill' /* the scale is struck in balance */; x: number; y: number } | { e: 'bolt'; valve: number } | { e: 'rogue' /* Sui Legend's wave */; x: number; y: number; r: number } | { e: 'swap'; a: Pt; b: Pt }
  | { e: 'dry'; bed: number } | { e: 'nope'; why: 'shards' | 'busy' | 'wrongPad' | 'cooling' | 'locked' } | { e: 'won' | 'lost' };
export type Command =
  | { c: 'build'; pad: number; kind: TowerKind } | { c: 'upgrade'; tower: number; final?: 1 | 2 } | { c: 'sell'; tower: number } | { c: 'slot'; tower: number; yeti: number /* index in crew */ } | { c: 'tapTower'; tower: number } /* lets a vault go, thaws a frozen machine */
  | { c: 'valve'; valve: number } | { c: 'weir'; weir: number } | { c: 'twist'; spot: number } /* taps this level's own thing */ | { c: 'move'; x: number; y: number } | { c: 'pop' } | { c: 'card'; pick: 0 | 1 | 2 } | { c: 'pickup'; drop: number }
  | { c: 'supply'; kind: SupplyKind; bed?: number; at?: number /* channel and cell, for a gate */; tower?: number /* for a copy */; x?: number; y?: number } | { c: 'trap'; kind: TrapKind; x: number; y: number } | { c: 'next' }
  | { c: 'play' } | { c: 'learn' } /* open the practice */ | { c: 'skip' } /* leave it, at any point or at its end */ | { c: 'again' } | { c: 'watch'; what: 'last' | 'daily' | 'rival' } | { c: 'share'; how?: 'x' /* opens a post on X, written and ready */ | 'picture' /* the postcard, to share or save */; said: (word: string) => void } | { c: 'tour' } /* opens everything to look around, or closes it again */ | { c: 'pause' } | { c: 'speed' } | { c: 'sound' } | { c: 'go'; to: Screen } | { c: 'level'; id: LevelId; mode?: Mode } | { c: 'captain'; kind: CaptainKind } | { c: 'crew'; ids: number[] } | { c: 'raise'; what: BuildingKind } | { c: 'mix'; tune: TuneKind } | { c: 'wear'; good: GoodKind } | { c: 'wallet'; name?: string /* which one, when shell.wallets has several */ } /* connect or leave */ | { c: 'buy'; good: GoodKind } | { c: 'cheer'; yeti: number /* a tip in $LOFI for a yeti */ } | { c: 'empty'; yeti: number /* takes what is in the jar of a yeti this wallet holds */ } | { c: 'trial' } /* make the free test wallet */ | { c: 'spring'; do: 'park' | 'take'; amount: number } | { c: 'spring'; do: 'send' /* the interest, to the wells and the yeti */ | 'release' /* DeepBook's own key, back to the wallet */ } | { c: 'spring'; do: 'yeti'; yeti: number } | { c: 'post' } /* today's best score, onto the board */ | { c: 'top'; run: string } /* watch a run from the board */ | { c: 'friend'; code?: string /* join this one; without it, start one */ } /* these go to the shell, not the rules */;

/** What src/view must export. The game calls `frame` once per screen refresh; `blend` is 0..1 between the last two steps.
 *  `prev` and `now` are separate snapshots, safe to keep until the next call. Things keep their id, so match by id. Each event is handed over exactly once, in the frame after it happened. */
export interface View {
  start(host: HTMLElement, layout: Layout, prices: Prices, send: (c: Command) => void): Promise<void>;
  frame(prev: GameState, now: GameState, events: GameEvent[], blend: number, dt: number): void;
  resize(): void; destroy(): void;
  /** The window has room for the dam lying down but shows it upright, or the other way round. */ turned(): boolean;
  /** Everything the title doesn't show. Fights and places wait for it. */ rest(): Promise<unknown>;
  /** A picture of the fight that just ended, for sending: PNG, no larger than 1200 by 1500. */ postcard?(now: GameState): Promise<Blob>;
  /** Fetches a level's pictures ahead of time, so its start is quick. */ warm(layout: Layout): Promise<unknown>;
}
export interface Prices { build: Record<TowerKind, number>; upgrade: Record<TowerKind, [number, number]>; final: Record<TowerKind, [number, number]>; supply: Record<SupplyKind, number>; trap: Record<TrapKind, number>; village: Record<BuildingKind, [number, number, number]> }
