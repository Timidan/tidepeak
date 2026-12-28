// Each level's own rule.
import { CELLS, STEP, type Layout, type Twist } from '../shared/seam.ts';
import { far } from './line.ts';
import type { Climber, Sim } from './sim.ts';

const VENT = 25 /* seconds for a vent to fill */, BLIND = 320, OPEN = 5, SHUT = 14, RINGS = [300, 380, 460], TIDE = .22 /* how fast the sea comes in */, LOCK = 330, FULL_SCALE = 42;

export function startTwist(L: Layout): Twist {
  switch (L.id) {
    case 'glass': return { k: 'glass', plugs: L.spots.map(() => ({ open: 0, ready: 0 })), cracks: [] };
    case 'baths': return { k: 'baths', vents: L.spots.map((_, i) => ({ rise: .2 * i, blow: 0, doused: false })) };
    case 'drydock': return { k: 'drydock', tide: 0, rudder: 0 };
    case 'cistern': return { k: 'cistern', locks: L.spots.map(p => ({ pad: L.pads.map((q, i) => ({ i, d: q.locked ? far(...q.at, ...p) : 1e9 })).sort((a, b) => a.d - b.d)[0].i, pips: 0, left: 0, open: false })) };
    case 'whirl': return { k: 'whirl', ring: 1, turn: 0, power: .5 };
    case 'cascade': return { k: 'cascade', heat: 0, water: 0, level: false, ready: 0 };
    case 'dam': return { k: 'dam', cracks: L.spots.map(() => ({ flow: 0 })), smashed: [] };
    default: return { k: 'cork' };
  }
}
/** The channel and cell nearest to a spot. Worked out once for each level. */
const known = new WeakMap<Sim, { bed: number; cell: number; d: number }[]>();
function taps(g: Sim) { let list = known.get(g); if (!list) known.set(g, list = g.setup.layout.spots.map(([x, y]) => { let best = { bed: 0, cell: 0, d: 1e9 }; g.cells.forEach((line, bed) => line.forEach((p, cell) => { const d = far(x, y, ...p); if (d < best.d) best = { bed, cell, d }; })); return best; })); return list; }
const corks = new WeakMap<Sim, number[]>(), corked = (g: Sim) => { let c = corks.get(g); if (!c) corks.set(g, c = g.setup.layout.spots.map(() => 0)); return c; };

