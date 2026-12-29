import { keep } from '../../../game/save.ts'
import { BOSS_IDS, COUNT, RARE, yeti } from '../../../shared/book.ts'
import { BOSSES } from '../../../shared/names.ts'
import { POWERS, powersOf } from '../../../sim/powers.ts'
import book from '../../../data/yetis.json' with {type:'json'}
import { add, art, button, keys, still, tipJar, walletButtons, type Visit, type Frame } from './common.ts'
import { portrait } from './portrait.ts'

const bosses=keys(BOSS_IDS)
const legends=Object.values(BOSS_IDS)
const rare=[...legends,...RARE]
// These never leave their ice, so there is nobody to meet.
const iced=(id:number)=>yeti(id)?.one==='Frozen Yeti'


export function almanac(v:Visit):Frame {
  const {root,wide,shell:{save}}=v
  const perPage=wide?24:12
  const met=new Set(save.met)
  for(const k of save.bosses)if(BOSS_IDS[k])met.add(BOSS_IDS[k])
  // The game only appends to met. Keep one bookmark on the phone, no second collection.
  const fresh=new Set(save.met.slice(Number(keep.get('folio'))||0))
  const mine=Array.from(met).reverse()
  keep.set('folio',String(save.met.length))
  const desk=add(root,'div','desk')
  if(!wide)desk.style.backgroundImage='url('+art('tea')+')'
  const folio=add(desk,'div','folio interior')
  folio.style.backgroundImage='url('+art(wide?'wide-almanac':'folio')+')'
  const tabs=add(folio,'div','indexes')
  const pages=add(folio,'div','pages')
  let leaf=add(pages,'div','leaf')
  const foot=add(folio,'div','indexes')
  const find=add(wide?folio:desk,'form','row lookup')
  const num=add(find,'input')
  num.type='number';num.inputMode='numeric';num.min='1';num.max=String(COUNT);num.required=true
  num.placeholder='Yeti 1 – 5,555';num.setAttribute('aria-label','Yeti number')
  add(find,'button','plank','Find')
  const views=['All','Met','One of a kind']
  let tab=fresh.size?1:0,page=0,ids:number[]|null=tab?mine:null
  const options=views.map((label,i)=>button(tabs,label,()=>{
    num.value='';tab=i;ids=i===1?mine:i===2?rare:null;turn(0)
  }))
  const prev=button(foot,'Previous page',()=>turn(page-1),'','‹')
  const counter=add(foot,'span')
  counter.setAttribute('aria-live','polite')
  const next=button(foot,'Next page',()=>turn(page+1),'','›')
  let payment:HTMLElement|undefined,cheering=false,tip=0,last='',own:(()=>void)|undefined
  function offer(){
    if(!payment)return
    const {coin='$LOFI',wallet,test,paying,selling,note,trial}=v.shell
    const next=[coin,wallet?.address,wallet?.lofi,wallet?.jars.length,test,paying,selling,note,trial].join('|')
    if(last===next)return
    last=next
    payment.replaceChildren()
    if(!wallet&&!test)return
    if(own=tipJar(v,payment,tip))return
    add(payment,'p','','Tip the holder of #'+tip+' 100 '+coin)
    if(!wallet){
      walletButtons(v,add(payment,'div'))
      if(note)add(payment,'p','warm',note)
      return
    }
    const b=button(payment,'Cheer',()=>{
      cheering=true;b.disabled=true;v.send({c:'cheer',yeti:tip})
    },'action')
    b.disabled=selling===false||paying==='asking'||wallet.lofi<100
    add(payment,'p','warm',selling===false?'Tipping is closed':wallet.lofi<100?'Not enough '+coin:'').setAttribute('role','status')
  }
  function open(id:number){
    const t=yeti(id)
    const boss=bosses.find(k=>BOSS_IDS[k]===id)
    const sheet=v.show(id?'Yeti #'+id:BOSSES.dam[0])
    if(wide)sheet.classList.add('entry')
    const seen=met.has(id)||iced(id)||!!boss&&save.bosses.includes(boss)
    if(!seen)add(sheet,'p','','Not met yet')
    const head=add(sheet,'div','headshot')
    portrait(head,id,300)
    if(t?.one){
      add(sheet,'p','warm',t.one)
      for(const p of powersOf(t).slice(0,2))add(sheet,'p','',p.words)
    }
    if(boss) add(sheet,'p','',BOSSES[boss][1])
    if(t&&!t.one){
      const list=add(sheet,'dl','traits')
      const powers=powersOf(t)
      for(const slot of keys(POWERS)){
        const trait=t[slot]
        const effect=powers.find(p=>p.slot===slot)?.words??POWERS[slot][trait]?.[0]
        add(list,'dt','',slot[0].toUpperCase()+slot.slice(1)+' · '+trait)
        if(effect)add(list,'dd','',effect)
      }
      add(list,'dt','','Face · '+t.face)
    }
    if(id){
      tip=id;cheering=false;last='';own=undefined
      payment=add(sheet,'div','tip-jar')
      offer()
    }
  }
  function turn(n:number){
    const count=ids?.length??COUNT
    const total=Math.max(1,Math.ceil(count/perPage))
    if(n<0||n>=total)return
    const initial=!leaf.childElementCount
    if(wide&&!initial&&!still.matches){
      leaf.animate([{transform:'translateX('+(n<page?'-':'')+'2vh)',opacity:.5},{transform:'none',opacity:1}],{duration:145,easing:'ease-out'})
    }else if(!initial&&!still.matches){
      pages.querySelector('[inert]')?.remove()
      const old=leaf,forward=n>=page
      leaf=add(pages,'div','leaf')
      old.inert=true
      const paper=forward?old:leaf
      paper.classList.add('turning')
      const k=[{transform:'perspective(800px) rotateY(0deg)'},{transform:'perspective(800px) rotateY(-32deg) skewY(-3deg)'},{transform:'perspective(800px) rotateY(-92deg) skewY(-6deg)'}]
      const turn=paper.animate(forward?k:k.reverse(),{duration:248,easing:forward?'ease-in':'ease-out',fill:'forwards'})
      turn.onfinish=turn.oncancel=()=>{old.remove();paper.classList.remove('turning');turn.oncancel=null;turn.cancel()}
    }
    page=n
    prev.disabled=n===0;next.disabled=n===total-1
    options.forEach((b,i)=>b.setAttribute('aria-pressed',String(tab===i)))
    counter.textContent=(page+1)+' / '+total
    leaf.replaceChildren()
    if(!count)add(leaf,'p','','Cool a yeti to make your first stamp.')
    for(let i=n*perPage;i<Math.min((n+1)*perPage,count);i++){
      const id=ids?.[i]??i+1
      const boss=bosses.find(k=>BOSS_IDS[k]===id)
      const beaten=boss&&save.bosses.includes(boss)
      const seen=met.has(id)||iced(id)||beaten
      const name=id?'#'+id:'Dam'
      const stamp=button(leaf,name+(seen?'':' · Not met'),()=>open(id),'stamp'+(seen?'':' blank'),'')
      add(stamp,'span','',(beaten?'✓ ':'')+name)
      if(seen)portrait(stamp,id)
      if(fresh.delete(id)&&!still.matches){
        const delay=wide?i%8*14:(initial?295:210)+i%perPage*38
        stamp.animate([{opacity:0,transform:'translate(11%,-33%) rotate(14deg)'},{opacity:1,transform:'translate(-3%,1%) rotate(-5deg)',offset:.68},{opacity:1,transform:'none'}],{duration:214,delay,fill:'backwards',easing:'ease-out'})
      }
    }
  }
  find.onsubmit=e=>{
    e.preventDefault()
    const id=num.valueAsNumber
    tab=0;ids=null;turn(Math.floor((id-1)/perPage))
    num.blur();open(id)
  }
  let start=0
  pages.ontouchstart=e=>{start=e.touches[0].clientX}
  pages.ontouchend=e=>{
    const d=e.changedTouches[0].clientX-start
    if(Math.abs(d)>50)turn(page-Math.sign(d))
  }
  turn(0)
  return ({shell})=>{
    if(!payment?.isConnected)return
    if(own)own()
    else if(!cheering)offer()
    else{
      const status=payment.querySelector('[role=status]')!
      const message=shell.paying==='asking'?'Check your wallet':shell.paying==='sent'?'Tip sent':shell.note||'Tip failed'
      if(status.textContent!==message){
        status.textContent=message
        status.scrollIntoView({block:'nearest'})
      }
      payment.querySelector('button')!.disabled=shell.paying!=='failed'
    }
  }
}
