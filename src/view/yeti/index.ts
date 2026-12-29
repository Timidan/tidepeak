import { Assets, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js'
import type { Enemy, EnemyKind, GameState, Traits, YetiPose } from '../../shared/seam.ts'
import type { MakeCaptain, YetiSprite } from '../parts.ts'
import { ENEMIES } from '../../sim/data.ts'
import * as climbers from './climbers.ts'
import * as bosses from './bosses.ts'
import * as captains from './captains.ts'
import * as helpers from './helpers.ts'
import { fit, lookOf, ones } from './ones.ts'
import type { Body, Dress, Sheet, Now } from './dress.ts'
import { auras, hats, crownSocket, shirts, eyeVariants } from './traits.ts'
import { ease, pulse, springs, swingAt, unit } from './spring.ts'
import { strideFor } from './stride.ts'
import atlas from './atlas.json' with { type: 'json' }

const textures: Record<string, Texture> = {}
const offsets: Record<string, number[]> = atlas.offsets
let pending: Promise<void> | undefined
export function loadYetis(): Promise<void> {
  const sheets = [{url:'art/yeti/parts.webp',rect:atlas.rect as Record<string,number[]>},...captains.sheets,...helpers.sheets]
  return pending ??= Promise.all(sheets.map(loadSheet)).then(()=>{}).catch(error => { pending = undefined; throw error })
}
/** Everyone who climbs. The title shows none of them. */
export const loadClimbers = () => Promise.all([...climbers.sheets,...bosses.sheets].map(loadSheet))

async function loadSheet({url,rect}:Sheet) {
  const sheet = await Assets.load<Texture>(url)
  sheet.source.autoGenerateMipmaps = true
  for (const [name, [x,y,w,h]] of Object.entries(rect)) {
    textures[name] = new Texture({ source:sheet.source, frame:new Rectangle(x,y,w,h) })
  }
}

let rare:Promise<void>|undefined
export function loadOnes() {
  return rare ??= loadSheet(ones).catch(error=>{rare=undefined; throw error})
}

const {sin, cos, PI, max} = Math
const TAU = PI * 2
export function sprite(parent:Container,name:string,w:number,h?:number,x=0,y=0) {
  const s = parent.addChild(new Sprite(textures[name]))
  s.anchor.set(.5)
  s.setSize(w,h ?? w*s.texture.height/s.texture.width)
  s.position.set(x,y)
  return s
}
function decal(parent:Container,name:string,w:number,h:number) {
  const [x,y] = offsets[name]
  return sprite(parent,name,w,h,x,y)
}

const colors: Record<string,number> = {
  White:0xffffff, Gray:0xb4aea9, 'Light Purple':0xd0b0ff, Pink:0xffa9b8,
  Orange:0xff964a, Fuscia:0xff5f9d, Beige:0xffdda9, Blue:0x6abfff
}
const pad = (value:string) => value==='Purple'||value==='Pink' ? value : 'Blue'
type Act = GameState['captain']['act']
type Motion = YetiPose | Act

const dresses = {...climbers.dresses,...bosses.dresses}
const gaits = ['weary','stamp','waddle','drag','wipe','look']
function rig(t:Traits, kind?:EnemyKind|'lofi') {
  const one=!kind||kind==='walker'?lookOf(t.one):undefined
  const dress:Dress|undefined = one ?? (kind && kind!=='lofi' ? dresses[kind] : undefined)
  const hero=kind==='lofi', boss=!!kind&&!hero&&!!ENEMIES[kind as EnemyKind].boss, fast=kind==='sprinter', boil=kind==='boilover'
  const height=dress?dress.height:boss?340:hero?196:boil?206:fast?133:170
  const root=new Container(), figure=root.addChild(new Container()), behind=figure.addChild(new Container())
  const skin=dress?.skin??(boss?'rock':'')
  const fur=one?.fur ?? colors[t.fur] ?? 0xffffff
  const aura=boss||dress?.bare?undefined:auras[t.aura]
  const lights=figure.addChild(new Container())
  if(aura==='portal'||aura==='sunlight') {
    const light=sprite(lights,'glow',245,245,0,-97)
    light.tint=aura==='portal'?0x19eaff:0xffc533
    if(aura==='portal') sprite(lights,'halo',153,166,0,-95).tint=0x38efff
  } else if(aura==='aurora') sprite(lights,aura,184,119,0,-106)
  else if(aura) {
    for(const sign of [-1,1]) {
      const big=aura==='flame'
      const spark=sprite(lights,aura,big?43:28,undefined,sign*69,-92+sign*20)
      spark.rotation=sign*.28
    }
  }
  const seed=t.id*.618033989%1
  const scale=height/170*(hero||boss?1:.946+seed*.108)
  const gait=strideFor(root,t.id,scale,hero,boss,fast||dress?.gait==='fast',dress?.gait==='fast'?5:dress?.gait?gaits.indexOf(dress.gait):-1,dress?.slide)
  const spring=hero?springs(root,sprite):null
  const hot:{art:Sprite;level:number;coat?:boolean}[]=[]
  const level:Record<string,number>={head:0,upper:.22,body:.34,lower:.44,hand:.57,fist:.57,leg:.63,foot:.75}
  function joint(name:string,w:number,h:number) {
    const group=figure.addChild(new Container())
    if (skin==='rock') sprite(group,'cold'+name,w,h)
    const material=!boss&&!dress?.skin&&textures[t.fur+name]?t.fur:skin
    const art=sprite(group,material+name,w,h)
    if (dress?.skin) {
      // The custom boss skins lose their hot edges from crown to soles.
      if (textures[skin+'hot'+name]) hot.push({art:sprite(group,skin+'hot'+name,w,h),level:boss?.75-level[name]:level[name]})
    }
    else if (boss) hot.push({art,level:level[name]})
    else if(!hero) {
      const hair=!!textures['singe'+name]
      if(hair) art.tint=fur
      const flush=sprite(group,hair?name:'blush'+name,w,h)
      hot.push({art:flush,level:level[name],coat:hair})
      if(hair) hot.push({art:sprite(group,'singe'+name,w,h),level:level[name]})
    }
    function move(x:number,y:number,r=0,sx=1,sy=1) {
      group.position.set(x,y)
      group.rotation=r
      group.scale.set(sx,sy)
    }
    return Object.assign(move,{group})
  }
  const steam=Array.from({length:hero||dress?.quiet?0:boil?9:boss?5:4},()=>sprite(figure,'steam',34))
  const air=hero||boss||dress?.quiet?null:figure.addChild(new Graphics())
  const legs=[-1,1].map(side=>({side,foot:joint('foot',boss?62:56,29),thigh:joint('leg',boss?50:44,50)}))
  const arm=(side:number)=>({side,upper:joint('upper',boss?49:39,50),lower:joint('lower',boss?45:35,47)})
  const far=arm(1)
  const torso=joint('body',boss?119:104,90)
  const shirt=!boss&&!dress?.bare&&shirts[t.clothes]?sprite(figure,shirts[t.clothes],111,82):null
  const near=arm(-1)
  const towels=hero?['towelL','towelR'].map(k=>{
    const s=sprite(figure,k,45,83)
    s.anchor.set(.5,.06)
    return s
  }):[]
  const headJoint=joint('head',120,110)
  const head=figure.addChild(new Container())
  const curls=hero||boss||dress?.quiet?[]:[-1,1,-1].map(()=>sprite(head,'curl',19))
  const face=boss?'Pink':pad(one?.face??t.face)
  decal(head,'pad'+face,72,40)
  const flush=decal(head,'flushed',72,40)
  const eyes=head.addChild(new Container())
  const look=fast?'wild':boss?'normal':one?.eyes??eyeVariants[t.eyes]
  for(const side of [-1,1]) {
    const x=side===-1?-1:31, y=side===-1?-10:-12, w=side===-1?36:29
    if(look==='wild'||look==='cross'||look==='blank') {
      const tall=look==='wild'
      sprite(eyes,'wild',w,tall?27:21,x,tall?y-3:y)
      if(look!=='blank') {
        const pupil=x+(tall?5:-side*8)
        sprite(eyes,'pupil',12,15,pupil,tall?y-3:y)
        sprite(eyes,'shine',4,4,pupil+2,tall?y-7:y-4)
      }
    } else if(look==='ice'||look==='green') {
      const g=sprite(eyes,'glow',65,45,x,y)
      g.tint=look==='green'?0x38ff50:0x00ffff
      const beam=sprite(eyes,'beam',w,11,x,y)
      beam.rotation=-.07
      if(look==='green') beam.tint=0x75ff58
    } else if(look==='gold') sprite(eyes,'coin',w-3,w-3,x,y)
  }
  const blink=decal(head,'blink'+face,64,14)
  blink.anchor.y=0
  blink.y=-14
  const sweat=hero||boss||dress?.quiet?[]:[-1,1,-1].map(()=>sprite(head,'drop',8))
  const expression=one?.mouth??t.mouth
  const lips=decal(head,'lip'+pad(expression.split(' ')[0]),76,31)
  lips.anchor.y=0
  lips.y=1
  const mouth=sprite(head,'open',59,14,15,15)
  const tongue=sprite(head,'tongue',28,5,15,19)
  if(look==='patch') sprite(head,'patch',55,31,6,-13)
  if(look==='goggles') sprite(head,'goggles',91,41,9,-14)
  const hatName=boss||dress?.bare?undefined:hats[t.head]
  const hat=hatName?sprite(head,hatName,...crownSocket[hatName]):null
  const cloud=hatName==='cloud'
  const smile=expression.endsWith('Smile')
  const yell=expression.endsWith('Yelling')
  const smirk=expression.endsWith('Smirk')||expression.endsWith('Frown')
  const bubbles=Array.from({length:boil?7:0},(_,i)=>{
    const b=sprite(figure,'bubble',12+i%4*2)
    const glint=sprite(figure,'shine',5)
    return {b,glint}
  })
  const lever=sprite(figure,'lever',100,19)
  lever.anchor.set(.03,.5)
  const ladle=hero?figure.addChild(new Container()):null
  const water=ladle?sprite(ladle,'ladle',246,57):null
  if(ladle&&water) {
    const bowl=sprite(ladle,'emptied',246,57)
    bowl.anchor.set(.31,.5)
    water.anchor.copyFrom(bowl.anchor)
    ladle.setChildIndex(water,1)
  }
  const cork=fast?sprite(figure,'cork',72):null
  const cup=sprite(figure,'cup',34)
  // Bring a wiping forearm in front of the face only during contact.
  const under=figure.getChildIndex(near.lower.group)
  const over=figure.getChildIndex(cup)
  const hands=[far,near].map(a=>({...a,shoulderX:0,shoulderY:0,hand:joint(hero||boss?'fist':'hand',boss?44:28,boss?44:26),
    grip:!hero&&!boss?joint('fist',27,26):null}))
  const drops=Array.from({length:dress?.quiet?0:10},()=>sprite(figure,'drop',13,9))
  let freezeIndex=t.id%3
  const ice=sprite(root,'ice'+freezeIndex,215*scale,226*scale,0,9*scale)
  ice.anchor.set(.5,.96)
  const shell=sprite(root,'shell'+freezeIndex,214*scale,(dress?.iceHeight??219)*scale)
  shell.visible=false
  const plunge=hero?root.addChild(new Graphics().rect(-320,-405,660,408).fill(0xffffff)):null
  if(plunge) plunge.visible=false
  function bend(arm:typeof hands[number],hx:number,hy:number,rotation:number,grasp:boolean,reach=0,wiping=false) {
    const {side,upper,lower,hand,grip:clasp,shoulderX,shoulderY}=arm
    const elbowX=(shoulderX+hx)/2+side*(7+reach*24+2*sin((time+seed*6)*4))
    const elbowY=(shoulderY+hy)/2+(motion==='walk'&&!hero?4+reach*7:11)
    const a=-Math.atan2(elbowX-shoulderX,elbowY-shoulderY)
    const b=-Math.atan2(hx-elbowX,hy-elbowY)
    const length=Math.hypot(hx-elbowX,hy-elbowY)+23
    upper((shoulderX+elbowX)/2,(shoulderY+elbowY)/2,a-.29*side,-side,(Math.hypot(elbowX-shoulderX,elbowY-shoulderY)+23)/50)
    lower((hx+elbowX)/2,(hy+elbowY)/2,b-.11*side,-side,length/47)
    if(wiping) {
      const layer=reach>.34?over:under
      if(figure.getChildIndex(lower.group)!==layer) figure.setChildIndex(lower.group,layer)
    }
    hand(hx,hy,rotation,grasp?0:-side,grasp?0:1)
    clasp?.(hx,hy,rotation,grasp?-side:0,grasp?1:0)
  }
  function hold(side:-1|1,x:number,y:number,angle=0) {
    const arm=hands[side===1?0:1]
    bend(arm,x,y,angle,!!arm.grip)
  }
  const body=():Body=>({hold,root,figure,head,torso:torso.group,behind,scale,sprite,joints:{
    skull:headJoint.group,
    arms:hands.map(({side,upper,lower,hand})=>({side,upper:upper.group,lower:lower.group,hand:hand.group})),
    legs:legs.map(({side,foot,thigh})=>({side,foot:foot.group,thigh:thigh.group}))
  }})
  let worn=dress?.wear?.(body())
  const told:Now={phase:0,strike:0,dt:0,time:0,heat:0,wet:false,frozen:false,pose:'pant',at:0,speed:0,face:1,head:{x:0,y:0,tilt:0},chest:0,hands:{near:{x:0,y:0},far:{x:0,y:0}}}
  let motion:Motion=hero?'idle':'pant', faceDir=1, at=0, time=0, crank=0
  let carry=0, started=false, windup=0, knock=0, lookUp=0, shakeOff=0
  let heat=kind&&!hero?1:0, wet=false, frozen=false
  function draw(dt:number,speed:number) {
    ice.visible=frozen
    if (frozen) return
    time+=dt
    if (!hero) at+=dt
    const clock=time+seed*6
    const walk=motion==='walk', tub=motion==='tub', pant=motion==='pant', cheer=motion==='cheer'
    const cooled=motion==='cooled', operate=motion==='operate'
    const splash=motion==='splash', pop=motion==='pop'
    if(hero) {
      if(!started) carry=walk?1:0
      else carry=unit(carry+(walk?dt/.25:-dt/(splash?.16:.25)))
      started=true
    }
    const wind=splash?pulse(at,0,.14,.15,.27):windup
    const swing=splash?pulse(at,.15,.30,.33,.60):knock
    const dive=pop?pulse(at,.13,.34,.70,.82):0
    const launch=pop?unit((at-.69)/.66):0
    const rise=4*launch*(1-launch)
    const beat=time*TAU*85/60+seed*.65
    const breath=sin(clock*(pant?5.7+seed:3.3))
    const shudder=cooled?pulse(at,0,.05,.09,.16):0
    const shake=cooled?pulse(at,.08,.14,.29,.48):0
    const twist=shake*sin(49*at)+shakeOff
    const soak=clock%4.4
    const sink=tub?pulse(soak,.12,.66,1.11,1.9):0
    const sip=tub?pulse(soak,1.98,2.63,3.11,3.88):0
    const jump=cheer?max(0,sin(beat-.35))*(.77+.23*sin(clock*2.3)):0
    const flying=dress?.flight&&(told.enemy?.high??1)>0
    const stride=gait(walk&&!flying,dt,hero?145*root.scale.x:speed,faceDir)
    const {style,shift,weight,bob,strike,phase}=stride
    const wipe=!dress?.slide&&walk&&style===4&&!fast?pulse((time+seed*.8)%3.7,.35,.83,1.27,1.73):0
    const glance=hero?lookUp:dress?.gait!=='fast'&&!dress?.slide&&walk&&style===5&&!hero?pulse(clock%3.1,.4,.97,1.28,1.97):0
    if(operate) crank+=dt*unit(speed)*(1+seed*.16)
    const work=crank%2.12
    const pull=operate?pulse(work,.24,.82,1.03,1.35):0
    const strain=pull*sin(work*39)*.8
    const release=operate?pulse(work,1.03,1.29,1.79,2.12):0
    // The shoulders slump and the arms settle as the last heat leaves.
    // Keep the feet on their original distance-driven stride.
    const climbing=!boss&&told.enemy&&(walk||pant)
    const tired=climbing?ease(1-heat):0
    const lean=(climbing&&walk&&!flying?.12*heat-.09*tired:0)+(dress?.lean??0)+(dress?.slide?0:stride.lean)+swing*.21-wind*.19+pull*.16-.1*release
    const dip=pop?13*(pulse(at,0,.12,.15,.26)+pulse(at,1.26,1.35,1.36,1.5)):0
    const sway=shift+twist*7+(cheer?sin(beat*.5+seed*5)*9:0)
    const crouch=cheer?max(0,sin(beat+1.03))**5:0
    const chest=(dress?.crouch??0)-68+bob*(1-.48*tired)+12*tired+dip+7*crouch-breath*(pant?4:1.6)+5*wind+7*shudder+strain+pull*4
    const follow=walk?sin(phase*2-.82)*3:0
    const x=sway*.76+lean*59+twist*8-glance*12+wipe*5
    const y=chest-47+(dress?.tuck??0)+follow+sip*4+twist*2-heat*4+glance*5-4*jump
    const tilt=lean*.64+twist*.39-sip*.2-glance*.28+(walk?sin(phase-.51)*.065:sin(clock*2)*.025)+
      (cheer?.21*sin(beat+seed*5):0)+shudder*.21
    figure.visible=dive<.86
    if(plunge&&plunge.visible!==(dive>0)) {
      plunge.visible=dive>0
      figure.mask=dive>0?plunge:null
    }
    figure.rotation=faceDir*dive*(at<.6?.65:-.09)
    figure.scale.set(faceDir*scale*(1-.12*dive),scale*(1-.08*dive))
    figure.position.set(0,scale*((tub?38+13*sink-2*sin(beat):0)-jump*(19+seed*12)-rise*103+dive*196))
    for (const {art,level,coat} of hot) {
      // Water climbs from the ankles to the crown. Reuse the fur layer for wet tips.
      const fade=boss?ease((heat-level)/(1-level)):ease((heat-.3-level*.52)/.38)
      if(coat){
        const drenched=climbing?ease((.3+level*.52-heat)/.3):0
        art.tint=drenched?0x86ebff:boil?0xff4829:0xff7941
        art.alpha=drenched?.83*drenched:fade*(boil?1:.84)
      }else art.alpha=fade
    }
    for(const foot of stride.soles) {
      if(flying) {
        const kick=clock*7+sin(clock*3)
        foot.x+=foot.side*16*cos(kick)-24
        foot.y+=foot.side*13*sin(kick)-8
        foot.roll=.49+.32*sin(kick)*foot.side
      }
      const {side,x:fx,y:fy,roll,knee}=foot
      const leg=legs[side===-1?0:1]
      const shown=tub?0:1
      const hip=side*23+sway, dy=fy-chest-13
      leg.foot(fx,fy,roll,shown,shown)
      leg.thigh((fx+hip)/2+knee*.46,(fy+chest+11)/2,-Math.atan2(fx-hip,dy),shown,
        shown*(Math.hypot(fx-hip,dy)+14)/50)
    }
    const belly=walk?sin(phase*2-1.2)*2:0
    torso(sway+lean*11,chest+belly,lean*.64-weight*.04,1+strike*.045,tub?.62:1+breath*.026-strike*.055)
    lights.y=sin(clock*2.6)*5
    lights.rotation=.06*sin(clock*2)
    lights.alpha=tub?0:.89
    if(shirt) {
      shirt.visible=!tub
      shirt.position.set(sway+lean*11+2,chest+4+belly)
      shirt.rotation=lean*.64-weight*.04
      shirt.setSize(111+4*strike,82+2*breath-4*strike)
    }
    towels.forEach((s,i)=>{
      s.position.set(sway+(i?24:-26),chest-33+i*5)
      s.rotation=(i?-.06:.13)+(walk?.24*sin(phase-.8-i*.52):.044*breath)+swing*.32-rise*.4
    })
    headJoint(x,y,tilt)
    head.position.set(x,y)
    head.rotation=tilt
    const blinkTime=(time+t.id*.243)%3.7
    const shut=max(pulse(blinkTime,.1,.19,.22,.32),shake,wind,wipe,sink*.83)
    blink.height=14*(look==='squint'?max(.64,shut):shut)
    blink.visible=look==='squint'||shut>.03
    eyes.alpha=1-shut
    flush.alpha=heat*.89
    curls.forEach((s,i)=>{
      s.alpha=heat*.87
      s.position.set([-47,37,-52][i],[-24,-32,10][i])
      s.rotation=[-1.39,.8,-1.89][i]+.28*sin(clock*6+i)+follow*.061
      s.scale.y=(.11+.12*heat)*(1+.13*sin(clock*7+i*3))
    })
    const rest=hero||tub?0:yell?1:smile?.52:0
    const open=cooled?ease((at-.38)/.16):max(rest,pant?.33+.29*breath:cheer?jump:tub?sink*.6:pop?rise:operate?pull*.54:swing)
    lips.rotation=smirk&&!cooled?-.105:0
    lips.y=smirk&&!cooled?2.5:1
    lips.height=31+open*5
    mouth.visible=open>.04
    mouth.width=yell&&!cooled?41:59
    mouth.height=2+open*(yell&&!cooled?21:14)
    mouth.y=17-open*2+(smirk&&!cooled?2:0)
    mouth.rotation=lips.rotation
    tongue.visible=open>.68
    tongue.y=15+open*4
    if(hat&&hatName) {
      hat.y=crownSocket[hatName][3]+(cloud||hatName==='halo'?4*sin(4*clock):strike*2)
      hat.rotation=-.32*tilt+.035*sin(time*4)
    }
    cup.visible=tub
    cup.position.set(x+49-30*sip,y+45-21*sip)
    cup.rotation=-sip*.67
    lever.visible=operate
    lever.position.set(45,-4)
    lever.rotation=-1.09-pull*.83+strain*.025-.07*pulse(work,1.31,1.41,1.44,1.59)
    if(cork) {
      cork.visible=walk||pant
      cork.position.set(-38+weight*4,chest+16)
      cork.rotation=.31+weight*.16
    }
    // Rotate about the gripping hand when changing shoulders. Let the free
    // hand catch the shaft after it has passed the face.
    const grip=splash?swingAt(at):{angle:.16+.042*breath-rise*.46,x:-15,y:chest+3}
    if(windup || knock) {
      grip.angle+=-1.38*windup+.065*knock
      grip.x+=31*windup+21*knock
      grip.y+=-9*windup-39*knock
    }
    const shoulder=ease(carry)
    const transfer=sin(PI*shoulder)
    grip.angle+=shoulder*(-PI+.54+follow*.014-grip.angle)
    grip.x+=shoulder*(-38+sway-grip.x)-24*transfer
    grip.y+=shoulder*(chest+4+belly-grip.y)+13*transfer
    if(ladle) {
      ladle.position.set(grip.x,grip.y)
      ladle.rotation=grip.angle
      ladle.scale.set(1-transfer*.26,shoulder>.5?-1:1)
      if(water) water.alpha=splash?1-pulse(at,.226,.29,.486,.60):1
    }
    for(const arm of hands) {
      const {side,grip:clasp}=arm
      const shoulderX=side*35+sway, shoulderY=chest-12-heat*8+6*shudder
      const swingArm=walk?side*sin(phase-1.04)*(1-.62*tired)*(fast?24:style===0?10:17):0
      let hx=side*43+sway+swingArm+twist*12, hy=chest+32+6*tired-swingArm*.53+breath*2-heat*5
      let rotation=.05*side, reach=0
      if(cheer) {
        const high=side===(t.id%2?1:-1)
        const wave=sin(beat-.47*side+seed*3)
        hx=sway+side*(61+wave*11+5*seed)
        hy=chest-(high?42:-8)-(high?36:13)*jump+16*wave
        rotation=side*(1.42+wave*.51)
      } else if(cooled) {
        const shrug=pulse(at,.14,.32,.4,.68)
        hx+=side*(shrug*26-12*shudder)+sin(43*at+side)*shake*10
        hy-=shrug*(31+side*9)+shudder*12
        rotation=side*shrug+twist*.51
      } else if(tub) {
        hx=side===1?cup.x+10:-48+sway
        hy=side===1?cup.y+6:-56-sink*11
        rotation=side===1?-sip*.52:.21
      } else if(operate) {
        const d=side===1?87:65
        const rub=sin(work*24)*side
        hx=(45+cos(lever.rotation)*d)*(1-release)+(16+rub*8)*release
        hy=(-4+sin(lever.rotation)*d)*(1-release)+(chest+17+side*7+rub*4)*release
        rotation=lever.rotation*.46+release*side
      } else if(cork?.visible&&side===-1) {
        hx=cork.x+17; hy=cork.y+12
      } else if(hero) {
        const dist=side===1?56:0
        const catchUp=side===1?1-ease(shoulder/.38):1
        hx+=(grip.x+dist*cos(grip.angle)-hx)*catchUp
        hy+=(grip.y+dist*sin(grip.angle)-hy)*catchUp
        rotation=(grip.angle+PI*shoulder-.85)*catchUp
      } else if(side===-1&&wipe) {
        reach=wipe
        hx+=(x-17+17*sin(clock*8)-hx)*wipe
        hy+=(y-22-hy)*wipe
        rotation=wipe*2.25
      }
      arm.shoulderX=shoulderX; arm.shoulderY=shoulderY
      bend(arm,hx,hy,rotation,!!clasp&&((operate&&release<.25)||(tub&&side>0)),reach,side===-1&&style===4)
    }
    steam.forEach((s,i)=>{
      const cycle=clock*(.66+i*.071)+i*.437
      const age=cycle%1, dir=i%2?1:-1
      const gust=sin(Math.floor(cycle)*23.7+i*5)
      const f=unit(age/(boil?.97:.78+.14*gust))
      const ear=i%4<2
      const strong=boil?1.6:climbing?1.5:1.15
      s.visible=heat>.05&&f<1
      s.position.set(x+dir*((ear?52:58)+f*(17+gust*11)+6*sin(f*5+i)),(ear?y-11:chest-15)-(climbing?heat*39:0)-f*(76+i*6+18*gust))
      s.alpha=unit((climbing?heat*heat:heat)*(1-f)**.86*ease(f/.1)*strong)
      s.setSize(15+f*(37+gust*14)+(boil?15:0)+(climbing?23*heat:0),26+f*53+(climbing?27*heat:0))
      s.rotation=sin(i+clock*3)*.24
      s.skew.x=dir*.3*sin(6*f+clock)
    })
    air?.clear()
    if(air&&heat>.25) for(let i=0;i<2;i++) {
      const q=x+18*(i?1:-1), h=y-50, drift=sin(clock*12+i*3)*6
      air.moveTo(q,h).bezierCurveTo(q+drift,h-12,q-drift,h-18,q+drift,h-31-i*7)
        .stroke({width:1.9,color:0xfff2c7,alpha:heat*(.24+.12*cos(clock*10+i))})
    }
    sweat.forEach((s,i)=>{
      const f=(clock*(.69+i*.09)+i*.34)%1
      s.visible=heat>.1&&!cooled
      s.rotation=1.47
      s.alpha=heat*(1-ease((f-.76)/.24))
      const run=unit((f-.46)/.54)**2
      s.position.set(i===1?47:-22-8*i+run*7,-18+run*68-i*2)
      s.setSize(4+6*ease(f/.5)+4*run,3+4*ease(f/.51))
    })
    bubbles.forEach(({b,glint},i)=>{
      const f=(time*1.53+i*.43)%1
      b.position.set(x+(i%2?1:-1)*(48+4*sin(i*3)),y+62-13*i-6*f)
      b.setSize((9+i%4*3)*(.65+f),10+6*f+sin(clock*28+i)*2)
      b.alpha=glint.alpha=heat*sin(PI*f)
      glint.position.set(b.x-2,b.y-3)
    })
    drops.forEach((s,i)=>{
      const toss=cooled
      const f=toss?(at-.1-i*.021)/.39:(clock*1.75+i*.31)%1
      s.visible=toss?f>=0&&f<=1:(wet&&!dress?.slide)||!!cloud
      if(!s.visible) return
      const dir=i%2?1:-1
      s.alpha=1-f*f
      s.x=toss?dir*(39+(80+(i*47)%98)*f):dir*((cloud?53:41)+i*2)
      s.y=toss?y+35-4*f*(1-f)*(29+(i*31)%64)+90*f*f:(cloud?y-55:y+15)+100*f
      s.rotation=toss?dir*(f*2-1):1.4
    })
    spring?.(dt,at,pop,splash,scale,faceDir)
    if (worn) {
      const [f,n]=hands
      Object.assign(told,{phase,strike,dt,time:clock,heat,wet,frozen,pose:motion,at,speed,face:faceDir,chest})
      Object.assign(told.head,{x,y,tilt})
      Object.assign(told.hands.far,{x:f.hand.group.x,y:f.hand.group.y})
      Object.assign(told.hands.near,{x:n.hand.group.x,y:n.hand.group.y})
      worn(told)
    }
  }
  if(one) {
    // Keep the live pose, stride and platform links while the clothes arrive.
    if(textures[one.layers[0].key]) worn=fit(one,body())
    else void loadOnes().then(()=>{
      if(root.destroyed) return
      worn=fit(one,body())
      draw(0,0)
    },()=>{}) // Leave the coloured rig intact. The next request retries.
  }
  draw(0,0)
  started=false
  return {
    root,height,
    pose(p:YetiPose,face:1|-1) { if(motion!==p) at=0; motion=p; faceDir=face },
    act(a:Act,elapsed:number,face:1|-1) { motion=a; at=elapsed; faceDir=face; windup=knock=lookUp=shakeOff=0 },
    title(w:number,k:number,g:number,s:number){motion='idle';faceDir=1;windup=w;knock=k;lookUp=g;shakeOff=s},
    heat(share:number) { heat=unit(share) },
    wet(on:boolean) { wet=on },
    state(e:Enemy) { told.enemy=e },
    frozen(on:boolean) {
      if(frozen===on) return
      frozen=on
      if(on) {
        ice.texture=textures['ice'+freezeIndex]
        ice.setSize((freezeIndex===1?225:211)*scale,(dress?.iceHeight??219)*scale)
        ice.scale.x=Math.abs(ice.scale.x)*(freezeIndex===2?-1:1)
        ice.skew.x=(freezeIndex-1)*.07
        shell.texture=textures['shell'+freezeIndex]
        shell.position.copyFrom(ice.position)
        shell.anchor.copyFrom(ice.anchor)
        shell.skew.copyFrom(ice.skew)
        shell.setSize(ice.width,ice.height)
        shell.scale.x=Math.abs(shell.scale.x)*Math.sign(ice.scale.x)
        freezeIndex=(freezeIndex+1)%3
      }
      shell.visible=on
      figure.mask=on?shell:null
      figure.tint=on?0x70acc8:0xffffff
      if(on) {
        for(const s of [...steam,...sweat,...drops]) s.visible=false
        air?.clear()
      }
    },
    tick(dt:number,speed=1) { draw(dt,speed) },
    destroy() { root.destroy({children:true}) }
  }
}
const white:Traits={id:0,fur:'White',face:'Blue',head:'None',clothes:'None',eyes:'Normal',mouth:'Blue Smile',aura:'None'}
export const makeCaptain:MakeCaptain = kind => captains.makers[kind]?.() ?? rig(white,'lofi')
export function makeYeti(t:Traits,kind?:EnemyKind):YetiSprite { return rig(t,kind) }
export function makeVolcanic(t:Traits):YetiSprite { return rig(t,'volcanic') }

// The menu can request a portrait before a Pixi renderer exists.
export async function yetiIcon(t:Traits,px:number):Promise<HTMLCanvasElement> {
  const one=lookOf(t.one)
  await Promise.all([loadYetis(),one&&loadOnes()])
  const actor=makeYeti(t)
  actor.pose(one?'cooled':'walk',1)
  actor.tick(0,0)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=px
  const ctx=canvas.getContext('2d')!
  if(one) ctx.imageSmoothingQuality='high'
  const span=one?216:164
  ctx.scale(px/span,px/span)
  ctx.translate(one?108:78,one?221:hats[t.head]?217:185)
  function paint(node:Container) {
    if(!node.visible||!node.alpha) return
    ctx.save()
    ctx.globalAlpha*=node.alpha
    ctx.translate(node.x,node.y)
    ctx.rotate(node.rotation)
    ctx.scale(node.scale.x,node.scale.y)
    if(node instanceof Sprite) {
      // Ambient light extends outside a portrait. Keep the painted portal ring.
      if(node.texture===textures.glow){ctx.restore();return}
      const {source,frame:{x,y,width:w,height:h}}=node.texture
      const dx=-w*node.anchor.x, dy=-h*node.anchor.y
      const image=source.resource as CanvasImageSource
      if(node.tint===0xffffff) ctx.drawImage(image,x,y,w,h,dx,dy,w,h)
      else {
        const swatch=document.createElement('canvas')
        swatch.width=w; swatch.height=h
        const c=swatch.getContext('2d')!
        c.drawImage(image,x,y,w,h,0,0,w,h)
        c.globalCompositeOperation='multiply'
        c.fillStyle='#'+node.tint.toString(16).padStart(6,'0')
        c.fillRect(0,0,w,h)
        c.globalCompositeOperation='destination-in'
        c.drawImage(image,x,y,w,h,0,0,w,h)
        ctx.drawImage(swatch,dx,dy)
      }
    } else for(const child of node.children) paint(child)
    ctx.restore()
  }
  paint(actor.root)
  actor.destroy()
  return canvas
}
