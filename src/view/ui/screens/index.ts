import type { Container } from 'pixi.js'
import type { Command, GameEvent, GameState, Prices } from '../../../shared/seam.ts'

/** Everything around the fight: map, village, almanac, jukebox, captains, stall. Shown while `shell.screen` names one of them; the level behind is hidden then. */
export class Screens {
  /** `host` for HTML. `scene` is an empty Pixi container over the whole screen, in CSS pixels, for anything that lives and moves. */
  constructor(host: HTMLElement, scene: Container, prices: Prices, send: (c: Command) => void) { void [host, scene, prices, send] }
  frame(now: GameState, events: GameEvent[], dt: number, width: number, height: number): void { void [now, events, dt, width, height] }
  destroy(): void {}
}
