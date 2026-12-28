// The player's Sui wallet. Nothing in a fight needs it: it brings their own yetis to the bench, pays the stall, holds the Warm Spring and signs for the board.
import type { GoodKind, Row, Shell, Spring } from '../shared/seam.ts';
import type { Transaction } from '@mysten/sui/transactions';
import chain from '../data/chain.json';
import { keep } from './save.ts';

type Account = { address: string };
type Wallet = { name: string; chains: readonly string[]; accounts: readonly Account[]; features: Record<string, any> };
const wallets: Wallet[] = [], ONE = 1e9, SPEND = 'sui:signAndExecuteTransaction', SERVER = (import.meta.env.VITE_RELAY ?? '').replace(/^ws/, 'http') /* the relay's own address answers these too */, P = chain.package, S = chain.spring, SUI = '0x2::sui::SUI';
// The Wallet Standard's handshake: wallets call `register` whenever they load, before us or after.
const register = (...found: Wallet[]) => { for (const w of found) if (!wallets.some(x => x.name === w.name) && w.features['standard:connect'] && w.features[SPEND] && w.chains.some(c => c.startsWith('sui:'))) wallets.push(w); return () => {}; };
addEventListener('wallet-standard:register-wallet', e => (e as CustomEvent).detail({ register })); dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: { register } }));

/** Coins here are free and worth nothing. The free wallet, whose key stays in this browser, exists only then. */
export const test = chain.network === 'testnet', coin = chain.coin;
let mine: { address: string; sign(tx: Transaction): Promise<string>; leave?(): void } | null = null;
export const names = () => wallets.map(w => w.name), selling = () => !!chain.stall;
export const leave = () => { mine?.leave?.(); mine = null; kept = []; };

let line: Promise<import('@mysten/sui/grpc').SuiGrpcClient> | null = null;
const sui = () => line ??= import('@mysten/sui/grpc').then(m => new m.SuiGrpcClient({ network: chain.network as 'testnet', baseUrl: chain.node }));

/** Connects, then reads what the wallet holds. Throws when there is no wallet or the player says no. */
export async function connect(name?: string) {
  const wallet = name ? wallets.find(w => w.name === name) : wallets[0]; if (!wallet) throw new Error('No Sui wallet in this browser');
  const { accounts } = await wallet.features['standard:connect'].connect(), account = accounts[0] ?? wallet.accounts[0]; if (!account) throw new Error('No account shared');
  mine = { address: account.address, leave: () => void wallet.features['standard:disconnect']?.disconnect(), sign: async transaction => (await wallet.features[SPEND].signAndExecuteTransaction({ transaction, account, chain: 'sui:' + chain.network })).digest }; return look();
}
/** The free test wallet: made once, filled by our server, and kept in this browser. */
export async function trial(again = false) {
  if (!test) throw new Error('Only on the test network'); const { Ed25519Keypair } = await import('@mysten/sui/keypairs/ed25519'), old = keep.get('trial'); if (again && !old) return null;
  const key = old ? Ed25519Keypair.fromSecretKey(old) : Ed25519Keypair.generate(), address = key.toSuiAddress();
  const wallet = { address, sign: async (transaction: Transaction) => { const r = await (await sui()).signAndExecuteTransaction({ transaction, signer: key, include: { effects: true } }); if (!r.Transaction) throw new Error(JSON.stringify(r.FailedTransaction?.status)); return r.Transaction.digest; } };
  if (!again) { const r = await fetch(SERVER + '/drip', { method: 'POST', body: JSON.stringify({ address }) }); if (!r.ok) throw new Error(await r.text()); await (await sui()).waitForTransaction({ digest: (await r.json()).digest }); keep.set('trial', key.getSecretKey()); }
  mine = wallet; return look();
}

