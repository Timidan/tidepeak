import { Assets, Sprite, type Container, type Texture } from 'pixi.js'
import type { Shot } from '../../shared/seam.ts'

// World sizes. Shots point along +X, centred on (shot.x, shot.y - shot.z).
export const shots = {
  jet: [100, 23], slush: [53, 50], spray: [119, 72], ladle: [132, 83], beam: [190, 24],
} satisfies Record<Shot['kind'], [number, number]>
const sizes = { ...shots, bead: [12, 12], cloud: [130, 79], steam: [41, 69], fall: [44, 81] }
type Effect = keyof typeof sizes
export const fxUrl = (id: Effect) => 'art/towers/fx/' + id + '.webp'
const textures = {} as Record<Effect, Texture>

export async function loadEffects() {
  await Promise.all((Object.keys(sizes) as Effect[]).map(async id => {
    textures[id] = await Assets.load<Texture>(fxUrl(id))
    textures[id].source.autoGenerateMipmaps = true
  }))
}

export function effect(id: Effect) {
  const sprite = new Sprite(textures[id])
  sprite.anchor.set(.5)
  sprite.setSize(...sizes[id] as [number, number])
  return sprite
}

// Steam rises, expands and shears away from the source.
export function vapour(root: Container, dense: boolean, seed: number) {
  const puffs = Array.from({length:dense ? 5 : 2}, () => root.addChild(effect(dense ? 'cloud' : 'steam')))
  return (time: number, amount: number) => {
    puffs.forEach((p, i) => {
      p.visible = amount > 0
      if (!p.visible) return
      const cycle = time * ((dense ? .64 : .4) + .034*i) + seed + i / puffs.length
      const u = cycle % 1
      const gust = Math.sin(Math.floor(cycle)*4.1+i)
      p.position.set((i%2 ? -1 : 1)*(dense ? 37 : 24) + gust*u*u*39,
        dense ? -29-151*u : -57-52*u)
      p.setSize((dense ? 107 : 30)*(1+u*.75), (dense ? 62 : 52)*(.55+u))
      p.alpha = amount * (dense ? .87 : .59)*Math.sin(u*Math.PI)
    })
  }
}
