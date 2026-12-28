import type { Traits } from '../shared/seam.ts';

/** What a machine's yeti does on every n-th shot. */
export type Trick = 'frost' /* cold breath down a whole line */ | 'pierce' /* a hard line that ignores steam */ | 'big' | 'twice' | 'second' /* another yeti too */ | 'push' | 'back' /* one yeti, a long way down */ | 'stall' | 'slow' | 'open' /* soaks through a Boil-Over's steam */ | 'ripple' /* everyone in reach, a little */ | 'puddle' | 'ice';
/** Whom it cools better. */
export type Foe = 'wet' | 'boss' | 'heavy' | 'fresh' | 'stopped' | 'hot';
/** When it works faster. */
export type Moment = 'valve' /* just after you turn it */ | 'danger' /* someone is near the well */ | 'low' /* the well is under half */ | 'boss';
/** What a yeti working inside a machine changes about it. Every number is a multiplier unless it says otherwise. */
export interface Ops {
  force: number; pace: number; range: number; wide: number; shove: number; price: number /* of upgrades, for it and its neighbours */; near: number /* pace of neighbours */;
  spring: number /* water it pours into the channel */; dry: number /* water it carries itself, 0 to 1 */; rain: number /* cooling a second on the road beside it */; skim: number /* chance of an extra shard */;
  clear: boolean /* steam can't blind it */; warm: boolean /* works through a freeze */; swift: boolean /* never misses runners */; high: boolean /* sees further from the upper terraces */; tax: boolean; gate: boolean /* brings a spare gate each wave */; grows: boolean;
  every: [number, Trick][]; vs: Partial<Record<Foe, number>>; when: Partial<Record<Moment, number>>;
}
type Part = { [K in keyof Ops]?: Ops[K] }; type Power = [words: string, does: Part]; type Slot = 'eyes' | 'mouth' | 'head' | 'fur' | 'clothes' | 'aura';
const same = (names: string[], power: Power) => Object.fromEntries(names.map(n => [n, power]));

