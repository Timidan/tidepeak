import 'pixi.js/unsafe-eval'; // pages that forbid eval still get a picture
import { Assets, DOMAdapter } from 'pixi.js';
import cork from '../data/levels/cork.json';
import book from '../data/yetis.json';
import { STEP, type Command, type GameEvent, type GameState, type Layout, type Shell, type Traits } from '../shared/seam.ts';
import { PRICES } from '../sim/data.ts';
import { Sim } from '../sim/sim.ts';
import { view } from '../view/index.ts';
import { Audio } from './audio.ts';

Assets.setPreferences({ preferWorkers: false });
const early = (window as unknown as { early?: Record<string, Promise<Response>> }).early ?? {}, plain = DOMAdapter.get(); // index.html has already asked for the biggest pictures
DOMAdapter.set({ ...plain, fetch: (url, options) => { const name = Object.keys(early).find(f => String(url).endsWith(f)); if (!name) return plain.fetch(url, options); const p = early[name]; delete early[name]; return p.catch(() => plain.fetch(url, options)); } });
const words = book.words as Record<string, string[]>, keys = ['fur', 'eyes', 'mouth', 'head', 'clothes', 'aura', 'face'] as const;
const traits = (row: number[]) => Object.fromEntries([['id', row[0]], ...keys.map((k, i) => [k, words[k][row[i + 1]]])]) as unknown as Traits;
const list = book.list as number[][], yeti = (id: number) => traits(list.find(r => r[0] === id)!);
const CREW = [52, 194, 524].map(yeti); // plain, Storm Cloud, Ice Laser
const BOSS: Traits = { id: 1630, fur: 'None', eyes: 'Normal', mouth: 'None', head: 'None', clothes: 'None', aura: 'None', face: 'None', one: 'Volcanic Yeti' };

const keep = { get: (k: string) => { try { return localStorage.getItem('tidepeak.' + k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem('tidepeak.' + k, v); } catch { /* private page */ } } };
const shell: Shell = { title: true, paused: false, speed: 1, sound: keep.get('sound') !== 'off', best: Number(keep.get('best')) || 0 };
const audio = new Audio(); audio.sound(shell.sound);
let sim: Sim, prev: GameState, now: GameState, waiting: Command[] = [], events: GameEvent[] = [], spare = 0, last = 0;

function fresh() {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0], crowd = Array.from({ length: 60 }, (_, i) => traits(list[(seed + i * 7919) % list.length]));
  sim = new Sim({ layout: cork as unknown as Layout, crew: CREW, crowd, boss: BOSS, seed }); waiting = []; spare = 0; prev = now = snapshot();
}
const snapshot = (): GameState => ({ ...sim.look(), shell: { ...shell } });
function send(c: Command) {
  if (c.c === 'play') { if (shell.title) fresh(); shell.title = false; void audio.start(); } else if (c.c === 'again') { fresh(); shell.paused = false; }
  else if (c.c === 'pause') shell.paused = !shell.paused; else if (c.c === 'speed') shell.speed = shell.speed === 1 ? 2 : 1;
  else if (c.c === 'sound') { shell.sound = !shell.sound; audio.sound(shell.sound); keep.set('sound', shell.sound ? 'on' : 'off'); }
  else if (!shell.title && !shell.paused) waiting.push(c);
}
function frame(time: number) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (time - last) / 1000 || 0); last = time;
  if (!shell.paused) spare += dt * shell.speed;
  while (spare >= STEP) {
    spare -= STEP; sim.step(waiting); waiting = []; events.push(...sim.events); prev = now; now = snapshot();
    if (now.phase === 'won' && now.lives > shell.best) { shell.best = now.lives; keep.set('best', String(now.lives)); }
  }
  now.shell = { ...shell }; const beat = audio.beat(); if (beat !== null) prev.beat = now.beat = beat;
  view.frame(prev, now, events, spare / STEP, shell.paused ? 0 : dt * shell.speed); audio.frame(now, events); events = [];
}
const host = document.getElementById('game')!;
fresh();
host.addEventListener('tidepeak:replay', e => { e.preventDefault(); send({ c: 'again' }); });
addEventListener('pointerdown', () => void audio.start(), { once: true });
document.addEventListener('visibilitychange', () => { audio.hush(document.hidden); last = performance.now(); });
await view.start(host, cork as unknown as Layout, PRICES, send);
document.getElementById('wait')?.remove();
requestAnimationFrame(frame);

// For checking late waves by hand: tide.skip(9) builds a full terrace and plays up to that wave.
if (import.meta.env.DEV) Object.assign(window, { tide: { skip(wave: number) { fresh(); shell.title = false; const s = (sim as any).s; s.shards = 1e5;
  cork.pads.forEach((p, i) => sim.step([{ c: 'build', pad: i, kind: p.kind === 'water' ? 'wheel' : (['siphon', 'mortar', 'bell'] as const)[i % 3] }]));
  for (const t of sim.look().towers) sim.step([{ c: 'upgrade', tower: t.id }, { c: 'upgrade', tower: t.id }, { c: 'upgrade', tower: t.id, final: t.id % 2 ? 1 : 2 }]);
  for (let n = 0; n < 60000 && s.wave < wave && s.phase !== 'lost'; n++) { sim.step(s.phase === 'cards' ? [{ c: 'card', pick: 0 }] : n % 150 ? [] : [{ c: 'valve' }]); s.lives = 20; } prev = now = snapshot(); return s.wave; },
  // tide.until('cards') plays quickly to the next time that happens; tide.until('lost', true) does it without defending
  until(phase: string, idle = false) { const s = (sim as any).s; if (idle) { (sim as any).towers.length = 0; s.lives = 2; }
    for (let n = 0; n < 60000 && s.phase !== phase; n++) { if (phase === 'won') s.lives = 20; sim.step(s.phase === 'cards' ? [{ c: 'card', pick: 0 }] : n % 150 || idle ? [] : [{ c: 'valve' }]); } prev = now = snapshot(); return s.phase + ' ' + s.wave; },
  look: () => now, send } });
