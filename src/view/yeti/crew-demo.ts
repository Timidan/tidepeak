import {Application,Assets,Container,Graphics,Sprite,Text} from 'pixi.js'
import { CAPTAINS } from '../../shared/names.ts'
import type { CaptainKind, Helper, GameState } from '../../shared/seam.ts'
import {loadYetis, loadClimbers,makeCaptain} from './index.ts'
import {makeHelper} from './helpers.ts'

const actions:Partial<Record<Helper['kind'],Helper['act'][]>>={
  flurry:['walk','hold','splash','down'], guard:['walk','hold','splash','down'], runner:['walk'], snowball:['roll'], walrus:['roll']
}
const app=new Application()
const [ground]=await Promise.all([Assets.load('art/levels/cork/ground.webp'),loadYetis(),loadClimbers(),
  app.init({width:1080,height:1840,antialias:true,autoStart:false})])
document.querySelector('section')!.appendChild(app.canvas)
const terrain=app.stage.addChild(new Sprite(ground))
terrain.y=-295
const select=document.querySelector('select')!,range=document.querySelector('input')!
const [pause,turn,helmet]=document.querySelectorAll('button')
for(const name of Object.keys(actions))select.add(new Option(name[0].toUpperCase()+name.slice(1),name))
for(const [id,{name}] of Object.entries(CAPTAINS))select.add(new Option(name,id))
let face:1|-1=1,armour=false,elapsed=0,paused=false
let cast=app.stage.addChild(new Container())
const frames:((dt:number)=>void)[]=[]
function start(){
  cast.destroy({children:true})
  cast=app.stage.addChild(new Container())
  frames.length=elapsed=0
  const kind=select.value as Helper['kind']
  const roles=actions[kind]
  helmet.hidden=!roles||kind==='walrus'
  const height=roles?.length===1?575:1840
  if(app.screen.height!==height)app.renderer.resize(1080,height)
  terrain.y=height===575?-1280:-295
  const acts=roles??['idle','walk','splash','pop']
  acts.forEach((act,row)=>{
    const y=403+row*442
    const title=cast.addChild(new Text({text:act,style:{fill:'white',fontSize:39,fontFamily:'system-ui',fontWeight:'bold',stroke:{width:10,color:0x15273a}}}))
    title.position.set(32,y-228)
    const n=kind==='runner'?6:kind==='walrus'?3:1
    for(let i=0;i<n;i++){
      const actor=cast.addChild(new Container())
      const h:Helper={kind,id:16+i,x:0,y:0,tower:0,act:act as Helper['act'],armour,health:act==='down'?0:act==='hold'?.35:1,face}
      const helper=roles?makeHelper(h):null,captain=roles?null:makeCaptain(kind as CaptainKind)
      const shadow=actor.addChild(new Graphics().ellipse(6,3,(helper?.height??196)*.39,15).fill({color:0x071627,alpha:.48}))
      actor.addChild((helper??captain)!.root)
      frames.push(dt=>{
        const speed=act==='walk'||act==='roll'?(kind==='runner'?318:kind==='walrus'?300:kind==='snowball'?280:145):0
        const distance=speed*(elapsed-1.15)
        actor.position.set(540+face*(distance+(kind==='runner'?(2.5-i)*142:kind==='walrus'?(1-i)*283:0)),y+(i%2)*29)
        h.x=actor.x; h.y=actor.y
        if(kind==='runner')h.act=elapsed>.62+i*.083&&elapsed<.92+i*.083?'splash':'walk'
        helper?.update(h,dt,speed)
        captain?.act(act as GameState['captain']['act'],elapsed,face)
        captain?.tick(dt)
        shadow.alpha=act==='down'?Math.max(0,1-(elapsed-1.4)*2):1
      })
    }
  })
  frames.forEach(f=>f(0))
}
function draw(t:number){
  if(t<elapsed)start()
  while(elapsed<t){
    const dt=Math.min(1/60,t-elapsed)
    elapsed+=dt
    frames.forEach(f=>f(dt))
  }
  range.value=String(t)
  app.render()
}
function reset(){start();draw(0)}
function show(){
  reset()
  const aside=document.querySelector('aside')!
  aside.replaceChildren()
  if(select.value in CAPTAINS){
    const id=select.value as CaptainKind
    for(const type of ['captain','move']){
      const img=new Image()
      img.alt=type==='move'?CAPTAINS[id].move[0]:CAPTAINS[id].name
      img.src='art/ui/'+type+'-'+id+'.webp'
      aside.appendChild(img)
    }
  }
}
select.onchange=show
turn.onclick=()=>{face=face===1?-1:1;reset()}
helmet.onclick=()=>{armour=!armour;reset()}
function stop(on:boolean){paused=on;pause.textContent=on?'Play':'Pause'}
pause.onclick=()=>stop(!paused)
range.oninput=()=>{stop(true);draw(Number(range.value))}
show()
app.ticker.add(t=>{if(!paused)draw((elapsed+t.deltaMS/1000)%2.5)})
app.ticker.start()
