import { stall } from './stall.ts'
import { jukebox } from './jukebox.ts'
import { almanac } from './almanac.ts'
import { captains } from './captains.ts'
import { village } from './village.ts'
import { Assets, Container } from 'pixi.js'
import type { Command, GameEvent, GameState, Prices, Shell } from '../../../shared/seam.ts'
import { add, art, button, keys, picture, still, ui, type Frame, type Place, type Visit } from './common.ts'
import { map } from './map.ts'
import './places.css'

const places:Record<Place,(v:Visit)=>Frame>={map,village,captains,almanac,jukebox,stall}

const stops={village:'Village',captains:'Captains',almanac:'Almanac',jukebox:'Music',stall:'Stall'}

function shelf(root:HTMLElement,v:Visit){
  const dock=add(root,'nav','shelf')
  for(const to of keys(stops)){
    const b=button(dock,stops[to],()=>{
      if(root.dataset.place===to)return
      if(to==='jukebox'&&!v.shell.save.village.porch) {
        const sheet=v.show('Music porch')
        add(sheet,'p','','Build the music porch to open the jukebox')
        button(sheet,'Village',()=>v.go('village'),'action')
      } else v.go(to)
    },'','')
    picture(b,to==='captains'?ui('captain-'+v.shell.save.captain):art(to))
    add(b,'span','',stops[to])
  }
  return dock
}

const below='translateY(calc(100% + 42px))'
function pull(sheet:HTMLDialogElement,close:()=>void){
  let start=0,dy=0,id=-1
  queueMicrotask(()=>{if(sheet.scrollHeight<=sheet.clientHeight)sheet.style.touchAction='none'})
  sheet.onpointerdown=e=>{
    if(!e.isPrimary||e.button||sheet.scrollTop>0||still.matches)return
    start=e.clientY;dy=0;id=e.pointerId
  }
  sheet.onpointermove=e=>{
    if(e.pointerId!==id)return
    const d=Math.max(0,e.clientY-start)
    if(!dy&&d<5)return
    if(!sheet.hasPointerCapture(id)){
      sheet.setPointerCapture(id)
      sheet.getAnimations().forEach(a=>a.cancel())
    }
    dy=d
    sheet.style.transform='translateY('+dy+'px)'
  }
  sheet.onpointercancel=sheet.onpointerup=e=>{
    if(e.pointerId!==id)return
    id=-1
    if(!dy)return
    if(e.type==='pointerup'&&dy>Math.min(76,sheet.clientHeight*.24))return close()
    sheet.animate([{transform:sheet.style.transform},{transform:'none'}],{duration:165,easing:'ease-out'})
    sheet.style.transform=''
  }
}

type Room={root:HTMLElement,scene:Container,draw:Frame,place:Place}
const painted=(p:Place)=>p==='village'||p==='captains'
function discard(room?:Room){
  room?.root.remove()
  room?.scene.destroy({children:true})
}

export class Screens {
  private root:HTMLElement
  private visit:Visit
  private scene:Container
  private room?:Room
  private leaving?:Room
  private dock?:HTMLElement
  private travel?:()=>void

