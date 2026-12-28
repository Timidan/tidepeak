// Our side on foot: the captains, the bathhouse attendants and everyone who comes to help, the bag of supplies, and the traps.
import { CELLS, STEP, type Captain, type CaptainKind, type Command, type EnemyKind, type Pt, type SupplyKind } from '../shared/seam.ts';
import { PRICES } from './data.ts';
import { far } from './line.ts';
import { fly, trip } from './machines.ts';
import type { Climber, Machine, Player, Sim, Walker } from './sim.ts';
import { plug } from './twists.ts';
import { cellAt } from './water.ts';

export const HOME = 190; // how far below the first valve a captain waits
const POP_REACH = 250, EVERYWHERE = 1500, WALK = 150, REST = 12 /* seconds an attendant sits out */;
const BEAT = 60 / 85, visible = (e: Climber) => e.heat > 0;

interface Way { speed: number; reach: number; rest: number; /** what each swing does */ swing(g: Sim, l: Captain, near: Climber[]): void; /** the big move, at the moment it lands */ big(g: Sim, l: Captain): number /* how far it reaches */ }
const ladle = (g: Sim, l: Captain, near: Climber[], many: number, dry: number, wet: number, push: number) => { const wetter = g.beds.some((b, i) => { const c = b.near(l.x, l.y); return c.d < 130 && g.channels[i].v[cellAt(c.t)] > .4; });
  for (const e of near.slice(0, many)) if ((e.x - l.x) * l.face > -60) { g.find(e, 4); g.cool(e, wetter ? wet : dry, 'ladle'); e.wet = 2; g.knock(e, push); } g.events.push({ e: 'splash', x: l.x + l.face * 80, y: l.y }); };
const WAYS: Record<CaptainKind, Way> = {
  lofi: { speed: 340, reach: 165, rest: .95, swing: (g, l, near) => ladle(g, l, near, 3, 10, 16, 6),
    big(g, l) { for (const e of g.enemies) if (far(e.x, e.y, l.x, l.y) < POP_REACH) { g.find(e, 5); g.cool(e, e.boss ? 150 : 80, 'pop'); e.wet = 3; g.stun(e, 1); g.knock(e, 90); if (g.flies(e)) g.ground(e, 4); } return POP_REACH; } },
  tashi: { speed: 320, reach: 175, rest: 2.1, swing(g, l, near) { ladle(g, l, near, 2, 7, 11, 0); const e = near.find(e => !g.flies(e)); if (e) g.patch('mat', e.road, e.x, e.y, 95, 5); },
    big(g, l) { const n = g.roadNear(l.x, l.y), [x, y] = g.roads[n.road].at(n.t); g.patch('spring', n.road, x, y, 240, 8); for (const w of g.helpers) if (far(w.x, w.y, x, y) < 260) up(w); return 240; } },
  bram: { speed: 430, reach: 170, rest: 1.15, swing: (g, l, near) => ladle(g, l, near, 3, 13, 15, 44),
    big(g, l) { for (let i = 0; i < 3; i++) { const road = i % g.roads.length, [x, y] = g.roads[road].at(1); g.helpers.push(walker(g, 'walrus', 0, x, y, { road, pos: 1 - .06 * Math.floor(i / g.roads.length), left: 9, act: 'roll', force: 46 })); } return EVERYWHERE; } },
  sora: { speed: 340, reach: 215, rest: 2 * BEAT, swing(g, l, near) { for (const e of near) { g.find(e, 4); g.cool(e, 9, 'pulse'); g.knock(e, 12); } g.events.push({ e: 'ring', tower: 0, x: l.x, y: l.y, r: 215 }); },
    big(g) { for (const e of g.enemies) { g.find(e, 5); if (g.flies(e)) g.ground(e, 5); g.cool(e, e.boss ? 120 : 58, 'pulse'); g.knock(e, 70); e.slow = Math.max(e.slow, 2); } return EVERYWHERE; } },
  kael: { speed: 340, reach: 165, rest: .95, swing: (g, l, near) => ladle(g, l, near, 2, 9, 18, 10), big(g) { g.open = 5; return EVERYWHERE; } },
  mina: { speed: 330, reach: 310, rest: 1.2, swing(g, l, near) { const e = near[0]; g.find(e, 3); fly(g, null, 'pot', e.x, e.y, .4, e.id, 17, 0, { hops: 2, from: [l.x, l.y - 40] }); }, big(g) { g.tea = 5; return EVERYWHERE; } },
};

