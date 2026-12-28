import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import { CELLS, GROUND, STEP, type Captain, type Helper, type Enemy, type GameEvent, type GameState, type Layout, type Pt, type Tower, type Traits } from '../../shared/seam.ts'
import type { CaptainSprite, MakeCaptain, MakeYeti, UiMaker, YetiSprite } from '../parts.ts'
import { BOSS_IDS } from '../../shared/book.ts'
import { ENEMIES } from '../../sim/data.ts'
import { makeHelper } from '../yeti/helpers.ts'
import { ease } from '../yeti/spring.ts'
import type { StageTower } from '../towers/index.ts'
import type { streams } from '../water/index.ts'
import { mark } from '../fx/art.ts'
import bossFrames from '../yeti/bosses.json'
import atlas from '../yeti/atlas.json' with { type: 'json' }
import { throughIce } from './levels.ts'
import { bath, iceJam } from './springs.ts'
import { mix, unit } from './path.ts'

export interface Parts {
  makeCaptain: MakeCaptain
  makeYeti: MakeYeti
  makeVolcanic(t:Traits): YetiSprite
  makeTower(t:Tower): StageTower
  makeProps:typeof import('../towers/props.ts').makeProps
  Ui: UiMaker
}

function byId<T extends {id:number}>(items:T[], id:number) {
  for (let i=0;i<items.length;i++) if (items[i].id===id) return items[i]
}

function bunting(tower:StageTower,id:number) {
  const rack=tower.root.addChild(new Container())
  const [x]=tower.deck, side=x<0?1:-1
  rack.position.set(x,-9)
  const cord=rack.addChild(mark('cord',96,24))
  cord.scale.x*=side
  cord.y=8
  const lamp=rack.addChild(mark('paper',28,35))
  lamp.position.set(-42*side,7)
  lamp.anchor.y=0
  const colors=['red','sea','ochre'] as const
  const flags=colors.map((_,i)=>{
    const flag=rack.addChild(mark(colors[(id+i)%3],21,27))
    flag.anchor.y=.07
    flag.position.set((i-1)*17,14-4*(i-1)**2)
    return flag
  })
  return (visible:boolean,t:number,wind:number)=>{
    rack.visible=visible
    if(!visible)return
    const gust=t*3.7+id*2.31
    lamp.rotation=-wind*.002+.07*Math.sin(gust-.9)+.026*Math.sin(6*t+id)
    for(const [i,f] of flags.entries()){
      const flutter=Math.sin(gust-i*.55)+.55*Math.sin(t*7+i+id)
      f.skew.x=wind*.005+.14*flutter
      f.scale.y=(27+1.7*flutter)/120
      f.rotation=(1-i)*.26
    }
  }
}

