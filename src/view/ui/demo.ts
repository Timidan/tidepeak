import { Ui } from './index.ts'
import { towerIcon } from '../towers/index.ts'
import { loadYetis } from '../yeti/index.ts'
import type { Command, GameEvent, TowerKind, Layout, Traits, Shell } from '../../shared/seam.ts'
import layout from '../../data/levels/cork.json'
import { Sim } from '../../sim/sim.ts'
import { PRICES, CARDS } from '../../sim/data.ts'

const host = document.querySelector('main')!
const map = document.querySelector<HTMLElement>('#map')!
const step = document.querySelector<HTMLButtonElement>('#step')!
const plain: Traits = {id:52,fur:'White',eyes:'Normal',head:'None',aura:'None',mouth:'Pink Mouth Closed',face:'Pink',clothes:'None'}
const crew = [plain,{...plain,id:194,head:'Storm Cloud',eyes:'Bloodshot',fur:'Ice',face:'Purple',mouth:'Pink Smirk',clothes:'Army Uniform'},{...plain,id:524,eyes:'Ice Laser',fur:'RGB',head:'Viking Helmet',face:'Blue',clothes:'I Love Greenland Shirt'}]
const fresh = () => new Sim({layout:layout as Layout,crew,crowd:crew,boss:plain,seed:42})
let sim = fresh(), s = sim.look(), scene = 0
const shell:Shell = {title:false,paused:false,speed:1,sound:true,best:0}
const ui = new Ui(host, PRICES, send)
function send(c: Command) {
  host.dataset.command = JSON.stringify(c)
  if (c.c === 'play' || c.c === 'again') return show(0)
  if (c.c === 'pause') shell.paused = !shell.paused
  else if (c.c === 'sound') shell.sound = !shell.sound
  else if (c.c === 'speed') shell.speed = shell.speed === 1 ? 2 : 1
  else if (!scene) {
    sim.step([c])
    s = sim.look()
    return render(sim.events)
  } else return show(scene+1)
  render()
}
function at(x:number,y:number) {
  return {x:host.clientWidth*x/1080,y:host.clientHeight/2+(y-1200)*host.clientWidth/1080}
}
function render(events:GameEvent[] = []) {
  ui.update({...s,shell},events)
  map.replaceChildren()
  function target([x,y]:number[],src:string,label:string,click:()=>void) {
    const b = document.createElement('button')
    b.style.left = x/10.8+'%'
    b.style.top = y/24+'%'
    b.setAttribute('aria-label',label)
    if (src) b.innerHTML = `<img src="${src}" alt="">`
    b.onclick = click
    map.append(b)
  }
  layout.pads.forEach((p,i)=>{
    const tower = s.towers.find(t=>t.pad===i)
    target(p.at,tower ? towerIcon(tower.kind,tower.level,tower.final) : '',tower?.kind ?? p.kind,()=>{
      const point = at(p.at[0],p.at[1])
      if (tower) ui.openTower(tower,point)
      else ui.openPad(i,p.kind as 'land'|'water',point)
    })
  })
  target(layout.valve,'art/ui/valve.webp','Valve',()=>send({c:'valve'}))
  layout.weirs.forEach((p,i)=>target(p,'art/ui/gate.webp','Gate',()=>send({c:'weir',side:i as 0|1})))
}
function show(n:number) {
  scene = n%17
  shell.title = scene === 15
  shell.best = scene === 15 ? 18 : 0
  shell.paused = scene === 16
  host.dataset.scene = String(scene)
  ui.close()
  sim = fresh()
  const kind:TowerKind = scene===11 ? 'mortar' : scene===12 ? 'bell' : scene===13 ? 'wheel' : 'siphon'
  const pad = kind==='wheel'?6:1
  if (scene >= 3 && scene < 15) sim.step([{c:'build',kind,pad}])
  s = sim.look()
  const point = at(layout.pads[pad].at[0],layout.pads[pad].at[1])
  const events:GameEvent[] = []
  if (scene === 1) {
    s.shards = 95
    s.coming = [['walker','walker','boilover'],['sprinter','sprinter','volcanic']]
  }
  if (scene >= 3 && scene < 15) {
    s.shards = 440
    s.lofi.pop = 1
    s.wave = 2
    s.phase = 'wave'
    s.supply.portableWeir = 0
    const t = s.towers[0]
    if (scene >= 4) { t.level = 3; t.yeti = crew[1] }
    if (scene === 5) t.final = 1
    if (scene === 7 || scene === 8) { s.phase = 'cards'; s.offer = CARDS.slice(scene-7) }
    if (scene === 14) t.level = 2
    if (scene === 9 || scene === 10) {
      s.t = 0
      s.lives = scene===9 ? 14 : 0
      s.phase = scene === 9 ? 'won' : 'lost'
      for (let i=0;i<37;i++) events.push({e:'cooled',tub:i%8,enemy:{id:i,kind:'walker',yeti:plain,side:0,pos:0,x:0,y:0,heat:0,max:100,wet:1,frozen:0,slow:0,stun:0}})
    }
  }
  render(events)
  if (scene === 1) ui.openPad(1,'land',point)
  if (scene === 2) ui.openPad(6,'water',at(layout.pads[6].at[0],layout.pads[6].at[1]))
  if ((scene >= 3 && scene <= 5) || (scene >= 11 && scene < 15)) ui.openTower(s.towers[0],point)
}
map.addEventListener('click',e=>{if (e.target===map) ui.close()})
step.onclick = () => show(scene+1)
window.addEventListener('keydown',e=>{if(e.key==='ArrowRight') show(scene+1)})
void loadYetis()
show(Number(location.hash.slice(1))||0)
