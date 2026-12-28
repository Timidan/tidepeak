// The twelve machines: what each does when it is ready, how they help one another, and what flies through the air.
import { CELLS, STEP, type Shot, type TowerKind } from '../shared/seam.ts';
import { ENEMIES, FORCE, REST } from './data.ts';
import { staff } from './folk.ts';
import { far } from './line.ts';
import type { Trick } from './powers.ts';
import type { Climber, Machine, Sim } from './sim.ts';

const BESIDE = 330; // machines this close help one another
const SHARE = .7;
const THIRSTY: TowerKind[] = ['siphon', 'mortar', 'wheel', 'kettle', 'noodle', 'organ', 'vault'];
const DRINKS = new Set(THIRSTY), PACED = new Set<TowerKind>(['kettle', 'noodle', 'organ']);
const beside = (a: Machine, b: Machine, r = BESIDE) => a !== b && far(a.x, a.y, b.x, b.y) < r;
const first = (a: Climber, b: Climber) => b.pos - a.pos, thick = (e: Climber) => e.kind === 'boilover' && e.rung <= 0 ? 1 : 0;

export function runMachines(g: Sim) {
  const s = g.s, organs = g.towers.filter(t => t.kind === 'organ' && t.hot <= 0 && t.iced <= 0);
  if (g.towers.some(t => t.copy > 0)) { for (const t of g.towers) if (t.copy > 0 && (t.copy -= STEP) <= 0) { t.copy = -1; g.events.push({ e: 'thaw', x: t.x, y: t.y }); } for (const t of g.towers.filter(t => t.copy < 0)) g.remove(t); }
  for (const t of g.towers) { t.beat = organs.some(q => beside(q, t)); t.choir = 1; }
  for (const q of organs) if (q.final === 2) for (const t of g.towers.filter(t => beside(q, t)).sort((a, b) => far(a.x, a.y, q.x, q.y) - far(b.x, b.y, q.x, q.y)).slice(0, 3)) t.choir = 1.3;
  for (const t of [...g.towers]) {
    const ch = g.channels[t.bed], o = t.ops, above = t.kind === 'siphon' ? g.towers.filter(q => q.kind === 'siphon' && q.bed === t.bed && q.cell < t.cell).length : 0 /* siphons on one stream share its pressure */, live = g.frozen > 0 && !o.warm ? 0 : ch.v[t.cell], near = t.kind === 'wheel' && g.towers.some(q => q.kind === 'siphon' && far(q.x, q.y, t.x, t.y) < 260);
    const wants = !DRINKS.has(t.kind) ? 1 : Math.max(o.dry, Math.min(1.5, live) * SHARE ** above) + (near ? .3 : 0); t.power += (Math.min(1.6, wants) - t.power) * .12; t.cheaper = g.price(t, 1000) / 1000; t.blinded = o.clear ? 0 : Math.max(0, t.blinded - STEP);
    t.warmth = Math.max(Math.min(0, t.warmth + STEP), t.warmth - STEP); t.hot = Math.max(0, t.hot - STEP); if (t.iced > 0 && (t.thaw -= STEP) <= 0) { t.iced = 0; g.events.push({ e: 'thaw', x: t.x, y: t.y }); }
    if (t.kind === 'vault') pour(g, t);
    if (t.blinded > 0 || t.hot > 0 || t.iced > 0 || t.drowned) continue;
    const w = o.when, help = g.towers.reduce((k, q) => q !== t && q.ops.near > 1 && far(q.x, q.y, t.x, t.y) < BESIDE ? Math.max(k, q.ops.near) : k, 1), hurry = (w.valve && s.t - g.turned < 5 ? w.valve : 1) * (w.low && s.lives * 2 < s.maxLives ? w.low : 1) * (w.danger && g.enemies.some(e => e.pos > .75) ? w.danger : 1) * (w.boss && g.enemies.some(e => e.boss) ? w.boss : 1);
    const rank = t.final ? 2 + t.final : t.level - 1, force = FORCE[t.kind][rank] * o.force * t.choir, pace = (t.kind === 'siphon' ? (t.power < .1 ? 0 : .2 + .9 * t.power) /* a dry pipe sprays nothing */ : t.kind === 'mortar' ? .2 + .8 * t.power : PACED.has(t.kind) ? (t.power < .05 ? 0 : .5 + .5 * Math.min(1, t.power)) : 1) * o.pace * help * hurry * (t.beat ? 1.12 : 1);
    if (o.rain || o.tax) for (const e of g.enemies) if (e.road === t.road && far(e.x, e.y, t.roadX, t.roadY) < 130) { e.wet = 2; g.cool(e, o.rain * STEP, 'ford'); if (o.tax && e.boss) t.earn += STEP; }
    t.cooldown -= STEP * pace; if (t.kind === 'wheel') earn(g, t);
    if (t.kind === 'bathhouse') { staff(g, t, force); continue; } if (t.kind === 'vault') continue; if (t.kind === 'organ') { organ(g, t, force); continue; } if (t.kind === 'brazier') chill(g, t); if (t.echo > 0 && (t.echo -= STEP) <= 0) ring(g, t, force * .6, 1);
    if (t.cooldown > 0) continue;
    const all = g.enemies.filter(e => e.heat > 0 && far(e.x, e.y, t.x, t.y) < t.range), inside = t.kind === 'bell' || t.kind === 'prism' ? all : all.filter(e => e.seen > .5);
    if (!inside.length) { t.cooldown = 0; t.tied = []; if (t.kind === 'siphon' && g.has('upwardSiphon') && g.frozen <= 0 && ch.v[Math.max(1, t.cell - 1)] < .8) { ch.add(Math.max(1, t.cell - 1), .2); const p = g.beds[t.bed].at((t.cell + .5) / CELLS); aim(t, p[0], p[1]); if (g.steps % 8 === 0) { t.shots++; g.events.push({ e: 'fire', tower: t.id, kind: 'siphon', x: p[0], y: p[1] }); fly(g, t, 'jet', p[0], p[1], .16, 0, 0, 0); } } continue; }
    t.cooldown = REST[t.kind][t.final]; WORK[t.kind]!(g, t, force, inside);
  }
}

