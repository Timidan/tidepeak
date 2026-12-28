import { Assets, Container, Graphics, Sprite, type Texture } from 'pixi.js'
import { CELLS, GROUND, STEP, type Enemy, type GameEvent, type GameState, type Layout, type Pt, type Tower, type Traits } from '../../shared/seam.ts'
import type { CaptainSprite, MakeCaptain, MakeYeti, Props, UiMaker, YetiSprite } from '../parts.ts'
import type { StageTower } from '../towers/index.ts'
import type { streams } from '../water/index.ts'
import { mark } from '../fx/art.ts'
import atlas from '../yeti/atlas.json' with { type: 'json' }
import { bath, iceJam } from './springs.ts'
import { mix, unit } from './path.ts'

export interface Parts {
  makeCaptain: MakeCaptain
  makeYeti: MakeYeti
  makeVolcanic(t:Traits): YetiSprite
  makeTower(t:Tower): StageTower
  makeProps(): Props & {setWeir(side:0|1,closed:boolean,volume?:number):void}
  Ui: UiMaker
}

function byId<T extends {id:number}>(items:T[], id:number) {
  for (let i=0;i<items.length;i++) if (items[i].id===id) return items[i]
}

export function actors(layout:Layout, parts:Parts, water:ReturnType<typeof streams>, splash:(x:number,y:number)=>void) {
  const root = new Container({sortableChildren:true}), sky = new Container()
  const portrait = new Container()
  const top = Math.min(...layout.roads.map(r=>r[r.length-1][1]))
  const bottom = Math.max(...layout.roads.map(r=>r[0][1]))
  const depth = (y:number) => mix(layout.depth[0],layout.depth[1],unit((y-top)/(bottom-top)))
  function place(node:Container, x:number, y:number) {
    node.position.set(x,y)
    node.zIndex = y
    node.scale.set(depth(y))
  }
  function stand(body:Container,x:number,y:number,width:number) {
    const node = root.addChild(new Container())
    const shadow = node.addChild(mark('glow',width,width*GROUND*.66))
    shadow.position.set(5,5)
    shadow.tint = 0x07132a
    shadow.alpha = .78
    node.addChild(body)
    place(node,x,y)
    return node
  }
  const props = parts.makeProps()
  // Which way a valve points when it feeds a channel: 0 to the left, 1 to the right.
  const turn = (valve:number,bed:number):0|1 => {
    const [a,b] = layout.valves[valve].to.map(i=>layout.channels[i][Math.min(4,layout.channels[i].length-1)][0])
    return (bed===layout.valves[valve].to[0])===(a<b) ? 0 : 1
  }
  const captain:CaptainSprite = parts.makeCaptain('lofi'), hero = stand(captain.root,0,0,164)
  const spray:Sprite[]=[]
  function hydraulic(body:Container,pt:[number,number],name:'fall'|'ladle',width:number) {
    stand(body,...pt,width)
    const url='art/towers/fx/'+name+'.webp'
    if (!Assets.cache.has(url)) return
    const source=Assets.get<Texture>(url).source
    for (const s of body.children) if (s instanceof Sprite && s.texture.source===source) spray.push(s)
  }
  const valves = layout.valves.map(({at,to},i)=>{
    const set = i ? parts.makeProps() : props
    hydraulic(set.valve(turn(i,to[0]),0),at,'fall',154)
    return set
  })
  const weirs = layout.weirs.map(({at,bed},i)=>{
    const set = i<2 ? props : parts.makeProps(), side = (i%2) as 0|1
    hydraulic(set.weir(side),at,'ladle',130)
    return (closed:boolean)=>{
      const {levels,gate} = water.pieces[bed]
      set.setWeir(side,closed,levels[Math.floor(gate*CELLS)])
    }
  })
  const tubs = layout.tubs.map(pt=>stand(props.tub(),...pt,137))
  const baths = tubs.map((node,i)=>bath(node,i,layout.tubs[i][1]>750))
  const jam = iceJam()
  const cork = stand(jam.root,...layout.well,186)
  let last: GameState | undefined, clock = 0
  const dams = new Map<number,Container>()
  const lanes = layout.channels.length, seen = new Uint8Array(2*lanes*CELLS)
  function barriers(now:GameState) {
    if (!now.portable.length && !now.plugs.length && !dams.size) return
    seen.fill(0)
    for (let i=0;i<now.portable.length+now.plugs.length;i++) {
      const lava = i>=now.portable.length
      const p = lava?now.plugs[i-now.portable.length]:now.portable[i]
      const key = (p.bed+(lava?lanes:0))*CELLS+p.cell
      seen[key]=1
      let node = dams.get(key)
      if (!node) {
        const at = water.pieces[p.bed].route.at((p.cell+.5)/CELLS)
        if (lava) {
          const crust = new Container()
          const rock = crust.addChild(mark('ice',122,110))
          rock.tint = 0xc24e23
          node = stand(crust,...at,134)
        } else {
          const gate = parts.makeProps()
          node = stand(gate.weir(0),...at,129)
          gate.setWeir(0,true)
        }
        dams.set(key,node)
      }
      node.alpha = p.left<1?.72+.28*Math.sin(clock*15):1
    }
    for (let key=0;key<seen.length;key++) if (!seen[key]) {
      const node=dams.get(key)
      if (!node) continue
      node.destroy({children:true})
      dams.delete(key)
    }
  }
  const drops = new Map<number,Container>()
  const towers = new Map<number,{node:Container; tower:StageTower; display:Tower; muzzle:Pt; crew?:YetiSprite; id?:number}>()
  function machines(prev:GameState,now:GameState,events:GameEvent[],blend:number,dt:number) {
    for (let i=0;i<valves.length;i++) if (last?.valves[i].to!==now.valves[i].to) valves[i].turnValve(turn(i,now.valves[i].to))
    for (let i=0;i<weirs.length;i++) weirs[i](now.weirs[i].closed)
    for (const jet of spray) jet.visible=now.water.frozen<=0
    jam.frame(now,dt)
    cork.visible=jam.root.visible
    const wind=42+13*Math.sin(clock*.61)+6*Math.sin(clock*1.19)
    for (let i=0;i<baths.length;i++) baths[i](clock,wind)
    if (last) for (const {id} of last.drops) if (!byId(now.drops,id)) {
      drops.get(id)?.destroy({children:true})
      drops.delete(id)
    }
    for (const d of now.drops) {
      const p = byId(prev.drops,d.id) ?? d
      let node = drops.get(d.id)
      if (!node) {
        node = stand(props.drop(),d.x,d.y,82)
        drops.set(d.id,node)
      }
      const y=mix(p.y,d.y,blend)
      place(node,water.pieces[d.bed].floatX(mix(p.x,d.x,blend),y,d.id),y)
      node.children[1].y = now.water.frozen>0?0:-3+4*Math.sin(clock*3.2+d.id)
    }
    if (last) for (const {id} of last.towers) if (!byId(now.towers,id)) {
      const entry=towers.get(id)
      if (!entry) continue
      entry.tower.destroy()
      entry.crew?.destroy()
      entry.node.destroy({children:true})
      towers.delete(id)
    }
    for (const t of now.towers) {
      let entry = towers.get(t.id)
      if (!entry) {
        const tower = parts.makeTower(t)
        entry = {tower,muzzle:[0,0],display:{...t},node:stand(tower.root,t.x,t.y,198)}
        towers.set(t.id,entry)
      }
      const {tower,node} = entry
      const p = byId(prev.towers,t.id) ?? t
      place(node,mix(p.x,t.x,blend),mix(p.y,t.y,blend))
      const turn = t.aim-p.aim
      const display = Object.assign(entry.display,t)
      display.aim=t.cooldown>p.cooldown?t.aim:p.aim+blend*Math.atan2(Math.sin(turn),Math.cos(turn))
      display.power=mix(p.power,t.power,blend)
      for (const e of events) if (e.e==='fire' && e.tower===t.id) tower.fire()
      tower.update(display,dt)
      entry.muzzle[0]=node.x+tower.muzzle[0]*node.scale.x
      entry.muzzle[1]=node.y+tower.muzzle[1]*node.scale.y
      if (entry.id!==t.yeti?.id) {
        entry.crew?.destroy()
        entry.crew = t.yeti ? parts.makeYeti(t.yeti) : undefined
        entry.id = t.yeti?.id
        if (entry.crew) {
          node.addChild(entry.crew.root)
          entry.crew.root.scale.set(86/entry.crew.height)
        }
      }
      if (entry.crew) {
        entry.crew.root.position.set(...tower.deck)
        entry.crew.pose('operate',Math.cos(t.aim)<0?-1:1)
        entry.crew.tick(dt,t.power)
      }
    }
  }

  // Keep both wakes above the toes, below the next walker in depth order.
  const near = {distance:0,f:0}
  function wake(node:Container,size=1) {
    const sheet=node.addChild(new Container())
    sheet.scale.set(size)
    for (let i=0;i<2;i++) {
      const crest=sheet.addChild(mark('wake',51,23))
      crest.anchor.y=.32
      crest.x=i?26:-26
      sheet.addChild(mark('drop',7,11))
    }
    sheet.visible=false
    // The seam exposes the rig root. Locate its two foot joints once by
    // atlas frame so the wake follows actual foot plants, even on a shove.
    const feet:Container[]=[]
    const figure=node.children[1].children[0]
    if (figure) for (const part of figure.children) {
      const sole=part.children[0]
      if (!(sole instanceof Sprite)) continue
      const frame=sole.texture.frame
      for (const rect of [atlas.rect.foot,atlas.rect.coldfoot]) {
        if (frame.x===rect[0] && frame.y===rect[1]) feet.push(part)
      }
    }
    return {sheet,feet,runoff:node.addChild(new Container()),raised:[false,false],impact:[0,0]}
  }
  const heroWake = wake(hero)
  // The channels that run across each road.
  const fords = layout.roads.map((_,road)=>layout.channels.map((_,bed)=>bed).filter(bed=>!layout.over.some(([r,c])=>r===road && c===bed)
    && layout.channels[bed].some(([x,y])=>water.roads[road].nearest(x,y).distance<60)))
  const every = layout.channels.map((_,bed)=>bed)
  function wade(node:Container,trail:ReturnType<typeof wake>,beds:number[],dt:number) {
    let stream = water.pieces[beds[0] ?? 0]
    let {distance,f} = stream.route.nearest(node.x,node.y,near)
    for (let i=1;i<beds.length;i++) {
      const other = water.pieces[beds[i]], hit = other.route.nearest(node.x,node.y,near)
      if (hit.distance<distance) { stream=other; distance=hit.distance; f=hit.f }
    }
    const {route,levels} = stream
    const {sheet}=trail
    sheet.visible = beds.length>0 && distance<75+65*sheet.scale.x && !frozen
    if (!sheet.visible) return
    for (let i=0;i<2;i++) {
      const crest=sheet.children[i*2], bead=sheet.children[i*2+1]
      const sole=trail.feet[i]
      if (sole?.parent) {
        const figure=sole.parent
        crest.x=sole.x*figure.scale.x/sheet.scale.x
        crest.y=(figure.y+(sole.y+10)*figure.scale.y)/sheet.scale.y
        const raised=Math.abs(sole.rotation)>.035
        if (trail.raised[i] && !raised) trail.impact[i]=1
        trail.raised[i]=raised
      }
      trail.impact[i]=Math.max(0,trail.impact[i]-dt*4.5)
      const scale=node.scale.x*sheet.scale.x
      const toe=route.nearest(node.x+crest.x*scale,node.y+crest.y*scale,near)
      const h=levels[Math.min(levels.length-1,Math.floor(toe.f*levels.length))]
      const immersion=unit((19+41*Math.sqrt(Math.min(h,1.5))-toe.distance)/17)*unit(h*4)
      const u=1-trail.impact[i], kick=Math.sin(Math.PI*u)
      const dir=crest.x<0?-1:1
      crest.alpha=immersion*(trail.raised[i]?.31:1)
      crest.setSize(46+14*unit(h)+17*kick,21+13*kick+5*unit(h))
      crest.rotation=dir*.12+.11*Math.sin(clock*5+f*16)
      bead.position.set(crest.x+dir*(5+28*u),crest.y-26*kick)
      bead.rotation=dir*(1.9-5*u)
      bead.alpha=kick*immersion
    }
  }
  let frozen = false
  function walker(e:Enemy) {
    const rig = e.kind==='volcanic' ? parts.makeVolcanic(e.yeti) : parts.makeYeti(e.yeti,e.kind)
    const node = stand(rig.root,e.x,e.y,rig.height*.88)
    const sheet = wake(node,rig.height/160)
    const runs: {drop:Sprite;age:number;side:number;drift:number;height:number}[]=[]
    let next=0
    function drench(dx:number,rain=0) {
      const fresh=!runs.some(r=>r.age<.46)
      for (let i=0;i<(fresh?3:1);i++) {
        const r=runs[next]??(runs[next]={drop:sheet.runoff.addChild(mark('drop',10)),age:0,side:0,drift:0,height:0})
        r.drop.visible=false
        r.side=next%2
        r.height=rain?rig.height*.78:40/node.scale.y
        r.age=-.033*i-rain
        r.drift=dx*13+Math.random()*12-6
        next=(next+1)%5
      }
      return fresh
    }
    function drain(dt:number) {
      for (const r of runs) {
        if (r.age>=.46) continue
        const t=r.age+=dt, d=r.drop
        d.visible=t>=0 && t<.46
        if (!d.visible) continue
        const sole=sheet.feet[r.side], figure=sole?.parent
        const toe=figure?sole.x*figure.scale.x:(r.side?1:-1)*24
        const ground=figure?figure.y+(sole.y+9)*figure.scale.y:0
        const u=unit(t/.34), fall=unit((t-.34)/.12)
        const peel=Math.sin(Math.PI*u)
        d.position.set(toe*u+r.drift*peel,mix(-r.height,ground,u*u)+15*fall*fall)
        d.rotation=Math.PI-.24-.35*Math.sign(toe)*(1-u)
        d.setSize(11-4*u,12+17*peel+5*fall)
        d.alpha=1-fall*fall
      }
    }
    return {node,rig,sheet,drench,drain,soaked:0,face:(e.x>540?-1:1) as -1|1}
  }
  const walking = new Map<number,ReturnType<typeof walker>>()
  const flights: {rig:YetiSprite; node:Container; e:Enemy; tub:number; age:number; duration:number}[] = []
  const seated = new Map<number,{id:number; rig:YetiSprite; age:number}>()
  function move(prev:GameState,now:GameState,blend:number,dt:number) {
    frozen = now.water.frozen>0
    for (const e of now.enemies) {
      const p = byId(prev.enemies,e.id) ?? e
      let actor = walking.get(e.id)
      if (!actor) {
        actor = walker(e)
        walking.set(e.id,actor)
      }
      const {node,rig,sheet} = actor
      const x = mix(p.x,e.x,blend), y = mix(p.y,e.y,blend)
      place(node,x,y)
      const dx = e.x-p.x, speed = Math.hypot(dx,(e.y-p.y)/GROUND)/STEP
      if (Math.abs(dx)>.01) actor.face = dx<0?-1:1
      rig.pose(speed>1?'walk':'pant',actor.face)
      rig.heat(unit(e.heat/e.max))
      actor.soaked=Math.max(0,actor.soaked-dt)
      const wet=unit(actor.soaked*3)
      rig.root.tint=0xffffff-(Math.round(wet*68)<<16)-(Math.round(wet*40)<<8)-Math.round(wet*18)
      rig.wet(e.wet>0 && sheet.sheet.visible)
      rig.frozen(e.frozen>0)
      rig.state?.(e)
      rig.tick(dt,speed)
      wade(node,sheet,fords[e.road],dt)
      actor.drain(dt)
    }
    if (last) for (const {id} of last.enemies) if (!byId(now.enemies,id)) {
      const a=walking.get(id)
      if (!a) continue
      a.rig.destroy()
      a.node.destroy({children:true})
      walking.delete(id)
    }
    const h = now.captain, b = prev.captain
    const x=mix(b.x,h.x,blend), y=mix(b.y,h.y,blend)
    // The rules' home is in the pool. Project the resting pose onto the
    // adjacent stones, easing the offset out before he reaches either road.
    const home=layout.id==='cork'?unit(1-Math.hypot(x-470,y-850)/185):0
    const ledge=home*home*(3-2*home)
    place(hero,x-88*ledge,y+13*ledge)
    captain.act(h.act,h.act===b.act?mix(b.at,h.at,blend):h.at,h.face)
    captain.tick(dt)
    wade(hero,heroWake,every,dt)
  }

  function launch(e:Enemy,tub:number) {
    const {node,rig,sheet:trail} = walking.get(e.id) ?? walker(e)
    walking.delete(e.id)
    sky.addChild(node)
    trail.sheet.visible = false
    trail.runoff.visible=false
    rig.root.tint=0xffffff
    node.children[0].visible = false
    rig.heat(0)
    rig.frozen(false)
    rig.wet(false)
    const [x,y] = tub<0 ? layout.well : layout.tubs[tub]
    rig.pose('cooled',x<e.x?-1:1)
    flights.push({node,rig,e,tub,age:0,duration:tub<0?.4:.64+Math.min(.48,Math.hypot(x-e.x,y-e.y)/2600)})
  }
  function land(now:GameState,dt:number) {
    for (let i=flights.length-1;i>=0;i--) {
      const a = flights[i], {node,rig,e,tub} = a
      const [x,y] = tub<0 ? layout.well : layout.tubs[tub]
      const t = unit((a.age+=dt)/a.duration), u = unit((t-.13)/.87)
      const lift = 4*u*(1-u), squash = .24*Math.sin(Math.PI*unit(t/.13))
      node.position.set(mix(e.x,x,u),mix(e.y,y-31,u)-lift*(tub<0?60:Math.min(290,y*.5)))
      const size = mix(depth(e.y),tub<0?.14:depth(y)*89/rig.height,u)
      node.scale.set(size*(1+squash-.09*lift),size*(1-squash+.12*lift))
      node.rotation = Math.sign(x-e.x)*.32*Math.sin(2*Math.PI*u)
      rig.tick(dt,0)
      if (t===1) {
        splash(x,y-24)
        rig.destroy()
        node.destroy({children:true})
        flights.splice(i,1)
      }
    }
    for (let tub=0;tub<tubs.length;tub++) {
      let target
      for (const soak of now.soaking) if (soak.tub===tub) { target=soak; break }
      let entry = seated.get(tub)
      if (entry && entry.id!==target?.yeti.id) {
        entry.rig.destroy()
        seated.delete(tub)
        entry = undefined
      }
      if (!target) continue
      let airborne=false
      for (const f of flights) if (f.tub===tub && f.e.yeti.id===target.yeti.id) airborne=true
      if (airborne) continue
      if (!entry) {
        const rig = parts.makeYeti(target.yeti)
        tubs[tub].addChild(rig.root)
        rig.root.scale.set(91/rig.height)
        rig.root.y = -32
        rig.pose('tub',layout.tubs[tub][0]>540?-1:1)
        entry = {rig,id:target.yeti.id,age:last?0:1}
        seated.set(tub,entry)
      }
      if (entry.age<.35) {
        const u = unit((entry.age+=dt)/.35)
        const dip = Math.sin(u*Math.PI*2)*(1-u)**2
        entry.rig.root.y = -32+24*dip
        entry.rig.root.scale.set(91/entry.rig.height*(1+dip*.21),91/entry.rig.height*(1-dip*.27))
      }
      entry.rig.tick(dt,0)
    }
  }

  let inset: {node:Container; rig:YetiSprite; age:number} | undefined
  function entrance(enemy:Enemy) {
    inset?.rig.destroy()
    inset?.node.destroy({children:true})
    const node = portrait.addChild(new Container())
    node.addChild(new Graphics().roundRect(0,0,270,222,37).fill(0x241926)
      .stroke({width:20,color:0x170f15})
      .roundRect(0,0,270,222,37).stroke({width:13,color:0xce6628})
      .roundRect(5,5,260,212,32).stroke({width:4,color:0xffcf66}))
    const rig = parts.makeVolcanic(enemy.yeti)
    node.addChild(rig.root)
    rig.root.position.set(135,206)
    rig.root.scale.set(197/rig.height)
    rig.pose('walk',-1)
    rig.heat(1)
    inset = {node,rig,age:0}
  }
  function frame(prev:GameState,now:GameState,events:GameEvent[],blend:number,dt:number,reduce:boolean) {
    if (last && last.t>now.t) {
      for (const {node,rig} of flights) {rig.destroy(); node.destroy({children:true})}
      flights.length = 0
      inset?.rig.destroy()
      inset?.node.destroy({children:true})
      inset = undefined
    }
    clock += dt
    machines(prev,now,events,blend,dt)
    barriers(now)
    for (const e of events) {
      if (e.e==='cooled') launch(e.enemy,e.tub)
      if (e.e==='leak') launch(e.enemy,-1)
      if (e.e==='boss') entrance(e.enemy)
    }
    move(prev,now,blend,dt)
    land(now,dt)
    if (inset) {
      const u = unit(Math.min(inset.age+=dt,2-inset.age)/.25)
      inset.node.x = 785+(reduce?0:318*(1-u)**3)
      inset.node.alpha = reduce?u:1
      inset.rig.tick(dt,90)
      if (inset.age>=2) {
        inset.rig.destroy()
        inset.node.destroy({children:true})
        inset = undefined
      }
    }
    last = now
  }
  function destroy() {
    for (const {rig} of [...walking.values(),...seated.values(),...flights]) rig.destroy()
    inset?.rig.destroy()
    for (const {tower,crew} of towers.values()) { tower.destroy(); crew?.destroy() }
  }
  return {root,sky,portrait,drops,towers,walking,hero,frame,destroy}
}
