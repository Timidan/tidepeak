import { stall } from './stall.ts'
import { jukebox } from './jukebox.ts'
import { almanac } from './almanac.ts'
import { captains } from './captains.ts'
import { village } from './village.ts'
import type { Container } from 'pixi.js'
import type { Command, GameEvent, GameState, Prices, Shell } from '../../../shared/seam.ts'
import { add, art, button, ui, type Frame, type Place, type Visit } from './common.ts'
import { map } from './map.ts'
import './places.css'

const places:Record<Place,(v:Visit)=>Frame>={map,village,captains,almanac,jukebox,stall}

export class Screens {
  private root:HTMLElement
  private visit:Visit
  private draw?:Frame
  private where?:Shell['screen']

  constructor(host: HTMLElement, scene: Container, prices: Prices, send: (c: Command) => void) {
    const root=this.root=add(host,'section','places')
    root.hidden=true
    for(const name of ['back','cloud','arch','bell','sign','shelf']) {
      root.style.setProperty('--'+name,'url("'+(['sign','shelf'].includes(name)?ui:art)(name)+'")')
    }
    let opener:HTMLElement|null
    function close(){
      const sheet=root.querySelector('dialog')
      if(!sheet) return
      sheet.close()
      sheet.remove()
      opener?.focus({preventScroll:true})
    }
    function show(title:string){
      if(!root.querySelector('dialog')) opener=document.activeElement as HTMLElement
      root.querySelector('dialog')?.remove()
      const sheet=add(root,'dialog','slate')
      sheet.setAttribute('aria-label',title)
      add(sheet,'h2','',title)
      button(sheet,'Close',close,'dismiss','×')
      sheet.oncancel=e=>{e.preventDefault();close()}
      sheet.onclick=e=>{
        if(e.target!==sheet) return
        const box=sheet.getBoundingClientRect()
        if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) close()
      }
      sheet.showModal()
      return sheet
    }
    this.visit={root,scene,prices,send,close,show,go:to=>send({c:'go',to}),shell:null!}
  }

  frame(now: GameState, _events: GameEvent[], dt: number, width: number, height: number): void {
    const v=this.visit, {root}=v
    v.shell=now.shell
    const to=now.shell.title?'title':now.shell.screen
    if(this.where!==to) {
      this.clear()
      this.where=to
      if(to==='title'||to==='fight') return
      root.hidden=false
      root.dataset.place=to
      this.draw=places[to](v)
      button(root,to==='map'?'Back to title':'Back to map',()=>v.go(to==='map'?'title':'map'),'back','Back')
    }
    this.draw?.(now,Math.min(dt,.1),width,height)
  }

  private clear(){
    this.visit.close()
    this.draw=undefined
    for(const obj of this.visit.scene.removeChildren()) obj.destroy({children:true})
    this.root.replaceChildren()
    this.root.hidden=true
  }
  destroy():void {this.clear();this.root.remove()}
}
