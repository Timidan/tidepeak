import { Container, Graphics, type Sprite } from 'pixi.js'
import { type Pt, type Tower } from '../../shared/seam.ts'
import { WORLD } from '../stage/wide.ts'
import { part, clamp, ease } from './art.ts'
import { effect } from './fx.ts'

type Move = (t: Tower, dt: number, age: number, shot: number, time: number) => void
const group = (parent: Container, x: number, y: number) => parent.addChild(new Container({x,y}))
const pulse = (t: number, peak: number, end: number) =>
  ease(t / peak) - ease((t-peak)/(end-peak))

// Foreshorten through a turn. Only the swivel changes sides, never the footing.
function swivel(head: Container, aim: number) {
  const x = Math.cos(aim)
  head.scale.x = (x < 0 ? -1 : 1) * (.56 + .44*Math.abs(x))
}

function tip(head: Container, muzzle: Pt, x: number, y: number) {
  head.updateLocalTransform()
  const p = head.localTransform
  muzzle[0] = p.a*x + p.c*y + p.tx
  muzzle[1] = p.b*x + p.d*y + p.ty
}

export function siphon(root: Container, tier: number, muzzle: Pt): Move {
  const long = tier===4, high = tier>=3
  const seat = high ? -82 : tier===2 ? -84 : -76
  if (high) part(root,'boiler',0,14,132,114,.5,1)
  else if (tier===2) part(root,'brace',8,14,94,114,.5,1)
  else part(root,'stem',0,14,74,108,.5,1)
  const head = group(root, tier===2 ? -3 : 0, seat)
  let x = 77, y = -75
  if (tier===5) {
    part(head,'split',0,0,142,142,.21,1)
    x=100; y=-82
  } else if (long) {
    part(head,'neck',4,2,72,95,.5,1)
    part(head,'needle',-66,-87,210,55,0,.5)
    x=137; y=-87
  } else if (high) {
    part(head,'pump',0,0,145,137,.36,1)
    x=76; y=-90
  } else if (tier===2) {
    part(head,'lash',0,0,119,127,.19,1)
    x=81; y=-85
  } else part(head,'elbow',0,0,111,105,.22,1)
  const outlets = (tier===5 ? [-1,0,1] : [0]).map(i=>{
    const meniscus = head.addChild(new Graphics())
    const w = long ? 4 : tier===5 ? 6 : 9
    meniscus.moveTo(-w,0).quadraticCurveTo(-w,17,w,0)
      .quadraticCurveTo(0,-3,-w,0).fill(0x159ca7)
      .moveTo(-w,0).quadraticCurveTo(0,-3,w,0).stroke({color:0xdaf9f8,width:2})
    meniscus.position.set(x-8*Math.abs(i)-(tier===1 ? 4 : 1),y+44*i+(long ? 2 : 9))
    const jet = head.addChild(effect('jet'))
    jet.anchor.set(.03,.5)
    jet.position.set(meniscus.x,y+44*i)
    jet.rotation = .27*i
    return {meniscus,jet}
  })
  const beads=Array.from({length:5},()=>root.addChild(effect('bead')))
  let running=false, elapsed=0, air=1, ox=0, oy=0, dir=1
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  return (t,dt,age) => {
    const ready = ease(t.power*2.7)
    const charge = pulse(age,.064,.108)
    const kick = pulse(age-.055,.049,.18) - .27*pulse(age-.18,.052,.145)
    swivel(head,t.aim)
    // A long barrel near a cliff turns into depth as it aims outwards.
    const room = head.scale.x<0 ? t.x : WORLD.w-t.x
    if (long || tier===5) head.scale.x *= Math.max(.52,clamp((room-8)/(x+15)))
    head.rotation = Math.sign(head.scale.x)*(.31*Math.sin(t.aim) - .15*kick + .17*(1-ready))
    head.skew.x = -(charge*.11-kick*.18)*Math.sign(head.scale.x)
    head.scale.y = 1-.07*charge+.055*kick-.12*(1-ready)
    outlets.forEach(({meniscus,jet},i)=>{
      const a = age-i*.046
      const fill = ready * (a<.098 ? .44+pulse(a,.064,.108)*.56 : .46*ease((a-.14)/.21))
      meniscus.visible = fill>.06
      meniscus.scale.set(.76+.24*fill,.38+.62*fill)
      jet.setSize(64*pulse(a-.055,.055,.14),long ? 8 : 18)
      jet.alpha = ready
    })
    tip(head,muzzle,x,y)
    elapsed+=dt
    if(running?t.power<.1:t.power>.1){
      running=!running
      air=elapsed>.36?0:1
      ox=muzzle[0];oy=muzzle[1];dir=Math.sign(head.scale.x)
    }
    air+=dt
    for(let i=0;i<beads.length;i++){
      const d=beads[i], u=(air-i*(running?.019:.076))/(running?.19:.36)
      d.visible=!reduce.matches && u>=0 && u<1
      if(!d.visible)continue
      const speed=running?63+7*i:69*(1-i/4)**2
      d.position.set(ox+dir*speed*u,oy+9-(running?46-i*8:16-i*3)*u+(running?67:141)*u*u)
      d.setSize(17-i,13+16*u)
      d.rotation=-dir*(1-u)
      d.alpha=clamp((1-u)*5)
    }
  }
}

