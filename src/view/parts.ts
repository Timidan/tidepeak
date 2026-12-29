// How the pieces of the view fit together, so several people can draw at once. Read with src/shared/seam.ts.
import type { Container } from 'pixi.js';
/* One picture, many hands. Everything is seen from the same slant: a circle on the ground is GROUND (0.6) as tall as it is wide.
 * Key light is warm and comes from the upper left; a cool turquoise fill comes from the ice below and to the right.
 * Ink outlines are about 5 world pixels on characters and machines, 3 on scenery. Sprites carry no ground shadow: the stage draws all of those. */
import type { CaptainKind, Command, Enemy, EnemyKind, GameEvent, GameState, Layout, Prices, Tower, Traits, YetiPose } from '../shared/seam.ts';

/** src/view/yeti/index.ts: one walking body for all 5,555 yetis, built from their traits, plus Lofi and the bosses.
 *  exports `loadYetis(): Promise<void>` and `makeYeti(t: Traits, kind?: EnemyKind): YetiSprite` (no kind: a crew or soaking yeti), `makeCaptain(kind: CaptainKind): CaptainSprite`, `makeVolcanic(t: Traits): YetiSprite`, `yetiIcon(t: Traits, px: number): Promise<HTMLCanvasElement>` */
export interface YetiSprite { root: Container; height: number; pose(p: YetiPose, face: 1 | -1): void; heat(share: number): void; wet(on: boolean): void; frozen(on: boolean): void; /** the climber's own numbers, each frame before tick */ state?(e: Enemy): void; tick(dt: number, speed: number): void; destroy(): void }
export interface CaptainSprite { root: Container; title?(wind:number,hit:number,glance:number,shake:number):void; act(a: GameState['captain']['act'], at: number, face: 1 | -1): void; tick(dt: number): void }

/** src/view/towers/index.ts exports `loadTowers(): Promise<void>`, `makeTower(t: Tower): TowerSprite`, `towerIcon(kind, level, final): string` (a picture address), `makeProps(): Props`.
 *  Every tower picture stands on the point (tower.x, tower.y): the middle of its base. `deck` is where its yeti stands, from that point. */
export interface TowerSprite { root: Container; deck: [number, number]; muzzle: [number, number]; update(t: Tower, dt: number, beat?: number): void; fire(): void; destroy(): void }
/** One valve and two gates to a set; the stage asks for another set when a level has more. Side 0 turns to the left, 1 to the right. */
export interface Props { valve(side: 0 | 1, ready: number): Container; weir(side: 0 | 1): Container; setWeir(side: 0 | 1, closed: boolean): void; turnValve(side: 0 | 1): void; tub(): Container; drop(): Container; cork(share: number): Container }

/** src/view/ui/index.ts exports `class Ui implements UiPart`: every button, card, menu and number, in HTML over the stage. */
export interface UiPart { meet?(enemy:Enemy):void; /** the machine whose menu is open, or the one being considered on an empty stone: where it stands and how far it reaches. The stage draws the ring */ readonly reach: { x: number; y: number; r: number } | null; update(now: GameState, events: GameEvent[]): void; openPad(pad: number, kind: 'land' | 'water', at: { x: number; y: number }): void; openTower(t: Tower, at: { x: number; y: number }): void; /** what the mouse is over, when that changes */ hover?(what: { pad?: number; tower?: number } | null): void; /** true if there was a menu to put away */ close(): boolean; destroy(): void }
/** What each file exports, so the stage can import it safely before the real one lands. */
export type MakeYeti = (t: Traits, kind?: EnemyKind) => YetiSprite;
export type MakeCaptain = (kind: CaptainKind) => CaptainSprite;
export type UiMaker = new (host: HTMLElement, layout: Layout, prices: Prices, send: (c: Command) => void) => UiPart;
