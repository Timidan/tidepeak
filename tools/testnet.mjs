// Everything that puts Tidepeak on Sui's test network. The wallet is a throwaway: its key lives in .env.testnet, which git never sees.
//   node tools/testnet.mjs wallet | faucet | publish <folder> | open
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { getFaucetHost, requestSuiFromFaucetV2 } from '@mysten/sui/faucet';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';

const HOME = new URL('../.env.testnet', import.meta.url), env = () => existsSync(HOME) ? Object.fromEntries(readFileSync(HOME, 'utf8').split('\n').filter(Boolean).map(l => l.split(/=(.*)/s).slice(0, 2))) : {};
if (!env().TEST_WALLET) appendFileSync(HOME, `TEST_WALLET=${Ed25519Keypair.generate().getSecretKey()}\n`, { mode: 0o600 });
export const wallet = Ed25519Keypair.fromSecretKey(env().TEST_WALLET), address = wallet.toSuiAddress();
export const sui = new SuiGrpcClient({ network: 'testnet', baseUrl: 'https://fullnode.testnet.sui.io:443' });
export async function send(tx, what) {
  const r = await sui.signAndExecuteTransaction({ transaction: tx, signer: wallet, include: { effects: true, objectTypes: true, events: true } }), t = r.Transaction ?? r.FailedTransaction;
  if (!r.Transaction) throw new Error(`${what}: ${JSON.stringify(t.status)}`); await sui.waitForTransaction({ digest: t.digest }); console.log(what, t.digest); return t;
}
const [job] = process.argv[1]?.endsWith('testnet.mjs') ? process.argv.slice(2) : [];
if (job === 'faucet') { try { const r = await requestSuiFromFaucetV2({ host: getFaucetHost('testnet'), recipient: address }); console.log(r.status, r.coins_sent?.map(c => c.amount / 1e9)); } catch (e) { console.log('faucet:', e.constructor.name, e.message); } }
if (job === 'wallet' || job === 'faucet') { await new Promise(r => setTimeout(r, 1500)); console.log(address, Number((await sui.getBalance({ owner: address })).balance.balance) / 1e9, 'test SUI'); }

