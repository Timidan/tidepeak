import { Container } from 'pixi.js'
import type { Layout } from '../../shared/seam.ts'
import { mark } from '../fx/art.ts'
import { WORLD } from './wide.ts'

export function weather(layout:Layout) {
  const root = new Container()
  const lights = layout.id!=='cork' ? [] : WORLD.wide ? [[1867,132],[1934,139],[2197,154],[2246,126]] : [
    [118,245],[156,264],[357,256],[410,248],[931,237],[983,238]
  ]
  const lanterns = lights.map(([x,y])=>{
    const light = root.addChild(mark('glow',152))
    light.position.set(x,y)
    light.tint = 0xff993c
    return light
  })
  const snow = Array.from({length:54},(_,i)=>root.addChild(mark('glow',8+i%9)))
  const mist = Array.from({length:9},()=>root.addChild(mark('glow',321,133)))
  let t = 0
  function frame(dt:number,low:boolean) {
    t += dt
    for (let i=0;i<lanterns.length;i++) lanterns[i].alpha=.16+.04*Math.sin(4*t+i)+.025*Math.sin(7*t-3*i)
    for (let i=0;i<snow.length;i++) {
      const s=snow[i]
      s.visible=!low || i<9
      if (!s.visible) continue
      s.position.set((i*557+17*t)%(WORLD.w+60)-30+29*Math.sin(i+t), (i*879+t*(32+i%10*4))%WORLD.h)
      s.alpha=.39+.24*Math.sin(1.7*t+i)
    }
    for (let i=0;i<mist.length;i++) {
      const s=mist[i]
      s.visible=!low || i<2
      if (!s.visible) continue
      const f=(t*.073+i*.37)%1
      if (WORLD.wide) s.position.set(60+i*277+173*f,(i%3?1190:760)-144*f)
      else s.position.set((i%2?950:18)+173*f,620+i*215-144*f)
      s.alpha=.19*Math.sin(Math.PI*f)
    }
  }
  return {root,frame}
}
