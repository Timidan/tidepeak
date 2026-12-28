import { Graphics } from 'pixi.js'
import type { Body, Dresses, Now, Sheet } from './dress.ts'
import { ease, pulse, unit } from './spring.ts'
import rect from './bosses.json' with { type: 'json' }

export const sheets: Sheet[] = [{url:'art/yeti/bosses.webp',rect}]
const { sin, cos, PI, max, abs } = Math

// Each head carries its own face. Keep the normal blink and mouth off the ink.
function face(b:Body) {
  b.head.visible=false
  return b.joints.skull
}
function blink(n:Now) {
  return max(pulse(n.time%3.65,.18,.26,.31,.42),n.pose==='cooled'?pulse(n.at,0,.05,.25,.46):0)
}
const onRoad=(n:Now)=>n.pose==='walk'||n.pose==='pant'

function origami(b:Body) {
  const skull=face(b)
  const lids=b.sprite(skull,'oriLid',74,21,16,-14)
  const scraps=[-77,69,-88,82,-66,62,-59].map((x,i)=>({
    x,leaf:b.sprite(i%3?b.behind:b.figure,'oriWing',10+(i*7)%14)
  }))
  const folds=b.joints.legs.map(({side,foot,thigh})=>{
    const pleat=b.sprite(thigh,'oriWing',44,23)
    return ()=>{
      const bend=unit((-foot.y-14)/19)
      pleat.rotation=side*(.1+.93*bend)
      pleat.scale.x=side*abs(pleat.scale.x)
      pleat.x=side*(5+8*bend)
      pleat.y=-3+9*bend
    }
  })
  const edge=b.figure.addChild(new Graphics().poly([-2,0,-3,-108,0,-172,3,-123,2,-3]).fill(0xfffef6).stroke({color:0x131224,width:1.4}))
  let age=0, fold=1
  return (n:Now)=>{
    age+=n.dt
    const shut=onRoad(n)&&(n.enemy?.guard??1)<.5
    fold=onRoad(n)?unit(fold+(shut?14:-5)*n.dt):0
    const crease=max(ease(fold),onRoad(n)?1-ease((age-.18)/.54):0)
    b.figure.scale.x*=1-.968*crease+.105*pulse(age,.57,.74,.76,1)
    edge.alpha=ease((crease-.86)/.14)
    edge.scale.x=b.scale/abs(b.figure.scale.x)
    edge.scale.y=-n.head.y/119
    skull.rotation-=crease*.2
    lids.alpha=blink(n)
    for(const bend of folds) bend()
    scraps.forEach(({x,leaf},i)=>{
      const a=n.time*(1.7+i*.08)+i*4.23
      leaf.position.set(x+11*cos(a)+n.head.x*.45,-25-i*21+sin(a)*15)
      leaf.rotation=.47*cos(a*.7)+i
      leaf.height=leaf.width*(.08+.56*abs(sin(a*.8)))
      leaf.alpha=1-crease*.8
    })
  }
}

// Wind-up, release and recovery. A rules countdown takes precedence over the entrance.
function cue(period:number) {
  let age=0,after=10,held=false
  return (n:Now)=>{
    if(!onRoad(n)) return 10
    age+=n.dt
    const e=n.enemy
    // Live snapshots carry the trick clock. In the study, cue it by hand.
    if(e && 'clock' in e && typeof e.clock==='number' && (e.kind==='jackfrost'||e.kind==='legend')){
      if(age<2) return age
      return e.clock<1?1+e.clock:1+e.clock-period
    }
    const live=e && 'clock' in e
    const left=live && (e.kind!=='zeues'||Number(e.clock)<13)?0:e?.held??0
    if(left>0) {
      held=true
      return 1-left
    }
    after=held?1:after+n.dt
    held=false
    if(after<3) return after
    if(live && e.kind==='zeues') return age
    return age%period
  }
}