export function actors(layout:Layout, parts:Parts, water:ReturnType<typeof streams>, splash:(x:number,y:number)=>void) {
  const root = new Container({sortableChildren:true}), sky = new Container()
  const ice=layout.id==='glass'?throughIce(sky,layout):undefined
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

  const spray:Sprite[]=[]
  function hydraulic(body:Container,pt:[number,number],name:'fall'|'ladle',width:number) {
    stand(body,...pt,width)
    const url='art/towers/fx/'+name+'.webp'
    if (!Assets.cache.has(url)) return
    const source=Assets.get<Texture>(url).source
    for (const s of body.children) if (s instanceof Sprite && s.texture.source===source) spray.push(s)
  }
  const rotors:Container[]=[]
  const spins=new Float32Array(layout.valves.length)
  const valves = layout.valves.map(({at,to},i)=>{
    const set = i ? parts.makeProps() : props
    const valve=set.valve(turn(i,to[0]),0)
    hydraulic(valve,at,'fall',154)
    const shaft=valve.children[1]
    if(shaft?.children.length) rotors[i]=shaft.children[0].children[0]
    return set
  })
  const weirs = layout.weirs.map(({at,bed},i)=>{
    const set = i<2 ? props : parts.makeProps(), side = (i%2) as 0|1
    hydraulic(set.weir(side),at,'ladle',130)
    const {levels,gate}=water.pieces[bed], end=Math.floor(gate*CELLS)
    const first=Math.max(0,end-8)
    return (closed:boolean,ready:number)=>{
      let load=0
      for(let j=first;j<=end;j++)load+=Math.max(0,levels[j]-1)
      set.setWeir(side,closed,unit(load/(2*(end-first+1))),levels[end],ready)
    }
  })
  // Cork supplies the base of a moving tub. Later plans mark the surface.
  const seat=layout.id==='cork'?-32:-4
  let seatY=seat
  const tubs = layout.tubs.map(pt=>{
    if(layout.id==='cork')return stand(props.tub(),...pt,137)
    const node=root.addChild(new Container())
    place(node,...pt)
    return node
  })
  const cedar=layout.id==='cork'?tubs.map(node=>node.children[1]):[]
  const baths = tubs.map((node,i)=>bath(node,i,layout.tubs[i][1]>750))
  // A seated rig goes between the water and the carved front lip. Only
  // Cork's tubs move and already inherit the perspective of their ledge.
  const jade:Sprite[]=[]
  let fetching=false
  function dressBaths(wear:boolean) {
    if(wear&&!fetching){
      fetching=true
      Assets.load<Texture>('art/fx/jade.webp').then(({source})=>{
        if(root.destroyed)return
        source.autoGenerateMipmaps=true
        const row=['cork','glass','baths','drydock','cistern','whirl','cascade','dam'].indexOf(layout.id)
        tubs.forEach((node,i)=>{
          for(let front=0;front<2;front++){
            const frame=new Rectangle(i*148,row*240+front*120,148,120)
            const sprite=new Sprite(new Texture({source,frame}))
            sprite.anchor.set(.5,50/120)
            sprite.y=layout.id==='cork'?seat:0
            if(layout.id!=='cork')sprite.scale.set(1/node.scale.x)
            node.addChildAt(sprite,front?node.children.length:0)
            jade.push(sprite)
          }
        })
      })
    }
    if(!jade.length)return
    seatY=seat+(wear?13:0)
    for(const sprite of jade)sprite.visible=wear
    for(const prop of cedar)prop.visible=!wear
  }
  const jam = iceJam()
  const cork = stand(jam.root,...layout.well,186)
  // Each painter leaves a slightly different opening inside the masonry.
  const [dx,dy,width,height,tilt]={
    cork:[1,6,143,31,0], glass:[5,0,168,49,.055], baths:[4,3,170,65,.025],
    drydock:[3,0,166,71,-.04], cistern:[1,-4,201,59,.087], whirl:[10,-3,170,52,-.04],
    cascade:[0,1,157,39,0], dam:[1,0,166,40,0]
  }[layout.id]
  const shaft=root.addChild(new Container())
  shaft.position.set(layout.well[0]+dx,layout.well[1]+dy)
  shaft.zIndex=layout.well[1]-1
  shaft.rotation=tilt
  shaft.addChild(mark('lining',width,height))
  const pool=shaft.addChild(mark('water',width,height))
  let loss=0, fraction=0
  function drainWell(s:GameState,events:GameEvent[],dt:number){
    const fresh=!last||last.t>s.t
    if(fresh)fraction=0
    for(const e of events)if(e.e==='leak')fraction=(fraction+ENEMIES[e.enemy.kind].lives)%1
    const target=Math.max(s.lives<=5?.8:0,unit(1-(s.lives-fraction)/s.maxLives))
    loss=fresh?target:mix(loss,target,unit(6*dt))
    shaft.visible=loss>0
    shaft.alpha=unit(loss*7)
    pool.y=height*.31*loss
    pool.setSize(width*(1-.36*loss),height*(1-.81*loss))
    pool.tint=0xffffff-Math.round(loss*95)*0x010100-Math.round(loss*56)
    if(layout.id==='cork'){
      const size=depth(layout.well[1])
      cork.scale.set(size*(1-.66*loss),size*(1-.79*loss))
      cork.y=layout.well[1]+5*loss
    }
  }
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
  const towers = new Map<number,{rime:number; node:Container; tower:StageTower; festival?:ReturnType<typeof bunting>; display:Tower; muzzle:Pt; crew?:YetiSprite; id?:number}>()
  function machines(prev:GameState,now:GameState,events:GameEvent[],blend:number,dt:number,reduce:boolean) {
    for (let i=0;i<valves.length;i++) valves[i].turnValve(turn(i,now.valves[i].to),reduce?0:now.valves[i].ready)
    for(const e of events) if(e.e==='bolt' && !reduce) spins[e.valve]=1
    for(let i=0;i<rotors.length;i++) if(spins[i] && rotors[i]){
      spins[i]=unit(spins[i]-dt*1.38)
      rotors[i].rotation=-Math.PI*2*spins[i]**2
    }
    for (let i=0;i<weirs.length;i++) weirs[i](now.weirs[i].closed,reduce?0:now.weirs[i].ready)
    for (const jet of spray) jet.visible=now.water.frozen<=0
    if(layout.id==='cork') jam.frame(now,dt)
    cork.visible=layout.id==='cork' && jam.root.visible
    const wind=42+13*Math.sin(clock*.61)+6*Math.sin(clock*1.19)
    dressBaths(now.shell.save.wearing.includes('jadeTubs'))
    for (let i=0;i<baths.length;i++) baths[i](clock,wind)
    if (last) for (const {id} of last.drops) if (!byId(now.drops,id)) {
      drops.get(id)?.destroy({children:true})
      drops.delete(id)
    }
    for (const d of now.drops) {
      const p = byId(prev.drops,d.id) ?? d
      let node = drops.get(d.id)
      if (!node) {
        const vinyl=d.kind==='vinyl'
        const body=vinyl?new Container():props.drop()
        if(vinyl){
          body.scale.y=.65
          body.addChild(mark('record',95))
        }
        node=stand(body,d.x,d.y,82)
        drops.set(d.id,node)
      }
      const y=mix(p.y,d.y,blend)
      place(node,water.pieces[d.bed].floatX(mix(p.x,d.x,blend),y,d.id),y)
      if(d.kind==='vinyl'){
        const body=node.children[1]
        if(!now.water.frozen && !reduce) body.children[0].rotation+=dt*(1.6+.68*Math.cos(clock*2.7))
        body.scale.y=.64+.08*Math.sin(clock*3.2+d.id)
      }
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
    const festival=now.shell.save.wearing.includes('festivalDecks')
    for (const t of now.towers) {
      let entry = towers.get(t.id)
      if (!entry) {
        const tower = parts.makeTower(t)
        entry = {rime:0,tower,muzzle:[0,0],display:{...t},node:stand(tower.root,t.x,t.y,198)}
        towers.set(t.id,entry)
      }
      const {tower,node} = entry
      if(festival&&!entry.festival)entry.festival=bunting(tower,t.id)
      entry.festival?.(festival,clock,wind)
      const p = byId(prev.towers,t.id) ?? t
      place(node,mix(p.x,t.x,blend),mix(p.y,t.y,blend))
      const turn = t.aim-p.aim
      const display = Object.assign(entry.display,t)
      display.aim=t.cooldown>p.cooldown?t.aim:p.aim+blend*Math.atan2(Math.sin(turn),Math.cos(turn))
      display.power=mix(p.power,t.power,blend)
      for(const e of events){
        if(e.e==='fire' && e.tower===t.id && t.kind!=='prism') tower.fire()
        if(t.kind==='prism' && e.e==='seal') for(const link of now.links) {
          if(link.kind!=='seal'||link.from[0]!==t.x||link.from[1]!==t.y-80)continue
          if(e.at.some(([x,y])=>Math.hypot(x-link.to[0],y-60-link.to[1])<45)){tower.fire();break}
        }
      }
      tower.update(display,dt,mix(prev.beat,now.beat,blend))
      // Keep one growing shell across machines. No machine-local colour
      // filter during the stampede. The stage handles the hot and icy tint.
      if(t.iced||t.hot||t.copy){
        const machine=tower.root.children[1]
        if(machine?.filters) machine.filters=null
        if(t.iced && machine)for(const child of machine.children) if(child instanceof Graphics && child.y===12) child.visible=false
      }
      tower.root.tint=t.hot?0xff845b:t.iced?0x8edcff:0xffffff
      if(t.copy>0){
        const grow=ease((12-t.copy)/.48)
        tower.root.scale.y=.035+.965*grow
        tower.root.tint=0x8adfff
        tower.root.alpha=.84*unit(t.copy*2)
      }
      entry.muzzle[0]=node.x+tower.muzzle[0]*node.scale.x
      entry.muzzle[1]=node.y+tower.muzzle[1]*node.scale.y*tower.root.scale.y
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
  function leader(h:Captain, friend:boolean) {
    const captain:CaptainSprite=parts.makeCaptain(h.kind)
    const node=stand(captain.root,h.x,h.y,164), trail=wake(node)
    if (friend) node.addChild(mark('scarf',182,44)).position.set(4,5)
    return {node,trail,captain,kind:h.kind}
  }
  type Leader=ReturnType<typeof leader>
  let main:Leader, mate:Leader|undefined
  function lead(actor:Leader|undefined,h:Captain,b:Captain,blend:number,dt:number,friend=false) {
    if (actor?.kind!==h.kind) {
      actor?.node.destroy({children:true})
      actor=leader(h,friend)
    }
    const {node,captain,trail}=actor
    const x=mix(b.x,h.x,blend), y=mix(b.y,h.y,blend)
    const home=layout.id==='cork'?unit(1-Math.hypot(x-470,y-850)/185):0
    const ledge=home*home*(3-2*home)
    place(node,x-88*ledge,y+13*ledge)
    captain.act(h.act,h.act===b.act?mix(b.at,h.at,blend):h.at,h.face)
    captain.tick(dt)
    wade(node,trail,every,dt)
    return actor
  }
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
  const figure=(e:Enemy)=>e.kind==='volcanic'?parts.makeVolcanic(e.yeti):parts.makeYeti(e.yeti,e.kind)
  function walker(e:Enemy) {
    const rig=figure(e)
    const node = stand(rig.root,e.x,e.y,rig.height*.88)
    const sheet = wake(node,rig.height/160)
    const runs: {drop:Sprite;age:number;side:number;drift:number;height:number}[]=[]
    let next=0
    function drench(dx:number,rain=0) {
      let fresh=true
      for(const r of runs) if(r.age<.46){fresh=false;break}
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
    // Height is in world pixels. A sudden loss of lift starts a free fall
    // even if the rules set high to zero in just one step.
    let high=e.high, velocity=0, landing=1, brace=0, seen=e.seen
    const shadow=node.children[0]
    const veil=node.addChild(new Container())
    function stance(p:Enemy,e:Enemy,f:number,dt:number,face:number,reduce:boolean) {
      const target=mix(p.high,e.high,f), old=high
      if (target<high && !reduce) {
        high=Math.max(target,high-velocity*dt-940*dt*dt)
        velocity=high>target?velocity+1880*dt:0
      } else { high=target; velocity=0 }
      if (old>0 && !high && !reduce) {
        landing=0
        if (e.wet>0) splash(node.x,node.y)
      }
      const load=Math.sin(Math.PI*unit(landing/.19))-.26*Math.sin(Math.PI*unit((landing-.19)/.18))
      landing+=dt
      brace=unit(brace+dt*(e.held>0?8:-5))
      const size=mix(p.size,e.size,f)
      node.scale.set(node.scale.x*size)
      const lift=unit(high/180)
      shadow.scale.set(rig.height*.88*(1-.38*lift)/128,rig.height*.35*(1-.26*lift)/128)
      shadow.alpha=(.78-.48*lift)*(.46+.54*seen)
      const body=rig.root
      body.y=-high/node.scale.y
      body.skew.x=-face*brace*.16
      body.scale.set(1+.095*load+.04*brace,1-.15*load-.075*brace)
      if (high) sheet.sheet.visible=false
      seen+=Math.sign(e.seen-seen)*Math.min(Math.abs(e.seen-seen),dt*3.8)
      body.alpha=(e.kind==='wraith'||e.kind==='phantom')?.84+.16*seen:.32+.68*seen
      veil.visible=seen<1
      if (!veil.visible) return
      if (!veil.children.length) for(let i=0;i<9;i++) {
        const puff=veil.addChild(mark('glow',1))
        puff.tint=i%3?0xffeedb:0x9fcbdc
      }
      const h=rig.height
      for (let i=0;i<9;i++) {
        const u=(clock*(reduce?.09:.49+i*.017)+i*.381+e.id*.17)%1
        const puff=veil.children[i], w=h*(.28+.4*u)
        puff.position.set(h*((i%3-1)*.21+.24*u*u+.065*Math.sin(clock*2+i)),body.y-h*(.09+.93*u))
        puff.setSize(w,h*(.39+.31*u))
        puff.alpha=(1-seen)*.31*Math.sin(Math.PI*u)
      }
    }
    let fist:Container|undefined
    if(e.kind==='zeues') for(const group of rig.root.children[0].children){
      const s=group.children[0]
      if(s instanceof Sprite && s.texture.frame.x===bossFrames.zfist[0] && s.texture.frame.y===bossFrames.zfist[1]) fist=group
    }
    return {fist,split:1,splitX:0,splitY:0,source:0,snared:0,slip:0,node,rig,sheet,drench,drain,stance,veil,get high(){return high},soaked:0,face:(e.x>540?-1:1) as -1|1}
  }
  const walking = new Map<number,ReturnType<typeof walker>>()
  const flights: {rig:YetiSprite; node:Container; e:Enemy; tub:number; age:number; duration:number}[] = []
  const bossKinds=Object.keys(BOSS_IDS) as (keyof typeof BOSS_IDS)[]
  const seated = new Map<number,{id:number; rig:YetiSprite; age:number}>()
  // These two entrances sweep in from beyond the left edge. Ease the
  // inset away through the turn instead of pinning feet to the rail.
  const leftBend=layout.id==='glass'||layout.id==='whirl'
  function bend(x:number){return x+32*unit((120-x)/200)**2}
  function move(prev:GameState,now:GameState,blend:number,dt:number,reduce:boolean,events:GameEvent[]) {
    frozen = now.water.frozen>0
    for (const e of now.enemies) {
      const p = byId(prev.enemies,e.id) ?? e
      let actor = walking.get(e.id)
      if (!actor) {
        actor = walker(e)
        walking.set(e.id,actor)
      }
      const {node,rig,sheet} = actor
      const swapped=Math.hypot(e.x-p.x,e.y-p.y)>130
      const x = swapped?e.x:mix(p.x,e.x,blend), y = swapped?e.y:mix(p.y,e.y,blend)
      if(e.kind==='mini' && !reduce) for(const q of events) if(q.e==='split'&&q.enemy.road===e.road && Math.hypot(q.enemy.x-x,q.enemy.y-y)<145){
        actor.splitX=q.enemy.x-x;actor.splitY=q.enemy.y-y
        actor.source=46+80*(e.id%3)
        actor.split=0
      }
      const entering=leftBend&&e.road===1&&x<120
      place(node,entering?bend(x):Math.max(62,Math.min(1018,x)),y)
      if(actor.split<1){
        const u=actor.split=unit(actor.split+dt/(.35+actor.source*.0013))
        node.x+=actor.splitX*(1-u)+Math.sin(u*Math.PI)*((e.id%3)-1)*52
        node.y+=actor.splitY*(1-u)
        rig.root.rotation=.65*Math.sin(2*u*Math.PI)
      }
      const dx = entering?bend(e.x)-bend(p.x):e.x-p.x, speed = Math.hypot(dx,(e.y-p.y)/GROUND)/STEP
      if (Math.abs(dx)>.01) actor.face = dx<0?-1:1
      actor.stance(p,e,blend,dt,actor.face,reduce)
      rig.root.y-=actor.source*(1-actor.split**2)
      rig.pose(speed>1 && e.held<=0?'walk':'pant',actor.face)
      rig.heat(unit(e.heat/e.max))
      actor.soaked=Math.max(0,actor.soaked-dt)
      const wet=unit(actor.soaked*3)
      rig.root.tint=0xffffff-(Math.round(wet*68)<<16)-(Math.round(wet*40)<<8)-Math.round(wet*18)
      rig.wet(e.wet>0 && sheet.sheet.visible)
      rig.frozen(e.frozen>0)
      // The painted block already has a translucent front. Keep the figure
      // underneath in the sprite batch instead of a mask pass per frozen foe.
      const figure=rig.root.children[0], shell=rig.root.children[2]
      if(e.frozen>0 && shell && figure.mask===shell){
        figure.mask=null
        shell.visible=false
      }
      rig.state?.(e)
      rig.tick(dt,speed)
      if(actor.slip>0) {
        const skid=Math.sin(Math.PI*(actor.slip=Math.max(0,actor.slip-dt*1.8)))
        rig.root.skew.x-=actor.face*.36*skid
        for (const toe of sheet.feet) {toe.x+=skid*29;toe.rotation-=skid*.53}
      }
      if (!actor.high) wade(node,sheet,fords[e.road],dt)
      if(!actor.high)ice?.show(e.id,rig.root,rig.height,node.x,node.y,node.scale.x)
      actor.drain(dt)
    }
    if (last) for (const {id} of last.enemies) if (!byId(now.enemies,id)) {
      const a=walking.get(id)
      if (!a) continue
      a.rig.destroy()
      a.node.destroy({children:true})
      walking.delete(id)
    }
    ice?.end(dt)
    main=lead(main,now.captain,prev.captain,blend,dt)
    if (now.mate) mate=lead(mate,now.mate,prev.mate??now.mate,blend,dt,true)
    else if (mate) { mate.node.destroy({children:true}); mate=undefined }
  }

  function recruit(h:Helper,now:GameState) {
    const rig=(makeHelper(h) as ReturnType<typeof makeHelper>|undefined) ?? parts.makeYeti(now.crew[0]??now.enemies[0]?.yeti??{
      id:h.id,fur:'White',mouth:'Blue Smile',head:'None',eyes:'Normal',face:'Blue',clothes:'None',aura:'None'
    })
    const node=stand(rig.root,h.x,h.y,rig.height), trail=wake(node,rig.height/170)
    const home=towers.get(h.tower)
    const door=home?.display.kind==='bathhouse'?home.muzzle:undefined
    const trip=door?Math.max(.19,Math.min(.86,Math.hypot(h.x-door[0],h.y-door[1])/305)):0
    if (door) home!.tower.fire()
    return {rig,node,trail,display:{...h},trip,age:0,exit:0,door}
  }
  const helpers=new Map<number,ReturnType<typeof recruit>>()
  function attendants(prev:GameState,now:GameState,f:number,dt:number,reduce:boolean) {
    for (const h of now.helpers) {
      const old=helpers.get(h.id)
      if (old && old.display.kind!==h.kind) {
        old.rig.destroy()
        old.node.destroy({children:true})
        helpers.delete(h.id)
      }
      if (!helpers.has(h.id)) helpers.set(h.id,recruit(h,now))
    }
    for (const [id,entry] of helpers) {
      const {node,rig,trail,door,display,trip}=entry
      const h=byId(now.helpers,id)
      let x=display.x,y=display.y,open=1
      if (!h) {
        if (!door || reduce || display.act==='down' || !towers.has(display.tower) || last!.t>now.t || entry.exit>=.52) {
          rig.destroy()
          node.destroy({children:true})
          helpers.delete(id)
          continue
        }
        if (!entry.exit) towers.get(display.tower)!.tower.fire()
        open=1-ease((entry.exit+=dt)/.52)
        display.act='walk'
        display.face=door[0]<x?-1:1
      } else {
        const p=byId(prev.helpers,id)??h
        Object.assign(display,h)
        x=mix(p.x,h.x,f)
        y=mix(p.y,h.y,f)
        if (p.act==='down' && h.act!=='down' && door && Math.hypot(x-door[0],y-door[1])<55) entry.age=0
        entry.age+=dt
        if (trip && !reduce && h.act==='walk') open=ease(entry.age/trip)
      }
      if (door && open<1) {
        x=mix(door[0],x,open)
        y=mix(door[1],y,open)
      }
      const speed=dt?Math.min(720,Math.hypot(x-node.x,(y-node.y)/GROUND)/dt):0
      place(node,x,y)
      node.alpha=unit(open*5)
      if (open<1) node.zIndex=Math.max(y,(towers.get(display.tower)?.node.y??y)+1)
      if ('update' in rig) rig.update(display,dt,speed)
      else {
        rig.pose(display.act==='down'?'tub':display.act==='walk'?'walk':'operate',display.face)
        rig.root.scale.set(120/rig.height)
        rig.tick(dt,speed)
      }
      wade(node,trail,every,dt)
    }
  }

  function launch(e:Enemy,tub:number,volley=false) {
    const {node,rig,sheet:trail,veil} = walking.get(e.id) ?? walker(e)
    walking.delete(e.id)
    sky.addChild(node)
    trail.sheet.visible = false
    trail.runoff.visible=veil.visible=false
    rig.root.alpha=1
    rig.root.scale.set(1)
    rig.root.skew.x=0
    rig.root.tint=0xffffff
    node.children[0].visible = false
    rig.heat(0)
    rig.frozen(false)
    rig.wet(false)
    const [x,y] = tub<0 ? layout.well : layout.tubs[tub]
    rig.pose('cooled',x<e.x?-1:1)
    flights.push({node,rig,e,tub,age:0,duration:volley?.31:tub<0?.4:.64+Math.min(.48,Math.hypot(x-e.x,y-e.y)/2600)})
  }
  function land(now:GameState,dt:number,reduce:boolean) {
    for (let i=flights.length-1;i>=0;i--) {
      const a = flights[i], {node,rig,e,tub} = a
      const [x,y] = tub<0 ? layout.well : layout.tubs[tub]
      const t = unit((a.age+=dt)/a.duration), u = unit((t-.13)/.87)
      const lift = reduce?0:4*u*(1-u), squash = .24*Math.sin(Math.PI*unit(t/.13))
      node.position.set(mix(e.x,x,u),mix(e.y,y+(tub<0?-31:seatY),u)-lift*(tub<0?60:Math.min(290,y*.5)))
      const size = mix(depth(e.y),tub<0?.14:depth(y)*89/rig.height,u)
      node.scale.set(size*(1+squash-.09*lift),size*(1-squash+.12*lift))
      node.rotation = reduce?0:Math.sign(x-e.x)*.32*Math.sin(2*Math.PI*u)
      rig.root.y*=1-unit(dt*9)
      rig.tick(dt,0)
      if (t===1) {
        splash(x,y+(tub<0?0:seatY+6))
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
      let throwAt=-1, face:1|-1=1
      for(const shot of now.shots) if(shot.kind==='cube') {
        const q=shot as typeof shot & {from?:Pt;left?:number}
        if(q.from && q.from[0]===layout.tubs[tub][0] && q.from[1]===layout.tubs[tub][1]){
          throwAt=1-(q.left??1)
          face=shot.tx>q.from[0]?1:-1
        }
      }
      if (!entry) {
        const kind=target.yeti.one?bossKinds.find(k=>BOSS_IDS[k]===target.yeti.id):undefined
        const rig = parts.makeYeti(target.yeti,kind)
        rig.heat(0)
        const node=tubs[tub]
        node.addChildAt(rig.root,node.children.length-(jade.length?1:0))
        rig.root.scale.set(91/rig.height)
        rig.pose('tub',layout.tubs[tub][0]>540?-1:1)
        entry = {rig,id:target.yeti.id,age:last?0:1}
        seated.set(tub,entry)
      }
      entry.rig.root.y=seatY
      if (entry.age<.35) {
        const u = unit((entry.age+=dt)/.35)
        const dip = Math.sin(u*Math.PI*2)*(1-u)**2
        entry.rig.root.y = seatY+24*dip
        entry.rig.root.scale.set(91/entry.rig.height*(1+dip*.21),91/entry.rig.height*(1-dip*.27))
      }
      const stand=throwAt>.29 && throwAt<.78
      entry.rig.pose(stand?'cheer':'tub',stand?face:layout.tubs[tub][0]>540?-1:1)
      if (throwAt>=0) entry.rig.root.y=seatY+19*ease((throwAt-.29)/.12)*(1-ease((throwAt-.64)/.14))
      entry.rig.tick(dt,0)
    }
  }

  let inset: {node:Container; rig:YetiSprite; age:number} | undefined
  function entrance(enemy:Enemy) {
    inset?.rig.destroy()
    inset?.node.destroy({children:true})
    const node = portrait.addChild(new Container())
    node.addChild(mark('frame',298,248)).position.set(135,111)
    const rig = figure(enemy)
    node.addChild(rig.root)
    const tall=rig.height>430, h=tall?290:190
    rig.root.position.set(135,18+h)
    rig.root.scale.set(h/rig.height)
    if(tall){
      rig.root.mask=node.addChild(new Graphics().rect(10,10,250,201).fill(0xffffff))
      // The sluices on his belt are below the head-and-shoulders crop.
      for(const part of rig.root.children[0].children) if(part instanceof Graphics) part.renderable=false
    }
    rig.state?.(enemy)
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
    clock += reduce?dt*.25:dt
    drainWell(now,events,dt)
    machines(prev,now,events,blend,dt,reduce)
    barriers(now)
    for (const e of events) {
      if (e.e==='cooled') {
        const at=layout.tubs[e.tub]
        let volley=false
        for (const q of now.shots) if(q.kind==='cube' && Math.hypot(q.x-at[0],q.y-at[1])<90) volley=true
        launch(e.enemy,e.tub,volley)
      }
      if (e.e==='leak') launch(e.enemy,-1)
      if (e.e==='boss') entrance(e.enemy)
    }
    move(prev,now,blend,dt,reduce,events)
    attendants(prev,now,blend,dt,reduce)
    land(now,dt,reduce)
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
    ice?.destroy()
    for (const h of helpers.values()) h.rig.destroy()
    for (const {rig} of [...walking.values(),...seated.values(),...flights]) rig.destroy()
    inset?.rig.destroy()
    for (const {tower,crew} of towers.values()) { tower.destroy(); crew?.destroy() }
  }
  return {root,sky,portrait,spots:layout.spots,drops,towers,helpers,walking,get hero(){return main.node},get mate(){return mate?.node},frame,destroy}
}
