import { Container, Graphics, type Sprite } from 'pixi.js'
import type { Helper } from '../../shared/seam.ts'
import type { Sheet } from './dress.ts'
import { sprite } from './index.ts'
import { ease, pulse, unit } from './spring.ts'
import { strideFor } from './stride.ts'
import rect from './crew.json' with { type: 'json' }

export interface HelperSprite { root: Container; height: number; update(h: Helper, dt: number, speed: number): void; destroy(): void }
export const sheets: Sheet[] = [{url:'art/yeti/crew.webp',rect}]
const {sin,cos,PI,hypot,atan2,max}=Math
export const group=(p:Container)=>p.addChild(new Container())
export function piece(p:Container,k:string,x=0,y=0,size=1) {
  const name='crew'+k
  const art=sprite(p,name,(rect as Record<string,number[]>)[name][2]*size/3)
  art.position.set(x,y)
  return art
}
export function put(p:Container,x:number,y:number,r=0) {
  p.position.set(x,y)
  p.rotation=r
}
export function link(s:Sprite,x:number,y:number,u:number,v:number,pad:number) {
  put(s,(x+u)/2,(y+v)/2,-atan2(u-x,v-y))
  s.height=hypot(u-x,v-y)+pad
}

// The friendly poses drive the familiar joints from the tool back to each shoulder.
// Stage displacement still controls the supporting foot, including on a diagonal.
export function body(parent:Container,root:Container,id:number,scale:number,hero:boolean,
    coat:string,fur:number,pad:string,lip:string,width=1,fast=false) {
  const figure=group(parent), back=group(figure), boots=group(figure)
  const gait=strideFor(root,id,scale,hero,false,fast,fast?5:2)
  const legs=[0,1].map(()=>{
    const foot=sprite(boots,'foot',52,29), leg=sprite(boots,'leg',43,50)
    leg.tint=fur
    return {leg,foot}
  })
  const far=group(figure), chest=group(figure), near=group(figure), head=group(figure)
  sprite(chest,'body',101,86).tint=fur
  const jacket=piece(chest,coat,0,coat==='Happi'?-3:4)
  chest.scale.x=width
  sprite(head,'head',120,110).tint=fur
  sprite(head,'pad'+pad,72,40,14,-11)
  const blink=sprite(head,'blink'+pad,64,14,13.5,-14)
  blink.anchor.y=0
  const lips=sprite(head,'lip'+lip,76,31,14,1)
  lips.anchor.y=0
  const smile=sprite(head,'open',58,7,15,15)
  const gear=group(figure), hands=group(figure)
  function arm(layer:Container,side:number) {
    const upper=sprite(layer,'upper',38,51), lower=sprite(layer,'lower',33,43)
    upper.tint=lower.tint=fur
    const cuff=coat==='Happi'?piece(layer,'Sleeve'):null
    const grip=sprite(hands,'fist',29,27), wave=sprite(hands,'hand',34,28)
    for(const s of [upper,lower,grip,wave]) s.scale.x*=-side
    return (x:number,y:number,a=0,open=false)=>{
      const sx=chest.x+side*34*width, sy=chest.y-10
      const bend=max(0,1-hypot(x-sx,y-sy)/91)
      const ex=(x+sx)/2+side*(6+14*bend),ey=(y+sy)/2+5+18*bend
      link(upper,sx,sy,ex,ey,22)
      link(lower,ex,ey,x,y,23)
      if(cuff) link(cuff,sx,sy,ex,ey,16)
      wave.visible=open
      grip.visible=!open
      put(open?wave:grip,x,y,a)
    }
  }
  const left=arm(near,-1),right=arm(far,1)
  let clock=id*.397
  function step(dt:number,walk:boolean,speed:number,face:number,dip=0,lean=0,shut=0,sit=0) {
    clock+=dt
    const stride=gait(walk,dt,speed,face)
    const {shift,phase,bob,strike,weight}=stride
    const breath=sin(clock*(3.2+id%5*.13))
    const follow=walk?sin(phase*2-.84):0
    const slant=lean+stride.lean
    const y=-67+dip+bob-breath*1.8
    put(chest,shift+slant*12,y+follow*2,slant*.68-weight*.04)
    jacket.scale.y=(coat==='Happi'?.83:1)*(1+breath*.02-strike*.045)*Math.abs(jacket.scale.x)
    put(head,shift*.8+slant*58,y-48+follow*3,slant*.58+(walk?.056*sin(phase-.56):.033*sin(clock*2)))
    blink.height=14*max(shut,pulse(clock%3.76,.06,.15,.19,.31))
    blink.visible=blink.height>.1
    smile.height=6+breath*1.1+strike*2
    for(const [i,f] of stride.soles.entries()) {
      const {foot,leg}=legs[i],x=f.x+sit*(24+i*3),fy=f.y+sit
      put(foot,x,fy,f.roll-sit*.47)
      link(leg,shift+f.side*23,y+12,x,fy,14)
      leg.x+=f.knee*.45
    }
    return {clock,breath,...stride}
  }
  return {figure,back,boots,head,chest,jacket,gear,hands,smile,lips,blink,left,right,step}
}

