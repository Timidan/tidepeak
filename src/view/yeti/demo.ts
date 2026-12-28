import { Application, Text } from 'pixi.js'
import type { Traits, YetiPose } from '../../shared/seam.ts'
import { loadYetis,makeLofi,makeVolcanic,makeYeti,yetiIcon } from './index.ts'

const plain:Traits={id:1,fur:'White',face:'Pink',head:'None',eyes:'Normal',mouth:'Blue Mouth Closed',clothes:'None',aura:'None'}
const storm={...plain,id:2,fur:'Orange',head:'Storm Cloud'}
const laser={...plain,id:3,fur:'Light Purple',eyes:'Ice Laser'}
const app=new Application()
await Promise.all([app.init({width:390,height:722,resolution:2,backgroundAlpha:0,antialias:true}),loadYetis()])
const section=document.querySelector('section')!
section.appendChild(app.canvas)
const label=(name:string,x:number,y:number)=>{
  const text=new Text({text:name,style:{fontFamily:'system-ui',fontWeight:'600',fontSize:12}})
  text.anchor.set(.5)
  text.position.set(x,y)
  return app.stage.addChild(text)
}
let face:1|-1=1, elapsed=0, paused=false, light=false
const captions:Text[]=[]
function stage(){
  const poses:YetiPose[]=['walk','pant','cooled','tub','operate','cheer','walk','walk','walk','pant']
  const crowd=[makeYeti(plain,'walker'),makeYeti({...plain,fur:'Pink'}),makeYeti({...plain,fur:'Beige'}),
    makeYeti({...plain,fur:'Blue'}),makeYeti(storm),makeYeti(laser),makeYeti(plain,'boilover'),
    makeYeti(plain,'sprinter'),makeVolcanic(plain),makeYeti(plain)]
  const names=['Stomp','Pant','Cool down','Soak','Operate','Cheer','Boil-over','Sprint','Volcanic','Frozen']
  const heroes=['idle','walk','splash','pop'] as const
  const lofi=heroes.map(()=>makeLofi())
  for (const [i,a] of [...crowd,...lofi].entries()) {
    const x=[60,188,321,60,188,321,60,188,321,60,188,321,92,270][i]
    const y=[113,113,113,247,247,247,382,382,382,532,532,532,695,695][i]
    a.root.position.set(x,y)
    a.root.scale.set(i===8?.35:i>=10?.48:.51)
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
      if(i===8) a.heat(.5+.5*Math.cos(elapsed*2))
      a.tick(dt,1)
    })
    lofi.forEach((a,i)=>{
      a.act(heroes[i],elapsed%(i===3?1.65:1),face)
      a.tick(dt)
    })
  }
}
const advance=stage()
function backdrop() {
  section.style.background=light?'#d2f3ff':'#354555'
  for(const text of captions) text.style.fill=light?0x1c4159:0xd7f7ff
}
backdrop()
document.querySelector('#swap')!.addEventListener('click',e=>{
  light=!light; backdrop(); (e.target as HTMLElement).textContent=light?'Dark slate':'Pale ice'
})
document.querySelector('#flip')!.addEventListener('click',()=>{face=face===1?-1:1;advance(0)})
document.querySelector('#pause')!.addEventListener('click',e=>{
  paused=!paused; (e.target as HTMLElement).textContent=paused?'Play':'Pause'
})
section.onclick=()=>location.reload()
app.ticker.add(({deltaMS})=>{
  if(!paused) { const dt=deltaMS/1000; elapsed+=dt; advance(dt) }
})
Object.assign(window,{study:(t:number)=>{
  paused=true
  advance(t-elapsed)
  elapsed=t
  advance(0)
  app.render()
}, portrait:async()=>document.body.appendChild(await yetiIcon(storm,180)) && true})
