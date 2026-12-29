import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import { type Pt, type Tower, type TowerKind } from '../../shared/seam.ts'
import { WORLD } from '../stage/wide.ts'
import { clamp, ease, part } from './art.ts'
import { effect } from './fx.ts'
import { towerStates, type Move } from './states.ts'

export type { Move }
export type Machine = (root: Container, tier: number, muzzle: Pt, t: Tower) => Move

const frames = {
  lances: [8, 8, 176, 336],
  hoop: [198, 8, 328, 328],
  heart: [540, 8, 264, 308],
  cage: [818, 8, 316, 292],
  spa: [1148, 8, 412, 280],
  samovar: [8, 358, 268, 274],
  lens: [290, 358, 264, 264],
  walrus: [568, 358, 384, 248],
  hut: [966, 358, 324, 244],
  yawl: [1304, 358, 282, 242],
  anchor: [8, 646, 192, 226],
  flame: [214, 646, 170, 216],
  yoke: [398, 646, 372, 216],
  ironPot: [784, 646, 292, 212],
  glassPot: [1090, 646, 292, 212],
  brake: [1396, 646, 148, 198],
  bail: [8, 886, 266, 196],
  swivel: [288, 886, 308, 182],
  basin: [610, 886, 328, 172],
  flange: [952, 886, 172, 172],
  guard: [1138, 886, 180, 170],
  tripod: [8, 1096, 302, 162],
  spout: [324, 1096, 146, 156],
  weight: [484, 1096, 110, 146],
  pool: [608, 1096, 216, 142],
  legs: [838, 1096, 272, 140],
  spill: [1124, 1096, 82, 140],
  lantern: [1220, 1096, 72, 138],
  rib: [8, 1272, 370, 138],
  cord: [392, 1272, 60, 138],
  call: [466, 1272, 86, 130],
  silkA: [566, 1272, 72, 124],
  silkB: [652, 1272, 72, 124],
  saddle: [738, 1272, 158, 122],
  drumCore: [910, 1272, 228, 122],
  frost: [1152, 1272, 196, 98],
  shelf: [8, 1424, 298, 96],
  lid: [320, 1424, 206, 94],
  scoop: [540, 1424, 116, 90],
  spring: [670, 1424, 210, 76],
  flower: [894, 1424, 72, 72],
  link: [980, 1424, 36, 60],
  crank: [1030, 1424, 154, 56],
  grip: [1198, 1424, 76, 50],
}
const shadowY = 1532
type Piece = keyof typeof frames
const textures = {} as Record<Piece, Texture>
const shadows = new Map<TowerKind, Texture[]>()

export async function load() {
  const sheet = await Assets.load<Texture>('art/towers/second.webp')
  sheet.source.autoGenerateMipmaps = true
  const cut = (...rect: number[]) => new Texture({source:sheet.source, frame:new Rectangle(...rect)})
  for (const key of Object.keys(frames) as Piece[]) textures[key] = cut(...frames[key])
  const kinds = Object.keys(machines) as TowerKind[]
  kinds.forEach((kind,row) => {
    shadows.set(kind, Array.from({length:5}, (_,i)=>cut(150*i,shadowY+60*row,150,60)))
  })
}

export function cast(kind: TowerKind, tier: number) {
  return shadows.get(kind)?.[tier-1]
}

function piece(parent: Container, id: Piece, x: number, y: number, w = frames[id][2]/2,
               h = w*frames[id][3]/frames[id][2], ax = .5, ay = .5) {
  const s = parent.addChild(new Sprite(textures[id]))
  s.anchor.set(ax,ay)
  s.position.set(x,y)
  s.setSize(w,h)
  return s
}
const group = (parent: Container,x: number,y: number) => parent.addChild(new Container({x,y}))
const pulse = (age: number,peak: number,end: number) => ease(age/peak)-ease((age-peak)/(end-peak))
const ring = (a: number, rate: number) => a>0 ? Math.sin(a*rate)*Math.exp(-7*a) : 0

