// How the pieces of the view fit together, so several people can draw at once. Read with src/shared/seam.ts.
import type { Container } from 'pixi.js';
import type { Command, GameEvent, GameState, Prices, Tower, Traits, YetiPose } from '../shared/seam.ts';

/** src/view/yeti/index.ts: one walking body for all 5,555 yetis, built from their traits, plus Lofi and the bosses.
 *  exports `loadYetis(): Promise<void>` and `makeYeti(t: Traits): YetiSprite`, `makeLofi(): LofiSprite`, `makeVolcanic(t: Traits): YetiSprite`, `yetiIcon(t: Traits, px: number): Promise<HTMLCanvasElement>` */
export interface YetiSprite { root: Container; height: number; pose(p: YetiPose, face: 1 | -1): void; heat(share: number): void; wet(on: boolean): void; frozen(on: boolean): void; tick(dt: number, speed: number): void; destroy(): void }
export interface LofiSprite { root: Container; act(a: GameState['lofi']['act'], at: number, face: 1 | -1): void; tick(dt: number): void }

/** src/view/towers/index.ts exports `loadTowers(): Promise<void>`, `makeTower(t: Tower): TowerSprite`, `towerIcon(kind, level, final): string` (a picture address), `makeProps(): Props`.
 *  Every tower picture stands on the point (tower.x, tower.y): the middle of its base. `deck` is where its yeti stands, from that point. */
export interface TowerSprite { root: Container; deck: [number, number]; muzzle: [number, number]; update(t: Tower, dt: number): void; fire(): void; destroy(): void }
export interface Props { valve(side: 0 | 1, ready: number): Container; weir(side: 0 | 1): Container; setWeir(side: 0 | 1, closed: boolean): void; turnValve(side: 0 | 1): void; tub(): Container; drop(): Container; cork(share: number): Container }

/** src/view/ui/index.ts exports `class Ui implements UiPart`: every button, card, menu and number, in HTML over the stage. */
export interface UiPart { update(now: GameState, events: GameEvent[]): void; openPad(pad: number, kind: 'land' | 'water', at: { x: number; y: number }): void; openTower(t: Tower, at: { x: number; y: number }): void; close(): void; destroy(): void }
export type UiMaker = new (host: HTMLElement, prices: Prices, send: (c: Command) => void) => UiPart;
