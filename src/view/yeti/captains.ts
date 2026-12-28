import { Container, Graphics } from 'pixi.js'
import type { GameState } from '../../shared/seam.ts'
import type { CaptainMakers, Sheet } from './dress.ts'
import { body, group, piece, put, mount, pour } from './helpers.ts'
import { sprite } from './index.ts'
import { ease, pulse, unit } from './spring.ts'

// The common crew atlas is registered once by helpers.
export const sheets: Sheet[] = []
const {sin,cos,PI,max}=Math
type Act=GameState['captain']['act']
type Frame={dt:number;time:number;walk:boolean;face:number;load:number;strike:number;pop:number;splash:number}
function captain(setup:(stage:Container,root:Container,scale:number)=>(f:Frame)=>void,scale=1.14) {
  const root=new Container(),stage=group(root),draw=setup(stage,root,scale)
  let action:Act='idle',t=0,face=1,time=0
  function tick(dt:number) {
    time+=dt
    stage.scale.set(scale*face,scale)
    const splash=action==='splash'?t:-1
    draw({dt,time,face,walk:action==='walk',pop:action==='pop'?t:-1,splash,
      load:pulse(splash,0,.13,.14,.27),strike:pulse(splash,.14,.28,.33,.6)})
  }
  tick(0)
  return {root,tick,act(a:Act,at:number,dir:1|-1){action=a;t=at;face=dir}}
}

function tashi(){
  return captain((stage,root,scale)=>{
    const water=group(stage),pool=water.addChild(new Graphics())
    const board=group(stage)
    const slats=Array.from({length:12},(_,i)=>piece(board,'Slat',i*11,0))
    const roll=piece(board,'Roll',0,0,.74)
    const b=body(stage,root,12,scale,true,'Bathrobe',0xfff5d9,'Purple','Blue',1.21)
    const loadout=piece(b.back,'Stack',-62,-92,.82)
    const beard=piece(b.head,'Beard',12,34)
    beard.anchor.y=.31
    b.head.scale.set(1.07,.97)
    piece(b.head,'Brows',13,-24)
    const brush=piece(b.gear,'Brush')
    brush.anchor.set(.5,.54)
    const mat=piece(b.gear,'Roll',0,0,.74)
    const steam=Array.from({length:7},()=>sprite(stage,'steam',44))
    const surge=[-1,1].map(i=>sprite(stage,'foam',100,29,85*i,0))
    return ({dt,time,walk,face,load,strike,splash,pop})=>{
      const kneel=pulse(pop,0,.36,.92,1.43)
      const rise=pulse(pop,.76,.96,1.01,1.42)
      const {phase,breath,clock,weight}=b.step(dt,walk,145,face,24*kneel+6*strike, .07+.12*kneel-.2*load+.16*strike,kneel*.84)
      const sway=walk?sin(phase-1.2):0
      put(loadout,b.chest.x-57,b.chest.y-29+sway*4,-.59+.08*sway-.03*breath+.13*strike)
      beard.rotation=.08*weight-.12*strike+.045*sin(clock*3-.8)
      const draw=ease((pop-.22)/.58),angle=draw*2*PI+PI
      const x=99*cos(angle),y=34*sin(angle)
      const handX=-55+sway*6-7*load+32*strike
      const tilt=.21+.07*breath+.07*load-.88*strike
      const a=tilt*(1-kneel)-.86*kneel*cos(angle)
      const u=handX*(1-kneel)+(x+sin(a)*59)*kneel,v=(b.chest.y+3)*(1-kneel)+(y-cos(a)*59)*kneel
      put(brush,u,v,a)
      b.left(u,v,a)
      const drop=unit((splash-.14)/.14)
      const fx=54-22*load+21*strike,fy=b.chest.y+14-19*load+23*strike
      b.right(fx,fy,.6*strike,splash>=.26&&splash<.51)
      const laid=pulse(splash,.253,.28,.52,.61)
      put(mat,fx+12,fy+drop**2*20*(1-ease((splash-.28)/.08)),-.37+.38*strike)
      mat.alpha=1-laid
      const length=ease((splash-.26)/.23)
      board.alpha=laid
      put(board,77,-2,-.12)
      slats.forEach((s,i)=>{s.visible=i<length*12})
      put(roll,128*length,-9,PI*.5)
      roll.scale.set((.74-.32*length)/3)
      const flood=pulse(pop,.79,.95,1.14,1.5)
      pool.clear()
      if(draw>0&&pop<1.5) {
        const points=[]
        for(let i=0;i<=draw*64;i++)points.push(-99*cos(i*PI/32),-34*sin(i*PI/32))
        if(points.length>=4)pool.poly(points,false).stroke({color:0xb1ffff,width:6,alpha:1-ease((pop-.87)/.32),cap:'round'})
        pool.ellipse(0,0,125*flood,46*flood).fill({color:0x1ecbd8,alpha:.77*flood}).stroke({width:4,color:0xdfffff,alpha:flood})
      }
      surge.forEach((s,i)=>{
        s.alpha=rise
        s.x=(i?1:-1)*(69+37*rise)
        s.height=20+39*rise
        s.y=-s.height*.4
      })
      steam.forEach((s,i)=>{
        const age=pop>=0?pop-.74-i*.032:splash-.26-i*.023
        const f=unit(age/(pop>=0?.53:.214))
        s.alpha=.92*sin(f*PI)
        put(s,(pop>=0?(i-3)*39:87+16*i)+sin(time*7+i)*8,-12-f*(71+i%3*26),sin(6*f+i)*.3)
        s.setSize(24+f*39,38+f*46)
      })
    }
  })
}

