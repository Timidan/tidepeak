import type { Container, Texture } from 'pixi.js'
import type { Pt, Tower, TowerKind } from '../../shared/seam.ts'

// Walrus bathhouse, frost brazier, tea kettle, Cetus harpoon. The first four machines are in machines.ts.
export type Move = (t: Tower, dt: number, age: number /* since it last fired */, shot: number, time: number) => void
export type Machine = (root: Container, tier: number /* 1-3 levels, 4 and 5 the two finals */, muzzle: Pt, t: Tower) => Move
export const machines: Partial<Record<TowerKind, Machine>> = {}
/** Loads this file's own sheet. */
export async function load(): Promise<void> {}
/** The shadow each machine throws on the ground, like casts in art.ts. */
export function cast(_kind: TowerKind, _tier: number): Texture | undefined { return undefined }
