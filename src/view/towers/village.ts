import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Pt, Tower, TowerKind } from '../../shared/seam.ts'
import { clamp, ease, part } from './art.ts'
import { effect } from './fx.ts'
import { towerStates, type Move } from './states.ts'

export type { Move }
export type Machine = (root: Container, tier: number, muzzle: Pt, t: Tower) => Move

const frames = {
  pipe: [6, 246, 76, 232],
  coral: [94, 246, 96, 182],
  fold: [202, 246, 236, 106],
  keys: [450, 246, 240, 68],
  shell: [702, 246, 140, 76],
  plinth: [854, 246, 344, 204],
  vinyl: [1210, 246, 312, 312],
  arm: [1534, 246, 184, 68],
  singer: [1730, 246, 200, 178],
  lip: [6, 570, 196, 72],
  chest: [214, 570, 268, 90],
  brow: [494, 570, 288, 172],
  cheek: [794, 570, 136, 106],
  whisker: [942, 570, 102, 96],
  snout: [1056, 570, 100, 62],
  fang: [1168, 570, 64, 134],
  chin: [1244, 570, 174, 64],
  basin: [1430, 570, 292, 256],
  glass: [1734, 570, 212, 188],
  hoop: [6, 838, 298, 92],
  lacing: [316, 838, 296, 258],
  throat: [624, 838, 160, 204],
  gullet: [796, 838, 150, 100],
  cradle: [958, 838, 292, 92],
  seal: [1262, 838, 272, 282],
  flipper: [1546, 838, 72, 118],
  finger: [1630, 838, 90, 172],
  gem: [1732, 838, 138, 130],
  frost: [1882, 838, 138, 130],
  orbit: [6, 1132, 280, 132],
  strand: [298, 1132, 28, 240],
  pot: [338, 1132, 324, 210],
  steamBubble: [674, 1132, 34, 34],
  cart: [720, 1132, 328, 122],
  bamboo: [1060, 1132, 154, 44],
  sticks: [1226, 1132, 216, 34],
  sieve: [1454, 1132, 156, 102],
  pin: [1622, 1132, 72, 72],
  spool: [1706, 1132, 208, 208],
  loose: [1926, 1132, 84, 118],
  broth: [6, 1384, 120, 200],
} as const
type Piece = keyof typeof frames
const pieces = {} as Record<Piece, Texture>
const shadows: Texture[] = []
const kinds: TowerKind[] = ['organ','vault','prism','noodle']

export async function load() {
  const {source} = await Assets.load<Texture>('art/towers/village.webp')
  source.autoGenerateMipmaps = true
  for (const name of Object.keys(frames) as Piece[]) {
    pieces[name] = new Texture({source,frame:new Rectangle(...frames[name])})
  }
  for (let i=0;i<20;i++) shadows[i]=new Texture({source,frame:new Rectangle(i%5*150,Math.floor(i/5)*60,150,60)})
}

export function cast(kind: TowerKind, tier: number) {
  return shadows[kinds.indexOf(kind)*5+tier-1]
}

function piece(parent: Container, id: Piece, x: number, y: number, w: number, h: number, ax=.5, ay=.5) {
  const sprite=parent.addChild(new Sprite(pieces[id]))
  sprite.anchor.set(ax,ay)
  sprite.position.set(x,y)
  sprite.setSize(w,h)
  return sprite
}

const group = (parent: Container,x: number,y: number) => parent.addChild(new Container({x,y}))
const push = (a: number, peak: number, end: number) => ease(a/peak)-ease((a-peak)/(end-peak))
const echo = (a: number, speed: number) => a<0 ? 0 : Math.sin(speed*a)*Math.exp(-7*a)

function rig(build: Machine): Machine {
  return (root,tier,muzzle,t) => towerStates(root,build(root,tier,muzzle,t),muzzle)
}
export const machines: Partial<Record<TowerKind, Machine>> = {organ:rig(organ),vault:rig(vault),prism:rig(prism),noodle:rig(noodle)}