function bram(){
  return captain((stage,root,scale)=>{
    const beast=mount(stage,false)
    const b=body(beast.rider,root,23,scale,true,'Parka',0xffcea0,'Blue','Pink',1.17)
    b.figure.scale.set(.78)
    b.boots.visible=false
    b.head.scale.set(1.14,1)
    b.lips.rotation=-.06
    piece(b.head,'Mane',-4,-39)
    piece(b.head,'Chops',5,28)
    const cord=b.gear.addChild(new Graphics())
    const whistle=piece(b.gear,'Whistle')
    const blast=stage.addChild(new Graphics())
    const snow=Array.from({length:11},(_,i)=>piece(stage,'Clump',0,0,.26+(i%4)*.09))
    let phase=.4
    return ({dt,walk,time,face,pop,load,strike,splash})=>{
      phase+=dt*(walk?7.9:1.65)
      const blow=pulse(pop,.06,.43,.82,1.21)
      const rear=pulse(pop,.22,.58,.63,.8)
      const stomp=pulse(pop,.71,.8,.84,1.18)
      const shove=pulse(splash,.12,.28,.31,.6)
      beast.move(phase,walk||shove>0,shove*1.54-load*.41+stomp*.52,rear+.45*load)
      const dip=9*strike+10*stomp
      const {breath}=b.step(dt,false,0,face,dip,.1+strike*.29-load*.21-rear*.18+.24*stomp,blow*.88)
      b.head.rotation-=.18*blow
      const x=-21+17*strike,y=b.chest.y+13+3*sin(phase-.6)
      cord.clear().moveTo(x,y).quadraticCurveTo(x+39,y+22-18*shove,76,-5)
        .stroke({color:0x341e20,width:7,cap:'round'}).stroke({color:0xcc7740,width:3})
      b.left(x,y,-.63)
      const a=.53-.55*blow+.08*sin(time*5)*(1-blow)
      const wx=63+blow*(b.head.x+40-63),wy=b.chest.y-13-15*blow+2*breath
      put(whistle,wx,wy,a)
      b.right(wx+9*cos(a),wy+10*sin(a)+10,.05-blow*.9)
      blast.clear()
      for(let i=0;i<3;i++){
        const f=unit((pop-.44-i*.105)/.34)
        if(f>0&&f<1)blast.arc(22,-131,28+63*f,-.8,.24).stroke({width:5-3*f,color:0xffefb3,alpha:sin(f*PI),cap:'round'})
      }
      snow.forEach((s,i)=>{
        const t=pop>=0?pop-.8:splash-.28
        const f=unit((t-i*.005)/.26)
        s.visible=f>0&&f<1
        put(s,58+(i%2?1:-1)*(38+6*i)*f,-7-4*f*(1-f)*(12+i*3),f*i)
        s.alpha=1-f*f
      })
    }
  },1.01)
}