const WORK: Partial<Record<TowerKind, (g: Sim, t: Machine, force: number, inside: Climber[]) => void>> = {
  siphon(g, t, force, inside) { const o = t.ops, cold = g.towers.some(q => q.kind === 'brazier' && beside(q, t, 260)), kind = cold ? 'icicle' : 'jet'; if (cold) force *= 1.35;
    inside.sort((a, b) => thick(a) - thick(b) || first(a, b)); const shotsAt = t.final === 2 ? inside.slice(0, 3) : inside.slice(0, 1), lead = shotsAt[0]; aim(t, lead.x, lead.y); t.shots++;
    if (t.final === 1) { for (const e of along(g, t, lead)) { g.cool(e, force, kind, o); e.wet = 2; if (cold) e.slow = Math.max(e.slow, .8); } fly(g, t, kind, lead.x, lead.y, .18, 0, 0, 0); }
    else for (const e of shotsAt) fly(g, t, kind, e.x, e.y, .16, e.id, force, 0);
    if (g.has('mirrorPuddles')) { const m = g.s.patches.find(p => p.kind === 'mirror' && far(p.x, p.y, lead.x, lead.y) < p.r + 30), q = m && g.enemies.filter(e => e !== lead && e.heat > 0 && e.seen > .5 && far(e.x, e.y, m.x, m.y) < 330).sort(first)[0]; if (q) { fly(g, t, kind, q.x, q.y, .24, q.id, force * .8, 0, { from: [m.x, m.y] }); g.events.push({ e: 'glint', x: m.x, y: m.y }); } }
    g.events.push({ e: 'fire', tower: t.id, kind: 'siphon', x: lead.x, y: lead.y }); tricks(g, t, lead, inside, force); },

  mortar(g, t, force, inside) { const o = t.ops, reach = inside.filter(e => far(e.x, e.y, t.x, t.y) > 130 && !g.flies(e)); if (!reach.length) { t.cooldown = .2; return; } reach.sort((a, b) => thick(b) - thick(a) || first(a, b)); const e = reach[0], road = g.roads[e.road], ahead = e.stun > 0 || e.frozen > 0 || e.stay > 0 ? 0 : o.swift ? ENEMIES[e.kind].speed * (e.slow > 0 ? .55 : 1) * .8 : 50 /* aimed by eye at a walking pace, so runners slip past */, at = road.at(e.pos + ahead / road.len); aim(t, at[0], at[1]); t.shots++;
    tricks(g, t, e, reach, force * .5); fly(g, t, 'slush', at[0], at[1], .8, 0, force, (t.final === 1 ? 130 : 92) * o.wide, { knock: (t.final === 1 ? 75 : 12) * o.shove, ice: t.final === 2 }); g.events.push({ e: 'fire', tower: t.id, kind: 'mortar', x: at[0], y: at[1] }); },

  bell(g, t, force, inside) { t.shots++; const lead = inside.slice().sort(first)[0]; ring(g, t, force, 1); tricks(g, t, lead, inside.sort(first), force); if (g.has('chillEcho')) t.echo = .7; g.events.push({ e: 'fire', tower: t.id, kind: 'bell', x: t.x, y: t.y }); },

  wheel(g, t, force, inside) { if (t.power <= .15) return; const reach = inside.filter(e => !g.flies(e)); if (!reach.length) { t.cooldown = 0; return; } const lead = reach.sort(first)[0], mist = g.channels[t.bed].cold[t.cell] > .3; aim(t, lead.x, lead.y); t.shots++; for (const e of reach) { g.cool(e, force * t.power * (mist ? 1.15 : 1), 'spray', t.ops); e.wet = Math.max(e.wet, 1.5); if (t.final === 2 || mist) e.slow = 1; }
    fly(g, t, 'spray', lead.x, lead.y, .35, 0, 0, 0); g.events.push({ e: 'fire', tower: t.id, kind: 'wheel', x: lead.x, y: lead.y }); tricks(g, t, lead, reach, force); },

  brazier(g, t, force, inside) { t.shots++; const lead = inside.sort(first)[0]; for (const e of inside) { g.cool(e, force, 'air', t.ops); e.chill = 1; } tricks(g, t, lead, inside, force); if (t.shots % 3 === 1) g.events.push({ e: 'fire', tower: t.id, kind: 'brazier', x: lead.x, y: lead.y });
    if (t.final === 1 && (t.pulse += .5) >= 3) { const wet = inside.filter(e => e.wet > 0 && e.frozen <= 0); if (wet.length) { t.pulse = 0; for (const e of wet) g.ice(e, e.boss ? .5 : 1.6); g.events.push({ e: 'ring', tower: t.id, x: t.x, y: t.y, r: t.range }); } } },

  kettle(g, t, force, inside) { const lead = inside.sort((a, b) => (b.stay > 0 ? 1 : 0) - (a.stay > 0 ? 1 : 0) || first(a, b))[0]; aim(t, lead.x, lead.y); t.shots++; fly(g, t, 'cup', lead.x, lead.y, .32, lead.id, force, 0, { hops: t.final === 1 ? 5 : 2 }); g.events.push({ e: 'fire', tower: t.id, kind: 'kettle', x: lead.x, y: lead.y }); tricks(g, t, lead, inside, force); },

  harpoon(g, t, force, inside) { const flyer = inside.filter(e => g.flies(e)).sort(first)[0], boss = t.final === 2 ? inside.find(e => e.boss && e.grit <= 0) : null, lead = flyer ?? boss ?? inside.filter(e => e.stay <= 0).sort(first)[0]; if (!lead) { t.cooldown = .3; return; } aim(t, lead.x, lead.y); t.shots++;
    fly(g, t, 'hook', lead.x, lead.y, .24, lead.id, force, 0); g.events.push({ e: 'fire', tower: t.id, kind: 'harpoon', x: lead.x, y: lead.y }); tricks(g, t, lead, inside, force * .5); },

  prism(g, t, force, inside) { const most = t.final === 1 ? 5 : 3; for (const e of inside) if (e.kind === 'wraith') g.find(e, .8);
    const tied = t.tied.map(id => inside.find(e => e.id === id)).filter(e => !!e), more = inside.filter(e => !t.tied.includes(e.id) && e.frozen <= 0).sort(first); while (tied.length < most && more.length) tied.push(more.shift()!); t.tied = tied.map(e => e.id); if (!tied.length) return; if (t.pulse > 0) { t.pulse -= REST.prism[t.final]; return; } // resting after a seal
    const half = (e: Climber) => e.heat <= e.max / 2; t.shots++; for (const e of tied) { g.cool(e, force, 'air', t.ops); g.link('seal', [t.x, t.y - 80], [e.x, e.y - 60], Math.min(1, Math.max(0, 2 - 2 * e.heat / e.max)), REST.prism[t.final] + STEP); }
    if (t.shots % 4 === 1) { aim(t, tied[0].x, tied[0].y); g.events.push({ e: 'fire', tower: t.id, kind: 'prism', x: tied[0].x, y: tied[0].y }); tricks(g, t, tied[0], inside, force); }
    if (tied.filter(half).length < 3) return; g.events.push({ e: 'seal', at: tied.map(e => [e.x, e.y]) }); for (const e of tied) g.ice(e, e.boss ? 1 : 3); t.pulse = 6; t.tied = []; }, // three of them at half heat are enough to snap all shut

  noodle(g, t, force, inside) { const crowd = (e: Climber) => inside.filter(q => far(q.x, q.y, e.x, e.y) < 95).length, lead = inside.sort((a, b) => (g.flies(b) ? 1 : 0) - (g.flies(a) ? 1 : 0) || crowd(b) - crowd(a) || first(a, b))[0], road = g.roads[lead.road], at = g.flies(lead) ? [lead.x, lead.y] : road.at(lead.pos + 34 / road.len); aim(t, at[0], at[1]); t.shots++;
    fly(g, t, 'net', at[0], at[1], .7, 0, force, 95 * t.ops.wide, { ice: t.final === 2, knock: t.final }); g.events.push({ e: 'fire', tower: t.id, kind: 'noodle', x: at[0], y: at[1] }); tricks(g, t, lead, inside, force * .5); },
};

