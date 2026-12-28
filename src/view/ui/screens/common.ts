import type { Container } from 'pixi.js'
import type { Command, GameState, Prices, Shell } from '../../../shared/seam.ts'

export type Place = Exclude<Shell['screen'],'title'|'fight'>
export type Visit = {
  root: HTMLElement, scene: Container, prices: Prices, shell: Shell,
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
  if(test){
    const free=add(host,'div','free-wallet ink')
    button(free,trial==='making'?'Making your wallet…':'Start a free test wallet',()=>v.send({c:'trial'}),'action').disabled=busy
    add(free,'small','','0.3 test SUI, on us')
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