// --- publishing ---
import { execFileSync } from 'node:child_process';
import { createPrivateKey, createPublicKey } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { Transaction } from '@mysten/sui/transactions';
const FILE = new URL('../src/data/chain.json', import.meta.url), chain = () => JSON.parse(readFileSync(FILE, 'utf8')), note = (o) => { const c = chain(); for (const [k, v] of Object.entries(o)) typeof v === 'object' ? Object.assign(c[k], v) : c[k] = v; writeFileSync(FILE, JSON.stringify(c, null, 1) + '\n'); };
/** What a transaction made, by the end of each thing's type. */
const made = t => { const types = t.objectTypes, out = {}; for (const o of t.effects.changedObjects) if (o.idOperation === 'Created') { const type = types[o.objectId] ?? 'package'; (out[type] ??= []).push(o.objectId); } return out; }, find = (m, ...parts) => Object.entries(m).find(([k]) => parts.every(p => k.includes(p)))?.[1][0];
async function publish(folder) {
  const built = JSON.parse(execFileSync(process.env.SUI ?? 'sui', ['move', 'build', '-e', 'testnet', '--dump-bytecode-as-base64'], { cwd: new URL('../' + folder, import.meta.url), stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').find(l => l.startsWith('{')));
  // The outlines in move/cetus and move/deepbook don't know what the real packages lean on, so ask the chain: the newest version of each.
  const all = new Map(), linked = await fetch('https://graphql.testnet.sui.io/graphql', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: `{${built.dependencies.map((d, i) => `p${i}:package(address:"${d}"){address version linkage{originalId upgradedId version}}`).join(' ')}}` }) }).then(r => r.json());
  for (const q of Object.values(linked.data)) for (const l of q.linkage) if (!(all.get(l.originalId)?.version >= Number(l.version))) all.set(l.originalId, { version: Number(l.version), id: l.upgradedId });
  const under = new Set([...all.values()].map(l => l.id)), roots = built.dependencies.filter(d => !all.has(d));
  const tx = new Transaction(); tx.transferObjects([tx.publish({ modules: built.modules, dependencies: [...new Set([...roots, ...under])] })], address); const t = await send(tx, 'published ' + folder), m = made(t); return { pkg: t.effects.changedObjects.find(o => o.outputState === 'PackageWrite').objectId, m };
}
const SUI = '0x2::sui::SUI', CETUS = '0xc0f2d7c939fd55820b9107360e22e1f00f7e414482e17c52c7f67eee6f49b196' /* its newest version there */;
if (job === 'practice') { const { pkg, m } = await publish('move/practice'); note({ lofi: `${pkg}::tlofi::TLOFI`, usdc: `${pkg}::tusdc::TUSDC`, tap: find(m, 'tlofi::Tap'), holder: `${pkg}::yeti::Yeti` }); console.log(m); }
if (job === 'pool') { // pool tlofi <tap> <about> | pool tusdc <tap> <about>: a small Cetus pool against test SUI, so the wells' swap is a real one
  const [, name, tap, about] = process.argv.slice(2), c = chain(), type = name === 'tlofi' ? c.lofi : c.usdc, [takes, price] = name === 'tlofi' ? [10, 1e-5] : [1, 1e9 / 3e6], pkg = type.split('::')[0], tx = new Transaction();
  const take = () => tx.moveCall({ target: `${pkg}::${name}::take`, arguments: [tx.object(tap)] }), a = take(); for (let i = 1; i < takes; i++) tx.mergeCoins(a, [take()]);
  const [low, high] = tx.moveCall({ target: CETUS + '::pool_creator::full_range_tick_range', arguments: [tx.pure.u32(60)] }), b = tx.coin({ balance: 900_000_000n, type: SUI });
  const [position, restA, restB] = tx.moveCall({ target: CETUS + '::pool_creator::create_pool_v2', typeArguments: [type, SUI], arguments: [tx.object(c.cetusConfig), tx.object('0x50eb61dd5928cec5ea04711a2e9b72e5237e79e9fbcd2ce3d5469dc8708e0ee2'), tx.pure.u32(60), tx.pure.u128(BigInt(Math.floor(Math.sqrt(price) * 2 ** 64))), tx.pure.string(''), low, high, a, b, tx.object(about), tx.object('0x587c29de216efd4219573e08a1f6964d4fa7cb714518c2c8a0f29abfa264327d'), tx.pure.bool(false), tx.object.clock()] });
  tx.transferObjects([position, restA, restB], address); note({ [name === 'tlofi' ? 'lofiPool' : 'usdcPool']: find(made(await send(tx, name + ' pool')), 'pool::Pool<') });
}
if (job === 'tidepeak') { const { pkg, m } = await publish('move'); note({ package: pkg, owner: find(m, 'stall::OwnerCap') }); console.log(m); }
if (job === 'open') { // the stall with its prices, a stall that only holds tip jars in the spring's coin, the board and the spring
  const c = chain(), P = c.package, seed = Buffer.from(env().REFEREE_KEY, 'hex'), referee = createPublicKey(createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' })).export({ format: 'der', type: 'spki' }).subarray(-32);
  const { GOODS } = await import('../src/shared/names.ts'), tx = new Transaction(), stall = t => tx.moveCall({ target: P + '::stall::open', typeArguments: [t, c.holder], arguments: [tx.object(c.owner), tx.pure.address(address), tx.pure.id(c.lofiPool), tx.pure.id(c.usdcPool)] });
  stall(c.lofi); stall(c.spring.type); tx.moveCall({ target: P + '::board::open', arguments: [tx.object(c.owner), tx.pure.vector('u8', [...referee])] }); tx.moveCall({ target: P + '::spring::open', typeArguments: [c.spring.type], arguments: [tx.object(c.owner)] });
  const m = made(await send(tx, 'opened')); note({ stall: find(m, 'stall::Stall<' + c.lofi.split('::')[0]), board: find(m, 'board::Board'), spring: { village: find(m, 'spring::Village'), jars: find(m, 'stall::Stall<0x0000') } });
  const p = new Transaction(); for (const [k, [, , cost]] of Object.entries(GOODS)) p.moveCall({ target: P + '::stall::set_price', typeArguments: [c.lofi, c.holder], arguments: [p.object(c.owner), p.object(chain().stall), p.pure.string(k), p.pure.u64(BigInt(cost) * 1_000_000_000n)] }); await send(p, 'priced');
}
