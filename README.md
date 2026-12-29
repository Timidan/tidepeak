# Tidepeak

![Lofi pours the Great Well down the mountain](public/share.jpg)

**Lofi has uncorked the Great Well, and every overheated yeti in the Himalayas is marching up to plug it. Cool them down with cold water until they sit back and cheer.**

**[Play it at tidepeak.timidan.xyz](https://tidepeak.timidan.xyz)** or [watch a play-through](https://youtu.be/MqgBKCZVwYM) (3:52)

Tidepeak is a tower defence you play upright on a phone, in the browser, with one thumb. It needs no wallet, no sign-up and no download. To see all eight dams, every machine and every captain straight away, [start here](https://tidepeak.timidan.xyz/?tour) or tap Open every dam on the map.

![A daily fight, the climb, the Warm Spring and the shop](docs/play.webp)

## The game

The climbers are the real Mystic Yetis. Each one is drawn from the traits its token carries on Sui, and more than 5,300 different ones can turn up on your road. Nobody gets hurt: a yeti that cools down shakes itself dry, sits in the snow and joins the crowd.

| | |
|---|---|
| Dams | 8, each with its own trick, from the Cork Terrace to the Great Dam |
| Water machines | 12, each with two ways to finish it |
| Captains | 6, starting with Lofi and his ladle |
| Climbers | 15 kinds, and 12 bosses with moves of their own |
| Combinations | 12 cards that make machines work together |
| Along the way | 6 supplies, 4 traps, sluice gates and valves you turn by hand |
| Ways to play | The climb, a new daily dam, endless, expeditions, and two phones on one fight |
| The village | 8 buildings to raise, a music porch where you mix the soundtrack, a guestbook of every yeti you've met |

New players start with a practice dam that shows one thing at a time.

## What runs on Sui

The contracts are in [`move/`](move/sources). They are live on Sui's test network and call DeepBook, Cetus and Walrus there. Free test versions of $LOFI, USDC and the yeti collection stand in for the real ones. A player with no wallet gets one with a single tap, already filled.

| Place in the game | What happens on chain | Built on |
|---|---|---|
| **The Warm Spring** | Park spare coins and they are lent to traders. The interest, never the coins, goes 80% to clean-water wells and 20% to a yeti you choose. The spring thaws and your village glows while your coins are in it. | DeepBook Margin |
| **The shop** | Buy a look for your dams. In one transaction half the price is swapped to USDC for the wells, 35% goes to the builders and 15% to a yeti's tip jar. | Cetus |
| **Tip jars** | Every yeti has one, under the ID it already has on Sui. A holder empties it by showing the yeti in their kiosk. Every free test wallet comes with a stand-in yeti and a first tip, so you can try it in the spring, the tea house or the guestbook. | Sui Kiosk |
| **Today's board** | A referee replays your daily run from its taps, seals the score, and the contract checks the seal. The run itself is stored, so anyone can watch it move by move. | Walrus |

Paying never makes anyone stronger. Everything for sale is a look.

### Your coins stay yours

- The spring's contract refuses to take out more than you parked, and refuses to send interest if it would touch what you parked.
- You can take out part or all whenever the lending pool has it free. The screen shows how much that is.
- `release` hands you DeepBook's own lending pass. With it you can withdraw straight from DeepBook, without Tidepeak.

### See it on chain

| | |
|---|---|
| Contracts | [`0x3ba4…09ef`](https://suiscan.xyz/testnet/object/0x3ba4dcf963923b242aa6ff1d8cde0f6b618d2ff483c7273d8a9de723c08709ef) |
| Coins parked in the spring | [transaction](https://suiscan.xyz/testnet/tx/2EdXyMjGwvVX3sHppv4TmY7xG9uHhtHMykruDkY6P2BW) |
| Interest sent to the wells and a yeti | [transaction](https://suiscan.xyz/testnet/tx/8Fp6QHYsxu1YRQ1fUaxoWs6g1QaJBGCgfMjJjycdyiMF) |
| A look bought, swapped and split | [transaction](https://suiscan.xyz/testnet/tx/A64mYGeJyZHRhUkE4j6WnVgRHYiVMvCvL2QojS1ADab3) |
| A tip jar emptied by its holder | [transaction](https://suiscan.xyz/testnet/tx/7pLu4ZH6zVqybwHWyoQM14oFoodanRgp6f75oD3UEmPU) |
| A sealed score on the board | [transaction](https://suiscan.xyz/testnet/tx/3cFyhwo7SH91z5446nCPwNhNLRUPbf6r4KPNXVbcrcsY) |
| Lending pass released, coins withdrawn from DeepBook directly | [release](https://suiscan.xyz/testnet/tx/HUnjYWSzRAF4HJCDudRGg6Gie3bQD5nN1z3xCzsrNCbZ), [withdrawal](https://suiscan.xyz/testnet/tx/8TTnfXrk2bYdnjmoMGCVXyLkCE8pkHjV1MKCQt6miFzm) |

## How it fits together

The rules are one deterministic simulation in [`src/sim`](src/sim). The same taps always give the same fight, and three features come from that one fact: two phones stay in step by sharing only taps, a whole daily run fits in a link, and the referee can check a score by playing it again.

| Folder | What's in it |
|---|---|
| `src/sim` | The rules. No drawing, no clock, no network |
| `src/view` | Everything you see, in PixiJS and plain HTML |
| `src/game` | Input, sound, saves, the wallet and friend play |
| `server` | The referee, the relay for two phones, and the free test wallets |
| `move` | The contracts: `spring`, `stall`, `wells`, `board` |
| `deploy` | How the public copy is built and sent to its server |

## Run it

Node 22 or newer.

```bash
npm install
npm run dev
```

The game opens at `http://127.0.0.1:4520`. Friend play, scores and the free test wallets need the server. Put its two keys in a file called `.env.testnet`, which git ignores:

| | |
|---|---|
| `REFEREE_KEY` | 32 random bytes in hex. It seals scores. The board in `src/data/chain.json` takes only our referee's seal, so to post scores from your own server, open a board with `board::open` and the public half of your key |
| `TEST_WALLET` | The secret key of a Sui test wallet, written as `suiprivkey1…`, with some test SUI. It fills the free wallets |

Then start the server, and the game pointed at it:

```bash
PORT=8080 node --env-file=.env.testnet --experimental-strip-types server/index.ts
```

```bash
VITE_RELAY=ws://127.0.0.1:8080 npm run dev
```

Checks:

```bash
npm test
```

```bash
cd move && sui move test -e testnet
```

## Credits

Lofi and the Mystic Yetis belong to [Lofi the Yeti](https://lofitheyeti.com). Recorded sounds are public domain and listed in [`art/sound/CREDITS.md`](art/sound/CREDITS.md). The lettering is Source Sans, under the [SIL Open Font License](public/art/ui/LICENSE.md).