function organ(root: Container,tier: number,muzzle: Pt): Move {
  const vinyl=tier===4, choir=tier===5
  const width=[0,110,137,156,150,157][tier]
  part(root,'beam',2,-2,width,32)
  const fold=piece(root,'fold',2,-8,width*.81,36,.5,1)
  const table=group(root,2,-40)
  if (tier<=3) piece(table,'chest',0,-12,width+11,47)
  const pipes: Sprite[]=[], singers: Container[]=[], lips: Sprite[]=[]
  let record: Sprite | undefined, arm: Sprite | undefined
  if (vinyl) {
    piece(table,'plinth',0,-30,180,113)
    const spindle=group(table,-6,-47)
    spindle.scale.y=.62
    record=piece(spindle,'vinyl',0,0,152,152)
    arm=piece(table,'arm',63,-75,88,33,.86,.41)
  } else if (choir) {
    part(table,'frame',0,13,144,150,.5,1)
    for (const [i,x] of [-55,55,0].entries()) {
      const size=[68,75,89][i]
      const top=i===2?-132:-90+i*8
      if(i!==2) piece(table,'pipe',x,-119,12,49,.5,0)
      const head=group(table,x,top)
      singers.push(head)
      piece(head,'singer',0,-5,size,size*.89,.5,0)
      lips.push(piece(head,'lip',0,size*.68,size*.97,16,.5,.22))
    }
  } else {
    for (const dir of [-1,1]) {
      const branch=piece(table,'coral',dir*(width*.45-14),-24,47,78+8*tier,.82,1)
      branch.scale.x*=-dir
      branch.rotation=dir*.12
    }
    const row = (heights: number[],w: number) => {
      heights.forEach((h,i)=>{
        const offset=i-(heights.length-1)/2
        const p=piece(table,'pipe',offset*w*.79,0,w,h,.5,1)
        p.rotation=offset*.069
        pipes.push(p)
      })
    }
    if(tier===1) row([86,122,98],35)
    if(tier===2) row([83,110,143,122,93],29)
    if(tier===3) {
      row([93,128,149,134,106],32)
      row([67,96,88,71],28)
      piece(table,'shell',0,-40,67,37)
    }
  }
  const keys=piece(table,'keys',0,0,width*.95,37)
  return (t,dt,age,shot,time,beat=0)=>{
    const live=clamp(t.power*4)
    const bar=60/85*4
    // Cooldown tells us about the coming stroke. On the workshop bench
    // there is no countdown, so start a fresh bar with each fire event.
    const until=t.cooldown>0 ? t.cooldown : bar-(age%bar)
    const fill=live*ease(1-until/(bar*.75))
    const stroke=push(age,.11,.36)
    const breath=age<.25 ? live*(1-ease(age/.125)) : fill
    fold.height=24+24*breath+live*Math.sin(time*3)*1.2
    table.y=fold.y-fold.height+5+echo(age-.12,25)*3
    keys.skew.x=-.1*stroke
    keys.height=37-6*stroke
    pipes.forEach((p,i)=>{
      const a=age-.02*(i%3)
      p.skew.x=.034*echo(a,28)*(i%2?1:-1)
      p.y=(tier===3&&i>=5?-6:-10)-6*push(a,.09,.28)-1.5*fill
    })
    singers.forEach((s,i)=>{
      const a=age-[.055,.095,0][i]
      const note=push(a,.105,.53)
      s.rotation=.055*Math.sin(beat*Math.PI+i)*live+.14*echo(a,19)
      lips[i].height=11+26*note+5*fill
      s.scale.y=1-.09*note+.03*fill
    })
    if (record && arm) {
      record.rotation+=dt*live*(3.1+.23*Math.sin(beat*Math.PI/2)+.75*stroke)
      arm.rotation=-.94+.30*breath
      arm.y=-75-3*stroke
    }
    muzzle[0]=table.x; muzzle[1]=table.y+keys.height*.38
  }
}

