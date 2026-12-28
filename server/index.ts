// Two small jobs for Tidepeak. The relay keeps two phones on the same fight, and the referee replays a daily run before its score counts.
// node --experimental-strip-types server/index.ts        PORT, REFEREE_KEY (a 32-byte ed25519 seed in hex) to seal scores, and TEST_WALLET (a test network key) to fill free test wallets
import { createPrivateKey, createPublicKey, randomInt, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { bcs } from '@mysten/sui/bcs';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { Transaction } from '@mysten/sui/transactions';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Command, Layout, LevelId } from '../src/shared/seam.ts';
import { yeti } from '../src/shared/book.ts';
import { PRICES } from '../src/sim/data.ts';
import { CLIMBS } from '../src/sim/climbs.ts';
import { Sim, type Player } from '../src/sim/sim.ts';
import { setupFor, today } from '../src/game/today.ts';
import { pack, type Run } from '../src/game/run.ts';
import chain from '../src/data/chain.json' with { type: 'json' };

const STEPS = 3 /* rules steps in a turn */, TURN = 100 /* ms */, FIGHT = new Set(['build', 'upgrade', 'sell', 'slot', 'tapTower', 'valve', 'weir', 'supply', 'trap', 'twist', 'move', 'pop', 'next', 'pickup', 'card']), CAPTAINS = ['lofi', 'tashi', 'bram', 'sora', 'kael', 'mina'];
/** A command as a fight may use it: a known name, and only whole or plain numbers and short words with it. */
const fair = (c: unknown): c is Command => { if (!c || typeof c !== 'object' || !FIGHT.has((c as Command).c)) return false; const v = Object.values(c); return v.length < 8 && v.every(x => typeof x === 'number' ? Number.isFinite(x) && Math.abs(x) < 1e5 : typeof x === 'string' && x.length < 24); };

// --- the relay ---
type Guest = { ws: WebSocket; captain: string; crew: number[]; machines: string[] };
type Room = { code: string; guests: (Guest | null)[]; heard: [Command, Player][]; turn: number; paused: boolean; fast: boolean; on: boolean; last: number; marks: Map<number, string> };
const rooms = new Map<string, Room>(), LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const tell = (room: Room, what: object) => { const s = JSON.stringify(what); for (const g of room.guests) if (g?.ws.readyState === 1) g.ws.send(s); };
const code = () => { for (;;) { const c = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); if (!rooms.has(c)) return c; } };

function welcome(ws: WebSocket) {
  let room: Room | undefined, me: Player = 0, budget = 60; const refill = setInterval(() => { budget = 60; }, 1000);
  ws.on('error', () => ws.close());
  ws.on('close', () => { clearInterval(refill); if (!room) return; room.guests[me] = null; if (room.guests.every(g => !g)) rooms.delete(room.code); else tell(room, { gone: me }); });
  ws.on('message', data => {
    if (--budget < 0) return void ws.close(1008, 'too fast'); let m: any; try { m = JSON.parse(String(data)); } catch { return; } if (!m || typeof m !== 'object') return;
    if (!room && (m.start || typeof m.join === 'string')) {
      const guest: Guest = { ws, captain: CAPTAINS.includes(m.captain) ? m.captain : 'lofi', crew: (Array.isArray(m.crew) ? m.crew : []).filter((n: unknown) => typeof n === 'number' && yeti(n)).slice(0, 3), machines: Object.keys(PRICES.build).filter(k => Array.isArray(m.machines) && m.machines.includes(k)) };
      if (m.start) { if (rooms.size >= 500) return void ws.send('{"no":"full"}'); room = { code: code(), guests: [guest, null], heard: [], turn: 0, paused: false, fast: false, on: false, last: Date.now(), marks: new Map() }; rooms.set(room.code, room); ws.send(JSON.stringify({ code: room.code })); }
      else { const r = rooms.get(m.join.trim().toUpperCase()); if (!r || r.guests[1] || !r.guests[0]) return void ws.send('{"no":"code"}'); room = r; me = 1; r.guests[1] = guest; tell(r, { here: r.code }); }
      return;
    }
    if (!room) return; room.last = Date.now();
    if (typeof m.level === 'string' && Object.hasOwn(CLIMBS, m.level) && room.guests.every(Boolean)) { const [a, b] = room.guests as Guest[], seed = randomInt(2 ** 31); Object.assign(room, { heard: [], turn: 0, paused: false, fast: false, on: true }); room.marks.clear();
      room.guests.forEach((g, who) => g!.ws.send(JSON.stringify({ begin: { level: m.level, seed, who, captain: a.captain, mate: b.captain, crew: [a.crew[0], b.crew[0], a.crew[1]].filter(Boolean), machines: [...new Set([...a.machines, ...b.machines])] } }))); }
    else if (m.do && fair(m.do) && room.heard.length < 40) room.heard.push([m.do, me]);
    else if (m.pause) tell(room, { paused: room.paused = !room.paused }); else if (m.speed) tell(room, { fast: room.fast = !room.fast });
    else if (Array.isArray(m.mark)) { const [turn, mark] = m.mark, other = room.marks.get(turn); if (other === undefined) room.marks.set(turn, mark); else { room.marks.delete(turn); if (other !== mark) { console.log('apart', room.code, 'turn', turn); tell(room, { apart: turn }); } } }
  });
}
let odd = false;
const clock = setInterval(() => { odd = !odd; for (const r of rooms.values()) { if (Date.now() - r.last > 30 * 60e3) { for (const g of r.guests) g?.ws.close(); rooms.delete(r.code); } else if (r.on && !r.paused && (r.fast || odd)) { tell(r, { turn: r.turn++, do: r.heard }); r.heard = []; } } }, TURN / 2);

