import { board } from './board.ts'
import { spring } from './spring.ts'
import { stall } from './stall.ts'
import { jukebox } from './jukebox.ts'
import { almanac } from './almanac.ts'
import { captains } from './captains.ts'
import { village } from './village.ts'
import { Assets, Container, Graphics } from 'pixi.js'
import type { Command, GameEvent, GameState, Prices, Shell } from '../../../shared/seam.ts'
import { add, art, beside, button, keys, picture, sound, still, ui, type Frame, type Place, type Visit } from './common.ts'
import { GOODS, TUNES, VILLAGE } from '../../../shared/names.ts'
import { face } from './portrait.ts'
import { map, remember } from './map.ts'
import './places.css'
import './wide.css'

const places:Record<Place,(v:Visit)=>Frame>={map,village,captains,almanac,jukebox,stall,spring,board}

const stops={village:'Village',captains:'Captains',almanac:'Guestbook',jukebox:'Music',stall:'Shop'}

const decoded=new Map<string,HTMLImageElement>()
const rest=()=>new Promise<void>(resolve=>{
  if(typeof requestIdleCallback==='function')requestIdleCallback(()=>resolve(),{timeout:120})
  else setTimeout(resolve,30)
})
async function decode(path:string){
  if(decoded.has(path))return
  const img=new Image()
  img.src=path
  await img.decode()
  decoded.set(path,img)
}

const pool=['spring','spring-water','spring-ice','snowLanterns'].map(art)
function scenery(to:Place,{save}:Shell,wide:boolean){
  const pictures=[...['back','village','almanac','jukebox','stall'].map(art),ui('captain-'+save.captain),ui('shelf'),ui('sign')]
  const sprites:string[]=[]
  if(to==='spring'||to==='village')sprites.push(art(wide?'wide-'+to:'shore'),...pool)
  if(to==='spring')sprites.push(art('spring-jar'),ui('well'))
  if(to==='village'){
    sprites.push(ui('frost'),ui('shelf'),...['timber','lanterns1','lanterns2','bowl',...save.wearing.filter(k=>k==='koiPond'||k==='jadeTubs')].map(art),
      ...keys(VILLAGE).map(k=>art(k+(save.village[k]??0))))
    pictures.push(ui('mallet'),art('coil'))
  }
  if(to==='captains') {sprites.push(art(wide?'wide-captains':'tea'));pictures.push(art('chairs'))}
  if(to==='map')pictures.push(...[wide?'wide-ascent':'ascent','arch','cloud','horizon'].map(art),'art/ui/brass-star.svg')
  if(to==='board')pictures.push(art(wide?'wide-board':'shore'))
  if(to==='stall')pictures.push(...(wide?['wide-stall',...keys(GOODS)]:['horizon','market',...keys(GOODS)]).map(art))
  if(to==='almanac')pictures.push(...(wide?['wide-almanac']:['tea','folio']).map(art))
  if(to==='jukebox')pictures.push(...(wide?['wide-jukebox',...keys(TUNES)]:['tea','music',...save.tunes]).map(art))
  return Promise.allSettled([...pictures.map(decode),...sprites.map(path=>Assets.load(path))])
}

async function prepare({save,bench}:Shell,wide:boolean){
  const paths=[...[wide?'wide-ascent':'ascent','arch','cloud','back','village','almanac','jukebox','stall'].map(art),
    ui('captain-'+save.captain),ui('shelf'),ui('sign'),'art/ui/brass-star.svg',ui('mallet'),art('chairs'),
    ...(wide?[]:['tea','folio','music','market']).map(art),...[...keys(TUNES),...keys(GOODS)].map(art),...keys(GOODS).map(k=>ui('try-'+k))]
  void document.fonts.load('900 18px Peak')
  if(wide)paths.unshift(ui('wide-cloud'))
  const sprites=[...(wide?[]:[art('shore')]),...pool,art('spring-jar'),art(wide?'wide-captains':'tea'),art('timber'),ui('frost'),...keys(VILLAGE).map(k=>art(k+(save.village[k]??0)))]
  for(let i=0;i<paths.length;i+=3){
    await rest()
    const loads:Promise<unknown>[]=paths.slice(i,i+3).map(decode)
    if(i<sprites.length)loads.push(Assets.load(sprites.slice(i,i+3)))
    await Promise.allSettled(loads)
  }
  for(const id of new Set([...bench,...save.crew,...save.met.slice(-12)])){
    await rest()
    await face(id)?.catch(()=>{})
  }
}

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
    if(v.wide){
      const digit=String(dock.childElementCount)
      b.setAttribute('aria-keyshortcuts',digit)
      add(b,'kbd','',digit).setAttribute('aria-hidden','true')
    }
  }
  return dock
}

