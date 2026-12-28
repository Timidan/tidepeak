// Everyone who climbs: how each kind walks, what it does to the machines and the water, and what the bosses are up to.
import { STEP, type EnemyKind } from '../shared/seam.ts';
import { ENEMIES, RARE_PAYS } from './data.ts';
import { fall } from './folk.ts';
import { far } from './line.ts';
import { SETTLE, type Climber, type Sim } from './sim.ts';
import { fork, locked } from './twists.ts';

const HIGH = 118, HAUL = 430; // how high a glider flies, how fast a rope drags

export function spawn(g: Sim, kind: EnemyKind, road: number, pos = 0): Climber {
  const k = ENEMIES[kind], heat = g.heatNow(kind), at = g.roads[road].at(pos), crowd = g.setup.crowd, boss = !!k.boss, rare = kind === 'walker' && g.s.wave > 2 && !g.guest && g.setup.rare; if (rare) g.guest = true;
  const e: Climber = { id: g.ids++, kind, boss, high: kind === 'glider' ? HIGH : 0, seen: kind === 'wraith' ? .08 : 1, size: 1, guard: kind === 'boulder' || kind === 'bubble' || kind === 'origami' ? 1 : 0, held: 0, yeti: (boss && g.setup.bosses[kind as keyof typeof g.setup.bosses]) || rare || crowd[Math.floor(g.rand() * crowd.length)], road, pos, x: at[0], y: at[1], heat, max: heat, wet: 0, frozen: 0, slow: 0, stun: 0, rung: 0, shake: 0, snow: 0, grit: 0, slide: 0,
    gait: boss ? 1 : .88 + g.rand() * .24, lane: boss ? 0 : (g.enemies.length % 2 ? 1 : -1) * (14 + g.rand() * 32) /* side by side where there is room, so nobody hides behind the one in front */,
    down: 0, shown: 0, calm: 0, stay: 0, haul: -1, chill: 0, clock: kind === 'jackfrost' ? 5 : 0, count: 0, traps: [], base: heat, saved: false };
  g.enemies.push(e); if (boss) g.events.push({ e: 'boss', enemy: { ...e } }); return e;
}

