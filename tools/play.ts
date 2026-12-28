// Plays The Cork Terrace with fixed plans, to see that it can be won, that it can be lost, and that no single plan is enough.
import { readFileSync } from 'node:fs';
import type { Command, GameState, Layout, TowerKind, Traits } from '../src/shared/seam.ts';
import { Sim } from '../src/sim/sim.ts';
import { CORK, PRICES } from '../src/sim/data.ts';
const layout: Layout = JSON.parse(readFileSync(new URL('../src/data/levels/cork.json', import.meta.url), 'utf8'));
const t = (id: number, o: Partial<Traits>): Traits => ({ id, fur: 'White', eyes: 'Normal', mouth: 'Blue Smile', head: 'None', clothes: 'None', aura: 'None', face: 'Blue', ...o });
const crew = [t(1, {}), t(2, { head: 'Storm Cloud', clothes: 'Lab Coat', aura: 'Aurora Borealis' }), t(3, { eyes: 'Ice Laser', head: 'Viking Helmet', clothes: 'Lofi Hoodie' })];
export const ledger: Record<string, number> = {}; const cool = (Sim.prototype as any).cool; // who does the cooling, by kind of water
(Sim.prototype as any).cool = function (e: { heat: number }, n: number, by: string) { const h = Math.max(0, e.heat); cool.call(this, e, n, by); ledger[by] = (ledger[by] ?? 0) + h - Math.max(0, e.heat); };
type Plan = { order: [number, TowerKind][]; final: 1 | 2; water: 'still' | 'smart' | 'flip'; lofi: boolean; crew: boolean; weirs: boolean; crewOf?: Traits[]; every?: number /* steps between looks: 15 is a machine, 75 is a person */ };
const wants = (s: GameState) => { const danger = [0, 0]; for (const e of s.enemies) danger[e.road] += e.heat * (.4 + e.pos); return danger[0] > danger[1] ? 0 : 1; };
export function play(p: Plan, seed: number) {
  const sim = new Sim({ layout, climb: CORK, crew: p.crewOf ?? crew, crowd: Array.from({ length: 40 }, (_, i) => t(10 + i, {})), bosses: { volcanic: t(99, { one: 'Volcanic' }) }, seed }); let shots = 0;
  for (let n = 0; n < 30 * 900; n++) { const s = sim.look() as GameState, out: Command[] = [];
    if (s.phase === 'won' || s.phase === 'lost') break;
    if (s.phase === 'cards') { sim.step([{ c: 'card', pick: 0 }]); continue; }
    if (n % (p.every ?? 15) === 0) { const next = p.order.find(([pad]) => !s.towers.some(q => q.pad === pad));
      if (next && s.shards >= PRICES.build[next[1]]) out.push({ c: 'build', pad: next[0], kind: next[1] });
      else if (!next || s.towers.length >= 4 + s.wave / 2) { const up = s.towers.filter(q => !q.final).sort((a, b) => a.level - b.level)[0]; if (up && s.shards >= (up.level < 3 ? PRICES.upgrade[up.kind][up.level - 1] : PRICES.final[up.kind][p.final - 1])) out.push({ c: 'upgrade', tower: up.id, final: p.final }); }
      if (p.crew) for (let i = 0; i < 3; i++) if (s.towers[i] && s.towers[i].yeti !== s.crew[i] && !s.towers.some(q => q.yeti === s.crew[i])) out.push({ c: 'slot', tower: s.towers[i].id, yeti: i });
      if (s.phase === 'wave' && s.valves[0].ready === 0 && ((p.water === 'smart' && wants(s) !== s.valves[0].to) || (p.water === 'flip' && n % 240 < (p.every ?? 15)))) out.push({ c: 'valve', valve: 0 });
      if (p.weirs) for (const side of [0, 1]) { const near = s.enemies.filter(e => e.road === side && sim.fords.some(f => f.road === side && f.cell > 14 && Math.abs(f.at - e.pos) < .05)).length, full = s.water.beds[side][sim.weirCells[side]] > 2.6;
        if (s.weirs[side].ready === 0 && ((s.weirs[side].closed && full && near >= 2) || (!s.weirs[side].closed && s.valves[0].to === side && s.enemies.filter(e => e.road === side).length > 3 && !near))) out.push({ c: 'weir', weir: side }); }
      if (p.lofi) { const lead = s.enemies.slice().sort((a, b) => b.pos - a.pos)[0]; if (lead) out.push({ c: 'move', x: lead.x, y: lead.y - 40 }); if (s.captain.pop >= 1 && s.enemies.filter(e => Math.hypot(e.x - s.captain.x, (e.y - s.captain.y) / .6) < 220).length > 1) out.push({ c: 'pop' }); shots++; }
      for (const d of s.drops) if (p.water !== 'still') out.push({ c: 'pickup', drop: d.id }); }
    sim.step(out); }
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
if (process.argv[1]?.endsWith('play.ts')) for (const [name, p] of Object.entries(PLANS)) { const runs = [1, 2, 3].map(seed => play(p, seed)); const sum = Object.values(ledger).reduce((a, b) => a + b, 0), who = Object.entries(ledger).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + Math.round(100 * v / sum)).join(', '); for (const k in ledger) delete ledger[k];
  console.log(name.padEnd(30), runs.map(r => `${r.s.phase === 'won' ? 'WON ' : 'lost'} w${r.s.wave} ${String(r.s.lives).padStart(2)}♥`).join(' | '), '|', Math.round(runs[0].s.t) + 's', '|', runs[0].s.shards, 'left |', who); }
