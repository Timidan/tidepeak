import { CELLS, GROUND, STEP, type BossKind, type Captain, type CaptainKind, type CardKind, type Command, type Enemy, type EnemyKind, type GameEvent, type GameState, type Helper, type Layout, type Link, type Patch, type Pt, type Shot, type Tower, type TowerKind, type Traits, type Trap } from '../shared/seam.ts';
import { runClimbers, spawn } from './climbers.ts';
import { ENEMIES, PRICES, RANGE, tougher, type Climb } from './data.ts';
import { HOME, runCaptain, runHelpers, runTraps, useSupply, useTrap } from './folk.ts';
import { Line, far } from './line.ts';
import { letGo, runMachines, runShots } from './machines.ts';
import { opsOf, type Ops } from './powers.ts';
import { runTwist, startTwist, tapTwist } from './twists.ts';
import { Channel, cellAt, trunk } from './water.ts';

/** A climber as the rules know it. The times are in seconds and run down to 0. */
export interface Climber extends Enemy {
  rung: number /* a bell still sounds in it: it soaks up more */; shake: number /* before it may boil or glint again */; snow: number /* covered: more snow on top mostly slides off */; grit: number /* can't be stunned again until this runs out */;
  gait: number /* its own pace */; lane: number /* how far off the middle of the road it walks */; slide: number /* speed downhill after a push, dying away */;
  down: number /* a flyer pulled to the ground */; shown: number /* a hidden one found */; calm: number /* can't be heated again */; stay: number /* held by a helper, tea, rice or a rope */; haul: number /* the place along the road it is dragged to, -1 for none */;
  chill: number /* cold air slows it a little */; clock: number /* a boss's next trick */; count: number /* hits on a bubble or a fold */; traps: number[] /* those it already stepped on */; base: number /* heat it set out with */; saved: boolean /* a boss's second wind is spent */;
}
export interface Machine extends Tower {
  road: number; bed: number; cell: number; roadX: number; roadY: number; shots: number; pulse: number; earn: number; ops: Ops;
  warmth: number /* seconds beside a furnace */; thaw: number /* before ice melts by itself */; drowned: boolean; pour: number /* water a vault still has to let out */; tied: number[] /* climbers on a prism's ropes */; echo: number /* before a bell's echo */; choir: number /* force from a glacier choir */;
}
export interface Flying extends Shot { left: number; total: number; from: [number, number]; target: number; amount: number; r: number; knock: number; ice: boolean; hops: number; hit: number[]; ops?: Ops }
export interface Walker extends Helper { road: number; pos: number; post: number /* where on the road it stands */; hold: number[] /* climbers in its arms */; wait: number; to: Pt | null; left: number /* seconds or people before it leaves, 0 for a resident */; force: number }
interface Ford { road: number; bed: number; at: number /* along the road */; cell: number; x: number; y: number }
export type Cooling = Shot['kind'] | 'flood' | 'ford' | 'air' | 'pop';
export type Player = 0 | 1;
export interface Setup {
  layout: Layout; climb: Climb; crew: Traits[]; crowd: Traits[]; rare?: Traits /* the one-of-a-kind guest who walks up in the third wave */; bosses: Partial<Record<BossKind, Traits>>; seed: number;
  machines?: TowerKind[] /* what the player has earned; without it, what the climb names */; captain?: CaptainKind; mate?: CaptainKind /* a friend's captain */; cards?: CardKind[]; lives?: number /* carried over from the fight before */; sight?: number /* waves seen beyond the next one */;
}
export interface Snare extends Trap { cell: number; pos: number; wait: number }
type Rules = Omit<GameState, 'water' | 'enemies' | 'towers' | 'shots' | 'shell' | 'helpers' | 'links' | 'traps'>;

export const SETTLE = .84; // how much of a push is left after each step
const FLOOD = 3.4;