export function runClimbers(g: Sim) {
  const s = g.s, gone = new Set<number>(), queens = g.enemies.filter(e => e.kind === 'queen'), fallen: Climber[] = [];
  const dry = g.roads.map((_, road) => { const mine = g.fords.filter(f => f.road === road); return mine.length > 0 && mine.every(f => g.channels[f.bed].v[f.cell] < .2); }); // dry stone is quick to climb
  for (const ch of g.channels) ch.wind.clear();
  for (const e of g.enemies) {
    const k = ENEMIES[e.kind], len = g.roads[e.road].len, big = k.flood ?? 1, up = g.flies(e);
    for (const t of ['wet', 'stun', 'slow', 'rung', 'shake', 'grit', 'snow', 'down', 'shown', 'calm', 'stay', 'chill'] as const) e[t] = Math.max(0, e[t] - STEP);
    let speed = k.speed * e.gait * (e.slow > 0 ? .55 : 1) * (dry[e.road] && !up ? 1.25 : 1), shove = 0, drank = false;
    if (e.chill > 0) speed *= .8; if (e.kind === 'skater' && e.wet > 0) speed *= 1.7; if (queens.some(q => q !== e && far(q.x, q.y, e.x, e.y) < 320)) speed *= 1.3;
    if (!up) for (const f of g.fords) { if (f.road !== e.road) continue; const d = Math.abs(f.at - e.pos) * len; if (d > 170) continue; const ch = g.channels[f.bed], v = ch.v[f.cell];
      if (g.frozen > 0) { if (d < 70 && v > .3) speed *= .7; continue; }
      if (g.floods(f.bed, f.cell)) { shove = Math.max(shove, 150 * big); e.wet = 3; g.cool(e, 22 * STEP, 'flood'); grate(g, e, f.bed, f.cell); if (Math.floor(s.t * 4) !== Math.floor((s.t - STEP) * 4)) g.events.push({ e: 'splash', x: e.x, y: e.y }); }
      else if (d < 62 && v > .25) { e.wet = 3; if (e.kind === 'sponge') { drank = true; const sip = Math.min(e.base * 2.2 - e.max, 26 * Math.min(v, 2) * STEP); e.max += sip; e.heat += sip; ch.v[f.cell] *= .97; } if (e.kind !== 'skater') speed *= v > 1.6 ? .4 : .62; g.cool(e, (2 + 2 * Math.min(v, 3)) * (1 + ch.cold[f.cell]) * STEP, 'ford'); }
      if (e.kind === 'volcanic' && d < 30 && v > .1 && !g.vents.some(q => q.bed === f.bed && q.cell === f.cell)) { g.vents.push({ bed: f.bed, cell: f.cell, wait: 40 }); const cell = Math.max(1, f.cell); s.plugs.push({ bed: f.bed, cell, left: 11 }); ch.shut.add(cell - 1); g.events.push({ e: 'dry', bed: f.bed }); g.events.push({ e: 'evaporate', x: f.x, y: f.y }); } }
    if (!up) for (const p of s.patches) if (p.road === e.road && p.kind !== 'ooze' && far(e.x, e.y, p.x, p.y) < p.r) {
      if (p.kind === 'puddle') { e.wet = 2; g.cool(e, 5 * STEP, 'ford'); } else if (p.kind === 'mat' || p.kind === 'spring') { e.wet = 1; e.calm = 1; speed *= .55; g.cool(e, (p.kind === 'mat' ? 8 : 24) * STEP, 'air'); }
      else if (e.kind === 'skater' && p.kind !== 'snow') speed *= 1.2; else speed *= p.kind === 'ice' ? .5 : p.kind === 'snow' ? .45 : .6; }
    if (e.frozen > 0) { e.frozen = Math.max(0, e.frozen - STEP); speed = 0; } if (e.stun > 0 || e.stay > 0) speed = 0;
    if (shove) e.slide = Math.max(e.slide, e.slide + (shove - e.slide) * .3); else e.slide *= SETTLE; if (e.slide < 4) e.slide = 0;
    if (e.haul >= 0) { e.pos = Math.max(e.haul, e.pos - HAUL * STEP / len); if (e.pos <= e.haul) { e.haul = -1; const f = g.fords.find(f => f.road === e.road && Math.abs(f.at - e.pos) * len < 80); if (f) { e.wet = 3; g.events.push({ e: 'splash', x: e.x, y: e.y }); grate(g, e, f.bed, f.cell); } } }
    else e.pos = Math.max(0, e.pos + (speed * Math.max(0, 1 - e.slide / 60) - e.slide) * STEP / len);
    fork(g, e); [e.x, e.y] = g.stand(e);
    nature(g, e, drank); if (e.boss) trick(g, e);
    if (e.heat <= 0) { gone.add(e.id); s.score += Math.round(e.base / 10); s.shards += e.yeti === g.setup.rare ? RARE_PAYS : k.shards; for (const t of g.towers) if (t.ops.skim && far(e.x, e.y, t.x, t.y) < t.range && g.rand() < t.ops.skim) s.shards += 2; s.captain.pop = Math.min(1, s.captain.pop + .025); if (s.mate) s.mate.pop = Math.min(1, s.mate.pop + .025); locked(g, e);
      if (e.kind === 'stack') { g.events.push({ e: 'split', enemy: { ...e } }); fallen.push(e); continue; }
      g.cooledCount++; const tub = (g.cooledCount - 1) % g.setup.layout.tubs.length; s.soaking = [...s.soaking.filter(q => q.tub !== tub), { yeti: e.yeti, tub }]; g.events.push({ e: 'cooled', enemy: { ...e }, tub });
      if (g.has('tubVolley') && g.cooledCount % 5 === 0) volley(g, tub, e.id); if (e.kind === 'dam') g.open = 6; }
    else if (e.pos >= 1) { gone.add(e.id); g.lose(k.lives); g.events.push({ e: 'leak', enemy: { ...e } }); }
  }
  if (gone.size) g.enemies = g.enemies.filter(e => !gone.has(e.id));
  for (const e of fallen) for (let i = 0; i < 3; i++) { const m = spawn(g, 'mini', e.road, Math.max(0, e.pos - .012 * i)); m.lane = (i - 1) * 34; m.stun = .35 + .1 * i; [m.x, m.y] = g.stand(m); }
  for (const v of g.vents) v.wait -= STEP; g.vents = g.vents.filter(v => v.wait > 0);
}

