import { Application, Assets, Container, Graphics, Sprite } from 'pixi.js'
import { loadTowers, loadLater, part } from '../towers/art.ts'
import type { Traits, YetiPose } from '../../shared/seam.ts'
import { makeYeti, makeCaptain, makeVolcanic } from './index.ts'

const moves=['Weary','Stamp','Waddle','Drag','Wipe','Look','Pant','Cooled','Tub','Operate','Cheer',
  'Boil-over','Sprint','Volcanic','Freeze','Idle','Walk','Splash','Pop','Cooling','Shoulder to splash']
const duration=[1.15,1.24,1.03,1.36,2,2.85,1.55,.76,4.4,2.12,1.5,1.35,.76,2.45,2.4,2.3,1.05,.60,1.55,2,.96]
export async function film(app:Application,plain:Traits) {
  const field=app.stage.addChild(new Container())
  const [ground]=await Promise.all([Assets.load('art/levels/cork/ground.webp'),loadTowers(),loadLater()])
  const terrain=field.addChild(new Sprite(ground))
  const selector=document.createElement('select')
  selector.setAttribute('aria-label','Motion')
  moves.forEach((name,i)=>selector.add(new Option(name,String(i))))
  document.querySelector('header')!.replaceChildren(selector)
  const strip=document.createElement('canvas')
  strip.width=390*4;strip.height=328*3
  const ctx=strip.getContext('2d')!
  document.querySelector('section')!.appendChild(strip)
  let actor:Container, elapsed=0, advance:(dt:number)=>void
  function start(index:number) {
    if(actor) actor.destroy({children:true})
    actor=field.addChild(new Container())
    const hero=index>=15&&index<=18||index===20
    const walk=index<6||index===16||index===20||index>=11&&index<=13
    const kind=index===11?'boilover':index===12?'sprinter':index===13?'volcanic':index<6?'walker':undefined
    const speed=walk?(index===16||index===20?148:index===12?115:index===13?30:index===11?48:64):0
    const traits={...plain,id:index<6?60+index:187,fur:index===19?'Beige':'White'}
    const yeti=hero?null:index===13?makeVolcanic(traits):makeYeti(traits,kind)
    const lofi=hero?makeCaptain('lofi'):null
    const zoom=index===20?.56:index===13?.64:index===8?1.56:index===18?.85:index===17?.70:hero?1:1.15
    field.scale.set(zoom)
    terrain.position.set(index===17?-384:walk?-375:-430,walk?-2185:-2230)
    const shadow=actor.addChild(new Graphics().ellipse(4,4,(yeti?.height??196)*.39,17).fill({color:0x0e1926,alpha:.48}))
    if(index===8) {
      part(actor,'bath',0,18,135,96,.5,1)
      yeti!.root.scale.set(.56)
      yeti!.root.y=-32
    }
    if(index===9) part(actor,'deck',0,0,115,46)
    actor.addChild((yeti??lofi)!.root)
    const pose=walk?'walk':index>=6&&index<=10?moves[index].toLowerCase() as YetiPose:'pant'
    yeti?.pose(pose,1)
    elapsed=0
    advance=(dt:number)=>{
      elapsed+=dt
      const distance=(index===20?Math.min(elapsed,.36):elapsed)*speed
      actor.x=distance*.79
      actor.y=-distance*.368
      field.position.set((index===20?151:index===17?103:index===16?228:hero?156:192)-actor.x*zoom,267-actor.y*zoom)
      if(yeti){
        yeti.heat(index===19?Math.max(0,1-elapsed/1.8):kind||index===6?1:0)
        if(index===14) yeti.frozen(elapsed%.8<.66)
        yeti.tick(dt,walk?speed:1)
      } else if(lofi){
        if(index===20) lofi.act(elapsed<.36?'walk':'splash',elapsed<.36?elapsed:elapsed-.36,1)
        else lofi.act((['idle','walk','splash','pop'] as const)[index-15],elapsed,1)
        lofi.tick(dt)
        shadow.alpha=index===18&&elapsed>.26&&elapsed<.8?0:1
      }
    }
    advance(0)
  }
  let recording=false
  const record=async (i:number)=>{
    selector.selectedIndex=i
    selector.disabled=recording=true
    start(i)
    // Sample game time, so a dropped browser frame can't skip a contact.
    const begin=performance.now()
    for(let frame=0;frame<12;frame++){
      const at=duration[i]*frame/12
      await new Promise(r=>setTimeout(r,Math.max(0,begin+at*1000-performance.now())))
      while(elapsed+1/60<at) advance(1/60)
      advance(at-elapsed)
      app.render()
      ctx.clearRect(frame%4*390,Math.floor(frame/4)*328,390,328)
      ctx.drawImage(app.canvas,frame%4*390,Math.floor(frame/4)*328,390,328)
    }
    selector.disabled=recording=false
    return strip.toDataURL('image/webp',.91)
  }
  selector.onchange=()=>{if(!recording) void record(selector.selectedIndex)}
  Object.assign(window,{record})
  void record(0)
  app.ticker.add(({deltaMS})=>{
    if(recording) return
    if(elapsed>=duration[selector.selectedIndex]) start(selector.selectedIndex)
    advance(deltaMS/1000)
  })
}