export function mortar(root: Container, tier: number, muzzle: Pt): Move {
  if (tier===5) return lobber(root,muzzle)
  const double = tier===3, heavy = tier===4
  const mount = heavy ? -56 : double ? -97 : -67
  part(root,'rocker',0,19,126, (19-mount)*1.25,.5,1)
  const head = group(root,0,mount)
  const chute = tier===2 ? part(head,'chute',-40,-62,92,84) : null
  if (chute) chute.scale.x *= -1
  const tubs: Sprite[] = []
  if (double) {
    part(head,'beam',0,20,157,42)
    tubs.push(part(head,'bucket',-57,-3,103,108,.2,.67))
    tubs.push(part(head,'barrel',8,0,118,119,.28,.65))
  } else if (heavy) {
    tubs.push(part(head,'bowl',0,0,175,164,.5,.85))
  } else {
    const size = tier===2 ? 145 : 123
    tubs.push(part(head,tier===1?'bucket':'tub',-15,0,size,size,.23,.68))
  }
  const snow = head.addChild(effect('slush'))
  return (t,dt,age,shot) => {
    swivel(head,t.aim)
    const a = age/(heavy ? 1.3 : 1)
    const load = pulse(a,.14,.22), slam = pulse(a-.129,.095,.34)
    const rock = slam - .26*pulse(a-.34,.125,.34)
    head.rotation = Math.sign(head.scale.x)*(.19*Math.sin(t.aim)+.23*(1-clamp(t.power*3)))
    tubs.forEach((tub,i) => {
      const firing = !double || i===shot%2
      tub.rotation = firing ? .22*load-.41*rock : .06*rock
    })
    if (chute) chute.rotation = -.18*load+.05*rock
    const x = heavy ? 0 : double ? shot%2 ? 52 : -26 : 30
    const y = heavy ? -77 : -63
    const u = a>.5 ? 0 : clamp((a-.165)/.155)
    snow.position.set(x+u*28,y+load*6-u*(80-34*u))
    snow.setSize((heavy ? 65 : 38)*(1+.09*load), (heavy ? 59 : 36)*(1-.24*load+.17*slam))
    snow.alpha = a>.5 ? ease((a-.62)/.41) : clamp((1-u)*3)
    tip(head,muzzle,x,y)
  }
}

