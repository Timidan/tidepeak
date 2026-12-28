import { Container, Graphics } from 'pixi.js'
import { CELLS, GROUND, STEP, type Enemy, type GameEvent, type GameState, type Layout, type Pt, type Tower, type Traits } from '../../shared/seam.ts'
import type { LofiSprite, MakeYeti, Props, TowerSprite, UiMaker, YetiSprite } from '../parts.ts'
import type { streams } from '../water/index.ts'
import { mark } from '../fx/art.ts'
import { mix, unit } from './path.ts'

export interface Parts {
  makeLofi(): LofiSprite
  makeYeti: MakeYeti
  makeVolcanic(t:Traits): YetiSprite
  makeTower(t:Tower): TowerSprite
  makeProps(): Props
  Ui: UiMaker
}

export function actors(layout:Layout, parts:Parts, water:ReturnType<typeof streams>, splash:(pt:Pt)=>void) {
  const root = new Container({sortableChildren:true}), sky = new Container()
  const depth = (y:number) => mix(...layout.depth,unit((y-510)/1820))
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
  const lofi = parts.makeLofi(), hero = stand(lofi.root,0,0,164)
  const valve = stand(props.valve(0,0),...layout.valve,154)
  const gates = layout.weirs.map((pt,i)=>stand(props.weir(i?1:0),...pt,130))
  const tubs = layout.tubs.map(pt=>stand(props.tub(),...pt,137))
  const cork = stand(props.cork(0),...layout.well,160)
  let last: GameState | undefined, clock = 0
  const dams = new Map<string,Container>()
  function barriers(now:GameState) {
    const seen = new Set<string>()
    for (const p of [...now.portable,...now.plugs]) {
      const lava = now.plugs.includes(p)
      const key = [p.side,p.cell,lava].join('-')
      seen.add(key)
      let node = dams.get(key)
      if (!node) {
        const at = water.pieces[p.side].route.at((p.cell+.5)/CELLS)
        if (lava) {
          const crust = new Container()
          const glow = crust.addChild(mark('glow',152,90))
          glow.tint = 0xff5f13
          const rock = crust.addChild(mark('ice',122,110))
          rock.tint = 0xc24e23
          node = stand(crust,...at,134)
        } else {
          const gate = parts.makeProps()
          node = stand(gate.weir(p.side),...at,129)
          gate.setWeir(p.side,true)
        }
        dams.set(key,node)
      }
      node.alpha = p.left<1?.72+.28*Math.sin(clock*15):1
    }
    for (const [key,node] of dams) if (!seen.has(key)) {
      node.destroy({children:true})
      dams.delete(key)
    }
  }
  const drops = new Map<number,Container>()
  const towers = new Map<number,{node:Container; tower:TowerSprite; crew?:YetiSprite; id?:number}>()
  function machines(prev:GameState,now:GameState,blend:number,dt:number) {
    if (last?.valve!==now.valve) props.turnValve(now.valve)
    valve.alpha = now.valveReady>0?.83:1
    for (const side of [0,1] as const) {
      if (last?.weirs[side]!==now.weirs[side]) props.setWeir(side,now.weirs[side])
      gates[side].alpha = now.weirReady[side]>0?.84:1
    }
    if (last?.cork!==now.cork) {
      const next = props.cork(now.cork)
      if (cork.children[1]!==next) {
        cork.children[1].destroy({children:true})
        cork.addChild(next)
      }
    }
    for (const [id,node] of drops) if (!now.drops.some(d=>d.id===id)) {
      node.destroy({children:true})
      drops.delete(id)
    }
    for (const d of now.drops) {
      const p = prev.drops.find(a=>a.id===d.id) ?? d
      let node = drops.get(d.id)
      if (!node) {
        node = stand(props.drop(),d.x,d.y,82)
        drops.set(d.id,node)
      }
      place(node,mix(p.x,d.x,blend),mix(p.y,d.y,blend))
      node.children[1].y = -9+8*Math.sin(clock*4+d.id)
    }
    for (const [id,entry] of towers) if (!now.towers.some(t=>t.id===id)) {
      entry.tower.destroy()
      entry.crew?.destroy()
      entry.node.destroy({children:true})
      towers.delete(id)
    }
    for (const t of now.towers) {
      let entry = towers.get(t.id)
      if (!entry) {
        const tower = parts.makeTower(t)
        entry = {tower,node:stand(tower.root,t.x,t.y,198)}
        towers.set(t.id,entry)
      }
      const {tower,node} = entry
      const p = prev.towers.find(a=>a.id===t.id) ?? t
      const turn = t.aim-p.aim
      tower.update({...t,aim:p.aim+blend*Math.atan2(Math.sin(turn),Math.cos(turn)),power:mix(p.power,t.power,blend)},dt)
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

  function walker(e:Enemy) {
    const rig = e.kind==='volcanic' ? parts.makeVolcanic(e.yeti) : parts.makeYeti(e.yeti,e.kind)
    const node = stand(rig.root,e.x,e.y,rig.height*.88)
    const sheet = node.addChild(mark('splash',108,32))
    sheet.anchor.y = .78
    sheet.visible = false
    return {node,rig,sheet,face:(e.side?-1:1) as -1|1}
  }
  const walking = new Map<number,ReturnType<typeof walker>>()
  const flights: {rig:YetiSprite; node:Container; e:Enemy; tub:number; age:number; duration:number}[] = []
  const seated = new Map<number,{id:number; rig:YetiSprite}>()
  function move(prev:GameState,now:GameState,blend:number,dt:number) {
    for (const e of now.enemies) {
      const p = prev.enemies.find(a=>a.id===e.id) ?? e
      let actor = walking.get(e.id)
      if (!actor) {
        actor = walker(e)
        walking.set(e.id,actor)
      }
      const {node,rig,sheet} = actor
      const x = mix(p.x,e.x,blend), y = mix(p.y,e.y,blend)
      place(node,x,y)
      const dx = e.x-p.x, speed = Math.hypot(dx,e.y-p.y)/STEP
      if (Math.abs(dx)>.01) actor.face = dx<0?-1:1
      rig.pose(speed>1?'walk':'pant',actor.face)
      rig.heat(unit(e.heat/e.max))
      rig.wet(e.wet>0)
      rig.frozen(e.frozen>0)
      rig.tick(dt,speed)
      const {route,levels} = water.pieces[e.side]
      const {distance,f} = route.nearest(x,y)
      const h = levels[Math.min(levels.length-1,Math.floor(f*levels.length))]
      sheet.visible = distance<48 && h>.035 && now.water.frozen<=0
      if (sheet.visible) {
        sheet.alpha = .8*unit((48-distance)/18)*unit(h*4)
        sheet.height = 29+8*Math.sin(clock*14)+Math.min(14,h*7)
      }
    }
    for (const [id,a] of walking) if (!now.enemies.some(e=>e.id===id)) {
      a.rig.destroy()
      a.node.destroy({children:true})
      walking.delete(id)
    }
    const h = now.lofi, b = prev.lofi
    place(hero,mix(b.x,h.x,blend),mix(b.y,h.y,blend))
    lofi.act(h.act,h.at,h.face)
    lofi.tick(dt)
  }

  function launch(e:Enemy,tub:number) {
    const {node,rig,sheet} = walking.get(e.id) ?? walker(e)
    walking.delete(e.id)
    sky.addChild(node)
    sheet.visible = false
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
        splash([x,y-24])
        rig.destroy()
        node.destroy({children:true})
        flights.splice(i,1)
      }
    }
    for (let tub=0;tub<tubs.length;tub++) {
      const target = now.soaking.find(s=>s.tub===tub)
      let entry = seated.get(tub)
      if (entry && entry.id!==target?.yeti.id) {
        entry.rig.destroy()
        seated.delete(tub)
        entry = undefined
      }
      if (!target || flights.some(f=>f.tub===tub && f.e.yeti.id===target.yeti.id)) continue
      if (!entry) {
        const rig = parts.makeYeti(target.yeti)
        tubs[tub].addChild(rig.root)
        rig.root.scale.set(91/rig.height)
        rig.root.y = -32
        rig.pose('tub',layout.tubs[tub][0]>540?-1:1)
        entry = {rig,id:target.yeti.id}
        seated.set(tub,entry)
      }
      entry.rig.tick(dt,0)
    }
  }

  let inset: {node:Container; rig:YetiSprite; age:number} | undefined
  function entrance(enemy:Enemy) {
    inset?.rig.destroy()
    inset?.node.destroy({children:true})
    const node = sky.addChild(new Container())
    node.addChild(new Graphics().roundRect(0,0,270,222,37).fill(0x241926)
      .stroke({width:20,color:0x170f15}).stroke({width:12,color:0xce6628})
      .stroke({width:5,color:0xffcf66}))
    const glow = node.addChild(mark('glow',270,214))
    glow.tint = 0xff5424
    glow.position.set(135,114)
    const rig = parts.makeVolcanic(enemy.yeti)
    node.addChild(rig.root)
    rig.root.position.set(135,206)
    rig.root.scale.set(197/rig.height)
    rig.pose('walk',-1)
    rig.heat(1)
    inset = {node,rig,age:0}
  }
  function frame(prev:GameState,now:GameState,events:GameEvent[],blend:number,dt:number,reduce:boolean) {
    clock += dt
    machines(prev,now,blend,dt)
    barriers(now)
    for (const e of events) {
      if (e.e==='fire') towers.get(e.tower)?.tower.fire()
      if (e.e==='cooled') launch(e.enemy,e.tub)
      if (e.e==='leak') launch(e.enemy,-1)
      if (e.e==='boss') entrance(e.enemy)
    }
    move(prev,now,blend,dt)
    land(now,dt)
    if (inset) {
      const u = unit(Math.min(inset.age+=dt,2-inset.age)/.25)
      inset.node.position.set(785+(reduce?0:318*(1-u)**3),324)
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
  return {root,sky,frame,destroy}
}