function attendant(parent:Container,root:Container,id:number,scale:number,fast=false) {
  const b=body(parent,root,id,scale,false,'Happi',[0xffffff,0xd6edff,0xdffbff][id%3],fast&&id%2?'Purple':'Blue',fast&&id%3===1?'Purple':'Blue',1,fast)
  const tail=piece(b.head,'Tail',-42,-30)
  tail.anchor.set(.91,.34)
  const wrap=piece(b.head,'Wrap',-2,-40)
  const helm=sprite(b.head,'viking',124,66,1,-57)
  const drops=[0,1,2].map(()=>sprite(b.head,'drop',9))
  const steam=[0,1,2].map(()=>sprite(b.back,'steam',30))
  function dress(armour:boolean,t:number,lag:number,tired=0,down=false) {
    helm.visible=armour
    wrap.visible=!armour
    tail.rotation=.28+lag-.12*sin(4*t)+tired*.45
    b.jacket.tint=0xffffff-Math.round(110*tired)*65536-Math.round(65*tired)*256
    b.head.rotation+=tired*.12+(down?.19*sin(t*5):0)
    drops.forEach((s,i)=>{
      const f=(t*1.3+i*.38)%1
      s.alpha=tired*(1-f**4)
      put(s,i===1?49:-27-i*7,-17+70*f*f,1.36)
    })
    steam.forEach((s,i)=>{
      const f=(t*.92+i*.37)%1
      s.visible=down
      s.alpha=.9*sin(f*PI)
      s.setSize(20+40*f,35+65*f)
      put(s,(i-1)*41+sin(t*5+i)*10,-106-f*80,-.3+i*.27)
    })
  }
  return {...b,dress}
}

// The bail pivots at the fingers. Water sits below it, between the two lips.
function bucket(parent:Container,size:number) {
  const p=group(parent)
  p.scale.set(size)
  piece(p,'Pail',0,31)
  const water=piece(p,'Fill',0,25)
  return (x:number,y:number,r:number,full:number)=>{
    put(p,x,y,r)
    water.alpha=unit(full)
  }
}

// Successive drops leave at different angles and separate under gravity.
export function pour(parent:Container,count=17) {
  const sheet=parent.addChild(new Graphics())
  const drops=Array.from({length:count},()=>sprite(parent,'drop',12))
  return (age:number,x:number,y:number,reach:number,lift:number,duration=.13,flight=.32,drift=0)=>{
    sheet.clear()
    const stream:number[]=[]
    drops.forEach((s,i)=>{
      const u=i/(count-1),t=age-u*duration,f=t/(flight*(1-.22*u))
      s.visible=f>=0&&f<=1
      if(!s.visible) return
      const dx=reach*(1-u*.45),h=lift*(1-u*.8)
      const spread=max(0,f-.21)**2
      const px=x+dx*f+sin(i*28)*spread*62-t*drift
      const py=y*(1-f)-4*h*f*(1-f)+cos(i*7)*spread*22
      put(s,px,py,atan2(-y+4*h*(2*f-1),dx))
      s.setSize(13+6*cos(i*4),7+3*sin(i*9))
      s.alpha=(i===0||i%7===2?1:ease((f-.32)/.15))*(1-ease((f-.84)/.16))
      if(f<.46) stream.push(px,py)
    })
    if(stream.length>=4) {
      sheet.poly(stream,false).stroke({width:11,color:0x126384,cap:'round'})
      sheet.poly(stream,false).stroke({width:8,color:0x18d9ea,cap:'round'})
      sheet.poly(stream,false).stroke({width:3,color:0xdfffff,cap:'round'})
    }
  }
}

