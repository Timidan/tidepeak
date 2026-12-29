import { Assets, Container, Graphics, Sprite, type Texture } from 'pixi.js'
import type { GameState } from '../../shared/seam.ts'
import { mark, textures } from '../fx/art.ts'
import { unit } from './path.ts'

// The tub prop may supply its own wisps. All of the baths here share the
// wind over the terrace, so use the stage's mist in place of those wisps.
export function bath(node:Container, id:number, afloat:boolean) {
  const [shadow,prop] = node.children
  const steam = Assets.cache.has('art/towers/fx/steam.webp') && Assets.get<Texture>('art/towers/fx/steam.webp')
  for (const part of prop?.children??[]) {
    if (part instanceof Sprite && steam && part.texture.source===steam.source) {
      part.renderable=false
      prop.onRender=null
    }
  }
  const size = 123+9*Math.cos(id*4)
  if (shadow) {
    shadow.setSize(size*1.53,afloat?75:67)
    shadow.tint = afloat ? 0x042d37 : 0x361d1b
    shadow.position.set(afloat?0:12,10)
    shadow.alpha=.95
    const contact = node.addChildAt(mark('glow',size*1.25,55),1)
    contact.tint=afloat?0x001e29:0x1d1219
    contact.position.set(3,8)
  }
  const line = prop && afloat ? node.addChild(mark('waterline',size*1.12,30)) : undefined
  const ripple = prop && afloat ? node.addChildAt(mark('waterline',size*1.25,42),1) : undefined
  const vapour = Array.from({length:4},()=>node.addChild(mark('glow',54,45)))
  const y=node.y, phase=id*3.74, rate=1.23+.26*Math.cos(phase)
  return (t:number,wind:number,warm=1,title=false)=>{
    if (line && ripple) {
      const bob = 2.6*Math.sin(t*rate+phase)+1.3*Math.sin(2.03*t-id)
      node.y=y+bob
      node.rotation=.019*Math.sin(t*rate+phase+.87)
      line.position.set(0,7-bob*.6)
      line.setSize(size*1.13,31+bob*1.4)
      line.alpha=.8
      const spread=(t*(.29+.037*Math.sin(id))+phase)%1
      ripple.position.set(0,3-bob)
      ripple.setSize(size*(1.06+.53*spread),40+21*spread)
      ripple.alpha=.48*Math.sin(Math.PI*spread)
    }
    for (let j=0;j<vapour.length;j++) {
      const w=vapour[j]
      w.visible=!title || j<2
      if(!w.visible)continue
      const cycle=t*(.24+.022*j+.036*Math.sin(phase))+phase+j*.28
      const u=cycle%1, gust=Math.sin(Math.floor(cycle)*4.6+phase+j)
      const volume=Math.max(0,Math.sin(u*Math.PI))*(.36+.16*gust)
      w.position.set(21*gust+wind*u*u+7*Math.sin(t+phase+u*4),-54-u*(68+16*gust))
      w.setSize(26+u*(50+20*gust),32+u*59)
      w.alpha=volume*warm
      if (steam && j===0) {
        w.texture=title?steam:textures.glow
        if(title) {
          w.setSize(29+u*31,49+u*54)
          w.rotation=.19*gust
          w.alpha=warm*.66*Math.sin(u*Math.PI)
        }
      }
    }
  }
}

export function iceJam() {
  const root=new Container()
  const plug=root.addChild(mark('plug',194,138))
  plug.y=-20
  const paths=[
    [-58,-70,-36,-57,-41,-48,-21,-48,-14,-29],
    [-35,-57,-19,-63,-8,-60,3,-66],
    [-14,-29,5,-20,2,-11,15,-4,14,12],
    [5,-20,22,-25,32,-39,43,-42,53,-54],
    [32,-39,46,-26,44,-18,63,-8]
  ]
  const cracks=paths.map(path=>{
    const g=root.addChild(new Graphics())
    g.poly(path,false).stroke({width:4,color:0x184356,join:'round'})
    g.poly(path.map((v,i)=>i%2?v-2:v+1),false).stroke({width:1.7,color:0xd4ffff})
    g.pivot.set(path[0],path[1])
    g.position.copyFrom(g.pivot)
    return g
  })
  const drops=[-71,-3,70].map(x=>{
    const bead=root.addChild(mark('drop',7,12))
    bead.x=x
    return bead
  })
  // Cork is binary in the rules. The beat and the five waves before
  // release drive surface fissures only, never the timing of the burst.
  let open=0, pressure=0
  function frame(s:GameState,dt:number,intro:number) {
    open=s.shell.title?unit((intro-.84)/.27):s.cork>0?Math.min(s.cork,open+dt*3.6):0
    root.visible=open<1
    if (!root.visible) return
    root.alpha=1-open**3
    root.y=-55*open*open
    root.rotation=.045*open*Math.sin(open*17)
    pressure=s.shell.title?unit((intro-.66)/.19)*5:Math.min(s.wave,pressure+dt*(.84+.4*Math.cos(6.283*s.beat)))
    for (let i=0;i<cracks.length;i++) {
      const r=unit(pressure-i+open)
      cracks[i].scale.set(r)
      cracks[i].alpha=r*(.79+.08*Math.cos(6.283*s.beat))
    }
    for (let i=0;i<drops.length;i++) {
      const u=(s.t*(2.46+.31*i)+i*.27)%1
      const bead=drops[i]
      bead.y=(i===1?18:3)+29*u*u
      bead.alpha=s.shell.title?0:Math.sin(Math.PI*u)
      bead.setSize(6+3*u,7+10*u)
    }
  }
  return {root,frame}
}
