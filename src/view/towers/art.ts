import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import frames from './parts.json'
import { loadEffects } from './fx.ts'

type Part = keyof typeof frames
const textures = {} as Record<Part, Texture>

export async function loadTowers(): Promise<void> {
  if (textures.deck) return
  const [atlas] = await Promise.all([Assets.load<Texture>('art/towers/parts.webp'), loadEffects()])
  atlas.source.autoGenerateMipmaps = true
  for (const id of Object.keys(frames) as Part[]) {
    textures[id] = new Texture({source:atlas.source, frame:new Rectangle(...frames[id])})
  }
}

export function part(parent: Container, id: Part, x: number, y: number,
                     w: number, h: number, ax = .5, ay = .5) {
  const s = parent.addChild(new Sprite(textures[id]))
  s.anchor.set(ax, ay)
  s.position.set(x, y)
  s.setSize(w, h)
  return s
}

export const clamp = (t: number) => Math.max(0, Math.min(1, t))
export function ease(t: number) {
  const u = clamp(t)
  return u*u*(3-2*u)
}
