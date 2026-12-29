import type { Command, GameEvent, GameState, LevelId, Screen, TuneKind } from '../shared/seam.ts';
import { WORLD } from '../view/stage/wide.ts';

/** The band everyone hears from the first level, and the parts that join it as levels are won. */
const BAND = ['drums', 'bass', 'keys', 'harp', 'air'] as const, LATER = ['bells', 'flute', 'shaker', 'crackle'] as const;
type Meta = { pad: number; loop: number; stream: number; sounds: Record<string, [number, number]> };
/** Seconds that must pass before the same sound may start again, so a busy fight stays clear. */
const GAP: Record<string, number> = { jet: .11, hit: .14, splash: .16, cooled: .07, slush: .12, steam: .3, mortar: .1, spray: .25, kettle: .12, organ: .5, noodle: .15, harpoon: .15, prism: .3, brazier: .9, towel: .25, glint: .15, thud: .12, tumble: .2, stampede: 1.5, place: .1, shard: .06, nope: .15, rest: .3, strain: 6, gurgle: 5 };
/** What the shell's own changes sound like. Taps in the fight answer through the rules instead. */
const DOES: Partial<Record<Command['c'], string>> = { play: 'wood0', learn: 'wood0', again: 'wood0', level: 'wood0', skip: 'page0', watch: 'brass', pause: 'wood1', speed: 'brass', captain: 'slot', crew: 'slot', mix: 'brass', wear: 'cloth', wallet: 'brass', buy: 'brass', cheer: 'brass', friend: 'brass', share: 'page1' };
const GOES: Record<Screen, string> = { title: 'stair', map: 'stair', fight: 'stair', village: 'door', captains: 'cloth', almanac: 'page0', jukebox: 'brass', stall: 'cloth', spring: 'door', board: 'stair' };
/** What each mountain does by itself, far off and seldom: a sound, how loud, how fast it plays. */
const FAR: Record<LevelId, [string, number, number][]> = { cork: [['count', .16, .8], ['snow', .1, .7]], glass: [['shard2', .1, .6], ['glint', .07, .6]], baths: [['gurgle', .16, .7], ['hush', .08, .8]], drydock: [['creak', .1, .7], ['tide', .06, .8]], cistern: [['count', .22, .65], ['dip', .12, .6]], whirl: [['tide', .08, .7], ['gurgle', .1, .5]], cascade: [['stone', .07, .7], ['count', .14, .7]], dam: [['strain', .14, .6], ['thud', .06, .6]] };

/** The two streams run left and right on a phone. On a dam lying down they run above and below, so both are heard in the middle. */
const bed = (i: number, right: number, left: number) => WORLD.wide ? undefined : i % 2 ? right : left;

/** All sound. Nothing is made or loaded until the first touch, which phones insist on anyway. */
export class Audio {
  private ctx?: AudioContext; private out!: GainNode; private tone!: BiquadFilterNode; private meta!: Meta; private bank?: AudioBuffer; private shift = 0;
  private stems = new Map<string, GainNode>(); private stream?: { gain: GainNode; pan: StereoPannerNode }; private asked = new Set<string>(); private last = new Map<string, number>(); private t0 = 0; private on = true;
  private was = { stars: 0, paid: false, count: 0, ready: [] as number[], full: [] as boolean[], power: new Map<number, number>(), pop: 1, lesson: 0, far: 12 }; private spoke = 0;