// The far wall stays visible through empty glass. Build the water surface
// from the chord at the actual fill height, including the narrow first inch.
function chamber(root: Container,x: number,y: number,w: number,h: number,net=false) {
  const tank=group(root,x,y)
  tank.scale.set(w/146,h/128)
  piece(tank,'basin',0,0,146,128)
  const water=tank.addChild(new Graphics())
  water.scale.y=.86
  piece(tank,'glass',0,0,106,94)
  if (net) piece(tank,'lacing',0,0,148,129)
  return (amount: number, time: number, slosh: number)=>{
    water.clear()
    if (amount<.003) return
    const level=1-2*clamp(amount)
    const radius=Math.sqrt(1-level*level)*52
    const angle=Math.asin(level)
    water.arc(0,0,52,angle,Math.PI-angle).closePath().fill(0x05c4d4)
      .ellipse(0,52*level,radius,Math.min(5,radius*.16)).fill(0x85fffa)
      .stroke({color:0xecffff,width:2})
    if (amount>.26) {
      water.moveTo(-23,31).quadraticCurveTo(2,42,29,30).stroke({color:0x0a95b9,width:4})
      water.moveTo(-31,23).quadraticCurveTo(-25,31,-9,31).stroke({color:0x66fff5,width:2.4})
      for(let i=0;i<3;i++) {
        const u=(time*(.48+i*.05)+i*.35)%1
        water.circle(18-i*13+Math.sin(u*9)*3,39-u*(33-52*level),1.6+i*.45).fill(0xb2fffd)
      }
    }
    water.rotation=slosh+.032*Math.sin(time*3)
  }
}

function vault(root: Container,tier: number,muzzle: Pt,initial: Tower): Move {
  const blob=tier===4, geyser=tier===5
  const w=blob?198:tier===1?129:148, h=blob?148:119
  piece(root,'cradle',0,-22,w*.92,48)
  const feet=part(root,'beam',0,0,w+6,30)
  const body=group(root,2,-15)
  const spare=tier===3 ? chamber(body,-35,-118,119,128) : null
  const throat=geyser ? piece(body,'throat',26,-108,78,108,.5,1) : null
  const skin=group(body,0,0)
  const fill=chamber(skin,0,-h*.46,w,h,blob)
  if(tier===2||tier===3) {
    piece(skin,'hoop',0,-80,w+7,40)
    piece(skin,'hoop',0,-27,w+4,37)
  }
  const head=group(body,tier===3?18:0,blob?-109:-95)
  const mouth=piece(head,'gullet',0,9,65,15,.5,0)
  const jaw=piece(head,'chin',0,20,76,25)
  piece(head,'brow',0,-20,126,80)
  const fall=root.addChild(effect('fall'))
  fall.anchor.set(.5,0)
  const cheeks=[-1,1].map(dir=>{
    const tusk=piece(head,'fang',dir*38,10,27,62,.5,.08)
    tusk.scale.x*=dir
    const c=group(head,0,0)
    c.scale.x=dir
    piece(c,'cheek',22,3,57,44)
    const whisker=piece(c,'whisker',50,3,44,39)
    whisker.scale.x*=-1
    return {c,dir,tusk}
  })
  piece(head,'snout',0,-12,39,24)
  const drips=Array.from({length:6},()=>root.addChild(effect('bead')))
  let stored=initial.store, released=0, lastShot=0
  return (t,dt,age,shot,time)=>{
    if(shot!==lastShot) {
      released=stored
      lastShot=shot
    }
    stored=clamp(t.store)
    const load=Math.max(stored,released*(1-ease((age-.1)/.83)))
    const strain=ease((load-.89)/.11)
    const shake=strain*(.56+.44*Math.sin(time*6))*Math.sin(time*39)
    const gape=push(age-.028,.17,1.06)
    const kick=push(age-.104,.22,.87)-.26*push(age-.71,.18,.47)
    const bow=load*6+1.9*shake
    feet.height=30-load*6
    feet.skew.y=.014*load
    body.y=-17+bow-5*kick
    body.rotation=.015*shake+.097*kick+.027*echo(age-.56,17)
    body.skew.x=-.09*kick
    skin.scale.set(1+(blob?.095:.02)*load,1-.045*load)
    fill(load,time,.17*echo(age-.12,16))
    spare?.(load,time+.57,-.13*echo(age-.22,13))
    head.y=(blob?-109:-95)+load*5+Math.sin(time*2.5)*1.3-9*gape
    jaw.y=18+29*gape
    mouth.height=12+34*gape
    cheeks.forEach(({c,dir,tusk})=>{
      c.scale.set(dir*(1+.13*load),1+.24*load-.12*gape)
      c.y=Math.sin(time*2.5-.48)*1.3-4*gape
      tusk.rotation=-dir*(.08+.08*gape)
    })
    if(throat) throat.height=98+8*push(age,.105,.29)-10*kick
    body.updateLocalTransform()
    const m=body.localTransform
    const x=throat?throat.x:head.x, y=throat?throat.y-throat.height*.84:head.y+15
    muzzle[0]=m.a*x+m.c*y+m.tx
    muzzle[1]=m.b*x+m.d*y+m.ty
    const surge=ease((age-.076)/.14)*(1-ease((age-.62)/.44))
    fall.visible=surge>0
    fall.position.set(...muzzle)
    fall.rotation=throat ? Math.PI : -.06
    fall.setSize((38+20*load)*surge, (throat?62:12-muzzle[1])*ease((age-.076)/.27))
    drips.forEach((p,i)=>{
      const u=(time*(1.5+i*.04)+i*.37)%1
      const spray=surge>0
      p.visible=spray||load>.63+i*.065
      const dir=i%2?1:-1
      const origin=spray?muzzle[1]:-51
      p.x=(spray?muzzle[0]:0)+dir*(spray?12+u*(27+i*3):w*.415+u*8)
      p.y=origin+(spray?(throat?-221:-48)*u:0)+u*u*(spray?(throat?253:142):69)
      p.setSize(5+i%3,6+u*6)
      p.alpha=ease((1-u)*6)*(spray?surge:1)
    })
  }
}

