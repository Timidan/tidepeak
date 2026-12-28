import { Container, Graphics, Sprite } from 'pixi.js'
import { GROUND, type GameEvent, type GameState, type Layout, type Pt } from '../../shared/seam.ts'
import { mix, unit } from '../stage/path.ts'
import type { streams } from '../water/index.ts'
import { mark, type Mark } from './art.ts'

const gold = 0xffc14a, cyan = 0x59ffff
type River = ReturnType<typeof streams>

export function effects(layout: Layout, river: River) {
  const floor = new Container(), air = new Container()
  const active: {node:Container; age:number; duration:number; move:(u:number)=>void}[] = []
  let quiet = false, time = 0
  let touch: Pt = layout.valve
  function play(node:Container, duration:number, move:(u:number)=>void, delay=0) {
    node.visible = false
    air.addChild(node)
    active.push({node, age:-delay, duration, move})
  }
  function ring([x,y]:Pt, radius:number, color=cyan, delay=0) {
    const ring = new Graphics().ellipse(0,0,radius,radius*GROUND)
      .stroke({width:11,color,alpha:.55}).ellipse(0,0,radius,radius*GROUND).stroke({width:4,color:0xffffff})
    ring.position.set(x,y)
    play(ring,.5,u=>{
      ring.scale.set(.14+.86*(1-(1-u)**2))
      ring.alpha = 1-u*u
    },delay)
  }
  function plume(name:Mark,[x,y]:Pt,size:number, duration=.48, delay=0) {
    const node = mark(name,size)
    node.anchor.y = .88
    const smoke = name==='steam'
    play(node,duration,u=>{
      const rise = unit(u*3)
      node.position.set(x+(smoke?32*Math.sin(u*2):0),y-(smoke?u*110:0))
      node.setSize(size*(.5+.5*rise+.24*u),size*(.18+.82*rise+.25*Math.sin(rise*Math.PI)-.28*u*u))
      node.alpha = (smoke?.68:1)*unit(2.1-2.1*u)
    },delay)
  }
  function scatter([x,y]:Pt,name:Mark='jet',size=42, color=0xffffff) {
    const count = quiet ? 2 : 7
    for (let i=0;i<count;i++) {
      const s = mark(name,size)
      s.tint = color
      const vx = (i/(count-1)-.5)*220, h = 70 + 85*Math.random()
      play(s,.44+Math.random()*.26,u=>{
        s.position.set(x+vx*u,y-4*u*(1-u)*h)
        s.rotation = name==='jet' ? Math.atan2(4*h*(2*u-1),vx) : u*4
        s.alpha = unit((1-u)*4)
      })
    }
  }
  function splash(at:Pt,size=135) {
    plume('splash',at,size)
    if (!quiet) scatter(at,'jet',size*.23)
  }
  function ping(at:Pt,ok:boolean) {
    touch = at
    ring(at,65,ok?gold:0xff6733)
  }
  function event(e: GameEvent, state:GameState) {
    const at: Pt = 'x' in e ? [e.x,e.y] : layout.well
    switch (e.e) {
      case 'fire': plume('glow',[e.x,e.y-90],110,.17); break
      case 'hit':
        at[1] -= 46
        if (e.kind==='beam' || e.kind==='slush') {
          plume('crystals',at,e.kind==='beam'?115:168)
          scatter(at,'snow',36)
        } else splash(at,Math.min(180,86+e.amount))
        break
      case 'evaporate': plume('steam',at,165,.9); break
      case 'snow': scatter(at,'snow',58); break
      case 'slip': plume('ice',at,140); ring(at,95); break
      case 'leak': ring(layout.well,156,0xff5428); plume('steam',layout.well,220); break
      case 'ring':
        for (let i=0;i<(quiet?1:3);i++) ring(at,e.r,gold,.115*i)
        break
      case 'build': case 'upgrade': case 'slot': case 'sell':
        ring(at,e.e==='upgrade'?160:101,gold)
        scatter(at,'glow',44,gold)
        if (e.e==='sell') plume('steam',at,120)
        break
      case 'valve': ring(layout.valve,116,gold); splash(river.pieces[e.side].route.at(.055),106); break
      case 'weir': ring(layout.weirs[e.side],94,e.closed?gold:cyan); break
      case 'burst': {
        const {route,gate} = river.pieces[e.side]
        const wave = mark('breaker',145)
        wave.anchor.y = .78
        play(wave,1.65,u=>{
          const f = gate+(1-gate)*u
          wave.position.set(...route.at(f))
          const width = 130+Math.min(76,e.volume*10)
          wave.setSize(width*(1+.08*Math.sin(u*25)),width*(.9+.17*Math.sin(u*31)))
          wave.alpha = unit((1-u)*7)
        })
        splash(layout.weirs[e.side],194)
        break
      }
      case 'freeze':
        for (const {route} of river.pieces) {
          const n = Math.ceil(route.length/(quiet?550:235))
          for (let i=1;i<=n;i++) plume('crystals',route.at(i/n),115,.46,.52*i/n)
        }
        break
      case 'cork':
        scatter(at,'crystals',86)
        plume('geyser',at,343,.98,.09)
        ring(at,210)
        break
      case 'wave': for (const road of river.roads) ring(road.at(.1),110,0xff8737); break
      case 'offer': case 'card': scatter(at,'crystals',55); break
      case 'pickup': scatter(at,'glow',65,gold); ring(at,135); break
      case 'pop': plume('geyser',at,435,.98,.12); ring(at,e.r,cyan,.18); scatter(at,'jet',98); break
      case 'splash': splash(at,160); break
      case 'dry': for (const f of [.2,.52,.81]) plume('steam',river.pieces[e.side].route.at(f),135,.88,f*.3); break
      case 'nope': ping(touch,false); break
      case 'won': for (const pt of layout.tubs) scatter(pt,'glow',58,gold); break
      case 'lost': plume('steam',at,304,1.4); ring(at,255,0xff6124); break
      case 'boss': case 'cooled': break // actor transitions own these
    }
  }

  const shots = new Map<number,Sprite>(), patches = new Map<number,Sprite>()
  function projectiles(prev:GameState,now:GameState,f:number) {
    for (const [id,s] of shots) if (!now.shots.some(a=>a.id===id)) { s.destroy(); shots.delete(id) }
    for (const [id,s] of patches) if (!now.patches.some(a=>a.id===id)) { s.destroy(); patches.delete(id) }
    for (const p of now.patches) {
      let s = patches.get(p.id)
      if (!s) {
        s = floor.addChild(mark(p.kind==='puddle'?'glow':p.kind, p.r*2.35,p.r*(p.kind==='ice'?2.35:1.4)))
        if (p.kind==='puddle') s.tint = cyan
        patches.set(p.id,s)
      }
      s.position.set(p.x,p.y)
      s.alpha = .77*unit(p.left*3)
    }
    for (const a of now.shots) {
      const b = prev.shots.find(s=>s.id===a.id) ?? a
      const x = mix(b.x,a.x,f), y = mix(b.y,a.y,f)-mix(b.z,a.z,f)
      let s = shots.get(a.id)
      if (!s) {
        const size = a.kind==='slush'?92:a.kind==='ladle'?118:a.kind==='spray'?83:65
        s = air.addChild(mark(a.kind==='slush'?'snow':a.kind==='spray'?'splash':'jet',size))
        shots.set(a.id,s)
      }
      s.position.set(x,y)
      s.rotation = a.kind==='slush'?time*5:Math.atan2(a.ty-y,a.tx-x)
      if (a.kind==='beam') {
        s.anchor.x = .06
        s.setSize(Math.hypot(a.tx-x,a.ty-y)*1.13,42)
      }
    }
  }
  function frame(prev:GameState,now:GameState,f:number,dt:number,low:boolean,events:GameEvent[]) {
    quiet = low
    time += dt
    projectiles(prev,now,f)
    for (const e of events) event(e,now)
    for (let i=active.length-1;i>=0;i--) {
      const effect = active[i]
      effect.age += dt
      if (effect.age >= effect.duration || i < active.length-(quiet?40:155)) {
        effect.node.destroy()
        active.splice(i,1)
      } else if (effect.age>=0) {
        effect.node.visible = true
        effect.move(effect.age/effect.duration)
      }
    }
  }
  return {floor,air,frame,splash,ping}
}
