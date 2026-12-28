import { CELLS, GROUND, STEP, type CardKind, type Command, type Enemy, type EnemyKind, type GameEvent, type GameState, type Layout, type Patch, type Shot, type Tower, type Traits } from '../shared/seam.ts';
import { ENEMIES, FORCE, PRICES, RANGE, REST, tougher, type Climb } from './data.ts';
import { Line, far } from './line.ts';
import { opsOf, type Ops, type Trick } from './powers.ts';
import { Channel, cellAt, trunk } from './water.ts';

interface Climber extends Enemy { rung: number; shake: number; snow: number /* seconds it stays covered: more snow on top mostly slides off */; grit: number /* can't be stunned again until this runs out */; gait: number /* its own pace */; lane: number /* how far off the middle of the road it walks */; slide: number /* speed downhill after a push, dying away */ }
interface Machine extends Tower { road: number; bed: number; cell: number; roadX: number; roadY: number; shots: number; pulse: number; earn: number; ops: Ops }
interface Flying extends Shot { left: number; total: number; from: [number, number]; target: number; amount: number; r: number; tower: number; knock: number; ice: boolean }
interface Ford { road: number; bed: number; at: number /* along the road */; cell: number; x: number; y: number }
export interface Setup { layout: Layout; climb: Climb; crew: Traits[]; crowd: Traits[]; bosses: Partial<Record<EnemyKind, Traits>>; seed: number }

const SETTLE = .84 /* how much of a push is left after each step */, LOFI_SPEED = 340, LOFI_REACH = 165, POP_REACH = 250;

/** The whole game in fixed steps. Same setup and same commands at the same steps always give the same game, so a run can be replayed and checked. */
export class Sim {
  steps = 0; events: GameEvent[] = []; readonly roads: Line[]; readonly beds: Line[]; readonly fords: Ford[] = []; readonly weirCells: number[]; /** the channel each channel drinks from, -1 for the trunk */ readonly source: number[]; readonly channels: Channel[];
  readonly log: [number, Command][] = [];
  private s: Omit<GameState, 'water' | 'enemies' | 'towers' | 'shots' | 'shell'>; private enemies: Climber[] = []; private towers: Machine[] = []; private shots: Flying[] = [];
  private trunk = trunk(); private frozen = 0; private queue: { at: number; kind: EnemyKind; way: number }[] = []; private waveTime = 0; private ids = 1; private rng: number;
  private turned = -9 /* when the valve last moved */; private clean = 0 /* waves in a row nobody got through */; private leaked = false; private dropTimer = 14; private goal: [number, number]; private rest = 0; private pace = 0 /* Lofi's own speed: he gets going and slows down */; private cooledCount = 0; private setup: Setup;
  private vents: { bed: number; cell: number; wait: number }[] = [];

  constructor(setup: Setup) {
    const { layout: L } = this.setup = setup; this.rng = setup.seed >>> 0;
    this.roads = L.roads.map(r => new Line(r)); this.beds = L.channels.map(c => new Line(c));
    this.weirCells = L.weirs.map(w => cellAt(this.beds[w.bed].near(...w.at).t)); this.channels = L.channels.map((_, i) => new Channel(this.weirCells.filter((_, k) => L.weirs[k].bed === i)));
    this.source = L.channels.map((_, i) => L.valves.find(v => v.to.includes(i))!.from);
    for (const [bed, line] of this.beds.entries()) for (const [road, path] of this.roads.entries()) { if (L.over.some(([r, c]) => r === road && c === bed)) continue; // where water runs across a road
      for (let c = 0, inside = false, best = { d: 99, at: 0, cell: 0 }; c <= CELLS; c++) { const p = line.at((c + .5) / CELLS), n = path.near(...p), hit = c < CELLS && n.d < 58;
        if (hit) { if (!inside || n.d < best.d) best = { d: n.d, at: n.t, cell: c }; inside = true; }
        else if (inside) { const [x, y] = path.at(best.at); this.fords.push({ road, bed, at: best.at, cell: best.cell, x, y }); inside = false; } } }
    const home = this.goal = [L.valves[0].at[0], L.valves[0].at[1] + 190];
    this.s = { t: 0, phase: 'calm', wave: 0, waves: setup.climb.waves.length, countdown: 14, lives: 20, maxLives: 20, shards: setup.climb.shards, valves: L.valves.map(v => ({ to: v.to[0], ready: 0 })), weirs: L.weirs.map(() => ({ closed: false, ready: 0 })), helpers: [], traps: [], links: [], machines: setup.climb.machines, twist: { k: 'cork' },
      patches: [], drops: [], soaking: [], captain: { kind: 'lofi', x: home[0], y: home[1], face: 1, act: 'idle', at: 0, pop: .5 }, mate: null, score: 0, cards: [], offer: [], crew: setup.crew, supply: { portableWeir: 1 }, surge: 0, pressure: 1, cork: 0,
      portable: [], plugs: [], coming: [], beat: 0 };
    this.plan(0); for (let i = 0; i < 200; i++) this.flow(1);
  }