// The deck stays at the near edge. Keep the steps and the working side opposite it.
const bathhouse: Machine = (root,tier,muzzle,t) => {
  const spa = tier===5, stable = tier===4
  const hut = group(root,t.x<110 ? -14 : 14,0)
  hut.scale.x = (t.x<110 ? -1 : 1)*[0,.84,.93,1,.94,1][tier]
  hut.scale.y = Math.abs(hut.scale.x)
  const smoke = [-1,1].map(()=>hut.addChild(effect('steam')))
  piece(hut,spa?'spa':'hut',0,spa?-101:-53)
  const curtains = [piece(hut,'silkA',-10,-95,36,61,.5,0),piece(hut,'silkB',23,-97,36,60,.5,0)]
  const gate = stable ? piece(hut,'guard',-32,-38,82,63,0,.5) : null
  if (stable) {
    piece(hut,'saddle',-48,-26,52)
    piece(hut,'lances',72,-90,89,210)
  }
  if (!spa) piece(hut,'walrus',-2,-120)
  if (!stable && !spa) {
    if (tier>1) part(hut,'towel',68,-32,58,52)
    if (tier===3) piece(hut,'pool',48,-6,90)
    else part(hut,'bath',tier===1?57:38,tier===1?-15:-7,62,53)
  }
  if (spa) {
    for (const panel of curtains) panel.y-=22
    part(hut,'towel',4,-30,174,105)
    hut.addChild(...smoke)
  }
  const bell = tier===3 ? piece(hut,'call',-71,-120,40,76,.5,0) : null
  const lamps = (spa ? [-79,80] : [67]).map((x,i)=>piece(hut,'lantern',x,spa?-115:-131,i?36:29,i?69:56,.5,0))
  return (_,dt,age,shot,time)=>{
    muzzle[0]=hut.x+7*hut.scale.x
    muzzle[1]=spa?-46:-16
    const open = ease(age/.11)-ease((age-.49)/.31)
    curtains.forEach((s,i)=>{
      const lag = age-i*.029
      const push = ease(lag/.115)-ease((lag-.49)/.25)
      s.x = (i?23:-10)+(i?1:-1)*push*8
      s.skew.x = (i?1:-1)*(.32*push-.14*ring(lag-.71,18))+.043*Math.sin(time*2.7+i*.8)
      s.width = 36-16*push
    })
    if (gate) { gate.width=82-69*open; gate.skew.y=.76*open-.12*ring(age-.76,25) }
    if (bell) bell.rotation = -.72*ring(age,27)+.23*ring(age-.27,23)
    lamps.forEach((s,i)=>s.rotation=.054*Math.sin(time*2.2+i)+.19*ring(age-.13,14))
    smoke.forEach((s,i)=>{
      const u = (time*(.49+.075*i)+.43*i)%1
      s.position.set((i?1:-1)*(spa?34:70)+21*u*u*Math.sin(time*1.6+i),(spa?-56:-109)-(spa?68:84)*u)
      s.alpha = (.64+.23*open)*Math.sin(u*Math.PI)
      s.setSize(22+29*u,32+56*u)
    })
  }
}

// A pool of cold fire wells up in the bowl. Its heavy ends curl over
// the lip, break loose and spread across the stones.
function bowl(parent: Container, x: number, y: number, scale: number) {
  const hearth = group(parent,x,y)
  hearth.scale.set(scale)
  piece(hearth,'basin',0,18)
  const tongues = [-37,28,-5].map((x,i)=>piece(hearth,'flame',x,7-i*2,62+i*9,80,.5,1))
  const falls = [-51,41].map((x,i)=>{
    const tail = piece(hearth,'spill',x,5-i*3,38,49,.5,0)
    const mist = hearth.addChild(effect('cloud'))
    mist.tint = 0x9eeeff
    return {tail,mist}
  })
  return (time: number,age: number)=>{
    const swell = pulse(age,.21,.66)
    tongues.forEach((s,i)=>{
      const phase = time*(2.85-i*.38)+i*3.7
      s.height = 61+i*16+12*Math.sin(phase)+5*Math.sin(phase*1.71)+17*swell
      s.skew.x = .16*Math.sin(phase-.9)-.04
      s.scale.x = (i===1?-1:1)*Math.abs(s.scale.x)
    })
    falls.forEach(({tail,mist},i)=>{
      const u = (time*(.75+.07*i)+i*.5)%1
      const run = ease(u/.67)-ease((u-.68)/.32)
      tail.height = 29+40*run+22*pulse(age-.16,.28,.69)
      tail.skew.x = .19*Math.cos(time*2+i)
      mist.position.set(tail.x*(1+.43*u*u),27+56*u*u)
      mist.setSize(12+54*u,14+19*u)
      mist.alpha = .79*pulse(u-.22,.5,.78)
    })
  }
}

