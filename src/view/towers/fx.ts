import { Assets, Graphics, Sprite, type Container, type Texture } from 'pixi.js'
import { shots } from './shots.ts'

const sizes = { ...shots, bead: [12, 12], cloud: [130, 79], steam: [41, 69], fall: [44, 81] }
type Effect = keyof typeof sizes
export const fxUrl = (id: Effect) => 'art/towers/fx/' + id + '.webp'
export const effectsArt = {} as Record<Effect, Texture>
const made = import.meta.glob('/public/art/towers/fx/*.webp', {query:'?url'})

export async function loadEffects() {
  await Promise.all((Object.keys(sizes) as Effect[]).filter(id => made['/public/'+fxUrl(id)]).map(async id => {
    effectsArt[id] = await Assets.load<Texture>(fxUrl(id))
    effectsArt[id].source.autoGenerateMipmaps = true
  }))
}

export function effect(id: Effect) {
  const sprite = new Sprite(effectsArt[id])
  sprite.anchor.set(.5)
  sprite.setSize(...sizes[id] as [number, number])
  if (id==='beam') {
    const chips = new Graphics()
    let age = 0, last = performance.now()
    sprite.on('added', parent=>parent.addChild(chips))
    sprite.on('removed', ()=>chips.removeFromParent())
    sprite.on('destroyed', ()=>chips.destroy())
    sprite.onRender = () => {
      const now = performance.now()
      age = sprite.alpha===0 ? 0 : age+Math.min(.08,(now-last)/1000)
      last = now
      chips.clear()
      for (let i=0;i<5;i++) {
        const t = age-i*.018
        if (t<0 || t>.22) continue
        const along = (.17+i*.155-sprite.anchor.x)*sprite.width
        const x = sprite.x+along*Math.cos(sprite.rotation)-t*20
        const y = sprite.y+along*Math.sin(sprite.rotation)+3+760*t*t
        chips.poly([x-4,y,x+1,y-4,x+4,y,x-2,y+7]).fill({color:0xd9eff6,alpha:sprite.alpha*(1-t/.22)})
      }
    }
  }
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