  /** What the view may see: a copy that never changes afterwards. */
  look(): Omit<GameState, 'shell'> {
    const plain = <T extends object>(o: T): T => ({ ...o }), s = this.s;
    return { ...s, valves: s.valves.map(plain), weirs: s.weirs.map(plain), helpers: s.helpers.map(plain), traps: s.traps.map(plain), links: [...s.links], twist: structuredClone(s.twist), patches: s.patches.map(plain), drops: s.drops.map(plain), soaking: [...s.soaking], captain: { ...s.captain }, mate: s.mate && { ...s.mate }, cards: [...s.cards], offer: [...s.offer], supply: { ...s.supply },
      portable: s.portable.map(plain), plugs: s.plugs.map(plain), coming: s.coming.map(c => [...c]), enemies: this.enemies.map(plain), towers: this.towers.map(plain), shots: this.shots.map(plain),
      water: { trunk: this.trunk.slice(), beds: this.channels.map(c => c.v.slice()), cold: this.channels.map(c => c.cold.slice()), frozen: this.frozen } };
  }
  /** A short fingerprint of everything that matters, to compare two runs. */
  mark(): string { const s = this.s; let h = 2166136261; const add = (n: number) => { h = Math.imul(h ^ Math.round(n * 1000), 16777619); };
    for (const n of [s.wave, s.lives, s.shards, this.cooledCount, this.rng, s.captain.x, s.captain.y, ...this.enemies.flatMap(e => [e.id, e.pos, e.heat]), ...this.towers.flatMap(t => [t.pad, t.level, t.final, t.cooldown]), ...this.channels.flatMap(c => [...c.v])]) add(n); return (h >>> 0).toString(16); }
  get cooled() { return this.cooledCount; }

