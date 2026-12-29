// Teaches. The practice is a small fight on The Cork Terrace where nothing can be lost: every step waits until the player has really done it.
// On the mountains the same voice says a thing once, when it first matters, and never again.
import type { GameEvent, GameState, Layout, Lesson, Target, TowerKind } from '../shared/seam.ts';
import { CAPTAINS, LEVELS } from '../shared/names.ts';
import { PRICES } from '../sim/data.ts';
import type { Sim } from '../sim/sim.ts';
import { keep } from './save.ts';

type Line = { say: string; at?: Target[]; end?: boolean };
const FIRST = 0, OTHER = 3, GATE = 1, FULL = 34; // the two stones, the gate on the second road, and how much water behind it makes a wave worth seeing
/** Which of the practice's waves comes, as numbered in climbs.ts. */
const COME = { first: 1, other: 2, near: 3, wade: 4, boil: 5, run: 6, boss: 7 };

/** What to say now, or null for a moment of just looking. Moves itself along; the fight only ever waits for it. */
export class Practice {
  private step = 0; private since = 0; private from: [number, number] | null = null; private washed = false; private tries = 0; private fought = false; private dried = 0; private won = false;
  private sim: Sim; private layout: Layout;
  constructor(sim: Sim, layout: Layout) { this.sim = sim; this.layout = layout; }
  private go(step: number) { this.step = step; this.since = this.sim.s.t; }
  /** Lets the next few climbers in. */
  private come(wave: number) { this.sim.s.wave = wave - 1; this.sim.s.countdown = 0; this.fought = false; }
  /** A road with a sprayer is no use while its water runs elsewhere or stands behind a gate. */
  private dry(bed: 0 | 1): Line | null { const { valves, weirs } = this.sim.s; return valves[0].to !== bed ? { say: 'The water runs the other way. Turn the valve.', at: [{ at: 'valve', i: 0 }] } : weirs[bed].closed ? { say: 'The gate is shut. Open it.', at: [{ at: 'weir', i: bed }] } : null; }
  /** The first stone nothing stands on, near the second road if there is one. */
  private free(kind: 'land' | 'water') { const all = this.layout.pads.map((p, i) => ({ p, i })).filter(({ p, i }) => p.kind === kind && !this.sim.towers.some(t => t.pad === i)); return (all.find(({ p }) => p.road === 1) ?? all[0])?.i ?? -1; }