export function runCaptain(g: Sim, l: Captain, who: Player) {
  const way = WAYS[l.kind], goal = g.goals[who]; l.at += STEP; l.pop = l.act === 'pop' ? 0 : Math.min(1, l.pop + STEP / 32); g.rests[who] -= STEP;
  if (l.kind === 'kael' && g.frozen <= 0) for (const [i, b] of g.beds.entries()) { const c = b.near(l.x, l.y); if (c.d < 170) g.channels[i].add(Math.max(1, cellAt(c.t)), .11); } // he carries his own valve
  if (l.act === 'pop') { if (l.kind === 'sora' && l.at < 1.5 * STEP) for (const e of g.enemies) { e.grit = 0; g.stun(e, e.boss ? 2.6 : .8); } if (l.at >= .8 && l.at - STEP < .8) g.events.push({ e: 'pop', captain: l.kind, x: l.x, y: l.y, r: way.big(g, l) }); if (l.at < 1.5) return; l.act = 'idle'; l.at = 0; }
  const near = g.enemies.filter(e => far(e.x, e.y, l.x, l.y) < way.reach).sort((a, b) => b.pos - a.pos), d = far(l.x, l.y, ...goal);
  if (l.act === 'splash') { if (l.at >= .28 && l.at - STEP < .28 && (near.length || way === WAYS.lofi)) way.swing(g, l, near); if (l.at < .6) return; l.act = 'idle'; l.at = 0; }
  const gum = g.s.patches.some(p => p.kind === 'ooze' && far(p.x, p.y, l.x, l.y) < p.r) ? .45 : 1;
  const pace = g.paces[who] = d > 8 ? Math.min(way.speed * gum, g.paces[who] + 1500 * STEP, 60 + d * 5) : 0;
  if (d > 8) { const go = Math.min(1, pace * STEP / d), dx = goal[0] - l.x; l.x += dx * go; l.y += (goal[1] - l.y) * go; if (Math.abs(dx) > 4) l.face = dx > 0 ? 1 : -1; if (l.act !== 'walk') { l.act = 'walk'; l.at = 0; } }
  else if (l.act === 'walk') { l.act = 'idle'; l.at = 0; }
  if (near.length && g.rests[who] <= 0 && (d <= 8 || d > 8 && near.length > 1)) { l.act = 'splash'; l.at = 0; l.face = near[0].x >= l.x ? 1 : -1; g.rests[who] = way.rest; }
}

// Helpers. Each holds a climber in place and splashes it; the climber's heat wears it out.
/** How much of an attendant's health one held climber takes a second. */
const BURN: Partial<Record<EnemyKind, number>> = { walker: .07, sprinter: .08, boilover: .15, boulder: .16, furnace: .34, sponge: .11, blower: .1, cinder: .03, stack: .12, mini: .05, medic: .09, mirror: .11 };
function walker(g: Sim, kind: Walker['kind'], tower: number, x: number, y: number, more: Partial<Walker>): Walker { return { id: g.ids++, kind, tower, x, y, face: 1, act: 'walk', health: 1, armour: false, road: 0, pos: 0, post: 0, hold: [], wait: 0, to: null, left: 0, force: 0, ...more }; }
export function fall(g: Sim, w: Walker) { if (w.act === 'down' || w.left) return; g.release(w); w.health = 0; w.act = 'down'; w.wait = REST; }
function up(w: Walker) { w.health = 1; if (w.act === 'down') { w.act = 'walk'; w.wait = 0; } }

