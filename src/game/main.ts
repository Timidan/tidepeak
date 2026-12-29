import 'pixi.js/unsafe-eval'; // pages that forbid eval still get a picture
import { Assets, DOMAdapter } from 'pixi.js';
import { STEP, type Command, type GameEvent, type GameState, type BossKind, type Layout, type LevelId, type Mode, type Screen, type Shell, type TowerKind } from '../shared/seam.ts';
import { GOODS, LEVELS, SUPPLIES, TOWERS, TRAPS } from '../shared/names.ts';
import { PRICES } from '../sim/data.ts';
import { Sim, type Player, type Setup } from '../sim/sim.ts';
import { view } from '../view/index.ts';
import { WORLD, wideEvent, wideState } from '../view/stage/wide.ts';
import { loadOnes } from '../view/yeti/index.ts';
import { Audio } from './audio.ts';
import { finish, keep, open, raise, reached, store, tour } from './save.ts';
import { bench, setupFor, today } from './today.ts';
import * as wallet from './wallet.ts';
import { pack, unpack, type Run } from './run.ts';
import { canPlay, Friend, type Begin } from './friend.ts';
import { Practice, School } from './school.ts';

Assets.setPreferences({ preferWorkers: false });
const early = (window as unknown as { early?: Record<string, Promise<Response>> }).early ?? {}, plain = DOMAdapter.get(); // index.html has already asked for the biggest pictures
DOMAdapter.set({ ...plain, fetch: (url, options) => { const name = Object.keys(early).find(f => String(url).endsWith(f)); if (!name) return plain.fetch(url, options); const p = early[name]; delete early[name]; return p.catch(() => plain.fetch(url, options)); } });
const layouts = import.meta.glob<Layout>('../data/levels/*.json', { eager: true, import: 'default' }), plan = (id: LevelId) => layouts[`../data/levels/${id}.json`];

const save = open(), now0 = today(), best = (id: LevelId) => Number(keep.get('best.' + id) ?? (id === 'cork' ? keep.get('best') : 0)) || 0;
const shell: Shell = { title: true, screen: 'title', mode: 'climb', level: 'cork', paused: false, speed: 1, sound: keep.get('sound') !== 'off', best: best('cork'), save, bench: bench(now0.day), today: now0, reward: null, wallet: null, paying: 'no', friend: null, test: wallet.test, coin: wallet.coin, trial: 'no', spring: null, rows: null, posting: 'no' };
const audio = new Audio(), school = new School(); audio.sound(shell.sound);
let sim: Sim, prev: GameState, now: GameState, waiting: Command[] = [], events: GameEvent[] = [], spare = 0, last = 0, ready = false, drawn: LevelId = 'cork', friend: Friend | null = null, duo: Begin | undefined;
/** A finished run: what it started from and every tap with its step. The rules play it again exactly. */
type Tape = { day?: string; score?: number; setup: Setup; log: [number, Command, Player][]; steps: number; level: LevelId; mode: Mode; reward: Shell['reward'] };
let setup: Setup, done: Tape | null = null, film: Tape | null = null, held = 0, soon: Command | null = null /* tapped a moment too early */, drag = 0 /* seconds left of a slow moment */;
/** A friend's run plays through quietly while the title shows, to learn its score at the end of each wave. */
let rival: { tape: Tape; sim: Sim; marks: number[]; new: boolean } | null = null;