function ring(g: Sim, t: Machine, force: number, wide: number) { const o = t.ops, r = t.range * wide * (g.towers.some(q => q.kind === 'organ' && beside(q, t)) ? 1.5 : 1);
  for (const e of g.enemies) if (e.heat > 0 && far(e.x, e.y, t.x, t.y) < r) { g.find(e, 5); g.cool(e, force, 'spray', o); g.knock(e, (24 + t.level * 5) * o.shove); g.stun(e, t.final === 2 ? .9 : .2); e.rung = Math.max(e.rung, t.final === 1 ? 4 : 1.2); }
  for (const q of g.towers) if (far(q.x, q.y, t.x, t.y) < r) q.blinded = 0; g.events.push({ e: 'ring', tower: t.id, x: t.x, y: t.y, r }); }

/** Breathes in for three beats and lets a cooling wave go on the fourth. */
function organ(g: Sim, t: Machine, force: number) { const beat = g.s.beat, now = Math.floor(beat / 4), wait = (4 - beat % 4) * 60 / 85, turned = now !== Math.floor((beat - STEP * 85 / 60) / 4); t.cooldown = wait; if (!turned || t.power < .1) return;
  const r = t.range * (g.towers.some(q => q.kind === 'bell' && beside(q, t)) ? 1.5 : 1), inside = g.enemies.filter(e => e.heat > 0 && far(e.x, e.y, t.x, t.y) < r); if (!inside.length) return; t.shots++;
  for (const e of inside) { g.cool(e, force * Math.min(1, .5 + .5 * t.power), 'pulse', t.ops); e.wet = Math.max(e.wet, 1.5); if (t.final === 1) e.slow = Math.max(e.slow, 2.9); if (g.has('bassQuake') && g.flies(e)) g.ground(e, 4); }
  g.events.push({ e: 'fire', tower: t.id, kind: 'organ', x: t.x, y: t.y }); g.events.push({ e: 'ring', tower: t.id, x: t.x, y: t.y, r }); tricks(g, t, inside.sort(first)[0], inside, force * .5); }