async function ask(query: string, variables: Record<string, unknown> = {}): Promise<any> {
  const r = await fetch(chain.yetis.graphql, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) }), { data, errors } = await r.json(); if (!data) throw new Error(errors?.[0]?.message ?? 'Sui did not answer'); return data;
}
/** Mystic Yetis live in kiosks on the main network, so this follows the wallet's kiosk keys to the yetis inside. It only reads. */
async function yetisOf(address: string): Promise<number[]> {
  const LIST = 'nodes{contents{json}}', { address: a } = await ask(`query($a:SuiAddress!,$own:String!){address(address:$a){keys:objects(first:50,filter:{type:"0x2::kiosk::KioskOwnerCap"}){${LIST}} own:objects(first:50,filter:{type:$own}){${LIST}}}}`, { a: address, own: chain.yetis.personalKiosk });
  const json = (list: any) => list.nodes.map((n: any) => n.contents.json), kiosks: string[] = [...json(a.keys).map((k: any) => k.for), ...json(a.own).map((k: any) => k.cap?.for)].filter(Boolean);
  const yetis = (await Promise.all(kiosks.map(async k => { const found: number[] = []; let after: string | null = null; // ponytail: 50 kiosks and 1,000 things in each; page further if a holder ever has more
    for (let page = 0; page < 20; page++) { const f: any = (await ask('query($k:SuiAddress!,$after:String){address(address:$k){dynamicFields(first:50,after:$after){pageInfo{hasNextPage endCursor} nodes{value{... on MoveObject{contents{type{repr} json}}}}}}}', { k, after })).address.dynamicFields;
      for (const n of f.nodes) if (n.value?.contents?.type.repr === chain.yetis.type) found.push(Number(n.value.contents.json.number)); if (!f.pageInfo.hasNextPage) break; after = f.pageInfo.endCursor; }
    return found; }))).flat();
  return [...new Set(yetis)];
}
/** The yetis whose jars this wallet may empty: each in a kiosk it holds the key to. On the test network these are the stand-ins that come with a free wallet. */
let kept: { yeti: number; id: string; kiosk: string; cap: string }[] = [];
async function keeps(owner: string) {
  const c = await sui(), caps = (await c.listOwnedObjects({ owner, type: '0x2::kiosk::KioskOwnerCap', include: { json: true } })).objects; // ponytail: plain kiosks only; a personal kiosk's key has to be borrowed first, which the main network will need
  return (await Promise.all(caps.map(async o => { const kiosk = (o.json as any).for as string, inside = (await c.listDynamicFields({ parentId: kiosk })).dynamicFields.flatMap(f => f.$kind === 'DynamicObject' && f.valueType === chain.holder ? [f.childId] : []);
    return Promise.all(inside.map(async id => ({ yeti: Number((await json(id)).number), id, kiosk, cap: o.objectId }))); }))).flat();
}
const JARS = [[chain.lofi, chain.stall], [SUI, S.jars]] as const;
async function jars(): Promise<NonNullable<Shell['wallet']>['jars']> {
  if (!kept.length) return []; const { Transaction } = await import('@mysten/sui/transactions'), tx = new Transaction(); tx.setSender(mine!.address);
  for (const k of kept) for (const [coin, stall] of JARS) tx.moveCall({ target: P + '::stall::jar', typeArguments: [coin, chain.holder], arguments: [tx.object(stall), tx.pure.id(k.id)] });
  const r = await (await sui()).simulateTransaction({ transaction: tx, include: { commandResults: true } }), n = (i: number) => { const b = r.commandResults![i].returnValues[0].bcs; return Number(new DataView(b.buffer, b.byteOffset, 8).getBigUint64(0, true)) / ONE; };
  return kept.map((k, i) => ({ yeti: k.yeti, lofi: n(i * 2), sui: n(i * 2 + 1) }));
}
/** What the wallet holds: the stall's coin, its yetis, what is in their jars, and the looks it has bought. */
export async function look(): Promise<Shell['wallet']> {
  if (!mine) return null; const { address } = mine, c = await sui();
  const [balance, looks, yetis, full] = await Promise.all([c.getBalance({ owner: address, coinType: chain.lofi }), c.listOwnedObjects({ owner: address, type: P + '::stall::Look', include: { json: true } }), yetisOf(address).catch(() => []), keeps(address).then(k => { kept = k; return jars(); }).catch(() => [])]);
  return { address, lofi: Number(balance.balance.balance) / ONE, yetis: [...new Set([...kept.map(k => k.yeti), ...yetis])], jars: full, goods: [...new Set(looks.objects.map(o => (o.json as any).name as GoodKind))] };
}