// --- the referee ---
const ID = /^0x[0-9a-f]{64}$/, DAY = /^\d{4}-\d\d-\d\d$/, layouts = new Map<string, Layout>(), layout = (id: LevelId): Layout => layouts.get(id) ?? (layouts.set(id, JSON.parse(readFileSync(new URL(`../src/data/levels/${id}.json`, import.meta.url), 'utf8'))), layouts.get(id)!);
/** Plays a daily run again from its taps. Returns the score the rules give it, whatever the phone said. */
export function replay(day: string, log: [number, Command, Player?][], steps: number) {
  if (!DAY.test(day) || !Array.isArray(log) || log.length > 4000 || !(steps > 0 && steps <= 30000)) throw new Error('not a run');
  const now = today(new Date(day + 'T12:00:00Z')), sim = new Sim(setupFor('daily', now.daily, layout(now.daily), {} as any, now, 0)), at = new Map<number, Command[]>();
  for (const [step, c] of log) if (fair(c)) at.set(step, [...at.get(step) ?? [], c]);
  while (sim.steps < steps && sim.look().phase !== 'won' && sim.look().phase !== 'lost') sim.step(at.get(sim.steps) ?? []);
  const { phase, score, wave } = sim.look(); if (phase !== 'won' && phase !== 'lost') throw new Error('not finished'); return { phase, score, wave, steps: sim.steps };
}
/** Keeps a run on Walrus, where anyone can fetch it and play it back without asking us. Returns its blob ID. */
export async function keepRun(run: Run): Promise<Buffer> {
  const r = await fetch(`${process.env.WALRUS ?? 'https://publisher.walrus-testnet.walrus.space'}/v1/blobs?epochs=${process.env.WALRUS_EPOCHS ?? 53}`, { method: 'PUT', body: pack(run), signal: AbortSignal.timeout(40e3) }), said: any = await r.json(), id = said.newlyCreated?.blobObject.blobId ?? said.alreadyCertified?.blobId;
  if (!id) throw new Error('Walrus did not take it'); return Buffer.from(id, 'base64url');
}
const seed = process.env.REFEREE_KEY, key = seed ? createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(seed, 'hex')]), format: 'der', type: 'pkcs8' }) : null;
/** The bytes `tidepeak::board::post` checks: board, day, player, score, run. */
export function seal(board: string, day: string, player: string, score: number, run: Buffer) { if (!key) return null; const said = Buffer.concat([bcs.Address.serialize(board).toBytes(), bcs.string().serialize(day).toBytes(), bcs.Address.serialize(player).toBytes(), bcs.u64().serialize(score).toBytes(), bcs.vector(bcs.u8()).serialize(run).toBytes()]); return sign(null, said, key).toString('hex'); }
export const referee = () => key && createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');