/** Cold air runs into the water beside a brazier, and two aurora braziers share a beam. */
function chill(g: Sim, t: Machine) { const ch = g.channels[t.bed]; for (let c = 0; c < CELLS; c++) { const p = g.cells[t.bed][c]; if (ch.v[c] > .05 && far(p[0], p[1], t.x, t.y) < 190) ch.cold[c] = Math.max(ch.cold[c], .9); }
  if (t.final !== 2) return; const q = g.towers.filter(q => q.kind === 'brazier' && q !== t && q.hot <= 0 && q.iced <= 0 && far(q.x, q.y, t.x, t.y) < 700).sort((a, b) => far(a.x, a.y, t.x, t.y) - far(b.x, b.y, t.x, t.y))[0]; if (!q || (q.final === 2 && q.id < t.id && g.links.some(l => l.kind === 'aurora' && l.from[0] === q.x && l.to[0] === t.x))) return;
  g.link('aurora', [t.x, t.y], [q.x, q.y], 1, STEP * 1.5); aim(t, q.x, q.y); const long = far(t.x, t.y, q.x, q.y); for (const e of g.enemies) { const a = far(e.x, e.y, t.x, t.y), b = far(e.x, e.y, q.x, q.y); if (a + b < long + 26) { g.cool(e, 34 * STEP, 'air', t.ops); e.slow = Math.max(e.slow, .5); } } }