function rescue(parent:Container,id:number) {
  const stretcher=group(parent)
  piece(stretcher,'Litter',0,-7)
  const porters=[-1,1].map(side=>{
    const anchor=group(stretcher)
    anchor.scale.set(.76)
    const b=attendant(anchor,anchor,id+side+3,1)
    return {b,anchor,side}
  })
  return (at:number,dt:number,lift:number)=>{
    const enter=ease((at-.85)/.45)
    stretcher.alpha=enter
    stretcher.y=-lift
    for(const {b,side,anchor} of porters) {
      put(anchor,side*(118+(1-enter)*60),lift)
      const {phase,clock}=b.step(dt,true,142,-1,14*(1-lift/32))
      b.figure.scale.x=-1
      b.dress(false,clock,.21*sin(phase))
      const close=side===1?b.right:b.left,away=side===1?b.left:b.right
      close(side*34,-(lift+8)/.76)
      away(-side*51,-37+9*sin(phase))
    }
  }
}

// The rider sits between the saddle and the animal's neck.
export function mount(parent:Container,armoured:boolean) {
  const animal=group(parent)
  const far=piece(animal,'Fin',32,-15,.9)
  far.tint=0x9aaacc
  const tail=piece(animal,'Fin',-66,-13,.83)
  tail.scale.x*=-1
  const flank=piece(animal,'Haunch',-17,-47)
  const rider=group(animal)
  piece(rider,'Seat',-8,-15)
  const near=piece(animal,'Fin',4,-13)
  const neck=group(animal)
  piece(neck,'Walrus')
  if(armoured)piece(neck,'TuskGuard',0,-4)
  function move(phase:number,walk:boolean,drive:number,rear=0) {
    const paddle=walk?sin(phase):0
    const land=walk?max(0,cos(phase*2-.25))**3:0
    const y=land*5-(walk?3:1)*sin(phase*2-.76)
    put(animal,drive*34-9*rear,0)
    put(flank,-17,-47+y*.6-4*rear,-.08*rear+.035*drive)
    put(rider,-29+3*paddle,-57+y*.84-8*rear,-.06*paddle-.12*rear+.06*drive)
    put(tail,-75-4*paddle,-14-5*paddle,.18*paddle)
    put(far,39-17*paddle,-15-12*max(0,-paddle)-23*rear,-.32*paddle-.4*rear)
    put(near,4+23*paddle+9*drive,-15-10*max(0,paddle)-18*rear,.25*paddle-.6*rear)
    put(neck,40+drive*10,-54+y+5*drive-21*rear,.12*drive-.26*rear+.045*sin(phase-.7))
  }
  return {rider,move}
}

