import type { Container } from 'pixi.js'
import type { Command, GameState, Prices, Shell } from '../../../shared/seam.ts'

export type Place = Exclude<Shell['screen'],'title'|'fight'>
export type Visit = {
  wide:boolean, root: HTMLElement, scene: Container, prices: Prices, shell: Shell,
  send: (command:Command)=>void, go: (to:Shell['screen'])=>void,
  close: ()=>void, show: (title:string)=>HTMLElement
}
export type Frame = (now:GameState,dt:number,width:number,height:number)=>void
export const still = matchMedia('(prefers-reduced-motion: reduce)')
export const art = (name:string) => 'art/places/'+name+'.webp'
export const ui = (name:string) => 'art/ui/'+name+'.webp'
export function add<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,cls='',text='') {
  const a=document.createElement(tag)
  a.className=cls
  a.textContent=text
  parent.append(a)
  return a
}
export function button(parent:HTMLElement,name:string,click:()=>void,cls='',label=name) {
  const b=add(parent,'button',cls,label)
  b.setAttribute('aria-label',name)
  b.onclick=click
  return b
}
export function picture(parent:HTMLElement,path:string,cls='') {
  const img=add(parent,'img',cls)
  img.alt=''
  img.src=path
  img.draggable=false
  return img
}
export function place<T extends HTMLElement>(node:T,x:number,y:number) {
  node.style.left=x+'%'
  node.style.top=y+'%'
  return node
}
export function keys<K extends string>(table:Record<K,unknown>) {return Object.keys(table) as K[]}

export function sound(root:HTMLElement,detail:'sheet'|'star'|'shard'){
  root.dispatchEvent(new CustomEvent('tidepeak:tell',{detail,bubbles:true}))
}

export function walletButtons(v:Visit,host:HTMLElement){
  const {test,trial,paying}=v.shell
  const busy=trial==='making'||paying==='asking'
  if(trial==='back'){button(host,'Opening your wallet…',()=>{},'action').disabled=true;return}
  if(test){
    const free=add(host,'div','free-wallet ink')
    button(free,trial==='making'?'Making your wallet…':'Start a free test wallet',()=>v.send({c:'trial'}),'action').disabled=busy
    add(free,'small','','0.3 test SUI and a yeti, on us')
  }
  button(host,'Connect wallet',()=>{
    const list=v.shell.wallets??[]
    if(list.length<2)return v.send({c:'wallet'})
    const inside=host.closest('dialog')
    const sheet=inside?host:v.show('Connect wallet')
    if(inside)host.replaceChildren()
    for(const name of list)button(sheet,name,()=>{if(!inside)v.close();v.send({c:'wallet',name})},'action')
  },test?'ink secondary':'action').disabled=busy
}

/** The tip jar of a yeti this wallet holds, and the button that empties it. Returns what keeps it fresh, or nothing when the yeti isn't theirs. */
export function tipJar(v:Visit,host:HTMLElement,yeti:number){
  const mine=()=>v.shell.wallet?.jars.find(j=>j.yeti===yeti)
  if(!mine())return
  host.classList.add('tip-jar')
  let asked=false
  const row=add(host,'div','jar-balance')
  const pot=add(row,'div','jar')
  pot.setAttribute('aria-hidden','true')
  picture(pot,art('spring-jar'))
  for(let i=0;i<3;i++)add(pot,'i')
  const holds=add(row,'p')
  holds.setAttribute('aria-live','polite')
  const b=button(host,'Empty the jar',()=>{asked=true;v.send({c:'empty',yeti})},'action')
  const status=add(host,'p','warm')
  status.setAttribute('role','status')
  const tick=()=>{
    const {paying,note,coin='$LOFI'}=v.shell,jar=mine()
    if(!jar)return
    const inside=[jar.lofi&&jar.lofi.toLocaleString('en',{maximumFractionDigits:9})+' '+coin,jar.sui&&jar.sui.toLocaleString('en',{maximumFractionDigits:9})+' SUI'].filter(Boolean).join(' and ')
    const words=inside?'In its tip jar: '+inside:'Its tip jar is empty'
    if(holds.textContent!==words){
      // Wait for the refreshed balance. A request or a rejected signature leaves the coins in place.
      pot.classList.toggle('tipped',asked&&!inside&&pot.classList.contains('full'))
      pot.classList.toggle('full',!!inside)
      holds.textContent=words
    }
    b.disabled=!inside||paying==='asking'
    const said=!asked?'':paying==='asking'?'Check your wallet':paying==='sent'?'The tips are in your wallet':paying==='failed'?note||'The jar didn’t open':''
    if(status.textContent!==said)status.textContent=said
  }
  tick()
  return tick
}

export function shareButtons(parent:HTMLElement,send:Visit['send'],link:boolean){
  const row=add(parent,'div','share')
  const post=button(row,'Post on X',()=>send({c:'share',how:'x',said:()=>{}}),'','Post on ')
  post.insertAdjacentHTML('beforeend','<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932 6.064-6.932Zm-1.29 19.491h2.039L6.486 3.24H4.298z"/></svg>')
  const picture=button(row,'Share or save postcard',()=>send({c:'share',how:'picture',said:word=>picture.textContent=word==='Not saved'&&parent.matches('dialog')?'Watch best first':word}),'','Postcard')
  if(link){
    const copy=button(row,'Send to a friend',()=>send({c:'share',said:word=>copy.textContent=word}),'','Send link')
  }
}

// A stop on the climb or a building has room for its sign on the side facing inland.
export function beside(panel:HTMLElement,spot:HTMLElement){
  const r=spot.getBoundingClientRect(),right=r.left+r.width/2<innerWidth/2
  const x=right?r.right+10:r.left-panel.offsetWidth-10
  panel.style.left=Math.max(12,Math.min(x,innerWidth-panel.offsetWidth-12))+'px'
  panel.style.top=Math.max(12,Math.min(r.top+(r.height-panel.offsetHeight)/2,innerHeight-panel.offsetHeight-12))+'px'
  panel.style.translate='none'
}

export function hint(spot:HTMLElement,title:string,line:string,result:()=>string){
  const room=spot.closest<HTMLElement>('.room')!
  const note=add(room,'div','waynote')
  note.hidden=true
  note.setAttribute('aria-hidden','true')
  add(note,'strong','warm',title)
  add(note,'div','',line)
  const best=add(note,'div','warm')
  spot.onpointerenter=spot.onfocus=()=>{
    if(!spot.matches(':hover,:focus-visible'))return
    const previous=room.querySelector<HTMLElement>('.waynote:not([hidden])')
    if(previous)previous.hidden=true
    best.textContent=result()
    note.hidden=false
    beside(note,spot)
  }
  spot.onpointerleave=spot.onblur=()=>note.hidden=true
}