function jackfrost(b:Body) {
  const skull=face(b), clock=cue(11)
  const lids=b.sprite(skull,'jfLid',75,17,16,-13)
  const branches=[-1,1].map((side,i)=>{
    const branch=b.sprite(b.behind,'jfBough'+i,64,89)
    branch.anchor.set(.13,.95)
    branch.scale.x*=side
    return branch
  })
  const tie=b.sprite(b.torso,'jfTie',28,49,-9)
  tie.anchor.y=.05
  b.sprite(b.torso,'jfScarf',116,31,0,-10)
  const twig=b.sprite(b.figure,'jfPoint',58,32)
  twig.anchor.set(.05,.56)
  b.figure.setChildIndex(twig,b.figure.getChildIndex(b.joints.arms[0].hand))
  const snow=Array.from({length:9},(_,i)=>b.sprite(b.figure,'flake',7+i%4*2))
  return (n:Now)=>{
    const t=clock(n), inhale=pulse(t,.08,.68,.75,.98), point=pulse(t,.73,.98,1.25,1.87)
    skull.rotation-=inhale*.19
    skull.y-=inhale*6
    lids.alpha=max(blink(n),inhale*.85)
    branches.forEach((branch,i)=>{
      const side=i?1:-1
      branch.position.set(b.torso.x+side*30,n.chest-8)
      branch.rotation=side*(.28-.25*inhale+.13*point)+.09*sin(n.phase-.86+i)
    })
    tie.rotation=.23+.28*sin(n.phase-1.1)+.24*point-.15*inhale
    const {x,y}=n.hands.far
    const u=x+(88-x)*point-13*inhale,v=y+(n.chest-38-y)*point-19*inhale
    if(onRoad(n)) b.hold(1,u,v,point*.47)
    twig.visible=onRoad(n)
    twig.position.set(u+2,v)
    twig.rotation=.85*(1-point)-.21
    snow.forEach((s,i)=>{
      const f=unit((t-.94-i*.037)/.49)
      s.alpha=Math.sqrt(sin(PI*f))
      s.position.set(u+55+98*f,v-13-44*f+f*f*(17+i*3)+sin(i*7)*14*f)
      s.rotation=i+f*2
    })
  }
}

function bubble(b:Body) {
  const skull=face(b)
  const film=b.behind.addChild(new Graphics()), rim=b.figure.addChild(new Graphics())
  const drops=Array.from({length:16},(_,i)=>b.sprite(b.figure,'soapDrop',3+i%5))
  let pop=2,full=false,age=0,inflate=1
  return (n:Now)=>{
    age+=n.dt
    const guard=onRoad(n)?n.enemy?.guard??1:0
    if(full&&!guard) pop=0
    else pop+=n.dt
    if(!full&&guard&&age>.05) {
      inflate=0
      pop=2
    }
    full=guard>0
    inflate=unit(inflate+n.dt/.45)
    const curl=full?ease(inflate):1-ease(pop/.26)
    const lift=full?ease(inflate):1-unit(pop/.31)**2
    // Leave room for the film above the head in the entrance close-up.
    if(full && b.root.scale.x<.75) b.figure.scale.set(b.figure.scale.x*.8,b.figure.scale.y*.8)
    film.alpha=rim.alpha=ease(inflate)
    const drift=sin(age*2.3)+.45*sin(age*3.7)
    const land=pulse(pop,.25,.35,.39,.62)
    b.figure.y-=b.scale*lift*(21+6*drift)
    skull.x-=curl*9
    skull.rotation-=curl*.16
    b.torso.alpha=1-.70*curl
    b.joints.arms[0].upper.alpha=.32
    skull.y+=6*land+5*curl
    b.torso.y+=5*land
    for(const {foot,thigh,side} of b.joints.legs){
      foot.x+=(side*22+11-foot.x)*curl
      foot.y+=(-39+side*3-foot.y)*curl
      foot.rotation-=curl*.55
      thigh.alpha=1-curl
      thigh.scale.y*=1-.46*curl
      thigh.y-=12*curl
      thigh.rotation-=curl*.6
    }
    if(curl) for(const {side,hand} of b.joints.arms)
      b.hold(side===1?1:-1,hand.x+(side*45-hand.x)*curl,hand.y+(n.chest+19-hand.y)*curl,side*curl)
    film.clear()
    rim.clear()
    const wear=1-guard
    if(full) {
      const points:number[]=[]
      const squeeze=.09*pulse(age,0,.23,.27,.72)+.024*sin(n.time*4.4)
      for(let i=0;i<72;i++){
        const a=i*PI/36
        const r=86+8*ease(inflate)+3*sin(a*3+age*3)+wear*(4*cos(a*5-age*2)-9*max(0,sin(a*4+age))**6)
        points.push(4+cos(a)*r*(1+squeeze),-91+sin(a)*r*(1-squeeze))
      }
      film.poly(points).fill({color:0x13516c,alpha:.56-.2*wear})
      rim.poly(points).stroke({width:2.2+3*guard,color:0xb3fffa,alpha:.9})
      for(const [i,color] of [0xffb7da,0xffdf78,0x8effcb,0x83baff,0xd099ff,0xff99e0].entries()){
        rim.poly(points.slice(i*24,i*24+26),false).stroke({width:2+3*guard,color,alpha:.25+.6*wear})
      }
      for(const [a,d,w] of [[39,46,4.3],[47,49,3],[7,12,1.7],[27,30,2.8]]) {
        rim.poly(points.slice(a*2,d*2),false).stroke({width:w,color:0xffffff,cap:'round'})
      }
    }
    drops.forEach((s,i)=>{
      const a=i*2.4
      const f=unit(pop/.54)
      if(pop<.54) {
        s.alpha=1-f*f
        s.position.set(cos(a)*(89+60*f),-110+sin(a)*(83+38*f)-29*f+90*f*f)
        s.rotation=a-1.57+f
      } else {
        const q=(age*.93+i*.37)%1
        s.alpha=i<3?sin(PI*q):0
        s.position.set(i===0?skull.x-43:i===1?b.torso.x+36:b.joints.arms[1].hand.x,(i?-38:skull.y+37)+q*q*43)
        s.rotation=0
      }
    })
  }
}