  private rand() { let t = this.rng = this.rng + 0x6d2b79f5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  private plan(wave: number) { this.s.coming = this.setup.layout.ways.map(() => []); for (const [kind, n, way] of this.setup.climb.waves[wave] ?? []) for (let i = 0; i < n; i++) this.s.coming[way].push(kind); }
  private nope(why: 'shards' | 'busy' | 'wrongPad' | 'cooling') { this.events.push({ e: 'nope', why }); }
  private pay(n: number) { if (this.s.shards < n) { this.nope('shards'); return false; } this.s.shards -= n; return true; }

  step(commands: Command[] = []) {
    this.events = []; const s = this.s; if (s.phase === 'won' || s.phase === 'lost') return;
    for (const c of commands) { this.log.push([this.steps, c]); this.obey(c); }
    this.steps++; if (s.phase === 'cards') return; // the world waits while the player reads the cards
    s.t += STEP; s.beat += STEP * 85 / 60;
    for (const v of [...s.valves, ...s.weirs]) v.ready = Math.max(0, v.ready - STEP);
    this.runWaves(); this.runWater(); this.runEnemies(); this.runTowers(); this.runShots(); this.runLofi(); this.runSmall();
    if (s.lives <= 0) { s.lives = 0; s.phase = 'lost'; this.events.push({ e: 'lost' }); }
  }

  private obey(c: Command) {
    const s = this.s, L = this.setup.layout;
    if (s.phase === 'cards') { if (c.c === 'card' && s.offer[c.pick]) { const card = s.offer[c.pick]; s.cards.push(card); s.offer = []; s.phase = 'calm'; this.events.push({ e: 'card', card }); } return; }
    if (c.c === 'build') { const pad = L.pads[c.pad]; if (!pad || !PRICES.build[c.kind] || this.towers.some(t => t.pad === c.pad)) return this.nope('busy'); if ((pad.kind === 'water') !== (c.kind === 'wheel')) return this.nope('wrongPad'); if (!this.pay(PRICES.build[c.kind])) return;
      const [x, y] = pad.at, road = this.roads[pad.road].at(this.roads[pad.road].near(x, y).t);
      this.towers.push({ id: this.ids++, pad: c.pad, kind: c.kind, level: 1, final: 0, x, y, aim: x < road[0] ? 0 : Math.PI, power: 0, cooldown: .4, range: RANGE[c.kind], yeti: null, blinded: 0, cheaper: 1, hot: 0, iced: 0, store: 0, copy: 0, beat: false, road: pad.road, bed: pad.bed, cell: cellAt(this.beds[pad.bed].near(x, y).t), roadX: road[0], roadY: road[1], shots: 0, pulse: 0, earn: 0, ops: opsOf(null) });
      this.events.push({ e: 'build', tower: this.ids - 1, x, y }); }
    else if (c.c === 'upgrade') { const t = this.towers.find(t => t.id === c.tower); if (!t || t.final) return this.nope('busy');
      if (t.level < 3) { if (!this.pay(this.price(t, PRICES.upgrade[t.kind][t.level - 1]))) return; t.level = (t.level + 1) as 2 | 3; } else { if (c.final !== 1 && c.final !== 2) return; if (!this.pay(this.price(t, PRICES.final[t.kind][c.final - 1]))) return; t.final = c.final; }
      t.range = this.reach(t); this.events.push({ e: 'upgrade', tower: t.id, x: t.x, y: t.y }); }
    else if (c.c === 'sell') { const i = this.towers.findIndex(t => t.id === c.tower); if (i < 0) return; const t = this.towers[i]; s.shards += this.worth(t); this.towers.splice(i, 1); this.events.push({ e: 'sell', tower: t.id, x: t.x, y: t.y }); }
    else if (c.c === 'slot') { const t = this.towers.find(t => t.id === c.tower), y = s.crew[c.yeti]; if (!t || !y) return; const had = this.towers.find(o => o.yeti === y);
      if (had) { had.yeti = null; had.ops = opsOf(null); had.range = this.reach(had); if (had === t) return; } t.yeti = y; t.ops = opsOf(y); t.shots = 0; t.range = this.reach(t); this.events.push({ e: 'slot', tower: t.id, x: t.x, y: t.y }); }
    else if (c.c === 'valve') { const v = s.valves[c.valve], at = L.valves[c.valve]; if (!v) return; if (v.ready > 0) return this.nope('cooling'); v.to = at.to[v.to === at.to[0] ? 1 : 0]; v.ready = 3; this.turned = s.t; this.events.push({ e: 'valve', valve: c.valve, bed: v.to }); if (s.cards.includes('flashFreeze')) this.freeze(); }
    else if (c.c === 'weir') { const w = s.weirs[c.weir]; if (!w) return; if (w.ready > 0) return this.nope('cooling'); const cell = this.weirCells[c.weir], bed = L.weirs[c.weir].bed; w.closed = !w.closed; w.ready = 1.2;
      this.events.push({ e: 'weir', weir: c.weir, bed, closed: w.closed }); if (w.closed) this.channels[bed].shut.add(cell); else this.burst(bed, cell); }
    else if (c.c === 'supply' && c.kind === 'portableWeir') { const cell = Math.floor(c.at ?? -1), bed = c.bed ?? -1; if (!this.channels[bed] || !(cell > 2 && cell < CELLS - 2) || s.portable.some(p => p.bed === bed)) return this.nope('busy'); if (s.supply.portableWeir) s.supply.portableWeir--; else if (!this.pay(PRICES.supply.portableWeir)) return;
      s.portable.push({ bed, cell, left: 9 }); this.channels[bed].shut.add(cell); this.events.push({ e: 'weir', weir: -1, bed, closed: true }); }
    else if (c.c === 'move') { const x = Math.min(1060, Math.max(20, +c.x || 0)), y = Math.min(2140, Math.max(440, +c.y || 0)); this.goal = [x, y]; }
    else if (c.c === 'pop') { const l = s.captain; if (l.pop < 1) return this.nope('cooling'); l.pop = 0; l.act = 'pop'; l.at = 0; }
    else if (c.c === 'pickup') { const i = s.drops.findIndex(d => d.id === c.drop); if (i < 0) return; const d = s.drops.splice(i, 1)[0]; s.surge = 6; this.events.push({ e: 'pickup', kind: d.kind, x: d.x, y: d.y }); }
    else if (c.c === 'next' && s.phase === 'calm' && s.wave < s.waves) { s.shards += Math.floor(Math.max(0, s.countdown) * 2); s.countdown = 0; }
  }
  worth(t: Tower) { const u = PRICES.upgrade[t.kind]; return Math.floor(.7 * (PRICES.build[t.kind] + (t.level > 1 ? u[0] : 0) + (t.level > 2 ? u[1] : 0) + (t.final ? PRICES.final[t.kind][t.final - 1] : 0))); }
  private reach(t: Machine) { return (RANGE[t.kind] + (t.level - 1) * 25 + (t.final ? 30 : 0)) * t.ops.range * (t.ops.high && t.y < 1100 ? 1.25 : 1); }

  private runWaves() {
    const s = this.s;
    if (s.phase === 'calm') { if (s.wave > 0 || this.towers.length) s.countdown -= STEP; if (s.countdown > 0 || s.wave >= s.waves) return;
      this.waveTime = 0; this.queue = this.setup.climb.waves[s.wave].flatMap(([kind, n, way, gap, first]) => Array.from({ length: n }, (_, i) => ({ at: first + (i + (i ? (this.rand() - .5) * .6 : 0)) * gap, kind, way }))).sort((a, b) => a.at - b.at); s.wave++; s.phase = 'wave'; s.countdown = 0; if (s.wave > 1) this.clean = this.leaked ? 0 : this.clean + 1; this.leaked = false; if ((s.supply.portableWeir ?? 0) < 3 && this.towers.some(t => t.ops.gate)) s.supply.portableWeir = (s.supply.portableWeir ?? 0) + 1; this.events.push({ e: 'wave', n: s.wave }); }
    if (s.phase !== 'wave') return;
    this.waveTime += STEP;
    while (this.queue.length && this.queue[0].at <= this.waveTime) { const { kind, way } = this.queue.shift()!, k = ENEMIES[kind], road = this.setup.layout.ways[way][0], heat = Math.round(k.heat * tougher(s.wave)), at = this.roads[road].at(0); const c = s.coming[way]; c.splice(c.indexOf(kind), 1);
      const e: Climber = { id: this.ids++, kind, boss: !!k.boss, high: 0, seen: 1, size: 1, guard: 0, held: 0, yeti: k.boss ? this.setup.bosses[kind]! : this.setup.crowd[Math.floor(this.rand() * this.setup.crowd.length)], road, pos: 0, x: at[0], y: at[1], heat, max: heat, wet: 0, frozen: 0, slow: 0, stun: 0, rung: 0, shake: 0, snow: 0, grit: 0, slide: 0,
        gait: k.boss ? 1 : .88 + this.rand() * .24, lane: k.boss ? 0 : (this.enemies.length % 2 ? 1 : -1) * (14 + this.rand() * 32) }; // side by side where there is room, so nobody hides behind the one in front
      this.enemies.push(e); if (k.boss) this.events.push({ e: 'boss', enemy: { ...e } }); }
    if (this.queue.length || this.enemies.length) return;
    s.shards += 20 + 4 * s.wave;
    if (s.wave >= s.waves) { s.phase = 'won'; this.events.push({ e: 'won' }); return; }
    s.phase = 'calm'; s.countdown = 10; this.plan(s.wave);
    if (s.wave === this.setup.climb.cork) { s.pressure = 2; s.cork = 1; this.events.push({ e: 'cork' }); }
    if (this.setup.climb.cardsAfter.includes(s.wave)) { const left = this.setup.climb.cards.filter(c => !s.cards.includes(c)); for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; } s.offer = left.slice(0, 3); if (s.offer.length) { s.phase = 'cards'; this.events.push({ e: 'offer' }); } }
  }

