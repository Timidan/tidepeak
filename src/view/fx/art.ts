import { Assets, Rectangle, Sprite, Texture } from 'pixi.js'

const names = ['splash','geyser','breaker','steam','snow','crystals','jet','ice','fall'] as const
export type Mark = typeof names[number] | 'glow'
const textures = {} as Record<Mark,Texture>

export async function loadFx() {
  if (textures.glow) return
  const atlas = await Assets.load<Texture>('art/fx/springs.webp')
  names.forEach((name,i) => {
    textures[name] = new Texture({source:atlas.source, frame:new Rectangle(i%3*256, Math.floor(i/3)*256,256,256)})
  })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'white')
  g.addColorStop(.46,'rgba(255,255,255,.58)')
  g.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0,0,128,128)
  textures.glow = Texture.from(canvas)
}

export function mark(name: Mark, w: number, h=w) {
  const sprite = new Sprite(textures[name])
  sprite.anchor.set(.5)
  sprite.setSize(w,h)
  return sprite
}