export function bell(root: Container, tier: number, muzzle: Pt): Move {
  if (tier===5) return drum(root,muzzle)
  const choir = tier===4, wide = tier>=3
  const h = [0,164,186,200,216][tier]
  part(root,wide?'rack':'frame',0,14,wide?174:119+14*tier,h,.5,1)
  const top = 14-h
  const instruments: Sprite[] = []
  const ropes = root.addChild(new Graphics())
  const pivot = choir ? 11 : 46
  const radius = choir ? 116 : wide ? 113 : tier===1 ? 77 : 88
  const angles = choir ? [-.78,-.39,-.045,.255,.52] : wide ? [-.76,-.01] : [-.61]
  angles.forEach((angle,i)=>{
    const x = pivot+radius*Math.sin(angle), y = -11-radius*Math.cos(angle)
    if (choir) {
      const d = 57-6*i
      ropes.moveTo(x,top+26).lineTo(x,y-d*.8).stroke({width:5,color:0x402513})
      instruments.push(part(root,'cup',x,y-d*.91,d,d*1.38,.47,0))
    } else {
      const d = wide ? (i ? 67 : 101) : tier===1 ? 94 : 115
      if (wide) ropes.moveTo(x,top+22).lineTo(x,y-d*.27).stroke({width:7,color:0x382211})
      instruments.push(part(root,'gong',x,y-d*.43,d,d,.5,.07))
    }
  })
  if (wide) part(root,'beam',0,-12,156,33)
  const pedal = tier>1 ? part(root,'pedal',pivot,-11,wide ? 73 : 92,wide ? 42 : 55,.62,.67) : null
  const hammer = part(root,'hammer',pivot,-11,wide?39:34,radius*1.32,.5,.95)
  muzzle[0]=0; muzzle[1]=top+h*.6
  return (t,dt,age) => {
    const lock = pulse(age,.092,.17)
    const delay = choir ? .094 : .165
    const at = age-.17, last = delay*(angles.length-1)
    if (pedal) pedal.rotation = -.25*lock+.11*pulse(age-.085,.09,.29)
    instruments.forEach((s,i)=>{
      const lag = at-i*delay
      const ring = lag<0 ? 0 : Math.exp(-lag*5)*Math.sin(lag*33)
      s.rotation = -.16*ring
      s.skew.x = .13*ring
    })
    let contact = angles[0]
    for (let i=1;i<angles.length;i++) contact += (angles[i]-angles[i-1])*ease(at/delay-i+1)
    const swing = ease((age-.075)/.095)-ease((at-last)/.24)
    const rest = wide ? -.77 : .19
    hammer.rotation = rest + (wide?-.28:.36)*lock + (contact-rest)*swing
      + .075*pulse(at-last,.042,.16) + .18*(1-clamp(t.power*3))
  }
}

export function wheel(root: Container, tier: number, muzzle: Pt, initial: Tower): Move {
  if (tier===4) return turbine(root,muzzle,initial)
  const mist = tier===5, twin = tier===3
  const size = [0,116,146,147,0,121][tier]
  const y = 3-size*.5
  const chute = part(root,'flume',19,11,109,tier===1?164:190,.5,1)
  const stream = effect('fall')
  stream.anchor.set(.5,0)
  stream.position.set(-14,chute.y-chute.height*.77)
  stream.rotation = .47
  const rims: Sprite[] = []
  function rim(x: number, cy: number, diameter: number, simple: boolean) {
    const axle = group(root,x,cy)
    axle.scale.x = .79
    rims.push(part(axle,simple?'rotor':'buckets',0,0,diameter,diameter,simple?.5:.60,.51))
  }
  if (twin) {
    rim(24,y-15,size*.95,true)
    part(root,'axle',1,y-4,92,49)
  }
  const x = twin ? -25 : -6
  rim(x,y,size,tier===1)
  root.addChild(stream)
  const crank = mist ? part(root,'axle',14,y,58,27,.32,.5) : null
  const bellow = mist ? part(root,'bellows',33,-46,78,101,.5,1) : null
  const horn = mist ? part(root,'horn',28,-139,108,91,.22,.53) : null
  const spray = root.addChild(effect('spray'))
  spray.anchor.set(.03,.5)
  const drops = Array.from({length:7},(_,i)=>({p:root.addChild(effect('bead')),u:i/7}))
  let angle = initial.id*.87, speed = initial.power*2
  return (t,dt,age,shot,time) => {
    speed += ((t.power<.05?0:t.power*2.75)-speed)*(1-Math.exp(-dt*(t.power>.05?4:2.7)))
    if(speed<.04)speed=0
    angle += dt*speed*(1+.075*Math.sin(6*angle)+.045*Math.sin(time*4))
    rims.forEach((r,i)=> r.rotation = -angle+i*.42)
    stream.visible = t.power>.02
    stream.setSize(43*Math.sqrt(clamp(t.power))*(1+.11*Math.sin(time*11)), y-stream.y+20)
    drops.forEach((drop,i)=>{
      drop.u += dt*(2.2+i*.12)
      if (drop.u>=1 && t.power>.06) drop.u %= 1
      const {u,p} = drop
      p.visible = u<1
      if (!p.visible) return
      const v = 15+i*3
      p.position.set(x-size*.33-u*v,y+size*.21-u*34+u*u*95)
      p.alpha = clamp(speed)*clamp((1-u)*5)
      p.setSize(6+i%4,8+6*u*u)
    })
    muzzle[0]=x; muzzle[1]=y
    const dir = Math.cos(t.aim)<0 ? -1 : 1
    if (horn && bellow && crank) {
      const pump = pulse(age,.13,.34)
      crank.rotation = .28*Math.sin(angle*2)
      bellow.height = 89+9*Math.cos(angle*2)-24*pump
      horn.y = bellow.y-bellow.height+6
      horn.rotation = dir*(-.32-.18*pump)
      horn.scale.x = Math.abs(horn.scale.x)*dir
      muzzle[0]=horn.x+dir*66*Math.cos(horn.rotation)
      muzzle[1]=horn.y+dir*66*Math.sin(horn.rotation)
    }
    const burst = pulse(age-(mist ? .09 : .025),.09,.27)*clamp(t.power*3)
    spray.position.set(...muzzle)
    spray.rotation = horn ? horn.rotation : -.42*dir
    spray.setSize((mist ? 107 : 76)*burst,60*burst)
    spray.scale.x = dir*Math.abs(spray.scale.x)
    spray.alpha = clamp(burst*2)
  }
}