function phantom(b:Body) {
  const skull=face(b)
  const eyes=b.sprite(skull,'mistEyes',41,21,13.5,-13.5)
  const wisps=[-53,17,-26,40,59].map((x,i)=>({x,s:b.sprite(b.behind,'mistTail',31+i*4)}))
  let mist=1,age=0
  return (n:Now)=>{
    age+=n.dt
    const hide=onRoad(n)?max(1-(n.enemy?.seen??1),1-ease((age-.22)/.84)):0
    mist+=(hide-mist)*(1-Math.exp(-n.dt*9))
    const a=n.time*2.3
    b.figure.y-=b.scale*mist*(12+5*sin(a))
    b.figure.alpha=1-.46*mist
    skull.rotation*=.36
    skull.x+=mist*7*sin(a-.47)
    eyes.height=21-18*blink(n)
    for(const {foot,thigh} of b.joints.legs){
      foot.alpha=1-.9*mist
      thigh.alpha=1-.66*mist
      foot.rotation+=mist*.53
    }
    wisps.forEach(({x,s},i)=>{
      const f=(n.time*.53+i*.34)%1
      s.position.set(x+sin(a+i)*14,-8-120*f)
      s.skew.x=.47*sin(a+i*2)
      s.height=63+f*57
      s.alpha=mist*sin(f*PI)
    })
  }
}

function slime(b:Body) {
  const skull=face(b),lid=b.sprite(skull,'gooLid',75,17,16,-13)
  const leaks=[skull,b.joints.arms[1].hand,b.torso,b.joints.arms[0].hand].map((parent,i)=>{
    const drip=b.sprite(b.figure,'gooDrip',8+i%3)
    drip.anchor.y=.05
    return {parent,drip}
  })
  let age=0,lag=0,velocity=0
  const clock=cue(9.6)
  return (n:Now)=>{
    age+=n.dt
    const t=clock(n)
    const sink=pulse(t,.36,.57,.64,1.12)
    const dy=n.chest+68
    for(let dt=n.dt;dt>0;dt-=.016){
      const h=Math.min(.016,dt)
      velocity+=((dy-lag)*119-velocity*8)*h
      lag+=velocity*h
    }
    const jiggle=(lag-dy)*.011
    skull.scale.set(1+jiggle+.13*sink,1-jiggle-.17*sink)
    skull.y+=lag*.53+11*sink
    skull.skew.x=.065*sin(n.phase-.95)
    lid.alpha=blink(n)
    b.torso.scale.x+=.23*sink-jiggle
    b.torso.y+=velocity*.057
    for(const {hand} of b.joints.arms) hand.y+=lag*.5
    leaks.forEach(({parent,drip},i)=>{
      const q=(age*(.68+.081*i)+i*.37)%1
      const fall=unit((q-.71)/.29)
      const x=parent.x+[-39,-8,22,10][i],y=parent.y+[29,13,32,12][i]
      drip.position.set(x-fall*6,y+(2-y)*fall*fall)
      drip.height=11+13*ease(q/.74)-11*ease(fall/.28)
      drip.alpha=1-ease((q-.92)/.08)
      drip.skew.x=.22*sin(n.phase*2-i)*(1-fall)
    })
  }
}