/** A bathhouse keeps two attendants at the nearest piece of road. */
export function staff(g: Sim, t: Machine, force: number) {
  const mine = g.helpers.filter(w => w.tower === t.id && !w.left), kind = t.final === 1 ? 'guard' : 'flurry'; for (const w of mine) { w.force = force; w.armour = t.yeti?.head === 'Viking Helmet'; if (w.kind !== 'snowball') w.kind = kind; }
  if (mine.length >= 2 || t.cooldown > 0) return; const road = g.roads[t.road], base = road.near(t.x, t.y).t, side = mine[0] ? (mine[0].post > base ? -1 : 1) : 1, post = Math.min(.95, Math.max(.05, base + side * 30 / road.len)); t.cooldown = 1.4;
  const roll = g.has('tuskBowling'), at = road.at(post); g.helpers.push(walker(g, roll ? 'snowball' : kind, t.id, roll ? at[0] : t.x, roll ? at[1] : t.y, { road: t.road, pos: post, post, force, act: roll ? 'roll' : 'walk' })); g.events.push({ e: 'fire', tower: t.id, kind: 'bathhouse', x: at[0], y: at[1] });
}
export function runHelpers(g: Sim) {
  if (g.tea > 0) { g.tea = Math.max(0, g.tea - STEP); for (const e of g.enemies) { g.cool(e, 15 * STEP, 'air'); e.calm = 1; e.wet = Math.max(e.wet, .5); } for (const w of g.helpers) w.health = Math.min(1, w.health + .3 * STEP); }
  const veils = g.towers.filter(t => t.kind === 'prism' && t.final === 2 && t.hot <= 0 && t.iced <= 0);
  for (const w of g.helpers) {
    const road = g.roads[w.road], len = road.len;
    if (w.act === 'roll') { rolls(g, w); continue; } if (w.kind === 'runner') { runs(g, w); continue; }
    const t = g.towers.find(t => t.id === w.tower)!;
    if (w.act === 'down') { if ((w.wait -= STEP) <= 0) { up(w); w.x = t.x; w.y = t.y; g.events.push({ e: 'fire', tower: t.id, kind: 'bathhouse', x: w.x, y: w.y }); } continue; }
    const spa = t.final === 2, room = w.kind === 'guard' ? 2 : 1, tea = g.towers.some(q => q.kind === 'kettle' && far(q.x, q.y, t.x, t.y) < 330), cool = t.ops.dry > .6 /* brings its own water */ , veil = veils.some(q => far(q.x, q.y, w.x, w.y) < q.range);
    const held = w.hold.map(id => g.enemies.find(e => e.id === id)).filter(e => !!e && e.heat > 0 && e.stay > 0 && far(e.x, e.y, w.x, w.y) < 80) as Climber[];
    for (const e of g.enemies) { if (e.road !== w.road || e.heat <= 0 || g.flies(e)) continue; const d = Math.abs(e.pos - w.pos) * len; if (e.boss) { if (d < 52 && e.seen > .5) fall(g, w); continue; }
      if (held.length < room && !held.includes(e) && d < 44 && e.stay <= 0 && e.seen > .5 && far(w.x, w.y, ...road.at(w.pos)) < 60) held.push(e); }
    if ((w.act as string) === 'down') continue; w.hold = held.map(e => e.id);
    for (const e of held) { e.stay = Math.max(e.stay, .15); w.health -= (cool && (e.kind === 'furnace' || e.kind === 'boilover') ? .03 : BURN[e.kind] ?? .1) * (veil ? .35 : 1) * (w.kind === 'guard' ? .45 : 1) * (w.armour ? .8 : 1) * STEP; }
    w.wait -= STEP;
    if (held.length) { w.face = held[0].x >= w.x ? 1 : -1; if (w.wait <= 0) { w.wait = tea ? .57 : .8; w.act = 'splash'; for (const e of held) { g.cool(e, w.force, 'ladle', t.ops); e.wet = 2.5; } } else if (w.wait < .4) w.act = 'hold'; }
    else { w.health = Math.min(1, w.health + .06 * STEP); const [x, y] = road.at(w.post), d = far(w.x, w.y, x, y); w.pos = w.post; if (d > 5) { const go = Math.min(1, WALK * STEP / d); if (Math.abs(x - w.x) > 3) w.face = x > w.x ? 1 : -1; w.x += (x - w.x) * go; w.y += (y - w.y) * go; w.act = 'walk'; } else w.act = 'hold'; }
    if (spa) { for (const e of g.enemies) if (!g.flies(e) && far(e.x, e.y, w.x, w.y) < 120) { g.cool(e, w.force * .45 * STEP, 'air', t.ops); e.chill = Math.max(e.chill, .3); } for (const q of g.helpers) if (far(q.x, q.y, w.x, w.y) < 160) q.health = Math.min(1, q.health + .05 * STEP); }
    if (w.health <= 0) fall(g, w);
  }
  g.helpers = g.helpers.filter(w => w.left >= 0);
}
/** Snowballs and walruses: straight down the road, through whoever is in the way. */
function rolls(g: Sim, w: Walker) { const road = g.roads[w.road], ball = w.kind === 'snowball'; w.pos -= (ball ? 340 : 520) * STEP / road.len; const [x, y] = road.at(Math.max(0, w.pos)); if (Math.abs(x - w.x) > .5) w.face = x > w.x ? 1 : -1; w.x = x; w.y = y;
  for (const e of g.enemies) if (e.road === w.road && e.heat > 0 && !g.flies(e) && !w.hold.includes(e.id) && far(e.x, e.y, x, y) < 74) { w.hold.push(e.id); g.cool(e, ball ? 40 : w.force * (e.boss ? 2 : 1), 'cube'); e.wet = 2; g.knock(e, ball ? 60 : 150); g.stun(e, .7); }
  if (ball ? w.hold.length >= 3 || w.pos < w.post - 620 / road.len || w.pos <= 0 : w.pos <= 0) { w.hold = []; if (ball) { w.kind = 'flurry'; w.act = 'walk'; w.pos = w.post; } else w.left = -1; } }
