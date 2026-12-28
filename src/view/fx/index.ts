import { Assets, Container, Sprite, type Texture } from 'pixi.js'
import { CELLS, GROUND, STEP, type GameEvent, type GameState, type Layout, type Pt, type Shot } from '../../shared/seam.ts'
import { mix, unit } from '../stage/path.ts'
import type { actors } from '../stage/actors.ts'
import type { streams } from '../water/index.ts'
import { fxUrl } from '../towers/fx.ts'
import { shots } from '../towers/shots.ts'
import { textures, type Mark } from './art.ts'

type Flight = {
  x:number; y:number; released:boolean; kind:Shot['kind']; tx:number; ty:number
  angle:number; live:boolean; hit?:Hit; load?:Texture; wind:number
}
type Hit = Extract<GameEvent,{e:'hit'}>
type Cast = ReturnType<typeof actors>
type River = ReturnType<typeof streams>
type Motion = 'arc' | 'mist' | 'spray' | 'melt' | 'wash'

export function effects(layout: Layout, river: River) {
  const floor = new Container(), air = new Container()
  let quiet=false, lastX=layout.valves[0].at[0], lastY=layout.valves[0].at[1]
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
      size:0,age:0,life:0,spin:0,opacity:1,follow:undefined as Container|undefined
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
      a.follow=undefined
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
        if (reset || a.age>=a.life || a.follow?.destroyed) { s.visible=false; a.life=0; a.follow=undefined; continue }
        if (a.age<0) continue
        s.visible=true
        const u=a.age/a.life, w=a.size
        const end=a.follow
        const dx=end?end.x-a.x:a.dx
        const dy=end?end.y-a.y+a.dy:a.dy
        s.position.set(a.x+dx*u,a.y+dy*u-a.rise*4*u*(1-u))
        s.alpha=a.opacity*unit((1-u)*4)
        switch (a.mode) {
          case 'arc': {
            const drop=s.texture===textures.drop
            s.rotation=drop?Math.atan2(dy+(8*u-4)*a.rise,dx)+1.33:u*a.spin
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
  function impact(e:Hit,cast:Cast,angle:number,rain=false) {
    let nearest=38, target
    for (const actor of cast.walking.values()) {
      const d=Math.hypot(actor.node.x-e.x,actor.node.y-e.y)
      if (d<nearest) { nearest=d; target=actor }
    }
    const x=e.x, y=e.y-40
    if (rain && target) {
      const time=.34+.1*Math.random()
      target.drench(0,time)
      target.soaked=time+.52
      for (let i=0;i<3;i++) {
        const d=rainDrop(cast.hero,time+i*.035)
        d.follow=target.node
        d.dy=-target.rig.height*.78*target.node.scale.y
        d.rise+=target.rig.height*.23
      }
      return
    }
    const fresh=target?.drench(Math.cos(angle))??true
    if (target) target.soaked=Math.max(target.soaked,.52)
    // The first drops follow the incoming water. Other beads glance off
    // the coat, then fall under gravity. A second hit tops up the same run.
    for (let i=0;i<(fresh?(quiet?4:6):2);i++) {
      const dir=angle+(i%2?1:-1)*(.25+i*.29+Math.random()*.24)
      const speed=39+Math.random()*37
      const d=spray.emit('drop','arc',x,y,7+Math.random()*7,.19+Math.random()*.11)
      d.dx=Math.cos(dir)*speed
      d.dy=Math.min(56,Math.sin(dir)*speed+30)
      d.rise=5+Math.random()*8
    }
  }
  function rainDrop(hero:Container,time:number) {
    const d=spray.emit('drop','arc',hero.x+Math.random()*80-40,hero.y-hero.scale.y*(137+Math.random()*54),
      8+Math.random()*7,time)
    d.rise=92+Math.random()*57
    return d
  }
  function event(events:GameEvent[],index:number,state:GameState,prev:GameState,cast:Cast) {
    const e=events[index]
    const x='x' in e ? e.x : layout.well[0], y='y' in e ? e.y : layout.well[1]
    switch (e.e) {
      case 'hit': {
        if (e.kind==='slush') {
          scatter(x,y-54,106,true)
          residue.emit('slush','melt',x,y,83,2.13,.13)
        } else {
          let nearest=32, flight
          for (const q of flights.values()) if (q.kind===e.kind) {
            const d=Math.hypot(e.x-q.tx,e.y-q.ty)
            if (d<nearest) { nearest=d; flight=q }
          }
          // Piercing jets and wheel spray score on fire. Keep the cosmetic
          // impact with the visible head, without delaying the rule event.
          if (flight?.live && x===flight.tx && y===flight.ty && (e.kind==='jet'||e.kind==='spray') && !flight.hit) {
            flight.hit=e
            break
          }
          // A bell and the outer targets of a volley have no individual
          // shot. Their hits immediately precede the firing event.
          let angle=flight?.angle
          if (angle===undefined && e.kind!=='ladle') {
            for (let j=index+1;j<events.length;j++) {
              const fire=events[j]
              if (fire.e!=='fire') continue
              const mouth=cast.towers.get(fire.tower)?.muzzle
              if (mouth) angle=Math.atan2(y-40-mouth[1],x-mouth[0])
              break
            }
          }
          const rain=e.kind==='ladle' && events.some(a=>a.e==='pop')
          impact(e,cast,angle??Math.atan2(y-cast.hero.y,x-cast.hero.x),rain)
        }
        break
      }
      case 'evaporate': mist(x,y-28,167); break
      case 'snow': scatter(x,y,91,true); break
      case 'slip': scatter(x,y,74,false); break
      case 'leak': mist(x,y,181,.58,.22); break
      case 'ring': {
        const mouth=cast.towers.get(e.tower)?.muzzle
        if (!mouth) break
        // Pressure pushes the mist out from the bell along the ground.
        for (let i=0;i<(quiet?3:7);i++) {
          const angle=i*2.4+.47
          const p=spray.emit('glow','mist',...mouth,114,.52,i*.018)
          p.dx=e.r*Math.cos(angle)
          p.dy=.6*e.r*Math.sin(angle)+y-mouth[1]-24
          p.opacity=.42
          p.node.tint=0xffe8c8
        }
        break
      }
      case 'build': case 'upgrade': case 'slot': case 'sell':
        mist(x,y,e.e==='upgrade'?160:117,.53)
        scatter(x,y,72,false)
        break
      case 'valve': {
        const [vx,vy]=layout.valves[e.valve].at, dir=river.pieces[e.bed].route.at(.1)[0]>vx?1:-1
        scatter(vx+dir*65,vy+3,47,false)
        break
      }
      case 'weir': {
        for (const p of state.portable) if (e.weir<0 && p.bed===e.bed && p.left>8.9) {
          const at=river.pieces[p.bed].route.at((p.cell+.5)/CELLS)
          mist(at[0],at[1],86)
          return
        }
        if (e.weir>=0 && river.pieces[e.bed].levels[Math.floor(river.pieces[e.bed].gate*CELLS)]>.03)
          scatter(...layout.weirs[e.weir].at,56,false)
        break
      }
      // The moving front, including releases from portable barriers, is
      // carried by the local depth gradient in the channel mesh.
      case 'burst': {
        const i=layout.weirs.findIndex(w=>w.bed===e.bed)
        if (i>=0 && prev.weirs[i].closed && !state.weirs[i].closed) {
          const pt=layout.weirs[i].at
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
        for (let i=0;i<layout.ways.length;i++) if (state.coming[i].length) {
          const road=layout.roads[layout.ways[i][0]][1]
          mist(road[0],road[1],160,.4)
        }
        break
      case 'pickup': {
        let at=x
        for (const drop of prev.drops) if (Math.hypot(drop.x-x,drop.y-y)<26) {
          at=river.pieces[drop.bed].floatX(x,y,drop.id)
          break
        }
        splash(at,y,91)
        break
      }
      case 'pop':
        // The rig owns the column and foam, including the offset at home.
        // Cast its rain over the rules' ellipse, from that same crest.
        for (let i=0;i<(quiet?18:32);i++) {
          const angle=i*2.4, radius=e.r*Math.sqrt(Math.random())
          const d=rainDrop(cast.hero,.42+Math.random()*.25)
          d.dx=x+radius*Math.cos(angle)-d.x
          d.dy=y+GROUND*radius*Math.sin(angle)-d.y
          d.age=-Math.random()*.12
        }
        break
      case 'splash': {
        // Mortar landings also emit splash, including shots that miss.
        for (const q of prev.shots) if (q.kind==='slush' && q.tx===x && q.ty===y) {
          scatter(x,y-15,124,true)
          residue.emit('slush','melt',x,y,144,3.1,.08)
          return
        }
        if (state.captain.act!=='splash' || y!==state.captain.y) splash(x,y,101)
        break
      }
      case 'dry': { const w=layout.weirs.find(w=>w.bed===e.bed); if (w) mist(...w.at,98,.36); break }
      case 'nope': spray.emit('waterline','wash',lastX,lastY,90,.24).node.tint=0xff9660; break
      case 'won': for (const pt of layout.tubs) scatter(pt[0],pt[1]-26,67,false); break
      case 'lost': mist(x,y,286,.68); break
      case 'fire': case 'boss': case 'cooled': break // handled on the rigs
    }
  }
  const flying=Array.from({length:48},()=>sprite(air))
  const beads: Sprite[]=[]
  const flights=new Map<number,Flight>()
  const patches=Array.from({length:40},()=>sprite(floor))
  const shotArt={} as Partial<Record<Shot['kind'],Texture>>
  for (const k of Object.keys(shots) as Shot['kind'][]) if (Assets.cache.has(fxUrl(k))) shotArt[k]=Assets.get<Texture>(fxUrl(k))
  function projectiles(prev:GameState,now:GameState,f:number,cast:Cast) {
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
    for (const shot of flights.values()) shot.live=false
    let used=0
    for (let i=0;i<flying.length;i++) {
      const s=flying[i], a=now.shots[i]
      s.visible=!!a
      if (!a) continue
      // Live snapshots carry the firing id and countdown. The scripted
      // workshop uses the tower id as shot id and only supplies positions.
      const q: Shot & {tower?:number; total?:number; left?:number}=a
      const source=cast.towers.get(q.tower??q.id)
      let start=flights.get(q.id)
      if (!start) {
        start={x:q.x,y:q.y-q.z,released:false,kind:q.kind,tx:q.tx,ty:q.ty,angle:0,live:true,
          load:source?.tower.load?.texture,wind:q.kind==='slush'?(source?.tower.release??0):0}
        flights.set(q.id,start)
      }
      start.live=true
      start.tx=q.tx
      start.ty=q.ty
      const slush=q.kind==='slush', beam=q.kind==='beam', jet=q.kind==='jet'
      let u=0
      if (q.total && q.left!==undefined) {
        // The first step already advanced the shot. It leaves the list on
        // the impact step, so fit the arc between those two visible edges.
        const age=q.total-q.left-STEP*(1-f)
        const duration=Math.floor(q.total/STEP)*STEP
        u=unit((age-start.wind)/(duration-start.wind))
      } else if (source) {
        const b=prev.shots.find(p=>p.id===q.id)??q
        u=unit(Math.hypot(mix(b.x,q.x,f)-source.node.x,mix(b.y,q.y,f)-source.node.y)/
          (Math.hypot(q.tx-source.node.x,q.ty-source.node.y)||1))
      }
      if (source && (!start.released || beam)) {
        start.x=source.muzzle[0]
        start.y=source.muzzle[1]
        start.released=slush?u>0:u>.32
      }
      const dx=q.tx-start.x, dy=q.ty-(slush?0:40)-start.y
      s.texture=slush && start.load ? start.load : shotArt[q.kind] ?? shotArt.jet!
      s.anchor.set(.5)
      const size=shots[q.kind]
      if (slush) {
        s.position.set(start.x+dx*u,start.y+dy*u-4*164*u*(1-u))
        const load=source?.tower.load
        const block=start.load && start.load!==shotArt.slush
        s.rotation=(dx<0?-1:1)*(u*6.8+(block?(u?1.37:load?.rotation??0):0))
        const scale=source?.node.scale.x??1
        const away=unit(u*6)
        s.setSize(mix((load?.width??size[0])*scale,size[0],away),mix((load?.height??size[1])*scale,size[1],away))
        continue
      }
      const lift=beam?0:Math.min(jet?19:42,Math.hypot(dx,dy)*.12)
      start.angle=Math.atan2(dy+4*lift,dx)
      const split=jet?unit((u-.58)/.36):0
      const head=beam?1:u, tail=beam?0:unit((u-.32)*1.15)
      const end=head-(head-tail)*split*.82
      const x=start.x+dx*tail, y=start.y+dy*tail-4*lift*tail*(1-tail)
      const vx=dx*(end-tail), vy=(dy+4*lift*(end+tail-1))*(end-tail)
      s.position.set(x,y)
      s.anchor.x=beam?.06:0
      s.rotation=Math.atan2(vy,vx)
      s.setSize(Math.hypot(vx,vy)*(beam?1.13:1),jet?32-22*u:size[1]*(beam?1:Math.sqrt(u)))
      if (!jet || !split) continue
      for (let j=0;j<4;j++) {
        const d=beads[used]??(beads[used]=sprite(air))
        used++
        const t=u-(u-tail)*j*.23*split
        d.visible=true
        d.texture=textures.drop
        d.position.set(start.x+dx*t+(j%2?1:-1)*j*split*3,start.y+dy*t-4*lift*t*(1-t)+j*j*split)
        d.rotation=Math.atan2(dy+4*lift*(2*t-1),dx)+1.33
        const w=(13-j*1.7)*Math.sqrt(split)
        d.setSize(w,w*(1.9-.51*split))
      }
    }
    for (let i=used;i<beads.length;i++) beads[i].visible=false
  }
  function frame(prev:GameState,now:GameState,f:number,dt:number,low:boolean,events:GameEvent[],cast:Cast) {
    quiet=low
    projectiles(prev,now,f,cast)
    for (let i=0;i<events.length;i++) event(events,i,now,prev,cast)
    for (const [id,q] of flights) if (!q.live) {
      if (q.hit) impact(q.hit,cast,q.angle)
      flights.delete(id)
    }
    spray.step(dt)
    residue.step(dt)
  }
  function reset() {
    flights.clear()
    spray.step(0,true)
    residue.step(0,true)
  }
  return {floor,air,frame,splash,ping,reset}
}
