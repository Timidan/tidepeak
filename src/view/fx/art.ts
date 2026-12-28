import { type Container, Assets, Rectangle, Sprite, Texture } from 'pixi.js'

import terrace from './terrace.json'
const names = ['splash','snow','jet','ice'] as const
export type Mark = keyof typeof terrace | typeof names[number] | 'geyser' | 'glow' | 'plug' | 'slush' | 'cord' | 'paper' | 'red' | 'sea' | 'ochre' | 'waterline' | 'wake' | 'drop'
export const textures = {} as Record<Mark,Texture>

export async function loadFx() {
  if (textures.glow) return
  const [atlas, thaw, props, festival] = await Promise.all([Assets.load<Texture>('art/fx/springs.webp'), Assets.load<Texture>('art/fx/thaw.webp'), Assets.load<Texture>('art/fx/terrace.webp'), Assets.load<Texture>('art/fx/festival.webp')])
  festival.source.autoGenerateMipmaps=true
  textures.cord=new Texture({source:festival.source,frame:new Rectangle(0,0,384,96)})
  for(const [i,key] of (['paper','red','sea','ochre'] as const).entries())
    textures[key]=new Texture({source:festival.source,frame:new Rectangle(i*96,96,96,120)})
  props.source.autoGenerateMipmaps=true
  for (const name of Object.keys(terrace) as (keyof typeof terrace)[]) {
    const [x,y,w,h]=terrace[name]
    textures[name]=new Texture({source:props.source,frame:new Rectangle(2*x,2*y,2*w,2*h)})
  }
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

// A stroke is a textured quad. Share a fixed set across all visible props.
export function brush(parent:Container,count:number) {
  const pool=Array.from({length:count},()=>parent.addChild(new Sprite({anchor:.5,visible:false})))
  let used=0,last=0
  function put(name:Mark|Texture,x:number,y:number,w:number,h:number,angle=0,alpha=1,tint=0xffffff){
    const s=pool[Math.min(used++,count-1)]
    s.texture=typeof name==='string'?textures[name]:name
    s.position.set(x,y)
    s.setSize(w,h)
    s.skew.set(0,0)
    s.rotation=angle
    s.alpha=alpha
    s.tint=tint
    s.visible=true
    return s
  }
  put.end=()=>{
    for(let i=used;i<last;i++) pool[i].visible=false
    last=Math.min(used,count)
    used=0
  }
  return put
}
