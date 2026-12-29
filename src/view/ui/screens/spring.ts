import { Container } from 'pixi.js'
import type { Shell, Spring } from '../../../shared/seam.ts'
import { add, art, button, tipJar, walletButtons, type Frame, type Visit } from './common.ts'
import { basin, layer } from './basin.ts'
import { portrait } from './portrait.ts'

// Insert the point in the integer string. Never round through a fractional coin.
function coins(s:Spring,n:number,exact=false){
  const d=s.decimals,str=String(n).padStart(d+1,'0')
  const digits=d?str.slice(-d):''
  const fraction=exact?digits:digits.replace(/0+$/,'')
  return str.slice(0,str.length-d)+(fraction?'.'+fraction:'')+' '+s.coin
}

function amount(v:Visit,park:boolean){
  const sheet=v.show(park?'Put coins in':'Take coins out')
  sheet.classList.add('coin-sheet')
  const info=add(sheet,'p')
  const chosen=add(sheet,'strong','warm')
  const slider=add(sheet,'input')
  slider.type='range';slider.min='0';slider.step='1'
  slider.setAttribute('aria-label','Amount')
  slider.onpointerdown=e=>e.stopPropagation()
  const picks=add(sheet,'div','row')
  let touched=false
  const set=(n:number)=>{touched=true;slider.value=String(n);refresh()}
  button(picks,'Half',()=>set(Math.floor(Number(slider.max)/2)),'plank')
  button(picks,'All',()=>set(Number(slider.max)),'plank')
  const available=button(picks,'Take available',()=>set(v.shell.spring!.free),'plank','Max now')
  const lines=add(sheet,'div','terms')
  const free=add(lines,'p'),rate=add(lines,'p')
  add(lines,'p','','The interest goes to wells and your yeti. The coins stay yours.')
  if(!park)add(lines,'p','','Rounding can cost a hair less than one millionth.')
  const submit=button(sheet,park?'Put in':'Take out',()=>{
    refresh()
    if(submit.disabled)return
    v.send({c:'spring',do:park?'park':'take',amount:slider.valueAsNumber})
    v.close()
  },'action')
  if(!park){
    button(sheet,'Take my DeepBook key instead',()=>{v.send({c:'spring',do:'release'});v.close()},'secondary warm')
    add(sheet,'small','',"Gives you DeepBook's own key to these coins. Use it if Tidepeak is ever gone.")
  }
  function refresh(){
    const s=v.shell.spring!
    const max=park?s.purse:s.parked
    info.textContent='Wallet · '+coins(s,s.purse)+'   /   '+(park?'Minimum · '+coins(s,s.least):'Parked · '+coins(s,s.parked))
    slider.max=String(max)
    if(!touched)slider.value=String(park?Math.min(max,s.least):max)
    const n=slider.valueAsNumber
    chosen.textContent=coins(s,n)
    slider.setAttribute('aria-valuetext',chosen.textContent)
    const short=!park&&s.free<n
    available.hidden=!short||!s.free
    free.textContent='Free to take out now: '+coins(s,s.free)+'. Borrowers have the rest until they pay it back.'
    free.className=short?'warm':''
    rate.textContent="Pays about "+Number(s.rate.toPrecision(4))+"% a year today. It changes daily and isn't promised."
    submit.textContent=(park?'Put in ':'Take out ')+coins(s,n)
    submit.setAttribute('aria-label',submit.textContent)
    submit.disabled=!n||short||n>max||!!s.doing||(park&&n<s.least)
  }
  slider.oninput=()=>{touched=true;refresh()}
  refresh()
  return ()=>{if(sheet.isConnected&&!sheet.inert)refresh()}
}

function choose(v:Visit){
  const ids=[...new Set([...v.shell.wallet?.yetis??[],...v.shell.bench,...v.shell.save.met])]
  const sheet=v.show('Choose a yeti')
  const guests=add(sheet,'div','spring-guests')
  const nav=add(sheet,'div','row')
  let page=0
  const prev=button(nav,'Previous',()=>draw(page-1),'','‹')
  const count=add(nav,'span')
  const next=button(nav,'Next',()=>draw(page+1),'','›')
  function draw(n:number){
    guests.replaceChildren()
    page=n;prev.disabled=!page;next.disabled=(page+1)*12>=ids.length
    count.textContent=(page+1)+' / '+Math.ceil(ids.length/12)
    for(const id of ids.slice(12*n,12*n+12)){
      const yours=v.shell.wallet?.yetis.includes(id)
      const b=button(guests,(yours?'Your yeti #':'Yeti #')+id,()=>{v.send({c:'spring',do:'yeti',yeti:id});v.close()},'stamp','#'+id)
      b.setAttribute('aria-pressed',String(id===(v.shell.spring?.yeti??v.shell.save.crew[0])))
      if(yours)add(b,'span','warm','Yours')
      portrait(b,id)
    }
  }
  nav.hidden=ids.length<=12
  draw(0)
}

