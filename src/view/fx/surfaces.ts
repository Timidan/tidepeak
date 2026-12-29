import type { Container } from 'pixi.js'
import type { GameEvent,GameState,TrapKind } from '../../shared/seam.ts'
import type { actors } from '../stage/actors.ts'
import { mix,unit } from '../stage/path.ts'
import { WORLD, far } from '../stage/wide.ts'
import { ease } from '../yeti/spring.ts'
import { brush } from './art.ts'

type Cast=ReturnType<typeof actors>
const {sin,cos,PI}=Math
export function surfaces(floor:Container,air:Container,river:ReturnType<typeof import('../water/index.ts').streams>){
  const point:[number,number]=[0,0], hit={f:0,distance:0}
  const paint=brush(floor,128), front=brush(air,64)
  const turns=Array.from({length:20},()=>({x:0,y:0,age:10,kind:'stickyRice' as TrapKind,id:-1,placed:false}))
  const supplies=Array.from({length:16},()=>({x:0,y:0,age:30,kind:''}))
  let use=0
  let next=0,time=0
  function frame(now:GameState,events:GameEvent[],cast:Cast,dt:number,low:boolean,reduce:boolean) {
    time+=dt*(reduce?.28:1)
    for(const e of events) if(e.e==='supply'||(e.e==='pickup'&&e.kind==='vinyl')){
      const a=supplies[use]
      use=(use+1)%supplies.length
      a.kind=e.kind;a.x=e.x;a.y=e.y;a.age=0
      if(e.kind==='corkPlug') for(const [x,y] of cast.spots) if(far(x-e.x,y-e.y)<130){a.x=x;a.y=y;break}
    }
    for(const a of supplies){
      const {x,y,kind}=a
      if(a.age>=20)continue
      const t=a.age+=dt
      if(kind==='bathMat'&&t<2.1){
        const fall=unit(t/.25),fade=unit((2.1-t)*2)
        const layer=fall<1?front:paint
        layer('cedar',x,y-(low?0:137*(1-fall*fall)),213,106,-.34*(1-fall),fade)
        for(let j=0;j<6;j++){
          const u=unit((t-.2-j*.094)/1.17)
          front('glow',x+sin(j*8)*78+u*31,y-153*u,70+74*u,59+94*u,.19,sin(PI*u)*.59,0xb7ffe3)
        }
      } else if(kind==='corkPlug'){
        const hit=ease((t-.22)/.08), inflate=1+hit*.08*sin((t-.22)*24)*unit(1.5-2*t)
        front('cork',x,y-44+38*hit,79*inflate,78-17*hit,0,unit((20-t)*2))
        if(t<.66){
          const strike=unit(t/.28)**2, back=ease((t-.28)/.35)
          front('mallet',x+30+43*back,y-164+94*strike-93*back,109,148,-2.25+.73*strike-back,1-back)
        }
      } else if(kind==='glacierMirror'&&t<.69){
        const u=ease(t/.54)
        for(let j=-2;j<=2;j++){
          const h=(162-22*Math.abs(j))*u
          front('fang',x+26*j,y-h*.45,53,h,.086*j,unit((.69-t)*5))
        }
      } else if(kind==='chilledLadle'&&t<1){
        const u=ease(t/.62)
        front('scoop',x+104,y-81-112*u,132,54,.37-1.08*u,unit((1-t)*3))
      } else if(kind==='vinyl'&&t<.94){
        front('record',x,y-89*sin(t*PI),104,104,low?0:8*t*(2-t),unit((.94-t)*3))
      }
    }
    for(const e of events) if(e.e==='trap'){
      const a=turns[next]
      next=(next+1)%turns.length
      a.x=e.x;a.y=e.y;a.kind=e.kind;a.age=0;a.placed=!e.sprung;a.id=-1
      if(!a.placed){
        let best=95
        for(const enemy of now.enemies){
          const d=Math.hypot(enemy.x-a.x,enemy.y-a.y)
          if(d<best && !enemy.high){best=d;a.id=enemy.id}
        }
        const actor=cast.walking.get(a.id)
        if(actor && a.kind==='soapstone') actor.slip=low?.25:1
      }
    }
    // A puddle lies along the road. On its side, it may reach no further along than it works.
    const spread=WORLD.wide?.7:1
    for(const p of now.patches) {
      const {x,y,kind,id}=p, r=(kind==='spring'?Math.min(127,p.r):p.r)*spread*unit(.45+.55*p.left), a=unit(p.left*2)
      if(kind==='spring'){
        const open=ease((8-p.left)*2+.17)
        if(p.r>150){
          const route=river.roads[p.road], center=route.nearest(x,y,hit).f
          for(let j=-1;j<=1;j+=2){
            const [b,c]=route.at(center+j*(p.r-93)*open/route.length,point)
            paint('pool',b,c,198*open,123*open,.12*j,a)
            paint('waterline',b,c+4,117*open,61*open,.16*sin(time+j),a)
          }
        }
        paint('pool',x,y,r*2.14*open,r*1.32*open,0,a)
        const turn=time*.38+.14*sin(time*1.7+id)
        const swirl=paint('eddy',x,y,r*1.24*open,r*1.24*open,turn,a*.88)
        // Rotate in the water plane first, then foreshorten.
        swirl.skew.set(turn-Math.atan2(sin(turn),cos(turn)*.6),Math.atan2(.6*sin(turn),cos(turn))-turn)
        swirl.setSize(r*1.24*open*Math.hypot(cos(turn),.6*sin(turn)),r*1.24*open*Math.hypot(sin(turn),.6*cos(turn)))
      } else if(kind==='mat') paint('cedar',x,y,r*2,r*1.12,-.09,a)
      else if(kind==='broth'||kind==='ooze'){
        paint(kind==='broth'?'stock':'gum',x,y,r*2.1,r*1.19,0,.94*a)
        for(let j=0;j<3;j++){
          const u=(time*(.69+j*.07)+j*.38+id*.17)%1
          paint('drop',x+sin(j*5+id)*r*.54,y+r*(cos(9*j+id)*.28-.28*u*u),7+8*u,6+8*u,0,a*sin(u*PI),kind==='broth'?0xffc45c:0xd9f376)
        }
      } else if(kind==='mirror'||kind==='shards'){
        paint(kind,x,y,r*2.1,r*1.24,.055*sin(id),a)
        const u=(time*.63+id*.37)%1
        paint('glow',x+r*(u-.5),y,9,r*.91,.85,a*.64*sin(u*PI))
      } else continue
      if(kind==='mat'||kind==='spring'||kind==='ooze') for(let j=0;j<(low?2:5);j++){
        const u=(time*(.51+.035*j)+j*.38+id*.17)%1
        front('glow',x+cos(j*4+id)*r*.59+u*u*34,y-u*89+sin(j)*r*.25,39+65*u,48+85*u,.28,a*.46*sin(PI*u),kind==='ooze'?0xffd974:0xebfff4)
      }
    }
    for(const t of now.traps) {
      let age=3
      for(const a of turns) if(a.placed && a.x===t.x && a.y===t.y) age=Math.min(age,a.age)
      const lift=low?0:1-unit(age/.23)**2
      const bounce=sin(PI*unit((age-.23)/.17))
      const x=t.x,y=t.y-lift*105-bounce*7
      paint('glow',x+5,t.y+8,186,93,0,.83-lift*.53,0x231320)
      if(t.kind==='stickyRice'){
        paint('cedar',x,y,163,82,.09*lift)
        paint(t.left>3?'rice2':t.left>1?'rice1':'rice0',x,y-6-t.left*1.6,103+7*t.left,50+6*t.left,.09*lift)
      } else if(t.kind==='teaStand'){
        const dir=x>WORLD.w/2?-1:1, counter=x+dir*68
        paint('stall',counter,y-39,138,127,-.09*lift)
        for(let j=0;j<t.left;j++) paint('china',counter-46+j*18,y-27+cos(j)*1.7,22,18,.09*sin(j))
        for(let j=0;j<3;j++) {
          const u=(time*.85+j*.34)%1
          paint('glow',counter+27*sin(j*3.8)+11*u,y-60-u*81,36+26*u,45+36*u,0,.59*sin(u*PI),0xc7f9ff)
        }
      } else if(t.kind==='soapstone'){
        paint('soap',x,y,101+10*t.left,38+7*t.left,-.13*lift)
        paint('waterline',x,y+4,127+6*t.left,39+7*t.left,0,.66)
      } else {
        const bed=river.pieces[t.bed].route,along=bed.nearest(x,t.y,hit).f
        for(let j=0;j<4;j++) {
          const [xx,yy]=bed.at(along+(j-1)*40/bed.length,point)
          const f=ease((age-.2-j*.12)/.6)
          if(f) paint('slush',xx+sin(j*7)*6,yy-lift*105,90*f,42*f,.3*cos(j),.89)
        }
        paint('grate',x,y,132,60)
        for(let j=0;j<t.left;j++) paint('fang',x-35+j*23,y-17,27,51+10*cos(4*j),.09*(j-1))
      }
    }
    for(const a of turns) {
      if(a.age>3.4) continue
      const age=a.age+=dt
      if(a.placed) continue
      const actor=cast.walking.get(a.id)
      if(!actor) continue
      const {node,face}=actor
      if(a.kind==='teaStand' && age<2.48){
        const f=ease(age/.48), sip=ease((age-.52)/.27)-ease((age-1.43)/.36)
        const x=mix(a.x+(a.x>WORLD.w/2?-68:68),node.x+face*(46-23*sip),f)
        const y=mix(a.y-27,node.y-61-23*sip,f)-34*sin(f*PI)
        front('china',x,y,33,29,-face*sip*.53,unit((2.48-age)*3))
      }
      if(a.kind==='stickyRice') for(let j=-1;j<=1;j+=2){
        const dx=node.x-a.x+j*5,dy=node.y-a.y-14-(9+6*j)*sin(age*7+j)
        const len=Math.hypot(dx,dy)
        if(len<78) front('sticky',a.x+24*j+dx*.5,a.y+dy*.5,13-len*.1,len+10,-Math.atan2(dx,dy),unit((3.4-age)*4))
      }
    }
    paint.end()
    front.end()
  }
  return {frame,reset(){for(const a of turns)a.age=10;for(const a of supplies)a.age=30}}
}