const brazier: Machine = (root,tier,muzzle,t) => {
  const stand = group(root,t.x<110?-13:13,0)
  const triple = tier===3, core = tier===4, lens = tier===5
  const y = tier===1?-76:triple?-127:lens?-106:-98
  if (tier===1) part(stand,'stone',0,-18,104,71)
  else piece(stand,'legs',0,-24,triple?124:139,triple?85:74)
  const frost = piece(stand,'frost',32,15,65,28,.5,1)
  let animate: (age: number,time: number,aim: number)=>void
  if (core) {
    const cracks = stand.addChild(new Graphics())
    for (const path of [[-28,-6,-58,-14,-67,-7,-102,-14],[-12,-4,-25,7,-8,13,-30,24],[34,4,65,11,74,4,104,9]]) {
      cracks.poly(path,false).stroke({color:0x15405a,width:6}).poly(path,false).stroke({color:0x8dffff,width:3})
    }
    const ice = piece(stand,'heart',0,-121,150,173)
    const cage = piece(stand,'cage',0,-102)
    animate = (age,time)=>{
      ice.height = 166+5*Math.sin(time*2.5)+14*pulse(age,.24,.58)
      cage.rotation = .042*ring(age-.22,37)
      cracks.scale.x = .77+.32*pulse(age-.19,.24,1.04)
    }
  } else if (lens) {
    const hoop = piece(stand,'hoop',0,y)
    const glass = piece(stand,'lens',0,y,136,136)
    const flash = stand.addChild(new Graphics())
    flash.poly([-41,0,4,-20,65,0,1,19]).fill(0x79ffda)
      .poly([-28,-1,13,-8,65,0,5,6]).fill(0xffffff)
    flash.y=y
    piece(stand,'yoke',0,y+37)
    animate = (age,time,aim)=>{
      const focus = pulse(age,.31,.77)
      hoop.rotation = .36*Math.sin(time*1.4)-.18*pulse(age,.15,.3)+.38*focus
      glass.rotation = hoop.rotation
      glass.width = 135-12*Math.sin(aim)**2+6*focus
      flash.rotation=aim
      flash.alpha=.17+.82*focus
    }
  } else {
    if (triple) {
      part(stand,'stem',0,-67,69,124)
      part(stand,'beam',0,-26,151,29)
    }
    const bowls = [bowl(stand,0,y,triple?.73:tier===1?.8:1)]
    if (triple) {
      bowls.push(bowl(stand,-54,-66,.65),bowl(stand,52,-52,.59))
    }
    animate = (age,time)=>bowls.forEach((move,i)=>move(time+i*1.34,age-.08*i))
  }
  stand.addChild(frost)
  return (t,dt,age,shot,time)=>{
    muzzle[0]=stand.x
    muzzle[1]=y
    animate(age,time,t.aim)
    frost.height = 21+6*Math.sin(time*1.3)+16*pulse(age-.31,.43,1.61)
  }
}

