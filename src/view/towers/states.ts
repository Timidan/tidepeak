import { ColorMatrixFilter, Graphics, type Container } from 'pixi.js'
import type { Pt, Tower } from '../../shared/seam.ts'
import { ease } from './art.ts'
import { effect } from './fx.ts'

export type Move = (t: Tower, dt: number, age: number, shot: number, time: number, beat?: number, sealShare?: number) => void

// Wrap the move once at construction. The shell is measured on the frozen
// pose, before adding the overlay. Keep the last local socket while stopped.
export function towerStates(machine: Container, move: Move, muzzle: Pt): Move {
  const socket: Pt = [0,0]
  let overlay: Graphics | undefined, filter: ColorMatrixFilter | undefined
  let mode = '', posed = false, wasDry = false
  let drops: ReturnType<typeof effect>[] = []
  machine.y = 0
  machine.scale.y = machine.alpha = 1
  machine.filters = null
  return (t,dt,age,shot,time,beat = (time-t.id*.73)*85/60, sealShare) => {
    // Wheels and siphons still have momentum or water in the pipe after cutoff.
    const dry = t.power<.04 && (t.kind==='organ'||t.kind==='noodle'||t.kind==='kettle'||
      t.kind==='mortar'||(t.kind==='vault'&&!t.store&&age>=1.2))
    const stopped = t.hot>0 || t.iced>0 || dry
    if (t.kind==='prism'||(t.kind==='vault'&&!dry)) machine.tint=0xffffff
    if (!posed || !stopped || (dry&&!wasDry&&!t.iced)) {
      move(t,stopped?0:dt,stopped?10:age,shot,time,beat,sealShare)
      socket[0]=muzzle[0]; socket[1]=muzzle[1]
      posed=true
    }
    wasDry=dry
    const next = t.iced ? 'ice'+t.iced : t.hot ? 'hot' : t.copy ? 'copy' : ''
    if (mode!==next) {
      mode=next
      overlay?.destroy()
      overlay=undefined
      drops.forEach(d=>d.destroy())
      drops=[]
      machine.filters=null
      if (mode==='hot'||mode==='copy') {
        filter ??= new ColorMatrixFilter()
        // Preserve ink and reflected light. Copper turns red at heat, the
        // mirror recasts the whole tonal range in transparent glacier blue.
        filter.matrix = t.hot ? [
          1.13,.21,-.15,0,0, -.25,.63,.24,0,0, .05,-.08,.64,0,0, 0,0,0,1,0
        ] : [
          .23,.38,.12,0,0, .42,.61,.19,0,.04, .52,.64,.24,0,.16, 0,0,0,1,0
        ]
        machine.filters=[filter]
      }
      if (t.iced || mode==='copy') {
        const b=machine.getLocalBounds()
        const w=Math.max(60,b.width*.53), h=Math.max(120,12-b.minY)
        const g=overlay=machine.addChild(new Graphics())
        g.position.set(b.x+b.width/2,12)
        g.scale.set(w/80,h/180)
        if(t.iced) {
          const shell=[-77,-6,-82,-105,-54,-165,-18,-185,48,-172,76,-118,81,-24,52,0,-32,6]
          g.poly(shell).fill({color:0x9defff,alpha:.48}).stroke({color:0x142638,width:6})
            .poly(shell).stroke({color:0xd5ffff,width:3})
            .poly([-77,-6,-82,-105,-54,-165,-58,-51,-35,4]).fill({color:0xccfcff,alpha:.65})
            .poly([48,-172,76,-118,81,-24,52,0,32,-32,65,-102]).fill({color:0x318bc9,alpha:.68})
            .poly([-54,-165,-18,-185,48,-172,-12,-150]).fill(0xe6ffff)
          const cracks=[[5,-178,-13,-133,7,-115,-32,-70,-14,-80,-23,-49],[77,-80,45,-67,49,-45,13,-26,19,1]]
          for (const path of cracks.slice(0,t.iced)) {
            g.poly(path,false).stroke({color:0xf6ffff,width:7}).poly(path,false).stroke({color:0x174267,width:3})
          }
        }
        g.poly([-50,-120,-48,-137,-20,-154,-35,-127]).fill({color:0xffffff,alpha:.84})
          .poly([-46,-107,-19,-137,-25,-121]).fill(0xf4ffff)
          .poly([-60,-9,-18,-14,32,-6,63,-16,49,1,-26,5]).fill({color:0x8eefff,alpha:.84})
      }
      if (mode==='hot'||mode==='copy') drops=Array.from({length:5},()=>machine.addChild(effect('bead')))
    }
    const phase = beat-Math.floor(beat)
    machine.y = t.beat && !stopped ? -5*(ease(phase/.12)-ease((phase-.12)/.27)) : 0
    const melt = t.copy ? ease(1-t.copy) : 0
    machine.scale.y=1-.91*melt
    machine.alpha=t.copy ? .82*ease(t.copy/.4) : 1
    drops.forEach((p,i)=>{
      const u=(time*(2.7+i*.12)+i*.37)%1
      p.visible=!!t.hot || melt>0
      const x=(i%2?-1:1)*(18+i*6)
      p.position.set(x*(1+1.26*u), t.hot ? -75-(169+i*8)*u+251*u*u : -110+120*u*u)
      p.setSize(6+i%3,t.hot?9:8+9*u)
      p.alpha=ease((1-u)*5)
    })
    muzzle[0]=socket[0]
    muzzle[1]=machine.y+socket[1]*machine.scale.y
  }
}