export function spring(v:Visit):Frame{
  const {scene,root,wide}=v
  const ridge=layer(scene,art(wide?'wide-spring':'shore'),0,0,3,1)
  const stage=scene.addChild(new Container())
  const draw=basin(stage,true)
  const side=wide?add(root,'div','bath-wall'):root
  const title=add(side,'div','spring-title ink')
  const heading=add(title,'div','warm','Warm Spring')
  const parked=add(title,'strong'),earned=add(title,'div')
  const field=add(root,'div','spring-field ink')
  const split=add(field,'div','split')
  add(split,'span','','80% · Wells')
  const plain=add(split,'span','','20% · Jar')
  const jar=button(split,'Open your tip jar',()=>{
    const id=guest()
    if(id!==null)refresh=tipJar(v,add(v.show('Your yeti · #'+id),'div'),id)
  },'see-jar warm ink','20% · Your jar')
  jar.hidden=true
  const foot=add(side,'div','spring-foot ink')
  const status=add(title,'div','warm')
  status.setAttribute('role','status')
  const actions=add(foot,'div')
  const controls=add(foot,'div')
  const send=button(controls,'Send the interest',()=>v.send({c:'spring',do:'send'}),'action')
  const row=add(controls,'div','row')
  let refresh:(()=>void)|undefined
  const put=button(row,'Put coins in',()=>{refresh=amount(v,true)},'plank')
  const take=button(row,'Take coins out',()=>{refresh=amount(v,false)},'plank')
  const pick=button(controls,'Choose a yeti',()=>choose(v),'secondary')
  const sent=add(foot,'div','all-springs')
  const link=add(field,'a','warm','See it on Sui')
  link.target='_blank';link.rel='noopener noreferrer'
  let last:Shell|undefined
  const guest=()=>v.shell.spring?.yeti??v.shell.save.crew[0]??null
  return ({shell},dt,w,h)=>{
    const totals=shell.spring,s=shell.wallet?totals:null
    const changedWallet=last?.wallet?.address!==shell.wallet?.address
    let pour=false
    if(!last||changedWallet||last.wallet!==shell.wallet||last.spring!==totals||last.trial!==shell.trial||last.test!==shell.test||last.paying!==shell.paying||last.note!==shell.note){
      const id=guest()
      const owned=id!==null&&shell.wallet?.yetis.includes(id)
      const held=owned&&shell.wallet?.jars.find(j=>j.yeti===id)
      jar.hidden=!held
      plain.hidden=!!held
      jar.disabled=!!s?.doing
      if(changedWallet||s?.doing||(!s&&refresh)){v.close();refresh=undefined}
      // A cancelled wallet request leaves the old receipt in place.
      const before=last?.spring
      pour=!changedWallet&&before?.doing==='send'&&!!s&&!s.doing&&!!s.went&&s.went!==before.went
      last={...shell}
      status.textContent=s?.doing?'':shell.note??''
      heading.textContent=s?'Warm Spring · Parked':'Warm Spring'
      parked.textContent=s?coins(s,s.parked):shell.wallet?'Not read yet':''
      earned.textContent=s?'Earned '+coins(s,s.earned,true):'Put coins to work on DeepBook.\nInterest fills wells and a yeti’s tip jar.'
      parked.setAttribute('aria-label',s?parked.textContent+' parked':parked.textContent)
      parked.classList.toggle('long',parked.textContent.length>13)
      actions.replaceChildren()
      if(!shell.wallet)walletButtons(v,actions)
      controls.hidden=link.hidden=!s
      sent.textContent=totals?'All springs sent '+coins(totals,totals.sent.wells)+' to wells\nand '+coins(totals,totals.sent.yetis)+' to jars':''
      if(s){
        const wait=shell.trial==='on'?'Waiting for Sui…':'Check wallet'
        send.textContent=s.doing==='send'?wait:s.earned?'Send the interest':'Nothing earned yet'
        put.textContent=s.doing==='park'?wait:'Put coins in'
        take.textContent=s.doing==='take'||s.doing==='release'?wait:'Take coins out'
        send.setAttribute('aria-label',send.textContent)
        // With nothing in it there is one thing to do here.
        const empty=!s.parked&&!s.earned
        send.hidden=take.hidden=empty
        put.classList.toggle('action',empty);put.classList.toggle('plank',!empty)
        send.disabled=!s.earned||!!s.doing
        put.disabled=pick.disabled=!!s.doing
        take.disabled=!!s.doing||(!s.parked&&!s.earned)
        pick.textContent=owned?'Your yeti #'+id+' · Choose a yeti':'Choose a yeti'+(id===null?'':' · #'+id)
        link.hidden=!s.went
        if(s.went)link.href=s.went
        if(held){
          jar.textContent=held.sui||held.lofi?'20% · Tips inside':'20% · Your jar'
          jar.setAttribute('aria-label','View and empty the tip jar for your yeti #'+id)
        }
      }
      refresh?.()
    }
    const aspect=wide?16/9:3
    const size=Math.max(w/aspect,h)
    ridge.setSize(size*aspect,size)
    ridge.x=(w-size*aspect)*(wide?1:.39)
    if(wide)ridge.y=(h-size)/2
    const scale=Math.max(0,Math.min((wide?field.clientWidth:w)/400,(field.clientHeight-19)/323))
    stage.scale.set(scale)
    stage.position.set((wide?field.offsetLeft:w/2)-200*scale,field.offsetTop+field.clientHeight-19-323*scale)
    draw(dt,!!s?.warm,s?guest():null,pour)
  }
}
