import 'pixi.js/unsafe-eval'
import { loadDetails } from '../stage/levels.ts'
import { view } from '../index.ts'
import { BOSSES, CAPTAINS, LEVELS, TRAPS, SUPPLIES } from '../../shared/names.ts'
import { STEP, type BossKind, type CaptainKind, type EnemyKind, type Enemy, type GameState, type GameEvent, type Layout, type LevelId, type TowerKind, type Helper, type TrapKind, type Patch, type ShotKind, type SupplyKind, type Pt } from '../../shared/seam.ts'
import { bossOf, nth } from '../../shared/book.ts'
import { PRICES } from '../../sim/data.ts'
import { Audio } from '../../game/audio.ts'
import { open } from '../../game/save.ts'
import { path, unit } from '../stage/path.ts'

const plans=import.meta.glob<Layout>('../../data/levels/*.json',{eager:true,import:'default'})
const paintings=import.meta.glob('/public/art/levels/*/ground.webp',{query:'?url'})
const select=document.querySelector('select')!, menu=document.querySelector('details')!
const host=document.querySelector('main')!, label=document.querySelector('summary')!
const nav=document.querySelector('nav')!, pause=document.querySelector<HTMLButtonElement>('#pause')!
const audio=new Audio(), sound=document.querySelector<HTMLButtonElement>('#sound')!
let audible=false
const query=new URLSearchParams(location.search)
for (const l of Object.values(plans)) if ('/public/'+l.painting in paintings) select.add(new Option(LEVELS[l.id][0],l.id))
select.value=query.get('level')??'cork'
if (!select.value) select.value='cork'
const layout=plans['../../data/levels/'+select.value+'.json']
const roads=layout.roads.map(path), beds=layout.channels.map(path)
const save=open(), crew=[nth(11),nth(50),nth(400)]
let current='', serial=0, t=0, spare=0, paused=query.has('still'), last=0
let now:GameState, prev:GameState
const events:GameEvent[]=[]
const sources={cup:'kettle',hook:'harpoon',net:'noodle',pulse:'organ',icicle:'siphon',cube:null,pot:null,tide:'vault'} as const
function sample(t:number):GameState {
  const s:GameState={
    t,phase:'wave',wave:4,waves:10,countdown:0,lives:20,maxLives:20,shards:500,
    valves:layout.valves.map(v=>({to:v.to[0],ready:0})),weirs:layout.weirs.map(()=>({closed:false,ready:0})),
    enemies:[],towers:[],shots:[],patches:[],helpers:[],traps:[],links:[],drops:[],soaking:[],
    captain:{kind:'lofi',x:382,y:863,face:1,act:'idle',at:t,pop:.6},mate:null,score:0,
    machines:['siphon','bell','mortar','wheel'],cards:[],offer:[],crew,supply:{},surge:0,pressure:1,cork:0,portable:[],plugs:[],
    later:[],coming:layout.ways.map(()=>[]),water:{trunk:new Float32Array(8).fill(1),beds:beds.map(()=>new Float32Array(48).fill(1)),cold:beds.map(()=>new Float32Array(48)),frozen:0},
    twist:{k:'cork'},beat:t*85/60,shell:{title:false,screen:'fight',mode:'climb',level:layout.id,paused:false,speed:1,sound:audible,best:0,save,bench:[],today:{day:'',daily:'cork',expedition:['cork','glass','baths'],week:''},reward:null,wallet:null,paying:'no',friend:null}
  }
  const at=(time:number)=>t>=time && t-STEP<time-1e-7
  function enemy(kind:EnemyKind,pos=.5,road=0,id=serial+s.enemies.length):Enemy {
    const boss=kind in BOSSES, [x,y]=roads[road].at(pos)
    const e:Enemy={id,kind,boss,yeti:boss?bossOf(kind as BossKind):crew[id%3],road,pos,x,y,heat:100,max:100,wet:0,frozen:0,slow:0,stun:0,high:0,seen:1,size:1,guard:1,held:0}
    s.enemies.push(e)
    return e
  }
  function tower(kind:TowerKind,pad=1) {
    const [x,y]=layout.pads[pad].at
    const id=serial+50+s.towers.length
    s.towers.push({id,kind,pad,x,y,level:2,final:0,power:1,aim:-2.1,cooldown:0,range:350,yeti:null,blinded:0,hot:0,iced:0,store:1,copy:0,beat:false})
    return id
  }
  function helper(kind:Helper['kind'],[x,y]:Pt,act:Helper['act'],tower=0,face:1|-1=-1) {
    s.helpers.push({id:serial+s.helpers.length,kind,tower,x,y,face,act,armour:kind==='guard',health:act==='down'?0:1})
  }
  const spots=layout.spots
  if(layout.id!=='cork') [s.captain.x,s.captain.y]=roads[0].at(.22)
  if(layout.id==='glass'){
    const crack=current==='glass-crack', pouring=current==='glass-plug'
    const hit=beds[0].nearest(...spots[0])
    s.twist={k:'glass',plugs:spots.map((_,i)=>({open:pouring&&!i&&t>=.6?Math.max(0,5.6-t):0,ready:0})),
      cracks:crack&&t>.65?[{bed:0,cell:Math.floor(hit.f*48)}]:[]}
    if(crack&&at(.65))events.push({e:'crack',x:spots[0][0],y:spots[0][1]})
    if(current==='glass-span'||crack||pouring) enemy(crack?'boulder':'walker',roads[0].nearest(...spots[0]).f+.027*(t-(crack?.65:1.7)))
  }
  if(layout.id==='baths'){
    const blow=current==='vent'&&t>=1.55&&t<2.75
    s.twist={k:'baths',vents:spots.map((_,j)=>({rise:j?.23*j:current==='vent'&&t>=2.75?.02:unit(.52+.31*t),
      blow:!j&&blow?2.75-t:0,doused:j===2||(!j&&(current==='douse'||current==='corkPlug')&&t>.6)}))}
    if(at(1.55)&&blow)events.push({e:'steam',x:spots[0][0],y:spots[0][1]})
  }
  if(layout.id==='drydock'){
    const f=Math.sin(Math.PI*t/6.4)**2
    s.twist={k:'drydock',tide:current==='tide-line'?f:0,rudder:current==='rudder'?f:0}
    if(at(1.6)||at(4.8)){
      if(current==='rudder')events.push({e:'rudder',open:t<3.2})
      if(current==='tide-line')events.push({e:'tide',up:t<3.2})
    }
  }
  if(layout.id==='cistern'){
    const active=current==='locks'||current==='unlock'
    const count=!active?0:current==='locks'&&t>2.7?0:Math.min(current==='unlock'?3:2,Math.floor(t/.79))
    s.twist={k:'cistern',locks:spots.map(([x,y],j)=>({pad:layout.pads.findIndex(p=>p.at[0]===x&&p.at[1]===y),pips:j?0:count,left:2,open:!j&&count===3}))}
    if(current==='unlock'&&at(2.37))events.push({e:'unlock',pad:s.twist.locks[0].pad})
  }
  if(layout.id==='whirl'){
    const ring=t<1.32?0:t<3?1:2
    s.twist={k:'whirl',turn:t*1.24,power:.84,ring}
    if(at(1.32)||at(3))events.push({e:'ringMove',ring})
  }
  if(layout.id==='cascade'){
    s.twist={k:'cascade',heat:t<1.4?1:.27,water:t<1.4?.17:t<2.7?.93:.27,level:t>=2.7&&t<4,ready:t>=4?16-t:0}
    if(at(4))events.push({e:'fill',x:spots[0][0],y:spots[0][1]})
  }
  if(layout.id==='dam'){
    const plug=current==='dam-plug'
    s.twist={k:'dam',cracks:spots.map((_,i)=>({flow:plug?Math.max(.01,unit(2+i*1.25-t)):current==='dam-wall'?unit((t-i*.64)/3):0})),smashed:[]}
    if(plug)spots.forEach(([x,y],i)=>{if(at(1+i*1.25))events.push({e:'supply',kind:'corkPlug',x,y})})
  }
  if(current in BOSSES) {
    const e=enemy(current as BossKind,.44+.01*t)
    if(at(.25)) events.push({e:'boss',enemy:e})
  }
  if(current==='glass-bend'||current==='whirl-bend')enemy('walker',t*57/roads[1].length,1)
  if(current==='flight') enemy('glider',.42+.024*t).high=t<1.6?138:0
  if(current==='mist') enemy('wraith',.42+.022*t).seen=unit(1.5-t*1.7)+unit(t-3)
  if(current==='sponge') enemy('sponge',.42+.017*t).size=1+.53*Math.sin(Math.PI*t/6)**2
  if(current==='hold') enemy('walker',.45+.02*Math.min(t,1.2)+.02*Math.max(0,t-3)).held=t>1.2&&t<3?3-t:0
  if(current==='mate'||current in CAPTAINS) {
    const [x,y]=roads[0].at(.43+t*.038)
    s.captain={...s.captain,kind:current==='mate'?'lofi':current as CaptainKind,x,y,act:'walk'}
    const [a,b]=roads[1].at(.3+t*.035)
    s.mate={...s.captain,kind:'mina',face:-1,x:a,y:b}
  }
  if(current.startsWith('helper-')){
    const kind=current.slice(7) as Helper['kind']
    const hut=tower('bathhouse',2)
    if(kind==='runner'||kind==='snowball'||kind==='walrus')
      helper(kind,roads[0].at(.27+.085*t),kind==='runner'?'walk':'roll',0,1)
    else if(t<5.6) helper(kind,roads[0].at(.49-.027*unit(t-1)),t<1.8?'walk':t<2.35?'hold':t<3?'splash':t<4.2?'down':'walk',hut)
  }
  if(current in TRAPS && t>=.2){
    const kind=current as TrapKind, grate=kind==='iceGrate'
    const [x,y]=grate?beds[0].at(.392):roads[0].at(.583)
    const sprung=t>=1.55, left=(grate?4:kind==='stickyRice'?5:6)-(sprung?1:0)-Math.floor(Math.max(0,t-3.4)*1.35)
    if(left>0) s.traps.push({id:serial+33,kind,x,y,left,road:grate?-1:0,bed:grate?0:-1})
    if(at(.2)||at(1.55)) events.push({e:'trap',kind,x,y,sprung})
    if(!grate && t>.45){
      const slip=kind==='soapstone'
      const e=enemy('walker',.583-.069*unit((1.55-t)/1.1)+(slip?-.093*unit((t-1.55)*2):.1*unit(t-3.6)))
      e.held=slip||!sprung?0:Math.max(0,3.6-t)
    }
  }
  if(current.startsWith('patch-')){
    const kind=current.slice(6) as Patch['kind'],[x,y]=roads[0].at(.583)
    s.patches.push({kind,id:serial,road:0,x,y,r:kind==='spring'?133:92,left:kind==='spring'?8-t:5.8-t})
  }
  if(current in sources ||current==='tether'){
    const k=(current==='tether'?'hook':current) as keyof typeof sources
    const pad=k==='tide'?layout.pads.findIndex(p=>p.kind==='water'):1
    const source=sources[k],id=source?tower(source,pad):0
    const tub=Math.min(11,layout.tubs.length-1)
    if(k==='cube') s.soaking.push({yeti:crew[0],tub})
    if(k==='pot') s.captain={...s.captain,x:487,y:1505,kind:'mina',face:-1,act:t<.6?'splash':'idle'}
    const start:Pt=source?layout.pads[pad].at:k==='cube'?layout.tubs[tub]:[487,1465]
    const duration=k==='cube'?1:k==='net'?.7:k==='tide'?.5:.4
    const fire=.27,end=fire+duration
    const drag=current==='tether'
    const target=enemy(k==='net'||k==='hook'&&!drag?'glider':'walker',.51-(drag?.026*unit((t-end)/.38):0))
    if(k==='net'||k==='hook'&&!drag) target.high=t<end?118:0
    if(drag&&t>=end)target.held=Math.max(0,end+1-t)
    const [x,y]=start
    if(source && at(fire)) events.push({e:'fire',tower:id,kind:source,x,y})
    if(k==='pulse'){
      if(at(fire)) events.push({e:'ring',tower:id,x,y,r:315})
    } else {
      function cast(kind:ShotKind,from:Pt,to:Pt,time:number,total:number,n:number){
        const [tx,ty]=to,u=(t-time)/total
        if(u>=0&&u<1){
          const q={kind,from,tower:id,id:serial+80+n,x:from[0]+(tx-from[0])*u,y:from[1]+(ty-from[1])*u,z:50,tx,ty,total,left:total*(1-u)}
          s.shots.push(q)
        }
        if(at(time+total))events.push({e:'hit',x:tx,y:ty,amount:30,kind})
      }
      const dest:Pt=k==='tide'?beds[layout.pads[pad].bed].at(.86):[target.x,target.y]
      cast(k,start,dest,fire,duration,0)
      if(k==='cup'||k==='pot'){
        const q=enemy('sponge',.57),b=enemy('walker',.63)
        cast(k,dest,[q.x,q.y],end,.32,1)
        cast(k,[q.x,q.y],[b.x,b.y],end+.32,.32,2)
      }
      if(k==='hook'&&t>=end&&t<end+1) s.links.push({kind:'tether',from:start,to:dest,share:1})
    }
  }
  if(current==='aurora'||current==='seal'){
    const seal=current==='seal'
    tower(seal?'prism':'brazier',4)
    const [x,y]=layout.pads[4].at
    if(!seal){
      tower('brazier',2)
      s.links.push({kind:'aurora',from:[x,y],to:layout.pads[2].at,share:1})
    }else{
      const points:Pt[]=[]
      for(const pos of [.49,.565,.635]){
        const e=enemy('walker',pos)
        points.push([e.x,e.y])
        if(t<1.65)s.links.push({kind:'seal',from:[x,y-80],to:[e.x,e.y-60],share:unit(t/1.6)})
        if(t>=1.6)e.frozen=Math.max(0,4.6-t)
      }
      if(at(1.6))events.push({e:'seal',at:points})
    }
  }
  if(current in SUPPLIES){
    const kind=current as SupplyKind
    let [x,y]=roads[0].at(.58)
    if(kind==='bucketBrigade'){
      for(let j=0;j<6;j++){
        const u=t-.4-j*.22
        const [b,c]=roads[0].at(.53+j*.024)
        helper('runner',[b+Math.min(0,u-1)*414-Math.max(0,u-1.35)*414,c],u>=1&&u<1.35?'splash':'walk',0,u<1.35?1:-1)
      }
    }else if(kind==='bathMat')helper('flurry',[x,y],t<.6?'down':'hold')
    else if(kind==='glacierMirror'){
      tower('siphon')
      x=s.towers[0].x+94;y=s.towers[0].y-34
      if(t>=.6) s.towers.push({...s.towers[0],x,y,id:serial+61,copy:12.6-t,pad:-1})
    }else if(kind==='chilledLadle') {x=s.captain.x;y=s.captain.y;if(t>=.6)s.captain.pop=1}
    else if(kind==='corkPlug'&&layout.spots.length) [x,y]=layout.spots[0]
    if(at(.6)) events.push({e:'supply',kind,x,y})
  }
  if(current==='vinyl'){
    const [x,y]=beds[0].at(.37+.084*Math.min(t,1.34))
    if(t<1.34)s.drops.push({x,y,kind:'vinyl',bed:0,id:serial})
    if(at(1.34)) events.push({e:'pickup',kind:'vinyl',x,y})
  }
  if(current.startsWith('pop-')){
    const kind=current.slice(4) as CaptainKind,[x,y]=roads[0].at(.58)
    s.captain={...s.captain,x,y,kind,act:t<1.5?'pop':'idle'}
    if(at(.8)) events.push({e:'pop',captain:kind,x,y,r:kind==='tashi'?240:kind==='lofi'?250:1500})
    if(t>=.8&&kind==='tashi')s.patches.push({x,y,r:240,id:serial,road:0,kind:'spring',left:8.8-t})
    if(t>=.8&&kind==='bram') for(let j=0;j<3;j++) helper('walrus',roads[j%2].at(.68+(j===2?.08:0)-.16*(t-.8)),'roll')
  }
  const action=at(.64), after=t>=.64
  if(['ice','thaw','smash','overheat','backfire'].includes(current)){
    const k=current as 'ice'|'thaw'|'smash'|'overheat'|'backfire'
    const [x,y]=layout.pads[1].at
    if(k!=='smash'||!after) {
      tower('siphon')
      s.towers[0].iced=k==='ice'&&after?2:k==='thaw'&&!after?1:0
      s.towers[0].hot=k==='overheat'&&after?4:0
    }else s.twist={k:'dam',cracks:[],smashed:[1]}
    if(action){
      if(k==='thaw')events.push({e:k,x,y})
      else events.push({e:k,tower:serial+50,x,y})
    }
  }
  if(current==='unfold'||current==='glint'||current==='rogue'){
    const e=enemy(current==='glint'?'diamond':current==='unfold'?'origami':'legend',.58)
    if(current==='unfold')e.guard=after?1:0
    if(current==='rogue')helper('flurry',roads[0].at(.515),after?'down':'hold')
    if(action)events.push({e:current,x:e.x,y:e.y,r:340})
  }
  if(current==='swap'){
    const a=enemy('matrix',after?.45:.59), b=enemy('walker',after?.59:.45)
    if(action)events.push({e:'swap',a:[a.x,a.y],b:[b.x,b.y]})
  }
  if(current==='bolt'){
    const e=enemy('zeues',.582)
    e.held=Math.max(0,1.1-t)
    if(at(1.1))events.push({e:'bolt',valve:0})
    if(t>1.1)s.valves[0].to=layout.valves[0].to[1]
  }
  if(current==='split'){
    const a=enemy('stack',.58)
    if(after){
      s.enemies=[]
      for(let j=0;j<3;j++)enemy('mini',.58-j*.023,0,serial+6+j).x+=44*(j-1)
    }
    if(action)events.push({e:'split',enemy:a})
  }
  if(current==='reveal'){
    const e=enemy('wraith',.58)
    e.seen=after?1:.08
    if(action)events.push({e:'reveal',enemy:e})
  }
  if(current==='soak'){
    const e=enemy('jackfrost',.52)
    if(t>=.45){
      if(at(.45))events.push({e:'cooled',enemy:e,tub:0})
      s.enemies.length=0
      s.soaking.push({yeti:e.yeti,tub:0})
    }
  }
  if(current==='leak'||current==='low'){
    s.cork=current==='leak'?1:0
    s.lives=t<.57?20:t<1.64?19:t<2.7?10:5
    if(at(.57)||at(1.64)||at(2.7)){
      events.push({e:'leak',enemy:enemy('walker',1)})
      s.enemies.length=0
    }
  }
  if(current==='goldWater'){
    s.shell.save={...save,wearing:['goldWater']}
    s.water.cold[1].fill(1)
    if(t>2.5&&t<4.5)s.water.frozen=4.5-t
    if(t>=4.5)s.water.beds[0].fill(0)
  }
  if(current==='festivalDecks'){
    s.shell.save={...save,wearing:['festivalDecks']}
    const kinds:TowerKind[]=['wheel','vault','wheel','vault','siphon','bell','mortar','prism','bathhouse','kettle','harpoon','organ']
    layout.pads.forEach((_,i)=>{
      tower(kinds[i%kinds.length],i)
      if(i%3===1)s.towers[i].yeti=crew[i%2]
    })
  }
  if(current==='jadeTubs'){
    s.shell.save={...save,wearing:['jadeTubs']}
    if(t>.7)layout.tubs.forEach((_,tub)=>s.soaking.push({tub,yeti:nth(26+tub*7)}))
  }
  if(current==='rush'){
    const e=enemy('dam',.6)
    if(at(.25))events.push({e:'boss',enemy:e})
    s.mate={...s.captain,x:550,kind:'sora'}
    for(let j=0;j<15;j++)enemy(j%4?'walker':'wraith',.033*j+.01*t,j%2).seen=j%4?1:.4
    for(const k of ['prism','mortar','harpoon','organ','noodle','bell','vault','siphon'] as TowerKind[])tower(k,s.towers.length)
    s.towers[2].hot=2
    s.towers[5].iced=2
    for(let j=0;j<4;j++){
      const a=s.enemies[5+j],b=s.towers[0]
      s.links.push({kind:'seal',from:[b.x,b.y-80],to:[a.x,a.y-60],share:.63})
      helper('walrus',roads[j%2].at(.28+j*.12),'roll')
      s.traps.push({id:serial+71+j,kind:'stickyRice',x:a.x,y:a.y,left:4,road:0,bed:-1})
      s.patches.push({kind:'broth',x:a.x-55,y:a.y,r:95,left:3,road:0,id:serial+j})
    }
    if(at(.4))events.push({e:'pop',captain:'mina',x:500,y:1120,r:1500})
  }
  return s
}
function start(key:string) {
  current=key
  serial+=100
  events.length=t=spare=0
  prev=now=sample(0)
  for(const b of nav.querySelectorAll('button')) {
    b.setAttribute('aria-pressed',String(b.value===key))
    if(b.value===key) label.textContent=b.textContent
  }
  view.frame(now,now,events,1,0)
  events.length=0
}
function choose(key:string,title=key,level?:LevelId) {
  if(level&&!('/public/art/levels/'+level+'/ground.webp' in paintings))return
  const b=nav.appendChild(document.createElement('button'))
  b.value=key
  b.textContent=title.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase())
  b.onclick=()=>{
    if(level&&level!==layout.id) {change(level,key);return}
    start(key)
    if(innerWidth<940) menu.open=false
  }
}
function change(level:string,key:string) {
  location.search=new URLSearchParams({level,show:key}).toString()
}
select.onchange=()=>change(select.value,current)
pause.textContent=paused?'Play':'Pause'
pause.onclick=()=>{
  paused=!paused
  pause.textContent=paused?'Play':'Pause'
  audio.hush(paused)
}
sound.onclick=async()=>{
  audible=!audible
  audio.sound(audible)
  sound.textContent=audible?'Sound on':'Sound off'
  if(audible)await audio.start()
  audio.hush(paused||document.hidden)
}
document.addEventListener('visibilitychange',()=>audio.hush(paused||document.hidden))
for(const k of Object.keys(BOSSES) as BossKind[]) choose(k,BOSSES[k][0])
choose('flight','Flight and landing')
choose('mist','Steam wraith')
choose('sponge','Sponge')
choose('hold','Heels down')
choose('mate','Friend')
for(const k of Object.keys(CAPTAINS) as CaptainKind[]) choose(k,CAPTAINS[k].name)
for(const k of ['flurry','guard','runner','snowball','walrus']) choose('helper-'+k,k)
for(const k of Object.keys(TRAPS) as TrapKind[]) choose(k,TRAPS[k][0])
for(const k of ['shards','broth','ooze','mirror','mat','spring']) choose('patch-'+k,k)
for(const k of Object.keys(sources)) choose(k)
choose('tether')
choose('aurora')
choose('seal')
for(const k of Object.keys(SUPPLIES) as SupplyKind[]) if(k!=='portableWeir') choose(k,SUPPLIES[k][0],k==='corkPlug'?'baths':undefined)
choose('vinyl','Gold record')
for(const k of Object.keys(CAPTAINS) as CaptainKind[]) choose('pop-'+k,CAPTAINS[k].move[0])
for(const k of ['ice','thaw','unfold','swap','bolt','rogue','smash','glint','split','reveal','overheat','backfire']) choose(k,k,k==='smash'?'dam':undefined)
choose('glass-plug','Lift a plug','glass')
choose('glass-crack','Leaking ice','glass')
choose('glass-bend','Aqueduct entrance','glass')
choose('whirl-bend','Whirlpool entrance','whirl')
choose('glass-span','Under the bridge','glass')
choose('vent','Blow a vent','baths')
choose('douse','Douse a vent','baths')
choose('tide-line','High tide','drydock')
choose('rudder','Turn the rudder','drydock')
choose('locks','Ice lock timeout','cistern')
choose('unlock','Break the lock','cistern')
choose('whirlpool','Shift the current','whirl')
choose('scale','Balance and strike','cascade')
choose('dam-wall','Crack the dam','dam')
choose('dam-plug','Cork the leaks','dam')
choose('goldWater','Golden water and ice')
choose('festivalDecks','Festival decks','dam')
choose('jadeTubs','Jade baths')
choose('soak','A boss in the baths')
choose('leak','Well damage')
choose('low','Low water under the cap','cork')
choose('rush','Crowded road')
function step(dt:number) {
  spare+=dt
  while(spare>=STEP) {
    spare-=STEP
    t=(Math.round(t/STEP)+1)*STEP
    if(t>6.4) { start(current);break }
    prev=now
    now=sample(t)
  }
  view.frame(prev,now,events,spare/STEP,dt)
  if(audible)audio.frame(now,events)
  events.length=0
}
function frame(stamp:number) {
  if(!paused) step(Math.min(.1,(stamp-last)/1000))
  last=stamp
  requestAnimationFrame(frame)
}
await loadDetails(layout.id)
await view.start(host,layout,PRICES,c=>{if(c.c==='pause')pause.click()})
start(query.get('show')??'flight')
menu.open=innerWidth>=1100
if(import.meta.env.DEV) Object.assign(window,{review:{start,step,view}})
requestAnimationFrame(frame)
