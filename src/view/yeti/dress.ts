import type { Container, Sprite } from 'pixi.js'
import type { CaptainKind, Enemy, EnemyKind, GameState } from '../../shared/seam.ts'

/** The walking body (index.ts) handed to a dress once, when a yeti is made. Add your own pieces to these.
 *  The feet stand on (0,0) of `figure`, up is negative, sizes are world pixels before `scale`. `figure` already turns, leans, hops and scales with the walk. */
export interface Body {
  root: Container; figure: Container
  head: Container            // moves and tilts with the head: put hats, goggles, hoods here
  torso: Container           // moves with the chest
  behind: Container          // under everything: backpacks, wings, gliders, trails
  joints: { skull: Container; arms: { side:number; upper:Container; lower:Container; hand:Container }[]
    legs: { side:number; thigh:Container; foot:Container }[] } // local transforms reset by the walk before wear runs
  scale: number
  hold(side: -1 | 1, x: number, y: number, angle?: number): void // close the near (-1) or far fist on a point in figure
  sprite(parent: Container, name: string, w: number, h?: number, x?: number, y?: number): Sprite // a piece of any loaded sheet by name, middle on (x,y)
}
/** What the body is doing this frame. Hands are where the walk has just put them, in `figure`. */
export interface Now {
  dt: number; time: number; heat: number; wet: boolean; frozen: boolean; pose: string; at: number; speed: number; face: 1 | -1
  head: { x: number; y: number; tilt: number }; chest: number; hands: { near: { x: number; y: number }; far: { x: number; y: number } }
  phase: number; strike: number // stride radians and weight on landing
  enemy?: Enemy              // the climber's own numbers from the rules: guard, seen, size, held, high, stun, slow, wet ... missing in menus and tubs
}
/** Everything that makes one climber or boss look and move unlike a plain yeti. */
export interface Dress {
  height: number             // world pixels, head to foot. walker 170, sprinter 133, boil-over 206, Volcanic 340
  skin?: string              // your own body: pieces named skin+'head', 'upper', 'lower', 'body', 'leg', 'foot', 'hand', 'fist' (and skin+'hot'+piece, faded in with heat, if you draw them)
  gait?: 'weary' | 'stamp' | 'waddle' | 'drag' | 'wipe' | 'look' | 'fast' | 'none' // 'none' for those that slide, roll or fly
  iceHeight?: number // extra vertical room for a tall costume, before scale
  flight?: boolean // pedal while high, return to the ground gait on landing
  slide?: boolean // stay low and push with alternating feet instead of lifting each step
  quiet?: boolean // replace steam, sweat and loose droplets with the costume’s own heat tell
  crouch?: number; tuck?: number; lean?: number // bend knees, shorten neck (px), add forward lean (rad)
  bare?: boolean             // leave out the yeti's own hat, shirt and aura because the costume replaces them
  wear?(b: Body): (now: Now) => void
}
/** One sheet of pieces: the picture under public/, and where each named piece is on it. */
export interface Sheet { url: string; rect: Record<string, number[]> }
export type Dresses = Partial<Record<EnemyKind, Dress>>

/** The five captains besides Lofi stand in the same place he does and take the same calls. */
export type CaptainMakers = Partial<Record<CaptainKind, () => { root: Container; act(a: GameState['captain']['act'], at: number, face: 1 | -1): void; tick(dt: number): void }>>