const yetiObject = async (n: number): Promise<string> => kept.find(k => k.yeti === n)?.id ?? (await (await fetch('data/yeti-ids.json')).json())[n];
const json = async (id: string) => (await (await sui()).getObject({ objectId: id, include: { json: true } })).object.json as any;
/** Builds a payment, has the wallet sign it, and waits until Sui has it. Returns its digest. */
async function pay(build: (tx: Transaction) => void | Promise<void>): Promise<string> {
  if (!mine || !selling()) throw new Error('Not open'); const { Transaction } = await import('@mysten/sui/transactions'), tx = new Transaction(); tx.setSender(mine.address); await build(tx);
  const digest = await mine.sign(tx), r = await (await sui()).waitForTransaction({ digest }); if (!r.Transaction) throw new Error('Sui turned it away'); return digest;
}
const coins = (tx: Transaction, amount: bigint | number, type = chain.lofi) => tx.coin({ type, balance: BigInt(amount) });
/** What the stall takes. Test coins are free, so there a player who has run out picks up another handful on the way. */
async function lofi(tx: Transaction, amount: number) {
  if (!test || Number((await (await sui()).getBalance({ owner: mine!.address, coinType: chain.lofi })).balance.balance) >= amount) return coins(tx, amount);
  const handful = tx.moveCall({ target: chain.lofi.split('::')[0] + '::tlofi::take', arguments: [tx.object(chain.tap)] }), [paid] = tx.splitCoins(handful, [tx.pure.u64(BigInt(amount))]); tx.transferObjects([handful], mine!.address); return paid;
}
/** Buys a look. The tip goes to the jar of `yeti`; the wells' half is swapped and sent before the purchase is over. It is tried out first, and the wells must get what that try gave them, less 3 in 100 for movement while the player signs. */
export async function buy(good: GoodKind, price: number, yeti: number) {
  const jar = await yetiObject(yeti), order = (floor: bigint) => async (tx: Transaction) => {
    const paid = await lofi(tx, price * ONE), [flow] = tx.moveCall({ target: P + '::stall::buy', typeArguments: [chain.lofi, chain.holder], arguments: [tx.object(chain.stall), tx.pure.string(good), tx.pure.id(jar), paid] });
    tx.moveCall({ target: P + '::wells::pour', typeArguments: [chain.lofi, SUI, chain.usdc], arguments: [flow, tx.object(chain.cetusConfig), tx.object(chain.lofiPool), tx.object(chain.usdcPool), tx.pure.u64(floor), tx.object.clock()] });
  };
  if (!mine || !selling()) throw new Error('Not open'); const { Transaction } = await import('@mysten/sui/transactions'), tx = new Transaction(); tx.setSender(mine.address); await order(1n)(tx);
  const tried = await (await sui()).simulateTransaction({ transaction: tx, include: { events: true } }), poured = tried.Transaction?.events.find(e => e.eventType.endsWith('::wells::Poured'))?.json as any; if (!poured) throw new Error('Sui turned it away');
  return pay(order(BigInt(poured.usdc) * 97n / 100n));
}
/** A tip that goes whole into one yeti's jar. */
export const cheer = (yeti: number, tip: number) => pay(async tx => { const paid = await lofi(tx, tip * ONE); tx.moveCall({ target: P + '::stall::cheer', typeArguments: [chain.lofi, chain.holder], arguments: [tx.object(chain.stall), tx.pure.id(await yetiObject(yeti)), paid] }); });

/** Empties the jar of a yeti this wallet holds, both coins at once. The yeti never leaves its kiosk. */
export const empty = async (yeti: number) => { const k = kept.find(k => k.yeti === yeti), full = (await jars()).find(j => j.yeti === yeti); if (!k || !full) throw new Error('Not your yeti');
  return pay(tx => { tx.transferObjects(JARS.flatMap(([coin, stall], i) => (i ? full.sui : full.lofi) ? [tx.moveCall({ target: P + '::stall::claim', typeArguments: [coin, chain.holder], arguments: [tx.object(stall), tx.object(k.kiosk), tx.object(k.cap), tx.pure.id(k.id)] })] : []), mine!.address); }); };