function diamond(b:Body) {
  const skull=face(b)
  const flashes=[[-37,-22],[12,-41],[44,-16],[-12,39],[52,21]].map(([x,y])=>b.sprite(skull,'cutRay',20,20,x,y))
  const chips=Array.from({length:9},(_,i)=>b.sprite(b.figure,'cutChip',5+i%4))
  let last=0,fall=3,age=0
  return (n:Now)=>{
    age+=n.dt
    const hit=n.strike
    if(last<.66&&hit>=.66||age-n.dt<.49&&age>=.49) fall=0
    last=hit
    fall+=n.dt
    const brace=pulse(age,.31,.51,.55,1.1)
    skull.y+=hit*3+brace*6
    skull.rotation+=.07*sin(n.phase-.76)-.16*pulse(age,0,.26,.29,.54)
    for(const {hand,side} of b.joints.arms) if(onRoad(n)){
      b.hold(side===1?1:-1,hand.x+side*12,hand.y+hit*6-23*pulse(age,0,.27,.31,.49))
    }
    flashes.forEach((s,i)=>{
      const light=pulse((n.phase+.1*n.time+i*.33)%(2*PI),1.5,1.76,1.81,2.2)
      s.alpha=max(light,pulse(age,i*.11,.12+i*.11,.13+i*.11,.26+i*.11))
      s.setSize(9+15*s.alpha,13+15*s.alpha)
    })
    chips.forEach((s,i)=>{
      const f=fall-i*.014
      const y=-47+f*(570*f-101-(i*39)%110)
      s.visible=f>=0&&y<0
      s.position.set((i%2?1:-1)*(48+f*(45+i*9)),y)
      s.rotation=f*(i-5)*2+i
      s.alpha=unit(-y/23)
    })
  }
}

function matrix(b:Body) {
  const skull=face(b)
  const tails=[-1,1].map(side=>{
    const tail=b.sprite(b.behind,'mxTail',68,69)
    tail.anchor.set(.5,.09)
    tail.scale.x*=-side
    return tail
  })
  const rain=b.figure.addChild(new Graphics())
  const pieces=[skull,b.torso,...tails,...b.joints.arms.flatMap(a=>[a.upper,a.lower,a.hand]),...b.joints.legs.flatMap(l=>[l.foot,l.thigh])]
  let age=0,split=1
  return (n:Now)=>{
    age+=n.dt
    const lift=pulse(age,.35,.87,.98,1.58)
    const breaking=onRoad(n)&&(n.enemy?.stun??0)>0
    split=unit(split+n.dt*(breaking?2.7:-2.1))
    const f=ease(split)
    skull.rotation=skull.rotation*.33-.21*lift
    tails.forEach((s,i)=>{
      s.position.set(b.torso.x+(i?20:-38),n.chest-7)
      s.rotation=.44+.25*sin(n.phase-1.6+i)+.28*lift
      s.skew.x=.16*sin(n.phase-.7*i)
    })
    pieces.forEach((s,i)=>s.alpha=1-.98*ease((f-(i*7%11)*.039)/.61))
    rain.clear()
    if(!f) return
    for(let j=0;j<8;j++){
      for(let i=0;i<31;i++){
        const x=(i-15)*4.6
        const start=-159+abs(x)*.62+sin(i*17)*12
        const t=(age*(.71+.18*sin(i*21))+i*.383+j*.123)%1
        const y=start+t*(13-start)
        if(f*2<((i*3+j)%9)/9) continue
        rain.moveTo(x,y).lineTo(x,y+2+8*t)
        if((i+j)%3===1)rain.lineTo(x+2,y+2+8*t)
      }
      rain.stroke({color:j===4?0xc4ffde:0x53ff82,alpha:f*(.55+j*.055),width:j%2?2:1.3})
    }
  }
}