/** Every trait of the 5,555 yetis, spelled as on Sui. Mouths come in three colours, so only the shape counts. */
export const POWERS: Record<Slot, Record<string, Power>> = {
  eyes: {
    Normal: ['Every fourth shot hits harder', { every: [[4, 'big']] }], Squinting: ['Sees a little further', { range: 1.14 }], 'Money Signs': ['Finds extra shards', { skim: .2 }],
    'Ice Laser': ['Every fifth shot freezes a line', { every: [[5, 'frost']] }], 'Green Laser': ['Every fifth shot cuts through steam', { every: [[5, 'pierce']] }], 'Blank White': ["Steam can't blind it", { clear: true, range: 1.08 }],
    'Eye Patch': ['Every third shot catches a second yeti', { every: [[3, 'second']] }], Crossed: ['Every third shot goes off sideways too', { every: [[3, 'second']], force: 1.04 }], Bloodshot: ['Works faster when the well is in danger', { when: { danger: 1.4 } }],
    'Cyclops Glasses': ['Every sixth shot shoves the crowd', { every: [[6, 'push']] }], 'Third eye': ['Hits the hottest hardest', { vs: { hot: 1.3 } }],
    ...same(['Snow Goggles', 'Lofi Snow Goggles', 'Clout Goggles'], ["Steam can't blind it", { clear: true, force: 1.08 }]), ...same(['SMPTE Color Bar', 'Matrix Code'], ['Every sixth shot stops a yeti in its tracks', { every: [[6, 'stall']] }]),
    ...same(['Cosmic', 'Mandala'], ['Every fourth shot leaves a puddle', { every: [[4, 'puddle']] }]), ...same(['DBZ Scouter', 'Sharingan'], ['Hits the hottest hardest', { vs: { hot: 1.3 } }]),
  },
  mouth: {
    'Mouth Closed': ['Every fifth shot cools all in reach', { every: [[5, 'ripple']] }], Smile: ['Every fifth shot cools all in reach', { every: [[5, 'ripple']] }], Smirk: ['Every fifth shot is a full bucket', { every: [[5, 'twice']] }], Frown: ['Every fifth shot is a full bucket', { every: [[5, 'twice']] }],
    Yelling: ['Its shout pushes yetis back', { every: [[5, 'push']] }], 'Ice In My Veins': ['Every fourth shot hits twice', { every: [[4, 'twice']] }], Cigar: ['Its smoke slows yetis', { every: [[4, 'slow']] }], 'Ice Breath': ['Its breath slows and cools', { every: [[5, 'frost']] }],
    'Bone Mouth': ['Every fourth shot opens a Boil-Over', { every: [[4, 'open']] }], Grillz: ['Its grin stops runners', { every: [[5, 'stall']] }], 'Fish Mouth': ['Spits at a second yeti', { every: [[3, 'second']] }], Zipper: ['Holds back, then lets go at once', { force: 3.2, pace: 1 / 3 }],
  },
  head: {
    None: ['Pours fresh water into the channel', { spring: 1 }], 'Lofi Plushie Hat': ['Every fourth shot cools all in reach', { every: [[4, 'ripple']] }], Halo: ["Steam can't blind it", { clear: true, near: 1.05 }], 'Viking Helmet': ['Hits big yetis harder', { vs: { heavy: 1.25 } }],
    'Cowboy Hat': ['Its first splash on a yeti counts double', { vs: { fresh: 2 } }], Crown: ['Bosses pay it shards', { tax: true }], Fishbowl: ['Brings its own water', { dry: .7 }], 'Storm Cloud': ['Rains on the road beside it', { rain: 7, wide: 1.5 }],
    'Make Crypto Great Again Hat': ['Works faster when the well is low', { when: { low: 1.45 } }], 'Spinner Hat': ['Every sixth shot blows yetis back', { every: [[6, 'push']] }], 'Satallite Dish': ['Reaches much further', { range: 1.25 }], 'Arrow Head': ['Never misses a runner', { swift: true, force: 1.06 }],
    Mushrooms: ['Every fourth shot slows', { every: [[4, 'slow']] }], Headphones: ['Works to the beat, faster', { pace: 1.14 }],
    ...same(['Gray Yin And Yang Bandana', 'Red Yin And Yang Bandana', 'Tie Dye Bandana', 'Blue Headband (SUI OG)'], ['Works faster after you turn the valve', { when: { valve: 1.45 } }]), ...same(['Lofi Bucket Hat', 'Cheetah Bucket Hat', 'Snakeskin Bucket Hat', 'Russian Toboggan'], ['Keeps going on a dry channel', { dry: .45 }]),
    ...same(['Hanya Mask', 'MF Doom Mask', 'Obito Mask'], ['Scares a yeti down the stairs', { every: [[9, 'back']] }]),
  },
  fur: {
    Blue: ['Hits wet yetis harder', { vs: { wet: 1.2 } }], 'Light Purple': ['Hits wet yetis harder', { vs: { wet: 1.2 } }], Ice: ['Its water pushes harder', { shove: 1.6 }], Water: ['Every third shot leaves a puddle', { every: [[3, 'puddle']] }],
    RGB: ['Slows, then pushes, then cuts', { every: [[4, 'slow'], [5, 'push'], [7, 'pierce']] }], 'Tie Dye': ['Slows, then pushes, then cuts', { every: [[4, 'slow'], [5, 'push'], [7, 'pierce']] }], 'Circuit Board': ['Every third shot jumps to a second yeti', { every: [[3, 'second']] }], 'Cave Painting': ['Hits big yetis harder', { vs: { heavy: 1.2 } }],
    Emerald: ['Upgrades cost less here', { price: .85 }], 'BAYC Gold': ['Upgrades cost less here', { price: .85 }], 'Super Saiyan 4': ['Works much faster against a boss', { when: { boss: 1.4 } }], 'Cosmic Outline': ['Every third shot hits twice', { every: [[3, 'twice']] }],
    ...same(['White', 'Gray', 'Beige'], ['Strong arms', { force: 1.07 }]), ...same(['Pink', 'Orange', 'Fuscia'], ['Quick hands', { pace: 1.08 }]),
  },
  clothes: {
    None: ['Pours fresh water into the channel', { spring: 1, pace: 1.15 }], 'Lab Coat': ['Machines beside it work faster', { near: 1.12 }], 'Lofi Snowboard': ['Its water sends yetis sliding', { shove: 2 }], 'Walrus Protocol Shirt': ['Stores water for dry spells', { dry: .5 }],
    ...same(['Fanny PacK', 'Caveman Overall'], ['Brings a spare gate every wave', { gate: true }]), ...same(['Vintage 80s Snow Suit', 'I Love Greenland Shirt', 'Lofi Hoodie'], ['Works through a freeze', { warm: true, pace: 1.06 }]), ...same(['Hawaiian Shirt', 'Sui Basketball Jersey'], ['Splashes wider', { wide: 1.25 }]),
    ...same(['Binance Shirt', 'Trump Iconic Suit', 'Penrose Triangle Gold Chain', 'DMC Chain'], ['Finds extra shards', { skim: .25 }]), ...same(['Army Uniform', 'Prison Jumpsuit'], ['Hits stopped yetis harder', { vs: { stopped: 1.4 } }]),
    ...same(['Tribal Bone Necklace', 'Demon Slayer Robe', 'Akatsuki Cloak'], ['Hits bosses harder', { vs: { boss: 1.35 } }]), ...same(['Monkey Suit', 'Astronaut Suit'], ['Reaches further from the upper terraces', { high: true }]),
  },
  aura: {
    None: ['Pours fresh water into the channel', { spring: 1 }], 'Power Portal': ['Now and then sends a yeti back down', { every: [[10, 'back']] }], 'Blue Flames': ['Chills whoever walks past', { rain: 6 }], 'Aurora Borealis': ['Machines beside it work faster', { near: 1.15 }], 'Mystic Scroll': ['Upgrades cost less here and beside it', { price: .9 }],
    'Floating Orbs': ['Every other shot catches a second yeti', { every: [[2, 'second']], force: .92 }], 'Green Candle Sticks': ['Grows stronger every wave nobody gets through', { grows: true }], 'Frozen Mandala': ['Every fourth shot ices the road', { every: [[4, 'ice']] }],
    ...same(['Om Symbols', 'Enlightenment Aura'], ['Every fifth shot slows', { every: [[5, 'slow']] }]),
  },
};
const SLOTS: Slot[] = ['head', 'eyes', 'clothes', 'aura', 'mouth', 'fur'];
const shape = (slot: Slot, y: Traits) => slot === 'mouth' ? y.mouth.replace(/^(Blue|Pink|Purple) /, '') : y[slot];
/** What to tell the player about a yeti, the most telling trait first. */
export function powersOf(y: Traits): { slot: Slot; trait: string; words: string }[] {
  if (y.head === 'None' && y.clothes === 'None' && y.aura === 'None') return [{ slot: 'head', trait: 'None', words: 'A living spring: feeds the channel and never runs dry' }, ...told(y).filter(p => p.trait !== 'None')]; return told(y); }
