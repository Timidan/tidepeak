import { Application, Assets, Graphics, Sprite, Text } from 'pixi.js'
import type { Traits, YetiPose } from '../../shared/seam.ts'
import { loadTowers, loadLater, part } from '../towers/art.ts'
import { loadYetis, loadClimbers,makeCaptain,makeVolcanic,makeYeti,yetiIcon } from './index.ts'

import book from '../../data/yetis.json' with { type: 'json' }

function crew(id:number):Traits {
  const [,fur,eyes,mouth,head,clothes,aura,face]=book.list.find(row=>row[0]===id)!
  const w=book.words
  return {id,fur:w.fur[fur],eyes:w.eyes[eyes],mouth:w.mouth[mouth],head:w.head[head],
    clothes:w.clothes[clothes],aura:w.aura[aura],face:w.face[face]}
}
const [plain,storm,laser]=[52,194,524].map(crew)
const samples:Traits[]=[plain,storm,laser,...[
  ['Orange','Normal','Blue Smile','Blue Headband (SUI OG)','Hawaiian Shirt','Floating Orbs'],
  ['Cosmic Outline','Blank White','Purple Mouth Closed','Halo','None','Aurora Borealis'],
  ['Gray','Money Signs','Blue Smirk','Crown','Binance Shirt','None'],
  ['Pink','Squinting','Purple Smile','Gray Yin And Yang Bandana','Lab Coat','Mystic Scroll'],
  ['Emerald','Eye Patch','Pink Smile','Red Yin And Yang Bandana','Fanny PacK','None'],
  ['Light Purple','Crossed','Blue Yelling','Fishbowl','Sui Basketball Jersey','None'],
  ['BAYC Gold','Green Laser','Blue Mouth Closed','Lofi Plushie Hat','Lofi Hoodie','Blue Flames'],
  ['Blue','Normal','Pink Mouth Closed','Tie Dye Bandana','Vintage 80s Snow Suit','None'],
  ['Water','Snow Goggles','Blue Smile','None','None','Frozen Mandala']
].map(([fur,eyes,mouth,head,clothes,aura],i)=>({id:i+4,fur,eyes,mouth,head,clothes,aura,face:['Pink','Blue','Purple'][i%3]}))]
const mode=location.search.slice(1)
const sheet=mode==='sheet'
const app=new Application()
await Promise.all([app.init({width:sheet?780:390,height:sheet?1000:mode==='film'?328:722,resolution:2,backgroundAlpha:0,antialias:true}),loadYetis(),loadClimbers()])
const section=document.querySelector('section')!
section.appendChild(app.canvas)
if(mode==='film') {
  await (await import('./film.ts')).film(app,plain)
} else {
if(!mode) {
  await Promise.all([loadTowers(),loadLater()])
  const ground=app.stage.addChild(new Sprite(await Assets.load('art/levels/cork/ground.webp')))
  ground.setSize(390,867)
  ground.y=-80
}
const label=(name:string,x:number,y:number)=>{
  const text=new Text({text:name,style:{fontFamily:'system-ui',fontWeight:'600',fontSize:12,stroke:mode?undefined:{color:0x152836,width:4}}})
  text.anchor.set(.5)
  text.position.set(x,y)
  return app.stage.addChild(text)
}
let face:1|-1=1, elapsed=0, paused=false, light=false
const captions:Text[]=[]
function stage(){
  const poses:YetiPose[]=['walk','pant','cooled','tub','operate','cheer','walk','walk','walk','pant']
  const crowd=[makeYeti(plain,'walker'),makeYeti({...plain,fur:'Pink'}),makeYeti({...plain,fur:'Beige'}),
    makeYeti({...plain,fur:'Blue'}),makeYeti(storm),makeYeti(laser),makeYeti({...plain,id:61},'boilover'),
    makeYeti(plain,'sprinter'),makeVolcanic(plain),makeYeti(plain)]
  const names=['Climb','Pant','Cool down','Soak','Operate','Cheer','Boil-over','Sprint','Volcanic','Frozen']
  const heroes=['idle','walk','splash','pop'] as const
  const shadows:Graphics[]=[]
  const lofi=heroes.map(()=>makeCaptain('lofi'))
  for (const [i,a] of [...crowd,...lofi].entries()) {
    const x=[60,188,321,60,188,321,60,188,321,53,156,316,62,286][i]
    const y=[113,113,113,247,247,247,382,382,382,532,532,532,695,695][i]
    a.root.position.set(x,y)
    a.root.scale.set(i===8?.30:i>=10?.39:i===9?.45:i===6?.46:.51)
    if(i===3) {
      part(app.stage,'bath',x,y,86,61,.5,1)
      a.root.y-=32
      a.root.scale.set(.36)
    } else if(i===4) part(app.stage,'deck',x,y,66,25)
    else {
      const shadow=app.stage.addChild(new Graphics().ellipse(0,0,('height' in a?a.height:196)*a.root.scale.x*.38,7).fill({color:0x091528,alpha:.48}))
      shadow.position.set(x+2,y)
      if(i>=10) shadows.push(shadow)
    }
    app.stage.addChild(a.root)
    captions.push(label(names[i]??['Idle','Stroll','Splash','Pop'][i-10],x,y+14))
  }
  crowd[1].wet(true)
  crowd[9].frozen(true)
  let cycle=0
  return (dt:number)=>{
    crowd.forEach((a,i)=>{
      if(i===2&&Math.floor(elapsed/1.4)!==cycle) {
        cycle=Math.floor(elapsed/1.4)
        a.pose('pant',face)
      }
      a.pose(poses[i],face)
      if(i===6) a.heat(.5+.5*Math.cos(elapsed*2.7))
      if(i===8) a.heat(.5+.5*Math.cos(elapsed*2))
      a.tick(dt,i===4?1:([64,0,0,0,0,0,48,115,30,0][i])*a.root.scale.x)
    })
    lofi.forEach((a,i)=>{
      a.root.x=(face===1?[156,316,62,286]:[179,278,164,306])[i]
      const shadow=shadows[i]
      shadow.x=a.root.x+2
      shadow.visible=i!==3||elapsed%1.65<.26||elapsed%1.65>.80
      a.act(heroes[i],elapsed%(i===3?1.65:1),face)
      a.tick(dt)
    })
  }
}
function collection() {
  const raw=mode==='fur'
  const choices=raw?book.words.fur.map(fur=>({...plain,fur})):samples
  const actors=choices.map((traits,i)=>{
    const actor=makeYeti(traits)
    const x=(i%3+.5)*(sheet?260:130), row=Math.floor(i/3)
    const y=sheet?row*248+227:raw?row*120+93:row*180+151
    actor.root.position.set(x,y)
    actor.root.scale.set(sheet?.99:raw?.44:.61)
    if(sheet) {
      app.stage.addChild(new Graphics().ellipse(x+2,y,70,13).fill({color:0x041921,alpha:.42}))
    } else captions.push(label(raw?traits.fur.replace('BAYC Gold','Gilded').replace('Super Saiyan 4','Primal'):
      traits.head==='None'?traits.eyes:traits.head.replace(' Yin And Yang','').replace(' (SUI OG)',''),x,y+13))
    app.stage.addChild(actor.root)
    actor.pose('walk',i%3===2?-1:1)
    actor.tick([.11,.39,.87,.18,.71,.81,.29,.44,.46,.24,.65,.15][i%12],64*actor.root.scale.x)
    return actor
  })
  return (dt:number)=>actors.forEach((actor,i)=>{
    actor.pose('walk',i%3===2?(face===1?-1:1):face)
    actor.tick(dt,64*actor.root.scale.x)
  })
}
let advance=mode==='icons'?()=>{}:mode?collection():stage()
if(sheet) {
  document.body.className='sheet'
  paused=true
}
if(mode==='icons') {
  app.stop()
  document.querySelectorAll('#pause,#flip').forEach(button=>button.remove())
  app.canvas.style.display='none'
  section.className='icons'
  for(const t of samples) section.appendChild(await yetiIcon(t,256))
}
function backdrop() {
  section.style.background=sheet?'linear-gradient(#17364b,#205265)':light?'#d2f3ff':'#354555'
  for(const text of captions) text.style.fill=light&&mode?0x1c4159:0xd7f7ff
}
backdrop()
document.querySelector('#swap')!.addEventListener('click',e=>{
  light=!light; if(!mode)app.stage.children[0].visible=!light; backdrop(); (e.target as HTMLElement).textContent=light?(mode?'Dark slate':'Terrace'):'Pale ice'
})
document.querySelector('#flip')?.addEventListener('click',()=>{face=face===1?-1:1;advance(0)})
document.querySelector('#pause')?.addEventListener('click',e=>{
  paused=!paused; (e.target as HTMLElement).textContent=paused?'Play':'Pause'
})

app.ticker.add(({deltaMS})=>{
  if(!paused) { const dt=deltaMS/1000; elapsed+=dt; advance(dt) }
})
// Snap the motion demo to an exact second for frame comparisons in tools/shot.mjs.
Object.assign(window,{study:(t:number)=>{
  paused=true
  if(t<elapsed&&!mode) {
    for(const node of app.stage.removeChildren(1)) node.destroy({children:true})
    captions.length=0
    elapsed=0
    advance=stage()
    backdrop()
  }
  while(elapsed+1/60<t) { elapsed+=1/60; advance(1/60) }
  const dt=t-elapsed
  elapsed=t
  advance(dt)
  app.render()
}})
}