function queen(b:Body){
  const skull=face(b), clock=cue(6.3)
  const lid=b.sprite(skull,'royalLid',75,17,16,-13)
  const crown=b.sprite(skull,'royalCrown',93,42,7,-49)
  const train=b.sprite(b.behind,'royalTrain',107,80)
  train.anchor.set(.73,.06)
  const clasp=b.sprite(b.torso,'royalClasp',47,22,6,11)
  const cup=b.sprite(b.figure,'royalTea',41,33)
  const grip=b.sprite(b.figure,'royalGrip',22,24)
  const steam=[0,1,2].map(()=>b.sprite(b.figure,'steam',17))
  return (n:Now)=>{
    const t=clock(n)
    const sip=pulse(t,.14,.98,1.47,2.43)
    const tilt=pulse(t,.84,1.22,1.32,1.72)
    crown.rotation=-.07+.041*sin(n.phase-.83)
    crown.y=-49+1.3*n.strike
    skull.rotation-=tilt*.1
    lid.alpha=max(blink(n),tilt)
    train.position.set(b.torso.x+9,n.chest-24)
    train.rotation=.25+.19*sin(n.phase-1.25)
    clasp.rotation=.09*sin(n.phase-.95)
    clasp.y=11+1.5*sin(2*n.phase-1)
    cup.visible=grip.visible=onRoad(n)
    steam.forEach(s=>s.visible=cup.visible)
    if(!cup.visible) return
    const mouthX=skull.x+24*cos(skull.rotation)-13*sin(skull.rotation)
    const mouthY=skull.y+24*sin(skull.rotation)+13*cos(skull.rotation)
    const x=mouthX+11+30*(1-sip),y=mouthY+10+40*(1-sip)
    const angle=-.57*tilt+.025*sin(n.time*2)
    cup.position.set(x,y)
    cup.rotation=grip.rotation=angle
    const hx=x+16*cos(angle),hy=y+16*sin(angle)
    b.hold(1,hx+6,hy+3,angle)
    b.joints.arms[0].hand.scale.set(-.43,.46)
    grip.position.set(hx,hy)
    steam.forEach((s,i)=>{
      const u=(n.time*.96+i*.33)%1
      s.position.set(x-5+5*sin(u*6+i),y-14-u*32)
      s.alpha=sin(PI*u)*.83
      s.setSize(8+u*10,11+13*u)
    })
  }
}

function zeues(b:Body) {
  const skull=face(b),clock=cue(14.6)
  const plates=[-1,1].map(side=>{
    const plate=b.sprite(b.figure,'zPlate',57,54)
    plate.anchor.set(.71,.62)
    plate.scale.x*=-side
    return plate
  })
  const {hand,lower}=b.joints.arms[1]
  b.figure.setChildIndex(lower,b.figure.children.length-1)
  b.figure.setChildIndex(hand,b.figure.children.length-1)
  const arc=b.figure.addChild(new Graphics())
  let age=0
  return (n:Now)=>{
    age+=n.dt
    const t=clock(n)
    const rise=pulse(t,-.04,.76,.86,1.06), slam=pulse(t,.89,1.075,1.19,1.72)
    const charge=pulse(t,-.1,.74,.98,1.13)
    const lift=sin(PI*rise)
    const {x,y}=n.hands.near
    if(onRoad(n)) b.hold(-1,x+(-81-x)*rise-11*lift-4*slam,y+(n.chest-64-y)*rise-10*slam,-rise*1.8)
    skull.rotation+=slam*.14-rise*.17
    skull.y+=slam*5
    plates.forEach((s,i)=>{
      const side=i?1:-1
      s.position.set(b.torso.x+side*42,n.chest-5-(i?0:rise*13)+slam*5)
      s.rotation=side*(.21*rise-.12*slam+.047*sin(n.phase-i))
    })
    arc.clear()
    if(charge) for(let i=0;i<8;i++){
      const s=plates[i%2],a=i*2.71+sin(n.time*28+i)*.4
      const d=17+charge*(12+sin(n.time*41+i)*8)
      const p=[s.x+cos(a)*9,s.y+sin(a)*9,s.x+cos(a+.25)*18,s.y+sin(a+.25)*18,s.x+cos(a)*d,s.y+sin(a)*d]
      arc.poly(p,false).stroke({color:0xffad32,width:3.5,alpha:charge})
      arc.poly(p,false).stroke({color:0xfffeda,width:1.6,alpha:charge})
    }
    // On a live strike the stage draws the discharge from this fist to the valve.
    const bolt=age>2 && n.enemy && 'clock' in n.enemy ? 0 : pulse(t,.90,.98,1.075,1.27)
    if(bolt){
      const end=hand.x-34*bolt
      const path=[hand.x,hand.y,hand.x-13,hand.y*.62,end+28,hand.y*.65,end,0,end+14,hand.y*.47,end+5,hand.y*.43]
      arc.poly(path).fill(0xffffdb).stroke({width:2.4,color:0xffbb35})
      arc.moveTo(end,0).lineTo(end-14,1).lineTo(end-20,-6).lineTo(end-32,-4).stroke({width:2,color:0xfff897})
    }
  }
}