function prism(root: Container,tier: number,muzzle: Pt): Move {
  const five=tier===4, veil=tier===5
  const size=tier===3?.68:five?.69:.86
  const strands: Sprite[]=[]
  if(veil) part(root,'rack',0,10,183,215,.5,1)
  part(root,'stone',2,14,tier===1?111:139,55,.5,1)
  const fingers=[-1,1,0].map((side,i)=>{
    const p=piece(root,'finger',side*32,-2,42,i===2?53:72,.5,.93)
    p.rotation=side*.26
    return p
  })
  const animals: {base:Container, paws:Sprite[], size:number}[]=[]
  function animal(x: number,y: number,scale: number) {
    const base=group(root,x,y)
    base.scale.set(scale)
    piece(base,'seal',0,0,136,141,56/136,.96)
    const paws=[-1,1].map(side=>{
      const p=piece(base,'flipper',side*29,-21,34,54,.4,.86)
      p.scale.x*=-side
      return p
    })
    animals.push({base,paws,size:scale})
  }
  const lens=group(root,0,-164)
  const ring=tier>1&&!veil ? piece(lens,'orbit',0,0,five?177:121,five?66:47) : null
  const stones=Array.from({length:five?5:1},(_,i)=>{
    const stone=group(lens,0,0)
    const d=five?36+i%2*4:veil?42:tier===1?61:68
    piece(stone,'gem',0,0,d,d*.94)
    const frost=piece(stone,'frost',0,0,d,d*.94,.5,.94)
    frost.y=d*.414
    return {stone,frost,d}
  })
  if(tier===3) {
    animal(-53,-34,.5)
    animal(54,-32,.46)
  }
  animal(0,-48,size)
  if(veil) {
    for(let i=-6;i<=6;i++){
      const length=160-(6-Math.abs(i))*22+8*Math.sin(i*4)
      strands.push(piece(root,'strand',i*12,-184,11,length,.5,0))
    }
  }
  return (t,dt,age,shot,time,beat,sealShare=0)=>{
    const close=push(age-.035,.106,.33)
    const snap=echo(age-.14,32)
    const turn=Math.sin(time*.93+.17*Math.sin(time*1.9))
    fingers.forEach((p,i)=>p.height=(i===2?53:72)-4*push(age-.12,.092,.4))
    animals.forEach(({base,paws,size},i)=>{
      const a=age-i*.026
      const clap=push(a-.026,.097,.32)
      const tilt=Math.sin(time*1.8+i)
      base.skew.x=-.088*turn
      base.scale.x=size*(1-.097*turn*turn)
      base.scale.y=size*(1+.014*tilt-.035*close+.035*snap)
      paws.forEach((p,j)=>p.rotation=(j?1:-1)*(.54+.055*tilt-1.04*clap+.12*push(a,.044,.117)))
    })
    const seal=animals[animals.length-1].base
    seal.updateLocalTransform()
    const m=seal.localTransform
    lens.position.set(m.tx-131*m.c,m.ty-131*m.d-(five?45:veil?18:tier===1?26:29))
    if(ring) ring.skew.y=.08*turn-.12*snap
    stones.forEach(({stone,frost,d},i)=>{
      const click=push(age-i*.059,.079,.19)
      if (five) {
        const angle=i*Math.PI*.4+Math.PI*.5+.22*turn
        const radius=1.13-.13*ease((age-i*.059)/.079)+.13*ease((age-.51)/.24)
        const x=83*radius*Math.cos(angle)
        stone.position.set(x,28*radius*Math.sin(angle)+x*ring!.skew.y)
        stone.rotation=.2*turn+.31*click
      } else stone.rotation=.08*turn-.17*snap
      stone.scale.x=.94+.065*Math.sin(time*2+i)+.12*click
      const frostLevel=Math.max(clamp(sealShare),1-ease((age-.19)/.35))
      frost.height=d*.94*frostLevel
      frost.alpha=ease(frostLevel*4)
    })
    strands.forEach((p,i)=>{
      p.rotation=.054*Math.sin(time*2-i*.34)+.086*echo(age-i*.013,18)
      p.alpha=.72+.2*Math.cos(i*3+time*1.55)
    })
    muzzle[0]=lens.x+stones[0].stone.x
    muzzle[1]=lens.y+stones[0].stone.y
  }
}

