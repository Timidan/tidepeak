import { Ui } from './index.ts'
import type { Command, GameEvent, GameState, Layout, Traits } from '../../shared/seam.ts'
import layout from '../../data/levels/cork.json'
import { Sim } from '../../sim/sim.ts'
import { PRICES, CARDS } from '../../sim/data.ts'

const host = document.querySelector('main')!
const map = document.querySelector<HTMLElement>('#map')!
const step = document.querySelector<HTMLButtonElement>('#step')!
const plain: Traits = {id:1,fur:'White',eyes:'Normal',head:'None',aura:'None',mouth:'Normal',face:'None',clothes:'None'}
const crew = [plain,{...plain,id:2,head:'Storm Cloud'},{...plain,id:3,eyes:'Ice Laser'}]
const fresh = () => new Sim({layout:layout as Layout,crew,crowd:crew,boss:plain,seed:42})
let sim = fresh(), s = sim.look(), scene = 0
const ui = new Ui(host, PRICES, send)
function send(c: Command) {
  host.dataset.command = JSON.stringify(c)
  if (!scene) {
    sim.step([c])
    s = sim.look()
    render(sim.events)
  } else show(scene+1)
}
function at(x:number,y:number) {
  return {x:host.clientWidth*x/1080,y:host.clientHeight/2+(y-1200)*host.clientWidth/1080}
}
function render(events:GameEvent[] = []) {
  ui.update(s,events)
  map.replaceChildren()
  function target([x,y]:number[],name:string,label:string,click:()=>void) {
    const b = document.createElement('button')
    b.style.left = x/10.8+'%'
    b.style.top = y/24+'%'
    b.setAttribute('aria-label',label)
    b.innerHTML = `<img src="art/ui/${name}.webp" alt="">`
    b.onclick = click
    map.append(b)
  }
  layout.pads.forEach((p,i)=>{
    const tower = s.towers.find(t=>t.pad===i)
    target(p.at,tower?.kind ?? 'pad',tower?.kind ?? p.kind,()=>{
      const point = at(p.at[0],p.at[1])
      if (tower) ui.openTower(tower,point)
      else ui.openPad(i,p.kind as 'land'|'water',point)
    })
  })
  target(layout.valve,'valve','Valve',()=>send({c:'valve'}))
  layout.weirs.forEach((p,i)=>target(p,'gate','Gate',()=>send({c:'weir',side:i as 0|1})))
}
function show(n:number) {
  scene = n%11
  host.dataset.scene = String(scene)
  ui.close()
  sim = fresh()
  if (scene >= 3) sim.step([{c:'build',kind:'siphon',pad:1}])
  s = sim.look()
  const point = at(layout.pads[1].at[0],layout.pads[1].at[1])
  const events:GameEvent[] = []
  if (scene === 1) s.shards = 95
  if (scene >= 3) {
    s.shards = 440
    s.lofi.pop = 1
    s.wave = 2
    s.phase = 'wave'
    s.supply.portableWeir = 0
    const t = s.towers[0]
    if (scene >= 4) { t.level = 3; t.yeti = crew[1] }
    if (scene === 5) t.final = 1
    if (scene === 7 || scene === 8) { s.phase = 'cards'; s.offer = CARDS.slice(scene-7) }
    if (scene >= 9) {
      s.phase = scene === 9 ? 'won' : 'lost'
      for (let i=0;i<37;i++) events.push({e:'cooled',tub:i%8,enemy:{id:i,kind:'walker',yeti:plain,side:0,pos:0,x:0,y:0,heat:0,max:100,wet:1,frozen:0,slow:0,stun:0}})
    }
  }
  render(events)
  if (scene === 1) ui.openPad(1,'land',point)
  if (scene === 2) ui.openPad(6,'water',at(layout.pads[6].at[0],layout.pads[6].at[1]))
  if (scene >= 3 && scene <= 5) ui.openTower(s.towers[0],point)
}
host.addEventListener('tidepeak:replay',e=>{e.preventDefault();show(0)})
map.addEventListener('click',e=>{if (e.target===map) ui.close()})
step.onclick = () => show(scene+1)
window.addEventListener('keydown',e=>{if(e.key==='ArrowRight') show(scene+1)})
show(Number(location.hash.slice(1))||0)
