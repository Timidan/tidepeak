import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Sim } from '../src/sim/sim.ts';
import { POWERS } from '../src/sim/powers.ts';
import { PLANS, play } from '../tools/play.ts';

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