const FULL = 26; // water in a full vault, in bed cells
/** Fills from the stream, and lets everything out over a second when tapped. */
function pour(g: Sim, t: Machine) { const ch = g.channels[t.bed]; if (t.pour > 0) { const out = Math.min(t.pour, 1.7); t.pour -= out; for (let i = 0; i < 3; i++) ch.add(Math.min(CELLS - 1, t.cell + i), out / 3); return; }
  if (g.frozen > 0 || t.store >= 1) { if (t.store >= 1 && g.has('walrusOverflow')) for (const w of g.helpers) if (far(w.x, w.y, t.x, t.y) < 380) w.health = Math.min(1, w.health + .25 * STEP); return; }
  const flow = Math.max(t.ops.dry, Math.min(1.5, ch.v[t.cell])), pumped = g.towers.some(q => q.kind === 'wheel' && q.final === 1 && q.bed === t.bed); if (flow > .2) { t.store = Math.min(1, t.store + STEP / 25 * flow * t.ops.pace * (pumped ? 2 : 1)); ch.v[t.cell] *= .985; } }
export function letGo(g: Sim, t: Machine) { if (t.kind !== 'vault' || t.hot > 0 || t.iced > 0) return; if (t.store < .25) return g.nope('cooling'); const full = t.store, force = FORCE.vault[t.final ? 2 + t.final : t.level - 1] * t.ops.force * full; t.store = 0; t.pour = FULL * full * (t.final === 1 ? 2 : 1); t.shots++;
  const [x, y] = g.cells[t.bed][Math.min(CELLS - 1, t.cell + 5)]; aim(t, x, y); fly(g, t, 'tide', x, y, .5, 0, 0, 0); g.events.push({ e: 'fire', tower: t.id, kind: 'vault', x, y });
  const near = g.enemies.filter(e => e.heat > 0 && !g.flies(e) && far(e.x, e.y, t.x, t.y) < 270); for (const e of near) { g.cool(e, force * .5, 'tide', t.ops); e.wet = 3; g.knock(e, 90 * full * t.ops.shove); }
  if (t.final === 2) for (const e of g.enemies.filter(e => e.heat > 0 && !near.includes(e)).sort(first).slice(0, 8)) { g.cool(e, force * .5, 'tide', t.ops); e.wet = 3; if (g.flies(e)) g.ground(e, 4); g.events.push({ e: 'splash', x: e.x, y: e.y }); } }