/** What each kind does just by being there. */
function nature(g: Sim, e: Climber, drank: boolean) {
  const { kind } = e, near = (x: number, y: number, r: number) => far(e.x, e.y, x, y) < r; let working = false;
  if (kind === 'glider') e.high = g.flies(e) ? Math.min(HIGH, e.high + 90 * STEP) : Math.max(0, e.high - 460 * STEP);
  if (kind === 'wraith') e.seen += ((e.shown > 0 || e.frozen > 0 ? 1 : .08) - e.seen) * .2;
  if (kind === 'boulder') e.guard = e.rung > 0 ? 0 : 1; // a bell cracks the stone while it sounds
  if (kind === 'sponge') { if (!drank && e.wet <= 0 && e.max > e.base) { const d = Math.min(e.max - e.base, 14 * STEP); e.heat -= d * e.heat / e.max; e.max -= d; } e.size = 1 + .46 * (e.max / e.base - 1); }
  if (kind === 'blower' && e.frozen <= 0) for (const [i, ch] of g.channels.entries()) for (let c = 0; c < ch.v.length; c++) { const p = g.cells[i][c]; if (near(p[0], p[1], 210)) ch.wind.add(c); }
  if (kind === 'furnace' && e.frozen <= 0) for (const t of g.towers) if (!t.copy && near(t.x, t.y, 230)) { t.warmth += 2 * STEP; if (t.warmth < 3 || t.hot > 0) continue; // it loses one step of warmth a step by itself
    if (g.has('boilingBackfire')) { t.warmth = -5; g.events.push({ e: 'backfire', tower: t.id, x: t.x, y: t.y }); for (const q of g.enemies) if (far(q.x, q.y, t.x, t.y) < 240) { g.cool(q, q === e ? 150 : 40, 'pulse'); q.wet = 2.5; } }
    else { t.warmth = 0; t.hot = 4; g.events.push({ e: 'overheat', tower: t.id, x: t.x, y: t.y }); } }
  if (kind === 'medic' && e.frozen <= 0 && e.stun <= 0) for (const q of g.enemies) if (q !== e && q.heat > 0 && q.heat < q.max && q.calm <= 0 && q.wet <= 1 && near(q.x, q.y, 200)) { q.heat = Math.min(q.max, q.heat + (q.boss ? 7 : 14) * STEP); working = true; }
  e.held = working ? -1 : e.stay;
}