/** The whole game in fixed steps. Same setup and same commands at the same steps always give the same game, so a run can be replayed and checked. */
export class Sim {
  steps = 0; guest = false /* the rare one has come */; events: GameEvent[] = []; readonly log: [number, Command, Player][] = []; readonly setup: Setup;
  readonly roads: Line[]; readonly beds: Line[]; readonly fords: Ford[] = []; readonly weirCells: number[]; /** the channel each channel drinks from, -1 for the trunk */ readonly source: number[]; readonly channels: Channel[]; readonly cells: Pt[][] /* the middle of every cell of every channel */;
  s: Rules; enemies: Climber[] = []; towers: Machine[] = []; shots: Flying[] = []; helpers: Walker[] = []; traps: Snare[] = []; links: (Link & { left: number })[] = [];
  trunk = trunk(); frozen = 0; vents: { bed: number; cell: number; wait: number }[] = []; smashed = new Set<number>(); open = 0 /* seconds every channel runs whatever the valves say */; tea = 0 /* seconds of raining tea */;
  turned = -9 /* when a valve last moved */; clean = 0 /* waves in a row nobody got through */; leaked = false; cooledCount = 0; ids = 1;
  goals: Pt[]; rests = [0, 0]; paces = [0, 0] /* a captain gets going and slows down */;
  private debt = 0 /* parts of a life */; private queue: { at: number; kind: EnemyKind; way: number }[] = []; private waveTime = 0; private rng: number; private dropTimer = 14; private floats = new Map<number, number>();

  constructor(setup: Setup) {
    const { layout: L, climb } = this.setup = setup; this.rng = setup.seed >>> 0;
    this.roads = L.roads.map(r => new Line(r)); this.beds = L.channels.map(c => new Line(c));
    this.weirCells = L.weirs.map(w => cellAt(this.beds[w.bed].near(...w.at).t)); this.channels = L.channels.map((_, i) => new Channel(this.weirCells.filter((_, k) => L.weirs[k].bed === i)));
    this.cells = this.beds.map(b => Array.from({ length: CELLS }, (_, c) => b.at((c + .5) / CELLS)));
    this.source = L.channels.map((_, i) => L.valves.find(v => v.to.includes(i))!.from);
    for (const [bed, line] of this.beds.entries()) for (const [road, path] of this.roads.entries()) { if (L.over.some(([r, c]) => r === road && c === bed)) continue; // where water runs across a road
      for (let c = 0, inside = false, best = { d: 99, at: 0, cell: 0 }; c <= CELLS; c++) { const p = line.at((c + .5) / CELLS), n = path.near(...p), hit = c < CELLS && n.d < 58;
        if (hit) { if (!inside || n.d < best.d) best = { d: n.d, at: n.t, cell: c }; inside = true; }
        else if (inside) { const [x, y] = path.at(best.at); this.fords.push({ road, bed, at: best.at, cell: best.cell, x, y }); inside = false; } } }
    const home: Pt = [L.valves[0].at[0], L.valves[0].at[1] + HOME], stand = (kind: CaptainKind, x: number): Captain => ({ kind, x, y: home[1], face: 1, act: 'idle', at: 0, pop: .5 }), lives = setup.lives ?? 20;
    this.goals = [[...home], [home[0] + 110, home[1]]];
    this.s = { t: 0, phase: 'calm', wave: 0, waves: climb.endless ? 0 : climb.waves.length, countdown: 14, lives, maxLives: 20, shards: climb.shards, score: 0, valves: L.valves.map(v => ({ to: v.to[0], ready: 0 })), weirs: L.weirs.map(() => ({ closed: false, ready: 0 })), machines: setup.machines ?? climb.machines, twist: startTwist(L),
      patches: [], drops: [], soaking: [], captain: stand(setup.captain ?? 'lofi', home[0]), mate: setup.mate ? stand(setup.mate, home[0] + 110) : null, cards: [...setup.cards ?? []], offer: [], crew: setup.crew, supply: { portableWeir: 1 }, surge: 0, pressure: 1, cork: 0,
      portable: [], plugs: [], coming: [], later: [], beat: 0 };
    this.plan(0); for (let i = 0; i < 200; i++) this.flow(1);
  }

