import type { Container } from 'pixi.js'
import type { Helper } from '../../shared/seam.ts'
import type { Sheet } from './dress.ts'

/** Those who walk on our side: bathhouse attendants, guards on walruses, bucket runners, snowballs, stampeding walruses. Feet on (0,0). */
export interface HelperSprite { root: Container; height: number; update(h: Helper, dt: number, speed: number): void; destroy(): void }
export const sheets: Sheet[] = []
export let makeHelper: ((h: Helper) => HelperSprite) | undefined