  look(events: GameEvent[]): Line | null {
    const g = this.sim, s = g.s, has = (road: number) => g.towers.some(t => t.road === road && t.kind === 'siphon'), built = (kind: TowerKind) => g.towers.find(t => t.kind === kind);
    if (s.phase === 'wave') this.fought = true;
    const quiet = s.phase === 'calm' && !g.enemies.length, over = quiet && this.fought, waited = s.t - this.since, captain = CAPTAINS[s.captain.kind];
    s.shards = Math.max(s.shards, this.step < 12 ? PRICES.build.siphon : PRICES.build.mortar); // nobody gets stuck for having upgraded first
    switch (this.step) {
      case 0: if (has(0)) { this.go(1); this.come(COME.first); return null; } return { say: 'Tap the stone and build a sprayer. It shoots the water that runs past.', at: [{ at: 'pad', i: FIRST }, { at: 'build', kind: 'siphon' }] };
      case 1: if (over) { this.go(2); return null; } return this.dry(0) ?? { say: 'Hot yetis climb to plug the well. Cool them before they reach it.' };
      case 2: if (has(1)) { this.go(3); return null; } return { say: 'They use the other road too. Build one there.', at: [{ at: 'pad', i: OTHER }, { at: 'build', kind: 'siphon' }] };
      case 3: if (s.valves[0].to === 1) { this.go(4); this.come(COME.other); return null; } return { say: 'No water runs past this one. Turn the valve.', at: [{ at: 'valve', i: 0 }] };
      case 4: if (over) { this.go(5); this.from = [s.captain.x, s.captain.y]; return null; } return (waited > 3 ? this.dry(1) : null) ?? { say: 'Now the first sprayer is dry. One stream, two roads.' };
      case 5: { const [x, y] = g.roads[1].at(.2), moved = Math.hypot(s.captain.x - this.from![0], s.captain.y - this.from![1]); if (moved > 140 && s.captain.act !== 'walk') { this.go(6); s.captain.pop = 1; this.come(COME.near); return null; } return { say: `${captain.name} fights too. Tap the road and ${captain.name} walks there.`, at: [{ at: 'road', x, y }] }; }
      case 6: { if (events.some(e => e.e === 'pop')) { this.go(7); return null; } const near = g.enemies.filter(e => Math.hypot(e.x - s.captain.x, (e.y - s.captain.y) / .6) < 260).length; s.captain.pop = 1; if (over && waited > 1) this.come(COME.wade);
        return near > 1 || waited > 9 ? { say: `Now. Tap ${captain.name} for ${captain.move[0]}.`, at: [{ at: 'move' }] } : this.dry(1) ?? { say: 'Here they come.' }; }
      case 7: if (quiet && waited > 2) this.go(8); return null;
      case 8: if (s.weirs[GATE].closed) { this.go(9); return null; } return this.dry(1) ?? { say: this.tries ? 'The water missed them. Shut the gate and try once more.' : 'Shut the gate. Water piles up behind it.', at: [{ at: 'weir', i: GATE }] };
      case 9: { if (!s.weirs[GATE].closed) { this.go(10); this.washed = false; return null; } if (s.valves[0].to !== 1) return this.dry(1);
        const held = g.channels[1].held(g.weirCells[GATE]), ford = g.fords.find(f => f.bed === 1 && f.cell > g.weirCells[GATE])!, len = g.roads[1].len, here = g.enemies.filter(e => Math.abs(e.pos - ford.at) * len < 130).length; if (held > FULL && quiet) this.come(COME.wade);
        return here > 1 || (here && waited > 14) ? { say: 'Open it. Now!', at: [{ at: 'weir', i: GATE }] } : { say: held > FULL ? 'Wait until they wade across.' : 'Let it fill.' }; }
      case 10: if (g.enemies.some(e => e.slide > 25)) this.washed = true; if (waited < 1.6) return null;
        if (!this.washed && this.tries++ < 1) { this.go(8); return null; } this.go(11); return null;
      case 11: if (waited < 3.5 && this.washed) return { say: 'Washed right back down the mountain.' }; if (quiet) this.go(12); return null;

      case 12: { const t = g.towers.find(t => t.road === 1 && t.kind === 'siphon'); if (!t || g.towers.some(t => t.level > 1)) { this.go(13); return null; } return { say: 'Shards make a machine stronger. Tap it, then the mallet.', at: [{ at: 'pad', i: t.pad }, { at: 'upgrade' }] }; }
      case 13: { const pad = this.free('land'); if (!s.machines.includes('mortar')) s.machines = [...s.machines, 'mortar']; if (built('mortar') || pad < 0) { this.go(14); this.come(COME.boil); return null; }
        return { say: 'A Boil-over is next. Jets boil away on it. Slush doesn’t, so build a mortar.', at: [{ at: 'pad', i: pad }, { at: 'build', kind: 'mortar' }] }; }
      case 14: if (over) { this.go(15); return null; } return this.dry(1) ?? { say: 'Slush is slow to land, and hits everyone around it.' };
      case 15: { const pad = this.free('water'); if (!s.machines.includes('wheel')) s.machines = [...s.machines, 'wheel']; if (built('wheel') || pad < 0) { this.go(16); return null; }
        return { say: 'This stone stands in the water. A waterwheel fits here. It sprays and earns shards.', at: [{ at: 'pad', i: pad }, { at: 'build', kind: 'wheel' }] }; }
      case 16: { const t = built('mortar') ?? g.towers[0]; if (!t || !s.crew.length || g.towers.some(t => t.yeti)) { this.go(17); return null; } return { say: 'One of your yetis can work a machine. Each brings its own habit.', at: [{ at: 'pad', i: t.pad }, { at: 'crew' }] }; }
      case 17: if (events.some(e => e.e === 'trap' || e.e === 'supply')) { this.go(18); this.come(COME.run); return null; } return { say: 'Your bag holds traps and helpers. Put a trap on the road.', at: [{ at: 'bag' }] };
      case 18: if (over) { this.go(19); return null; } return this.dry(1) ?? { say: 'Cork runners. They are quick, and each takes 3 from the well.' };
      case 19: if (s.cards.length) { this.go(20); s.captain.pop = 1; this.come(COME.boss); return null; } if (waited > 3 && s.phase === 'calm') { s.offer = ['flashFreeze', 'steamToSnow', 'mirrorPuddles']; s.phase = 'cards'; events.push({ e: 'offer' }); } return { say: 'Between waves you pick a card. It works for the whole climb.' };
      case 20: { const boss = g.enemies.find(e => e.boss); if (boss && boss.max > BOSS) boss.heat = boss.max = boss.base = BOSS; if (events.some(e => e.e === 'dry')) this.dried = s.t; if (events.some(e => e.e === 'cooled' && e.enemy.boss)) this.won = true; if (over) { this.go(21); return null; }
        if (boss && s.captain.pop >= 1 && Math.hypot(boss.x - s.captain.x, (boss.y - s.captain.y) / .6) < 260) return { say: `Tap ${captain.name} for ${captain.move[0]}.`, at: [{ at: 'move' }] };
        return this.dried && s.t - this.dried < 6 ? { say: 'His crust shuts off the water. It breaks again in a moment.' } : this.dry(1) ?? { say: 'Volcanic, a boss. The bar shows the heat he has left.' }; }
      case 21: if (waited < 3.5) return { say: this.won ? 'Cooled. He soaks with the others now.' : 'He reached the well. On a real climb that costs you.' }; this.go(22); return null;
      default: return { say: 'That is the stream. Now for the real climb.', end: true };
    }
  }
}
/** The practice's boss is worn out already: his heat. */
const BOSS = 900;