export function runTwist(g: Sim) {
  const s = g.s, w = s.twist, L = g.setup.layout; if (w.k === 'cork') return; const busy = s.phase === 'wave', cork = corked(g); for (let i = 0; i < cork.length; i++) cork[i] = Math.max(0, cork[i] - STEP);
  if (w.k === 'glass') { // an open plug empties the bridge onto the road below; a cracked one leaks for good
    for (const [i, p] of w.plugs.entries()) { p.ready = Math.max(0, p.ready - STEP); if (p.open <= 0) continue; p.open -= STEP; const at = taps(g)[i], ch = g.channels[at.bed], fell = ch.v[at.cell]; pourOn(g, L.spots[i], 105, fell > .15 && g.frozen <= 0 ? Math.min(2.2, .55 + .5 * fell) : 0); if (g.frozen <= 0) for (let c = at.cell; c < Math.min(CELLS, at.cell + 2); c++) ch.v[c] *= .2; }
    for (const e of g.enemies) if (e.kind === 'boulder' && !e.traps.includes(-1)) for (const [i, p] of L.spots.entries()) if (far(e.x, e.y, ...p) < 46) { const at = taps(g)[i]; e.traps.push(-1); if (!w.cracks.some(c => c.bed === at.bed && c.cell === at.cell)) { w.cracks.push({ bed: at.bed, cell: at.cell }); g.events.push({ e: 'crack', x: p[0], y: p[1] }); } }
    if (g.frozen <= 0) for (const c of w.cracks) { const ch = g.channels[c.bed]; if (ch.v[c.cell] > .15) { ch.v[c.cell] *= .93; const p = g.cells[c.bed][c.cell]; for (const e of g.enemies) if (!g.flies(e) && far(e.x, e.y, ...p) < 70) { e.wet = 2.5; e.slow = Math.max(e.slow, .2); g.cool(e, 5 * STEP, 'ford'); } } }
  } else if (w.k === 'baths') for (const [i, v] of w.vents.entries()) { const at = taps(g)[i], over = g.frozen <= 0 && g.channels[at.bed].v[at.cell] > .7; v.doused = over || cork[i] > 0; if (v.blow > 0) { v.blow -= STEP; continue; } if (!busy) continue;
    v.rise = Math.max(0, Math.min(1, v.rise + (v.doused ? (cork[i] > 0 ? 0 : -.12) : 1 / VENT) * STEP)); if (v.rise < 1) continue; v.rise = 0; v.blow = 1.2; const [x, y] = L.spots[i]; g.events.push({ e: 'steam', x, y }); for (const t of g.towers) if (far(t.x, t.y, x, y) < BLIND && !t.ops.clear) t.blinded = 6; }
  else if (w.k === 'drydock') { const high = busy ? Math.floor((s.wave - 1) / 2) % 2 === 1 : w.tide > .5, was = w.tide; w.tide = Math.min(1, Math.max(0, w.tide + (high ? 1 : -1) * TIDE * STEP * (high === w.tide > .5 && (was === 0 || was === 1) ? 0 : 1))); if ((was > .5) !== (w.tide > .5)) g.events.push({ e: 'tide', up: w.tide > .5 });
    const line = 2330 - w.tide * 640; for (const t of g.towers) t.drowned = t.y > line + 40; for (const e of g.enemies) if (!g.flies(e) && e.y > line) { e.wet = Math.max(e.wet, 1.5); if (e.kind !== 'sponge') e.slow = Math.max(e.slow, .15); g.cool(e, 4 * STEP, 'ford'); }
    const at = taps(g)[0], dry = g.channels[at.bed].v[at.cell] < .2, before = w.rudder; w.rudder = Math.min(1, Math.max(0, w.rudder + (dry ? .3 : -.3) * STEP)); if ((before > .5) !== (w.rudder > .5)) g.events.push({ e: 'rudder', open: w.rudder > .5 }); }
  else if (w.k === 'cistern') { for (const l of w.locks) if (!l.open && l.left > 0 && (l.left -= STEP) <= 0) { l.left = 0; l.pips = 0; } }
  else if (w.k === 'whirl') { const last = g.channels[g.channels.length - 1], [x, y] = L.spots[0]; w.power += (.45 + .55 * Math.min(1.4, g.frozen > 0 ? 0 : last.v[24]) - w.power) * .05; w.turn += w.power * 1.5 * STEP; const r = RINGS[w.ring]; for (const e of g.enemies) { if (g.flies(e)) continue; const d = far(e.x, e.y, x, y); if (Math.abs(d - r) < 48) { e.wet = 1.5; if (e.kind !== 'skater') e.slow = Math.max(e.slow, .15); g.cool(e, 15 * w.power * STEP, 'ford'); } } }
  else if (w.k === 'cascade') { let hot = 0, pool = 0; for (const e of g.enemies) hot += Math.max(0, e.heat); for (const ch of g.channels) for (let c = 0; c < CELLS; c++) pool += Math.max(0, ch.v[c] - 1.05) * ch.wide[c]; w.heat += (Math.min(1, hot / (g.heatNow('walker') * 16)) - w.heat) * .08; w.water += (Math.min(1, pool / FULL_SCALE) - w.water) * .08; w.ready = Math.max(0, w.ready - STEP); w.level = w.ready <= 0 && w.heat > .12 && Math.abs(w.heat - w.water) < .1; }
  else if (w.k === 'dam') for (const [i, c] of w.cracks.entries()) { const at = taps(g)[i], due = s.wave > 2 * i + 2 || (g.enemies.some(e => e.kind === 'dam' && far(e.x, e.y, ...L.spots[i]) < 420)); if (due && c.flow === 0) g.events.push({ e: 'crack', x: L.spots[i][0], y: L.spots[i][1] }); if (due && cork[i] <= 0) c.flow = Math.min(1, Math.max(.01, c.flow + STEP / 6)); else if (cork[i] > 0) c.flow = Math.max(.01, c.flow - STEP); if (c.flow > .1 && g.frozen <= 0) { g.channels[at.bed].add(Math.max(1, at.cell), .16 * c.flow); pourOn(g, L.spots[i], 80, .35 * c.flow); } }
}
/** Falling water on whoever stands below. */
function pourOn(g: Sim, [x, y]: [number, number], r: number, hard: number) { if (hard <= 0) return; for (const e of g.enemies) if (!g.flies(e) && far(e.x, e.y, x, y) < r) { e.wet = 3; g.cool(e, 34 * hard * STEP, 'flood'); if (e.frozen <= 0) e.slide = Math.max(e.slide, 95 * hard); if (g.steps % 9 === 0) g.events.push({ e: 'splash', x: e.x, y: e.y }); } }

