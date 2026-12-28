import { Assets, Container, Sprite, type Texture } from 'pixi.js'
import { CELLS, type GameEvent, type GameState, type Layout, type Pt, type Shot } from '../../shared/seam.ts'
import { mix, unit } from '../stage/path.ts'
import type { streams } from '../water/index.ts'
import { fxUrl, shots } from '../towers/fx.ts'
import { textures, type Mark } from './art.ts'

type River = ReturnType<typeof streams>
type Motion = 'arc' | 'mist' | 'spray' | 'melt' | 'wash'

export function effects(layout: Layout, river: River, mock:boolean) {
  const floor = new Container(), air = new Container()
  let quiet=false, lastX=layout.valve[0], lastY=layout.valve[1]
  function sprite(parent:Container) {
    const s=parent.addChild(new Sprite())
    s.anchor.set(.5)
    s.visible=false
    return s
  }
  // Reuse the slots, including their motion parameters. Long-lived ground
  // effects have their own budget so a volley cannot erase the snow.
  function pool(layer:Container,count:number) {
    const slots=Array.from({length:count},()=>({
      node:sprite(layer), mode:'arc' as Motion, x:0,y:0,dx:0,dy:0,rise:0,
      size:0,age:0,life:0,spin:0,opacity:1
    }))
    let next=0
    function emit(name:Mark,mode:Motion,x:number,y:number,size:number,life:number,delay=0) {
      const a=slots[next]
      next=(next+1)%count
      a.node.visible=false
      a.node.texture=textures[name]
      a.node.tint=0xffffff
      a.node.rotation=0
      a.mode=mode
      a.x=x
      a.y=y
      a.dx=a.dy=a.rise=a.spin=0
      a.opacity=1
      a.age=-delay
      a.size=size
      a.life=life
      return a
    }
    function step(dt:number,reset=false) {
      for (let i=0;i<count;i++) {
        const a=slots[i]
        if (!a.life) continue
        const s=a.node
        a.age+=dt
        if (reset || a.age>=a.life) { s.visible=false; a.life=0; continue }
        if (a.age<0) continue
        s.visible=true
        const u=a.age/a.life, w=a.size
        s.position.set(a.x+a.dx*u,a.y+a.dy*u-a.rise*4*u*(1-u))
        s.alpha=a.opacity*unit((1-u)*4)
        switch (a.mode) {
          case 'arc': {
            const drop=s.texture===textures.drop
            s.rotation=drop?Math.atan2(a.dy+(8*u-4)*a.rise,a.dx)-1.57:u*a.spin
            s.setSize(w,drop?w*(1.28+Math.abs(2*u-1)):w*.94)
            break
          }
          case 'mist':
            s.setSize(w*(.46+u),w*(.49+.51*u))
            s.alpha=a.opacity*Math.sin(Math.PI*u)
            break
          case 'spray': {
            const height=w*(.17+.76*Math.sin(Math.PI*Math.pow(u,.69)))
            s.y-=height*.38
            s.setSize(w*(.47+.67*Math.sqrt(u)),height)
            break
          }
          case 'melt':
            s.setSize(w*(1-.58*u*u),w*(.46-.37*u*u))
            s.alpha=a.opacity*unit(1.55-1.65*u)
            break
          case 'wash':
            s.setSize(w*(.52+.69*u),w*.28)
            s.alpha=a.opacity*(1-u*u)
        }
      }
    }
    return {emit,step}
  }
  const spray=pool(air,112), residue=pool(floor,28)
  function splash(x:number,y:number,size=116) {
    spray.emit('splash','spray',x,y,size,.42).node.tint=0xa8ded7
    scatter(x,y,size,false)
  }
  function scatter(x:number,y:number,size:number,snow:boolean) {
    const count=quiet?4:9
    for (let i=0;i<count;i++) {
      const f=Math.random(), r=Math.random(), heavy=snow && i%3!==1
      const a=spray.emit(heavy?'snow':'drop','arc',x,y,size*(heavy?.21+.36*f:.049+.068*f),.32+.22*r)
      a.dx=size*(i%2?1:-1)*(.17+.63*Math.random())
      a.dy=size*(.08+.26*r)
      a.rise=size*(.09+(heavy?.28:.55)*r)
      a.spin=5*r-2
    }
  }
  function mist(x:number,y:number,size:number,amount=.5,delay=0) {
    for (let i=0;i<(quiet?2:4);i++) {
      const p=spray.emit('glow','mist',x+(Math.random()-.5)*size*.59,y,size*(.47+Math.random()*.35),.64+i*.105,delay+i*.05)
      p.dx=21+Math.random()*44
      p.dy=-size*(.35+Math.random()*.54)
      p.opacity=amount
    }
  }
  function ping(at:Pt,ok:boolean) {
    lastX=at[0]; lastY=at[1]
    const p=spray.emit('waterline','wash',lastX,lastY,107,.32)
    p.node.tint=ok?0xdafaff:0xf6905e
    p.dy=9
  }
  function event(e:GameEvent,state:GameState,prev:GameState) {
    const x='x' in e ? e.x : layout.well[0], y='y' in e ? e.y : layout.well[1]
    switch (e.e) {
      case 'hit': {
        if (e.kind==='slush') {
          scatter(x,y-54,106,true)
          residue.emit('slush','melt',x,y,83,2.13,.13)
        } else {
          const size=Math.min(126,72+e.amount)
          splash(x,y-49,size)
          for (let i=0;i<3;i++) {
            const d=spray.emit('drop','arc',x+(i%2?-1:1)*(24+Math.random()*29),y-42-i*6,6+i*2,.29,.1+.14*i)
            d.dy=49+i*6
          }
        }
        break
      }
      case 'evaporate': mist(x,y-28,167); break
      case 'snow': scatter(x,y,91,true); break
      case 'slip': scatter(x,y,74,false); break
      case 'leak': mist(x,y,181,.58,.22); break
      case 'ring':
        // Pressure pushes the mist out from the bell along the ground.
        for (let i=0;i<(quiet?3:7);i++) {
          const angle=i*2.4+.47
          const p=spray.emit('glow','mist',x,y-37,114,.52,i*.018)
          p.dx=e.r*Math.cos(angle)
          p.dy=.6*e.r*Math.sin(angle)-32
          p.opacity=.42
          p.node.tint=0xffe8c8
        }
        break
      case 'build': case 'upgrade': case 'slot': case 'sell':
        mist(x,y,e.e==='upgrade'?160:117,.53)
        scatter(x,y,72,false)
        break
      case 'valve': {
        const dir=e.side?1:-1
        scatter(layout.valve[0]+dir*65,layout.valve[1]+3,47,false)
        break
      }
      case 'weir': {
        const pt=layout.weirs[e.side]
        for (const p of state.portable) if (p.side===e.side && p.left>8.9) {
          const at=river.pieces[p.side].route.at((p.cell+.5)/CELLS)
          mist(at[0],at[1],86)
          return
        }
        if (river.pieces[e.side].levels[Math.floor(river.pieces[e.side].gate*CELLS)]>.03)
          scatter(pt[0],pt[1],56,false)
        break
      }
      // The moving front, including releases from portable barriers, is
      // carried by the local depth gradient in the channel mesh.
      case 'burst': {
        if (prev.weirs[e.side] && !state.weirs[e.side]) {
          const pt=layout.weirs[e.side]
          scatter(pt[0],pt[1]+10,Math.min(106,60+e.volume*2),false)
        }
        break
      }
      case 'freeze': case 'card': case 'offer': mist(x,y,134); break
      case 'cork':
        scatter(x,y,183,true)
        spray.emit('geyser','spray',x,y,292,.98,.13)
        break
      case 'wave':
        for (let i=0;i<2;i++) if (state.coming[i].length) {
          const road=layout.roads[i][1]
          mist(road[0],road[1],160,.4)
        }
        break
      case 'pickup': {
        let at=x
        for (const drop of prev.drops) if (Math.hypot(drop.x-x,drop.y-y)<26) {
          at=river.pieces[drop.side].floatX(x,y,drop.id)
          break
        }
        splash(at,y,91)
        break
      }
      case 'pop':
        residue.emit('geyser','spray',x,y,397,1,.1)
        scatter(x,y,236,false)
        break
      case 'splash': {
        // Mortar landings also emit splash, including shots that miss.
        for (const q of prev.shots) if (q.kind==='slush' && q.tx===x && q.ty===y) {
          scatter(x,y-15,124,true)
          residue.emit('slush','melt',x,y,144,3.1,.08)
          return
        }
        splash(x,y,101)
        break
      }
      case 'dry': mist(...layout.weirs[e.side],98,.36); break
      case 'nope': spray.emit('waterline','wash',lastX,lastY,90,.24).node.tint=0xff9660; break
      case 'won': for (const pt of layout.tubs) scatter(pt[0],pt[1]-26,67,false); break
      case 'lost': mist(x,y,286,.68); break
      case 'fire': case 'boss': case 'cooled': break // handled on the rigs
    }
  }
  const flying=Array.from({length:48},()=>sprite(air))
  const patches=Array.from({length:40},()=>sprite(floor))
  const shotArt={} as Record<Shot['kind'],Texture>
  for (const k of Object.keys(shots) as Shot['kind'][]) {
    shotArt[k]=mock?textures[k==='slush'?'snow':k==='spray'?'splash':'jet']:Assets.get<Texture>(fxUrl(k))
  }
  function projectiles(prev:GameState,now:GameState,f:number) {
    for (let i=0;i<patches.length;i++) {
      const s=patches[i], p=now.patches[i]
      s.visible=!!p
      if (!p) continue
      const r=p.r*unit(.43+p.left*.34)
      s.texture=textures[p.kind==='puddle'?'waterline':p.kind==='snow'?'slush':'ice']
      s.setSize(r*2.06,r*(p.kind==='ice'?2.1:.91))
      s.position.set(p.x,p.y)
      s.alpha=.82*unit(p.left*1.7)
    }
    for (let i=0;i<flying.length;i++) {
      const s=flying[i], a=now.shots[i]
      s.visible=!!a
      if (!a) continue
      let b=a
      for (let j=0;j<prev.shots.length;j++) if (prev.shots[j].id===a.id) { b=prev.shots[j]; break }
      const x=mix(b.x,a.x,f), y=mix(b.y,a.y,f)-mix(b.z,a.z,f)
      s.texture=shotArt[a.kind]
      s.position.set(x,y)
      s.rotation=a.kind==='slush'?(x+y)*.008:Math.atan2(a.ty-y,a.tx-x)
      s.anchor.x=a.kind==='beam'?.06:.5
      const size=shots[a.kind]
      s.setSize(a.kind==='beam'?Math.hypot(a.tx-x,a.ty-y)*1.13:size[0],size[1])
    }
  }
  function frame(prev:GameState,now:GameState,f:number,dt:number,low:boolean,events:GameEvent[]) {
    quiet=low
    projectiles(prev,now,f)
    for (let i=0;i<events.length;i++) event(events[i],now,prev)
    spray.step(dt)
    residue.step(dt)
  }
  function reset() {
    spray.step(0,true)
    residue.step(0,true)
  }
  return {floor,air,frame,splash,ping,reset}
}