/** The things a yeti does on every n-th shot of its machine. */
function tricks(g: Sim, t: Machine, lead: Climber, inside: Climber[], force: number) { const due = (k: Trick) => t.ops.every.some(([n, what]) => what === k && t.shots % n === 0), o = t.ops, base = Math.max(force, 12);
  if (due('frost') || due('pierce')) { const cut = due('pierce'); for (const e of along(g, t, lead)) { g.cool(e, base * (cut ? 2 : 1.4), 'beam', o); if (!cut) e.slow = Math.max(e.slow, 2.5); } fly(g, t, 'beam', lead.x, lead.y, .2, 0, 0, 0); }
  if (due('big')) g.cool(lead, base * .5, 'jet', o); if (due('twice')) g.cool(lead, base, 'jet', o); if (due('open')) lead.rung = Math.max(lead.rung, 2.5); if (due('stall')) g.stun(lead, .8); if (due('slow')) for (const e of inside) if (far(e.x, e.y, lead.x, lead.y) < 110) e.slow = Math.max(e.slow, 1.8);
  if (due('second')) { const q = inside.find(e => e !== lead); if (q) fly(g, t, 'jet', q.x, q.y, .2, q.id, base * .8, 0); } if (due('push')) for (const e of inside) if (far(e.x, e.y, lead.x, lead.y) < 130) g.knock(e, 34 * o.shove); if (due('back')) g.knock(lead, 190);
  if (due('ripple')) for (const e of inside) g.cool(e, base * .3, 'spray', o); if (due('puddle')) g.patch('puddle', lead.road, lead.x, lead.y, 70, 3); if (due('ice')) g.patch('ice', lead.road, lead.x, lead.y, 80, 2.5); }
function earn(g: Sim, t: Machine) { if (g.s.phase !== 'wave') return; t.earn += STEP * Math.min(1.1, t.power) * (t.final === 1 ? 2 : 1) * (1 + .15 * (t.level - 1)); if (t.earn >= 3) { t.earn -= 3; g.s.shards += 5; } }
function aim(t: Machine, x: number, y: number) { t.aim = Math.atan2(y - t.y, x - t.x); } // only for the picture; the rules never read it
/** Everyone on a straight line from the machine through its target, to the end of its range. */
function along(g: Sim, t: Machine, to: Climber) { const d = far(t.x, t.y, to.x, to.y) || 1, ux = (to.x - t.x) / d, uy = (to.y - t.y) / d; return g.enemies.filter(e => { const f = far(t.x, t.y, e.x, e.y); return f < t.range && e.seen > .5 && far(e.x, e.y, t.x + ux * f, t.y + uy * f) < 42; }); }
type More = { knock?: number; ice?: boolean; hops?: number; hit?: number[]; from?: [number, number] };
export function fly(g: Sim, t: Machine | null, kind: Shot['kind'], tx: number, ty: number, time: number, target: number, amount: number, r: number, m: More = {}) { const from = m.from ?? [t!.x, t!.y]; g.shots.push({ id: g.ids++, kind, x: from[0], y: from[1], z: 90, tx, ty, left: time, total: time, from, target, amount, r, tower: t?.id ?? 0, knock: m.knock ?? 0, ice: m.ice ?? false, hops: m.hops ?? 0, hit: m.hit ?? [] }); }