const told = (y: Traits) => SLOTS.flatMap(slot => { const trait = shape(slot, y), p = POWERS[slot][trait]; return p ? [{ slot, trait, words: p[0] }] : []; }).filter((p, i, all) => all.findIndex(q => q.words === p.words) === i);

export function opsOf(y: Traits | null): Ops {
  const o: Ops = { force: 1, pace: 1, range: 1, wide: 1, shove: 1, price: 1, near: 1, spring: 0, dry: 0, rain: 0, skim: 0, clear: false, warm: false, swift: false, high: false, tax: false, gate: false, grows: false, every: [], vs: {}, when: {} }; if (!y) return o;
  for (const slot of SLOTS) { const p = POWERS[slot][shape(slot, y)]?.[1]; if (!p) continue;
    for (const k of ['force', 'pace', 'range', 'wide', 'shove', 'price', 'near'] as const) o[k] *= p[k] ?? 1; for (const k of ['spring', 'rain', 'skim'] as const) o[k] += p[k] ?? 0; o.dry = Math.max(o.dry, p.dry ?? 0);
    for (const k of ['clear', 'warm', 'swift', 'high', 'tax', 'gate', 'grows'] as const) o[k] ||= p[k] ?? false; o.every.push(...p.every ?? []);
    for (const [k, v] of Object.entries(p.vs ?? {}) as [Foe, number][]) o.vs[k] = (o.vs[k] ?? 1) * v; for (const [k, v] of Object.entries(p.when ?? {}) as [Moment, number][]) o.when[k] = (o.when[k] ?? 1) * v; }
  if (o.spring === 3) o.dry = Math.max(o.dry, .6); return o;
}