const below='translateY(calc(100% + 42px))'
function pull(sheet:HTMLDialogElement,close:()=>void){
  let start=0,dy=0,id=-1
  queueMicrotask(()=>{if(!sheet.querySelector('.tip-jar')&&sheet.scrollHeight<=sheet.clientHeight)sheet.style.touchAction='none'})
  sheet.onpointerdown=e=>{
    if(!e.isPrimary||e.button||sheet.scrollTop>0)return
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
    if(!still.matches)sheet.style.transform='translateY('+dy+'px)'
  }
  sheet.onpointercancel=sheet.onpointerup=e=>{
    if(e.pointerId!==id)return
    id=-1
    if(!dy)return
    if(e.type==='pointerup'&&dy>Math.min(76,sheet.clientHeight*.24))return close()
    if(still.matches)return
    sheet.animate([{transform:sheet.style.transform},{transform:'none'}],{duration:165,easing:'ease-out'})
    sheet.style.transform=''
  }
}

type Room={root:HTMLElement,scene:Container,draw:Frame,place:Place}
const painted=(p:Place)=>p==='village'||p==='captains'||p==='spring'
function discard(room?:Room){
  room?.root.remove()
  room?.scene.destroy({children:true})
}

export class Screens {
  private root:HTMLElement
  private tag:HTMLElement
  private visit:Visit
  private scene:Container
  private tour=false
  private arriving?:{to:Place,ready:boolean}
  private room?:Room
  private leaving?:Room
  private dock?:HTMLElement
  private portrait?:HTMLImageElement
  private captain?:Shell['save']['captain']
  private top?:number
  private left?:number
  private travel?:()=>void

  private shortcut=(e:KeyboardEvent)=>{
    if(this.root.hidden||!this.dock||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
    if(this.root.querySelector('dialog:modal')||(e.target as HTMLElement).closest?.('input,textarea,select,[contenteditable]'))return
    const stop=this.dock.children[Number(e.key)-1] as HTMLButtonElement|undefined
    if(stop){
      e.preventDefault()
      stop.focus({preventScroll:true})
      stop.click()
    }
  }

  constructor(host: HTMLElement, scene: Container, prices: Prices, send: (c: Command) => void) {
    this.scene=scene
    const root=this.root=add(host,'section','places')
    this.tag=add(root,'div','test-tag ink','Test coins. Worth nothing.')
    this.tag.hidden=true
    root.hidden=true
    let pressed:HTMLButtonElement|null=null
    const release=()=>{pressed?.classList.remove('down');pressed=null}
    root.addEventListener('pointerdown',e=>{
      if(!e.isPrimary)return
      release()
      pressed=(e.target as Element).closest('button:enabled')
      pressed?.classList.add('down')
    },true)
    for(const event of ['pointerup','pointercancel','pointerleave','lostpointercapture'])root.addEventListener(event,release)
    for(const name of ['back','cloud','arch','sign','shelf']) {
      root.style.setProperty('--'+name,'url("'+(['sign','shelf'].includes(name)?ui:art)(name)+'")')
    }
    const wide=host.classList.contains('wide')
    if(wide)window.addEventListener('keydown',this.shortcut)
    const away=wide?'translateX(3vh)':below
    let opener:HTMLElement|null,active:HTMLDialogElement|undefined
    const anchor=wide?new ResizeObserver(()=>{
      if(active&&opener)beside(active,opener)
    }):null
    function close(){
      const sheet=active
      if(!sheet)return
      anchor?.disconnect()
      active=undefined
      const from=getComputedStyle(sheet).transform
      sheet.close()
      opener?.focus({preventScroll:true})
      if(still.matches)return sheet.remove()
      // Leave the top layer immediately, so the next tap can go straight through.
      sheet.getAnimations().forEach(a=>a.cancel())
      sheet.inert=true
      sheet.open=true
      const exit=sheet.animate([{transform:from},{transform:away,opacity:wide?0:1}],{duration:wide?122:172,easing:'ease-in',fill:'forwards'})
      exit.onfinish=exit.oncancel=()=>sheet.remove()
    }
    function show(title:string){
      if(!active)opener=document.activeElement as HTMLElement
      anchor?.disconnect()
      active?.remove()
      const sheet=active=add(root,'dialog','slate')
      root.prepend(sheet)
      sheet.setAttribute('aria-label',title)
      add(sheet,'h2','',title)
      button(sheet,'Close',close,'dismiss','×')
      sheet.oncancel=e=>{e.preventDefault();close()}
      sheet.onclick=e=>{
        if(e.target!==sheet) return
        const box=sheet.getBoundingClientRect()
        if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) close()
      }
      if(!wide)pull(sheet,close)
      sheet.showModal()
      sound(root,'sheet')
      if(wide){
        if(opener?.matches('.arch,.landmark,.lot,.trail')){
          anchor?.observe(root)
          anchor?.observe(sheet)
        }
        if(!still.matches)sheet.animate([{transform:away,opacity:0},{transform:'translateX(-3px)',opacity:1,offset:.78},{transform:'none'}],{duration:174,easing:'ease-out'})
      }else if(!still.matches)sheet.animate([{transform:below},{transform:'translateY(-4px)',offset:.8},{transform:'none'}],{duration:234,easing:'cubic-bezier(.16,.76,.32,1)'})
      return sheet
    }
    this.visit={wide,root,scene,prices,send,close,show,go:to=>send({c:'go',to}),shell:null!}
  }