/** The crew is borrowed for a day, so yesterday's makes room for today's. */
function crew() { const may = [...shell.bench, ...shell.wallet?.yetis ?? []], stay = save.crew.filter(id => may.includes(id)); save.crew = [...stay, ...[0, 2, 5, 3].map(i => shell.bench[i]).filter(id => id !== undefined && !stay.includes(id))].slice(0, 3); }
function fresh(tape: Tape | null = null) { crew(); film = tape; shell.watching = !!tape; if (!tape && shell.speed === 4) shell.speed = 2; setup = tape?.setup ?? setupFor(shell.mode, shell.level, plan(shell.level), save, shell.today, crypto.getRandomValues(new Uint32Array(1))[0], duo); setup.machines &&= [...setup.machines]; sim = new Sim(setup); school.begin(shell.mode === 'lesson' && !tape ? new Practice(sim, setup.layout) : null); shell.lesson = null; soon = null; drag = 0; waiting = []; spare = 0; shell.reward = null; prev = now = snapshot(); }
/** Each phone sees its own captain as the captain and the friend's as the mate. */
const snapshot = (): GameState => { const s = sim.look(); return { ...s, ...duo?.who && s.mate ? { captain: s.mate, mate: s.captain } : {}, shell: { ...shell } }; };
const wait = document.getElementById('wait')!, word = wait.querySelector('span')!, still = matchMedia('(prefers-reduced-motion: reduce)'), CLOSE = 320, OPEN = 420, nap = (ms: number) => new Promise(r => setTimeout(r, still.matches ? 0 : ms));
/** Covers the picture, changes what is behind the cover, and opens it again. One change at a time. */
let cover = Promise.resolve();
const lift = async () => { wait.dataset.now = 'opening'; await nap(OPEN); wait.hidden = true; };
const behind = (name: string, change: () => unknown) => cover = cover.then(async () => { word.textContent = name; wait.dataset.now = 'closing'; wait.hidden = false; audio.told('cover'); await nap(CLOSE); wait.dataset.now = 'closed'; try { await change(); } catch (e) { console.error(e); } last = performance.now(); await lift(); });
/** The next mountain's pictures arrive while the map or the reward is being looked at. */
const warm = () => { const id = Object.keys(LEVELS).find(l => !save.stars[l as LevelId]) as LevelId | undefined; if (id && id !== drawn) void view.warm(plan(id)); };
/** Whatever leaves the title waits, behind the cover, for the pictures the title didn't need. */
let rested = false; const rest = () => view.rest().then(() => { rested = true; });
/** Between the mountain and the places around it. */
const visit = (to: Screen) => { const change = () => { shell.screen = to; shell.title = to === 'title'; shell.paused = false; if (to === 'map') warm(); if (to !== 'title') void arrive(to); }, out = (s: Screen) => s === 'title' || s === 'fight'; if (out(shell.screen) === out(to)) change(); else void behind('', async () => { await rest(); change(); }); };
/** Puts a level on the screen and starts its fight. */
async function climb(id: LevelId, mode: Mode = 'climb', begin?: Begin, tape: Tape | null = null) {
  if (mode === 'together' && !begin && !tape) { if (friend) return friend.say({ level: id }); mode = 'climb'; } duo = begin; // the relay answers both phones with the same start
  const day = today(); if (day.day !== shell.today.day) { shell.today = day; shell.bench = bench(day.day); }
  if (tape) { /* its own level */ } else if (mode === 'daily') id = day.daily; else if (mode === 'expedition') id = day.expedition[save.expedition?.at ?? 0]; else if (!begin && !reached(save, id)) return;
  const change = async () => { shell.level = id; shell.mode = mode; shell.best = best(id); fresh(tape); shell.title = false; shell.screen = 'fight'; shell.paused = false; if (setup.rare) void loadOnes(); /* ready before the guest arrives in the third wave */ if (drawn === id) return; ready = false; await view.start(host, plan(id), PRICES, send); drawn = id; ready = true; };
  if (shell.title && drawn === id && rested) await change(); /* the title already shows this mountain */ else await behind(LEVELS[id][0], async () => { await rest(); await change(); });
}
/** Everything that waits for the player's wallet ends here, with the reason in words when it didn't work. */
async function sui(work: () => Promise<unknown>, paid = false) {
  shell.note = undefined; if (paid) shell.paying = 'asking';
  try { await work(); if (paid) shell.paying = 'sent'; } catch (e) { if (paid) shell.paying = 'failed'; const why = String(e); console.warn(why); shell.note = /No Sui wallet/.test(why) ? 'This browser has no Sui wallet. Open Tidepeak inside your wallet’s own browser.' : /enough/.test(why) ? 'That’s all the free wallets for today. Come back tomorrow.' : paid && !wallet.selling() ? 'The shop isn’t open yet.' : /reject|denied|cancel/i.test(why) ? 'You said no in your wallet. Nothing was spent.' : 'That didn’t go through. Try again in a moment.'; }
  if (paid && shell.wallet) shell.wallet = await wallet.look().catch(() => shell.wallet);
}
/** A wallet and what it keeps in the spring appear together, so no place shows half of it for a moment. */
async function own(w: Shell['wallet']) { const s = await wallet.spring().catch(() => shell.spring); shell.wallet = w; shell.spring = s; }
/** The free test wallet comes back by itself the first time a place that needs it is opened. */
let back: Promise<void> | null = null; const wake = () => back ??= (async () => { if (!wallet.test || shell.wallet || !wallet.selling() || !keep.get('trial')) return; shell.trial = 'back'; const w = await wallet.trial(true); if (w) await own(w); shell.trial = w ? 'on' : 'no'; })().catch(() => { back = null; shell.trial = 'no'; });
/** What each place shows from Sui is read when it is opened, and again every few seconds while it stays open. */
async function arrive(to: Screen) {
  posting(); if (!wallet.selling() || to === 'map' || to === 'fight' || to === 'jukebox') return; await wake();
  if (to === 'spring' || to === 'village') for (;;) { if (!shell.spring?.doing) { const s = await wallet.spring().catch(() => null); if (s && !shell.spring?.doing) shell.spring = s; } if (shell.screen !== 'spring') return; await nap(5000); if (shell.screen !== 'spring') return; }
  if (to === 'board') { shell.rows ??= null; shell.rows = await wallet.top(today().day).catch(() => shell.rows ?? undefined); }
}
/** One change to the spring: the wallet signs it, then the place and the yeti's jar show what Sui says afterwards. */
function pour(doing: NonNullable<NonNullable<Shell['spring']>['doing']>, work: () => Promise<unknown>) { const s = shell.spring; if (!s || s.doing) return; shell.spring = { ...s, doing }; void sui(async () => { await work(); audio.play('pour', .5); }).then(async () => { [shell.wallet, shell.spring] = await Promise.all([wallet.look().catch(() => shell.wallet), wallet.spring().catch(() => ({ ...s, doing: null }))]); }); }
/** The day's best run can go on the board once, and again if it is beaten. */
const posting = () => { const run = unpack(keep.get('daily.run')); if (shell.posting !== 'asking') shell.posting = !wallet.selling() || run?.day !== today().day ? 'no' : keep.get('posted') === run.day + run.score ? 'posted' : 'can'; };
async function trial() { shell.trial = 'making'; try { await own(await wallet.trial()); shell.trial = 'on'; } catch (e) { shell.trial = 'no'; throw e; } }
async function post() {
  const run = unpack(keep.get('daily.run')); if (!run || shell.posting === 'asking') return; shell.posting = 'asking'; shell.note = undefined;
  try { await wake(); if (!shell.wallet) await trial(); await wallet.post(run); keep.set('posted', run.day + run.score); shell.posting = 'posted'; shell.rows = await wallet.top(run.day).catch(() => shell.rows); } catch (e) { console.warn(e); shell.posting = 'failed'; }
}
function play(code?: string) {
  friend?.leave(); shell.friend = null; shell.note = undefined; if (!canPlay()) { shell.note = 'Playing with a friend opens with the public release.'; return; }
  friend = new Friend(save, code, h => { if ('friend' in h) shell.friend = h.friend!; if (h.note) shell.note = h.note; if (h.alone) friend = null; /* the fight goes on here with both captains */ if (h.paused !== undefined) shell.paused = h.paused; if (h.fast !== undefined) shell.speed = h.fast ? 2 : 1; if (h.begin) void climb(h.begin.level, 'together', h.begin); });
}
/** Keeps the run that just ended. The day's best is written down too: its day and taps are all it takes. */
function tape() {
  done = { setup, log: sim.log, steps: sim.steps, level: shell.level, mode: shell.mode, reward: shell.reward }; shell.tapes = { ...shell.tapes!, last: true };
  if (shell.mode === 'daily' && now.score >= (save.daily?.score ?? 0)) { keep.set('daily.run', pack({ day: shell.today.day, log: sim.log, steps: sim.steps, score: now.score })); shell.tapes.daily = true; posting(); }
}
/** A run of any day, ready to play: the day itself says which level, crew and machines. */
function tapeOf(run: Run): Tape { const t = today(new Date(run.day + 'T12:00:00Z')); return { ...run, setup: setupFor('daily', t.daily, plan(t.daily), save, t, 0), level: t.daily, mode: 'daily', reward: null }; }
function dailyTape(): Tape | null { const run = unpack(keep.get('daily.run')); return run?.day === shell.today.day ? tapeOf(run) : null; }
function meet(run: Run | null, fresh = false) { if (!run || (!fresh && run.day !== shell.today.day)) return; const tape = tapeOf(run); rival = { tape, sim: new Sim(tape.setup), marks: [], new: fresh }; shell.rival = { day: run.day, score: null, gap: null }; if (fresh) keep.set('rival', pack(run)); }
function chase() {
  if (!rival || shell.rival?.score !== null) return; // nothing to learn, or learnt already
  const { sim: s, tape: t, marks } = rival;
  for (let i = 0; i < 60; i++) { const { phase, wave } = (s as any).s; if (s.steps >= t.steps || phase === 'won' || phase === 'lost') { const score = s.look().score; if (score === t.score) shell.rival = { ...shell.rival!, score }; else { rival = null; shell.rival = { ...shell.rival!, old: true }; } return; } const at = s.steps; s.step(t.log.filter(l => l[0] === at).map(l => l[1])); if (phase === 'wave' && (s as any).s.phase !== 'wave') marks[wave] = s.look().score; }
}
/** Sends a fight to other people: the day's best run goes as a link that plays it, any other fight as the game's address. By the phone's own share sheet, as a post on X, or as a picture. */
function share(said: (word: string) => void, how?: 'x' | 'picture') {
  const daily = shell.screen !== 'fight' || shell.mode === 'daily' /* the map sends the day's best too */, run = daily && keep.get('daily.run'), url = location.origin + location.pathname + (run ? '#run=' + run : ''), text = daily ? `I scored ${save.daily?.score ?? 0} on today’s run in Tidepeak. Beat it.` : now.phase === 'won' ? `I held ${LEVELS[shell.level][0]} in Tidepeak with ${now.lives} of ${now.maxLives} lives left.` : `I reached wave ${now.wave} on ${LEVELS[shell.level][0]} in Tidepeak.`;
  const copy = () => navigator.clipboard.writeText(url).then(() => said('Copied'), () => said('Not copied')), hand = (what: ShareData, or: () => unknown) => navigator.share(what).catch(e => { if (e?.name !== 'AbortError') void or(); });
  if (how === 'x') window.open('https://x.com/intent/post?' + new URLSearchParams({ text, url }), '_blank', 'noopener');
  else if (how === 'picture') void view.postcard?.(now).then(png => { const file = new File([png], 'tidepeak.png', { type: 'image/png' }), put = () => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); said('Saved'); }; if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) void hand({ files: [file], text, url }, put); else put(); }).catch(() => said('Not saved'));
  else if (typeof navigator.share === 'function') void hand({ title: 'Tidepeak', text, url }, copy); else void copy();
}
/** Seconds until a valve or a gate can be turned again. A tap a little too early waits for it instead of being lost. */
const wait4 = (c: Command) => c.c === 'valve' ? now.valves[c.valve]?.ready ?? 0 : c.c === 'weir' ? now.weirs[c.weir]?.ready ?? 0 : 0;
function send(c: Command) {
  audio.did(c);
  if (c.c === 'play') { void audio.start(); if (rival?.new) { rival.new = false; if (rival.tape.day === today().day) void climb(shell.today.daily, 'daily'); else { send({ c: 'watch', what: 'rival' }); rival = shell.rival = null; } /* that day is over: nothing left to race */ } else if (shell.title && !save.stars.cork) void climb('cork', keep.get('practised') ? 'climb' : 'lesson'); else visit('map'); }
  else if (c.c === 'learn') void climb('cork', 'lesson');
  else if (c.c === 'skip') { keep.set('practised', '1'); if (save.stars.cork) visit('map'); else void climb('cork'); }
  else if (c.c === 'again') void climb(shell.level, shell.mode);
  else if (c.c === 'watch') { const t = c.what === 'last' ? done : c.what === 'rival' ? rival?.tape : dailyTape(); if (t && !friend) void climb(t.level, t.mode, undefined, t); }
  else if (c.c === 'share') share(c.said, c.how);
  else if (c.c === 'tour') shell.tour = tour(save);
  else if (c.c === 'go') visit(c.to);
  else if (c.c === 'level') void climb(c.id, c.mode);
  else if (c.c === 'captain') { if (save.captains.includes(c.kind)) { save.captain = c.kind; store(save); } }
  else if (c.c === 'crew') { save.crew = c.ids.slice(0, 3); store(save); }
  else if (c.c === 'mix') { if (save.tunes.includes(c.tune)) { save.mix = save.mix.includes(c.tune) ? save.mix.filter(t => t !== c.tune) : [...save.mix, c.tune]; store(save); } }
  else if (c.c === 'raise') { if (raise(save, c.what)) audio.play('hammer', .5); }
  else if (c.c === 'wallet') { if (shell.wallet) { wallet.leave(); shell.wallet = null; crew(); } else void sui(async () => own(await wallet.connect(c.name))); }
  else if (c.c === 'buy') void sui(() => wallet.buy(c.good, GOODS[c.good][2], save.crew[0]), true);
  else if (c.c === 'cheer') void sui(() => wallet.cheer(c.yeti, 100), true);
  else if (c.c === 'empty') void sui(() => wallet.empty(c.yeti), true);
  else if (c.c === 'trial') { if (shell.trial === 'no') void sui(trial).then(() => arrive(shell.screen)); }
  else if (c.c === 'spring') { if (c.do === 'yeti') { const s = shell.spring; if (s) shell.spring = { ...s, yeti: c.yeti }; void sui(() => wallet.sit(c.yeti)); } else if (c.do === 'park') pour('park', () => wallet.park(c.amount, shell.spring?.yeti ?? save.crew[0])); else if (c.do === 'take') pour('take', () => wallet.take(c.amount)); else if (c.do === 'send') pour('send', wallet.flow); else pour('release', wallet.release); }
  else if (c.c === 'post') void post();
  else if (c.c === 'top') void wallet.fetchRun(c.run).then(text => { const run = unpack(text); if (run && !friend) { const t = tapeOf(run); void climb(t.level, t.mode, undefined, t); } else shell.note = 'That run can’t be read.'; }, () => { shell.note = 'Walrus didn’t answer. Try again in a moment.'; });
  else if (c.c === 'wear') { if (shell.wallet?.goods.includes(c.good)) { save.wearing = save.wearing.includes(c.good) ? save.wearing.filter(g => g !== c.good) : [...save.wearing, c.good]; store(save); } }
  else if (c.c === 'friend') play(c.code);
  else if (duo && friend && (c.c === 'pause' || c.c === 'speed')) friend.say({ [c.c]: true });
  else if (c.c === 'pause') shell.paused = !shell.paused; else if (c.c === 'speed') shell.speed = shell.speed === 1 ? 2 : shell.speed === 2 && film ? 4 : 1;
  else if (c.c === 'sound') { shell.sound = !shell.sound; audio.sound(shell.sound); keep.set('sound', shell.sound ? 'on' : 'off'); }
  else if (school.practice && (c.c === 'next' || c.c === 'sell')) return; // the practice decides when they come
  else if (shell.screen === 'fight' && !shell.paused && !film) { const early = wait4(c); if (early > 0 && early < .6) { soon = c; return; } const tap = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v])) as unknown as Command; if (duo && friend) friend.say({ do: tap }); else waiting.push(tap); }
}
function frame(time: number) {
  requestAnimationFrame(frame); let dt = Math.min(.1, (time - last) / 1000 || 0); last = time; if (!ready) return;
  if (drag > 0) { const slow = drag > .5 ? .3 : 1 - .7 * drag / .5; drag -= dt; dt *= slow; }
  if (soon && wait4(soon) <= 0) { const c = soon; soon = null; send(c); }
  if (!shell.paused && (shell.title || shell.screen === 'fight')) spare += dt * shell.speed;
  if (duo && friend) { const behind = friend.ahead(sim.steps); if (behind > 9) spare += STEP; else if (behind <= 0) spare = Math.min(spare, STEP * .99); } // wait for the relay, or hurry after it
  if (now.phase !== 'cards') held = 0; else if (!duo && (film ? (held += dt) < 1.4 : !waiting.length)) { spare = 0; prev = now; } // time stands still over the cards, so a run never holds the wait
  chase();
  while (spare >= STEP && (!duo || !friend || friend.ahead(sim.steps) > 0)) {
    spare -= STEP; if (duo && friend) { friend.check(sim.steps, () => sim.mark()); sim.step(friend.taps(sim.steps)); } else if (film) { const next = film.log.find(l => l[0] >= sim.steps)?.[0] ?? film.steps; if (!now.wave && !now.towers.length) while (sim.steps < next - 30) sim.step(); /* nobody watches someone think */ const at = sim.steps; sim.step(film.log.filter(l => l[0] === at).map(l => [l[1], l[2]] as const)); if (sim.steps > film.steps + 30) send({ c: 'go', to: 'map' }); /* recorded under older rules */ } else { const me = duo?.who ?? 0; sim.step(waiting.map(c => [c, me] as const)); waiting = []; } events.push(...sim.events); prev = now; now = snapshot();
    if (film) { if (now.phase === 'won' || now.phase === 'lost') shell.reward = film.reward && { ...film.reward, frost: 0, machines: [], tune: null }; } else for (const e of sim.events) { if (e.e === 'cooled' && e.enemy.yeti.id && !save.met.includes(e.enemy.yeti.id)) save.met.push(e.enemy.yeti.id); if (e.e === 'cooled' && e.enemy.boss && shell.mode !== 'lesson' && !save.bosses.includes(e.enemy.kind as BossKind)) save.bosses.push(e.enemy.kind as BossKind);
      if (e.e === 'won' || e.e === 'lost') shell.reward = finish(save, { mode: shell.mode, level: shell.level, won: e.e === 'won', lives: now.lives, wave: now.wave, score: now.score, cards: now.cards, today: shell.today }); if (e.e === 'won' || e.e === 'lost') tape(); if (e.e === 'won') warm(); }
    if (!duo && sim.events.some(e => e.e === 'lost' || (e.e === 'cooled' && e.enemy.boss))) drag = 1;
    if (rival?.tape.day === shell.today.day && !film && shell.mode === 'daily' && prev.phase === 'wave' && now.phase !== 'wave') shell.rival = { ...shell.rival!, gap: now.score - (rival.marks[now.wave] ?? rival.sim.look().score) };
    if (!film && now.phase === 'won' && shell.mode === 'climb' && now.lives > shell.best) { shell.best = now.lives; keep.set('best.' + shell.level, String(now.lives)); }
  }
  if (shell.screen === 'fight' && !shell.title && !shell.paused) shell.lesson = film ? null : school.look(now, plan(shell.level), events);
  shell.wallets = wallet.names(); shell.selling = wallet.selling(); now.shell = { ...shell }; const beat = audio.beat(); if (beat !== null) prev.beat = now.beat = beat;
  view.frame(prev, now, events, spare / STEP, shell.paused ? 0 : dt * shell.speed); WORLD.wide ? audio.frame(wideState(now, prev), events.map(wideEvent)) : audio.frame(now, events); events = [];
}
const host = document.getElementById('game')!;
if (new URLSearchParams(location.search).has('tour')) shell.tour = tour(save);
fresh(); shell.tapes = { last: false, daily: !!dailyTape(), send: window.top === window }; meet(unpack(new URLSearchParams(location.hash.slice(1)).get('run')), true); if (!rival) meet(unpack(keep.get('rival')));
/** Someone new is being introduced: the fight slows for that long. Never while a friend or a recording keeps the time. */
host.addEventListener('tidepeak:meet', e => { audio.play('hammer', .6); if (!duo && !film) drag = Math.max(drag, Math.min(3, (e as CustomEvent<number>).detail)); });
host.addEventListener('tidepeak:replay', e => { e.preventDefault(); send({ c: 'again' }); });
addEventListener('pointerdown', () => void audio.start(), { once: true });
/** A window pulled into another shape gets the dam the other way up, once it has settled. The fight waits and goes on where it was. */
let settling = 0; addEventListener('resize', () => { clearTimeout(settling); settling = window.setTimeout(() => { if (ready && view.turned()) void behind(LEVELS[drawn][0], async () => { if (!view.turned()) return; ready = false; await view.start(host, plan(drawn), PRICES, send); ready = true; }); }, 400); });
host.addEventListener('click', e => { const b = (e.target as Element).closest?.('button'); if (b) audio.press(b); });
host.addEventListener('animationstart', e => audio.told(e.animationName)); host.addEventListener('tidepeak:shard', () => audio.told('shard'));
document.addEventListener('visibilitychange', () => { audio.hush(document.hidden); last = performance.now(); });
await view.start(host, plan('cork'), PRICES, send); ready = true;
requestAnimationFrame(frame); void lift();
/** The small pictures of the build menu and the bag, so neither ever opens on bare prices. */
const small = [...Object.keys(TOWERS).map(k => `towers/${k}1`), ...Object.keys({ ...SUPPLIES, ...TRAPS }).map(k => `ui/${k === 'portableWeir' ? 'gate' : k}`)].map(name => Object.assign(new Image(), { src: `art/${name}.webp` }));
void Promise.allSettled(small.map(i => i.decode())).then(rest).catch(() => {}); // asked for again when it is needed