// Only the head turns. Project both the seating point and the moving
// socket through the same pivot, including the foreshortening at a turn.
function socket(head: Container, muzzle: Pt, x: number, y: number) {
  head.updateLocalTransform()
  const m = head.localTransform
  muzzle[0] = m.a*x+m.c*y+m.tx
  muzzle[1] = m.b*x+m.d*y+m.ty
}
function face(head: Container, t: Tower, pitch: number) {
  const c = Math.cos(t.aim), side = c<0 ? -1 : 1
  const room = side<0 ? t.x : WORLD.w-t.x
  head.scale.x = side*Math.min(.68+.32*Math.abs(c),Math.max(.58,(room-4)/115))
  head.rotation = side*pitch
}

const kettle: Machine = (root,tier,muzzle,t) => {
  const tall = tier===4, flowers = tier===5, rack = tier===3, pair = tier===2 || rack
  const x = t.x<110 ? -9 : 9
  piece(root,'tripod',x,-25,135,79)
  const pot = group(root,x,-49)
  pot.scale.y = tall ? 1 : .96
  const lidY = tall?-141:-111
  const bail = tall ? null : piece(pot,'bail',-9,-85,122,89,.5,.87)
  if (pair) piece(pot,'spout',42,-88,65,77)
  piece(pot,tall?'samovar':flowers?'glassPot':'ironPot',tall?-19:-6,-42,tall?105:136,tall?135:101,.5,.54)
  const buds = flowers ? [-36,3,31].map((x,i)=>piece(pot,'flower',x,[-41,-58,-28][i],38-i*3)) : []
  const lid = piece(pot,'lid',tall?-19:-6,lidY,tall?80:91,40,.5,0)
  const spring = tall ? piece(pot,'spring',14,-64,73,28,0,.5) : null
  const scoop = tall ? piece(pot,'scoop',82,-72,50,39) : null
  if (!tall) piece(pot,'spout',68,-39,70,76)
  if (rack) piece(pot,'shelf',-8,-117,119,36)
  const queue = rack ? [0,1,2,3].map(()=>pot.addChild(effect('cup'))) : []
  const cups = Array.from({length:pair?2:1},()=>pot.addChild(effect('cup')))
  const steam = [0,1].map(()=>root.addChild(effect('steam')))
  const spills = [0,1,2].map(()=>root.addChild(new Graphics())
    .ellipse(0,0,3,5).fill(0xdc6916).stroke({color:0x682f16,width:1}).circle(-1,-2,1.5).fill(0xffdd88))
  const origin: Pt = [0,0]
  let lastShot=-1, dir=1
  return (t,dt,age,shot,time)=>{
    const dry = t.power<.04
    // The effects renderer takes the seated cup at age zero. Release
    // the pressure from the cocked pose, then refill during cooldown.
    const fill = t.cooldown>0 ? ease(1-t.cooldown/.44) : ease((age-.51)/.49)
    const charge = dry ? 0 : Math.max(fill,1-ease(age/.096))
    const fire = dry ? 0 : pulse(age,.097,.39)-.21*pulse(age-.35,.09,.25)
    const lift = dry ? 0 : 1-ease(age/.28)
    const pitch = (dry?0:.16*Math.sin(t.aim))+(tall?.06:.24)*fire-.09*charge
    face(pot,t,pitch)
    if (bail) bail.rotation=dry?0:-.08*fire+.065*ring(age-.13,20)
    lid.y=lidY-(dry?0:Math.abs(Math.sin(41*time))*(.6+2.4*charge)+6*lift)
    lid.rotation=dry?0:.044*charge*Math.sin(37*time)+.11*ring(age,39)
    buds.forEach((s,i)=>{
      const bloom = dry?0:ease((age-.17*i)/.94)*(.94+.06*Math.sin(time*2+i))
      s.width=(37-i*3)*(.33+.67*bloom)
      s.rotation=i*.65+.44*bloom
    })
    let tip = 80
    if (spring && scoop) {
      spring.width = 73-20*charge+15*fire
      scoop.x = tip = spring.x+spring.width-6
      scoop.rotation = -.17*charge+.49*fire
    }
    const active = pair?shot%2:0
    const mx = active?53:tip, my = active?-131:tall?-91:-80
    socket(pot,muzzle,mx,my)
    if (lastShot!==shot) {
      lastShot=shot
      dir=pot.scale.x
      origin[0]=muzzle[0]
      origin[1]=muzzle[1]
    }
    cups.forEach((s,i)=>{
      const feed = dry ? 0 : i!==active ? 1 : ease((age-.23)/.43)
      const cx=i?53:tip, cy=i?-131:tall?-91:-80
      s.position.set(rack ? 20+(cx-20)*feed : cx-5*(1-feed),
        rack ? -133+(cy+133)*feed*feed : cy+15*(1-feed))
      s.alpha = feed
      if (rack && i===active) s.alpha = dry?0:ease((age-.22)/.04)
      s.rotation = -.08*charge+.07*(1-feed)
    })
    queue.forEach((s,i)=>{
      const u = ease((age-.24-.071*i)/.36)
      const q = i-u
      s.position.set(20-32*q,-133-4.7*q)
      s.setSize(32,29)
      s.alpha = dry?0:i===0?1-ease((age-.22)/.04):i===3?u:1
    })
    steam.forEach((s,i)=>{
      const u = (time*(.96+i*.21)+i*.5)%1
      const m=pot.localTransform
      const sx=lid.x+(i?-28:21), sy=lid.y+28
      s.position.set(x+m.a*sx+m.c*sy+Math.sin(time*3+i)*u*13,pot.y+m.b*sx+m.d*sy-61*u)
      s.setSize((flowers?38:22)*(1+u),21+51*u)
      s.tint = flowers ? 0xffe791 : 0xffffff
      s.alpha = dry?0:(.32+.31*charge+.34*lift)*Math.sin(u*Math.PI)
    })
    spills.forEach((s,i)=>{
      const u=clamp((age-.023*i)/.32)
      s.alpha=dry?0:pulse(u,.15,1)
      s.position.set(origin[0]+dir*(11+(28+13*i)*u),origin[1]-6-(72+21*i)*u+152*u*u)
    })
  }
}

