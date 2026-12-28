import { Assets, Rectangle, Sprite, Texture } from 'pixi.js'

const names = ['splash','snow','jet','ice'] as const
export type Mark = typeof names[number] | 'geyser' | 'glow' | 'plug' | 'slush' | 'waterline' | 'wake' | 'drop'
export const textures = {} as Record<Mark,Texture>

export async function loadFx() {
  if (textures.glow) return
  const [atlas, thaw] = await Promise.all([Assets.load<Texture>('art/fx/springs.webp'), Assets.load<Texture>('art/fx/thaw.webp')])
  thaw.source.autoGenerateMipmaps = true
  const cut = (x:number,y:number,w:number,h:number)=>new Texture({source:thaw.source, frame:new Rectangle(x,y,w,h)})
  textures.plug = cut(20,69,220,165)
  textures.slush = cut(267,107,218,91)
  textures.waterline = cut(16,342,222,88)
  textures.wake = cut(278,330,207,100)
  textures.drop = cut(380,331,17,23)
  atlas.source.autoGenerateMipmaps = true
  textures.geyser = new Texture({source:atlas.source,frame:new Rectangle(0,0,256,256)})
  names.forEach((name,i) => {
    textures[name] = new Texture({source:atlas.source, frame:new Rectangle(256+i%2*128, Math.floor(i/2)*128,128,128)})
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