  async start() {
    if (this.ctx) return; const ctx = this.ctx = new AudioContext(); void ctx.resume();
    this.out = new GainNode(ctx, { gain: this.on ? .9 : 0 }); this.tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: .4 });
    this.out.connect(new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 3, attack: .006, release: .2 })).connect(ctx.destination); this.tone.connect(this.out);
    this.meta = await (await fetch('sound/sounds.json')).json(); const { pad, stream } = this.meta;
    const bank = await this.load('sounds'), rest = Promise.all(['stream', ...BAND].map(n => this.load(n))); this.bank = bank; // a tap can be heard long before the music has arrived
    const head = bank.getChannelData(0); let i = 0; while (i < bank.sampleRate * .15 && Math.abs(head[i]) < .3) i++; this.shift = i / bank.sampleRate - .05;
    const [water, ...music] = await rest; this.t0 = ctx.currentTime + .08; music.forEach((b, k) => this.join(BAND[k], b));
    const pan = new StereoPannerNode(ctx), gain = new GainNode(ctx, { gain: 0 }); gain.connect(pan).connect(this.tone); this.stream = { gain, pan };
    const src = new AudioBufferSourceNode(ctx, { buffer: water, loop: true, loopStart: pad, loopEnd: pad + stream }); src.connect(gain); src.start(this.t0, pad);
  }
  private async load(name: string) { return this.ctx!.decodeAudioData(await (await fetch(`sound/${name}.mp3`)).arrayBuffer()); }
  /** A part of the music comes in on the beat the others are already playing. */
  private join(name: string, buffer: AudioBuffer) {
    const ctx = this.ctx!, { pad, loop } = this.meta, g = new GainNode(ctx, { gain: 0 }), src = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: pad, loopEnd: pad + loop }), at = Math.max(this.t0, ctx.currentTime + .05);
    g.connect(this.tone); this.stems.set(name, g); src.connect(g); src.start(at, pad + (at - this.t0) % loop);
  }
  /** The beat being heard now, so the picture can move with it. */
  beat() { return this.t0 && this.ctx!.state === 'running' ? Math.max(0, this.ctx!.currentTime - this.t0) * 85 / 60 : null; }
  sound(on: boolean) { this.on = on; if (this.ctx) this.out.gain.setTargetAtTime(on ? .9 : 0, this.ctx.currentTime, .05); }
  hush(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }

  play(name: string, volume = 1, x = WORLD.w / 2, rate = 1) {
    const at = this.meta?.sounds[name]; if (!this.bank || !at || !this.on) return; const ctx = this.ctx!, now = ctx.currentTime, family = name.replace(/\d$/, '');
    if (now - (this.last.get(family) ?? -9) < (GAP[family] ?? .05)) return; this.last.set(family, now);
    const src = new AudioBufferSourceNode(ctx, { buffer: this.bank, playbackRate: rate }); src.connect(new GainNode(ctx, { gain: volume })).connect(new StereoPannerNode(ctx, { pan: (x - WORLD.w / 2) / WORLD.w * 1.2 })).connect(this.out); src.start(now, at[0] + this.shift, at[1]);
  }

  /** The band follows the fight: brushes and bass come in with a wave, the harp for a boss or a close call, and everything sinks under water while the channel is frozen.
   *  The parts won with later levels join in, and what the player switched off at the jukebox stays off. At the jukebox itself every part that is on plays in full. */
  frame(s: GameState, events: GameEvent[]) {
    if (!this.bank) return; for (const e of events) this.hear(e, s); this.small(s); if (!this.stream) return; const now = this.ctx!.currentTime, { tunes, mix } = s.shell.save, wave = s.phase === 'wave', boss = s.enemies.some(e => e.boss), low = s.lives <= 6, juke = s.shell.screen === 'jukebox', title = s.shell.title, set = (p: AudioParam, v: number, k = .7) => p.setTargetAtTime(v, now, k);
    const parts: Record<string, number> = { keys: .8, air: .7, bass: juke ? .85 : title ? .35 : wave ? .85 : .6, drums: juke ? .85 : title ? 0 : wave ? .85 : .4, harp: juke || title || boss || low || s.wave % 3 === 0 && s.wave > 0 ? .8 : .12 };
    for (const t of LATER) if (tunes.includes(t)) { parts[t] = t === 'flute' && !juke && !boss ? .45 : .75; if (!this.stems.has(t) && !this.asked.has(t)) { this.asked.add(t); void this.load(t).then(b => this.join(t, b), () => this.asked.delete(t)); } }
    for (const [k, v] of Object.entries(parts)) { const g = this.stems.get(k); if (g) set(g.gain, tunes.includes(k as TuneKind) && !mix.includes(k as TuneKind) ? 0 : v, juke ? .12 : .7); }
    set(this.tone.frequency, s.water.frozen > 0 || s.shell.paused ? 620 : 18000, .15);
    const flow = (i: number) => { let v = 0; for (const c of s.water.beds[i] ?? []) v += Math.min(1.5, c); return v / 48; }, l = flow(0), r = flow(1);
    set(this.stream!.gain.gain, s.water.frozen > 0 ? 0 : Math.min(.4, .12 + .22 * (l + r)), .3); set(this.stream!.pan.pan, WORLD.wide ? 0 : (r - l) * .5, .5);
  }
  /** The player did something. In the fight the rules answer a moment later with a sound of their own, so the button that asked stays quiet. */
  did(c: Command) { const name = c.c === 'go' ? GOES[c.to] : DOES[c.c]; if (c.c !== 'sound') this.spoke = performance.now(); if (name) this.play(name, .32); }
  /** A button was pressed: those that did nothing you could hear yet give a small knock, those that can't be used a dull one. */
  press(b: HTMLElement) { if (b.getAttribute('aria-disabled') === 'true' || (b as HTMLButtonElement).disabled) this.play('nope', .3); else if (performance.now() - this.spoke > 60) this.play(b.closest('.almanac, .book') ? 'page' + Math.floor(Math.random() * 3) : 'wood' + Math.floor(Math.random() * 3), .22); }
  /** Something on the page begins to land or leave, by the name its style gives the movement. A name with no sound stays quiet. */
  told(name: string) { const at: Record<string, [string, number]> = { shard: ['shard' + Math.floor(Math.random() * 4), .16], land: ['star' + this.was.stars++ % 3, .4], deal: ['page' + Math.floor(Math.random() * 3), .15], cover: ['fall', .35], liftRack: ['cloth', .16], hang: ['wood2', .2], resultDown: ['wood0', .3] }, one = at[name]; if (one) this.play(...one); }
  /** The small things water and wood do without being told. */
  private small(s: GameState) {
    const w = this.was, paid = s.shell.paying === 'sent'; if (paid && !w.paid) this.play('coins', .5); w.paid = paid; if (s.phase === 'wave') w.stars = 0; if (s.shell.title || s.shell.screen !== 'fight' || s.shell.paused) return;
    if (s.phase === 'calm' && s.wave + s.towers.length > 0 && s.shell.mode !== 'lesson') { const left = Math.ceil(s.countdown); if (left !== w.count && left > 0 && left < 4) this.play('count', .3, undefined, 1.12 - .06 * left); w.count = left; }
    [...s.valves, ...s.weirs].forEach((v, i) => { if (v.ready <= 0 && (w.ready[i] ?? 0) > 0) this.play('rest', .2); w.ready[i] = v.ready; });
    s.weirs.forEach((g, i) => { const brim = g.closed && s.water.beds.some(b => { let n = 0; for (const c of b) if (c > 2.6) n++; return n > 7; }); if (brim && !w.full[i]) this.play('strain', .4); w.full[i] = brim; });
    for (const t of s.towers) { const p = w.power.get(t.id) ?? 0; if (t.kind === 'siphon' && p > .25 && t.power <= .25 && s.phase === 'wave') this.play('gurgle', .3, t.x); w.power.set(t.id, t.power); }
    if (s.captain.pop >= 1 && w.pop < 1) this.play('brim', .4); w.pop = s.captain.pop;
    const n = s.shell.lesson?.n ?? 0; if (n && n !== w.lesson) this.play('dip', .4); w.lesson = n || w.lesson;
    if (s.t > w.far || w.far > s.t + 30) { const all = FAR[s.shell.level], [name, v, rate] = all[Math.floor(Math.random() * all.length)]; if (w.far <= s.t) this.play(name, v, WORLD.w * (Math.random() < .5 ? .06 : .94), rate); w.far = s.t + 9 + Math.random() * 12; }
  }
  private hear(e: GameEvent, s: GameState) {
    const pick = (n: number) => Math.floor(Math.random() * n), near = () => .94 + Math.random() * .12;
    switch (e.e) {
      case 'fire': { const own: Partial<Record<typeof e.kind, [string, number]>> = { siphon: ['jet' + pick(3), .3], mortar: ['mortar', .6], bell: ['bell' + pick(2), .5], bathhouse: ['towel', .5], brazier: ['brazier', .3], kettle: ['kettle', .4], harpoon: ['harpoon', .6], organ: ['organ' + Math.floor(s.beat / 4) % 2, .5], vault: ['vault', .9], prism: ['prism', .35], noodle: ['noodle', .55] }, [name, v] = own[e.kind] ?? ['', 0]; if (name) this.play(name, v, e.x, e.kind === 'organ' || e.kind === 'bell' ? 1 : near()); break; }
      case 'hit': if (e.kind === 'ladle' || e.kind === 'tide' || e.kind === 'pot') this.play('splash' + pick(3), .55, e.x, near()); else if (e.kind === 'cup') this.play('tea', .3, e.x, near()); else if (e.kind === 'hook') this.play('reel', .4, e.x); else if (e.kind === 'jet' || e.kind === 'spray') this.play('hit' + pick(3), .22, e.x, near()); break;
      case 'glint': case 'unfold': case 'thaw': this.play(e.e, .5, e.x, near()); break; case 'crack': this.play('crack', .7, e.x); break; case 'steam': this.play('hiss', .7, e.x); break; case 'slip': this.play('whoosh', .4, e.x, 1.3); break;
      case 'split': this.play('tumble', .6, e.enemy.x); break; case 'reveal': this.play('hush', .5, e.enemy.x); break;
      case 'ring': this.play('spring', .3, e.x); break; case 'overheat': this.play('hiss', .6, e.x, .8); break; case 'backfire': case 'smash': this.play(e.e, .9, e.x); break; case 'ice': this.play('freeze', .7, e.x, 1.2); break;
      case 'supply': this.play('place', .8, e.x); break; case 'trap': this.play(e.sprung ? 'spring' : 'place', .6, e.x, near()); break;
      case 'seal': case 'unlock': case 'fill': this.play('chime', .7); break; case 'tide': case 'rogue': this.play('tide', .8); break; case 'rudder': this.play('creak', .8); break; case 'ringMove': this.play('stone', .7); break;
      case 'bolt': this.play('bolt', .9); break; case 'swap': this.play('whoosh', .7, e.b[0]); break;
      case 'splash': this.play('slush', .5, e.x, near()); break;
      case 'cooled': this.play('cooled' + pick(6), .6, e.enemy.x); break;
      case 'evaporate': this.play('steam', .5, e.x, near()); break; case 'snow': this.play('snow', .5, e.x); break;
      case 'build': case 'upgrade': case 'sell': case 'slot': this.play(e.e, .8, e.x); break;
      case 'valve': this.play('valve', .9, bed(e.bed, 760, 320)); break; case 'weir': this.play('weir', .8, bed(e.bed, 860, 220)); break;
      case 'burst': this.play('burst', Math.min(1, .45 + e.volume / 40), bed(e.bed, 860, 220)); break;
      case 'leak': this.play('leak', .9); break; case 'offer': this.play('card', .5); break; case 'card': this.play('card', .8); break;
      case 'wave': this.play('wave', .6); break; case 'pop': this.play(({ lofi: 'pop', tashi: 'hush', bram: 'stampede', sora: 'bell0', kael: 'valve', mina: 'kettle' } as const)[e.captain], 1, e.x, e.captain === 'mina' ? .7 : 1); if (e.captain !== 'lofi') this.play('splash2', .6, e.x); break; case 'pickup': this.play(e.kind === 'vinyl' ? 'vinyl' : 'pickup', .8, e.x); break;
      case 'nope': this.play('nope', .5); break; case 'freeze': case 'cork': case 'boss': case 'won': case 'lost': this.play(e.e, 1); break;
    }
  }
}