// --- the free test wallet ---
/** On the test network only: fills a new player's wallet with 0.3 test SUI, enough for a few stays in the spring and the fees, and some of the stall's stand-in coin. One at a time, once an address, a few a day from one place. */
const purse = process.env.TEST_WALLET && chain.network === 'testnet' ? Ed25519Keypair.fromSecretKey(process.env.TEST_WALLET) : null, sui = new SuiGrpcClient({ network: 'testnet', baseUrl: chain.node }), given = new Map<string, number>(); let before: Promise<unknown> = Promise.resolve(); setInterval(() => given.clear(), 864e5).unref();
function drip(address: string, who: string): Promise<string> {
  if (!purse) throw new Error('closed'); if (given.has(address) || (given.get(who) ?? 0) >= 5 || (given.get('all') ?? 0) >= 200) throw new Error('enough'); given.set(address, 1); for (const k of [who, 'all']) given.set(k, (given.get(k) ?? 0) + 1);
  const next = before.then(async () => { const tx = new Transaction(); tx.transferObjects([tx.coin({ balance: 300_000_000n }), tx.moveCall({ target: chain.lofi.split('::')[0] + '::tlofi::take', arguments: [tx.object(chain.tap)] })], address);
    const t = await sui.signAndExecuteTransaction({ transaction: tx, signer: purse, include: { effects: true } }); if (!t.Transaction) throw new Error('Sui turned it away'); await sui.waitForTransaction({ digest: t.Transaction.digest }); return t.Transaction.digest; });
  before = next.catch(() => { given.delete(address); }); return next;
}

/** Asks for a score in the last minute, from each address and from everybody. */ const asked = new Map<string, number>(); setInterval(() => asked.clear(), 60e3).unref();
const http = createServer((q, r) => {
  r.setHeader('access-control-allow-origin', '*'); r.setHeader('access-control-allow-headers', 'content-type'); if (q.method === 'OPTIONS') return void r.writeHead(204).end();
  if (q.url === '/health') return void r.end('ok'); if (q.method !== 'POST' || (q.url !== '/score' && q.url !== '/drip')) return void r.writeHead(404).end();
  const who = String(q.headers['x-forwarded-for'] ?? q.socket.remoteAddress).split(',').pop()!.trim(); if ((asked.get(who) ?? 0) >= 6 || (asked.get('all') ?? 0) >= 60) return void r.writeHead(429).end('wait a minute'); for (const k of [who, 'all']) asked.set(k, (asked.get(k) ?? 0) + 1);
  let body = ''; q.on('data', d => { body += d; if (body.length > 3e5) q.destroy(); }); q.on('end', async () => {
    if (q.url === '/drip') { try { const { address } = JSON.parse(body); if (!ID.test(address)) return void r.writeHead(400).end('that is not an address'); r.setHeader('content-type', 'application/json'); return void r.end(JSON.stringify({ digest: await drip(address, who) })); } catch (e) { const why = (e as Error).message; console.log('drip', why); return void r.writeHead(why === 'enough' ? 429 : 503).end(why); } }
    // ponytail: replays on the relay's own thread, about half a second a run; a worker thread when many arrive at once
    let run: Run, got: ReturnType<typeof replay>, player: string, board: string;
    try { const said = JSON.parse(body); ({ player, board } = said); if (player && !(ID.test(player) && ID.test(board))) throw new Error('not an address'); got = replay(said.day, said.log, said.steps); run = { day: said.day, steps: got.steps, score: got.score, log: said.log.filter((l: any) => fair(l[1]) && l[0] < got.steps) }; } catch { return void r.writeHead(400).end('that is not a run'); }
    try { r.setHeader('content-type', 'application/json'); if (!player || !board) return void r.end(JSON.stringify(got)); const id = await keepRun(run); r.end(JSON.stringify({ ...got, run: id.toString('hex'), seal: seal(board, run.day, player, got.score, id) })); }
    catch (e) { console.log('score', (e as Error).message); r.writeHead(502).end('the run could not be kept'); } });
});
new WebSocketServer({ server: http, maxPayload: 4096 }).on('connection', welcome);
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) http.listen(Number(process.env.PORT) || 4795, process.env.HOST ?? '127.0.0.1', () => console.log('Tidepeak server on', (http.address() as any).port)); else clearInterval(clock);