type Tip = { id: string; /** what to say if this is the moment, null if it isn't */ now(s: GameState, L: Layout): Line | null; done(e: GameEvent, s: GameState): boolean };
const built = (s: GameState) => s.towers.find(t => !t.copy && !t.iced), calm = (s: GameState) => s.phase === 'calm';
const TIPS: Tip[] = [
  { id: 'boilover', now(s, L) { const way = s.coming.findIndex(c => c.includes('boilover')), pad = L.pads.findIndex((p, i) => p.kind === 'land' && !p.locked && L.ways[way]?.includes(p.road) && !s.towers.some(t => t.pad === i)); return !calm(s) || way < 0 || pad < 0 || s.shards < PRICES.build.mortar || s.towers.some(t => t.kind === 'mortar') ? null : { say: 'A Boil-over is next. Jets boil away on it. Slush doesn’t.', at: [{ at: 'pad', i: pad }, { at: 'build', kind: 'mortar' }] }; }, done: (e, s) => e.e === 'build' && s.towers.some(t => t.kind === 'mortar') },
  { id: 'drop', now: s => s.drops.length ? { say: 'Catch the flask before it floats away.', at: [{ at: 'drop', id: s.drops[0].id }] } : null, done: e => e.e === 'pickup' },
  { id: 'upgrade', now(s) { const t = built(s); return !calm(s) || !s.wave || !t || t.level > 1 || s.shards < PRICES.upgrade[t.kind][0] ? null : { say: 'Shards make a machine stronger. Tap it, then the mallet.', at: [{ at: 'pad', i: t.pad }, { at: 'upgrade' }] }; }, done: e => e.e === 'upgrade' },
  { id: 'crew', now(s) { const t = built(s); return !calm(s) || s.wave < 3 || !t || !s.crew.length || s.towers.some(t => t.yeti) ? null : { say: 'Put one of your yetis on a machine. Each brings its own habit.', at: [{ at: 'pad', i: t.pad }, { at: 'crew' }] }; }, done: e => e.e === 'slot' },
  { id: 'next', now: s => calm(s) && s.wave > 1 && s.countdown > 6 && s.shards < 85 ? { say: 'Ready early? Start the wave and keep the seconds as shards.', at: [{ at: 'next' }] } : null, done: e => e.e === 'wave' },
  { id: 'bag', now: s => calm(s) && s.wave > 4 && s.shards > 90 ? { say: 'Your bag holds traps, spare gates and helpers.', at: [{ at: 'bag' }] } : null, done: e => e.e === 'supply' || e.e === 'trap' },
];
/** Each mountain's own trick, said as its first wave gets ready. */
function own(s: GameState, L: Layout): Line | null {
  if (!calm(s) || s.wave) return null; const w = s.twist, say = LEVELS[L.id][1];
  return { say, at: L.id === 'baths' || L.id === 'cork' ? [{ at: 'valve', i: 0 }] : w.k === 'glass' || w.k === 'whirl' || w.k === 'cascade' ? [{ at: 'spot', i: 0 }] : [] };
}
const read = () => { try { return new Set<string>(JSON.parse(keep.get('taught') ?? '[]')); } catch { return new Set<string>(); } };

export class School {
  private taught = read(); private n = 0; private said = ''; private open: { id: string; since: number } | null = null; private rest = 0; private line: Line | null = null;
  practice: Practice | null = null;
  /** A new fight starts. */
  begin(practice: Practice | null) { this.practice = practice; this.open = null; this.rest = 0; this.line = null; this.said = ''; }
  private learn(id: string, t: number) { this.taught.add(id); keep.set('taught', JSON.stringify([...this.taught])); this.open = null; this.rest = t + 5; }
  look(s: GameState, L: Layout, events: GameEvent[]): Lesson | null {
    if (this.practice) for (const t of TIPS) if (!this.taught.has(t.id) && events.some(e => t.done(e, s))) this.learn(t.id, s.t); // not said again on a mountain
    this.line = this.practice ? this.practice.look(events) : this.tip(s, L, events); if (!this.line) { this.said = ''; return null; }
    if (this.line.say !== this.said) { this.said = this.line.say; this.n++; } return { n: this.n, say: this.line.say, at: this.line.at ?? [], ...this.line.end && { end: true } };
  }
  /** One tip at a time. It goes when it is done, when its moment has passed, or after ten seconds: nobody is nagged. */
  private tip(s: GameState, L: Layout, events: GameEvent[]): Line | null {
    const all: Tip[] = [{ id: 'level.' + L.id, now: own, done: () => false }, ...TIPS]; for (const t of all) if (!this.taught.has(t.id) && events.some(e => t.done(e, s))) this.learn(t.id, s.t);
    if (this.open) { const { id, since } = this.open, line = all.find(t => t.id === id)!.now(s, L); if (line && s.t - since < (id.startsWith('level') ? 6 : 10)) return line; this.learn(id, s.t); return null; }
    if (s.t < this.rest || s.phase === 'cards') return null; for (const t of all) { if (this.taught.has(t.id)) continue; const line = t.now(s, L); if (line) { this.open = { id: t.id, since: s.t }; return line; } } return null;
  }
}
