import { Assets, Container, Sprite, type Texture } from 'pixi.js'
import { CELLS, STEP, type GameEvent, type GameState, type Layout, type Pt, type Shot } from '../../shared/seam.ts'
import { mix, unit } from '../stage/path.ts'
import { WORLD, far } from '../stage/wide.ts'
import type { actors } from '../stage/actors.ts'
import type { streams } from '../water/index.ts'
import { terraces } from '../stage/levels.ts'
import { surfaces } from './surfaces.ts'
import { fxUrl } from '../towers/fx.ts'
import { openNet } from '../towers/village.ts'
import { shots } from '../towers/shots.ts'
import { brush, textures, type Mark } from './art.ts'

type Flight = {
  u:number; bed:number; along:number; x:number; y:number; released:boolean; kind:Shot['kind']; tx:number; ty:number
  angle:number; live:boolean; hit?:Hit; load?:Texture; wind:number
}
type Hit = Extract<GameEvent,{e:'hit'}>
type Cast = ReturnType<typeof actors>
type River = ReturnType<typeof streams>
type Motion = 'arc' | 'mist' | 'spray' | 'melt' | 'wash'

export function effects(layout: Layout, river: River) {
  const floor = new Container(), air = new Container()
  const terrace=terraces(layout,river,floor,air)
  const ground=surfaces(floor,air,river)
  const lines=brush(air,240), swells=brush(floor,128)
  const hit={distance:0,f:0}
  const point:Pt=[0,0]
  let clock=0, tea=0, flood=0, drop=3, strikeX=0, strikeY=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function rope(x:number,y:number,b:number,c:number,sag:number) {
    const n=Math.max(1,Math.min(25,Math.ceil(Math.hypot(x-b,y-c)/26)))
    let px=x,py=y
    for(let i=1;i<=n;i++){
      const u=i/n, a=mix(x,b,u),v=mix(y,c,u)+4*sag*u*(1-u)
      lines('rope',(a+px)/2,(v+py)/2,Math.hypot(a-px,v-py)+5,12,Math.atan2(v-py,a-px))
      if(i%5===2 && sag>1) {
        const fall=(clock*2.7+.39*i)%1
        lines('drop',a,v+3+63*fall*fall,6,9+6*fall,3.14,1-fall)
      }
      px=a;py=v
    }
  }
  const fronts=Array.from({length:6},()=>({x:0,y:0,r:0,age:4,life:1,low:false}))
  const rush=new Float32Array(layout.channels.length)
  const flush=new Float32Array(layout.channels.length)
  // Find the downhill face of the released pool at each draw. A shallow release
  // has no breaking lip. Interpolate the crossing so it can travel between cells.
  function bores(){
    for(let bed=0;bed<flush.length;bed++){
      // Follow the advancing water, stopping where the bed is still dry.
      if(rush[bed]>0){
        const {levels,route}=river.pieces[bed]
        let i=0
        while(i<CELLS && levels[i]>.19)i++
        if(i===CELLS)rush[bed]=0
        else if(i>0){
          const f=(i-.5+unit((levels[i-1]-.19)/(levels[i-1]-levels[i])))/CELLS
          const [x,y]=route.at(f,point),[a,b]=route.at(f+.02,point)
          const angle=Math.atan2(b-y,a-x),strength=unit(rush[bed]*3)
          swells('crest',x,y-8,83,107,angle,strength)
          swells('wake',x,y-2,115,53,angle-Math.PI/2,strength)
          lines('splash',x,y-21,89,59+13*Math.sin(clock*19),0,strength)
        }
      }
      if(!flush[bed])continue
      const {route,levels,gate,floatX}=river.pieces[bed]
      let i=CELLS-1
      while(i>gate*CELLS && levels[i]<1.65)i--
      if(i===0||i===CELLS-1||levels[i]<1.65){flush[bed]=0;continue}
      const f=(i+.5+unit((levels[i]-1.65)/(levels[i]-levels[i+1])))/CELLS
      const lift=flush[bed]*unit((f-gate)*23)*unit((1-f)*13)*unit((levels[i-1]-1.55)*1.4)
      if(!lift)continue
      const [x,y]=route.at(f,point)
      const [b,c]=route.at(f+.018,point)
      const angle=Math.atan2(c-y,b-x)
      const l=floatX(x,y,0),r=floatX(x,y,1)
      if(r-l>20){
        const w=80-(r-l)*.32
        swells('waterline',l,y,w,49*lift,angle-1.8,lift)
        swells('waterline',r,y,w,46*lift,angle-1.35,lift)
        continue
      }
      const spread=90+lift*56
      swells('crest',x,y-22*lift,107*lift,spread,angle,lift)
      swells('wake',x,y-22*lift,spread,67*lift,angle-Math.PI/2,lift)
      swells('waterline',x,y-5,spread,48*lift,angle-Math.PI/2,lift)
      for(let j=0;j<8;j++){
        const u=(clock*(2.8+j*.11)+j*.37)%1, d=(j-3.5)*spread*.118
        lines('drop',x+d*(1+u*.55),y-12-lift*(39+7*(j%3))*4*u*(1-u),8+4*lift,12+9*u,3*u-.5,lift*(1-u*u))
      }
    }
  }
  let next=0
  function wave(x:number,y:number,r:number,life=.83,low=false) {
    const a=fronts[next]
    next=(next+1)%fronts.length
    a.age=0;a.life=life;a.x=x;a.y=y;a.r=r;a.low=low
  }
  function roll(dt:number) {
    const {gx,gy}=WORLD
    for(const a of fronts) {
      if(a.age>=a.life) continue
      const u=unit((a.age+=dt)/a.life),r=a.r*u*(1.57-.57*u)
      const n=r>520?42:18, opacity=unit((1-u)*3)*unit(u*9)
      for(let j=0;j<n;j++){
        const theta=j*6.283185/n, c=Math.cos(theta), s=Math.sin(theta)
        const x=a.x+r*c*gx,y=a.y+r*s*gy
        if(x<-130||x>WORLD.w+130||y<0||y>WORLD.h) continue
        const swell=1+.22*Math.sin(j*13.7+u*7)
        const w=Math.hypot(gx*s,gy*c)*r*7.8/n
        swells('crest',x,y,(a.low?24:45)*swell,w*1.86,Math.atan2(gx*s,gy*c),opacity*(a.low?.65:.88))
      }
    }
    swells.end()
  }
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
            if(s.texture===shotArt.jet||s.texture===textures.jet||s.texture===textures.bolt) {
              s.rotation=Math.atan2(dy+(8*u-4)*a.rise,dx)
              s.setSize(w,w*.31)
              break
            }
            if(s.texture===textures.stroke){s.setSize(w*.48,w*1.56);break}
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
  const bolt={id:-1,age:1,x:0,y:0}
  let rogue=-1,origin=0,reach=0,road=0
  function debris(kind:Mark,x:number,y:number,size:number,n:number){
    for(let j=0;j<n;j++){
      const a=spray.emit(kind,'arc',x+(Math.random()-.5)*93,y-34-Math.random()*85,size*(.6+Math.random()*.59),.39+Math.random()*.41)
      a.rise=10+Math.random()*76
      a.dy=y-a.y+Math.random()*40
      a.dx=(j%2?-1:1)*(22+Math.random()*106)
      a.spin=Math.random()*9-4
    }
  }
  function tricks(cast:Cast,now:GameState,dt:number){
    if(bolt.age<.32){
      bolt.age+=dt
      const actor=cast.walking.get(bolt.id)
      if(actor){
        const {node,fist,rig}=actor
        const arm=fist?.parent
        const x=node.x+node.scale.x*(arm&&fist?arm.scale.x*fist.x:-actor.face*102)
        const y=node.y+node.scale.y*(arm&&fist?arm.scale.y*fist.y:-rig.height*.63)
        const len=Math.hypot(bolt.x-x,bolt.y-y),n=Math.max(3,Math.ceil(len/62))
        let px=x,py=y
        const a=unit((.32-bolt.age)*8)
        for(let j=1;j<=n;j++){
          const u=j/n, jag=(reduced.matches?1:Math.sin(31*bolt.age+j*5))*Math.sin(Math.PI*u)
          const b=mix(x,bolt.x,u)+jag*49,c=mix(y,bolt.y,u)+jag*22
          lines('bolt',(px+b)/2,(py+c)/2,Math.hypot(b-px,c-py)*1.21,18+8*jag,Math.atan2(c-py,b-px),a)
          px=b;py=c
        }
      }
    }
    if(rogue>=0){
      const u=unit(rogue+=dt*1.18)
      const route=river.roads[road],pos=origin-reach*u*(1.36-.36*u)
      const [x,y]=route.at(pos,point),[b,c]=route.at(pos-.012,point)
      lines(shotArt.tide??textures.crest,x,y-32,247,201,Math.atan2(c-y,b-x),unit(6*(1-u)))
      if(!quiet) spray.emit('splash','spray',x,y,128,.36)
      if(u===1)rogue=-1
    }
    for(const t of now.towers){
      const entry=cast.towers.get(t.id)
      if(!entry)continue
      if(t.iced){
        entry.rime=unit(entry.rime+dt*2.3)
        const h=entry.rime*246
        lines('rime',t.x,t.y+22-h*.46,189,h,0,.93)
        if(t.iced===1)lines('cracks',t.x,t.y+22-h*.46,180,h)
      }else entry.rime=0
      if(t.hot>0){
        const a=unit(t.hot*2)
        for(let j=0;j<4;j++){
          const u=(clock*1.67+j*.27)%1
          lines('glow',t.x+53*Math.sin(j*4+u),t.y-22-u*146,68,81,0,a*.43*Math.sin(u*3.14),0xff7a27)
          lines('tea',t.x+57*Math.cos(j*4+u),t.y-19-u*174,14,6,-1.38,a*Math.sin(u*3.14))
        }
      }
    }
  }
  function event(events:GameEvent[],index:number,state:GameState,prev:GameState,cast:Cast) {
    const e=events[index]
    const x='x' in e ? e.x : layout.well[0], y='y' in e ? e.y : layout.well[1]
    switch (e.e) {
      case 'hit': {
        if(e.kind==='net'){
          const snared=nearest(cast,x,y,64)
          if(snared) snared.snared=1.58
          break
        }
        if(e.kind==='cup'||e.kind==='pot'){
          const target=nearest(cast,x,y,66)
          for(let j=0;j<7;j++){
            const bead=spray.emit('tea','arc',x,y-69-(target?.high??0),9+j,.32+j*.025)
            bead.dx=(j%2?1:-1)*(29+6*j);bead.dy=71;bead.rise=18+Math.random()*42;bead.spin=j
          }
          break
        }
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
      case 'trap':
        if(e.kind==='iceGrate' && e.sprung){
          debris('fang',x,y+39,17,4)
          scatter(x,y,89,true)
        }
        break
      case 'ice': mist(x,y,113,.53);break
      case 'thaw': debris('fang',x,y,25,9);splash(x,y,96);break
      case 'unfold': debris('leaf',x,y-48,29,9);break
      case 'swap':
        for(let side=0;side<2;side++){
          const [b,c]=side?e.a:e.b
          for(let j=0;j<24;j++){
            const f=spray.emit('stroke','arc',b+Math.sin(j*2.4)*79,c-140-j*6,16+j%8,.43+j%6*.059,j%5*.024)
            f.dy=c-f.y+35;f.rise=f.dy*.25;f.dx=Math.sin(j*3)*20
          }
        }
        break
      case 'bolt': {
        const [b,c]=layout.valves[e.valve].at
        bolt.age=0;bolt.x=b;bolt.y=c-58
        for(const enemy of state.enemies) if(enemy.kind==='zeues')bolt.id=enemy.id
        debris('bolt',b,c+6,24,13)
        break
      }
      case 'rogue':
        rogue=0
        for(const enemy of state.enemies) if(enemy.kind==='legend') road=enemy.road
        origin=river.roads[road].nearest(x,y,hit).f
        reach=e.r/river.roads[road].length
        break
      case 'smash': debris('chip',x,y,43,12);mist(x,y,174,.61);break
      case 'glint': {
        let angle=-.88
        for(const q of flights.values()) if(Math.hypot(q.tx-x,q.ty-y)<57) angle=q.angle+Math.PI-.28
        const jet=spray.emit('jet','arc',x,y-64,113,.35)
        jet.node.texture=shotArt.jet??textures.jet
        jet.dx=Math.cos(angle)*212;jet.dy=Math.sin(angle)*152;jet.rise=25
        scatter(x,y-66,68,false)
        break
      }
      case 'split': mist(e.enemy.x,e.enemy.y-42,122);break
      case 'reveal':mist(e.enemy.x,e.enemy.y-14,163,.54);scatter(e.enemy.x,e.enemy.y,71,false);break
      case 'overheat':mist(x,y,154,.42);debris('tea',x,y,13,7);break
      case 'backfire':spray.emit('geyser','spray',x,y,318,.83);scatter(x,y-112,129,true);splash(x,y,133);break
      case 'crack':debris('fang',x,y,15,5);break
      case 'seal':
        for(const [x,y] of e.at){
          scatter(x,y-52,91,true)
          for(let j=0;j<5;j++){ const chip=spray.emit('fang','arc',x,y-25,18,.38);chip.dx=(j-2)*34;chip.rise=45+Math.random()*53;chip.spin=j*2 }
          mist(x,y-25,114)
        }
        break
      case 'evaporate': mist(x,y-28,167); break
      case 'snow': scatter(x,y,91,true); break
      case 'slip': scatter(x,y,74,false); break
      case 'leak': mist(x,y,181,.58,.22); break
      case 'ring': {
        wave(x,y,e.r)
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
      case 'build': case 'upgrade': case 'sell':
        if(!reduced.matches)for(let j=0;j<6;j++){
          const side=j%2?1:-1
          const dust=spray.emit('snow','arc',x+side*23,y+4,20+j*3,.19+j*.017,e.e==='sell'?.16:.125)
          dust.dx=side*(43+5*j);dust.dy=6;dust.rise=7+j%3*5;dust.spin=side*.69
          dust.node.tint=0xcad5d5
        }
        break
      case 'valve': {
        if(reduced.matches)break
        const [vx,vy]=layout.valves[e.valve].at, dir=river.pieces[e.bed].route.at(.1,point)[0]>vx?1:-1
        rush[e.bed]=3.8
        scatter(vx+dir*65,vy+3,78,false)
        break
      }
      case 'weir': {
        for (const p of state.portable) if (e.weir<0 && p.bed===e.bed && p.left>8.9) {
          const at=river.pieces[p.bed].route.at((p.cell+.5)/CELLS,point)
          mist(at[0],at[1],86)
          return
        }
        if (!reduced.matches && e.weir>=0 && river.pieces[e.bed].levels[Math.floor(river.pieces[e.bed].gate*CELLS)]>.03)
          scatter(...layout.weirs[e.weir].at,56,false)
        break
      }
      // The moving front, including releases from portable barriers, is
      // carried by the local depth gradient in the channel mesh.
      case 'burst': {
        if(reduced.matches)break
        const i=layout.weirs.findIndex(w=>w.bed===e.bed)
        if (i>=0 && prev.weirs[i].closed && !state.weirs[i].closed) {
          flush[e.bed]=unit((e.volume-6)/34)
          const pt=layout.weirs[i].at
          scatter(pt[0],pt[1]+10,Math.min(106,60+e.volume*2),false)
        }
        break
      }
      case 'freeze': mist(x,y,134); break
      case 'cork':
        if(reduced.matches)break
        scatter(x,y,183,true)
        spray.emit('geyser','spray',x,y,292,.98,.13)
        break
      case 'wave':
        for (let i=0;i<layout.ways.length;i++) if (state.coming[i].length) {
          const road=layout.roads[layout.ways[i][0]][1]
          mist(road[0],road[1],160,.4)
        }
        break
      case 'supply':
        if(e.kind==='glacierMirror') scatter(x,y,119,true)
        if(e.kind==='chilledLadle') {splash(x,y-60,119);scatter(x,y-73,101,true)}
        if(e.kind==='bathMat'){
          for(const h of state.helpers) mist(h.x,h.y,137,.55,.16)
        }
        if(e.kind==='corkPlug') mist(x,y,97,.47,.24)
        break
      case 'pickup': {
        if(e.kind==='vinyl')wave(x,y,far(Math.max(x,WORLD.w-x),Math.max(y,WORLD.h-y)),1.55,true)
        let at=x
        for (const drop of prev.drops) if (Math.hypot(drop.x-x,drop.y-y)<26) {
          at=river.pieces[drop.bed].floatX(x,y,drop.id)
          break
        }
        splash(at,y,91)
        break
      }
      case 'pop':
        if(e.captain==='tashi'){mist(x,y,231,.63);break}
        if(e.captain==='bram'){scatter(x,y,141,true);break}
        if(e.captain==='sora'){
          drop=-.2;strikeX=x;strikeY=y
          break
        }
        if(e.captain==='kael'){flood=5;break}
        if(e.captain==='mina'){tea=5;break}
        const caster=cast.mate && Math.hypot(cast.mate.x-x,cast.mate.y-y)<Math.hypot(cast.hero.x-x,cast.hero.y-y)?cast.mate:cast.hero
        // The rig owns the column and foam, including the offset at home.
        // Cast its rain over the rules' ellipse, from that same crest.
        for (let i=0;i<(quiet?18:32);i++) {
          const angle=i*2.4, radius=e.r*Math.sqrt(Math.random())
          const d=rainDrop(caster,.42+Math.random()*.25)
          d.dx=x+WORLD.gx*radius*Math.cos(angle)-d.x
          d.dy=y+WORLD.gy*radius*Math.sin(angle)-d.y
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
      case 'won': for (const pt of layout.tubs) scatter(pt[0],pt[1]-(WORLD.wide||layout.id==='cork'?26:0),67,false); break
      case 'lost': mist(x,y,286,.68); break
      case 'cooled': {
        if(!e.enemy.boss || reduced.matches)break
        const {x:foot,y:base}=e.enemy
        // The cold front breaks around the ankles, the heavy drops land last.
        wave(foot,base,220,.54,true)
        for(let j=0;j<2;j++){
          const side=j?1:-1
          const lip=spray.emit('splash','spray',foot+side*27,base,166+64*j,.42+.09*j,.05+j*.04)
          lip.dx=side*(89+j*22);lip.dy=8+j*19
          for(let i=0;i<9;i++){
            const d=spray.emit('drop','arc',foot+side*49,base-39,11+i%4*4,.41+i*.033,.06+.014*i)
            d.dx=side*(71+13*i);d.dy=49;d.rise=68+i%3*44+i*6
          }
        }
        break
      }
      case 'boss':
        if(!reduced.matches)for(let i=0;i<21;i++){
          const rock=layout.pads[i%layout.pads.length].at
          const powder=spray.emit('snow','arc',rock[0]+Math.sin(i*7)*66,rock[1]+14,17+i%6*4,.43+.07*(i%5),.017*i)
          powder.dx=Math.sin(i*5)*48
          powder.dy=88+13*(i%7)
          powder.rise=33
          powder.spin=i
        }
        break
      case 'fire':break
    }
  }
  const flying=Array.from({length:48},()=>sprite(air))
  const beads=Array.from({length:48},()=>sprite(air))
  const flights=new Map<number,Flight>()
  // A volley can replace every visible shot during one step. Hold both
  // groups until the old heads have delivered their deferred splash.
  const free=Array.from({length:flying.length*2},():Flight=>({
    bed:0,along:0,x:0,y:0,tx:0,ty:0,u:0,angle:0,kind:'jet',released:false,live:false,wind:0
  }))
  const patches=Array.from({length:40},()=>sprite(floor))
  const shotArt={} as Partial<Record<Shot['kind'],Texture>>
  for (const k of Object.keys(shots) as Shot['kind'][]) if (Assets.cache.has(fxUrl(k))) shotArt[k]=Assets.get<Texture>(fxUrl(k))
  function nearest(cast:Cast,x:number,y:number,d:number) {
    let result
    for(const actor of cast.walking.values()) {
      const distance=Math.hypot(actor.node.x-x,actor.node.y-y)
      if(distance<d){d=distance;result=actor}
    }
    return result
  }
  function links(now:GameState,cast:Cast) {
    for(const link of now.links) {
      if(link.kind==='tether') continue
      let [x,y]=link.from,[b,c]=link.to
      const light=link.kind==='aurora'
      if(!light) {
        for(const t of cast.towers.values()) if(t.display.kind==='prism' && t.display.x===x && t.display.y-80===y){
          x=t.muzzle[0];y=t.muzzle[1];break
        }
        const target=nearest(cast,b,c+60,70)
        if(target) {b=target.node.x;c=target.node.y-60-target.high}
      }
      const dx=b-x,dy=c-y,d=Math.hypot(dx,dy)
      const n=Math.max(2,Math.ceil(d/(light?48:32)))
      let px=x,py=y
      for(let j=1;j<=n;j++){
        const u=j/n, tx=x+dx*u,ty=y+dy*u
        if(light){
          const phase=clock*1.54+u*10
          const height=90+34*Math.sin(phase)+17*Math.cos(phase*.41)
          const curtain=swells('silk',(tx+px)/2,(ty+py)/2-height*.33,d/n*1.22,height,0,.87)
          curtain.skew.y=Math.atan2(dy,dx)
          if(j%2){
            const v=(clock*.62+.31*j)%1
            swells('glow',tx-11*v,ty-52*v,59,32,0,.57*Math.sin(v*3.14),0xc3ffed)
            swells('snow',tx-10*v,ty-29+36*v*v,13,10,u,.86*Math.sin(v*3.14))
          }
        } else {
          const thick=unit((link.share-u)*6+.56)
          const yy=ty+14*(1-link.share)*Math.sin(u*3.14)
          lines('braid',(px+tx)/2,(py+yy)/2,Math.hypot(tx-px,yy-py)*1.39,6+10*thick,Math.atan2(yy-py,tx-px))
          if(thick && j%2) lines('fang',tx,yy+9*thick,10,28*thick,3.2+.17*Math.cos(j))
          py=yy
        }
        px=tx
        if(light) py=ty
      }
    }
  }
  const runnerReady=new Float32Array(12)
  function priorShot(shots:Shot[],q:Shot) {
    for(const old of shots) if(old.id===q.id)return old
    return q
  }
  function projectiles(prev:GameState,now:GameState,f:number,cast:Cast,dt:number) {
    for(const h of now.helpers) if(h.kind==='runner' && h.act==='splash'){
      if(clock>=runnerReady[h.id%12]){
        runnerReady[h.id%12]=clock+.4
        const wet=residue.emit('slush','melt',h.x,h.y,168,3.6,.23)
        wet.node.tint=0x174954
        wet.opacity=.68
        residue.emit('waterline','wash',h.x,h.y,169,.79,.25)
        for (let j=0;j<8;j++) {
          const bead=spray.emit('drop','arc',h.x+42*h.face,h.y-67,10+j,.34+j*.009,.09+j*.009)
          bead.rise=43-j*3
          bead.dx=h.face*(73-j*6);bead.dy=74
        }
      }
    }
    for(const a of cast.walking.values()) if(a.snared>0){
      const u=unit((a.snared-=dt)/1.58)
      lines(shotArt.net??textures.stock,a.node.x,a.node.y-a.high-46*u,130+30*u,43+52*u,-.14,u<.27?u/.27:1)
    }
    for(const link of now.links) if(link.kind==='tether'){
      const [x,y]=link.from,[b,c]=link.to
      if(!link.share){rope(x,y,b,c,4);continue}
      let sx=x,sy=y
      for(const t of cast.towers.values()) if(Math.hypot(t.node.x-x,t.node.y-y)<26) {sx=t.muzzle[0];sy=t.muzzle[1];break}
      const caught=nearest(cast,b,c,165)
      const tx=caught?.node.x??b,ty=(caught?.node.y??c)-63-(caught?.high??0)
      rope(sx,sy,tx,ty,2+1.4*Math.sin(clock*21))
      lines(shotArt.hook??textures.fang,tx,ty,68,38,Math.atan2(ty-sy,tx-sx))
    }
    for (let i=0;i<patches.length;i++) {
      const s=patches[i], p=now.patches[i]
      s.visible=!!p && (p.kind==='ice'||p.kind==='snow'||p.kind==='puddle')
      if (!s.visible) continue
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
      const q: Shot & {from?:Pt;target?:number; total?:number; left?:number}=a
      let source=cast.towers.get(q.tower??q.id)
      const from=q.from
      if(source && from && Math.hypot(source.node.x-from[0],source.node.y-from[1])>1) source=undefined
      let start=flights.get(q.id)
      if (!start) {
        const bed=source?layout.pads[source.display.pad]?.bed??0:0
        const along=river.pieces[bed].route.nearest(from?.[0]??q.x,from?.[1]??q.y,hit).f
        start=free.pop()!
        start.bed=bed
        start.along=along
        start.x=from?.[0]??q.x
        start.y=from?from[1]-(q.kind==='cube'?78:63):q.y-q.z
        start.u=start.angle=0
        start.released=false
        start.kind=q.kind
        start.hit=undefined
        start.load=source?.tower.load?.texture
        start.wind=q.kind==='slush'?(source?.tower.release??0):0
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
        const b=priorShot(prev.shots,q)
        u=unit(Math.hypot(mix(b.x,q.x,f)-source.node.x,mix(b.y,q.y,f)-source.node.y)/
          (Math.hypot(q.tx-source.node.x,q.ty-source.node.y)||1))
      }
      if (q.kind==='cup'||q.kind==='pot'||q.kind==='cube'||q.kind==='net'||q.kind==='hook'||q.kind==='icicle'||q.kind==='pulse'||q.kind==='tide') {
        const k=q.kind,[w,h]=shots[k]
        s.anchor.set(.5)
        s.texture=shotArt[k]??textures[k==='cube'||k==='pot'?k:k==='cup'?'china':k==='net'?'stock':k==='tide'||k==='pulse'?'wake':'fang']
        if(source && (start.u===0||k==='hook')){start.x=source.muzzle[0];start.y=source.muzzle[1]}
        const target=q.target?cast.walking.get(q.target):nearest(cast,q.tx,q.ty,75)
        const high=target?.high??0
        const old=start.u
        start.u=u
        if(!q.total){
          const prevShot=priorShot(prev.shots,q)
          s.position.set(mix(prevShot.x,q.x,f),mix(prevShot.y,q.y,f)-mix(prevShot.z,q.z,f))
          s.rotation=Math.atan2(q.ty-q.y,q.tx-q.x)
          s.setSize(w,h)
          if(k==='hook') rope(start.x,start.y,s.x,s.y,17)
          continue
        }
        if(k==='tide'){
          const piece=river.pieces[start.bed],end=piece.route.nearest(q.tx,q.ty,hit).f
          const at=mix(start.along,end,u)
          const [x,y]=piece.route.at(at,point)
          const [b,c]=piece.route.at(at+.02,point)
          const z=unit(u*6)*unit((1-u)*6)
          s.position.set(x,y-13)
          s.rotation=Math.atan2(c-y,b-x)
          s.setSize(w*(.62+.38*z),h)
          const previous=piece.route.at(mix(start.along,end,old),point)[1]
          for(const lip of piece.ledges) if(previous<lip&&y>=lip) splash(x,y,132)
          continue
        }
        if(k==='cube' && from) {
          start.x=from[0]+(q.tx<from[0]?-1:1)*(28+12*unit((u-.32)*8))
          start.y=from[1]-(WORLD.wide||layout.id==='cork'?65:40)-unit((u-.32)*8)*25
          s.visible=u>=.32
          u=unit((u-.45)/.55)
        }
        const lift=k==='cube'||k==='net'?187:k==='hook'||k==='icicle'?12:k==='pulse'?0:78
        const dx=q.tx-start.x,dy=q.ty-start.y-(k==='cube'||k==='pulse'?0:(k==='net'?44:64)+high)
        const x=start.x+dx*u,y=start.y+dy*u-lift*4*u*(1-u)
        s.position.set(x,y)
        start.angle=Math.atan2(dy+4*lift*(2*u-1),dx)
        s.rotation=k==='net'?-.3+.54*u:k==='hook'||k==='icicle'||k==='pulse'?start.angle:(dx<0?-1:1)*u*(k==='pot'?4.7:7.2)
        if(k==='net')openNet(s,u,dx<0?-1:1)
        else s.setSize(w,h)
        if(k==='hook' && Math.hypot(x-start.x,y-start.y)>35) rope(start.x,start.y,x-35*Math.cos(start.angle),y-35*Math.sin(start.angle),Math.sin(u*Math.PI)*34)
        continue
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
      s.setSize(Math.hypot(vx,vy)*(beam?1.13:1),jet?(32-22*u)*(.35+.65*unit((source?.display.power??1)*1.6)):size[1]*(beam?1:Math.sqrt(u)))
      if (!jet || !split) continue
      for (let j=0;j<4;j++) {
        if(used===beads.length)break
        const d=beads[used]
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
  function moves(now:GameState,dt:number) {
    const fall=drop
    drop+=dt
    if(fall<0 && drop>=0) wave(strikeX,strikeY,2050,1.35)
    flood=Math.max(0,flood-dt)
    river.surge(unit(flood*3)*unit((5-flood)*9))
    if(flood>0 && !quiet) for(let i=0;i<river.pieces.length-1;i++){
      const bed=river.pieces[i]
      if(Math.floor(clock*5+i*.6)===Math.floor((clock-dt)*5+i*.6))continue
      const f=Math.random()
      if(bed.levels[Math.floor(f*CELLS)]>.35){
        const [x,y]=bed.route.at(f,point)
        spray.emit('splash','spray',x,y,73,.42)
      }
    }
    if(tea>0) {
      tea=Math.max(0,tea-dt)
      const elapsed=5-tea, amount=unit(tea*3)
      for(let j=0;j<(reduced.matches?18:quiet?73:103);j++){
        const speed=1.12+(j%11)*.064
        const phase=elapsed*speed+j*.374, u=phase%1
        const x=(j*421+173*Math.floor(phase))%1150-80
        const y=537+(j*787)%1630
        if(u<.83) {
          const v=u/.83
          lines('tea',x+92*v,y-630*(1-v*v),40+117*v,9+j%5,1.47,.85*amount)
        } else swells('tea',x+92,y,39+267*(u-.83),12,.01,.68*amount*(1-u)/.17)
      }
      for(let j=0;j<(quiet?3:7);j++){
        const u=(elapsed*(.94+.03*j)+j*.381)%1, arc=unit((u-.58)/.42)
        const x=75+(j*263)%911+u*80,y=906+(j*547)%1103
        lines(shotArt.cup??textures.china,x,y-541*(1-unit(u/.58)**2)-241*arc*(1-arc),41,37,8*u,amount*unit((1-u)*6))
      }
    }
    for(const h of now.helpers) if(h.kind==='walrus' && Math.floor(clock*6)!==Math.floor((clock-dt)*6)){
      residue.emit('slush','melt',h.x-49*h.face,h.y,94,.84)
      const flake=spray.emit('snow','arc',h.x+59*h.face,h.y-4,19,.34)
      flake.dx=-h.face*(38+Math.random()*51);flake.rise=33+Math.random()*27
    }
  }
  function frame(prev:GameState,now:GameState,f:number,dt:number,low:boolean,events:GameEvent[],cast:Cast) {
    quiet=low
    terrace.frame(now,events,dt,reduced.matches)
    ground.frame(now,events,cast,dt,low,reduced.matches)
    clock+=dt*(reduced.matches?.28:1)
    links(now,cast)
    projectiles(prev,now,f,cast,dt)
    for (let i=0;i<events.length;i++) event(events,i,now,prev,cast)
    for (const id of flights.keys()) {
      const q=flights.get(id)!
      if(q.live) continue
      if (q.hit) impact(q.hit,cast,q.angle)
      free.push(q)
      flights.delete(id)
    }
    tricks(cast,now,dt)
    moves(now,dt)
    for(let i=0;i<rush.length;i++)rush[i]=Math.max(0,rush[i]-dt)
    if(!reduced.matches && !now.water.frozen)bores()
    lines.end()
    roll(dt)
    spray.step(dt)
    residue.step(dt)
  }
  function reset() {
    for(const a of fronts)a.age=10
    rush.fill(0)
    flush.fill(0)
    bolt.age=1;rogue=-1
    flood=tea=0;drop=3;river.surge(0)
    runnerReady.fill(0)
    terrace.reset()
    ground.reset()
    for(const q of flights.values())free.push(q)
    flights.clear()
    spray.step(0,true)
    residue.step(0,true)
  }
  return {floor,air,frame,splash,ping,reset}
}