// Link spacing changes as the chain runs through the fairlead. The weight
// hangs vertically even when the rib tilts past the top of its stroke.
function tackle(parent: Container, heavy: boolean) {
  const chain = Array.from({length:7},(_,i)=>piece(parent,'link',0,0,i%2?8:15,21))
  const load = piece(parent,heavy?'anchor':'weight',0,0,heavy?84:47,heavy?97:62,.5,.16)
  return (x: number, y: number, end: number, sway: number) => {
    const drift = (end-y)*Math.sin(sway)
    chain.forEach((s,i)=>{
      s.y=end-5-i*12
      s.visible=s.y>=y-5
      s.x=x+drift*(s.y-y)/Math.max(1,end-y)
      s.rotation=-sway
    })
    load.position.set(x+drift,end)
    load.rotation=-sway
  }
}

const harpoon: Machine = (root,tier,muzzle,t) => {
  const big = tier===4, deep = tier===5, double = tier===2 || tier===3
  const x = t.x<110?-10:10, y = big?-100:deep?-107:-87
  const base = piece(root,'swivel',x,-22,deep?186:146,77)
  const head = group(root,x,y)
  piece(head,'yawl',-7,3,big?147:126,deep?144:119)
  const counter = tier===3 ? tackle(head,false) : null
  const brake = big ? piece(head,'brake',-84,19,64,94) : null
  const wash = brake ? head.addChild(effect('fall')) : null
  if (wash) wash.anchor.set(.5,0)
  const drum = group(head,-9,3)
  drum.scale.set(big?1.24:.97,big?1.49:1)
  piece(drum,'flange',-43,0,43,86)
  piece(drum,'drumCore',-3,0,102,49)
  const wraps = Array.from({length:8},(_,i)=>piece(drum,'cord',-33+9*i,0,29,65))
  const line = drum.addChild(new Graphics())
  const wheel = group(drum,36,-1)
  wheel.scale.x=.68
  const rim=piece(wheel,'flange',0,0)
  const handles = Array.from({length:double?2:1},()=>{
    const bar = piece(wheel,'crank',0,0,80,27,.18,.5)
    const grip = piece(drum,'grip',0,0,32,22,.12,.5)
    return {bar,grip}
  })
  const rib = piece(head,'rib',-4,big?-69:-56,184,68)
  const hook = head.addChild(effect('hook'))
  const anchor = deep ? tackle(root,true) : null
  const drops = [0,1,2].map(()=>root.addChild(effect('bead')))
  const tie: Pt = [0,0]
  return (t,dt,age,shot,time)=>{
    const wind = t.cooldown>0?ease(1-t.cooldown/.43):ease((age-1.06)/.43)
    const cock = Math.max(wind,1-ease(age/.073))
    const kick = pulse(age,.073,.34)-.12*pulse(age-.29,.11,.28)
    const pull = ease((age-.29)/(big?.68:.55))
    const out = ease(age/.24)-pull
    const thump = deep ? ring(age-1.01,37) : 0
    base.y=-22+3*thump
    head.y=y+3*thump+4*pulse(age-.04,.11,.4)
    face(head,t,.29*Math.sin(t.aim)-.11*kick+.035*ring(age-.31,21))
    const phase = -2*Math.PI*(3.8*out+.11*cock)+.21*ring(age-.86,23)
    rim.rotation=phase
    handles.forEach(({bar,grip},i)=>{
      bar.rotation=.87+phase*.5+i*Math.PI
      grip.position.set(wheel.x+34*Math.cos(bar.rotation),wheel.y+50*Math.sin(bar.rotation))
    })
    // Each revolution clears one turn from the near end of the spool.
    const turns = wraps.length-3.8*out
    wraps.forEach((s,i)=>{
      const remain = clamp(turns-i)
      s.visible=remain>0
      s.height=65*remain
      s.y=-32*(1-remain)
      s.skew.x=.043*Math.sin(phase+i*.63)
    })
    rib.x=-4-18*kick-5*cock
    const mx=rib.x+80, my=rib.y-9
    socket(head,muzzle,mx,my)
    const load=ease((age-.8)/.26)
    hook.position.set(mx-16*(1-load),my)
    hook.alpha=load
    hook.setSize(64,35)
    const tx=-35+9*turns, guide=(mx-drum.x-10)/drum.scale.x
    line.clear()
    for (const [color,width] of [[0x311c19,7],[0xf3c578,3.6]]) {
      line.moveTo(tx,-29).quadraticCurveTo(tx+12,-41,guide,(my-drum.y+9)/drum.scale.y)
        .stroke({color,width})
    }
    counter?.(rib.x-67,rib.y+6,-7+34*out,.038*Math.sin(time*2)+.3*ring(age-.08,14))
    if (wash && brake) {
      const stream=pulse(age-.26,.23,.84)
      wash.position.set(brake.x,brake.y+10)
      wash.setSize(20*stream,55*ease((age-.26)/.21))
      wash.alpha=stream
    }
    if (anchor) {
      socket(head,tie,mx-14,my+12)
      const fall=clamp((age-.76)/.25)
      const land=fall*fall-ease((age-1.13)/.45)
      anchor(tie[0],tie[1],Math.max(tie[1]+17,-111+34*land-6*Math.abs(thump)),
        .052*Math.sin(time*2.2)+.28*ring(age,12)+.17*thump)
    }
    drops.forEach((s,i)=>{
      const u=(time*(.64+i*.21)+i*.33)%1
      s.position.set(x+head.scale.x*(-34+i*21),y+(big?46:31)+u*u*52)
      s.setSize(5+2*out,7+4*u)
      s.alpha=(.6+.4*out)*pulse(u,.61,1)
    })
  }
}

function withStates(build: Machine): Machine {
  return (root,tier,muzzle,t) => {
    const move = towerStates(root,build(root,tier,muzzle,t),muzzle)
    return (tower,...args) => {
      if (tower.kind!=='kettle') root.tint=0xffffff
      move(tower,...args)
    }
  }
}
export const machines = {
  bathhouse:withStates(bathhouse), brazier:withStates(brazier),
  kettle:withStates(kettle), harpoon:withStates(harpoon),
}