export function runShots(g: Sim) {
  for (const q of [...g.shots]) { q.left -= STEP; const t = g.towers.find(t => t.id === q.tower), o = t?.ops, target = q.target ? g.enemies.find(e => e.id === q.target) : null; if (target) { q.tx = target.x; q.ty = target.y; }
    const k = Math.min(1, 1 - q.left / q.total); q.x = q.from[0] + (q.tx - q.from[0]) * k; q.y = q.from[1] + (q.ty - q.from[1]) * k; q.z = 90 * (1 - k) + (q.kind === 'slush' || q.kind === 'cube' || q.kind === 'net' ? 4 * 190 * k * (1 - k) : q.kind === 'cup' || q.kind === 'pot' ? 4 * 70 * k * (1 - k) + 40 : 40 * k) + (target?.high ?? 0) * k;
    if (q.left > 0) continue;
    if (target) { g.cool(target, q.amount, q.kind, o); if (q.kind !== 'cup' && q.kind !== 'hook') target.wet = 2; if (q.kind === 'icicle') target.slow = Math.max(target.slow, .8); if (q.kind === 'hook' && t) reel(g, t, target); }
    if (q.kind === 'cup' || q.kind === 'pot') bounce(g, t ?? null, q, target ?? null);
    if (q.r) { let road = 0, hit = false; const net = q.kind === 'net'; for (const e of g.enemies) { const d = far(e.x, e.y, q.tx, q.ty), up = g.flies(e); if (d >= q.r || (up && !net)) continue; const flat = e.snow; g.cool(e, q.amount * (d < q.r * .45 ? 1 : .45) * (e.rung > 0 ? 1.25 : 1) * (flat > 0 && !net ? .35 : 1), q.kind, o); e.wet = 2.5; e.slow = Math.max(e.slow, net ? 2.4 : 1); road = e.road; hit = true;
        if (net) { if (up) g.ground(e, 5); if (q.knock === 1 && !e.boss) e.stay = Math.max(e.stay, up ? 4 : 1.2); } else { e.snow = 1.6; g.knock(e, q.knock); } }
      g.events.push({ e: 'splash', x: q.tx, y: q.ty }); const lies = q.ice || (q.kind === 'slush' && g.has('mirrorPuddles')); if (lies) { if (!hit) road = g.roads.map((r, i) => [r.near(q.tx, q.ty).d, i]).sort((a, b) => a[0] - b[0])[0][1]; if (q.ice) g.patch(net ? 'broth' : 'ice', road, q.tx, q.ty, net ? 105 : 90, net ? 5 : 4); if (!net && g.has('mirrorPuddles')) g.patch('mirror', road, q.tx, q.ty, 70, 6); } }
  }
  g.shots = g.shots.filter(q => q.left > 0);
}
/** A cup or a pot goes on to somebody it hasn't touched yet, and may break on its last bounce. */
function bounce(g: Sim, t: Machine | null, q: Sim['shots'][number], hit: Climber | null) { const at: [number, number] = [q.tx, q.ty], done = [...q.hit, q.target]; if (hit && (t?.final === 2 || q.kind === 'pot')) for (const e of g.enemies) if (far(e.x, e.y, hit.x, hit.y) < 90) e.calm = 5;
  const next = q.hops > 0 ? g.enemies.filter(e => e.heat > 0 && e.seen > .5 && !done.includes(e.id) && far(e.x, e.y, ...at) < 240).sort((a, b) => far(a.x, a.y, ...at) - far(b.x, b.y, ...at))[0] : null;
  if (next) fly(g, t, q.kind, next.x, next.y, .28, next.id, q.amount * .9, 0, { hops: q.hops - 1, hit: done, from: at }); else if (q.kind === 'cup' && g.has('kettleShrapnel')) { const n = g.roadNear(...at); if (n.d < 90) g.patch('shards', n.road, ...at, 62, 5); } }
/** What a harpoon's rope does once it has caught someone. */
function reel(g: Sim, t: Machine, e: Climber) { const end: [number, number] = [e.x, e.y], from: [number, number] = [t.x, t.y]; if (e.heat <= 0) return; if (g.flies(e)) { g.ground(e, 6); g.link('tether', from, end, 1, .5); return; }
  if (e.boss) { if (t.final === 2 && e.grit <= 0) { e.stay = 3; e.grit = 8; g.link('tether', from, end, 1, 3); } return; } const len = g.roads[e.road].len, ford = t.final === 1 ? g.fords.filter(f => f.road === e.road && f.at < e.pos && (e.pos - f.at) * len < 520 && g.channels[f.bed].v[f.cell] > .3).sort((a, b) => b.at - a.at)[0] : null;
  if (ford) e.haul = ford.at; else e.haul = Math.max(0, e.pos - 120 * t.ops.shove * Math.min(1.2, .4 + (ENEMIES[e.kind].knock ?? 1) * .6) / len); g.link('tether', from, g.roads[e.road].at(e.haul), 1, .6); if (g.has('cetusUndertow')) g.link('tether', end, g.roads[e.road].at(Math.max(0, e.haul - 90 / len)), 0, 4); }
/** Runners trip on a rope left lying on the road. */
export function trip(g: Sim) { for (const l of g.links) if (l.kind === 'tether' && l.share === 0) for (const e of g.enemies) if ((e.kind === 'sprinter' || e.kind === 'skater' || e.kind === 'mini') && e.grit <= 0 && far(e.x, e.y, ...l.to) < 60) { g.stun(e, 1.3); g.events.push({ e: 'slip', x: e.x, y: e.y }); } }