  /** What the view may see: a copy that never changes afterwards. */
  look(): Omit<GameState, 'shell'> {
    const plain = <T extends object>(o: T): T => ({ ...o }), s = this.s;
    return { ...s, valves: s.valves.map(plain), weirs: s.weirs.map(plain), helpers: this.helpers.map(plain), traps: this.traps.map(plain), links: this.links.map(plain), twist: structuredClone(s.twist), patches: s.patches.map(plain), drops: s.drops.map(plain), soaking: [...s.soaking], captain: { ...s.captain }, mate: s.mate && { ...s.mate }, cards: [...s.cards], offer: [...s.offer], supply: { ...s.supply },
      portable: s.portable.map(plain), plugs: s.plugs.map(plain), coming: s.coming.map(c => [...c]), later: s.later, enemies: this.enemies.map(plain), towers: this.towers.map(plain), shots: this.shots.map(plain),
      water: { trunk: this.trunk.slice(), beds: this.channels.map(c => c.v.slice()), cold: this.channels.map(c => c.cold.slice()), frozen: this.frozen } };
  }
  /** A short fingerprint of everything that matters, to compare two runs. */
  mark(): string { const s = this.s; let h = 2166136261; const add = (n: number) => { h = Math.imul(h ^ Math.round(n * 1000), 16777619); };
    for (const n of [s.wave, s.lives, s.shards, this.cooledCount, this.rng, s.captain.x, s.captain.y, ...this.enemies.flatMap(e => [e.id, e.pos, e.heat]), ...this.towers.flatMap(t => [t.pad, t.level, t.final, t.cooldown]), ...this.channels.flatMap(c => [...c.v])]) add(n);
    for (const n of [...this.helpers.flatMap(w => [w.id, w.pos, w.health]), ...this.traps.flatMap(t => [t.id, t.left]), ...this.towers.flatMap(t => t.store || t.iced || t.hot ? [t.store, t.iced, t.hot] : [])]) add(n); return (h >>> 0).toString(16); }
  get cooled() { return this.cooledCount; }

  rand() { let t = this.rng = this.rng + 0x6d2b79f5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  has(card: CardKind) { return this.s.cards.includes(card); }
  private wave(n: number) { const { climb } = this.setup; return climb.waves[n] ?? climb.endless?.(n + 1, this.setup.layout.ways.length, this.setup.seed) ?? []; }
  private plan(n: number) { this.s.coming = this.setup.layout.ways.map(() => []); for (const [kind, many, way] of this.wave(n)) for (let i = 0; i < many; i++) this.s.coming[way].push(kind);
    this.s.later = Array.from({ length: this.setup.sight ?? 0 }, (_, i) => { const all = new Map<EnemyKind, number>(); for (const [kind, many] of this.wave(n + 1 + i)) all.set(kind, (all.get(kind) ?? 0) + many); return [...all]; }).filter(w => w.length); }
  nope(why: 'shards' | 'busy' | 'wrongPad' | 'cooling' | 'locked') { this.events.push({ e: 'nope', why }); }
  pay(n: number) { if (this.s.shards < n) { this.nope('shards'); return false; } this.s.shards -= n; return true; }

  step(commands: (Command | [Command, Player])[] = []) {
    this.events = []; const s = this.s; if (s.phase === 'won' || s.phase === 'lost') return;
    for (const one of commands) { const [c, who] = Array.isArray(one) ? one : [one, 0 as Player]; this.log.push([this.steps, c, who]); this.obey(c, who); }
    this.steps++; if (s.phase === 'cards') return; // the world waits while the player reads the cards
    s.t += STEP; s.beat += STEP * 85 / 60;
    for (const v of [...s.valves, ...s.weirs]) v.ready = Math.max(0, v.ready - STEP);
    for (const l of this.links) l.left -= STEP; this.links = this.links.filter(l => l.left > 0);
    this.runWaves(); runTwist(this); this.runWater(); runTraps(this); runClimbers(this); runMachines(this); runShots(this); runHelpers(this); runCaptain(this, s.captain, 0); if (s.mate) runCaptain(this, s.mate, 1); this.runSmall();
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; this.events.push({ e: 'lost' }); }
  }

