import { Audio } from '../../../game/audio.ts'
import { bench } from '../../../game/today.ts'
import { Application, Assets } from 'pixi.js'
import type { Command, GameState, Save, Shell } from '../../../shared/seam.ts'
import { BOSSES, CAPTAINS, GOODS, LEVELS, TUNES, VILLAGE } from '../../../shared/names.ts'
import { PRICES } from '../../../sim/data.ts'
import { loadYetis, loadClimbers } from '../../yeti/index.ts'
import { Screens } from './index.ts'
import { keys } from './common.ts'

const host=document.querySelector('main')!, menu=document.querySelector('details')!
const [destination,profile,result]=document.querySelectorAll('select')
const query=new URLSearchParams(location.search)
for(const name of ['spring','board'])destination.add(new Option(name,name))
menu.style.top='auto'
menu.style.bottom='6px'
destination.value=query.get('place')||'map'
profile.value=query.get('save')||'new'
const day='2026-12-28'
const wallet={address:'Demo',lofi:12000,yetis:[300,53,824,390,1724,27],goods:keys(GOODS),jars:[{yeti:300,lofi:150,sui:.0021}]}
let account:NonNullable<Shell['wallet']>
function sample():Shell{
  const n=profile.selectedIndex,full=n===2
  account={...wallet,goods:full?keys(GOODS):[]}
  const daily=bench(day)
  const tunes=keys(TUNES).slice(0,n?4*n:1)
  const save:Save={
    stars:Object.fromEntries(keys(LEVELS).slice(0,n*4).map((k,i)=>[k,full?3:3-i%3])),
    frost:n*370,village:Object.fromEntries(keys(VILLAGE).flatMap((k,i)=>n&&(full||i%4!==3)?[[k,full?3:1+i%4]]:[])),
    captain:'lofi',captains:full?keys(CAPTAINS):n?['lofi','tashi','mina']:['lofi'],machines:[],crew:[daily[0],daily[2],daily[5]],
    met:Array.from({length:full?5555:n*180},(_,i)=>full?i+1:(i*97)%5555+1),
    bosses:keys(BOSSES).slice(0,n*6),tunes,mix:tunes.slice(0,3),endless:n*26,
    daily:n?{day,score:4100*n}:null,expedition:n===1?{at:1,lives:12,cards:['flashFreeze']}:null,wearing:full?keys(GOODS):[]
  }
  return {title:false,screen:destination.value as Shell['screen'],level:'cork',mode:'climb',paused:false,speed:1,sound:true,best:0,save,
    bench:daily,today:{day,daily:'baths',expedition:['cork','glass','whirl'],week:'52'},reward:null,
    rows:query.has('unread')?null:Array.from({length:full?10:n*3},(_,i)=>({
      player:'0x'+(100032+i*1423).toString(16)+'28af'+(53278-i*347).toString(16),
      mine:i===2,score:8650-225*i,run:'replay-'+i})),
    posting:n?'can':'no',
    test:!query.has('real'),trial:'no',coin:'TEST',wallets:['Mountain','Sea'],
    spring:query.has('unread')?null:{coin:'SUI',decimals:9,least:100000000,purse:2000000000,
      parked:full?1250000000:0,earned:full?1234:0,free:750000000,rate:3.42,yeti:daily[2],warm:full,
      sent:{wells:8400000000,yetis:2100000000},doing:null,went:null},
    selling:result.selectedIndex!==2,wallet:full?account:null,paying:'no',friend:null}
}
let shell=sample()
const audio=new Audio()
addEventListener('pointerdown',()=>{if(shell.screen==='jukebox')void audio.start()})
const out=document.querySelector('output')!
function send(c:Command){
  const s=shell.save
  out.textContent=JSON.stringify(c)
  if(c.c==='level'||(c.c==='go'&&c.to==='title')){menu.open=true;return}
  if(c.c==='go'){shell.screen=c.to;destination.value=c.to;if(c.to==='jukebox')void audio.start()}
  if(c.c==='wallet')shell.wallet=shell.wallet?null:account
  const current=shell
  if(c.c==='post'){
    current.posting='asking'
    setTimeout(()=>{current.posting=result.selectedIndex===1?'failed':'posted'},800)
  }
  if(c.c==='trial'){
    current.trial='making'
    setTimeout(()=>{current.wallet=account;current.trial='on'},700)
  }
  if(c.c==='spring'&&current.spring){
    if(c.do==='yeti'){current.spring={...current.spring,yeti:c.yeti};return}
    current.note=undefined
    current.spring={...current.spring,doing:c.do}
    const water={...current.spring,sent:{...current.spring.sent}}
    setTimeout(()=>{
      current.spring=water
      water.doing=null
      if(result.selectedIndex===1){current.note='Wallet declined';return}
      if(c.do==='park'||c.do==='take'){
        const change=c.do==='park'?c.amount:-c.amount
        water.parked+=change;water.purse-=change
      }else if(c.do==='release')water.parked=water.earned=0
      else{
        const jar=Math.floor(water.earned/5)
        water.sent.wells+=water.earned-jar;water.sent.yetis+=jar;water.earned=0
      }
      water.warm=water.parked>=water.least
      water.went='#demo-'+Date.now()
    },500)
  }
  if(c.c==='wear')s.wearing=s.wearing.includes(c.good)?s.wearing.filter(g=>g!==c.good):[...s.wearing,c.good]
  if(c.c==='cheer'||c.c==='buy'){
    current.paying='asking'
    setTimeout(()=>{
      if(result.selectedIndex===1){current.paying='failed';return}
      current.paying='sent'
      if(c.c==='buy'&&current.wallet){
        current.wallet.goods.push(c.good)
        current.wallet.lofi-=GOODS[c.good][2]
      }
    },1500)
  }
  if(c.c==='sound')shell.sound=!shell.sound
  if(c.c==='mix')s.mix=s.mix.includes(c.tune)?s.mix.filter(t=>t!==c.tune):[...s.mix,c.tune]
  if(c.c==='crew')s.crew=c.ids
  if(c.c==='captain')s.captain=c.kind
  if(c.c==='raise'){
    const n=s.village[c.what]??0,price=PRICES.village[c.what][Number(n)]
    if(s.frost>=price){s.frost-=price;s.village[c.what]=(n+1) as 1|2|3}
    if(c.what==='teahouse')s.captains=(['lofi','tashi','mina','bram','sora','kael'] as Save['captains']).slice(0,[1,3,5,6][s.village.teahouse??0])
  }
  if(c.c==='friend'){
    shell.friend={code:c.code??'FROST',state:c.code?'here':'waiting'}
    const f=shell.friend
    setTimeout(()=>f.state='here',2500)
    setTimeout(()=>f.state='gone',12000)
  }
}
Assets.setPreferences({preferWorkers:false})
const app=new Application()
await Promise.all([app.init({resizeTo:host,autoStart:false,resolution:Math.min(devicePixelRatio,2),autoDensity:true}),loadYetis(),loadClimbers()])
host.append(app.canvas)
let view=new Screens(host,app.stage,PRICES,send)
menu.querySelector('button')!.onclick=()=>{
  view.destroy();shell=sample();view=new Screens(host,app.stage,PRICES,send);menu.open=false
}
let last=0
let audible=false
function draw(t:number){
  const now={shell,beat:audio.beat()??t*85/60000,phase:'calm',enemies:[],water:{frozen:0,beds:[]},lives:20,wave:1} as unknown as GameState
  const sound=shell.sound&&shell.screen==='jukebox'
  if(sound!==audible){audible=sound;audio.sound(sound)}
  if(shell.screen==='jukebox')audio.frame(now,[])
  view.frame(now,[],(t-last)/1000,host.clientWidth,host.clientHeight)
  last=t;app.render();requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
