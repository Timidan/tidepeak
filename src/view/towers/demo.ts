import { Application, Assets, Container, Graphics, Sprite } from 'pixi.js'
import type { Tower, TowerKind, Shot } from '../../shared/seam.ts'
import layout from '../../data/levels/cork.json'
import { loadTowers, loadLater, makeTower, makeProps } from './index.ts'
import { effect } from './fx.ts'
import { shots } from './shots.ts'

const app = new Application()
await Promise.all([app.init({width:1080,height:2160,resolution:1,background:0x293245}), loadTowers(),loadLater()])
document.querySelector('main div')!.append(app.canvas)
const bench = app.stage.addChild(new Container())
const map = app.stage.addChild(new Container({visible:false}))
const ground = new Sprite(await Assets.load(layout.painting))
ground.y = -240
map.addChild(ground)
const props = makeProps()
// ?kinds=organ,vault,prism,noodle shows other machines in the four columns
const kinds = (new URLSearchParams(location.search).get('kinds')?.split(',') ?? ['siphon','mortar','bell','wheel']) as TowerKind[]
let dry = false, fog = false, turn = false, clock = 0, side: 0 | 1 = 0
function build(parent: Container,kind: TowerKind,step: number,x:number,y:number,id:number) {
  const tower: Tower = {kind,id,x,y,level:Math.min(3,step) as Tower['level'],final:Math.max(0,step-3) as Tower['final'],
    aim:0,pad:0,power:1,cooldown:0,range:0,yeti:null,blinded:0,hot:0,iced:0,store:0,copy:0,beat:false}
  const rig = makeTower(tower)
  const base = parent.addChild(new Container({x,y}))
  base.addChild(rig.root)
  const reverse = x>540
  let next = id*.113
  function fire() { rig.fire(); next = clock+1.76+id*.009 }
  return {fire,base,update(dt:number) {
    tower.power = dry ? 0 : .85+.15*Math.sin(clock*2+id)
    tower.blinded = fog ? 1 : 0
    tower.aim = (turn!==reverse ? Math.PI : 0)+.56*Math.sin(clock*1.5+id)
    if (!dry && !fog && clock>=next) fire()
    rig.update(tower,dt)
  }}
}
const steps = [1,2,3,4,5]
const rigs = steps.flatMap((step,i)=>kinds.map((k,j)=>{
  const y = 224+i*261
  if (j===0 && i%2) bench.addChildAt(new Graphics().rect(0,y-208,1080,261).fill(0xc0e6ec),0)
  return build(bench,k,step,135+j*270,y,i*4+j)
}))
const placed = layout.pads.map(({kind,at:[x,y]},i)=>{
  const m = build(map,kind==='water'?(kinds.includes('vault')?'vault':'wheel'):kinds.filter(k=>k!=='wheel'&&k!=='vault')[i%3],kind==='water' ? (i===9?5:i-5) : [1,2,3,4,5,4][i],x,y-240,i+30)
  m.base.scale.set(.82+.26*(y-510)/1820)
  return m
})
const valve = props.valve(0,0), gates = [props.weir(0),props.weir(1)]
const plug = props.cork(0), tubs = layout.tubs.map(()=>props.tub()), drop=props.drop()
const table = bench.addChild(new Container())
function arrange() {
  const show = map.visible
  function set(p:Container,at:number[],x:number,y:number) {
    p.removeFromParent()
    if (show) map.addChild(p).position.set(at[0],at[1]-240)
    else table.addChild(p).position.set(x,y)
  }
  set(valve,layout.valves[0].at,165,1530)
  set(gates[0],layout.weirs[0].at,412,1530)
  set(gates[1],layout.weirs[1].at,662,1530)
  set(plug,layout.well,909,1530)
  set(drop,[468,797],905,1760)
  tubs.forEach((t,i)=>{set(t,layout.tubs[i],165+i*251,1760);t.visible=show||i<3})
}
arrange()
props.setWeir(0,true)
const samples = (['jet','slush','spray','ladle','beam'] as const).map(kind=>bench.addChild(effect(kind)))
function flip() {
  side = side===0?1:0
  props.turnValve(side)
  props.setWeir(0,!side)
  props.setWeir(1,!!side)
}
function fire() {
  if (!dry && !fog) for (const m of map.visible ? placed : rigs) m.fire()
  flip()
}
function button(id:string, fn:()=>void) {
  const b = document.getElementById(id)!
  b.onclick = () => {
    fn()
    if (id!=='fire') b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'))
  }
}
button('fire',fire)
button('water',()=>dry=!dry)
button('fog',()=>fog=!fog)
button('turn',()=>turn=!turn)
button('level',()=>{map.visible=!map.visible;bench.visible=!map.visible;arrange()})
app.canvas.onclick = fire
if (new URLSearchParams(location.search).has("slow")) app.ticker.speed = .16
app.ticker.add(({deltaMS})=>{
  const dt = Math.min(.08,deltaMS*.001)
  clock += dt
  for (const m of map.visible ? placed : rigs) m.update(dt)
  props.cork(Math.min(1,Math.max(0,clock%6-3)*.5))
  samples.forEach((s,i)=>{
    const u = (clock*.82+i*.26)%1
    s.position.set(108+i*216+(i===4?20:86)*(u-.5),2010-(i===1?420:142)*u*(1-u))
    s.rotation = i===1 ? 4*u : .25*(u-.5)
    s.alpha = i===4 ? Math.max(0,1-Math.abs(u-.48)*8) : Math.min(1,u*7,(1-u)*7)
  })
})