// Lift from the back of the machine. After release the block follows its
// trajectory independently while the lever recoils against the stop.
function lobber(root: Container, muzzle: Pt): Move {
  part(root,'rocker',0,16,130,132,.5,1)
  const arm = group(root,0,-89)
  const spoon = part(arm,'spoon',0,0,159,57,.11,.5)
  spoon.scale.x *= -1
  const ice = part(arm,'block',0,0,53,53)
  return (t,dt,age)=>{
    swivel(arm,t.aim)
    const release = 1.37
    const rest = .56-.19*Math.sin(t.aim)
    const swing = pulse(age-.15,.16,.71)
    const angle = rest-.53*pulse(age,.15,.28)+(release-rest)*swing+.14*pulse(age-.31,.062,.17)
    spoon.rotation = angle
    const u = age>.8 ? 0 : clamp((age-.31)/.29)
    const a = u>0 ? release : angle
    const x = -109*Math.cos(a)+27*Math.sin(a)
    const y = -109*Math.sin(a)-27*Math.cos(a)
    ice.position.set(x+u*136,y-146*u+139*u*u)
    ice.rotation = a+u*2.9
    ice.alpha = age>.8 ? ease((age-.89)/.22) : clamp((1-u)*4)
    tip(arm,muzzle,x,y)
  }
}

function drum(root: Container, muzzle: Pt): Move {
  part(root,'pit',-11,22,143,83,.5,1)
  part(root,'rack',7,-7,167,185,.5,1)
  const skin = part(root,'drum',-31,-89,123,128)
  const ram = part(root,'log',63,-166,78,99,.5,0)
  muzzle[0]=0; muzzle[1]=-96
  return (t,dt,age)=>{
    const hit = pulse(age-.135,.133,.39)
    ram.skew.x = .35*pulse(age,.13,.25)-.31*hit+.11*pulse(age-.41,.13,.43)
    const a = Math.max(0,age-.232)
    const impact = Math.sin(a*38)*Math.exp(-a*10)
    skin.width = 123-15*impact
    skin.x = -31-5*impact
  }
}

function turbine(root: Container, muzzle: Pt, initial: Tower): Move {
  part(root,'pumpCase',-9,16,128,142,.5,1)
  part(root,'riser',1,-110,84,106,.18,1)
  const hub = group(root,13,-44)
  hub.scale.x=.78
  const impeller = part(hub,'vanes',0,0,79,79)
  const jet = root.addChild(effect('fall'))
  jet.anchor.set(.5,0)
  jet.position.set(52,-177)
  let speed = initial.power
  muzzle[0]=52; muzzle[1]=-177
  return (t,dt,age)=>{
    speed += ((t.power<.05?0:t.power)-speed)*(1-Math.exp(-dt*3.4))
    if(speed<.012)speed=0
    impeller.rotation += dt*speed*(5.3+.4*Math.sin(impeller.rotation*6))
    jet.visible = speed>.045
    jet.setSize(52*clamp(speed)*(1+.08*Math.sin(impeller.rotation*3)+.43*pulse(age,.14,.36)),183)
  }
}