  private runWater() {
    const s = this.s; s.surge = Math.max(0, s.surge - STEP); if (!s.cork) s.cork = 0; else if (s.cork < 1) s.cork = 1;
    if (this.frozen > 0) { this.frozen = Math.max(0, this.frozen - STEP); return; }
    const supply = s.pressure * (s.surge > 0 ? 2 : 1); for (let i = 0; i < this.trunk.length; i++) this.trunk[i] += (Math.sqrt(supply) * 1.1 - .1 - this.trunk[i]) * .2;
    for (const t of this.towers) { const ch = this.channels[t.bed]; if (t.kind === 'wheel' && t.final === 1 && t.power > .2) ch.add(2, .12); if (t.ops.spring) ch.add(Math.max(1, t.cell - 2), .055 * t.ops.spring); }
    this.flow(supply);
    for (const p of s.portable) if ((p.left -= STEP) <= 0) this.burst(p.bed, p.cell); s.portable = s.portable.filter(p => p.left > 0);
    for (const p of s.plugs) { p.left -= STEP; const ch = this.channels[p.bed]; if (p.left <= 0 || ch.v[p.cell - 1] > 2.4 || ch.push(Math.max(0, p.cell - 2)) > 3) { p.left = 0; this.burst(p.bed, p.cell - 1); } } s.plugs = s.plugs.filter(p => p.left > 0);
  }
  /** One step of every channel. Those that start at a lower valve drink what the one above lets out, if the valve sends it their way. */
  private flow(supply: number) { for (const [i, ch] of this.channels.entries()) { const v = this.setup.layout.valves.findIndex(v => v.to.includes(i)), up = this.channels[this.source[i]], on = this.s.valves[v].to === i; ch.step(!on ? 0 : up ? up.out : supply, on && up ? up.cold[CELLS - 1] : 0); } }
  private burst(bed: number, cell: number) { const ch = this.channels[bed]; ch.shut.delete(cell); const volume = ch.held(cell); if (volume > 3) this.events.push({ e: 'burst', bed, volume }); }
  private freeze() { this.frozen = 6; this.events.push({ e: 'freeze' }); for (const e of this.enemies) if (e.wet > 0) e.frozen = Math.max(e.frozen, e.boss ? 1.5 : 5); }