// For checking late waves by hand: tide.skip(9) builds a full terrace and plays up to that wave.
if (import.meta.env.DEV) Object.assign(window, { tide: { skip(wave: number) { fresh(); shell.title = false; shell.screen = 'fight'; const s = (sim as any).s, L = plan(shell.level); s.shards = 1e5;
  L.pads.forEach((p, i) => sim.step([{ c: 'build', pad: i, kind: p.kind === 'water' ? (['wheel', 'vault'] as const)[i % 2] : ((s.machines as TowerKind[]).filter(k => k !== 'wheel' && k !== 'vault'))[i % (s.machines.length - (s.machines.includes('vault') ? 2 : 1))] }]));
  for (const t of sim.look().towers) sim.step([{ c: 'upgrade', tower: t.id }, { c: 'upgrade', tower: t.id }, { c: 'upgrade', tower: t.id, final: t.id % 2 ? 1 : 2 }]);
  for (let n = 0; n < 60000 && s.wave < wave && s.phase !== 'lost'; n++) { sim.step(s.phase === 'cards' ? [{ c: 'card', pick: 0 }] : n % 150 ? [] : [{ c: 'valve', valve: 0 }]); s.lives = 20; } prev = now = snapshot(); return s.wave; },
  // tide.until('cards') plays quickly to the next time that happens; tide.until('lost', true) does it without defending
  until(phase: string, idle = false) { const s = (sim as any).s; if (idle) { (sim as any).towers.length = 0; s.lives = 2; }
    for (let n = 0; n < 60000 && s.phase !== phase; n++) { if (phase === 'won') s.lives = 20; sim.step(s.phase === 'cards' ? [{ c: 'card', pick: 0 }] : n % 150 || idle ? [] : [{ c: 'valve', valve: 0 }]); } prev = now = snapshot(); return s.phase + ' ' + s.wave; },
  /** leaves the last moment of a level to the game itself, so the win and its rewards are the real ones */ win() { const s = (sim as any).s; this.skip(s.waves || 12); (sim as any).queue.length = 0; (sim as any).enemies.length = 0; s.phase = 'wave'; return s.wave; },
  /** the practice from one of its later steps, with both sprayers standing */ async lesson(step: number) { await climb('cork', 'lesson'); for (const pad of [0, 3]) sim.step([{ c: 'build', pad, kind: 'siphon' }]); sim.step([{ c: 'valve', valve: 0 }]); (school.practice as any).go(step); },
  /** opens any level as if everything had been earned */ all() { if (!shell.tour) send({ c: 'tour' }); }, open: climb, save, sim: () => sim, look: () => now, send, audio } });