  constructor(host: HTMLElement, scene: Container, prices: Prices, send: (c: Command) => void) {
    this.scene=scene
    void Assets.load([art('shore'),art('tea'),art('timber')]).catch(()=>{})
    const root=this.root=add(host,'section','places')
    root.hidden=true
    for(const name of ['back','cloud','arch','bell','sign','shelf']) {
      root.style.setProperty('--'+name,'url("'+(['sign','shelf'].includes(name)?ui:art)(name)+'")')
    }
    let opener:HTMLElement|null,active:HTMLDialogElement|undefined
    function close(){
      const sheet=active
      if(!sheet)return
      active=undefined
      const from=getComputedStyle(sheet).transform
      sheet.close()
      opener?.focus({preventScroll:true})
      if(still.matches)return sheet.remove()
      // Leave the top layer immediately, so the next tap can go straight through.
      sheet.getAnimations().forEach(a=>a.cancel())
      sheet.inert=true
      sheet.open=true
      const exit=sheet.animate([{transform:from},{transform:below}],{duration:172,easing:'ease-in',fill:'forwards'})
      exit.onfinish=exit.oncancel=()=>sheet.remove()
    }
    function show(title:string){
      if(!active)opener=document.activeElement as HTMLElement
      active?.remove()
      const sheet=active=add(root,'dialog','slate')
      sheet.setAttribute('aria-label',title)
      add(sheet,'h2','',title)
      button(sheet,'Close',close,'dismiss','×')
      sheet.oncancel=e=>{e.preventDefault();close()}
      sheet.onclick=e=>{
        if(e.target!==sheet) return
        const box=sheet.getBoundingClientRect()
        if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) close()
      }
      pull(sheet,close)
      sheet.showModal()
      if(!still.matches)sheet.animate([{transform:below},{transform:'translateY(-4px)',offset:.8},{transform:'none'}],{duration:234,easing:'cubic-bezier(.16,.76,.32,1)'})
      return sheet
    }
    this.visit={root,scene,prices,send,close,show,go:to=>send({c:'go',to}),shell:null!}
  }

  private cross(old:Room,next:Room,w:number,h:number){
    this.leaving=old
    old.root.inert=true
    const forward=keys(places).indexOf(next.place)>keys(places).indexOf(old.place)
    const path=forward?next.place:old.place
    const vertical=path==='village'||path==='jukebox'
    const span=(vertical?h:w)*(forward?1:-1)*(path==='village'?-1:1)
    // The two rigged rooms are painted underneath the HTML. Peel the top layer off first.
    const over=painted(next.place)&&!painted(old.place)||!forward&&painted(next.place)===painted(old.place)
    if(over){old.root.style.zIndex='1';this.scene.addChild(old.scene)}
    const finish=()=>{
      if(this.leaving===old){discard(old);this.leaving=undefined}
    }
    const move=(room:Room,distance:number,enter:boolean)=>{
      const offset=vertical?'translateY('+distance+'px)':'translateX('+distance+'px)'
      const k=[{transform:offset},{transform:'none'}]
      const anim=room.root.animate(enter?k:k.reverse(),{fill:enter?'none':'forwards',duration:enter?342:212,easing:enter?'cubic-bezier(.16,.75,.25,1)':'cubic-bezier(.34,0,.63,.39)'})
      if(enter)anim.onfinish=()=>{
        finish()
        if(this.room===room){room.scene.position.set(0,0);this.travel=undefined}
      }
      if(!painted(room.place))return
      return ()=>{
        const u=anim.effect!.getComputedTiming().progress??1
        room.scene[vertical?'y':'x']=distance*(enter?1-u:u)
      }
    }
    const leave=move(old,-span*(over?1:.18),false)
    const enter=move(next,span*(over?.16:1),true)
    this.travel=()=>{
      if(this.leaving)leave?.()
      enter?.()
    }
  }

  frame(now:GameState,_events:GameEvent[],dt:number,width:number,height:number){
    const {root,visit:v}=this
    v.shell=now.shell
    const to=now.shell.title?'title':now.shell.screen
    if(to==='title'||to==='fight'){
      if(this.room)this.clear()
      return
    }
    if(this.room?.place!==to){
      v.close()
      discard(this.leaving);this.leaving=undefined;this.travel=undefined
      const old=this.room
      root.hidden=false
      root.dataset.place=to
      this.dock??=shelf(root,v)
      for(const [i,b] of Array.from(this.dock.children).entries())b.setAttribute('aria-current',String(keys(stops)[i]===to))
      v.root=add(root,'div','room '+to)
      v.scene=this.scene.addChild(new Container())
      this.room={root:v.root,scene:v.scene,draw:places[to](v),place:to}
      button(v.root,to==='map'?'Back to title':'Back to map',()=>v.go(to==='map'?'title':'map'),'back','Back')
      if(old){
        old.root.getAnimations().forEach(a=>a.cancel())
        old.scene.position.set(0,0)
        if(still.matches)discard(old)
        else this.cross(old,this.room,width,height)
      }
    }
    this.room.draw(now,Math.min(dt,.1),width,this.room.root.clientHeight)
    this.travel?.()
  }

  private clear(){
    this.visit.close()
    discard(this.leaving);discard(this.room)
    this.leaving=this.room=this.travel=undefined
    this.root.querySelectorAll('dialog').forEach(d=>d.remove())
    this.root.hidden=true
  }
  destroy(){this.clear();this.root.remove()}
}
