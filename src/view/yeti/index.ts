import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import type { EnemyKind, GameState, Traits, YetiPose } from '../../shared/seam.ts'
import type { LofiSprite, YetiSprite } from '../parts.ts'
import atlas from './atlas.json' with { type: 'json' }

const textures: Record<string, Texture> = {}
const offsets: Record<string, number[]> = atlas.offsets
let pending: Promise<void> | undefined
export function loadYetis(): Promise<void> {
  return pending ??= Assets.load<Texture>('art/yeti/parts.webp').then(sheet => {
    for (const [name, [x,y,w,h]] of Object.entries(atlas.rect)) {
      textures[name] = new Texture({ source:sheet.source, frame:new Rectangle(x,y,w,h) })
    }
  }).catch(error => { pending = undefined; throw error })
}

const {sin, cos, PI, abs, max, min} = Math
const TAU = PI * 2
const unit = (n:number) => max(0,min(1,n))
function ease(n:number) { const t=unit(n); return t*t*(3-2*t) }
function pulse(t:number,a:number,b:number,c:number,d:number) {
  return ease((t-a)/(b-a)) * (1-ease((t-c)/(d-c)))
}
function sprite(parent:Container,name:string,w:number,h?:number,x=0,y=0) {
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
type Act = GameState['lofi']['act']
type Motion = YetiPose | Act

function rig(t:Traits, kind?:EnemyKind|'lofi') {
  const hero=kind==='lofi', boss=kind==='volcanic', fast=kind==='sprinter', boil=kind==='boilover'
  const height=boss?340:hero?196:boil?206:fast?133:170
  const root=new Container(), figure=root.addChild(new Container())
  const skin=boss?'rock':''
  const fur=boil?0xff4923:colors[t.fur] ?? 0xffffff
  const edge=figure.addChild(new Container())
  const hot:Sprite[]=[]
  // Rim silhouettes follow the same joints but sit behind the whole animal.
  function joint(name:string,w:number,h:number) {
    const group=figure.addChild(new Container())
    const rim=sprite(edge,'rim'+skin+name,w,h)
    rim.setSize(w*rim.texture.width/(rim.texture.width-32),h*rim.texture.height/(rim.texture.height-32))
    if (boss) sprite(group,'cold'+name,w,h)
    const art=sprite(group,skin+name,w,h)
    if (boss) hot.push(art)
    else if (!['hand','fist','foot'].includes(name)) art.tint=fur
    return (x:number,y:number,r=0,sx=1,sy=1) => {
      group.position.set(x,y)
      group.rotation=r
      group.scale.set(sx,sy)
      rim.position.set(x,y)
      rim.rotation=r
      rim.scale.set(sx*art.scale.x,sy*art.scale.y)
    }
  }
  const steam=Array.from({length:boil?7:boss?5:3},()=>sprite(figure,'steam',34))
  const legs=[-1,1].map(side=>({side,foot:joint('foot',boss?51:43,24),thigh:joint('leg',boss?46:40,48)}))
  const arm=(side:number)=>({side,upper:joint('upper',boss?49:39,50),lower:joint('lower',boss?45:35,47)})
  const far=arm(1)
  const torso=joint('body',boss?119:104,90)
  const near=arm(-1)
  const headJoint=joint('head',120,110)
  const head=figure.addChild(new Container())
  const face=boss?'Pink':pad(t.face)
  decal(head,'pad'+face,72,40)
  const eyes=head.addChild(new Container())
  const laser=t.eyes==='Ice Laser'
  for(const side of [-1,1]) {
    const x=side===-1?-1:31, y=side===-1?-10:-12
    if (fast) {
      sprite(eyes,'wild',side===-1?38:30,34,x,y)
      sprite(eyes,'pupil',12,16,x+5,y)
      sprite(eyes,'shine',4,4,x+7,y-4)
    }
    if (laser) {
      const g=sprite(eyes,'glow',68,45,x,y)
      g.tint=0x00ffff
      sprite(eyes,'beam',side===-1?36:28,11,x,y).rotation=-.07
    }
  }
  const blink=decal(head,'blink'+face,64,14)
  blink.anchor.y=0
  blink.y=-14
  const cheeks=[-1,1].map(side=>{
    const s=sprite(head,'glow',30,18,side===-1?-12:40,0)
    s.tint=0xff3926
    return s
  })
  const lips=decal(head,'lip'+pad(t.mouth.split(' ')[0]),76,31)
  lips.anchor.y=0
  lips.y=1
  const mouth=sprite(head,'open',59,14,15,15)
  const tongue=sprite(head,'tongue',29,6,15,19)
  const cloud=t.head==='Storm Cloud'?sprite(head,'cloud',80,51,-3,-68):null
  const bubbles=Array.from({length:boil?7:0},(_,i)=>{
    const b=sprite(figure,'bubble',12+i%4*2)
    const glint=sprite(figure,'shine',5)
    return {b,glint}
  })
  const lever=sprite(figure,'ladle',104,22)
  lever.anchor.set(.03,.5)
  const ladle=hero?sprite(figure,'ladle',213,46):null
  ladle?.anchor.set(.28,.5)
  const cork=fast?sprite(figure,'cork',72):null
  const cup=sprite(figure,'cup',34)
  const hands=[far,near].map(a=>({...a,hand:joint(hero||boss?'fist':'hand',boss?44:28,boss?44:26)}))
  const drops=Array.from({length:10},()=>sprite(figure,'drop',13,9))
  const ice=sprite(figure,'ice',183,202,0,-89)
  const wave=hero?sprite(figure,'splash',239,108):null
  const spring=hero?sprite(root,'geyser',259,220):null
  spring?.anchor.set(.5,1)

  let motion:Motion=hero?'idle':'pant', faceDir=1, at=0, time=0, stride=0
  let heat=kind&&!hero?1:0, wet=false, frozen=false
  function draw(dt:number,speed:number) {
    ice.visible=frozen
    if (frozen) return
    time+=dt
    if (!hero) at+=dt
    const walk=motion==='walk', tub=motion==='tub', pant=motion==='pant', cheer=motion==='cheer'
    const cooled=motion==='cooled', operate=motion==='operate'
    const splash=motion==='splash', pop=motion==='pop'
    const wind=splash?pulse(at,0,.14,.15,.29):0
    const swing=splash?pulse(at,.15,.30,.33,.60):0
    const dive=pop?pulse(at,.13,.4,.68,.83):0
    const launch=pop?unit((at-.69)/.66):0
    const rise=4*launch*(1-launch)
    const beat=time*TAU*85/60
    const breath=sin(time*(pant?6.6:3.3))
    const shake=cooled?sin(at*49)*pulse(at,0,.065,.22,.46):0
    const sip=tub?pulse((time+t.id*.137)%3.1,.55,1.17,1.72,2.35):0
    const jump=cheer?max(0,sin(beat-.35)):0
    const crouch=cheer?max(0,cos(beat*2))*.09:pop?.21*pulse(at,0,.12,.15,.26)+.16*pulse(at,1.26,1.35,1.36,1.5):0
    if(walk) stride+=dt*TAU*(hero?1.06:boss?.62:fast?1.78:.97)*min(1.5,speed>3?speed/(fast?115:boss?35:boil?48:64):speed)
    if(operate) stride+=dt*TAU*1.22*unit(speed)
    const pass=walk?sin(stride):0, lift=abs(pass)
    const stomp=walk?Math.pow(1-lift,4):0
    const pull=operate?ease(.5-.58*cos(stride)):0
    const bounce=tub?sin(beat)*4:jump*21
    const lean=(walk?(fast?.21:.095):0)+swing*.19-wind*.16+pull*.11
    const squash=crouch+stomp*(boss?.09:.053)+wind*.11-.05*rise
    const scale=height/170
    figure.visible=dive<.99
    figure.scale.set(faceDir*scale*(1+squash*.56)*(1-.62*dive), scale*(1-squash)*(1-dive))
    figure.position.set(0,(tub?49:0)-scale*(bounce+rise*103))
    if (tub) figure.y=scale*(59-bounce)
    const chest=-68-lift*6-breath*(pant?4:1.8)
    const x=lean*44+shake*5+(walk?cos(stride)*2:0)
    const y=chest-47+(walk?3*sin(2*stride-.7):0)+sip*4+shake*2
    const tilt=lean*.56+shake*.29-sip*.17+(walk?sin(stride-.6)*.06:sin(time*2)*.03)
    edge.alpha=heat
    for (const part of hot) part.alpha=heat
    for (const {side,foot,thigh} of legs) {
      const up=max(0,side*pass)
      const kick=walk?side*cos(stride)*18:0
      const fx=side*(hero?36:25)+kick, fy=-12-up*(fast?28:21)
      // The toe rolls up before landing. The knee leads, then the foot catches up.
      const shown=tub?0:1
      foot(fx+4,fy,up*.43-kick*.013,shown,shown)
      thigh((fx+side*23)/2+up*6,(fy+chest+15)/2,-(kick+up*8)*.024,shown,shown)
    }
    torso(x*.3,chest,lean*.6,1-.021*breath,tub?.72:1+breath*.028)
    headJoint(x,y,tilt)
    head.position.set(x,y)
    head.rotation=tilt
    const blinkTime=(time+t.id*.243)%3.7
    const shut=max(pulse(blinkTime,.1,.19,.22,.32),abs(shake),wind)
    blink.height=14*shut
    blink.visible=shut>.03
    eyes.alpha=1-shut
    for(const cheek of cheeks) cheek.alpha=heat*.96
    const open=cooled?ease((at-.3)/.13):pant?.38+.35*breath:cheer?jump:pop?rise:swing
    lips.height=31+open*5
    mouth.visible=open>.04
    mouth.height=2+open*14
    tongue.visible=open>.56
    tongue.y=15+open*4
    if(cloud) cloud.y=-70+4*sin(4*time)
    cup.visible=tub
    cup.position.set(x+50-26*sip,y+46-24*sip)
    cup.rotation=-sip*.62
    lever.visible=operate
    lever.position.set(45,-4)
    lever.rotation=-1.12-pull*.78
    if(cork) {
      cork.visible=walk||pant
      cork.position.set(-39+pass*4,chest+18)
      cork.rotation=.31+pass*.16
    }
    const angle=.18+.042*breath+wind*.64-swing*.85-rise*.46
    const gripX=-13-31*wind+26*swing, gripY=chest+4+13*wind-9*swing
    if(ladle) {
      ladle.position.set(gripX,gripY)
      ladle.rotation=angle
    }
    for(const {side,upper,lower,hand} of hands) {
      const shoulderX=side*37+x*.35, shoulderY=chest-18
      const sway=walk?side*sin(stride-1.12)*29:0
      let hx=side*52+sway+shake*16, hy=chest+26-abs(sway)*.5+breath*3
      if(cheer||cooled) {
        hx=side*(70+9*cos(beat)) + shake*12
        hy=chest-26-jump*35+shake*16
      } else if(tub) {
        hx=side===1?cup.x+9:-48
        hy=side===1?cup.y+6:-65
      } else if(operate) {
        hx=45+cos(lever.rotation)*(side===1?87:63)
        hy=-4+sin(lever.rotation)*(side===1?87:63)
      } else if(cork?.visible&&side===-1) {
        hx=cork.x+17; hy=cork.y+12
      } else if(hero) {
        hx=gripX+(side===1?56*cos(angle):0)
        hy=gripY+(side===1?56*sin(angle):0)
      }
      const elbowX=(shoulderX+hx)/2+side*(13+4*sin(time*4)), elbowY=(shoulderY+hy)/2+9
      const a=-Math.atan2(elbowX-shoulderX,elbowY-shoulderY)
      const b=-Math.atan2(hx-elbowX,hy-elbowY)
      upper((shoulderX+elbowX)/2,(shoulderY+elbowY)/2,a-.29*side,-side,(Math.hypot(elbowX-shoulderX,elbowY-shoulderY)+23)/50)
      lower((hx+elbowX)/2,(hy+elbowY)/2,b-.11*side,-side,(Math.hypot(hx-elbowX,hy-elbowY)+23)/47)
      hand(hx,hy,hero?angle-.85:b*.38,-side)
    }
    steam.forEach((s,i)=>{
      const f=(time*.87+i/steam.length)%1
      s.visible=heat>0
      s.position.set((i%2?1:-1)*(42+10*sin(f*5+i)),y-18-f*82)
      s.alpha=heat*sin(PI*f)*.9
      s.setSize(16+24*f,28+31*f)
      s.rotation=sin(i+time)*.24
    })
    bubbles.forEach(({b,glint},i)=>{
      const f=(time*1.53+i*.43)%1
      b.position.set((i%2?1:-1)*(50+6*sin(i*3)),y+62-13*i-27*f)
      b.alpha=glint.alpha=heat*sin(PI*f)
      glint.position.set(b.x-2,b.y-3)
    })
    drops.forEach((s,i)=>{
      const toss=cooled||splash
      const f=toss?(at-(splash?.2:.03)-i*.012)/(splash?.29:.48):(time*1.75+i*.31)%1
      s.visible=toss?f>=0&&f<=1:wet||!!cloud
      if(!s.visible) return
      const dir=i%2?1:-1
      s.alpha=1-f*f
      s.x=toss?(splash?1:dir)*(39+(83+i*8)*f):dir*(41+i*2)
      s.y=toss?y+35-4*f*(1-f)*(33+7*i)+76*f:(cloud?y-55:y+15)+100*f
      s.rotation=toss?dir*(f*2-1):1.4
    })
    if(wave && spring) {
      const f=unit((at-.19)/.39)
      wave.visible=splash&&f>0&&f<1
      wave.alpha=pulse(f,0,.18,.6,1)
      wave.position.set(77+83*f,-12-137*f)
      wave.rotation=.33-f*1.5
      wave.setSize(120+154*f,70+58*f)
      spring.visible=pop
      spring.height=224*pulse(at,.66,.87,1.01,1.47)+27*pulse(at,.18,.33,.35,.63)
      spring.alpha=pulse(at,.16,.26,1.14,1.47)
    }
  }
  draw(0,0)
  return {
    root,height,
    pose(p:YetiPose,face:1|-1) { if(motion!==p) at=0; motion=p; faceDir=face },
    act(a:Act,elapsed:number,face:1|-1) { motion=a; at=elapsed; faceDir=face },
    heat(share:number) { heat=unit(share) },
    wet(on:boolean) { wet=on },
    frozen(on:boolean) { frozen=on },
    tick(dt:number,speed=1) { draw(dt,speed) },
    destroy() { root.destroy({children:true}) }
  }
}
const white:Traits={id:0,fur:'White',face:'Blue',head:'None',clothes:'None',eyes:'Normal',mouth:'Blue Smile',aura:'None'}
export function makeLofi():LofiSprite { return rig(white,'lofi') }
export function makeYeti(t:Traits,kind?:EnemyKind):YetiSprite { return rig(t,kind) }
export function makeVolcanic(t:Traits):YetiSprite { return rig(t,'volcanic') }

// The menu can request a portrait before a Pixi renderer exists.
export async function yetiIcon(t:Traits,px:number):Promise<HTMLCanvasElement> {
  await loadYetis()
  const actor=makeYeti(t)
  actor.pose('pant',1)
  actor.tick(0,0)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=px
  const ctx=canvas.getContext('2d')!
  ctx.scale(px/164,px/164)
  ctx.translate(78,t.head==='Storm Cloud'?211:185)
  function paint(node:Container) {
    if(!node.visible||!node.alpha) return
    ctx.save()
    ctx.globalAlpha*=node.alpha
    ctx.translate(node.x,node.y)
    ctx.rotate(node.rotation)
    ctx.scale(node.scale.x,node.scale.y)
    if(node instanceof Sprite) {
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