function legend(b:Body) {
  const skull=face(b),clock=cue(15)
  const links=Array.from({length:11},()=>b.sprite(b.figure,'tideLink',15,12))
  const jewel=b.sprite(b.figure,'tideJewel',22,27)
  jewel.anchor.y=.07
  const crest=b.sprite(b.behind,'tideWave',176,193)
  crest.anchor.set(.6,.96)
  const drops=Array.from({length:18},(_,i)=>b.sprite(b.figure,'tideDrop',5+i%6))
  return (n:Now)=>{
    const t=clock(n),raise=pulse(t,.17,.86,.95,1.39)
    const travel=ease((t-.89)/.92)
    const swell=pulse(t,.12,.87,1.14,1.83)
    skull.rotation-=raise*.22
    for(const {side,hand} of b.joints.arms){
      const x=hand.x+(side*78-hand.x)*raise
      if(onRoad(n)) b.hold(side===1?1:-1,x,hand.y+(n.chest-59-hand.y)*raise,side*1.43*raise)
    }
    const sway=sin(n.phase-.87)*4
    links.forEach((s,i)=>{
      const u=(i-5)*.223
      s.position.set(b.torso.x+35*u+sway*(1-u*u),n.chest-13+(1-u*u)*23+raise*4)
      s.rotation=-u*.93+(i%2?.28:0)
    })
    jewel.position.copyFrom(links[5].position)
    jewel.rotation=.19*sin(n.phase-1.47)+.33*sin(t*6)*swell
    crest.visible=swell>0
    crest.position.set(-51+212*travel,-2)
    crest.setSize(132+travel*100,231*swell)
    crest.rotation=.25*travel
    crest.alpha=1-ease((t-1.46)/.38)
    drops.forEach((s,i)=>{
      const spray=i>=7
      const q=spray?unit((t-.67-(i%6)*.053)/.92):(n.time*(1.08+i*.079)+i*.387)%1
      const side=i%2?1:-1
      s.alpha=sin(PI*q)
      if(spray) s.position.set(-23+q*(48+i*11),-170-4*q*(1-q)*(55+i*2)+150*q*q)
      else s.position.set(skull.x+side*(40+q*46),skull.y+8*i-21-117*q*(1-q)+52*q*q)
      s.rotation=side*(q*3-1)
    })
  }
}

