// Plays every level with fixed plans, to see that it can be won, that it can be lost, and that no single plan is enough.
// node tools/play.ts            all plans on The Cork Terrace
// node tools/play.ts glass      the plans for another level; add a word to pick plans, and a number for how many seeds
import { readFileSync } from 'node:fs';
import type { BossKind, CaptainKind, Command, GameState, Layout, LevelId, TowerKind, Traits } from '../src/shared/seam.ts';
import { CLIMBS, daily, ENDLESS, expedition } from '../src/sim/climbs.ts';
import { PRICES, type Climb } from '../src/sim/data.ts';
import { Sim } from '../src/sim/sim.ts';
export const layoutOf = (id: LevelId): Layout => JSON.parse(readFileSync(new URL(`../src/data/levels/${id}.json`, import.meta.url), 'utf8'));
const t = (id: number, o: Partial<Traits>): Traits => ({ id, fur: 'White', eyes: 'Normal', mouth: 'Blue Smile', head: 'None', clothes: 'None', aura: 'None', face: 'Blue', ...o });
const crew = [t(1, {}), t(2, { head: 'Storm Cloud', clothes: 'Lab Coat', aura: 'Aurora Borealis' }), t(3, { eyes: 'Ice Laser', head: 'Viking Helmet', clothes: 'Lofi Hoodie' })];
export const ledger: Record<string, number> = {}; const cool = (Sim.prototype as any).cool; // who does the cooling, by kind of water
(Sim.prototype as any).cool = function (e: { heat: number }, n: number, by: string, o: unknown) { const h = Math.max(0, e.heat); cool.call(this, e, n, by, o); ledger[by] = (ledger[by] ?? 0) + h - Math.max(0, e.heat); };
export type Plan = { order: [number, TowerKind][]; final: 1 | 2; water: 'still' | 'smart' | 'flip'; lofi: boolean; crew: boolean; weirs: boolean; crewOf?: Traits[]; every?: number /* steps between looks: 15 is a machine, 75 is a person */; twist?: boolean; captain?: CaptainKind; climb?: Climb; bag?: boolean; focus?: boolean /* finishes one machine before starting on the next, as people do */ };
const BOSSES = Object.fromEntries((['volcanic', 'jackfrost', 'bubble', 'phantom', 'diamond', 'matrix', 'slime', 'queen', 'zeues', 'origami', 'legend', 'dam'] as BossKind[]).map((k, i) => [k, t(90 + i, { one: k })]));
const below = (L: Layout, bed: number): number[] => [bed, ...L.valves.filter(v => v.from === bed).flatMap(v => v.to.flatMap(b => below(L, b)))]; // a channel and all it feeds
export function play(p: Plan, seed: number, id: LevelId = 'cork', watch?: (sim: Sim) => void) {
  const L = layoutOf(id), climb = p.climb ?? CLIMBS[id], sim = new Sim({ layout: L, climb, crew: p.crewOf ?? crew, crowd: Array.from({ length: 40 }, (_, i) => t(10 + i, {})), bosses: BOSSES, seed, captain: p.captain, machines: [...new Set([...climb.machines, ...p.order.map(o => o[1])])] });
  const feeds = L.valves.map(v => v.to.map(b => new Set(sim.fords.filter(f => below(L, b).includes(f.bed)).map(f => f.road)))), roadOf = (e: { road: number }) => e.road;
  for (let n = 0; n < 30 * 1500; n++) { const s = sim.look() as GameState, out: Command[] = [], every = p.every ?? 15;
    if (s.phase === 'won' || s.phase === 'lost') break;
    if (s.phase === 'cards') { sim.step([{ c: 'card', pick: 0 }]); continue; }
    if (n % every === 0) { const free = p.order.filter(([pad]) => !s.towers.some(q => q.pad === pad) && !sim.smashed.has(pad) && !sim.shut(pad)), next = free[0];
      if (next && s.shards >= PRICES.build[next[1]] && (!p.focus || s.towers.length < 4 + s.wave * .75)) out.push({ c: 'build', pad: next[0], kind: next[1] });
      else if (!next || s.towers.length >= 4 + s.wave / 2) { const up = s.towers.filter(q => !q.final && !q.copy).sort((a, b) => p.focus ? b.level - a.level || a.id - b.id : a.level - b.level)[0]; if (up && s.shards >= (up.level < 3 ? PRICES.upgrade[up.kind][up.level - 1] : PRICES.final[up.kind][p.final - 1])) out.push({ c: 'upgrade', tower: up.id, final: p.final }); }
      if (p.crew) for (let i = 0; i < 3; i++) if (s.towers[i] && s.towers[i].yeti !== s.crew[i] && !s.towers.some(q => q.yeti === s.crew[i])) out.push({ c: 'slot', tower: s.towers[i].id, yeti: i });
      if (s.phase === 'wave') for (const [v, valve] of s.valves.entries()) { if (valve.ready > 0) continue; const danger = [0, 0, 0]; for (const e of s.enemies) danger[roadOf(e)] += e.heat * (.4 + e.pos); const worth = feeds[v].map(roads => [...roads].reduce((a, r) => a + danger[r], 0)), better = worth[0] > worth[1] ? 0 : 1;
        if ((p.water === 'smart' && worth[0] !== worth[1] && L.valves[v].to[better] !== valve.to) || (p.water === 'smart' && !s.enemies.length && L.valves[v].to[1] !== valve.to && id === 'cork') || (p.water === 'flip' && n % 240 < every)) out.push({ c: 'valve', valve: v }); }
      if (p.weirs) for (const [w, { bed }] of L.weirs.entries()) { const cell = sim.weirCells[w], after = sim.fords.filter(f => f.bed === bed && f.cell > cell), near = s.enemies.filter(e => after.some(f => f.road === e.road && Math.abs(f.at - e.pos) < .05)).length, full = s.water.beds[bed][cell] > 2.6, on = s.valves.some(v => v.to === bed);
        if (s.weirs[w].ready === 0 && ((s.weirs[w].closed && full && near >= 2) || (!s.weirs[w].closed && on && s.enemies.filter(e => after.some(f => f.road === e.road)).length > 3 && !near))) out.push({ c: 'weir', weir: w }); }
      const by = (x: number, y: number, r: number) => s.enemies.filter(e => Math.hypot(e.x - x, (e.y - y) / .6) < r && e.high < 20).length;
      for (const q of s.towers) if (q.iced > 0 || (q.kind === 'vault' && q.store > .6 && by(q.x, q.y, 260) > 1)) out.push({ c: 'tapTower', tower: q.id });
      if (p.twist !== false) { const w = s.twist; if (w.k === 'glass') w.plugs.forEach((q, i) => { if (!q.ready && by(...L.spots[i], 100) > 1) out.push({ c: 'twist', spot: i }); }); if (w.k === 'cascade' && w.level) out.push({ c: 'twist', spot: 0 });
        if (w.k === 'whirl') { const [x, y] = L.spots[0], ring = [300, 380, 460].map(r => s.enemies.filter(e => Math.abs(Math.hypot(e.x - x, (e.y - y) / .6) - r) < 55).length); if (ring[(w.ring + 1) % 3] > ring[w.ring] || ring[(w.ring + 2) % 3] > ring[w.ring] + 1) out.push({ c: 'twist', spot: 0 }); } }
      if (p.bag && s.phase === 'wave' && s.shards > 260) { const lead = s.enemies.filter(e => e.pos < .8 && e.high < 20).sort((a, b) => b.pos - a.pos)[0]; if (lead && n % 300 < every) out.push({ c: 'supply', kind: 'bucketBrigade', x: lead.x, y: lead.y }); }
      if (p.lofi) { const lead = s.enemies.slice().sort((a, b) => b.pos - a.pos)[0]; if (lead) out.push({ c: 'move', x: lead.x, y: lead.y - 40 }); if (s.captain.pop >= 1 && s.enemies.filter(e => Math.hypot(e.x - s.captain.x, (e.y - s.captain.y) / .6) < 220).length > 1) out.push({ c: 'pop' }); }
      for (const d of s.drops) if (p.water !== 'still') out.push({ c: 'pickup', drop: d.id }); }
    sim.step(out); watch?.(sim); }
  return { sim, s: sim.look() };
}
const even: [number, TowerKind][] = [[0, 'siphon'], [3, 'siphon'], [6, 'wheel'], [1, 'mortar'], [4, 'mortar'], [8, 'wheel'], [2, 'bell'], [5, 'bell']];
const all = (k: TowerKind): [number, TowerKind][] => [[0, k], [3, k], [1, k], [4, k], [2, k], [5, k]];
export const PLANS: Record<string, Plan> = {
  'good mix, all tools': { order: even, final: 1, water: 'smart', lofi: true, crew: true, weirs: true },
  'good mix, other finals': { order: even, final: 2, water: 'smart', lofi: true, crew: true, weirs: true },
  'good mix, never touches water': { order: even, final: 1, water: 'still', lofi: true, crew: true, weirs: false },
  'good mix, no Lofi': { order: even, final: 1, water: 'smart', lofi: false, crew: true, weirs: true },
  'a person, all tools': { order: even, final: 1, water: 'smart', lofi: true, crew: true, weirs: true, every: 75 },
  'a slow person, no gates': { order: even, final: 1, water: 'smart', lofi: true, crew: true, weirs: false, every: 150 },
  'only builds': { order: even, final: 1, water: 'still', lofi: false, crew: false, weirs: false },
  'one road only': { order: [[0, 'siphon'], [1, 'mortar'], [2, 'siphon'], [6, 'wheel'], [7, 'wheel']], final: 1, water: 'smart', lofi: true, crew: true, weirs: true },
  'only siphons': { order: all('siphon'), final: 1, water: 'smart', lofi: true, crew: true, weirs: false }, 'only mortars': { order: all('mortar'), final: 1, water: 'smart', lofi: true, crew: true, weirs: false },
  'only bells': { order: all('bell'), final: 2, water: 'smart', lofi: true, crew: true, weirs: false }, 'no machines': { order: [[0, 'siphon']], final: 1, water: 'smart', lofi: true, crew: false, weirs: true },
};
/** Fills a level's pads, one road after the other, going round a list of machines. */
export function fill(id: LevelId, land: TowerKind[], wet: TowerKind[] = ['wheel']): [number, TowerKind][] {
  const L = layoutOf(id), pads = L.pads.map((p, i) => ({ ...p, i })), dry = pads.filter(p => p.kind !== 'water'), sides = [0, 1, 2].map(r => dry.filter(p => p.road === r && !p.locked)), order: [number, TowerKind][] = []; let k = 0, w = 0; const water = pads.filter(p => p.kind === 'water');
  for (let i = 0; sides.some(q => q.length); i++) { const p = sides[i % 3].shift(); if (p) { order.push([p.i, land[k++ % land.length]]); if (k % 3 === 2 && water.length && wet.length) order.push([water.shift()!.i, wet[w++ % wet.length]]); } }
  for (const p of [...water.filter(() => wet.length), ...dry.filter(p => p.locked)]) order.push([p.i, p.kind === 'water' ? wet[w++ % wet.length] : land[k++ % land.length]]); return order;
}
const KNOWN: Record<LevelId, TowerKind[]> = { cork: [], glass: ['bathhouse', 'harpoon'], baths: ['bathhouse', 'harpoon', 'brazier'], drydock: ['bathhouse', 'harpoon', 'brazier', 'kettle', 'noodle'], cistern: ['bathhouse', 'harpoon', 'brazier', 'kettle', 'noodle', 'organ'], whirl: ['bathhouse', 'harpoon', 'brazier', 'kettle', 'noodle', 'organ', 'prism'], cascade: ['bathhouse', 'harpoon', 'brazier', 'kettle', 'noodle', 'organ', 'prism'], dam: ['bathhouse', 'harpoon', 'brazier', 'kettle', 'noodle', 'organ', 'prism'] };
export function plansFor(id: LevelId): Record<string, Plan> {
  const full: Omit<Plan, 'order'> = { focus: true, final: 1, water: 'smart', lofi: true, crew: true, weirs: true }, old: TowerKind[] = ['siphon', 'mortar', 'bell'], wet: TowerKind[] = KNOWN[id].includes('noodle') ? ['wheel', 'vault'] : ['wheel'], mix = fill(id, ['siphon', 'mortar', ...KNOWN[id].filter(k => k !== 'noodle').slice(-3), 'bell'], wet);
  const one = Object.fromEntries((['siphon', 'mortar', 'bell', 'bathhouse', 'brazier', 'kettle', 'harpoon', 'organ', 'prism', 'noodle'] as TowerKind[]).map(k => ['only ' + k, { ...full, order: fill(id, [k], []) }]));
  return { 'first four': { ...full, order: fill(id, old) }, 'new mix': { ...full, order: mix }, 'new mix, other finals': { ...full, order: mix, final: 2 }, 'a person': { ...full, order: mix, every: 75, bag: true }, 'no twist': { ...full, order: mix, twist: false }, 'never touches water': { ...full, order: mix, water: 'still', weirs: false, twist: false }, 'only builds': { ...full, order: mix, water: 'still', lofi: false, crew: false, weirs: false, twist: false }, ...one };
}
export { CLIMBS, daily, ENDLESS, expedition };
if (process.argv[1]?.endsWith('play.ts')) { const [id = 'cork', word = '', seeds = '3'] = process.argv.slice(2) as [LevelId, string, string];
  for (const [name, p] of Object.entries(id === 'cork' ? { ...PLANS, ...(word ? plansFor(id) : {}) } : plansFor(id))) { if (!name.includes(word)) continue; const runs = Array.from({ length: +seeds }, (_, i) => play(p, i + 1, id)); const sum = Object.values(ledger).reduce((a, b) => a + b, 0), who = Object.entries(ledger).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ' ' + Math.round(100 * v / sum)).join(', '); for (const k in ledger) delete ledger[k];
    console.log(id.padEnd(8), name.padEnd(24), runs.map(r => `${r.s.phase === 'won' ? 'WON ' : 'lost'} w${String(r.s.wave).padStart(2)} ${String(r.s.lives).padStart(2)}♥`).join(' | '), '|', Math.round(runs[0].s.t) + 's', '|', runs[0].s.shards, 'left |', who); } }
