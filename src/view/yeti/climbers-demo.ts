import { Application, Assets, Container, Graphics, Sprite } from 'pixi.js'
import { ENEMIES } from '../../sim/data.ts'
import { Line } from '../../sim/line.ts'
import { CLIMBERS } from '../../shared/names.ts'
import { yeti } from '../../shared/book.ts'
import type { ClimberKind, Enemy, Pt } from '../../shared/seam.ts'
import cork from '../../data/levels/cork.json' with { type:'json' }
import { loadYetis, loadClimbers, makeYeti } from './index.ts'
import { dresses } from './climbers.ts'
import { pulse } from './spring.ts'

const select=document.querySelector('select')!
const focus=new URLSearchParams(location.search).get('kind') as ClimberKind|null
for(const k of Object.keys(CLIMBERS) as ClimberKind[]) select.add(new Option(CLIMBERS[k][0],k))
select.value=focus??''
select.onchange=()=>location.search=select.value?'?kind='+select.value:''
const app=new Application()
const [ground]=await Promise.all([Assets.load(cork.painting),loadYetis(),loadClimbers(),
  app.init({width:1080,height:2180,antialias:true,autoStart:false})])
const field=app.stage.addChild(new Container())
field.addChild(new Sprite(ground)).setSize(1080,2400)
field.y=-100
document.querySelector('main')!.appendChild(app.canvas)

// Compare in place on the steps. Pick any one to follow it up the left road.
const places=[[228,606],[878,754],[143,854],[921,953],[446,1178],[961,1225],
  [168,1430],[715,1432],[149,1673],[834,1749],[310,1853],[434,2201]]
const road=new Line(cork.roads[0] as Pt[])
const ids=[52,194,524,61,84,107,53,155,128,250,57,14]
let time=0,turn=false,distance=150,locked=false
const cast=(focus?[focus]:Object.keys(dresses) as ClimberKind[]).map((kind,i)=>{
  const id=ids[i]
  const enemy:Enemy & {shake:number}={shake:0,id,kind,yeti:yeti(id)!,boss:false,high:0,guard:1,seen:1,wet:0,size:1,held:0,
    stun:0,slow:0,frozen:0,heat:100,max:100,road:0,x:0,y:0,pos:0}
  const actor=makeYeti(enemy.yeti,kind)
  const base=field.addChild(new Container())
  const shadow=base.addChild(new Graphics().ellipse(4,4,actor.height*.4,15).fill({color:0x091528,alpha:.5}))
  base.addChild(actor.root)
  base.position.set(...places[i] as Pt)
  let right=base.x<540
  return (dt:number)=>{
    const state=pulse(time%6,2,2.55,4.7,5.4)
    enemy.shake=kind==='mirror'?Math.max(0,.5-time%2):0
    enemy.guard=1-state
    enemy.high=kind==='glider'?118*(1-state):0
    enemy.seen=kind==='wraith'?state:1
    enemy.size=kind==='sponge'?1+1.2*state:1
    enemy.held=kind==='medic'&&state>.5?-1:0
    enemy.wet=kind==='skater'?state:0
    const speed=ENEMIES[kind].speed*(1+.7*enemy.wet)
    if(focus) {
      distance+=dt*speed
      if(distance>road.len) distance=150
      const [x,y]=road.at(distance/road.len)
      if(Math.abs(x-base.x)>.01) right=x>base.x
      base.position.set(x,y)
      field.scale.set(2.6)
      field.position.set(540-x*2.6,Math.min(0,Math.max(2180-2400*2.6,1440-y*2.6)))
    }
    base.scale.set(enemy.size)
    actor.pose('walk',right!==turn?1:-1)
    actor.state?.(enemy)
    actor.wet(enemy.wet>.1)
    actor.root.y=-enemy.high
    shadow.alpha=1-enemy.high/210
    actor.frozen(locked)
    actor.tick(dt,speed)
  }
})
function advance(dt:number) {
  if(!locked) time+=dt
  for(const move of cast) move(locked?0:dt)
}
const pause=document.querySelector<HTMLButtonElement>('#pause')!
const ice=document.querySelector<HTMLButtonElement>('#ice')!
document.querySelector('#turn')!.addEventListener('click',()=>{turn=!turn; advance(0); app.render()})
ice.onclick=()=>{locked=!locked; ice.textContent=locked?'Thaw':'Ice'; advance(0); app.render()}
pause.onclick=()=>{
  if(app.ticker.started) app.stop()
  else app.start()
  pause.textContent=app.ticker.started?'Pause':'Play'
}
advance(0)
app.ticker.add(t=>advance(t.deltaMS/1000))
app.start()