export function tapTwist(g: Sim, spot: number) {
  const s = g.s, w = s.twist, at = g.setup.layout.spots[spot]; if (!at) return;
  if (w.k === 'glass') { const p = w.plugs[spot]; if (p.ready > 0) return g.nope('cooling'); p.open = OPEN; p.ready = SHUT; g.events.push({ e: 'fill', x: at[0], y: at[1] }); }
  else if (w.k === 'whirl') { w.ring = ((w.ring + 1) % 3) as 0 | 1 | 2; g.events.push({ e: 'ringMove', ring: w.ring }); }
  else if (w.k === 'cascade') { if (!w.level) return g.nope(w.ready > 0 ? 'cooling' : 'busy'); w.ready = 12; w.level = false; for (const e of g.enemies) { g.find(e, 4); g.cool(e, e.max * (e.boss ? .05 : .3), 'tide'); e.wet = 3; g.knock(e, 85); if (g.flies(e)) g.ground(e, 4); } g.events.push({ e: 'fill', x: at[0], y: at[1] }); }
}
/** A cork in a vent or a crack: is there one here to shut, and shut it. */
export function plug(g: Sim, x: number, y: number, now: boolean): boolean { const { spots } = g.setup.layout, k = g.s.twist.k; if (k !== 'baths' && k !== 'dam') return false; const i = spots.findIndex(p => far(x, y, ...p) < 130); if (i < 0 || corked(g)[i] > 0) return false; if (now) corked(g)[i] = 20; return true; }
/** Somebody was cooled: it may light a pip on an ice lock close by. */
export function locked(g: Sim, e: Climber) { const w = g.s.twist; if (w.k !== 'cistern') return; for (const [i, l] of w.locks.entries()) if (!l.open && far(e.x, e.y, ...g.setup.layout.spots[i]) < LOCK) { l.pips++; l.left = 6; if (l.pips >= 3) { l.open = true; l.left = 0; g.events.push({ e: 'unlock', pad: l.pad }); } } }
/** Where a road splits in two, climbers take the short way if the rudder has left it open. */
export function fork(g: Sim, e: Climber) { const w = g.s.twist; if (w.k !== 'drydock' || w.rudder < .5) return; const ways = g.setup.layout.ways.find(q => q.length > 1 && q[0] === e.road); if (!ways || e.traps.includes(-2)) return; const long = g.roads[ways[0]], short = g.roads[ways[1]], p = long.at(e.pos), n = short.near(...p); if (n.d < 9) { e.count = 1; return; } e.traps.push(-2); if (e.count && n.d < 60) { e.road = ways[1]; e.pos = n.t; } }