// --- the Warm Spring ---
let mySpring: string | null = null, went: string | null = null;
const at = (tx: Transaction, spring: any) => [spring, tx.object(S.pool), tx.object(S.registry)], T = [S.type];
/** Reads the pool, everybody's total and the player's own spring. What it has earned is worked out by the contract itself. */
export async function spring(): Promise<Spring> {
  const c = await sui(), [pool, village, purse, own] = await Promise.all([json(S.pool), json(S.village), mine && c.getBalance({ owner: mine.address, coinType: S.type }), mine && c.listOwnedObjects({ owner: mine.address, type: `${P}::spring::Spring<${S.type}>`, include: { json: true } })]);
  const s = pool.state, i = pool.config.interest_config, m = pool.config.margin_pool_config, n = (x: unknown) => Number(x) / 1e9, used = Number(s.total_supply) ? Number(s.total_borrow) / Number(s.total_supply) : 0, best = n(i.optimal_utilization);
  const borrowers = n(i.base_rate) + n(i.base_slope) * Math.min(used, best) + n(i.excess_slope) * Math.max(0, used - best), free = m.rate_limit_enabled ? Math.min(Number(pool.vault), Number(pool.rate_limiter.available)) : Number(pool.vault);
  const o = own?.objects[0], held = o?.json as any; mySpring = o?.objectId ?? null; let earned = 0;
  if (mine && o && Number(held.parked)) { const { Transaction } = await import('@mysten/sui/transactions'), tx = new Transaction(); tx.setSender(mine.address); tx.moveCall({ target: P + '::spring::earned', typeArguments: T, arguments: [tx.object(o.objectId), tx.object(S.pool), tx.object.clock()] }); const r = await c.simulateTransaction({ transaction: tx, include: { commandResults: true } }), b = r.commandResults?.[0]?.returnValues[0]?.bcs; if (b) earned = Number(new DataView(b.buffer, b.byteOffset, 8).getBigUint64(0, true)); }
  return { coin: S.coin, decimals: S.decimals, least: S.least, purse: Math.max(0, Number(purse?.balance.balance ?? 0) - (S.type === SUI ? 5e7 : 0) /* kept for fees */), parked: Number(held?.parked ?? 0), earned, free, rate: borrowers * used * (1 - n(m.protocol_spread)) * 100, yeti: Number(keep.get('spring.yeti')) || kept[0]?.yeti || null, warm: Number(held?.parked ?? 0) >= S.least, sent: { wells: Number(village.wells), yetis: Number(village.yetis) }, doing: null, went };
}
const splash = async (build: (tx: Transaction, spring: any) => void | Promise<void>) => { went = chain.look + await pay(tx => build(tx, tx.object(mySpring!))); };
export async function park(amount: number, yeti: number) {
  const jar = await yetiObject(yeti); keep.set('spring.yeti', String(yeti));
  went = chain.look + await pay(tx => { const s: any = mySpring ? tx.object(mySpring) : tx.moveCall({ target: P + '::spring::dig', typeArguments: T, arguments: [tx.object(S.registry), tx.pure.id(jar), tx.object.clock()] });
    tx.moveCall({ target: P + '::spring::park', typeArguments: T, arguments: [...at(tx, s), coins(tx, amount, S.type), tx.object.clock()] }); if (!mySpring) tx.moveCall({ target: P + '::spring::keep', typeArguments: T, arguments: [s] }); });
}
export const take = (amount: number) => splash((tx, s) => { tx.transferObjects([tx.moveCall({ target: P + '::spring::take', typeArguments: T, arguments: [...at(tx, s), tx.pure.u64(amount), tx.object.clock()] })], mine!.address); });
export const flow = () => splash((tx, s) => { tx.moveCall({ target: P + '::spring::send', typeArguments: [S.type, chain.holder], arguments: [s, tx.object(S.village), tx.object(S.pool), tx.object(S.registry), tx.object(S.jars), tx.object.clock()] }); });
export const release = () => splash((tx, s) => { tx.transferObjects([tx.moveCall({ target: P + '::spring::release', typeArguments: T, arguments: [s] })], mine!.address); });
export async function sit(yeti: number) { keep.set('spring.yeti', String(yeti)); if (!mySpring) return; const jar = await yetiObject(yeti); await splash((tx, s) => { tx.moveCall({ target: P + '::spring::sit', typeArguments: T, arguments: [s, tx.pure.id(jar)] }); }); }

// --- the board ---
const hex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], b => parseInt(b, 16)), base64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Today's ten best, as the contract keeps them. */
export async function top(day: string): Promise<Row[]> {
  const { Transaction } = await import('@mysten/sui/transactions'), { bcs } = await import('@mysten/sui/bcs'), tx = new Transaction(); tx.setSender(mine?.address ?? '0x' + '0'.repeat(64)); tx.moveCall({ target: P + '::board::best', arguments: [tx.object(chain.board), tx.pure.string(day)] });
  const r = await (await sui()).simulateTransaction({ transaction: tx, include: { commandResults: true } }), Line = bcs.struct('Row', { player: bcs.Address, score: bcs.u64(), run: bcs.vector(bcs.u8()) });
  return bcs.vector(Line).parse(r.commandResults![0].returnValues[0].bcs).map(l => ({ player: l.player, score: Number(l.score), run: base64url(Uint8Array.from(l.run)), mine: l.player === mine?.address }));
}
/** Has the referee replay the run and seal its score, then puts it on the board. The run itself goes to Walrus. */
export async function post(run: { day: string; steps: number; log: unknown }) {
  if (!mine) throw new Error('No wallet'); const r = await fetch(SERVER + '/score', { method: 'POST', body: JSON.stringify({ ...run, player: mine.address, board: chain.board }) }); if (!r.ok) throw new Error(await r.text()); const said = await r.json();
  await pay(tx => { tx.moveCall({ target: P + '::board::post', arguments: [tx.object(chain.board), tx.pure.string(run.day), tx.pure.u64(said.score), tx.pure.vector('u8', hex(said.run)), tx.pure.vector('u8', hex(said.seal))] }); });
}
/** A run from the board, straight from Walrus. */
export const fetchRun = async (id: string) => { const r = await fetch(chain.walrus + '/v1/blobs/' + id); if (!r.ok) throw new Error('Walrus did not answer'); return r.text(); };