  private runEnemies() {
    const s = this.s, gone = new Set<number>();
    const dry = this.roads.map((_, road) => { const mine = this.fords.filter(f => f.road === road); return mine.length > 0 && mine.every(f => this.channels[f.bed].v[f.cell] < .2); }); // dry stone is quick to climb
    for (const e of this.enemies) {
      const k = ENEMIES[e.kind], len = this.roads[e.road].len, big = k.flood ?? 1;
      e.wet = Math.max(0, e.wet - STEP); e.stun = Math.max(0, e.stun - STEP); e.slow = Math.max(0, e.slow - STEP); e.rung = Math.max(0, e.rung - STEP); e.shake = Math.max(0, e.shake - STEP); e.grit = Math.max(0, e.grit - STEP); e.snow = Math.max(0, e.snow - STEP);
      let speed = k.speed * e.gait * (e.slow > 0 ? .55 : 1) * (dry[e.road] ? 1.25 : 1), shove = 0;
      for (const f of this.fords) { if (f.road !== e.road) continue; const d = Math.abs(f.at - e.pos) * len; if (d > 170) continue; const ch = this.channels[f.bed], v = ch.v[f.cell], hard = ch.push(f.cell);
        if (this.frozen > 0) { if (d < 70 && v > .3) speed *= .7; continue; }
        if (hard > 3.4) { shove = Math.max(shove, 150 * big); e.wet = 3; this.cool(e, 22 * STEP, 'flood'); if (Math.floor(s.t * 4) !== Math.floor((s.t - STEP) * 4)) this.events.push({ e: 'splash', x: e.x, y: e.y }); }
        else if (d < 62 && v > .25) { e.wet = 3; speed *= v > 1.6 ? .4 : .62; this.cool(e, (2 + 2 * Math.min(v, 3)) * (1 + ch.cold[f.cell]) * STEP, 'ford'); }
        if (e.kind === 'volcanic' && d < 30 && v > .1 && !this.vents.some(q => q.bed === f.bed && q.cell === f.cell)) { this.vents.push({ bed: f.bed, cell: f.cell, wait: 40 }); const cell = Math.max(1, f.cell); s.plugs.push({ bed: f.bed, cell, left: 11 }); ch.shut.add(cell - 1); this.events.push({ e: 'dry', bed: f.bed }); this.events.push({ e: 'evaporate', x: f.x, y: f.y }); } }
      for (const p of s.patches) if (p.road === e.road && far(e.x, e.y, p.x, p.y) < p.r) { if (p.kind === 'puddle') { e.wet = 2; this.cool(e, 5 * STEP, 'ford'); } else speed *= p.kind === 'ice' ? .5 : .45; }
      if (e.frozen > 0) { e.frozen = Math.max(0, e.frozen - STEP); speed = 0; } if (e.stun > 0) speed = 0;
      if (shove) e.slide = Math.max(e.slide, e.slide + (shove - e.slide) * .3); else e.slide *= SETTLE; if (e.slide < 4) e.slide = 0;
      e.pos = Math.max(0, e.pos + (speed * Math.max(0, 1 - e.slide / 60) - e.slide) * STEP / len); [e.x, e.y] = this.stand(e);
      if (e.heat <= 0) { gone.add(e.id); this.cooledCount++; s.shards += k.shards; for (const t of this.towers) if (t.ops.skim && far(e.x, e.y, t.x, t.y) < t.range && this.rand() < t.ops.skim) s.shards += 2; s.captain.pop = Math.min(1, s.captain.pop + .025); const tub = (this.cooledCount - 1) % this.setup.layout.tubs.length; s.soaking = [...s.soaking.filter(q => q.tub !== tub), { yeti: e.yeti, tub }]; this.events.push({ e: 'cooled', enemy: { ...e }, tub }); }
      else if (e.pos >= 1) { gone.add(e.id); s.lives -= k.lives; this.leaked = true; this.events.push({ e: 'leak', enemy: { ...e } }); }
    }
    if (gone.size) this.enemies = this.enemies.filter(e => !gone.has(e.id));
    for (const v of this.vents) v.wait -= STEP; this.vents = this.vents.filter(v => v.wait > 0);
  }