function dam(b:Body) {
  const skull=face(b)
  const wheels=b.joints.arms.map(({upper,side})=>{
    const wheel=b.sprite(b.figure,'damWheel',40,40)
    return {upper,side,wheel}
  })
  for(const {hand} of b.joints.arms) b.figure.setChildIndex(hand,b.figure.children.length-1)
  const stacks=[-1,1].map(side=>{
    const s=b.sprite(b.behind,'damStack',31,side===1?69:81)
    s.scale.x*=-side
    s.anchor.set(.8,.9)
    return s
  })
  const gates=[-1,1].map(side=>b.sprite(b.torso,'damGate',29,40,4+side*14,0))
  const spill=b.figure.addChild(new Graphics())
  const rocks=Array.from({length:13},(_,i)=>b.sprite(b.figure,'damRock',4+i%6))
  const foam=[0,1].map(()=>b.sprite(b.figure,'foam',31))
  const vapour=Array.from({length:6},()=>b.sprite(b.figure,'steam',19))
  let last=0,age=0,impact=3,step=0,opening=0,fall=0
  return (n:Now)=>{
    age+=n.dt
    const heave=pulse(age,.01,.42,.52,.83)
    const slam=pulse(age,.64,.87,.93,1.38)
    if(last<.68&&n.strike>=.68||age-n.dt<.86&&age>=.86){
      impact=0
      step++
    }
    impact+=n.dt
    last=n.strike
    const shake=sin(impact*52)*Math.exp(-impact*8)
    const pressure=ease((n.heat-.08)/.76)*ease((age-.47)/.66)
    opening+=(pressure-opening)*(1-Math.exp(-n.dt*7))
    fall=opening>.045?unit(fall+n.dt/.32):0
    skull.rotation=skull.rotation*.44-.14*heave
    skull.y+=6*slam-5*heave+shake*3
    skull.x+=shake*2
    b.torso.x-=shake*2
    stacks.forEach((s,i)=>{
      s.position.set(b.torso.x+(i?42:-39),n.chest-6)
      s.rotation=(i?.15:-.19)+shake*.028
    })
    for(const {hand,side} of b.joints.arms){
      if(onRoad(n)) b.hold(side===1?1:-1,side*(59+19*heave+9*slam)+b.torso.x+sin(n.phase-.8)*side*6,
        n.chest+26-80*heave+9*slam+sin(n.phase-.5)*8*side,side*(.13+heave*1.1))
    }
    for(const {upper,side,wheel} of wheels) {
      wheel.position.set(upper.x+side*5,upper.y-4)
      wheel.rotation=side*(opening*2.7+shake*.12+.08*sin(n.phase-.5))
    }
    gates.forEach((s,i)=>s.y=4-opening*(i?23:21))
    const x=b.torso.x+3, y=b.torso.y+24-opening*22
    spill.clear()
    foam.forEach((s,i)=>{
      const side=i?1:-1
      const flow=opening*(.91+.09*sin(age*9+i))
      s.visible=fall===1
      if(!fall) return
      const edge:number[]=[],lip:number[]=[],middle:number[]=[]
      for(let k=0;k<=12;k++){
        const f=k/12*fall
        const u=x+side*(12+8*f)+sin(age*13-8*f+i)*f*1.7
        const v=y+(1-y)*f*f
        const width=flow*(12-6*f+3*f**6+sin(f*9-age*14)*1.1)
        edge.push(u-width,v)
        lip.unshift(u+width,v)
        middle.push(u-width*.48,v)
      }
      spill.poly(edge.concat(lip)).fill(0x26cde4).stroke({color:0x17435a,width:1})
      spill.poly(middle,false).stroke({width:3*flow,color:0xcffffd})
      spill.poly(edge,false).stroke({width:1.25*flow,color:0xfffffc})
      s.position.set(x+side*20,1)
      s.setSize(43*flow,flow*(11+3*cos(age*16+i)))
    })
    vapour.forEach((s,i)=>{
      const f=(age*(1.24+.1*i)+i*.429)%1
      s.alpha=opening*sin(f*PI)*.85
      s.position.set(x+(i%2?1:-1)*(13+f*9+sin(f*6+i)*3),y+18-45*f)
      s.setSize(9+f*15,13+22*f)
    })
    rocks.forEach((s,i)=>{
      const f=impact-i*.006
      const side=i%2?1:-1
      const y=f*(340*f-60-(i*43)%78)
      s.visible=f>0&&y<0
      s.alpha=unit(-y/4)
      s.position.set(side*((step%2===i%2?35:49)+f*(54+i*9)),y)
      s.rotation=f*(i+6)*side
    })
  }
}

export const dresses:Dresses={
  origami:{height:349,skin:'ori',gait:'waddle',wear:origami},
  jackfrost:{height:352,skin:'jf',gait:'weary',wear:jackfrost},
  bubble:{height:341,skin:'soap',gait:'weary',lean:-.1,wear:bubble},
  phantom:{height:339,skin:'mist',gait:'weary',lean:-.12,wear:phantom},
  slime:{height:348,skin:'goo',gait:'waddle',crouch:3,tuck:-4,wear:slime},
  diamond:{height:375,skin:'cut',gait:'stamp',lean:-.06,wear:diamond},
  matrix:{height:356,skin:'mx',gait:'drag',lean:-.14,wear:matrix},
  queen:{height:338,skin:'royal',gait:'weary',lean:-.17,iceHeight:16,wear:queen},
  zeues:{height:368,skin:'z',gait:'stamp',lean:-.09,wear:zeues},
  legend:{height:348,skin:'tide',gait:'waddle',lean:-.08,wear:legend},
  dam:{height:520,skin:'dam',gait:'stamp',lean:-.11,tuck:-3,wear:dam},
}
