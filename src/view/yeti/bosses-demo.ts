import { Application, Assets, Container, Graphics, Sprite } from 'pixi.js'
import { bossOf } from '../../shared/book.ts'
import { BOSSES } from '../../shared/names.ts'
import type { BossKind, Enemy, Pt } from '../../shared/seam.ts'
import { Line } from '../../sim/line.ts'
import { ENEMIES } from '../../sim/data.ts'
import cork from '../../data/levels/cork.json' with { type:'json' }
import { loadYetis, loadClimbers, makeYeti } from './index.ts'
import { dresses } from './bosses.ts'

const app=new Application()
const [,,ground]=await Promise.all([loadYetis(),loadClimbers(),Assets.load(cork.painting),app.init({width:1080,height:1680,autoStart:false,antialias:true})])
document.querySelector('main')!.append(app.canvas)
const road=new Line(cork.roads[0] as Pt[])
const field=app.stage.addChild(new Container())
field.addChild(new Sprite(ground))
const node=field.addChild(new Container())
const shadow=node.addChild(new Graphics())
const list=document.querySelector('select')!
for(const k of Object.keys(dresses) as BossKind[]) list.add(new Option(BOSSES[k][0],k))
if(Object.hasOwn(dresses,location.search.slice(1))) list.value=location.search.slice(1)
const button=(key:string)=>document.querySelector<HTMLButtonElement>('#'+key)!
let rig:ReturnType<typeof makeYeti>, e:Enemy, elapsed=0, distance=160, paused=false, target=1, trigger=0
function start(){
  rig?.destroy()
  const kind=list.value as BossKind
  const yeti=bossOf(kind)
  document.querySelector('img')!.src='art/ui/'+kind+'.webp'
  button('guard').disabled=kind!=='origami'&&kind!=='bubble'
  button('seen').disabled=kind!=='phantom'
  button('move').hidden=['origami','bubble','phantom','diamond','dam'].includes(kind)
  rig=makeYeti(yeti,kind)
  e={id:1,kind,boss:true,yeti,road:0,pos:0,x:0,y:0,heat:1,max:1,wet:0,frozen:0,slow:0,stun:0,high:0,seen:1,size:1,guard:1,held:0}
  shadow.clear().ellipse(6,4,rig.height*.39,rig.height*.075).fill({color:0x11162a,alpha:.52})
  node.addChild(rig.root)
  document.querySelector('footer')!.textContent=BOSSES[kind][1]
  elapsed=trigger=0
  distance=160
  target=1
  step(0)
}
function step(dt:number) {
  elapsed+=dt
  const stop=trigger>elapsed && (e.kind==='zeues'||e.kind==='matrix')
  const speed=stop?0:ENEMIES[e.kind].speed
  distance+=dt*speed
  e.pos=distance/road.len
  if(e.pos>=1){ start(); return }
  const [x,y]=road.at(e.pos)
  e.x=x; e.y=y
  node.position.set(x,y)
  const points=road.pts
  node.scale.set(cork.depth[0]+(cork.depth[1]-cork.depth[0])*(y-points.at(-1)![1])/(points[0][1]-points.at(-1)![1]))
  field.y=Math.min(0,Math.max(1680-2400,1140-y))
  e.heat+=Math.sign(target-e.heat)*Math.min(Math.abs(target-e.heat),dt*.64)
  const left=trigger-elapsed
  e.stun=e.kind==='matrix'?Math.max(0,left):0
  e.held=Math.max(0,left)
  rig.pose(stop?'pant':'walk',road.at(e.pos+.001)[0]<x?-1:1)
  rig.heat(e.heat)
  rig.state?.(e)
  rig.tick(dt,speed)
}
function controls(){
  for(const [id,state] of Object.entries({hot:target===1,cool:!target,seen:e.seen,guard:e.guard}))
    button(id).setAttribute('aria-pressed',String(!button(id).disabled && !!state))
  button('guard').textContent=e.guard===1?'Guard':e.guard?'⅓ guard':'Guard off'
  app.render()
}
function pause(value:boolean) {
  paused=value
  button('pause').textContent=paused?'Walk':'Pause'
}
list.onchange=button('restart').onclick=()=>{pause(false);start();controls()}
button('hot').onclick=()=>{pause(false);target=1;controls()}
button('cool').onclick=()=>{pause(false);target=0;controls()}
button('guard').onclick=()=>{
  pause(false)
  e.guard=e.guard===1?(e.kind==='bubble'?1/3:0):e.guard?0:1
  controls()
}
button('seen').onclick=()=>{pause(false);e.seen=1-e.seen;controls()}
button('move').onclick=()=>{pause(false);trigger=elapsed+(e.kind==='zeues'?1.6:e.kind==='matrix'?.6:1)}
button('pause').onclick=()=>pause(!paused)
start()
controls()
app.ticker.add(t=>{if(!paused)step(Math.min(.05,t.deltaMS/1000))})
app.start()