/** Bucket runners: in from the side, one bucket each, and out again. */
function runs(g: Sim, w: Walker) { const [x, y] = w.to!, d = far(w.x, w.y, x, y), go = Math.min(1, 420 * STEP / (d || 1)); if (Math.abs(x - w.x) > 3) w.face = x > w.x ? 1 : -1; w.x += (x - w.x) * go; w.y += (y - w.y) * go; if (d > 12) return;
  if (w.left === 2) { w.left = 1; w.act = 'splash'; w.wait = .3; for (const e of g.enemies) if (!g.flies(e) && far(e.x, e.y, x, y) < 92) { g.find(e, 4); g.cool(e, w.force, 'ladle'); e.wet = 3; } g.events.push({ e: 'splash', x, y }); }
  else if (w.act === 'splash') { if ((w.wait -= STEP) <= 0) { w.act = 'walk'; w.to = [x < 540 ? -90 : 1170, y - 30]; } } else w.left = -1; }

// The bag
export function useSupply(g: Sim, c: Extract<Command, { c: 'supply' }>, who: Player) {
  const s = g.s, take = (kind: SupplyKind) => { if (s.supply[kind]) { s.supply[kind]!--; return true; } return g.pay(PRICES.supply[kind]); }, x = +(c.x ?? NaN), y = +(c.y ?? NaN), here = Number.isFinite(x) && Number.isFinite(y); let at: Pt = [s.captain.x, s.captain.y];
  if (c.kind === 'portableWeir') { const cell = Math.floor(c.at ?? -1), bed = c.bed ?? -1; if (!g.channels[bed] || !(cell > 2 && cell < CELLS - 2) || s.portable.some(p => p.bed === bed)) return g.nope('busy'); if (!take(c.kind)) return;
    s.portable.push({ bed, cell, left: 9 }); g.channels[bed].shut.add(cell); g.events.push({ e: 'weir', weir: -1, bed, closed: true }); return; }
  if (c.kind === 'bucketBrigade') { const n = here ? g.roadNear(x, y) : null; if (!n || n.d > 130) return g.nope('wrongPad'); if (!take(c.kind)) return; const road = g.roads[n.road], [cx] = road.at(n.t), from = cx < 540 ? -80 : 1160; at = road.at(n.t);
    for (let i = 0; i < 6; i++) { const to = road.at(Math.min(.96, Math.max(.02, n.t + (i - 2.5) * 74 / road.len))); g.helpers.push(walker(g, 'runner', 0, from + (from < 0 ? -1 : 1) * i * 46, to[1] - 20, { road: n.road, to, left: 2, force: 46 })); } }
  else if (c.kind === 'bathMat') { if (!g.helpers.some(w => !w.left && w.health < 1)) return g.nope('busy'); if (!take(c.kind)) return; for (const w of g.helpers) up(w); }
  else if (c.kind === 'glacierMirror') { const t = g.towers.find(t => t.id === c.tower); if (!t || t.copy || t.iced) return g.nope('busy'); if (!take(c.kind)) return; const nx = t.x + (t.x > 540 ? -94 : 94), ny = t.y - 34; at = [nx, ny];
    g.towers.push({ ...t, id: g.ids++, pad: -1, x: nx, y: ny, yeti: null, copy: 12, cooldown: .5, warmth: 0, hot: 0, echo: 0, pour: 0, tied: [] }); }
  else if (c.kind === 'corkPlug') { if (!here || !plug(g, x, y, false)) return g.nope('wrongPad'); if (!take(c.kind)) return; plug(g, x, y, true); at = [x, y]; }
  else if (c.kind === 'chilledLadle') { const l = who && s.mate ? s.mate : s.captain; if (l.pop >= 1 || l.act === 'pop') return g.nope('busy'); if (!take(c.kind)) return; l.pop = 1; at = [l.x, l.y]; }
  else return;
  g.events.push({ e: 'supply', kind: c.kind, x: at[0], y: at[1] });
}