  private obey(c: Command, who: Player) {
    const s = this.s, L = this.setup.layout;
    if (s.phase === 'cards') { if (c.c === 'card' && s.offer[c.pick]) { const card = s.offer[c.pick]; s.cards.push(card); s.offer = []; s.phase = 'calm'; this.events.push({ e: 'card', card }); } return; }
    if (c.c === 'build') { const pad = L.pads[c.pad]; if (!pad || !PRICES.build[c.kind] || this.towers.some(t => t.pad === c.pad) || this.smashed.has(c.pad)) return this.nope('busy'); if (!s.machines.includes(c.kind) || this.shut(c.pad)) return this.nope('locked'); if ((pad.kind === 'water') !== (c.kind === 'wheel' || c.kind === 'vault')) return this.nope('wrongPad'); if (!this.pay(PRICES.build[c.kind])) return;
      const [x, y] = pad.at, road = this.roads[pad.road].at(this.roads[pad.road].near(x, y).t);
      this.towers.push({ id: this.ids++, pad: c.pad, kind: c.kind, level: 1, final: 0, x, y, aim: x < road[0] ? 0 : Math.PI, power: 0, cooldown: .4, range: RANGE[c.kind], yeti: null, blinded: 0, cheaper: 1, hot: 0, iced: 0, store: 0, copy: 0, beat: false, road: pad.road, bed: pad.bed, cell: cellAt(this.beds[pad.bed].near(x, y).t), roadX: road[0], roadY: road[1], shots: 0, pulse: 0, earn: 0, ops: opsOf(null),
        warmth: 0, thaw: 0, drowned: false, pour: 0, tied: [], echo: 0, choir: 1 });
      this.events.push({ e: 'build', tower: this.ids - 1, x, y }); }
    else if (c.c === 'upgrade') { const t = this.towers.find(t => t.id === c.tower); if (!t || t.final || t.copy) return this.nope('busy');
      if (t.level < 3) { if (!this.pay(this.price(t, PRICES.upgrade[t.kind][t.level - 1]))) return; t.level = (t.level + 1) as 2 | 3; } else { if (c.final !== 1 && c.final !== 2) return; if (!this.pay(this.price(t, PRICES.final[t.kind][c.final - 1]))) return; t.final = c.final; }
      t.range = this.reach(t); this.events.push({ e: 'upgrade', tower: t.id, x: t.x, y: t.y }); }
    else if (c.c === 'sell') { const t = this.towers.find(t => t.id === c.tower); if (!t || t.copy) return; s.shards += this.worth(t); this.remove(t); this.events.push({ e: 'sell', tower: t.id, x: t.x, y: t.y }); }
    else if (c.c === 'slot') { const t = this.towers.find(t => t.id === c.tower), y = s.crew[c.yeti]; if (!t || !y || t.copy) return; const had = this.towers.find(o => o.yeti === y);
      if (had) { had.yeti = null; had.ops = opsOf(null); had.range = this.reach(had); if (had === t) return; } t.yeti = y; t.ops = opsOf(y); t.shots = 0; t.range = this.reach(t); this.events.push({ e: 'slot', tower: t.id, x: t.x, y: t.y }); }
    else if (c.c === 'tapTower') { const t = this.towers.find(t => t.id === c.tower); if (!t) return; if (t.iced > 0) { t.iced--; this.events.push({ e: t.iced ? 'crack' : 'thaw', x: t.x, y: t.y }); } else letGo(this, t); }
    else if (c.c === 'valve') { if (!s.valves[c.valve]) return; if (s.valves[c.valve].ready > 0) return this.nope('cooling'); this.turn(c.valve); if (this.has('flashFreeze')) this.freeze(); }
    else if (c.c === 'weir') { const w = s.weirs[c.weir]; if (!w) return; if (w.ready > 0) return this.nope('cooling'); const cell = this.weirCells[c.weir], bed = L.weirs[c.weir].bed; w.closed = !w.closed; w.ready = 1.2;
      this.events.push({ e: 'weir', weir: c.weir, bed, closed: w.closed }); if (w.closed) this.channels[bed].shut.add(cell); else this.burst(bed, cell); }
    else if (c.c === 'supply') useSupply(this, c, who); else if (c.c === 'trap') useTrap(this, c); else if (c.c === 'twist') tapTwist(this, c.spot);
    else if (c.c === 'move') { const x = Math.min(1060, Math.max(20, +c.x || 0)), y = Math.min(2140, Math.max(440, +c.y || 0)); this.goals[who] = [x, y]; }
    else if (c.c === 'pop') { const l = who ? s.mate : s.captain; if (!l) return; if (l.pop < 1) return this.nope('cooling'); l.pop = 0; l.act = 'pop'; l.at = 0; }
    else if (c.c === 'pickup') { const i = s.drops.findIndex(d => d.id === c.drop); if (i < 0) return; const d = s.drops.splice(i, 1)[0]; this.events.push({ e: 'pickup', kind: d.kind, x: d.x, y: d.y });
      if (d.kind === 'drop') s.surge = 6; else for (const e of this.enemies) { this.cool(e, e.heat * (e.boss ? .06 : .25), 'pulse'); if (this.flies(e)) this.ground(e, 5); } }
    else if (c.c === 'next' && s.phase === 'calm' && (!s.waves || s.wave < s.waves)) { s.shards += Math.floor(Math.max(0, s.countdown) * 2); s.countdown = 0; }
  }
  /** Turns a valve to its other channel. */
  turn(valve: number) { const v = this.s.valves[valve], { to } = this.setup.layout.valves[valve]; v.to = to[v.to === to[0] ? 1 : 0]; v.ready = 3; this.turned = this.s.t; this.events.push({ e: 'valve', valve, bed: v.to }); }
  shut(pad: number) { const w = this.s.twist; return w.k === 'cistern' && w.locks.some(l => l.pad === pad && !l.open); }
  remove(t: Machine) { this.towers.splice(this.towers.indexOf(t), 1); for (const w of this.helpers) if (w.tower === t.id && !w.left) this.release(w); this.helpers = this.helpers.filter(w => w.tower !== t.id || w.left); }
  release(w: Walker) { for (const id of w.hold) { const e = this.enemies.find(e => e.id === id); if (e) e.stay = 0; } w.hold = []; }
  worth(t: Tower) { const u = PRICES.upgrade[t.kind]; return Math.floor(.7 * (PRICES.build[t.kind] + (t.level > 1 ? u[0] : 0) + (t.level > 2 ? u[1] : 0) + (t.final ? PRICES.final[t.kind][t.final - 1] : 0))); }
  reach(t: Machine) { return (RANGE[t.kind] + (t.level - 1) * 25 + (t.final ? 30 : 0)) * t.ops.range * (t.ops.high && t.y < 1100 ? 1.25 : 1); }
  price(t: Machine, n: number) { return Math.round(n * Math.min(t.ops.price, ...this.towers.filter(q => q !== t && q.yeti?.aura === 'Mystic Scroll' && far(q.x, q.y, t.x, t.y) < 330).map(() => .9))); }

