import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import { CELLS, GROUND, STEP, type Captain, type Helper, type Enemy, type GameEvent, type GameState, type Layout, type Pt, type Tower, type Traits } from '../../shared/seam.ts'
import { WORLD, far } from './wide.ts'
import type { CaptainSprite, MakeCaptain, MakeYeti, UiMaker, YetiSprite } from '../parts.ts'
import { BOSS_IDS, bossOf, nth } from '../../shared/book.ts'
import { ENEMIES } from '../../sim/data.ts'
import { makeHelper } from '../yeti/helpers.ts'
import { ease, pulse } from '../yeti/spring.ts'
import type { StageTower, makeProps } from '../towers/index.ts'
import type { streams } from '../water/index.ts'
import { brush, mark, textures } from '../fx/art.ts'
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
  makeProps:typeof makeProps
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

export function actors(layout:Layout, parts:Parts, water:ReturnType<typeof streams>, splash:(x:number,y:number,size?:number)=>void) {
  const root = new Container({sortableChildren:true}), sky = new Container()
  const ice=layout.id==='glass'?throughIce(sky,layout):undefined
  let intro=5
  const beads=brush(sky,48)
  // Upright, a road's ends are its top and bottom. Lying down, it wanders between them.
  const heights = layout.roads.flatMap(r=>WORLD.wide?r:[r[0],r[r.length-1]]).map(p=>p[1])
  const top = Math.min(...heights), bottom = Math.max(...heights)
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
  const left=layout.valves.map(({to})=>{
    const [a,b]=to.map(i=>layout.channels[i][Math.min(4,layout.channels[i].length-1)][0])
    return to[a<b?0:1]
  })
  const turn=(i:number,bed:number)=>left[i]===bed?0:1

  const spray:Sprite[]=[]
  function hydraulic(body:Container,pt:[number,number],name:'fall'|'ladle',width:number) {
    stand(body,...pt,width)
    const url='art/towers/fx/'+name+'.webp'
    if (!Assets.cache.has(url)) return
    const source=Assets.get<Texture>(url).source
    for (const s of body.children) if (s instanceof Sprite && (s.texture.source===source || s.texture===textures.waterline)) spray.push(s)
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
    const {levels,gate}=water.pieces[bed], end=Math.min(CELLS-1,Math.floor(gate*CELLS))
    const first=Math.max(0,end-8)
    return (closed:boolean,ready:number)=>{
      let load=0
      for(let j=first;j<=end;j++)load+=Math.max(0,levels[j]-1)
      set.setWeir(side,closed,unit(load/(2*(end-first+1))),levels[end],ready)
    }
  })
  // Cork supplies the base of a moving tub. Later plans mark the surface.
  const drawn=WORLD.wide||layout.id==='cork'
  const seat=drawn?-32:-4
  let seatY=seat
  const tubs = layout.tubs.map(pt=>{
    if(drawn)return stand(props.tub(),...pt,137)
    const node=root.addChild(new Container())
    place(node,...pt)
    return node
  })
  const cedar=drawn?tubs.map(node=>node.children[1]):[]
  const baths = tubs.map((node,i)=>bath(node,i,!WORLD.wide&&layout.tubs[i][1]>750))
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
        const row=['cork','glass','baths','drydock','cistern','whirl','cascade','dam'].indexOf(drawn?'cork':layout.id)
        tubs.forEach((node,i)=>{
          for(let front=0;front<2;front++){
            const frame=new Rectangle(i*148,row*240+front*120,148,120)
            const sprite=new Sprite(new Texture({source,frame}))
            sprite.anchor.set(.5,50/120)
            sprite.y=drawn?seat:0
            if(!drawn)sprite.scale.set(1/node.scale.x)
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
  const [dx,dy,width,height,tilt]=WORLD.wide?{
    cork:[10,-40,131,51,.098], glass:[-5,4,164,73,.145], baths:[0,7,141,66,.004],
    drydock:[3,2,172,50,.17], cistern:[1,4,172,94,0], whirl:[8,6,172,76,.133],
    cascade:[6,-8,168,69,.013], dam:[1,3,192,68,0]
  }[layout.id]:{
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
      cork.position.set(layout.well[0]+(WORLD.wide?12:0)*loss,layout.well[1]+(WORLD.wide?-38:5)*loss)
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
  const towers = new Map<number,{rime:number; node:Container; tower:StageTower; festival?:ReturnType<typeof bunting>; display:Tower; muzzle:Pt; crew?:YetiSprite; id?:number; climb:number; sale:number; leaving?:YetiSprite; exit:number}>()
  function climb(rig:YetiSprite,deck:Pt,u:number,off:boolean,dt:number){
    const side=deck[0]<0?-1:1, stride=Math.sin(2*Math.PI*u)
    const v=off?1-u:u, arc=Math.sin(Math.PI*v)
    rig.root.position.set(deck[0]+side*(44*(1-ease(v))+6*arc),mix(19,deck[1],v)-23*arc-7*Math.abs(stride))
    rig.root.rotation=side*(off?-.17:.19)*arc
    rig.root.skew.x=.08*stride
    rig.root.alpha=unit(v*4)
    rig.pose('walk',side===(off?1:-1)?1:-1)
    rig.tick(dt,142)
  }
  function machines(prev:GameState,now:GameState,events:GameEvent[],blend:number,dt:number,reduce:boolean) {
    // Smooth a 30 Hz turn, but never signal ready one simulation step early.
    const lag=(1-blend)*STEP
    for (let i=0;i<valves.length;i++) {
      const v=now.valves[i]
      valves[i].turnValve(turn(i,v.to),v.ready>0?Math.min(3,v.ready+lag):0)
    }
    for(const e of events) if(e.e==='bolt' && !reduce) spins[e.valve]=1
    for(let i=0;i<rotors.length;i++) if(spins[i] && rotors[i]){
      spins[i]=unit(spins[i]-dt*1.38)
      rotors[i].rotation=-Math.PI*2*spins[i]**2
    }
    for (let i=0;i<weirs.length;i++) {
      const w=now.weirs[i]
      weirs[i](w.closed,w.ready>0?Math.min(1.2,w.ready+lag):0)
    }
    for (const jet of spray) jet.visible=intro>=1.26 && now.water.frozen<=0
    if(layout.id==='cork') jam.frame(now,dt,intro)
    cork.visible=layout.id==='cork' && jam.root.visible
    if(now.shell.title && rotors[0])rotors[0].rotation=4*Math.PI*ease((intro-1.24)/.91)
    const wind=42+13*Math.sin(clock*.61)+6*Math.sin(clock*1.19)
    dressBaths(now.shell.save.wearing.includes('jadeTubs'))
    for (let i=0;i<baths.length;i++) {
      const tub=layout.tubs[i]
      const delay=(WORLD.wide?WORLD.w-tub[0]:tub[1])/1700
      baths[i](clock,wind,unit((intro-.91-delay)*3),now.shell.title)
    }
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
      node.visible=!water.pieces[d.bed].under(node.x)
      if(d.kind==='vinyl'){
        const body=node.children[1]
        if(!now.water.frozen && !reduce) body.children[0].rotation+=dt*(1.6+.68*Math.cos(clock*2.7))
        body.scale.y=.64+.08*Math.sin(clock*3.2+d.id)
      }
      node.children[1].y = now.water.frozen>0?0:-3+4*Math.sin(clock*3.2+d.id)
    }
    for(const [id,entry] of towers){
      if(byId(now.towers,id))continue
      if(!reduce && !entry.sale && events.some(e=>e.e==='sell'&&e.tower===id)) {
        entry.tower.fit('sell')
        entry.sale=.26
      }
      if(!reduce && (entry.sale-=dt)>0){
        entry.tower.update(entry.display,dt)
        if(entry.crew)climb(entry.crew,entry.tower.deck,unit((.26-entry.sale)/.19),true,dt)
        continue
      }
      entry.tower.destroy()
      entry.crew?.destroy()
      entry.leaving?.destroy()
      entry.node.destroy({children:true})
      towers.delete(id)
    }
    const festival=now.shell.save.wearing.includes('festivalDecks')
    for (const t of now.towers) {
      let entry = towers.get(t.id)
      if (!entry) {
        const tower = parts.makeTower(t)
        if(!reduce && events.some(e=>e.e==='build'&&e.tower===t.id))tower.fit('build')
        entry = {rime:0,climb:1,exit:1,sale:0,tower,muzzle:[0,0],display:{...t},node:stand(tower.root,t.x,t.y,198)}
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
        entry.leaving?.destroy()
        entry.leaving=entry.crew
        entry.exit=0
        entry.climb=events.some(e=>e.e==='slot'&&e.tower===t.id)?0:1
        entry.crew = t.yeti ? parts.makeYeti(t.yeti) : undefined
        entry.id = t.yeti?.id
        if (entry.crew) {
          node.addChild(entry.crew.root)
          entry.crew.root.scale.set(86/entry.crew.height)
        }
      }
      if(entry.leaving){
        entry.exit=reduce?1:unit(entry.exit+dt/.23)
        if(entry.exit<1)climb(entry.leaving,tower.deck,entry.exit,true,dt)
        else { entry.leaving.destroy();entry.leaving=undefined }
      }
      if (entry.crew) {
        entry.climb=reduce?1:unit(entry.climb+dt/.26)
        if(entry.climb<1){
          climb(entry.crew,tower.deck,entry.climb,false,dt)
          continue
        }
        entry.crew.root.rotation=entry.crew.root.skew.x=0
        entry.crew.root.alpha=1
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
  function leader(h:Captain, friend:boolean,kind=h.kind) {
    const captain:CaptainSprite=parts.makeCaptain(kind)
    const node=stand(captain.root,h.x,h.y,164), trail=wake(node)
    if (friend) node.addChild(mark('scarf',182,44)).position.set(4,5)
    return {node,trail,captain,kind}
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
    const home=layout.id==='cork'?unit(1-(WORLD.wide?Math.hypot(x-1550,y-605):Math.hypot(x-470,y-850))/185):0
    const ledge=home*home*(3-2*home)
    place(node,x+(WORLD.wide?60:-88)*ledge,y+(WORLD.wide?-25:13)*ledge)
    captain.act(h.act,h.act===b.act?mix(b.at,h.at,blend):h.at,h.face)
    captain.tick(dt)
    wade(node,trail,every,dt)
    return actor
  }
  // Lofi keeps watch at the spring. A single visitor walks in from the
  // bathhouse, ducks under the lip and leaves before the next one comes.
  const plank=root.addChild(mark('cedar',204,76))
  plank.position.set(layout.well[0]-166,layout.well[1]+14)
  plank.zIndex=layout.well[1]+6
  let nextAct=5, action=0, nextGuest=6, guest:YetiSprite|undefined, tub=0
  function watch(h:Captain,dt:number,reduce:boolean) {
    if(main?.kind!=='lofi') {
      main?.node.destroy({children:true})
      main=leader(h,false,'lofi')
    }
    const [x,y]=layout.well
    const {node,captain,trail}=main
    trail.sheet.visible=false
    if(clock>nextAct+1.45){
      nextAct=clock+2.4+3*Math.random()
      action=(action+1+Math.floor(2*Math.random()))%3
    }
    const t=reduce?-1:clock-nextAct
    const dip=action===0?pulse(t,0,.49,.71,1.27):0
    const glance=action===1?pulse(t,0,.26,1,1.43):0
    const shake=action===2?pulse(t,.18,.34,.61,.88):0
    const wind=pulse(intro,.05,.48,.54,.69)
    const knock=pulse(intro,.55,.69,.74,1.09)
    place(node,x-163+11*knock+15*dip,y+9+10*dip)
    node.zIndex=y+10
    node.rotation=.13*dip-.07*wind+.06*knock
    captain.title?.(wind,knock,glance,shake*Math.sin(28*t)*.61)
    captain.tick(dt)
    if(shake)for(let i=0;i<7;i++){
      const u=unit((t-.22-i*.044)/.47)
      beads('snow',node.x+(i%2?1:-1)*(38+97*u),node.y-144+119*u*u-46*Math.sin(Math.PI*u),23,21,u*4,Math.sin(Math.PI*u))
    }
    if(reduce || clock<nextGuest)return
    if(!guest) {
      guest=parts.makeYeti(nth(16))
      guest.heat(0)
      root.addChild(guest.root)
    }
    const age=clock-nextGuest, a=guest.root
    if (age>=9) {
      a.visible=false
      tub=(tub+1)%3
      nextGuest=clock+3+Math.random()*7
      return
    }
    const [tx,ty]=layout.tubs[tub], side=WORLD.wide?-1:1
    const u=ease(age/2.15), hop=unit((age-1.8)/.54), land=Math.sin(Math.PI*unit((age-2.34)/.28))
    a.visible=true
    a.position.set(tx-side*216*(1-u),ty-32*hop-48*Math.sin(Math.PI*hop)+14*land+57*ease(age-8))
    a.zIndex=ty+1
    a.alpha=unit(age*3)*unit((9-age)*2)
    a.scale.set((96-14*land)/guest.height*depth(ty))
    guest.pose(age<1.83?'walk':age<2.34?'cooled':'tub',side)
    guest.tick(dt,125)
    if(age>=2.34 && age-dt<2.34)splash(tx,ty-27,108)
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
  // Prepare the road rig during the quiet approach.
  let waiting: {kind: keyof typeof BOSS_IDS; rigs:YetiSprite[]}|undefined
  function figure(e:Enemy){
    if(e.kind===waiting?.kind && waiting.rigs.length){
      const rig=waiting.rigs.pop()!
      if(!waiting.rigs.length)waiting=undefined
      return rig
    }
    return e.kind==='volcanic'?parts.makeVolcanic(e.yeti):parts.makeYeti(e.yeti,e.kind)
  }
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
      body.skew.y=0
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
    return {kind:e.kind,fist,shake:1,swept:false,roll:1,spin:1,split:1,splitX:0,splitY:0,source:0,snared:0,slip:0,node,rig,sheet,drench,drain,stance,veil,get high(){return high},soaked:0,face:(e.x>540?-1:1) as -1|1}
  }
  const walking = new Map<number,ReturnType<typeof walker>>()
  const flights: {rig:YetiSprite; node:Container; e:Enemy; tub:number; age:number; duration:number}[] = []
  function greet(actor:ReturnType<typeof walker>,u:number) {
    const {kind,rig,face}=actor, body=rig.root
    const lift=pulse(u,.12,.38,.43,.68), brace=pulse(u,0,.11,.14,.28)
    const land=pulse(u,.54,.68,.7,.91)
    switch(kind){
      case 'glider': body.y-=69*lift;body.skew.y=.23*Math.sin(u*6.28);break
      case 'wraith': case 'phantom':body.alpha*=1-.72*lift;break
      case 'sprinter': case 'mini': case 'cinder': case 'skater':
        body.skew.x+=face*(.17*brace-.38*lift)
        body.y-=21*Math.sin(Math.PI*u*3)**2
        break
      case 'stack': case 'mirror':case 'boulder':
        body.skew.x+=.26*lift*Math.sin(13*u)
        break
      case 'medic': case 'sponge': case 'boilover': case 'furnace': case 'blower':
        body.scale.set(body.scale.x*(1+.22*lift),body.scale.y*(1-.12*brace+.13*lift))
        body.skew.x-=.19*face*land
        break
      default:
        body.scale.y*=1-.16*(brace+land)+.11*lift
        body.y-=(kind==='walker'?43:19)*lift
        body.skew.x+=face*.13*(brace-lift)
    }
  }
  const bossKinds=Object.keys(BOSS_IDS) as (keyof typeof BOSS_IDS)[]
  const seated = new Map<number,{id:number; rig:YetiSprite; age:number}>()
  const seats=tubs.map(()=>({cheer:2,flinch:1,landed:false,arrival:undefined as YetiSprite|undefined}))
  // These two entrances sweep in from beyond the left edge. Ease the
  // inset away through the turn instead of pinning feet to the rail.
  const leftBend=!WORLD.wide&&(layout.id==='glass'||layout.id==='whirl')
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
      place(node,entering?bend(x):WORLD.wide?x:Math.max(62,Math.min(1018,x)),y)
      if(actor.split<1){
        const u=actor.split=unit(actor.split+dt/(.35+actor.source*.0013))
        node.x+=actor.splitX*(1-u)+Math.sin(u*Math.PI)*((e.id%3)-1)*52
        node.y+=actor.splitY*(1-u)
        rig.root.rotation=.65*Math.sin(2*u*Math.PI)
      }
      const dx = entering?bend(e.x)-bend(p.x):e.x-p.x, speed = far(dx,e.y-p.y)/STEP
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
      // Only a downhill shove in fresh flood water lifts both feet off the road.
      if(e.wet<2.8)actor.swept=false
      if(!reduce && !swapped && e.pos<p.pos && e.wet>2.96 && !actor.swept && !e.boss && !e.frozen && actor.roll===1){
        actor.swept=true
        actor.roll=0
        actor.spin=actor.face
        actor.drench(actor.face)
        if(now.enemies.some(other=>other!==e && other.wet>2.8 && far(other.x-x,other.y-y)<190))splash(x,y-28,189)
      }
      if(actor.roll<1){
        const u=actor.roll=reduce?1:unit(actor.roll+dt/.55), a=actor.spin*2*Math.PI*ease(u)
        const h=rig.height*.43
        rig.root.rotation=a
        rig.root.x=-h*Math.sin(a)
        rig.root.y-=h*(1-Math.cos(a))+32*Math.sin(Math.PI*u)
        if(u===1)splash(node.x,node.y)
      }
      if(!reduce && !e.boss && e.wet>0 && p.wet<=0 && actor.shake===1)actor.shake=0
      if(actor.shake<1){
        const u=actor.shake=reduce||actor.roll<1||e.frozen||e.stun?1:unit(actor.shake+dt/.62)
        const twist=Math.sin(34*u)*Math.sin(Math.PI*unit((u-.2)/.73))
        rig.root.skew.x+=.18*twist
        rig.root.skew.y=-.09*twist
        for(let j=0;j<5;j++){
          const v=(u-.29-j*.073)/.41
          if(v<0||v>=1)continue
          const dir=j%2?1:-1
          beads('drop',node.x+dir*(32+94*v),node.y-(rig.height*.61+42*v-93*v*v)*node.scale.y,10,17,dir*(1+2*v),1-v*v)
        }
      }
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
    plank.visible=now.shell.title && layout.id==='cork'
    if(guest && (!now.shell.title || reduce))guest.root.visible=false
    if(now.shell.title && layout.id==='cork')watch(now.captain,dt,reduce)
    else {
      if(main)main.node.rotation=0
      main=lead(main,now.captain,prev.captain,blend,dt)
    }
    ice?.end(dt)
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
      const speed=dt?Math.min(720,far(x-node.x,y-node.y)/dt):0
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
    rig.root.x=rig.root.rotation=0
    rig.root.scale.set(1)
    rig.root.skew.set(0,0)
    rig.root.tint=0xffffff
    node.children[0].visible = false
    rig.heat(0)
    rig.frozen(false)
    rig.wet(false)
    const [x,y] = tub<0 ? layout.well : layout.tubs[tub]
    rig.pose('cooled',x<e.x?-1:1)
    flights.push({node,rig,e,tub,age:0,duration:volley?.31:tub<0?.36:.45+Math.min(.23,Math.hypot(x-e.x,y-e.y)/6000)})
  }
  let lookout=0, arrivalX=0
  function land(now:GameState,dt:number,reduce:boolean) {
    for (let i=flights.length-1;i>=0;i--) {
      const a = flights[i], {node,rig,e,tub} = a
      const [x,y] = tub<0 ? layout.well : layout.tubs[tub]
      const t = reduce?1:unit((a.age+=dt)/a.duration), u = unit((t-.13)/.87)
      const lift = reduce?0:4*u*(1-u), squash = .24*Math.sin(Math.PI*unit(t/.13))
      const end=y+(tub<0?-31:seatY)
      // A tub uphill still needs a descending leg. The high point stays just
      // above its lip, even when the flight began at the bottom of the screen.
      const height=tub<0?60:Math.min(190,y*.3)+Math.abs(e.y-end)*.35
      const skid=tub<0||reduce?0:ease((u-.65)/.35)
      const side=Math.sign(x-e.x)
      node.position.set(mix(e.x,x,u)+side*39*Math.sin(Math.PI*skid),mix(e.y,end,u)-lift*height)
      if(skid>0 && skid<1)beads('wake',node.x-32*side,node.y,138,39,-.12*side,Math.sin(Math.PI*skid))
      const size = mix(depth(e.y),tub<0?.14:depth(y)*89/rig.height,u)
      node.scale.set(size*(1+squash-.09*lift),size*(1-squash+.12*lift))
      node.rotation = reduce?0:side*(.32*Math.sin(2*Math.PI*u)-.39*Math.sin(Math.PI*skid))
      rig.root.y*=1-unit(dt*9)
      rig.tick(dt,0)
      if (t===1) {
        if(!reduce)splash(x,y+(tub<0?0:seatY+6),e.boss?201:104)
        if(tub>=0)seats[tub].landed=true
        if((e.kind==='walker'||e.boss) && !seated.has(tub) && now.soaking.some(s=>s.tub===tub&&s.yeti.id===e.yeti.id)){
          rig.root.removeFromParent()
          seats[tub].arrival=rig
        }else rig.destroy()
        node.destroy({children:true})
        flights.splice(i,1)
      }
    }
    for (let tub=0;tub<tubs.length;tub++) {
      const seat=seats[tub]
      const landed=seat.landed
      seat.landed=false
      seat.cheer+=dt
      seat.flinch+=dt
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
        const rig = seat.arrival??parts.makeYeti(target.yeti,kind)
        seat.arrival=undefined
        rig.heat(0)
        const node=tubs[tub]
        node.addChildAt(rig.root,node.children.length-(jade.length?1:0))
        rig.root.scale.set(91/rig.height)
        rig.pose('tub',layout.tubs[tub][0]>WORLD.w/2?-1:1)
        entry = {rig,id:target.yeti.id,age:landed?0:2}
        seated.set(tub,entry)
      }
      const {rig}=entry, body=rig.root, size=91/rig.height
      const age=entry.age=reduce?2:entry.age+dt
      const dip=Math.sin(Math.PI*unit(age/.17))-.33*Math.sin(Math.PI*unit((age-.17)/.22))
      const sigh=ease((age-.36)/.25)-ease((age-.61)/.83)
      const flinch=reduce||seat.flinch>=.26?0:Math.sin(Math.PI*unit(seat.flinch/.26))
      const stand=throwAt>.29 && throwAt<.78
      const cheer=!reduce && !flinch && seat.cheer>0 && seat.cheer<.74 && age>.35
      const looking=lookout>clock && !reduce
      const side=layout.tubs[tub][0]>(looking?arrivalX:WORLD.w/2)?-1:1
      rig.pose(stand||cheer?'cheer':'tub',stand?face:side)
      const leap=cheer?Math.sin(Math.PI*seat.cheer/.74):0
      body.y=seatY-(looking?15:0)+17*dip-8*sigh+12*flinch+(cheer?18-14*leap:0)
      body.rotation=side*(.19*flinch-.08*sigh+.12*leap)
      body.scale.set(size*(1+.16*dip+.08*sigh),size*(1-.25*dip-.16*flinch+.07*sigh))
      if (throwAt>=0) body.y+=19*ease((throwAt-.29)/.12)*(1-ease((throwAt-.64)/.14))
      entry.rig.tick(dt,0)
    }
  }

  function frame(prev:GameState,now:GameState,events:GameEvent[],blend:number,dt:number,reduce:boolean,opening=5) {
    intro=opening
    if (last && last.t>now.t) {
      for (const {node,rig} of flights) {rig.destroy(); node.destroy({children:true})}
      flights.length = 0
    }
    if(!reduce && last && last.t<=now.t){
      const cheer=seated.size>=3 && events.some(e=>e.e==='won'||(e.e==='cooled'&&e.enemy.boss))
      const flinch=now.lives<last.lives
      if(cheer||flinch)for(const [i,bather] of seated){
        const seat=seats[i]
        if(cheer)seat.cheer=-.04-(i*.382%1)*.48-bather.id%4*.014
        if(flinch)seat.flinch=-.02*(i%5)
      }
    }else for(const s of seats){s.cheer=2;s.flinch=1}
    if(now.phase==='calm' && last?.phase!=='calm'){
      const kind=bossKinds.find(k=>now.coming.some(way=>way.includes(k)))
      if(kind && waiting?.kind!==kind){
        for(const rig of waiting?.rigs??[])rig.destroy()
        waiting={kind,rigs:[]}
      }
    }
    if(waiting && waiting.rigs.length<1 && now.phase==='calm'){
      const {kind}=waiting
      waiting.rigs.push(parts.makeYeti(bossOf(kind),kind))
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
      if (e.e==='boss') {lookout=clock+1.15;arrivalX=e.enemy.x}
    }
    move(prev,now,blend,dt,reduce,events)
    attendants(prev,now,blend,dt,reduce)
    land(now,dt,reduce)
    beads.end()
    last = now
  }
  function destroy() {
    ice?.destroy()
    for(const rig of waiting?.rigs??[])rig.destroy()
    for (const h of helpers.values()) h.rig.destroy()
    for (const {rig} of [...walking.values(),...seated.values(),...flights]) rig.destroy()
    guest?.destroy()
    for (const {tower,crew,leaving} of towers.values()) { tower.destroy(); crew?.destroy(); leaving?.destroy() }
  }
  return {root,sky,greet,spots:layout.spots,drops,towers,helpers,walking,get hero(){return main.node},get mate(){return mate?.node},frame,destroy}
}
