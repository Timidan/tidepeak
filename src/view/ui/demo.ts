import 'pixi.js/unsafe-eval'
import { Assets } from 'pixi.js'
import { view } from '../index.ts'
import { CELLS, TRUNK_CELLS, type CardKind, type Command, type GameEvent, type GameState, type Layout, type TowerKind, type Tower, type EnemyKind, type Enemy } from '../../shared/seam.ts'
import { TOWERS, CLIMBERS, BOSSES, CARDS } from '../../shared/names.ts'
import { yeti, bossOf } from '../../shared/book.ts'
import { PRICES, RANGE } from '../../sim/data.ts'
import baths from '../../data/levels/baths.json'
import cork from '../../data/levels/cork.json'

const scenes = ['build','water','short','upgrade','iced','bag','traps','captain','coming','boss','lesson','cards1','cards2','cards3','cards4','endless','won','lost','daily','record','pause','together','gone','title',...Object.keys(TOWERS)]

const machines = Object.keys(TOWERS) as TowerKind[]
const crew = [52,194,524]
const host = document.querySelector('main')!
const scene = location.hash.slice(1) || scenes[0]
const layout=(['bag','traps','lesson'].includes(scene)?baths:cork) as unknown as Layout
function change(by: number) {
  location.hash = scenes[(scenes.indexOf(scene)+by+scenes.length)%scenes.length]
}
addEventListener('hashchange',()=>location.reload())
document.querySelector('button')!.onclick = ()=>change(1)
addEventListener('keydown',e=>{
  if (e.key==='ArrowRight' || e.key==='ArrowLeft') change(e.key==='ArrowRight'?1:-1)
})
const s: GameState = {
  t:1, phase:'wave', wave:3, waves:10, countdown:12, lives:18, maxLives:20, shards:scene==='short'?115:740,
  valves:layout.valves.map(v=>({to:v.to[0],ready:0})), weirs:layout.weirs.map(()=>({closed:false,ready:0})),
  enemies:[], towers:[], shots:[], helpers:[], patches:[], traps:[], links:[], drops:[], soaking:[],
  captain:{kind:'lofi',x:538,y:1310,act:'idle',face:1,at:0,pop:.65},mate:null,score:14750,
  machines, cards:[], offer:[], crew:crew.map(id=>yeti(id)!), supply:{portableWeir:1}, surge:0, pressure:1, cork:0,
  portable:[],plugs:[],coming:[[],[]],later:[],beat:0,twist:{k:'cork'},
  water:{trunk:new Float32Array(TRUNK_CELLS).fill(1),beds:layout.channels.map((_,i)=>new Float32Array(CELLS).fill(i%2?.1:.9)),cold:layout.channels.map(()=>new Float32Array(CELLS)),frozen:0},
  shell:{title:false,screen:'fight',mode:'climb',level:layout.id,paused:false,speed:1,sound:true,best:18,
    bench:crew,today:{day:'demo',daily:'cork',expedition:['cork','baths','glass'],week:''},
    reward:null,wallet:null,paying:'no',friend:null,
    save:{stars:{},frost:160,village:{},captain:'lofi',captains:['lofi'],machines,crew,met:[],bosses:[],tunes:[],mix:[],endless:24,daily:{day:'demo',score:17420},expedition:null,wearing:[]}}
}
let id=0
function build(kind:TowerKind,pad:number,level:Tower['level']=1) {
  const [x,y]=layout.pads[pad].at
  const t:Tower={id:++id,kind,pad,x,y,level,final:0,aim:x<540?0:Math.PI,power:1,cooldown:0,range:RANGE[kind],yeti:null,
    blinded:0,hot:0,iced:0,store:.38,copy:0,beat:false}
  s.towers.push(t)
  return t
}
const events:GameEvent[]=[]
function command(c:Command) {
  host.dataset.command=JSON.stringify(c)
  if (c.c==='build') { build(c.kind,c.pad); s.shards-=PRICES.build[c.kind] }
  if ('tower' in c) {
    const t=s.towers.find(t=>t.id===c.tower)!
    if (c.c==='sell') s.towers=s.towers.filter(q=>q!==t)
    if (c.c==='slot') t.yeti=t.yeti===s.crew[c.yeti]?null:s.crew[c.yeti]
    if (c.c==='tapTower') {if (t.iced) t.iced--; else t.store=0}
    if (c.c==='upgrade') {
      s.shards-=c.final?PRICES.final[t.kind][c.final-1]:PRICES.upgrade[t.kind][t.level-1]
      if (c.final) t.final=c.final
      else t.level++
      events.push({e:'upgrade',tower:t.id,x:t.x,y:t.y})
    }
  }
  if (c.c==='supply') {
    if (s.supply[c.kind]) s.supply[c.kind]!--
    else s.shards-=PRICES.supply[c.kind]
    if (c.kind==='chilledLadle') s.captain.pop=1
    if (c.kind==='portableWeir') s.portable.push({bed:c.bed!,cell:c.at!,left:9})
  }
  if (c.c==='trap') s.shards-=PRICES.trap[c.kind]
  if (c.c==='pop') s.captain.pop=0
  if (c.c==='valve') {
    events.push({e:'valve',valve:c.valve,bed:0})
    if (s.shell.mode==='lesson') s.shell.lesson={n:2,say:'That is the stream. Now for the real climb.',at:[],end:true}
  }
  if (c.c==='skip') {s.shell.lesson=null;s.shell.mode='climb';s.shell.paused=false}
  if (c.c==='card') {s.cards.push(s.offer[c.pick]);s.phase='calm'}
  if (c.c==='next') {
    s.shards+=Math.floor(s.countdown*2)
    s.phase='wave'
    events.push({e:'wave',n:++s.wave})
  }
  if (c.c==='pause') s.shell.paused=!s.shell.paused
  if (c.c==='speed') s.shell.speed=s.shell.speed===1?2:1
  if (c.c==='sound') s.shell.sound=!s.shell.sound
  if (c.c==='again'||c.c==='play'||c.c==='level') {
    s.shell.paused=false;s.shell.title=false;s.shell.screen='fight';s.phase='calm';s.t=0;s.wave=0;s.lives=20;s.shell.reward=null
  }
  if (c.c==='go') s.shell.screen=c.to
}
const start = ['water','vault','wheel'].includes(scene)?6:1
if (scene==='upgrade') build('siphon',start)
if (scene==='iced') build('mortar',start).iced=2
if (scene in TOWERS) build(scene as TowerKind,start,3).yeti=s.crew[0]
if (layout.id==='baths') {
  const t=build('bathhouse',4)
  build('bell',5)
  s.helpers=[{id:99,kind:'flurry',tower:t.id,x:320,y:1150,face:1,act:'down',health:0,armour:false}]
  s.twist={k:'baths',vents:layout.spots.map(()=>({rise:.3,blow:0,doused:false}))}
  if (scene==='bag') s.supply={portableWeir:2,bucketBrigade:1,bathMat:1,glacierMirror:1,corkPlug:1,chilledLadle:1}
}
if (scene==='captain') {s.captain.kind='bram';s.captain.pop=1}
if (scene==='lesson') {s.shell.mode='lesson';s.shell.lesson={n:1,say:'Turn the valve to send water down the other side.',at:[{at:'valve',i:0}]};s.wave=0;s.towers=[];s.helpers=[];s.phase='calm';s.captain.x=399;s.captain.y=1380}
if (scene==='coming') {
  s.phase='calm'
  s.coming=[Object.keys(CLIMBERS) as EnemyKind[],Object.keys(BOSSES) as EnemyKind[]]
}
function visitor(boss:boolean):Enemy {
  return {id:++id,kind:boss?'volcanic':'walker',boss,yeti:boss?bossOf('volcanic'):s.crew[1],road:0,pos:.4,x:boss?325:132,y:boss?1330:1492,
    heat:74,max:100,wet:0,frozen:0,slow:0,stun:0,high:0,seen:1,size:1,guard:0,held:0}
}
if (scene==='boss') s.enemies=[visitor(false),visitor(true)]
const all=Object.keys(CARDS) as CardKind[]
if (scene.startsWith('cards')) {
  s.phase='cards'
  const first=(Number(scene.slice(-1))-1)*3
  s.offer=all.slice(first,first+3)
}
if (scene==='endless') {
  s.shell.mode='endless';s.cards=all;s.wave=26;s.waves=0;s.enemies=[visitor(true)]
}
if (['won','lost','daily','record'].includes(scene)) {
  s.phase=scene==='lost'||scene==='record'?'lost':'won'
  if (s.phase==='won') {
    s.wave=10
    s.shell.reward={stars:3,frost:118,machines:['bathhouse','harpoon'],tune:'harp',next:'glass'}
  } else {
    s.lives=0
    events.push({e:'leak',enemy:visitor(true)})
    s.shell.reward={stars:0,frost:9,machines:[],tune:null,next:null}
  }
  if (scene==='daily') {s.shell.mode='daily';s.shell.reward={stars:0,frost:55,machines:[],tune:null,next:null}}
  if (scene==='record') {s.shell.mode='endless';s.wave=19;s.waves=0}
}
if (scene==='pause') s.shell.paused=true
if (scene==='title') {s.shell.title=true;s.shell.screen='title'}
if (scene==='together'||scene==='gone') {
  s.shell.mode='together'
  s.mate={...s.captain,kind:'tashi',x:720,y:1450}
  s.shell.friend={state:scene==='gone'?'gone':'here',code:'demo'}
}
Assets.setPreferences({preferWorkers:false})
await view.start(host,layout,PRICES,command)
let last=performance.now()
function draw(now:number) {
  const dt=s.shell.paused?0:Math.max(0,Math.min(.08,(now-last)/1000))*s.shell.speed
  last=now
  s.t+=dt
  s.beat+=dt*85/60
  view.frame(s,s,events,1,dt)
  events.length=0
  requestAnimationFrame(draw)
}
draw(last)
function tapPad(i:number) {
  const {width:w,height:h,left,top}=host.getBoundingClientRect(),scale=Math.min(w/1080,h/1920)
  const [x,y]=layout.pads[i].at
  host.querySelector(':scope > canvas')!.dispatchEvent(new PointerEvent('pointerdown',{isPrimary:true,
    clientX:left+w/2+(x-540)*scale,clientY:top+h/2+(w<=360&&h<=640?44:0)+(y-1200)*scale}))
}
Object.assign(window,{demo:{s,layout,tapPad,events}})
if (scene==='bag'||scene==='traps') host.querySelector<HTMLButtonElement>('.bag')!.click()
else if (['build','short','water','upgrade'].includes(scene)||scene in TOWERS) tapPad(start)