// Traps
const USES = { stickyRice: 5, teaStand: 6, soapstone: 6, iceGrate: 4 };
export function useTrap(g: Sim, c: Extract<Command, { c: 'trap' }>) {
  if (!USES[c.kind] || !Number.isFinite(c.x + c.y)) return; if (g.traps.length >= 8) return g.nope('busy'); let x = 0, y = 0, road = -1, bed = -1, cell = -1, pos = -1;
  if (c.kind === 'iceGrate') { let best = 75; g.cells.forEach((line, b) => line.forEach((p, i) => { const d = far(c.x, c.y, ...p); if (d < best && i > 1 && i < CELLS - 1) { best = d; bed = b; cell = i; [x, y] = p; } })); if (bed < 0) return g.nope('wrongPad'); }
  else { const n = g.roadNear(c.x, c.y); if (n.d > 110 || n.t < .04 || n.t > .93) return g.nope('wrongPad'); road = n.road; pos = n.t; [x, y] = g.roads[road].at(pos); }
  if (g.traps.some(t => far(t.x, t.y, x, y) < 105)) return g.nope('busy'); if (!g.pay(PRICES.trap[c.kind])) return;
  g.traps.push({ id: g.ids++, kind: c.kind, road, bed, x, y, left: USES[c.kind], cell, pos, wait: 0 }); g.events.push({ e: 'trap', kind: c.kind, x, y, sprung: false });
}
export function runTraps(g: Sim) {
  trip(g); for (const t of g.traps) { t.wait -= STEP; if (t.road < 0 || t.wait > 0) continue;
    const e = g.enemies.find(e => e.road === t.road && visible(e) && !g.flies(e) && !e.traps.includes(t.id) && e.stay <= 0 && far(e.x, e.y, t.x, t.y) < 52 && (t.kind !== 'teaStand' || (!e.boss && e.heat > e.max * .5))); if (!e || t.left <= 0) continue; e.traps.push(t.id); t.left--; t.wait = t.kind === 'soapstone' ? .05 : .2;
    if (t.kind === 'stickyRice') e.stay = e.boss ? 1 : 3; else if (t.kind === 'teaStand') { e.stay = 2; e.calm = 5; g.cool(e, 34, 'cup'); } else { g.knock(e, 165); g.events.push({ e: 'slip', x: e.x, y: e.y }); } g.events.push({ e: 'trap', kind: t.kind, x: t.x, y: t.y, sprung: true }); }
  g.traps = g.traps.filter(t => t.left > 0);
}