  /** Takes heat off a yeti. Thin jets boil away on a Boil-Over unless it was just rung by a Resonance Bell. */
  private cool(e: Climber, amount: number, by: Shot['kind'] | 'flood' | 'ford' | 'pop', o?: Ops) {
    if (e.heat <= 0) return; if (o) amount *= this.keen(o, e); if (e.rung > 0) amount *= 1.3; if (e.frozen > 0) amount *= 1.25;
    if (e.kind === 'boilover' && (by === 'jet' || by === 'ford') && e.rung <= 0) { amount *= .25; if (e.shake <= 0) { e.shake = .5; this.events.push({ e: 'evaporate', x: e.x, y: e.y });
      if (this.s.cards.includes('steamToSnow')) { const back = this.roads[e.road].at(e.pos - 60 / this.roads[e.road].len); this.patch('snow', e.road, back[0], back[1], 95, 4); this.events.push({ e: 'snow', x: back[0], y: back[1] }); } } }
    e.heat -= amount; if (by !== 'ford' && by !== 'flood') this.events.push({ e: 'hit', x: e.x, y: e.y, amount, kind: by === 'pop' ? 'ladle' : by });
  }
  private keen(o: Ops, e: Climber) { const v = o.vs; let k = o.grows ? 1 + .05 * Math.min(5, this.clean) : 1; if (v.wet && e.wet > 0) k *= v.wet; if (v.boss && e.boss) k *= v.boss; if (v.heavy && e.max > 200) k *= v.heavy; if (v.fresh && e.heat >= e.max) k *= v.fresh;
    if (v.stopped && (e.stun > 0 || e.frozen > 0)) k *= v.stopped; if (v.hot && e.heat > e.max * .75) k *= v.hot; return k; }
  private price(t: Machine, n: number) { return Math.round(n * Math.min(t.ops.price, ...this.towers.filter(q => q !== t && q.yeti?.aura === 'Mystic Scroll' && far(q.x, q.y, t.x, t.y) < 330).map(() => .9))); }
  /** The things a yeti does on every n-th shot of its machine. */
  private tricks(t: Machine, lead: Climber, inside: Climber[], force: number) { const due = (k: Trick) => t.ops.every.some(([n, what]) => what === k && t.shots % n === 0), o = t.ops, base = Math.max(force, 12);
    if (due('frost') || due('pierce')) { const cut = due('pierce'); for (const e of this.along(t, lead)) { this.cool(e, base * (cut ? 2 : 1.4), 'beam', o); if (!cut) e.slow = Math.max(e.slow, 2.5); } this.fly(t, 'beam', lead.x, lead.y, .2, 0, 0, 0); }
    if (due('big')) this.cool(lead, base * .5, 'jet', o); if (due('twice')) this.cool(lead, base, 'jet', o); if (due('open')) lead.rung = Math.max(lead.rung, 2.5); if (due('stall')) this.stun(lead, .8); if (due('slow')) for (const e of inside) if (far(e.x, e.y, lead.x, lead.y) < 110) e.slow = Math.max(e.slow, 1.8);
    if (due('second')) { const q = inside.find(e => e !== lead); if (q) this.fly(t, 'jet', q.x, q.y, .2, q.id, base * .8, 0); } if (due('push')) for (const e of inside) if (far(e.x, e.y, lead.x, lead.y) < 130) this.knock(e, 34 * o.shove); if (due('back')) this.knock(lead, 190);
    if (due('ripple')) for (const e of inside) this.cool(e, base * .3, 'spray', o); if (due('puddle')) this.patch('puddle', lead.road, lead.x, lead.y, 70, 3); if (due('ice')) this.patch('ice', lead.road, lead.x, lead.y, 80, 2.5); }
  private knock(e: Climber, by: number) { if (e.frozen > 0) return; e.slide = Math.max(e.slide, by * (ENEMIES[e.kind].knock ?? 1) * (1 - SETTLE) / STEP); }
  /** Where it stands: its place along the road, off to its own side, back in the middle at both ends. */
  private stand(e: Climber): [number, number] { const road = this.roads[e.road], [x, y] = road.at(e.pos), a = road.at(Math.max(0, e.pos - .01)), b = road.at(Math.min(1, e.pos + .01)), dx = b[0] - a[0], dy = (b[1] - a[1]) / GROUND, d = Math.sqrt(dx * dx + dy * dy) || 1, off = e.lane * Math.min(1, e.pos * 40, (1 - e.pos) * 8); return [x - dy / d * off, y + dx / d * off * GROUND]; }
  private stun(e: Climber, time: number) { if (e.grit > 0) return; e.stun = time * (e.boss ? .3 : 1); e.grit = e.stun + 2.2; }
  private patch(kind: Patch['kind'], road: number, x: number, y: number, r: number, left: number) { const near = this.s.patches.find(p => p.kind === kind && p.road === road && far(p.x, p.y, x, y) < r * .6); if (near) near.left = Math.max(near.left, left); else this.s.patches.push({ id: this.ids++, kind, road, x, y, r, left }); }