// Use the same winding at the lip and at the start of flight.
// The effects pass owns the projectile from age zero.
export function openNet(net: Sprite, progress: number, direction: number) {
  const open=ease(progress/.63)
  net.rotation=direction*(5.8*progress+1.2*open)
  net.setSize(34+86*open,27+69*open)
}

function noodle(root: Container,tier: number,muzzle: Pt): Move {
  const twin=tier===3, snare=tier===4, deluge=tier===5
  const cart=group(root,0,0)
  const w=[0,116,147,136,133,184][tier]
  const bench=tier>1 && !deluge
  piece(cart,'cart',0,13,tier===1?139:169,60,.5,1)
  if(bench) part(cart,'beam',0,-47,184,31)
  if(deluge) part(cart,'frame',0,-22,170,162,.5,1)
  const pot=group(cart,deluge?0:-16,deluge?-109:bench?-97:-76)
  piece(pot,'pot',0,0,w,w*.65)
  const surface=-w*.13
  const bubbles=Array.from({length:5},()=>piece(pot,'steamBubble',0,surface,8,8))
  const steam=[cart.addChild(effect('steam')),cart.addChild(effect('steam'))]
  const px=snare?44:54, py=snare?-108:bench?-97:-78
  if(!deluge) piece(cart,'finger',px,-34,39,-py-16,.5,1)
  const spool=snare ? piece(cart,'spool',px,py,86,86) : null
  const arms=Array.from({length:deluge?0:twin?2:1},(_,i)=>{
    const a=group(cart,px+i*3,py)
    const first=piece(a,snare?'sticks':'bamboo',0,0,snare?119:62,17,.95,.5)
    const end=piece(a,snare?'sticks':'bamboo',0,0,snare?119:59,15,.94,.5)
    const bowl=group(a,0,0)
    piece(bowl,'sieve',0,0,i?58:68,i?36:43,.5,.28)
    const meal=bowl.addChild(effect('net'))
    meal.y=-7
    openNet(meal,0,1)
    const loop=piece(bowl,'loose',-16,-4,21,30,.14,.09)
    return {a,first,end,bowl,meal,loop}
  })
  if(deluge) {
    for(const side of [-1,1]) {
      piece(cart,'finger',side*69,-34,44,96,.5,1)
      piece(cart,'pin',side*69,-107,30,30)
    }
    part(cart,'beam',0,-109,140,21)
    piece(cart,'pin',0,-109,32,32)
  } else piece(cart,'pin',px,py,34,34)
  const drops=Array.from({length:5},()=>piece(cart,'steamBubble',0,0,7,9))
  const spill=deluge ? piece(cart,'broth',0,0,60,100,.36,0) : null
  const tip: Pt=[0,0]
  let dir=1
  return (t,dt,age,shot,time)=>{
    // Cock during the last part of the countdown. Once ready, hold the
    // loaded sieve at the release point until the rules actually send a net.
    const wait=t.cooldown>0 ? t.cooldown : Math.max(0,1.58-age)
    const ready=age>.97&&wait<.29
    const stroke=ready ? -wait : age
    const kick=push(age,.09,.47)
    const flex=echo(age-.056,22)
    const wind=push(stroke+.224,.118,.224)
    if(age>.51||age<.1) dir=Math.cos(t.aim)<0?-1:1
    cart.scale.x=dir
    cart.skew.x=dir*(.033*kick-.015*wind)
    if(spool) spool.rotation=-.42*wind+1.13*push(stroke+.109,.16,.63)+.2*flex
    pot.rotation=deluge ? -.21*wind+1.17*push(age,.17,.79)+.1*flex : .035*flex
    bubbles.forEach((p,i)=>{
      const u=(time*(1.78+i*.12)+i*.42)%1
      p.position.set((i-2)*w*.113,surface+4-10*u*u)
      p.setSize((6+i%3*3)*Math.sin(Math.PI*u),10*Math.sin(Math.PI*u))
      p.alpha=clamp(t.power*3)*(1-kick)
    })
    steam.forEach((p,i)=>{
      const u=(time*(.65+.13*i)+i*.58)%1
      p.position.set(pot.x+(i?25:-28)+16*u*Math.sin(time*2+i),pot.y+surface-14-u*u*69)
      p.alpha=clamp(t.power*3)*.64*Math.sin(Math.PI*u)
      p.setSize(21+u*32,42+u*34)
    })
    arms.forEach(({a,first,end,bowl,meal,loop},i)=>{
      const active=i===(shot+Number(ready))%arms.length
      const draw=active?wind:0
      const scoop=active ? push(stroke+.224,.091,.19)+push(stroke-.246,.25,.68) : 0
      const swing=active ? push(stroke+.11,.17,.55) : 0
      const rest=(twin?(i?.58:1.18):snare?.72:.83)+.024*Math.sin(time*2.9+i)
      const angle=rest*(1-.8*scoop)+(2.07-rest)*swing+.07*flex
      const bend=.08+.48*draw-.13*kick+.05*flex
      first.rotation=angle+bend
      end.rotation=angle-bend
      if(snare) {
        first.rotation=angle+.085+.12*kick
        end.rotation=angle-.085-.12*kick
        bowl.position.set(-105*Math.cos(angle),-105*Math.sin(angle))
      } else {
        end.position.set(-51*Math.cos(first.rotation),-51*Math.sin(first.rotation))
        bowl.position.set(end.x-49*Math.cos(end.rotation),end.y-49*Math.sin(end.rotation))
      }
      bowl.rotation=-.21*draw+.69*swing+.16*flex
      loop.rotation=.23*Math.sin(time*3.6+i)+.98*draw-.87*swing+.4*flex
      meal.alpha=loop.alpha=active&&!ready?ease((age-.456)/.14):1
      meal.setSize(49-15*swing,31-4*swing)
      meal.rotation=-.2*draw+.09*flex
      if(active) {
        tip[0]=a.x+bowl.x+7*Math.sin(bowl.rotation)
        tip[1]=a.y+bowl.y-7*Math.cos(bowl.rotation)
      }
    })
    if(spill) {
      pot.updateLocalTransform()
      const m=pot.localTransform
      tip[0]=m.tx+m.a*w*.4+m.c*surface
      tip[1]=m.ty+m.b*w*.4+m.d*surface
      spill.position.set(...tip)
      spill.setSize(54*push(age,.1,.52),-tip[1]*ease(age/.24))
      spill.rotation=-.42
    }
    cart.updateLocalTransform()
    const m=cart.localTransform
    muzzle[0]=m.a*tip[0]+m.c*tip[1]
    muzzle[1]=m.d*tip[1]
    drops.forEach((p,i)=>{
      const u=(age-i*.022)/.42
      const wasVisible=p.visible
      p.visible=u>0&&u<1
      if(!p.visible) return
      if(!wasVisible) {
        p.position.set(...tip)
        p.rotation=i*.8
      }
      const step=Math.min(dt,u*.42)
      p.x+=step*(76+23*(i*3%5))
      p.y+=step*((u-step/.84)*611-128-23*(i%3))
      p.setSize(5+i%3,6+u*5)
      p.alpha=ease((1-u)*4)
    })
  }
}
