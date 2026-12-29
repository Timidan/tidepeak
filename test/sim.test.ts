import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Sim } from '../src/sim/sim.ts';
import { POWERS } from '../src/sim/powers.ts';
import { layoutOf, PLANS, play } from '../tools/play.ts';
import { CLIMBS, dice, PRACTICE } from '../src/sim/climbs.ts';
import { STEP } from '../src/shared/seam.ts';
import { Practice } from '../src/game/school.ts';
import { nth } from '../src/shared/book.ts';
import { fair, pack, unpack } from '../src/game/run.ts';

test('the level can be won with every tool, and building alone is not enough', () => {
  assert.equal(play(PLANS['good mix, all tools'], 1).s.phase, 'won');
  assert.equal(play(PLANS['only builds'], 1).s.phase, 'lost');
});

test('replaying the same commands gives exactly the same game', () => {
  const { sim } = play(PLANS['good mix, all tools'], 7), again = new Sim((sim as any).setup), by = new Map<number, any[]>();
  for (const [step, c] of sim.log) by.set(step, [...(by.get(step) ?? []), c]);
  const cards = sim.log.filter(([, c]) => c.c === 'card').length; assert.equal(cards, 2);
  while (again.steps < sim.steps) again.step(by.get(again.steps));
  assert.equal(again.mark(), sim.mark());
});

test('a run survives the trip through a link, and a doctored link is refused', () => {
  const log: any[] = [[3, { c: 'build', pad: 2, kind: 'siphon' }, 0], [40, { c: 'supply', kind: 'portableWeir', bed: 0, at: 17 }, 0], [40, { c: 'move', x: 512, y: -4 }, 0], [900, { c: 'next' }, 0]], run = { day: '2026-12-28', steps: 1200, score: 4210, log };
  assert.deepEqual(unpack(pack(run)), run);
  for (const bad of ['', '2026-13-45.a.0.1A', '2026-12-28.zzzzz.0.1A1,1', '2026-12-28.a.0.1Z', '2026-12-28.a.0.1A1,zz', '2026-12-28.a.0.1D1,2,3']) assert.equal(unpack(bad), null);
  for (const [, c] of log) assert.ok(fair(c));
  for (const bad of [{ c: 'trap', kind: 'toString', x: 1, y: 1 }, { c: 'build', pad: 'length', kind: 'siphon' }, { c: 'move', x: .5, y: 1 }, { c: 'toString' }, { c: 'pop', extra: 1 }]) assert.ok(!fair(bad));
  assert.equal(unpack(pack({ ...run, log: [[3, { c: 'trap', kind: 'toString', x: 1, y: 1 } as any, 0]] })), null);
});

test('water is neither made nor lost while a gate holds it back', () => {
  const { sim } = play({ ...PLANS['only builds'], order: [] }, 1), ch = sim.channels[0], sum = () => ch.v.reduce((a, v, i) => a + v * ch.wide[i], 0);
  ch.shut.add(sim.weirCells[0]); let inside = sum(), lost = 0;
  for (let i = 0; i < 300; i++) { const spill = ch.step(1); lost += .3 - spill - ch.flux[48]; }
  assert.ok(Math.abs(inside + lost - sum()) < .2, `${inside + lost} against ${sum()}`);
});

test('every trait a real yeti can have does something', () => {
  const words: Record<string, string[]> = JSON.parse(readFileSync(new URL('../src/data/yetis.json', import.meta.url), 'utf8')).words, strip = (m: string) => m.replace(/^(Blue|Pink|Purple) /, '');
  for (const slot of ['fur', 'eyes', 'mouth', 'head', 'clothes', 'aura'] as const) for (const w of words[slot]) assert.ok(POWERS[slot][slot === 'mouth' ? strip(w) : w], `${slot}: ${w}`);
});

test('random hands never break a level, and the same hands give the same game', () => {
  const kinds = ['siphon', 'mortar', 'bell', 'wheel', 'bathhouse', 'brazier', 'kettle', 'harpoon', 'organ', 'vault', 'prism', 'noodle'] as const, crowd = Array.from({ length: 40 }, (_, i) => nth(i * 97));
  for (const [n, id] of (['glass', 'baths', 'drydock', 'cistern', 'whirl', 'cascade', 'dam'] as const).entries()) {
    const layout = layoutOf(id), roll = dice(n + 1), int = (k: number) => Math.floor(roll() * k), make = () => new Sim({ layout, climb: CLIMBS[id], crew: crowd.slice(0, 3), crowd, bosses: {}, seed: n, machines: [...kinds], captain: 'tashi', mate: 'mina' }), sim = make();
    while (sim.steps < 2400) {
      const t = int(12) + 1, x = int(1080), y = int(2400);
      const some: any[] = [{ c: 'build', pad: int(layout.pads.length), kind: kinds[int(12)] }, { c: 'upgrade', tower: t }, { c: 'valve', valve: int(3) }, { c: 'weir', weir: int(3) }, { c: 'twist', spot: int(4) }, { c: 'trap', kind: 'stickyRice', x, y }, { c: 'move', x, y }, { c: 'pop' }, { c: 'next' }, { c: 'sell', tower: t }];
      sim.step(sim.steps % 7 ? [] : [[some[int(some.length)], int(2) as 0 | 1]]);
      assert.ok([...sim.enemies.flatMap(e => [e.x, e.y, e.heat]), ...sim.channels.flatMap(c => [...c.v])].every(Number.isFinite), `${id}: a broken number at step ${sim.steps}`);
    }
    const again = make(), by = new Map<number, any[]>(); for (const [step, c, who] of sim.log) by.set(step, [...(by.get(step) ?? []), [c, who]]);
    while (again.steps < sim.steps) again.step(by.get(again.steps)); assert.equal(again.mark(), sim.mark(), id);
  }
});

test('the practice ends for someone who only does what it says', () => {
  const layout = layoutOf('cork'), crowd = [nth(52), nth(194), nth(524)], sim = new Sim({ layout, climb: PRACTICE, crew: crowd, crowd, bosses: {}, seed: 5, machines: PRACTICE.machines, captain: 'lofi' }), practice = new Practice(sim, layout), said: string[] = [];
  for (let next = 0, line = practice.look([]); !line?.end; line = practice.look(sim.events)) {
    assert.ok(sim.steps < 400 / STEP, 'stuck at: ' + said.at(-1)); if (line && line.say !== said.at(-1)) said.push(line.say);
    const at = line?.at ?? [], [a, b] = at, tower = a?.at === 'pad' && sim.towers.find(t => t.pad === a.i), ready = sim.steps > next && (a || sim.s.phase === 'cards'); if (ready) next = sim.steps + 1 / STEP; // a tap a second
    sim.step(!ready ? [] : [sim.s.phase === 'cards' ? { c: 'card', pick: 0 } : b?.at === 'build' ? { c: 'build', pad: (a as any).i, kind: b.kind } : b?.at === 'upgrade' && tower ? { c: 'upgrade', tower: tower.id } : b?.at === 'crew' && tower ? { c: 'slot', tower: tower.id, yeti: 0 }
      : a.at === 'valve' ? { c: 'valve', valve: a.i } : a.at === 'weir' ? { c: 'weir', weir: a.i } : a.at === 'road' ? { c: 'move', x: a.x, y: a.y } : a.at === 'move' ? { c: 'pop' } : { c: 'trap', kind: 'stickyRice', x: layout.roads[1][3][0], y: layout.roads[1][3][1] }]);
  }
  assert.ok(sim.s.cards.length && sim.towers.length === 4);
});