function sora(){
  return captain((stage,root,scale)=>{
    const rings=stage.addChild(new Graphics())
    const b=body(stage,root,37,scale,true,'Tunic',0xace9ee,'Pink','Purple',.81)
    b.head.scale.set(.89,.96)
    b.lips.scale.x*=.94
    b.smile.width=52
    piece(b.head,'Flick',-4,-43)
    piece(b.head,'Lash',16,-13)
    const bell=piece(b.back,'Bell',-59,-111,.84)
    bell.anchor.y=.09
    const cans=piece(b.gear,'Cans',0,-80,.84)
    const hammer=piece(b.gear,'Hammer',0,0,.94)
    hammer.anchor.set(.235,.5)
    return ({dt,walk,face,time,splash,pop,load,strike})=>{
      const high=pulse(pop,0,.4,.65,.8),down=pulse(pop,.65,.8,.88,1.43)
      const hit=max(down,strike)
      const beat=sin(time*2*PI*85/60)*(1-high)
      const still=pop>=.4&&pop<.65
      const {phase,weight}=b.step(still?0:dt,walk,145,face,beat*2+hit*13-high*7,.22*hit-.12*high-.1*load,hit)
      const sway=walk?sin(phase-.38):0
      b.head.rotation+=beat*.05
      const t=pop>=0?pop-.8:splash-.28
      const knock=t>0?sin(t*30)*Math.exp(-t*9):0
      put(bell,b.chest.x-49,b.chest.y-38+weight*4,.37+sway*.21+.5*knock+.28*hit)
      put(cans,b.chest.x,b.chest.y-13+beat*2,weight*.15+knock*.24)
      const x=-23+5*sway+high*73+44*load+21*hit
      const y=b.chest.y+12+2*beat-42*high-23*load-8*hit
      // Stop the bottom corner on the slate, then let the bell and cords catch up.
      const angle=-.06-.98*load-1.31*high+hit*.215-.14*knock+.035*sway
      const gripY=y+hit*(-31-111*sin(angle)-y)
      put(hammer,x,gripY,angle)
      b.left(x,gripY,angle-.94)
      b.right(x+48*cos(angle),gripY+48*sin(angle),angle-.94)
      rings.clear()
      if(t>0)for(let i=0;i<3;i++){
        const f=unit((t-.047*i)/(pop>=0?.51:.21))
        if(!f||f>=1)continue
        const r=(pop>=0?271:104)*(1-(1-f)**2)
        rings.ellipse(110,0,r,r*.33).stroke({color:i===1?0xffce5b:0xdffffd,width:(7-i*2)*(1-f),alpha:1-f*f})
      }
    }
  },1.09)
}


function kael(){
  return captain((stage,root,scale)=>{
    const b=body(stage,root,48,scale,true,'Bib',0xffdbad,'Pink','Blue',1.07)
    b.head.scale.set(1.04,.91)
    piece(b.head,'Cap',-7,-48)
    piece(b.head,'Freckles',14,4)
    const hose=b.gear.addChild(new Graphics())
    const disk=group(b.gear)
    const wheel=piece(disk,'Wheel',0,0,.88)
    const nozzle=piece(b.gear,'Nozzle',0,0,.83)
    nozzle.anchor.set(.24,.5)
    const jet=pour(stage,27)
    return ({dt,walk,face,time,load,strike,pop,splash})=>{
      const open=ease((pop-.13)/.64)
      const burst=pulse(pop,.75,.81,1.03,1.46)
      const kick=pulse(pop,.78,.89,.92,1.39)
      const hard=pop>=0
      const jerk=pulse(splash,.26,.33,.35,.59)
      const lean=.16*load-.18*jerk+.1*sin(PI*open)-.42*kick
      const {phase,weight,breath}=b.step(dt,walk,145,face,load*7+jerk*4+kick*9,lean,max(jerk,kick))
      const x=b.chest.x-31-7*jerk-17*kick,y=b.chest.y+5-5*burst
      const sway=walk?sin(phase-.81):0
      put(disk,x,y)
      const angle=-open*2*PI-.39*strike+.12*sway
      wheel.rotation=angle
      const nx=b.chest.x+62-7*load+9*strike-19*kick
      const ny=b.chest.y+6-7*sway+5*load-16*strike-34*burst+burst*3*sin(54*time)
      const a=.13-.24*strike-.36*burst+.04*breath
      put(nozzle,nx,ny,a)
      const pull=burst+.75*strike
      hose.clear()
      for(const [color,width] of [[0x121528,22],[0x20606a,16],[0x46aeb2,7]]) {
        hose.moveTo(-40+b.chest.x,b.chest.y-20)
          .bezierCurveTo(-119,b.chest.y-18,-101+weight*7,-4-sway*8,x,y)
          .bezierCurveTo(x+58,y+8-14*pull,nx-32,ny+18-24*pull,nx,ny).stroke({width,color,cap:'round'})
      }
      b.left(x+33*cos(angle+2.71),y+33*sin(angle+2.71),angle*.19-.6)
      b.right(nx,ny+8,a-.63)
      jet(hard?pop-.789:splash-.265,nx+45*cos(a),ny+45*sin(a),hard?236:147,hard?92:36,hard?.32:.093,hard?.36:.23)
    }
  },1.09)
}