function flurry(h:Helper):HelperSprite {
  const root=new Container(), stage=group(root), scale=.69
  const guard=h.kind==='guard'
  const steed=guard?mount(stage,true):null
  const b=attendant(steed?.rider??stage,root,h.id,scale)
  if(steed) b.figure.scale.set(.87)
  const paddle=piece(b.gear,'Oar')
  paddle.anchor.set(.23,.5)
  const tether=b.gear.addChild(new Graphics())
  const pail=bucket(b.gear,.85)
  const spray=pour(stage)
  let bearers:ReturnType<typeof rescue>|undefined
  let stride=0,throwAge=h.act==='splash'?0:1,at=0,act=h.act,brace=act==='hold'?1:0
  function update(h:Helper,dt:number,speed:number) {
    if(h.act==='splash'&&act!=='splash') throwAge=0
    else throwAge+=dt
    if(h.act==='down')throwAge=1
    at=act===h.act?at+dt:0
    act=h.act
    const walk=act==='walk',down=act==='down',splash=throwAge<.64
    const tired=1-unit(h.health),sit=down?ease(at/.29):0
    const lift=down?ease((at-1.28)/.23)*(32+4*sin(at*14)):0
    const exit=down?ease((at-1.51)/.94):0
    brace=unit(brace+(act==='hold'&&throwAge>.41?1:-1)*dt/.16)
    const push=ease(brace)
    const load=splash?pulse(throwAge,0,.11,.12,.24):0
    const cast=splash?pulse(throwAge,.12,.25,.29,.56):0
    stride+=dt*(walk?speed/19:1.5)
    const size=guard?.86:scale
    stage.scale.set(h.face*size,size)
    if(steed) {
      steed.move(h.id+stride,walk,.26*push+cast-.4*load,load)
      steed.rider.parent!.x+=sit*80
      if(down&&b.figure.parent!==stage) stage.addChild(b.figure)
      if(!down&&b.figure.parent!==steed.rider) steed.rider.addChild(b.figure)
      b.figure.x=down?-29-15*sin(sit*PI):0
      b.boots.visible=down
    }
    stage.x=-exit*192*h.face
    stage.alpha=1-ease((exit-.53)/.47)
    b.figure.y=-lift-(guard&&down?57*(1-sit):0)
    const lean=.23*push-.2*load+.26*cast-.24*sit+tired*.08
    const {clock,phase,breath}=b.step(dt,walk&&!guard,speed,h.face,7*push+6*load+32*sit+5*tired,lean,tired*.43,sit)
    b.boots.zIndex=sit>.55?1:0
    const swing=walk?sin(phase-.78):0
    b.dress(h.armour,clock,.23*swing+.38*(load-cast),tired,down)
    const y=b.chest.y+8+3*breath
    const x=-44+(guard?14:36)*push+13*swing
    const wave=sin(clock*10)
    const a=-1.02+push*.92+.04*breath
    put(paddle,x,y,a)
    paddle.visible=push>0
    const hx=55-32*load+54*cast+21*sit-9*swing,hy=y-12-6*swing-11*load-6*cast-18*sit
    const flight=guard?0:unit((throwAge-.205)/.27)
    const toss=4*flight*(1-flight)
    const px=guard&&!down?x-18*push:hx-100*push+36*toss
    const py=guard&&!down?y:hy+2*push-21*toss
    tether.clear()
    if(push||toss) {
      const u=toss?hx:-32,v=toss?hy:b.chest.y-2
      tether.moveTo(u,v).quadraticCurveTo((u+px)/2,py+6,px,py)
        .stroke({color:0x452436,width:5,cap:'round'}).stroke({color:0xeab16b,width:2})
    }
    pail(px,py,-.36*swing-.7*load+(guard?.53:1.98)*cast-.16*push+.61*toss,guard?1:1-pulse(throwAge,.22,.28,.51,.64))
    b.left(x-sit*(24+12*wave),y-sit*(65+13*cos(clock*10)),-.7+sit*(-2+.47*wave),down)
    b.right(hx+(x+56*cos(a)-hx)*push,hy+(y+56*sin(a)-hy)*push,-.9+cast,toss>.28)
    spray(splash&&!guard?throwAge-.215:-1,135,-91,99,55)
    if(down&&at>.85) (bearers??=rescue(stage,h.id))(at,dt,lift)
    else bearers?.(0,0,0)
  }
  update(h,0,0)
  return {root,height:guard?177:120,update,destroy:()=>root.destroy({children:true})}
}
function runner(h:Helper):HelperSprite {
  const root=new Container(), stage=group(root), id=h.id
  const scale=.64+.054*(id*.618%1)
  const b=attendant(stage,root,id,scale,true)
  b.head.scale.set(1-id%3*.04,1+id%2*.03)
  b.lips.rotation=(id%3-1)*.09
  const pails=[-1,1].map(side=>({side,hold:bucket(b.gear,.74),spill:pour(stage,13)}))
  let time=0,release=-1
  function update(h:Helper,dt:number,speed:number) {
    time+=dt
    if(release<0&&h.act==='splash')release=time
    const t=release<0?-1:time-release
    stage.scale.set(scale*h.face,scale)
    const {phase,clock}=b.step(dt,speed>1,speed,h.face,2,id%3*.03)
    b.dress(h.armour,clock,.46+.22*sin(phase-1))
    for(const {side,hold,spill} of pails) {
      const age=t-(side<0?.22:0)
      const tip=pulse(age,.05,.24,.31,.55),swing=sin(phase-.87)*side
      const x=side*(57+25*tip)+11*swing+7,y=b.chest.y-3-14*tip-7*swing
      ;(side<0?b.left:b.right)(x,y,-.74+tip*side)
      hold(x,y,side*tip*2.13+.33*sin(phase-1.7)*side,1-ease((age-.18)/.09))
      spill(age-.19,side*87+7,-81,side*73,26,.12,.27,speed*.31)
    }
  }
  update(h,0,0)
  return {root,height:120,update,destroy:()=>root.destroy({children:true})}
}
function powder(parent:Container,id:number) {
  const chunks=Array.from({length:10},(_,i)=>piece(parent,'Clump',0,0,.26+(i*7%5)*.1))
  return (clock:number,x:number)=>{
    chunks.forEach((s,i)=>{
      const f=(clock*(2.14+i*.08)+i*.37+id*.1)%1
      put(s,x-(54+i*13)*f,-5-4*f*(1-f)*(14+24*sin(i*36)**2),f*5+i)
      s.alpha=1-f**3
    })
  }
}
function snowball(h:Helper):HelperSprite {
  const root=new Container(),stage=group(root)
  const ball=piece(stage,'Snow',0,-78)
  const spin=group(stage)
  spin.y=-78
  for(const [x,y,r] of [[-34,46,.47],[42,-45,-1.7],[59,22,-1.18],[-54,-33,2.3]]) {
    const chip=piece(spin,'Clump',x,y,.68)
    chip.rotation=r
  }
  const b=attendant(spin,root,h.id,1)
  b.boots.visible=b.chest.visible=false
  piece(spin,'Drift',1,24)
  const trail=powder(stage,h.id)
  let angle=h.id*.3,time=0
  function update(h:Helper,dt:number,speed:number) {
    time+=dt
    angle+=speed*dt/77
    stage.scale.x=h.face
    spin.rotation=angle
    const peek=ease((cos(angle-.3)+.76)/1.4)
    const stretch=ease((cos(angle+.42)+.57)/1.4)
    ball.rotation=.04*sin(angle*4)
    b.step(dt,false,0,h.face,0,0,1-stretch)
    b.figure.scale.set(.73)
    put(b.figure,0,68+.7*sin(angle*5))
    b.figure.alpha=unit(peek*5)
    b.dress(h.armour,time,-.55+sin(angle-.4)*.34)
    b.left(-49-66*stretch,-85-22*stretch,-1.6,true)
    b.right(47+65*peek,-69-21*peek,1.76,true)
    trail(time,-26)
  }
  update(h,0,0)
  return {root,height:158,update,destroy:()=>root.destroy({children:true})}
}
function stampede(h:Helper):HelperSprite {
  const root=new Container(),stage=group(root)
  const size=1.19+.11*(h.id*.618%1)
  const beast=mount(stage,false)
  const bank=piece(stage,'Drift',69,-13,.74)
  const trail=powder(stage,h.id)
  let phase=h.id*1.94,time=0
  function update(h:Helper,dt:number,speed:number) {
    time+=dt
    phase+=dt*speed/(22*size)
    stage.scale.set(h.face*size,size)
    const heave=max(0,sin(phase-.71))**3
    beast.move(phase,true,.17*heave,.24*max(0,cos(phase-.4)))
    put(bank,74+6*heave,-13-6*heave,-.11-.2*heave)
    trail(time,101)
  }
  update(h,0,0)
  return {root,height:109*size,update,destroy:()=>root.destroy({children:true})}
}

export function makeHelper(h:Helper):HelperSprite {
  if(h.kind==='walrus')return stampede(h)
  if(h.kind==='snowball')return snowball(h)
  if(h.kind==='runner')return runner(h)
  return flurry(h)
}