  private runTowers() {
    const s = this.s;
    for (const t of this.towers) {
      const ch = this.channels[t.bed], o = t.ops, live = this.frozen > 0 && !o.warm ? 0 : ch.v[t.cell], near = this.towers.some(q => q.kind === 'siphon' && t.kind === 'wheel' && far(q.x, q.y, t.x, t.y) < 260);
      const wants = t.kind === 'bell' ? 1 : Math.max(o.dry, Math.min(1.5, live)) + (near ? .3 : 0); t.power += (Math.min(1.6, wants) - t.power) * .12; t.cheaper = this.price(t, 1000) / 1000; t.blinded = o.clear ? 0 : Math.max(0, t.blinded - STEP);
      if (t.blinded > 0) continue;
      const w = o.when, help = this.towers.reduce((k, q) => q !== t && q.ops.near > 1 && far(q.x, q.y, t.x, t.y) < 330 ? Math.max(k, q.ops.near) : k, 1), hurry = (w.valve && s.t - this.turned < 5 ? w.valve : 1) * (w.low && s.lives * 2 < s.maxLives ? w.low : 1) * (w.danger && this.enemies.some(e => e.pos > .75) ? w.danger : 1) * (w.boss && this.enemies.some(e => e.boss) ? w.boss : 1);
      const rank = t.final ? 2 + t.final : t.level - 1, force = FORCE[t.kind][rank] * o.force, pace = (t.kind === 'siphon' ? (t.power < .1 ? 0 : .2 + .9 * t.power) /* a dry pipe sprays nothing */ : t.kind === 'mortar' ? .2 + .8 * t.power : 1) * o.pace * help * hurry;
      if (o.rain || o.tax) for (const e of this.enemies) if (e.road === t.road && far(e.x, e.y, t.roadX, t.roadY) < 130) { e.wet = 2; this.cool(e, o.rain * STEP, 'ford'); if (o.tax && e.boss) t.earn += STEP; }
      t.cooldown -= STEP * pace; if (t.kind === 'wheel') this.earn(t);
      if (t.cooldown > 0) continue;
      const inside = this.enemies.filter(e => e.heat > 0 && far(e.x, e.y, t.x, t.y) < t.range);
      if (!inside.length) { t.cooldown = 0; if (t.kind === 'siphon' && s.cards.includes('upwardSiphon') && this.frozen <= 0 && ch.v[Math.max(1, t.cell - 1)] < .8) { ch.add(Math.max(1, t.cell - 1), .2); const p = this.beds[t.bed].at((t.cell + .5) / CELLS); this.aim(t, p[0], p[1]); if (this.steps % 8 === 0) { t.shots++; this.events.push({ e: 'fire', tower: t.id, kind: 'siphon', x: p[0], y: p[1] }); this.fly(t, 'jet', p[0], p[1], .16, 0, 0, 0); } } continue; }
      const first = (a: Climber, b: Climber) => b.pos - a.pos, thick = (e: Climber) => e.kind === 'boilover' && e.rung <= 0 ? 1 : 0;
      t.cooldown = REST[t.kind][t.final];
      if (t.kind === 'siphon') { inside.sort((a, b) => thick(a) - thick(b) || first(a, b)); const shotsAt = t.final === 2 ? inside.slice(0, 3) : inside.slice(0, 1), lead = shotsAt[0]; this.aim(t, lead.x, lead.y); t.shots++;
        if (t.final === 1) { for (const e of this.along(t, lead)) { this.cool(e, force, 'jet', o); e.wet = 2; } this.fly(t, 'jet', lead.x, lead.y, .18, 0, 0, 0); }
        else for (const e of shotsAt) this.fly(t, 'jet', e.x, e.y, .16, e.id, force, 0);
        this.events.push({ e: 'fire', tower: t.id, kind: 'siphon', x: lead.x, y: lead.y }); this.tricks(t, lead, inside, force); }
      else if (t.kind === 'mortar') { const reach = inside.filter(e => far(e.x, e.y, t.x, t.y) > 130); if (!reach.length) { t.cooldown = .2; continue; } inside.splice(0, inside.length, ...reach); inside.sort((a, b) => thick(b) - thick(a) || first(a, b)); const e = inside[0], road = this.roads[e.road], ahead = e.stun > 0 || e.frozen > 0 ? 0 : o.swift ? ENEMIES[e.kind].speed * (e.slow > 0 ? .55 : 1) * .8 : 50 /* aimed by eye at a walking pace, so runners slip past */, at = road.at(e.pos + ahead / road.len); this.aim(t, at[0], at[1]); t.shots++;
        this.tricks(t, e, inside, force * .5); this.fly(t, 'slush', at[0], at[1], .8, 0, force, (t.final === 1 ? 130 : 92) * o.wide, (t.final === 1 ? 75 : 12) * o.shove, t.final === 2); this.events.push({ e: 'fire', tower: t.id, kind: 'mortar', x: at[0], y: at[1] }); }
      else if (t.kind === 'bell') { t.shots++; for (const e of inside) { this.cool(e, force, 'spray', o); this.knock(e, (24 + t.level * 5) * o.shove); this.stun(e, t.final === 2 ? .9 : .2); e.rung = Math.max(e.rung, t.final === 1 ? 4 : 1.2); } this.tricks(t, inside.sort(first)[0], inside, force); for (const q of this.towers) if (far(q.x, q.y, t.x, t.y) < t.range) q.blinded = 0;
        this.events.push({ e: 'fire', tower: t.id, kind: 'bell', x: t.x, y: t.y }); this.events.push({ e: 'ring', tower: t.id, x: t.x, y: t.y, r: t.range }); }
      else if (t.power > .15) { const lead = inside.sort(first)[0]; this.aim(t, lead.x, lead.y); t.shots++; for (const e of inside) { this.cool(e, force * t.power, 'spray', o); e.wet = Math.max(e.wet, 1.5); if (t.final === 2) e.slow = 1; }
        this.fly(t, 'spray', lead.x, lead.y, .35, 0, 0, 0); this.events.push({ e: 'fire', tower: t.id, kind: 'wheel', x: lead.x, y: lead.y }); this.tricks(t, lead, inside, force); }
    }
  }
  private earn(t: Machine) { if (this.s.phase !== 'wave') return; t.earn += STEP * t.power * (t.final === 1 ? 2 : 1) * (1 + .4 * (t.level - 1)); if (t.earn >= 3) { t.earn -= 3; this.s.shards += 5; } }
  private aim(t: Machine, x: number, y: number) { t.aim = Math.atan2(y - t.y, x - t.x); } // only for the picture; the rules never read it
  /** Everyone on a straight line from the machine through its target, to the end of its range. */
  private along(t: Machine, to: Climber) { const d = far(t.x, t.y, to.x, to.y) || 1, ux = (to.x - t.x) / d, uy = (to.y - t.y) / d; return this.enemies.filter(e => { const f = far(t.x, t.y, e.x, e.y); return f < t.range && far(e.x, e.y, t.x + ux * f, t.y + uy * f) < 42; }); }
  private fly(t: Machine, kind: Shot['kind'], tx: number, ty: number, time: number, target: number, amount: number, r: number, knock = 0, ice = false) { this.shots.push({ id: this.ids++, kind, x: t.x, y: t.y, z: 90, tx, ty, left: time, total: time, from: [t.x, t.y], target, amount, r, tower: t.id, knock, ice }); }

