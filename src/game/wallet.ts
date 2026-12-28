// The player's Sui wallet. Nothing in a fight needs it: it only brings their own yetis to the bench and pays the stall.
import type { GoodKind, Shell } from '../shared/seam.ts';
import chain from '../data/chain.json';

type Account = { address: string };
type Wallet = { name: string; chains: readonly string[]; accounts: readonly Account[]; features: Record<string, any> };
const wallets: Wallet[] = [], ONE = 1e9, SPEND = 'sui:signAndExecuteTransaction';
// The Wallet Standard's handshake: wallets call `register` whenever they load, before us or after.
const register = (...found: Wallet[]) => { for (const w of found) if (!wallets.some(x => x.name === w.name) && w.features['standard:connect'] && w.features[SPEND] && w.chains.some(c => c.startsWith('sui:'))) wallets.push(w); return () => {}; };
addEventListener('wallet-standard:register-wallet', e => (e as CustomEvent).detail({ register })); dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: { register } }));

let mine: { wallet: Wallet; account: Account } | null = null;
export const names = () => wallets.map(w => w.name);
export const leave = () => { void mine?.wallet.features['standard:disconnect']?.disconnect(); mine = null; };

async function ask(query: string, variables: Record<string, unknown> = {}): Promise<any> {
  const r = await fetch(chain.graphql, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, variables }) }), { data, errors } = await r.json(); if (!data) throw new Error(errors?.[0]?.message ?? 'Sui did not answer'); return data;
}
/** Connects, then reads the wallet's $LOFI, its yetis and what it has bought. Throws when there is no wallet or the player says no. */
export async function connect(name?: string): Promise<NonNullable<Shell['wallet']>> {
  const wallet = name ? wallets.find(w => w.name === name) : wallets[0]; if (!wallet) throw new Error('No Sui wallet in this browser');
  const { accounts } = await wallet.features['standard:connect'].connect(), account = accounts[0] ?? wallet.accounts[0]; if (!account) throw new Error('No account shared');
  mine = { wallet, account }; return look(account.address);
}
/** Yetis live in kiosks, so this follows the wallet's kiosk keys to the yetis inside. */
export async function look(address: string): Promise<NonNullable<Shell['wallet']>> {
  const LIST = 'nodes{contents{json}}', { address: a } = await ask(`query($a:SuiAddress!,$lofi:String!,$own:String!,$look:String!){address(address:$a){balance(coinType:$lofi){totalBalance}
    keys:objects(first:50,filter:{type:"0x2::kiosk::KioskOwnerCap"}){${LIST}} own:objects(first:50,filter:{type:$own}){${LIST}} looks:objects(first:50,filter:{type:$look}){${LIST}}}}`, { a: address, lofi: chain.lofi, own: chain.personalKiosk, look: chain.stallPackage ? chain.stallPackage + '::stall::Look' : '0x2::kiosk::KioskOwnerCap' });
  const json = (list: any) => list.nodes.map((n: any) => n.contents.json), kiosks: string[] = [...json(a.keys).map((k: any) => k.for), ...json(a.own).map((k: any) => k.cap?.for)].filter(Boolean);
  const yetis = (await Promise.all(kiosks.map(async k => { const found: number[] = []; let after: string | null = null; // ponytail: 50 kiosks and 1,000 things in each; page further if a holder ever has more
    for (let page = 0; page < 20; page++) { const f: any = (await ask('query($k:SuiAddress!,$after:String){address(address:$k){dynamicFields(first:50,after:$after){pageInfo{hasNextPage endCursor} nodes{value{... on MoveObject{contents{type{repr} json}}}}}}}', { k, after })).address.dynamicFields;
      for (const n of f.nodes) if (n.value?.contents?.type.repr === chain.yeti) found.push(Number(n.value.contents.json.number)); if (!f.pageInfo.hasNextPage) break; after = f.pageInfo.endCursor; }
    return found; }))).flat();
  return { address, lofi: Number(a.balance?.totalBalance ?? 0) / ONE, yetis: [...new Set(yetis)], goods: chain.stallPackage ? json(a.looks).map((l: any) => l.name as GoodKind) : [] };
}

export const selling = () => !!chain.stall;
const yetiObject = async (n: number): Promise<string> => (await (await fetch('data/yeti-ids.json')).json())[n];
/** The least USDC the wells may get: today's price in the two pools, less 3 in 100 for movement while the player signs. */
async function least(half: number) {
  const pool = '{asMoveObject{contents{json}}}', d = await ask(`query($a:SuiAddress!,$b:SuiAddress!){a:object(address:$a)${pool} b:object(address:$b)${pool}}`, { a: chain.lofiPool, b: chain.usdcPool }), rate = (o: any) => (Number(o.asMoveObject.contents.json.current_sqrt_price) / 2 ** 64) ** 2;
  return BigInt(Math.floor(half * rate(d.a) / rate(d.b) * .97));
}
async function pay(build: (tx: any) => void | Promise<void>) {
  if (!mine || !selling()) throw new Error('Not open'); const { Transaction } = await import('@mysten/sui/transactions'), tx = new Transaction(); tx.setSender(mine.account.address); await build(tx);
  await mine.wallet.features[SPEND].signAndExecuteTransaction({ transaction: tx, account: mine.account, chain: 'sui:' + chain.network });
}
/** Buys a look. The tip goes to the jar of `yeti`; the wells' half is swapped and sent before the purchase is over. */
export const buy = (good: GoodKind, price: number, yeti: number) => pay(async tx => {
  const cost = BigInt(price) * BigInt(ONE), [jar, floor] = await Promise.all([yetiObject(yeti), least(price * ONE / 2)]);
  const [flow] = tx.moveCall({ target: chain.stallPackage + '::stall::buy', typeArguments: [chain.lofi], arguments: [tx.object(chain.stall), tx.pure.string(good), tx.pure.id(jar), tx.coin({ type: chain.lofi, balance: cost })] });
  tx.moveCall({ target: chain.stallPackage + '::wells::pour', typeArguments: [chain.lofi, chain.usdc], arguments: [flow, tx.object(chain.cetusConfig), tx.object(chain.lofiPool), tx.object(chain.usdcPool), tx.pure.u64(floor), tx.object.clock()] });
});
/** A tip that goes whole into one yeti's jar. */
export const cheer = (yeti: number, lofi: number) => pay(async tx => { tx.moveCall({ target: chain.stallPackage + '::stall::cheer', typeArguments: [chain.lofi], arguments: [tx.object(chain.stall), tx.pure.id(await yetiObject(yeti)), tx.coin({ type: chain.lofi, balance: BigInt(lofi) * BigInt(ONE) })] }); });