function trick(g: Sim, e: Climber) {
  const s = g.s; e.clock += STEP;
  if (e.kind === 'jackfrost' && e.clock > 11) { const best = g.towers.filter(t => !t.iced && !t.copy).sort((a, b) => g.worth(b) - g.worth(a) || a.id - b.id)[0]; if (best) { e.clock = 0; best.iced = 2; best.thaw = 12; g.events.push({ e: 'ice', tower: best.id, x: best.x, y: best.y }); } }
  else if (e.kind === 'bubble') { if (!e.saved && e.guard <= 0 && e.heat < e.max / 2) { e.saved = true; e.guard = 1; } }
  else if (e.kind === 'phantom') { const gone = e.clock > 5; if (e.clock > 6.6) e.clock = 0; if (gone) { e.stay = 0; e.stun = 0; } e.seen += ((gone ? 0 : 1) - e.seen) * .35; }
  else if (e.kind === 'matrix' && e.clock > 11.4) { if (e.clock < 12) { e.stun = .1; return; } const others = g.enemies.filter(q => !q.boss && q.heat > 0 && q.pos < .92 && !g.flies(q)), across = others.filter(q => q.road !== e.road), q = (across.length ? across : others).sort((a, b) => b.pos - a.pos)[0]; e.clock = q ? 0 : 9; if (!q) return;
    const a: [number, number] = [e.x, e.y], b: [number, number] = [q.x, q.y]; [e.road, q.road] = [q.road, e.road]; [e.pos, q.pos] = [q.pos, e.pos]; [e.x, e.y] = g.stand(e); [q.x, q.y] = g.stand(q); g.events.push({ e: 'swap', a, b }); }
  else if (e.kind === 'slime' && e.clock > 1.2) { e.clock = 0; g.patch('ooze', e.road, e.x, e.y, 62, 10); }
  else if (e.kind === 'zeues' && e.clock > 13) { if (!e.count) { e.count = 1; e.stay = 1.6; } if (e.clock < 14.6) { e.held = 14.6 - e.clock; return; } e.clock = 0; e.count = 0; const v = Math.floor(g.rand() * s.valves.length); g.events.push({ e: 'bolt', valve: v }); g.turn(v); }
  else if (e.kind === 'origami' && e.guard < 1) { const flat = e.guard < .5; e.guard = Math.min(1, e.guard + 1.4 * STEP); if (flat && e.guard >= .5) g.events.push({ e: 'unfold', x: e.x, y: e.y }); }
  else if (e.kind === 'legend' && e.clock > 15) { e.clock = 0; g.events.push({ e: 'rogue', x: e.x, y: e.y, r: 340 }); for (const w of g.helpers) if (far(w.x, w.y, e.x, e.y) < 340) fall(g, w); for (const [i, c] of [s.captain, s.mate].entries()) if (c && far(c.x, c.y, e.x, e.y) < 340) g.goals[i] = [c.x, Math.min(2140, c.y + 190)]; }
  else if (e.kind === 'dam') for (const [i, p] of g.setup.layout.pads.entries()) if (!g.smashed.has(i) && far(e.x, e.y, ...p.at) < 190) { const t = g.towers.find(t => t.pad === i); g.smashed.add(i); if (t) g.remove(t); if (s.twist.k === 'dam') s.twist.smashed.push(i); g.events.push({ e: 'smash', tower: t?.id ?? 0, x: p.at[0], y: p.at[1] }); }
}

/** An ice grate freezes whoever is dragged or washed over it. */
function grate(g: Sim, e: Climber, bed: number, cell: number) { const t = g.traps.find(t => t.kind === 'iceGrate' && t.bed === bed && Math.abs(t.cell - cell) < 6 && t.left > 0); if (!t || e.frozen > 0 || e.boss) return; t.left--; g.ice(e, 3); g.events.push({ e: 'trap', kind: 'iceGrate', x: t.x, y: t.y, sprung: true }); }
/** Someone stands up in the tub and throws an ice cube at whoever leads. */
function volley(g: Sim, tub: number, not: number) { const [x, y] = g.setup.layout.tubs[tub], e = g.enemies.filter(e => e.id !== not && e.heat > 0 && !g.flies(e)).sort((a, b) => b.pos - a.pos)[0]; if (e) g.shots.push({ id: g.ids++, kind: 'cube', tower: 0, x, y, z: 60, tx: e.x, ty: e.y, left: 1, total: 1, from: [x, y], target: 0, amount: 90, r: 85, knock: 20, ice: false, hops: 0, hit: [] }); }
