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
import { nth, WALKING, yeti } from '../src/shared/book.ts';
import { PRICES } from '../src/sim/data.ts';
import { CLIMBS } from '../src/sim/climbs.ts';
import { Sim, type Player } from '../src/sim/sim.ts';
import { setupFor, today } from '../src/game/today.ts';
import { fair, pack, unpack, type Run } from '../src/game/run.ts';
import chain from '../src/data/chain.json' with { type: 'json' };

const STEPS = 3 /* rules steps in a turn */, TURN = 100 /* ms */, CAPTAINS = ['lofi', 'tashi', 'bram', 'sora', 'kael', 'mina'];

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
const ID = /^0x[0-9a-f]{64}$/, layouts = new Map<string, Layout>(), layout = (id: LevelId): Layout => layouts.get(id) ?? (layouts.set(id, JSON.parse(readFileSync(new URL(`../src/data/levels/${id}.json`, import.meta.url), 'utf8'))), layouts.get(id)!);
/** Plays a daily run again from its taps. Returns the run with the score the rules give it, whatever the phone said. It reads the taps the way anyone who fetches the run later will. */
export function replay(day: string, log: [number, Command, Player?][], steps: number): Run & { phase: string; wave: number } {
  const run = unpack(pack({ day, steps, score: 0, log: log as Run['log'] })), age = run && Date.parse(today().day) - Date.parse(run.day); if (!run || !(age === 0 || age === 864e5) /* a fight may run past midnight */) throw new Error('not a run');
  const now = today(new Date(day + 'T12:00:00Z')), sim = new Sim(setupFor('daily', now.daily, layout(now.daily), {} as any, now, 0)), at = Map.groupBy(run.log, l => l[0]), over = () => sim.s.phase === 'won' || sim.s.phase === 'lost';
  while (sim.steps < run.steps && !over()) sim.step((at.get(sim.steps) ?? []).map(l => l[1]));
  if (!over()) throw new Error('not finished'); const { phase, score, wave } = sim.look(); return { day, steps: sim.steps, score, log: run.log.filter(l => l[0] < sim.steps), phase, wave };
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
/** On the test network only: fills a new player's wallet with 0.3 test SUI, enough for a few stays in the spring and the fees, some of the stall's stand-in coin, and a stand-in yeti in its own kiosk with a first tip in its jar. One at a time, once an address, a few a day from one place. */
const purse = process.env.TEST_WALLET && chain.network === 'testnet' ? Ed25519Keypair.fromSecretKey(process.env.TEST_WALLET) : null, sui = new SuiGrpcClient({ network: 'testnet', baseUrl: chain.node }), given = new Map<string, number>(); let before: Promise<unknown> = Promise.resolve(); setInterval(() => given.clear(), 864e5).unref();
function drip(address: string, who: string): Promise<string> {
  if (!purse) throw new Error('closed'); if (given.has(address) || (given.get(who) ?? 0) >= 5 || (given.get('all') ?? 0) >= 200) throw new Error('enough'); given.set(address, 1); for (const k of [who, 'all']) given.set(k, (given.get(k) ?? 0) + 1);
  const next = before.then(async () => { const tx = new Transaction(); const [kin, type] = [chain.lofi.split('::')[0], [chain.holder]], coins = tx.moveCall({ target: kin + '::tlofi::take', arguments: [tx.object(chain.tap)] }), [tip] = tx.splitCoins(coins, [50_000_000_000n]);
    const [kiosk, cap] = tx.moveCall({ target: '0x2::kiosk::new' }), pet = tx.moveCall({ target: kin + '::yeti::adopt', arguments: [tx.pure.u64(nth(Number(BigInt(address) % BigInt(WALKING))).id)] }), id = tx.moveCall({ target: '0x2::object::id', typeArguments: type, arguments: [pet] });
    tx.moveCall({ target: '0x2::kiosk::place', typeArguments: type, arguments: [kiosk, cap, pet] }); tx.moveCall({ target: '0x2::transfer::public_share_object', typeArguments: ['0x2::kiosk::Kiosk'], arguments: [kiosk] });
    tx.moveCall({ target: chain.package + '::stall::cheer', typeArguments: [chain.lofi, chain.holder], arguments: [tx.object(chain.stall), id, tip] }); tx.transferObjects([tx.coin({ balance: 300_000_000n }), coins, cap], address);
    const t = await sui.signAndExecuteTransaction({ transaction: tx, signer: purse, include: { effects: true } }); if (!t.Transaction) throw new Error('Sui turned it away'); await sui.waitForTransaction({ digest: t.Transaction.digest }); return t.Transaction.digest; });
  before = next.catch(() => { given.delete(address); for (const k of [who, 'all']) given.set(k, (given.get(k) ?? 1) - 1); }); return next;
}

/** Asks in the last minute for a score, and for a wallet, from each address and from everybody. */ const asked = new Map<string, number>(); setInterval(() => asked.clear(), 60e3).unref();
const http = createServer((q, r) => {
  r.setHeader('access-control-allow-origin', '*'); r.setHeader('access-control-allow-headers', 'content-type'); if (q.method === 'OPTIONS') return void r.writeHead(204).end();
  if (q.url === '/health') return void r.end('ok'); if (q.method !== 'POST' || (q.url !== '/score' && q.url !== '/drip')) return void r.writeHead(404).end();
  const who = String(q.headers['x-forwarded-for'] ?? q.socket.remoteAddress).split(',').pop()!.trim(); const mine = q.url + who, all = q.url; if ((asked.get(mine) ?? 0) >= 6 || (asked.get(all) ?? 0) >= 60) return void r.writeHead(429).end('wait a minute'); for (const k of [mine, all]) asked.set(k, (asked.get(k) ?? 0) + 1);
  let body = ''; q.on('data', d => { body += d; if (body.length > 3e5) q.destroy(); }); q.on('end', async () => {
    let said: any; try { said = JSON.parse(body); } catch { /* answered below */ } if (!said || typeof said !== 'object') return void r.writeHead(400).end('that is not a question');
    if (q.url === '/drip') { if (!ID.test(said.address)) return void r.writeHead(400).end('that is not an address'); try { const digest = await drip(said.address, who); r.setHeader('content-type', 'application/json'); return void r.end(JSON.stringify({ digest })); } catch (e) { const why = (e as Error).message; console.log('drip', why); return void (why === 'enough' ? r.writeHead(429).end(why) : r.writeHead(503).end('try again in a moment')); } }
    // ponytail: replays on the relay's own thread, a fifth of a second a run; a worker thread when many arrive at once
    const { player, board } = said; let got: ReturnType<typeof replay>;
    try { if (player && !(ID.test(player) && ID.test(board))) throw new Error('not an address'); got = replay(said.day, said.log, said.steps); } catch { return void r.writeHead(400).end('that is not a run'); }
    try { r.setHeader('content-type', 'application/json'); const { log, ...told } = got; if (!player || !board) return void r.end(JSON.stringify(told)); const id = await keepRun(got); r.end(JSON.stringify({ ...told, run: id.toString('hex'), seal: seal(board, got.day, player, got.score, id) })); }
    catch (e) { console.log('score', (e as Error).message); r.writeHead(502).end('the run could not be kept'); } });
});
new WebSocketServer({ server: http, maxPayload: 4096 }).on('connection', welcome);
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) http.listen(Number(process.env.PORT) || 4795, process.env.HOST ?? '127.0.0.1', () => console.log('Tidepeak server on', (http.address() as any).port)); else clearInterval(clock);