  private cross(old:Room,next:Room,w:number,h:number){
    this.leaving=old
    old.root.inert=true
    const forward=keys(places).indexOf(next.place)>keys(places).indexOf(old.place)
    const path=forward?next.place:old.place
    const vertical=path==='village'||path==='jukebox'
    const span=(vertical?h:w)*(forward?1:-1)
    // The rigged rooms are painted underneath the HTML. Peel the top layer off first.
    const over=painted(next.place)===painted(old.place)?!forward:painted(next.place)
    if(over){old.root.style.zIndex='1';this.scene.addChild(old.scene)}
    // Both paintings extend past the phone edges. Reveal only the part entering the frame.
    const front=over?old.scene:next.scene
    const crop=path==='spring'&&painted(old.place)&&painted(next.place)
      ?front.addChild(new Graphics().rect(0,0,w,h).fill(0xffffff)):null
    if(crop)front.mask=crop
    const finish=()=>{
      if(crop&&!front.destroyed){front.mask=null;crop.destroy()}
      if(this.leaving===old){discard(old);this.leaving=undefined}
    }
    const move=(room:Room,distance:number,enter:boolean)=>{
      const offset=vertical?'translateY('+distance+'px)':'translateX('+distance+'px)'
      const overlap=painted(old.place)&&painted(next.place)
      const k=[{transform:offset,opacity:overlap?0:enter?1:.82},{transform:'none',opacity:1}]
      const anim=room.root.animate(enter?k:k.reverse(),{fill:enter?'none':'forwards',duration:enter?342:212,easing:enter?'cubic-bezier(.16,.75,.25,1)':'cubic-bezier(.34,0,.63,.39)'})
      if(enter)anim.onfinish=anim.oncancel=()=>{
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
    if(!v.shell)void prepare(now.shell,v.wide)
    v.shell=now.shell
    if(this.tour!==!!v.shell.tour){
      this.tour=!!v.shell.tour
      this.arriving=undefined
      this.left=undefined
      if(this.room)this.clear()
    }
    remember(v.shell.save.stars)
    const to=now.shell.title?'title':now.shell.screen
    const showTest=now.shell.test&&(to==='spring'||to==='stall'||(to==='almanac'&&!!root.querySelector('dialog:modal .tip-jar')))
    if(this.tag.hidden===!!showTest)this.tag.hidden=!showTest
    if(to==='title'||to==='fight'){
      if(this.arriving){
        this.arriving=undefined
        root.classList.remove('waiting')
        root.hidden=true
      }
      if(this.room)this.clear()
      return
    }
    if(this.room?.place!==to){
      if(this.arriving?.to!==to){
        const pending={to,ready:false}
        this.arriving=pending
        void scenery(to,v.shell,v.wide).then(()=>pending.ready=true)
        root.hidden=false
        root.classList.toggle('waiting',!this.room)
        if(this.room)this.room.root.inert=true
      }
      if(!this.arriving.ready)return
      this.arriving=undefined
      root.classList.remove('waiting')
      v.close()
      discard(this.leaving);this.leaving=undefined;this.travel=undefined
      const old=this.room
      if(old?.place==='map')this.top=old.root.querySelector('.ascent')!.scrollTop
      if(old?.place==='village')this.left=old.root.querySelector('.lane')!.scrollLeft
      root.hidden=false
      root.dataset.place=to
      this.dock??=shelf(root,v)
      this.portrait??=this.dock.querySelectorAll('img')[1]
      for(const [i,b] of Array.from(this.dock.children).entries())b.setAttribute('aria-current',String(keys(stops)[i]===to))
      v.root=add(root,'div','room '+to)
      v.scene=this.scene.addChild(new Container())
      this.room={root:v.root,scene:v.scene,draw:places[to](v),place:to}
      const back=to==='map'?'title':to==='spring'?(old?.place==='village'?'village':'title'):'map'
      button(v.root,'Back to '+back,()=>v.go(back),'back','Back')
      if(old){
        old.root.getAnimations().forEach(a=>a.cancel())
        old.scene.position.set(0,0)
        if(v.wide||still.matches)discard(old)
        else this.cross(old,this.room,width,height)
      }
    }
    if(this.arriving){this.arriving=undefined;this.room.root.inert=false}
    if(this.captain!==v.shell.save.captain){
      this.captain=v.shell.save.captain
      this.portrait!.src=ui('captain-'+this.captain)
    }
    this.room.draw(now,Math.min(dt/(now.shell.speed||1),.1),width,this.room.root.clientHeight)
    if(to==='map'&&this.top!==undefined){
      this.room.root.querySelector('.ascent')!.scrollTop=this.top
      this.top=undefined
    }
    if(to==='village'&&this.left!==undefined){
      this.room.root.querySelector('.lane')!.scrollLeft=this.left
      this.left=undefined
    }
    this.travel?.()
  }

  private clear(){
    this.top=undefined
    this.visit.close()
    discard(this.leaving);discard(this.room)
    this.leaving=this.room=this.travel=undefined
    this.root.querySelectorAll('dialog').forEach(d=>d.remove())
    this.root.hidden=true
  }
  destroy(){window.removeEventListener('keydown',this.shortcut);this.clear();this.root.remove()}
}