  private runShots() {
    for (const q of this.shots) { q.left -= STEP; const o = this.towers.find(t => t.id === q.tower)?.ops; const target = q.target ? this.enemies.find(e => e.id === q.target) : null; if (target) { q.tx = target.x; q.ty = target.y; }
      const k = Math.min(1, 1 - q.left / q.total); q.x = q.from[0] + (q.tx - q.from[0]) * k; q.y = q.from[1] + (q.ty - q.from[1]) * k; q.z = 90 * (1 - k) + (q.kind === 'slush' ? 4 * 190 * k * (1 - k) : 40 * k);
      if (q.left > 0) continue;
      if (target) { this.cool(target, q.amount, q.kind, o); target.wet = 2; }
      if (q.r) { let road = 0, hit = false; for (const e of this.enemies) { const d = far(e.x, e.y, q.tx, q.ty); if (d >= q.r) continue; this.cool(e, q.amount * (d < q.r * .45 ? 1 : .45) * (e.rung > 0 ? 1.25 : 1) * (e.snow > 0 ? .35 : 1), 'slush', o); e.snow = 1.6; e.wet = 2.5; e.slow = Math.max(e.slow, 1); this.knock(e, q.knock); road = e.road; hit = true; }
        this.events.push({ e: 'splash', x: q.tx, y: q.ty }); if (q.ice) { if (!hit) road = this.roads.map((r, i) => [r.near(q.tx, q.ty).d, i]).sort((a, b) => a[0] - b[0])[0][1]; this.patch('ice', road, q.tx, q.ty, 90, 4); } }
    }
    this.shots = this.shots.filter(q => q.left > 0);
  }

  private runLofi() {
    const l = this.s.captain; l.at += STEP; l.pop = l.act === 'pop' ? 0 : Math.min(1, l.pop + STEP / 32); this.rest -= STEP;
    if (l.act === 'pop') { if (l.at >= .8 && l.at - STEP < .8) { for (const e of this.enemies) if (far(e.x, e.y, l.x, l.y) < POP_REACH) { this.cool(e, e.boss ? 150 : 80, 'pop'); e.wet = 3; this.stun(e, 1); this.knock(e, 90); } this.events.push({ e: 'pop', captain: l.kind, x: l.x, y: l.y, r: POP_REACH }); } if (l.at < 1.5) return; l.act = 'idle'; l.at = 0; }
    const near = this.enemies.filter(e => far(e.x, e.y, l.x, l.y) < LOFI_REACH).sort((a, b) => b.pos - a.pos), d = far(l.x, l.y, ...this.goal);
    if (l.act === 'splash') { if (l.at >= .28 && l.at - STEP < .28) { const wetter = this.beds.some((b, i) => { const c = b.near(l.x, l.y); return c.d < 130 && this.channels[i].v[cellAt(c.t)] > .4; });
        for (const e of near.slice(0, 3)) if ((e.x - l.x) * l.face > -60) { this.cool(e, wetter ? 16 : 10, 'ladle'); e.wet = 2; this.knock(e, 6); } this.events.push({ e: 'splash', x: l.x + l.face * 80, y: l.y }); } if (l.at < .6) return; l.act = 'idle'; l.at = 0; }
    this.pace = d > 8 ? Math.min(LOFI_SPEED, this.pace + 1500 * STEP, 60 + d * 5) : 0;
    if (d > 8) { const go = Math.min(1, this.pace * STEP / d); const dx = this.goal[0] - l.x; l.x += dx * go; l.y += (this.goal[1] - l.y) * go; if (Math.abs(dx) > 4) l.face = dx > 0 ? 1 : -1; if (l.act !== 'walk') { l.act = 'walk'; l.at = 0; } }
    else if (l.act === 'walk') { l.act = 'idle'; l.at = 0; }
    if (near.length && this.rest <= 0 && (d <= 8 || d > 8 && near.length > 1)) { l.act = 'splash'; l.at = 0; l.face = near[0].x >= l.x ? 1 : -1; this.rest = .95; }
  }

  private runSmall() {
    const s = this.s; for (const p of s.patches) p.left -= STEP; s.patches = s.patches.filter(p => p.left > 0);
    if (s.phase === 'wave' && (this.dropTimer -= STEP) <= 0) { this.dropTimer = 26 + this.rand() * 12; s.drops.push({ id: this.ids++, kind: 'drop', bed: s.valves[0].to, x: 0, y: 0 }); this.floats.set(s.drops[s.drops.length - 1].id, 1); }
    for (const d of s.drops) { const c = (this.floats.get(d.id) ?? 0) + (this.channels[d.bed].v[cellAt((this.floats.get(d.id) ?? 0) / CELLS)] > .3 && this.frozen <= 0 ? 3.4 : .5) * STEP; this.floats.set(d.id, c); [d.x, d.y] = this.beds[d.bed].at(c / CELLS); }
    s.drops = s.drops.filter(d => { const stay = this.floats.get(d.id)! < CELLS - 1; if (!stay) this.floats.delete(d.id); return stay; });
  }
  private floats = new Map<number, number>();
}
export const STEPS_A_SECOND = Math.round(1 / STEP);
export type { CardKind };
