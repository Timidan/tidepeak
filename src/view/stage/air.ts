import { Container } from 'pixi.js'
import type { Layout } from '../../shared/seam.ts'
import { mark } from '../fx/art.ts'

export function weather(layout:Layout) {
  const root = new Container()
  const lights = layout.id==='cork' ? [
    [267,333],[814,333],[335,439],[675,432],[103,587],[974,589],
    [228,830],[860,885],[377,979],[697,1047],[97,1440],[979,1481],
    [387,1862],[680,1892],[172,1974],[909,2013]
  ] : []
  const lanterns = lights.map(([x,y])=>{
    const light = root.addChild(mark('glow',114))
    light.position.set(x,y)
    light.tint = 0xff993c
    light.blendMode = 'add'
    return light
  })
  const snow = Array.from({length:54},(_,i)=>root.addChild(mark('glow',8+i%9)))
  const mist = Array.from({length:9},()=>root.addChild(mark('steam',275,124)))
  let t = 0
  function frame(dt:number,low:boolean) {
    t += dt
    lanterns.forEach((l,i)=>l.alpha=.35+.06*Math.sin(4*t+i)+.04*Math.sin(7*t-3*i))
    snow.forEach((s,i)=>{
      s.visible = !low || i<9
      if (!s.visible) return
      s.position.set((i*557+17*t)%1140-30+29*Math.sin(i+t), (i*879+t*(32+i%10*4))%2400)
      s.alpha = .54+.32*Math.sin(1.7*t+i)
    })
    mist.forEach((s,i)=>{
      s.visible = !low || i<2
      if (!s.visible) return
      const f = (t*.085+i*.37)%1
      s.position.set((i%2?1010:52)+134*Math.sin(f*3+i),620+i*215-144*f)
      s.alpha = .19*Math.sin(Math.PI*f)
    })
  }
  return {root,frame}
}