  private runWaves() {
    const s = this.s, { climb } = this.setup;
    if (s.phase === 'calm') { if (!climb.held && (s.wave > 0 || this.towers.length)) s.countdown -= STEP; if (s.countdown > 0 || (s.waves && s.wave >= s.waves)) return;
      this.waveTime = 0; this.queue = this.wave(s.wave).flatMap(([kind, n, way, gap, first]) => Array.from({ length: n }, (_, i) => ({ at: first + (i + (i ? (this.rand() - .5) * .6 : 0)) * gap, kind, way }))).sort((a, b) => a.at - b.at); s.wave++; s.phase = 'wave'; s.countdown = 0; if (s.wave > 1) this.clean = this.leaked ? 0 : this.clean + 1; this.leaked = false; if ((s.supply.portableWeir ?? 0) < 3 && this.towers.some(t => t.ops.gate)) s.supply.portableWeir = (s.supply.portableWeir ?? 0) + 1; this.events.push({ e: 'wave', n: s.wave }); }
    if (s.phase !== 'wave') return;
    this.waveTime += STEP;
    while (this.queue.length && this.queue[0].at <= this.waveTime) { const { kind, way } = this.queue.shift()!, c = s.coming[way]; c.splice(c.indexOf(kind), 1); spawn(this, kind, this.setup.layout.ways[way][0]); }
    if (this.queue.length || this.enemies.length) return;
    s.shards += 20 + 4 * s.wave;
    if (s.waves && s.wave >= s.waves) { s.phase = 'won'; s.score += s.lives * 100; this.events.push({ e: 'won' }); return; }
    s.phase = 'calm'; s.countdown = 10; this.plan(s.wave);
    if (s.wave === climb.cork) { s.pressure = 2; s.cork = 1; this.events.push({ e: 'cork' }); }
    if (climb.cardsAfter.includes(s.wave) || (climb.endless && s.wave % 3 === 0)) { const left = climb.cards.filter(c => !s.cards.includes(c) && this.useful(c)); for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; } s.offer = left.slice(0, 3); if (s.offer.length) { s.phase = 'cards'; this.events.push({ e: 'offer' }); } }
  }
  /** A card is offered only when the player owns the machine it changes. */
  private useful(c: CardKind) { const needs: Partial<Record<CardKind, TowerKind>> = { tuskBowling: 'bathhouse', kettleShrapnel: 'kettle', bassQuake: 'organ', upwardSiphon: 'siphon', mirrorPuddles: 'mortar', walrusOverflow: 'vault', cetusUndertow: 'harpoon', chillEcho: 'bell' }, k = needs[c]; return !k || this.s.machines.includes(k); }

  private runWater() {
    const s = this.s; s.surge = Math.max(0, s.surge - STEP); this.open = Math.max(0, this.open - STEP);
    if (this.frozen > 0) { this.frozen = Math.max(0, this.frozen - STEP); return; }
    const supply = s.pressure * (s.surge > 0 ? 2 : 1); for (let i = 0; i < this.trunk.length; i++) this.trunk[i] += (Math.sqrt(supply) * 1.1 - .1 - this.trunk[i]) * .2;
    for (const t of this.towers) { const ch = this.channels[t.bed]; if (t.kind === 'wheel' && t.final === 1 && t.power > .2) ch.add(2, .12); if (t.ops.spring) ch.add(Math.max(1, t.cell - 2), .055 * t.ops.spring); }
    this.flow(supply);
    for (const p of s.portable) if ((p.left -= STEP) <= 0) this.burst(p.bed, p.cell); s.portable = s.portable.filter(p => p.left > 0);
    for (const p of s.plugs) { p.left -= STEP; const ch = this.channels[p.bed]; if (p.left <= 0 || ch.v[p.cell - 1] > 2.4 || ch.push(Math.max(0, p.cell - 2)) > 3) { p.left = 0; this.burst(p.bed, p.cell - 1); } } s.plugs = s.plugs.filter(p => p.left > 0);
  }
  /** One step of every channel. Those that start at a lower valve drink what the one above lets out, if the valve sends it their way. */
  private flow(supply: number) { for (const [i, ch] of this.channels.entries()) { const v = this.setup.layout.valves.findIndex(v => v.to.includes(i)), up = this.channels[this.source[i]], on = this.s.valves[v].to === i || this.open > 0; ch.step(!on ? 0 : (up ? up.out : supply) * (this.open > 0 ? 2 : 1), on && up ? up.cold[CELLS - 1] : 0); } }
  burst(bed: number, cell: number) { const ch = this.channels[bed]; ch.shut.delete(cell); const volume = ch.held(cell); if (volume > 3) this.events.push({ e: 'burst', bed, volume }); }
  private freeze() { this.frozen = 6; this.events.push({ e: 'freeze' }); for (const e of this.enemies) if (e.wet > 0) this.ice(e, e.boss ? 1.5 : 5); }
  /** Is water running this hard through here a flood? */
  floods(bed: number, cell: number) { return this.channels[bed].push(cell) > FLOOD; }

  // What can happen to a climber. Everything goes through these, so each kind's own nature is written once.
  /** Takes heat off a yeti. Thin jets boil away on a Boil-Over unless it was just rung by a bell. */
  cool(e: Climber, amount: number, by: Cooling, o?: Ops) {
    if (e.heat <= 0 || (e.kind === 'phantom' && e.seen < .5)) return; const steady = by === 'ford' || by === 'flood' || by === 'air', thin = by === 'jet' || by === 'beam' || by === 'icicle';
    if (o) amount *= this.keen(o, e); if (e.rung > 0) amount *= 1.3; if (e.frozen > 0) amount *= 1.25; if (by === 'cup' && e.stay > 0) amount *= 1.3;
    if (e.kind === 'boilover' && (by === 'jet' || by === 'ford') && e.rung <= 0) { amount *= .25; if (e.shake <= 0) { e.shake = .5; this.events.push({ e: 'evaporate', x: e.x, y: e.y });
      if (this.has('steamToSnow')) { const back = this.roads[e.road].at(e.pos - 60 / this.roads[e.road].len); this.patch('snow', e.road, back[0], back[1], 95, 4); this.events.push({ e: 'snow', x: back[0], y: back[1] }); } } }
    if (e.kind === 'boulder' && (by === 'slush' || by === 'cube') && e.guard > 0) amount *= .15;
    if (thin && (e.kind === 'mirror' || e.kind === 'diamond')) { amount *= .15; if (e.shake <= 0) { e.shake = .5; this.events.push({ e: 'glint', x: e.x, y: e.y }); } }
    if (e.kind === 'sponge' && steady && by !== 'air') return; // it drinks instead
    if (e.kind === 'bubble' && e.guard > 0) { if (steady) return; e.guard = Math.max(0, e.guard - 1 / 15); if (e.guard < .01) e.guard = 0; this.events.push({ e: e.guard ? 'glint' : 'crack', x: e.x, y: e.y }); return; }
    if (e.kind === 'origami' && !steady) { if (e.guard < .5 || ++e.count % 3 === 0) { if (e.guard >= .5) e.guard = .2; return; } }
    e.heat -= amount; if (!steady) this.events.push({ e: 'hit', x: e.x, y: e.y, amount, kind: by === 'pop' ? 'ladle' : by });
  }
  private keen(o: Ops, e: Climber) { const v = o.vs; let k = o.grows ? 1 + .05 * Math.min(5, this.clean) : 1; if (v.wet && e.wet > 0) k *= v.wet; if (v.boss && e.boss) k *= v.boss; if (v.heavy && e.max > 200) k *= v.heavy; if (v.fresh && e.heat >= e.max) k *= v.fresh;
    if (v.stopped && (e.stun > 0 || e.frozen > 0)) k *= v.stopped; if (v.hot && e.heat > e.max * .75) k *= v.hot; return k; }
  flies(e: Climber) { return e.kind === 'glider' && e.down <= 0; }
  /** Pulls a flyer out of the air. */
  ground(e: Climber, time: number) { if (e.kind === 'glider') e.down = Math.max(e.down, time); }
  /** Finds one hidden in steam. */
  find(e: Climber, time: number) { if (e.kind !== 'wraith') return; if (e.shown <= 0) this.events.push({ e: 'reveal', enemy: { ...e } }); e.shown = Math.max(e.shown, time); }
  knock(e: Climber, by: number) { if (e.frozen > 0) return; e.slide = Math.max(e.slide, by * (ENEMIES[e.kind].knock ?? 1) * (this.flies(e) ? .5 : 1) * (1 - SETTLE) / STEP); }
  stun(e: Climber, time: number) { if (e.grit > 0) return; e.stun = time * (e.boss ? .3 : 1); e.grit = e.stun + 2.2; }
  ice(e: Climber, time: number) { if (!this.flies(e)) e.frozen = Math.max(e.frozen, time); }
  /** Where it stands: its place along the road, off to its own side, back in the middle at both ends. */
  stand(e: Climber): Pt { const road = this.roads[e.road], [x, y] = road.at(e.pos), a = road.at(Math.max(0, e.pos - .01)), b = road.at(Math.min(1, e.pos + .01)), dx = b[0] - a[0], dy = (b[1] - a[1]) / GROUND, d = Math.sqrt(dx * dx + dy * dy) || 1, off = e.lane * Math.min(1, e.pos * 40, (1 - e.pos) * 8); return [x - dy / d * off, y + dx / d * off * GROUND]; }
  patch(kind: Patch['kind'], road: number, x: number, y: number, r: number, left: number) { const near = this.s.patches.find(p => p.kind === kind && p.road === road && far(p.x, p.y, x, y) < r * .6); if (near) near.left = Math.max(near.left, left); else this.s.patches.push({ id: this.ids++, kind, road, x, y, r, left }); }
  roadNear(x: number, y: number) { return this.roads.map((r, road) => ({ road, ...r.near(x, y) })).sort((a, b) => a.d - b.d)[0]; }
  /** Heat left in the well's guests is lives lost. Little ones cost a part of a life each. */
  lose(lives: number) { if (this.setup.climb.held) return; this.debt += lives; const whole = Math.floor(this.debt + 1e-6); this.debt -= whole; this.s.lives -= whole; this.leaked = true; }
  link(kind: Link['kind'], from: Pt, to: Pt, share: number, left: number) { this.links.push({ kind, from, to, share, left }); }
  heatNow(kind: EnemyKind) { return Math.round(ENEMIES[kind].heat * tougher(this.s.wave) * (this.setup.climb.hard ?? 1)); }

  private runSmall() {
    const s = this.s; for (const p of s.patches) p.left -= STEP; s.patches = s.patches.filter(p => p.left > 0);
    if (s.phase === 'wave' && (this.dropTimer -= STEP) <= 0) { this.dropTimer = 26 + this.rand() * 12; const id = this.ids++; s.drops.push({ id, kind: s.wave > 3 && id % 4 === 0 ? 'vinyl' : 'drop', bed: s.valves[0].to, x: 0, y: 0 }); this.floats.set(id, 1); }
    for (const d of s.drops) { const c = (this.floats.get(d.id) ?? 0) + (this.channels[d.bed].v[cellAt((this.floats.get(d.id) ?? 0) / CELLS)] > .3 && this.frozen <= 0 ? 3.4 : .5) * STEP; this.floats.set(d.id, c); [d.x, d.y] = this.beds[d.bed].at(c / CELLS); }
    s.drops = s.drops.filter(d => { const stay = this.floats.get(d.id)! < CELLS - 1; if (!stay) this.floats.delete(d.id); return stay; });
  }
}
export const STEPS_A_SECOND = Math.round(1 / STEP);
export type { CardKind };
