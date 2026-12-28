import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import frames from './parts.json'
import { loadEffects } from './fx.ts'
import { load as loadSecond } from './second.ts'
import { load as loadVillage } from './village.ts'

type Part = keyof typeof frames
const textures = {} as Record<Part, Texture>

export async function loadTowers(): Promise<void> {
  if (textures.deck) return
  const [atlas, shadows] = await Promise.all([Assets.load<Texture>('art/towers/parts.webp'), Assets.load<Texture>('art/towers/cast.webp'), loadEffects()])
  for (let i=0;i<20;i++) {
    casts.push(new Texture({source:shadows.source, frame:new Rectangle(i%5*150, Math.floor(i/5)*60,150,60)}))
  }
  atlas.source.autoGenerateMipmaps = true
  for (const id of Object.keys(frames) as Part[]) {
    textures[id] = new Texture({source:atlas.source, frame:new Rectangle(...frames[id])})
  }
}

/** The machines a player earns later. The title shows none of them. */
export const loadLater = () => Promise.all([loadSecond(), loadVillage()])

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

// Static cast of each assembled machine, projected down and right from its feet.
export const casts: Texture[] = []