function mina(){
  return captain((stage,root,scale)=>{
    const b=body(stage,root,56,scale,true,'Silk',0xffd7ef,'Purple','Pink',.92)
    b.head.scale.set(.94,.96)
    piece(b.head,'Bun',-23,-46)
    const pins=[-1,1].map(side=>{
      const pin=piece(b.head,'Pin',-29,-46,side===1?.79:.94)
      pin.anchor.y=.89
      return pin
    })
    piece(b.head,'Lash',15,-13)
    b.lips.rotation=-.055
    const tray=group(b.gear)
    const pots=['China','Jade','Oolong'].map((k,i)=>piece(tray,k,0,0,[.61,.78,.55][i]))
    piece(tray,'Tray')
    const rain=Array.from({length:27},()=>piece(stage,'Tea'))
    return ({dt,walk,face,time,load,strike,pop,splash})=>{
      const crouch=pulse(pop,0,.24,.26,.43),reach=pulse(pop,.25,.49,.97,1.42)
      const catchUp=pulse(pop,1.06,1.19,1.23,1.46)
      const {phase,weight,breath}=b.step(dt,walk,145,face,12*crouch-4*reach+8*catchUp,.12*strike-.19*load-.21*reach+.13*catchUp,catchUp)
      pins.forEach((s,i)=>s.rotation=(i?.16:-.92)+.13*weight+.07*sin(time*6+i)+.18*(crouch+catchUp))
      const sway=walk?sin(phase-.83):0
      const f=unit((pop-.4)/.72),flight=4*f*(1-f)
      const x=34+sway*4+reach*19-10*load,y=b.chest.y+35-13*reach+breath
      // The tray passes outside her right cheek. The pots keep rising after it turns.
      put(tray,x+flight*(106+92*(1-flight)),y-flight*164,.043*sway-.05*strike-.18*flight)
      pots.forEach((pot,i)=>{
        const loose=unit((pop-.4)/(.73+i*.03))
        const arc=4*loose*(1-loose)
        const lob=i===2?strike:0
        put(pot,(i-1)*(48+arc*17)+lob*24,-[22,26,21][i]-arc*(19+i*14)-57*lob,arc*(.44+i*.41)-.56*lob)
        // The stage takes over the bouncing teapot from the release frame.
        pot.alpha=i===2?1-pulse(splash,.275,.286,.48,.6):1
      })
      b.left(x-38,y+3,-.39-.82*reach,flight>.04)
      b.right(x+43+strike*21,y+3-55*strike,-.51+strike*1.08,flight>.04||strike>.76)
      rain.forEach((s,i)=>{
        const t=pop-.745-(i*13%19)*.015
        const x0=107+46*(i%3),vx=sin(i*9)*357-119
        const vy=-59-13*(i%7)
        const py=-245+vy*t+1580*t*t
        s.visible=t>0&&py<0
        if(!s.visible)return
        put(s,x0+vx*t,py,Math.atan2(vy+3160*t,vx))
        s.setSize(10+i%6+17*t,6+i%5)
      })
    }
  },1.03)
}

export const makers: CaptainMakers = {tashi,bram,sora,kael,mina}
