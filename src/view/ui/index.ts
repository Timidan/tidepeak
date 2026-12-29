import { type CardKind, type Command, type GameEvent, type GameState, type Layout, type Lesson, type Prices, type Enemy, type EnemyKind, type Traits, type Tower, type TowerKind } from '../../shared/seam.ts'
import type { UiPart } from '../parts.ts'
import { CARDS, TOWERS, SUPPLIES, TRAPS, CAPTAINS, CLIMBERS, BOSSES, HELPS, LEVELS, TUNES } from '../../shared/names.ts'
import { powersOf } from '../../sim/powers.ts'
import { ENEMIES, RANGE, RARE_PAYS } from '../../sim/data.ts'
import { available, itemName, placement, supply, type Item } from './placement.ts'
import { centerY } from '../stage/path.ts'
import { WORLD, fit } from '../stage/wide.ts'
import { yetiIcon } from '../yeti/index.ts'
import { towerIcon } from '../towers/index.ts'
import { shareButtons } from './screens/common.ts'
import { postLabel } from './screens/board.ts'
import './ui.css'

type Point = { x: number; y: number }
const named = (kind: TowerKind, final = 0) => final ? TOWERS[kind].finals[final-1][0] : TOWERS[kind].name
const art = (name: string) => `art/ui/${name}.webp`
const icon = (name: string, alt = '') => `<img draggable="false" src="${art(name)}" alt="${alt}">`
const cost = (n: number) => `<span class="price">${icon('shard','Shards ')}${n}</span>`
const button = (cls: string, html: string, click: () => void) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = cls
  b.innerHTML = html
  b.onclick = click
  return b
}
function text(el: Element, value: string | number) {
  if (el.textContent !== String(value)) el.textContent = String(value)
}
function perk(y: Traits) {
  const powers = powersOf(y)
  const power = powers.find(p=>p.trait === 'Storm Cloud' || p.trait === 'Ice Laser') ?? powers[0]
  if (!power) return [y.fur,'Work the machine']
  return [power.trait==='None' ? 'Living spring' : 'Yeti '+y.id, power.words]
}
const machine = (kind: TowerKind, level = 1, final = 0) =>
  `<img draggable="false" src="${towerIcon(kind,level,final)}" alt="${named(kind,final)}">`
const counter:Partial<Record<EnemyKind,TowerKind>>={
  walker:'siphon',boilover:'mortar',boulder:'bell',glider:'harpoon',wraith:'prism',furnace:'siphon',
  blower:'brazier',cinder:'mortar',stack:'mortar',mini:'mortar',medic:'wheel',mirror:'kettle',
  jackfrost:'siphon',bubble:'siphon',diamond:'mortar',matrix:'mortar',queen:'siphon',origami:'brazier'
}
const tools:Partial<Record<EnemyKind,string>>={
  sprinter:'stickyRice',sponge:'valve',skater:'valve',volcanic:'gate',phantom:'ladle',zeues:'valve',dam:'mallet'
}
const visitors = {...CLIMBERS,...BOSSES}
const faces = (wave:GameState['later'][number])=>wave.map(([k,n])=>`<span>${icon(k,visitors[k][0])}${n}</span>`).join('')
function read(key:string) {
  try { return localStorage.getItem('tidepeak.'+key) } catch { return null }
}
function remember(key:string,value:string) {
  try { localStorage.setItem('tidepeak.'+key,value) } catch { /* local memory still works */ }
}
function seenKinds():Set<EnemyKind> {
  try { return new Set(JSON.parse(read('seen')??'[]')) } catch { return new Set() }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
function move(el:Element, frames:Keyframe[], duration:number, done?:()=>void) {
  if (reduced.matches) return done?.()
  const a=el.animate(frames,{duration,easing:'ease-out'})
  if (done) a.onfinish=a.oncancel=done
  return a
}
function retire(el:HTMLElement,frames:Keyframe[],ms:number) {
  el.inert=true
  move(el,frames,ms,()=>{if (el.inert) el.hidden=true})
}
function restore(el:HTMLElement) {
  el.inert=false
  el.getAnimations().forEach(a=>{a.oncancel=null;a.cancel()})
  el.hidden=false
}
function stamp(b:HTMLButtonElement,key:string) {
  b.insertAdjacentHTML('afterbegin',`<kbd aria-hidden="true">${key}</kbd>`)
}

// Make the cold version once, off the moving scene.
function grey(img:HTMLImageElement) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=180
  const ctx=canvas.getContext('2d')!
  const scale=180/Math.max(img.naturalWidth,img.naturalHeight)
  const w=img.naturalWidth*scale,h=img.naturalHeight*scale
  ctx.drawImage(img,(180-w)/2,(180-h)/2,w,h)
  const pixels=ctx.getImageData(0,0,180,180),d=pixels.data
  for(let i=0;i<d.length;i+=4) d[i]=d[i+1]=d[i+2]=(d[i]+2*d[i+1]+d[i+2])/4
  ctx.putImageData(pixels,0,0)
  img.after(canvas)
}

let font: FontFace | undefined

export class Ui implements UiPart {
  private root = document.createElement('div')
  private find = (s: string) => this.root.querySelector<HTMLElement>(s)!
  private layout: Layout
  private placing?: Item
  private bench=document.createElement('div')
  private marks=document.createElement('div')
  private held?:TowerKind
  private hovered?:number
  private repeat=false
  private stock=''
  private spaces=-1
  private bagState = ''
  private prices: Prices
  private send: (c: Command) => void
  private now!: GameState
  private controls: HTMLElement
  private sound: HTMLButtonElement
  private portraits = new Map<number,Promise<HTMLCanvasElement>>()
  private arrivals: string[] = []
  private lookout = document.createElement('details')
  private forecast = ''
  private seen=seenKinds()
  private trail=button('trail','',()=>this.trail.hidden=true)
  private queue:Enemy[]=[]
  private until=0
  private obscured=0
  private trailEnemy?:Enemy
  meet?: (enemy:Enemy)=>void
  private noticeUntil=0
  private lossTimer?: number
  private greeted=0
  private selectedPad = 0
  private selectedTower?: Tower
  private handles = new Map<number,HTMLButtonElement>()
  private hold?: number
  private speed: HTMLButtonElement
  private menu: HTMLElement
  private stowed: HTMLElement
  private scroll: HTMLElement
  private dipper: HTMLElement
  private line = -1
  private aimDirty = true
  private practice = false
  private modal: HTMLElement
  private pop!: HTMLButtonElement
  private bag: HTMLButtonElement
  private next: HTMLButtonElement
  private observer: ResizeObserver
  private anchor?: Point
  private leaked?: EnemyKind
  private lastTime = -1
  private phase = ''
  private showResultAt=0
  private bossId=0
  private charge = -1
  private captain = ''
  private hand = ''
  private tipTimer?: number
  private counters: NodeListOf<Element>
  private bonus: HTMLElement
  private lastShards = -1
  private chips: {el:HTMLElement, value:number, flight?:Animation}[]=[]
  private spent:HTMLElement
  private pending=0

  reach: UiPart['reach'] = null

  constructor(host: HTMLElement, layout: Layout, prices: Prices, send: (c: Command) => void) {
    this.layout = layout
    this.prices = prices
    this.send = send
    if (!font) {
      font = new FontFace('Tide Sans', 'url("art/ui/SourceSans3-Black.woff2")', {weight:'900'})
      document.fonts.add(font)
    }
    const r = this.root
    r.className = 'tide-ui'
    r.addEventListener('pointerdown',e=>{
      const b=(e.target as Element).closest('button')
      if (b && e.isPrimary && !b.disabled) b.classList.add('down')
    })
    const release=()=>r.querySelector('button.down')?.classList.remove('down')
    r.addEventListener('pointerup',release,true)
    r.addEventListener('pointercancel',release,true)
    r.addEventListener('pointerleave',release)
    r.addEventListener('pointerout',e=>{
      const b=(e.target as Element).closest('button.down')
      if (b && !b.contains(e.relatedTarget as Node)) release()
    })
    r.style.setProperty('--lip','url("art/ui/bucket-lip.svg")')
    r.style.setProperty('--paper','url("art/ui/bath-note.svg")')
    r.addEventListener('error',e=>{
      const img=e.target
      if (!(img instanceof HTMLImageElement)) return
      if (img.closest('.portrait')) {img.parentElement!.className='pop scoop';img.src=art('ladle')}
      else if (img.closest('.arrivals,.notice,.leak') && !img.src.endsWith('/plain.webp')) img.src=art('plain')
    },true)
    for (const name of ['sign','shelf','ledge','bucket','peg']) r.style.setProperty('--'+name, `url("${art(name)}")`)
    r.innerHTML = `<div class="stats"><span>${icon('well','Lives ')}<b></b><i class="bead"></i></span>
      <span>${icon('wave','Wave ')}<b></b></span><span>${icon('shard','Shards ')}<b></b></span></div>
      <img class="fissure" src="art/ui/fissure.svg" alt=""><div class="handles"></div><div class="friend" hidden></div><div class="controls"></div><div class="dock"></div>
      <div class="arrivals">${layout.ways.map(()=>'<div></div>').join('')}</div>
      <div class="tokens" aria-label="Blessings held"></div><div class="heat" hidden><b></b><div role="meter" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
      <div class="breach" role="status" hidden></div>
      <div class="notice" role="status" hidden></div>
      <div class="teacher" hidden>${icon('captain-lofi','Lofi')}<i hidden></i><div role="status"><span></span></div></div>
      <div class="dipper" hidden aria-hidden="true"><div><i></i><img src="art/ui/dipper.svg" alt="">
        <svg viewBox="0 0 26 49"><path d="M12 2Q7 7 10 17T9 40L2 44Q9 48 24 44L16 40Q18 29 15 16T16 2" fill="#10cddc" stroke="#063952" stroke-width="1.5"/>
        <path d="M12 4C8 11 16 25 11 40L7 43M16 38L21 33M7 38L3 35" fill="none" stroke="#e3ffff" stroke-width="2.5" stroke-linecap="round"/></svg>
      </div></div>
      <i class="finished"></i><div class="strike">${icon('mallet')}</div><div class="pin" hidden></div><div class="tip" role="status" hidden></div><div class="menu" hidden></div><div class="stowed" hidden></div><div class="modal" hidden></div>`
    this.trail.hidden=true
    r.append(this.trail)
    this.lookout.hidden=true
    this.lookout.ontoggle=()=>{this.aimDirty=true}
    this.lookout.innerHTML='<summary>Lookout</summary><section></section>'
    this.find('.arrivals').append(this.lookout)
    this.counters = r.querySelectorAll('.stats b')
    this.find('.stats span:last-child').insertAdjacentHTML('beforeend','<i class="spent">'+icon('shard')+'</i>')
    this.spent=this.find('.spent')
    for (let i=0;i<6;i++) {
      const el=document.createElement('img')
      el.className='chip'
      el.src=art('shard')
      r.append(el)
      this.chips.push({el,value:0})
    }
    this.menu = this.find('.menu')
    this.stowed=this.find('.stowed')
    this.scroll = this.find('.teacher')
    this.scroll.append(button('sign','Start the climb',()=>this.act({c:'skip'})))
    this.dipper = this.find('.dipper')
    this.menu.onscroll=()=>{this.aimDirty=true}
    this.modal = this.find('.modal')
    this.bag = button('bag', icon('bag'), () => this.menu.classList.contains('supplies')&&!this.menu.hidden?this.dismiss():this.openBag())
    this.bag.setAttribute('aria-label','Supplies and traps')
    this.bag.setAttribute('aria-expanded','false')
    this.next = button('call sign', 'Start wave<span>+<b></b>'+icon('shard',' shards')+'</span>', () => this.act({c:'next'}))
    this.find('.dock').append(this.bag,this.next)
    this.bonus = this.find('.call b')
    const pause = button('pause','<i></i>',()=>this.act({c:'pause'}))
    pause.setAttribute('aria-label','Pause')
    this.speed = button('speed','',()=>this.act({c:'speed'}))
    this.speed.setAttribute('aria-label','Change speed')
    this.sound = button('sound',icon('horn'),()=>this.act({c:'sound'}))
    this.controls = this.find('.controls')
    this.controls.append(pause,this.sound,button('skip','Skip',()=>this.act({c:'skip'})),this.speed)
    if (WORLD.wide) {
      this.speed.append(document.createElement('span'))
      stamp(this.speed,'F')
      stamp(this.sound,'M')
      stamp(pause,'P')
      stamp(this.bag,'Q')
      stamp(this.next,'Space')
      this.bench.className='machines'
      this.marks.className='spaces'
      this.find('.dock').before(this.marks,this.bench)
      host.addEventListener('pointerdown',this.pointer,true)
      host.addEventListener('contextmenu',this.cancel)
      window.addEventListener('keydown',this.key)
      this.modal.onclick=e=>{
        if (e.target===this.modal && this.now.shell.paused) this.send({c:'pause'})
      }
    }
    host.append(r)
    this.observer = new ResizeObserver(() => this.position(true))
    this.observer.observe(r)
  }

  private pointer=(e:PointerEvent)=>{
    this.repeat=e.shiftKey
    if (e.button===2 && (this.held || !this.menu.hidden)) e.stopPropagation()
    if (this.lookout.open && !(e.target as Element).closest('details,.peek')) this.lookout.open=false
  }
  private cancel=(e:MouseEvent)=>{
    if (this.held || !this.menu.hidden) { e.preventDefault(); this.dismiss() }
  }
  private key=(e:KeyboardEvent)=>{
    if (!WORLD.wide || this.root.hidden || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
      (e.target as HTMLElement).closest?.('input,textarea,select,[contenteditable]') || !this.now) return
    if (!this.modal.hidden) {
      if ((e.key==='Escape' || e.key.toLowerCase()==='p') && this.now.shell.paused && !e.repeat) {
        e.preventDefault()
        this.send({c:'pause'})
      }
      return
    }
    if (e.key==='Escape' ? this.held || !this.menu.hidden || this.lookout.open : e.key.toLowerCase()==='q' && !e.repeat && this.bag.getAttribute('aria-expanded')==='true') {
      e.preventDefault()
      this.dismiss()
      return
    }
    if (e.repeat || !this.menu.hidden || this.lookout.open || !['wave','calm'].includes(this.now.phase)) return
    const key=e.key.toLowerCase()
    if (key==='p'||key==='escape'||key==='f'||key==='m') {
      e.preventDefault()
      this.act({c:key==='f'?'speed':key==='m'?'sound':'pause'})
      return
    }
    if (this.now.shell.watching) return
    if (e.code==='Space') {
      e.preventDefault()
      if (!this.practice && this.now.phase==='calm') this.next.click()
    } else if (key==='q' && this.bag.offsetWidth) this.bag.click()
    else if (key==='e') this.pop.click()
    const digit=/^(?:Digit|Numpad)([1-9])$/.exec(e.code)
    if (digit) {
      const b=this.bench.children[Number(digit[1])-1+(e.shiftKey?9:0)] as HTMLButtonElement
      if (b) {e.preventDefault();b.click()}
    }
  }

  private free(i:number) {
    const {twist,towers}=this.now
    return !towers.some(t=>t.pad===i) && !(twist.k==='dam' && twist.smashed.includes(i)) &&
      !(twist.k==='cistern' && twist.locks.some(l=>l.pad===i&&!l.open))
  }

  private fits(k:TowerKind,i:number) {
    return (k==='wheel'||k==='vault')===(this.layout.pads[i].kind==='water')
  }

  private machines(s:GameState) {
    const stock=s.machines.join(',')
    let spaces=0
    for (let i=0;i<this.layout.pads.length;i++) if (this.free(i)) spaces|=1<<i
    if (stock===this.stock && spaces===this.spaces && this.lastShards===s.shards) return
    if (stock!==this.stock) {
      this.aimDirty=true
      this.stock=stock
      this.bench.replaceChildren()
      s.machines.forEach((k,i)=>{
        const b=button('tool',machine(k)+cost(this.prices.build[k]),()=>{
          if (b.getAttribute('aria-disabled')==='true') return
          const same=this.held===k
          this.dismiss()
          if (!same) {
            this.held=k
            b.setAttribute('aria-pressed','true')
            this.markPads()
          }
        })
        b.dataset.kind=k
        b.setAttribute('aria-pressed','false')
        stamp(b,i<9?String(i+1):'⇧'+(i-8))
        this.describe(b,named(k),TOWERS[k].does)
        const img=b.querySelector('img')!
        img.onload=()=>grey(img)
        this.bench.append(b)
      })
    }
    s.machines.forEach((k,i)=>{
      const off=s.shards<this.prices.build[k] || !this.layout.pads.some((_,j)=>(spaces & 1<<j)&&this.fits(k,j))
      this.bench.children[i].setAttribute('aria-disabled',String(off))
      if (off && this.held===k) this.dismiss()
    })
    if (this.held && spaces!==this.spaces) this.markPads()
    this.spaces=spaces
  }

  private markPads() {
    const k=this.held!
    this.marks.replaceChildren()
    this.layout.pads.forEach((pad,i)=>{
      if (!this.fits(k,i)||!this.free(i)) return
      const {x,y}=this.project(...pad.at)
      const b=button('space','',()=>this.openPad(i,pad.kind,{x,y}))
      b.style.cssText=`left:${x}px;top:${y}px`
      b.dataset.pad=String(i)
      b.setAttribute('aria-label',named(k)+' · '+(i+1))
      b.onkeydown=e=>{this.repeat=e.shiftKey}
      b.onfocus=()=>this.hover({pad:i})
      b.onblur=()=>this.hover(null)
      this.marks.append(b)
    })
    this.hover({pad:this.hovered})
  }

  hover(hit:{pad?:number;tower?:number}|null) {
    if (!WORLD.wide) return
    const i=hit?.pad,k=this.held
    this.hovered=i
    if (!k) return
    this.reach=null
    this.marks.querySelector('img')?.remove()
    if (i===undefined) return
    const b=this.marks.querySelector(`[data-pad="${i}"]`)
    if (!b) return
    const [x,y]=this.layout.pads[i].at
    this.reach={x,y,r:RANGE[k]}
    b.innerHTML=machine(k)
  }

  private act(command: Command) {
    this.dismiss()
    this.send(command)
  }

  update(s: GameState, events: GameEvent[]) {
    if (s.t<this.lastTime || (this.root.hidden && s.shell.screen==='fight')) {
      for (const chip of this.chips) {
        chip.flight?.cancel()
        chip.flight=undefined
        chip.value=0
      }
      this.bossId=0
      this.find('.heat').hidden=true
      this.lastShards=-1
      this.pending=0
      this.leaked=undefined
      this.find('.breach').hidden=true
      this.trail.hidden=true
      this.queue.length=0
      this.root.classList.remove('packed')
      this.greeted=0
      this.find('.notice').hidden=true
      this.dismiss()
    }
    this.now = s
    this.lastTime = s.t
    for (const event of events) {
      if (event.e==='build' || event.e==='sell') this.aimDirty=true
      if (event.e==='upgrade' && !reduced.matches) {
        const at=this.project(event.x,event.y), hammer=this.find('.strike')
        hammer.style.left=at.x+'px'
        hammer.style.top=at.y-35+'px'
        move(hammer,[
          {opacity:0,transform:'translate(7px,-9px) rotate(14deg)'},
          {opacity:1,transform:'translate(13px,-17px) rotate(36deg)',offset:.28,easing:'ease-in'},
          {opacity:1,transform:'translateY(6px) rotate(-25deg)',offset:.56},
          {opacity:1,transform:'rotate(-8deg)',offset:.73},
          {opacity:0,transform:'translate(8px,-9px) rotate(4deg)'}],250)
      }
    }
    const lost=Number(this.counters[0].textContent)-s.lives
    if(lost>0){
      const leaks=events.filter(e=>e.e==='leak')
      const last=leaks.at(-1)
      if(last){
        this.leaked=last.enemy.kind
        const hit=this.find('.breach'),well=this.project(...this.layout.well)
        const kinds=new Set(leaks.map(e=>e.enemy.kind))
        const total=lost+(hit.hidden?0:Number(hit.dataset.lost))
        if(hit.hidden)hit.replaceChildren()
        hit.querySelector('b')?.remove()
        for(const kind of kinds)if(!hit.querySelector('[alt="'+visitors[kind][0]+'"]'))
          hit.insertAdjacentHTML('beforeend',icon(kind,visitors[kind][0]))
        hit.insertAdjacentHTML('beforeend','<b>−'+total+icon('well',' lives')+'</b>')
        hit.dataset.lost=String(total)
        hit.style.left=(WORLD.wide?Math.min(this.root.clientWidth-95,well.x):well.x)+'px'
        hit.style.top=Math.max(well.y-(WORLD.wide?this.root.clientHeight*.115:0),this.controls.offsetTop+this.controls.offsetHeight+28)+'px'
        hit.hidden=false
        clearTimeout(this.lossTimer)
        this.lossTimer=window.setTimeout(()=>hit.hidden=true,1230)
        move(hit,[{transform:'translateY(17px) scale(.7)'},{transform:'translateY(-5px) rotate(-5deg)',offset:.55},{}],280)
        if(!reduced.matches)this.leak(last.enemy.road)
      }
    }
    const {title,paused,speed,sound,best} = s.shell
    if (!title && s.shell.screen!=='fight') {
      if (!this.root.hidden) {this.dismiss();this.root.hidden=true;this.phase=''}
      return
    }
    if (this.root.hidden) {this.root.hidden=false;this.position()}
    const practice=s.shell.mode==='lesson'
    if (practice!==this.practice) {
      this.root.classList.remove('packed')
      this.practice=practice
      this.root.classList.toggle('practice',practice)
      this.phase=''
    }
    if(practice && !this.root.classList.contains('packed') && s.shell.lesson?.at.some(t=>t.at==='bag')){
      this.root.classList.add('packed')
      this.aimDirty=true
    }
    const rival=s.shell.rival
    const end=s.phase==='won'||s.phase==='lost'
    if (!end || title) this.showResultAt=0
    else if (!this.showResultAt) {
      this.showResultAt=performance.now()+900
      this.dismiss()
    }
    const wait=end && !WORLD.wide && !reduced.matches && performance.now()<this.showResultAt
    const phase = title ? 'title' : paused ? 'paused' : s.phase === 'cards' ? 'cards:'+s.offer.join(',') :
      wait?'wave':s.phase
    const changed=this.phase!==phase
    const pick=changed && this.phase.startsWith('cards:') && phase==='calm' ? s.cards.at(-1) : undefined
    const draft=pick && !reduced.matches ? this.find('.draft') : null
    if (changed) {
      this.phase = phase
      this.modal.hidden = phase === 'wave' || phase === 'calm'
      this.modal.classList.toggle('start',title)
      if (WORLD.wide) this.bench.hidden=!this.modal.hidden || !!s.shell.watching
      this.controls.hidden = !this.modal.hidden
      this.find('.handles').hidden=!this.modal.hidden
      if (!this.modal.hidden) for (const sel of ['.trail','.friend','.arrivals','.notice','.heat']) this.find(sel).hidden=true
      this.find('.tokens').hidden = !this.modal.hidden
      this.aimDirty=true
      if (!title && this.sound.parentElement !== this.controls) this.speed.before(this.sound)
      if (draft) {
        draft.inert=true
        this.root.append(draft)
      }
      this.modal.replaceChildren()
      this.find('.stats').hidden = !this.modal.hidden
      this.find('.dock').hidden = !this.modal.hidden || !!s.shell.watching
      if (!this.modal.hidden) {
        this.teach(null)
        this.scroll.hidden=true
        this.dismiss()
        if (title || paused) {
          if (title) {
            this.modal.innerHTML = `<div class="intro">${icon('logo','Tidepeak')}</div>`
            const intro = this.find('.intro')
            if (best) intro.insertAdjacentHTML('beforeend',`<span class="best">${icon('well','Best ')}${best}</span>`)
            if (rival) {
              const dare=document.createElement('p')
              dare.className='dare'
              intro.append(dare)
            }
            const doors=document.createElement('div')
            doors.className='doors'
            doors.append(
              button('restart','Daily',()=>this.send({c:'level',mode:'daily',id:this.now.shell.today.daily})),
              button('restart','Warm Spring',()=>this.send({c:'go',to:'spring'})))
            intro.append(button('sign','Play',()=>{
              if (!reduced.matches) this.play(intro)
              this.send({c:'play'})
            }),doors,this.sound)
          } else {
            this.modal.innerHTML='<strong>Paused</strong>'
            this.modal.append(button('sign','Continue',()=>this.send({c:'pause'})),
              button('restart',s.shell.watching?'Play':'Start again',()=>this.send({c:'again'})),
              practice?button('route','Skip practice',()=>this.send({c:'skip'})):this.go('map'))
          }
        }
        else if (s.phase === 'cards') this.cards(s.offer)
        else this.result(s.phase === 'won')
      }
    }
    if (this.sound.getAttribute('aria-pressed') !== String(sound)) {
      this.sound.setAttribute('aria-pressed',String(sound))
      this.sound.setAttribute('aria-label',sound?'Mute sound':'Turn sound on')
    }
    if (title && rival) {
      text(this.find('.intro .sign'),!rival.old&&rival.day!==s.shell.today.day?'Watch':'Play')
      text(this.find('.dare'),rival.old?'Your friend’s run is from an older Tidepeak':rival.score===null?'A friend sent you a run':rival.day===s.shell.today.day?'Beat your friend’s '+rival.score:'Your friend scored '+rival.score)
    }
    if (end && !wait && !title && !paused && s.shell.mode==='daily' && !s.shell.watching) {
      const post=this.find('.post-score') as HTMLButtonElement
      const label=postLabel(s.shell.posting)
      if(post.hidden===!!label)post.hidden=!label
      const busy=s.shell.posting==='asking'||s.shell.posting==='posted'
      if(post.disabled!==busy)post.disabled=busy
      text(post,label)
    }
    if (!this.modal.hidden) return
    text(this.speed.lastElementChild??this.speed,speed+'×')
    const friend=this.find('.friend')
    const gap=s.shell.mode==='daily'?rival?.gap ?? null:null
    const status=s.shell.watching?'watching':gap!==null?(gap<0?'behind ':'ahead ')+Math.abs(gap):s.shell.friend?.state ?? (s.mate?'here':'')
    if (friend.hidden===!!status) friend.hidden=!status
    if (friend.dataset.status!==status) {
      friend.dataset.status=status
      text(friend,status==='watching'?'Watching':gap!==null?`${Math.abs(gap)} ${gap<0?'behind':'ahead of'} your friend`:status==='gone'?'Friend left':status==='waiting'?'Waiting':'Friend here')
    }
    const calm = s.phase === 'calm'
    const hand=s.cards.join(',')
    if (hand!==this.hand) {
      this.hand=hand
      this.aimDirty=true
      const tokens=this.find('.tokens')
      tokens.replaceChildren()
      for (const k of new Set(s.cards)) {
        const b=button('token',icon(k),()=>{})
        this.describe(b,...CARDS[k])
        tokens.append(b)
      }
      tokens.scrollLeft=tokens.scrollWidth
    }
    if (draft && pick) this.take(draft,pick)
    const boss=s.enemies.find(e=>e.boss)
    const heat=this.find('.heat')
    if (boss && (this.bossId!==boss.id || heat.hidden)) {
      const arrived=this.bossId!==boss.id
      this.bossId=boss.id
      this.aimDirty=true
      restore(heat)
      if(arrived) {
        const size=WORLD.wide?2:1.48
        move(heat,[
          {transform:'translateY(4vh) scale(.78) rotate(-6deg)',transformOrigin:'center'},
          {transform:'translateY(5vh) scale('+size+') rotate(1deg)',transformOrigin:'center',offset:.17},
          {transform:'translateY(5vh) scale('+(size-.08)+')',transformOrigin:'center',offset:.62,easing:'ease-in'},
          {transform:'scale(.94)',transformOrigin:'center',offset:.89},{transform:'none',transformOrigin:'center'}],1200)
        move(heat.lastElementChild!,[{transform:'scaleX(0)'},{transform:'scaleX(0)',offset:.75},{}],1350)
      }
    } else if (!boss && this.bossId) {
      this.bossId=0
      this.aimDirty=true
      heat.style.setProperty('--heat','0')
      heat.lastElementChild!.setAttribute('aria-valuenow','0')
      retire(heat,[{}, {transform:'rotate(1deg)',offset:.26},
        {transform:'translate(2px,10px) rotate(15deg)',offset:.56,easing:'ease-in'},
        {transform:'translate(-38px,117px) rotate(43deg)',opacity:0}],435)
    }
    if (boss) {
      const name=visitors[boss.kind][0],percent=Math.max(0,Math.round(100*boss.heat/boss.max))
      const meter=heat.lastElementChild!
      text(heat.firstElementChild!,name)
      if (meter.getAttribute('aria-label')!==name) meter.setAttribute('aria-label',name)
      if (meter.getAttribute('aria-valuenow')!==String(percent)) {
        meter.setAttribute('aria-valuenow',String(percent))
        heat.style.setProperty('--heat',String(percent/100))
      }
    }
    if (calm && !practice) this.preview(s.coming,s.later)
    const [lives,wave] = this.counters
    text(lives,s.lives)
    this.income(s,events)
    const number=s.wave+Number(calm)
    text(wave,`${number}${s.waves?'/'+s.waves:''}${calm ? ' · '+Math.ceil(s.countdown)+'s' : ''}`)
    if (changed && !practice) {
      const faces=this.find('.arrivals')
      if (calm) {
        restore(faces)
        restore(this.next)
        move(this.next,[{transform:'translateY(100px) rotate(13deg)'},{transform:'translateY(-6px) rotate(-6deg)',offset:.53},
          {transform:'translateY(2px) rotate(2deg)'},{}],390)
        move(faces,[{opacity:0,transform:'translateY(-25px)'},{opacity:1,transform:'translateY(3px)',offset:.7},{}],245)
      } else if (events.some(e=>e.e==='wave')) {
        this.lookout.open=false
        retire(this.next,[{}, {transform:'translateY(-5px) rotate(-6deg)',offset:.22,easing:'ease-in'},
          {transform:'translate(23px,110px) rotate(23deg)'}],245)
        retire(faces,[{}, {transform:'translateY(4px)',offset:.18},{transform:'translateY(-42px)',opacity:0}],190)
        move(wave,[{transform:'perspective(90px) rotateX(-86deg)'},{transform:'perspective(90px) rotateX(11deg)',offset:.7},{}],220)
      } else this.next.hidden=faces.hidden=true
    }
    if (calm && !practice) {
      text(this.bonus,Math.max(0,Math.floor(s.countdown*2)))
      this.next.classList.toggle('urgent',s.countdown<=3)
    }
    const captain=CAPTAINS[s.captain.kind]
    if (s.captain.kind!==this.captain) {
      this.captain=s.captain.kind
      const speaker=this.scroll.querySelector('img')!
      speaker.src=art('captain-'+this.captain)
      speaker.alt=captain.name
      this.charge=-1
      this.aimDirty=true
      const img='captain-'+this.captain
      const pop=button('pop portrait','<i></i>'+icon(img)+'<em></em><b></b>',()=>{if (this.charge===100) this.act({c:'pop'})})
      this.describe(pop,captain.name+' · '+captain.move[0],captain.move[1])
      if (this.pop) this.pop.replaceWith(pop)
      else this.find('.dock').append(pop)
      if (WORLD.wide) stamp(pop,'E')
      this.pop=pop
    }
    const charge = s.captain.act==='pop'?0:Math.floor(s.captain.pop * 100)
    if (charge !== this.charge) {
      if (this.charge>=0 && (charge===100 || this.charge===100 && charge<5)) {
        const full=charge===100
        move(this.pop.querySelector('em')!,[{opacity:0,transform:'scale(.48,.1) translateY(15px)'},
          {opacity:1,transform:full?'rotate(-6deg)':'translateY(-14px) scale(1.22,1.3)',offset:.36,easing:'ease-in'},
          {opacity:0,transform:'translateY(23px) scale(1.12,.8)'}],full?355:255)
        move(this.pop.querySelector('img')!,[{}, {transform:full?'translateY(-4px) rotate(4deg)':'translateY(8px) rotate(-8deg)'},{}],215)
      }
      this.charge = charge
      this.pop.setAttribute('aria-disabled',String(charge<100))
      this.pop.style.setProperty('--charge',charge+'%')
      text(this.pop.lastElementChild!,charge===100?'Ready':charge+'%')
      this.pop.setAttribute('aria-label',captain.name+' · '+captain.move[0]+' · '+this.pop.lastElementChild!.textContent)
    }
    if (!this.menu.hidden && !this.anchor) {
      const key=this.inventory()
      if (key!==this.bagState) {
        if (this.placing) this.place(this.placing)
        else this.openBag()
      }
    }
    this.towerHandles(s)
    if (this.selectedTower) {
      const before = this.selectedTower
      const t=s.towers.find(t=>t.id===before.id)
      if (!t || t.iced || t.copy) this.dismiss()
      else if (t.kind!==before.kind || t.cheaper!==before.cheaper || t.level!==before.level || t.final!==before.final || t.yeti?.id!==before.yeti?.id)
        this.openTower(t,this.anchor!)
      else {
        if (WORLD.wide && t.aim!==before.aim) {
          this.find('.bearing').style.transform='rotate('+t.aim+'rad)'
          before.aim=t.aim
        }
        if (t.kind==='vault') this.fill(t)
        if (this.reach) { this.reach.x=t.x; this.reach.y=t.y; this.reach.r=t.range }
      }
    } else if (this.anchor && (s.towers.some(t=>t.pad===this.selectedPad) ||
      (s.twist.k==='dam' && s.twist.smashed.includes(this.selectedPad)))) this.dismiss()
    if (this.lastShards !== s.shards && !this.menu.hidden) {
      for (const b of this.menu.querySelectorAll<HTMLButtonElement>('[data-cost]')) {
        const disabled = Number(b.dataset.cost) > s.shards
        if (b.getAttribute('aria-disabled') !== String(disabled)) b.setAttribute('aria-disabled',String(disabled))
      }
    }
    // The lesson can introduce a machine one frame before it joins the shelf.
    const recipe=s.shell.lesson?.at.at(-1)
    if(practice && recipe?.at==='build' && this.anchor && this.menu.classList.contains('builds') &&
       s.machines.includes(recipe.kind) && this.fits(recipe.kind,this.selectedPad) &&
       !this.menu.querySelector('[data-kind="'+recipe.kind+'"]'))
      this.openPad(this.selectedPad,this.layout.pads[this.selectedPad].kind,this.anchor)
    if (WORLD.wide && !s.shell.watching) this.machines(s)
    this.lastShards = s.shards
    const line=s.shell.lesson
    const used=line?.at.at(-1)?.at==='move' && s.captain.act==='pop'
    this.teach(end || used || s.shell.watching || this.placing ? null : line)
    if (!end) this.notice(s)
    else this.trail.hidden=true
  }

  private notice(s:GameState) {
    const {speed}=s.shell
    const notice=this.find('.notice')
    this.introduce(s,notice)
    if (!notice.hidden && !notice.inert && (s.t>=this.noticeUntil || !this.menu.hidden || s.shell.lesson) && !(s.mate && s.shell.note))
      retire(notice,[{}, {transform:'translate(-7px,2px)',offset:.24},{opacity:0,transform:'translate(34px,-12px) rotate(2deg)'}],165)
    // Two phones that no longer agree matter more than a newcomer's introduction.
    if (s.mate && s.shell.note) {
      if (notice.textContent!==s.shell.note) {notice.replaceChildren(s.shell.note);this.aimDirty=true}
      if (notice.inert || notice.hidden) {restore(notice);this.aimDirty=true}
      this.noticeUntil=s.t+1
    }
    else if (!this.practice && !s.shell.lesson && notice.hidden && this.menu.hidden) {
      const guest=s.enemies.find(e=>e.yeti.one&&!e.boss)
      if (guest && this.greeted!==guest.yeti.id) {
        this.greeted=guest.yeti.id
        notice.innerHTML=`<div><b></b>One of a kind. Pays ${RARE_PAYS}</div>`
        text(notice.querySelector('b')!,guest.yeti.one!)
      } else return
      restore(notice)
      this.aimDirty=true
      move(notice,[{opacity:0,transform:'translate(-48px,6px) rotate(-3deg)'},
          {opacity:1,transform:'translate(4px,-1px)',offset:.71},{}],235)
      this.noticeUntil=s.t+4.5*speed
    }
    if(!WORLD.wide&&this.aimDirty&&!notice.hidden&&!notice.inert)this.fitMessage(notice)
  }

  private introduce(s:GameState,notice:HTMLElement) {
    if (s.shell.watching)return
    const sign=this.trail, now=performance.now()
    incoming: for(const e of s.enemies){
      if(this.seen.has(e.kind))continue
      for(const q of this.queue)if(q.kind===e.kind)continue incoming
      this.queue.push(e)
    }
    if(sign.hidden && !this.queue.length)return
    if(!this.menu.hidden || !notice.hidden || this.lookout.open || !this.find('.tip').hidden){
      if(!sign.hidden){
        this.obscured ||= now
        sign.style.visibility='hidden'
      }
      return
    }
    if(!sign.hidden){
      if(this.obscured || this.trailLine!==this.line){
        if(now<this.retrySign)return
        for(const e of s.enemies)if(e.id===this.trailEnemy?.id)this.trailEnemy=e
        this.postSign()
        if(sign.style.visibility){this.obscured ||= now;this.retrySign=now+350;return}
        if(this.obscured)this.until+=now-this.obscured
        this.obscured=0
      }
      if(now<this.until)return
      sign.hidden=true
    }
    const next=this.queue[0]
    if(!next || now<this.retrySign)return
    const e=s.enemies.find(q=>q.kind===next.kind)??next
    const at=this.project(e.x,e.y)
    // Wait for the feet to clear the cropped edge of the painting.
    if(s.enemies.includes(e) && (at.x<23 || at.x>this.root.clientWidth-23 || at.y>this.root.clientHeight+5))return
    const k=e.kind, [name,line]=visitors[k], kind=counter[k]
    this.trailEnemy=e
    sign.innerHTML=`<strong>${icon(k)}${name}</strong><span>${line}</span><b>${kind?machine(kind):icon(tools[k]??'captain-'+s.captain.kind)}${HELPS[k]}</b>${icon('mallet')}`
    sign.hidden=false
    this.postSign()
    if(sign.style.visibility){
      sign.hidden=true
      this.retrySign=now+350
      return
    }
    this.queue.shift()
    this.obscured=0
    this.until=now+5100
    this.seen.add(k)
    remember('seen',JSON.stringify([...this.seen]))
    this.meet?.(e)
    sign.dispatchEvent(new CustomEvent('tidepeak:meet',{bubbles:true,detail:e.boss?2.6:1.8}))
    move(sign,[{transform:'translateY(-17px) rotate(-4deg)'},{transform:'translateY(-9px) rotate(2deg)',offset:.45},
      {transform:'translateY(3px) rotate(-1deg)',offset:.54},{}],460)
    move(sign.lastElementChild!,[{opacity:1,transform:'rotate(-57deg)'},{opacity:1,transform:'rotate(21deg)',offset:.52},
      {opacity:1,transform:'rotate(-8deg)',offset:.68},{opacity:0,transform:'rotate(-32deg)'}],445)
  }

  private retrySign=0
  private trailLine=-1
  // Fit the real board beside the incoming lane. Reserve space for its
  // switchbacks, the camera lean and the lesson before choosing the closest gap.
  private postSign(){
    const sign=this.trail,w=this.root.clientWidth,h=this.root.clientHeight
    const width=sign.offsetWidth,height=sign.offsetHeight,scale=fit(w,h)
    const enemy=this.trailEnemy!, road=this.layout.roads[enemy.road]
    const {x,y}=this.project(enemy.x,enemy.y)
    const margin=scale*111
    // On a phone an entire road winds across nearly every row. Protect
    // the stretch this walker can actually reach while the notice is up.
    const ahead=WORLD.wide?Infinity:ENEMIES[enemy.kind].speed*this.now.shell.speed*6+250
    let start=0,nearest=Infinity
    for(let i=0;i<road.length;i++){
      const d=Math.hypot(road[i][0]-enemy.x,road[i][1]-enemy.y)
      if(d<nearest){nearest=d;start=i}
    }
    const heat=!this.find('.heat').hidden
    const obstacles=[this.scroll,this.dipper].filter(el=>!el.hidden).map(el=>{
      const offset=el===this.dipper
      const l=el.offsetLeft-(offset?el.offsetWidth/2:0), top=el.offsetTop-(offset?el.offsetHeight/2:0)
      return {left:l-6,right:l+el.offsetWidth+6,top:top-(offset?94:6),bottom:top+el.offsetHeight+6}
    })
    let best=Infinity
    this.trailLine=this.line
    for(let top=WORLD.wide?h*.09:108;top+height<h*.87;top+=16){
      for(let left=6;left+width<w;left+=16){
        const right=left+width,bottom=top+height
        const distance=Math.hypot((left+right)/2-x,(top+bottom)/2-y)
        if(distance>=best)continue
        if(obstacles.some(o=>left<o.right && right>o.left && top<o.bottom && bottom>o.top))continue
        if(!WORLD.wide && heat && top<170)continue
        let clear=true, travel=0
        for(let i=Math.max(0,start-2);i<road.length && travel<ahead;i++){
          const pt=road[i]
          if(i>start)travel+=Math.hypot(pt[0]-road[i-1][0],(pt[1]-road[i-1][1])/.6)
          const px=w/2+(pt[0]-WORLD.w/2)*scale,py=centerY(w,h)+(pt[1]-WORLD.h/2)*scale
          if(px>left-margin && px<right+margin && py>top-margin && py<bottom+margin+scale*(enemy.boss?192:72)){
            clear=false
            break
          }
        }
        if(!clear)continue
        best=distance
        sign.style.left=left+'px'
        sign.style.top=top+'px'
      }
    }
    sign.style.visibility=isFinite(best)?'':'hidden'
  }

  private leak(road:number) {
    const lives=this.counters[0], crack=this.find('.fissure')
    const side=this.layout.roads[road].at(-1)![0]<this.layout.well[0]?-1:1
    crack.style.left=side<0?'0':'auto'
    crack.style.right=side<0?'auto':'0'
    crack.style.scale=side<0?'1':'-1 1'
    move(crack,[{opacity:1,transform:'translate(-36%,-24%)'},{opacity:1,transform:'none',offset:.17},
      {opacity:.96,offset:.58},{opacity:0,transform:'translateY(6px)'}],540)
    move(lives.parentElement!,[{}, {transform:`translate(${side*7}px,5px) rotate(${side*9}deg)`,offset:.14},
      {transform:`translate(${-side*3}px,-3px) rotate(${-side*4}deg)`}, {transform:'translateY(2px)'},{}],240)
    move(lives,[{transform:'translateY(-16px)'},{transform:'translateY(4px)',offset:.68},{}],160)
    move(this.find('.stats .bead'),[{opacity:1,transform:'scale(.4)'},
      {opacity:1,transform:'translate(2px,7px) scaleY(1.3)',easing:'ease-in'},
      {opacity:0,transform:'translate(3px,63px)'}],300)
  }

  private income(s:GameState,events:GameEvent[]) {
    const counter=this.counters[2]
    const diff=this.lastShards<0?0:s.shards-this.lastShards
    if (!reduced.matches) {
      let spent=diff<0
      for (const event of events) {
        if (event.e==='build' || event.e==='upgrade') spent=true
        if (event.e==='cooled') {
          const e=event.enemy
          const value=e.yeti.one && !e.boss?RARE_PAYS:ENEMIES[e.kind].shards
          const p=this.project(e.x,e.y-e.high)
          this.scatter(p.x,p.y-24,value)
        } else if (event.e==='wave' && diff>0 && !this.practice) {
          const r=this.next.getBoundingClientRect(), root=this.root.getBoundingClientRect()
          this.scatter(r.left-root.left+r.width*.6,r.bottom-root.top-20,diff)
        }
      }
      if (spent) move(this.spent,[{opacity:1,transform:'none'},
        {opacity:1,transform:'translate(-13px,-5px) rotate(-45deg)',offset:.24,easing:'ease-in'},
        {opacity:0,transform:'translate(-35px,63px) rotate(-135deg)'}],260)
    }
    text(counter,Math.max(0,s.shards-this.pending))
  }

  private scatter(x:number,y:number,amount:number) {
    const counter=this.counters[2].parentElement!
    const dest=counter.firstElementChild!.getBoundingClientRect(), root=this.root.getBoundingClientRect()
    const dx=dest.x-root.x+dest.width/2-x, dy=dest.y-root.y+dest.height/2-y
    const n=Math.min(4,Math.ceil(amount/5))
    for (let i=0;i<n;i++) {
      const chip=this.chips.find(c=>!c.value)
      if (!chip) {
        // The last shard still travelling carries the rest of this handful.
        const tail=this.chips.reduce((a,b)=>Number(a.flight?.currentTime)<Number(b.flight?.currentTime)?a:b)
        tail.value+=amount
        this.pending+=amount
        break
      }
      chip.value=Math.ceil(amount/(n-i))
      this.pending+=chip.value
      amount-=chip.value
      const bend=(i%2?-1:1)*(29+i*11)
      chip.el.style.left=x+'px'
      chip.el.style.top=y+'px'
      const flight=move(chip.el,[
        {opacity:1,transform:'rotate(-28deg) scale(.92)'},
        {opacity:1,transform:`translate(${bend}px,-32px) rotate(${bend}deg)`,offset:.23},
        {opacity:1,transform:`translate(${dx*.37+bend*1.35}px,${dy*.54-26}px) rotate(${bend*2}deg)`,offset:.6},
        {opacity:1,transform:`translate(${dx}px,${dy}px) rotate(65deg) scale(.65)`}],
        370+i*63,()=>{
          if (chip.flight!==flight) return
          this.pending-=chip.value
          chip.value=0
          chip.flight=undefined
          text(this.counters[2],Math.max(0,this.now.shards-this.pending))
          this.root.dispatchEvent(new Event('tidepeak:shard',{bubbles:true}))
          move(counter,[{transform:'translate(1px,-4px) rotate(3deg)'},{transform:'translateY(1px)'},{}],125)
        })
      chip.flight=flight || undefined
    }
  }

  // The canvas releases a charged vault directly. Keep a named target
  // on the cistern itself so the player can still inspect it or upgrade.
  private towerHandles(s:GameState,resize=false) {
    for (const [id,b] of this.handles) {
      if (!s.towers.some(t=>t.id===id && (t.iced || t.kind==='vault'))) {
        b.remove()
        this.handles.delete(id)
        this.aimDirty=true
      }
    }
    for (const t of s.towers) {
      if (t.copy || !(t.iced || t.kind==='vault')) continue
      const id=t.id
      let b=this.handles.get(id)
      if (!b || resize) {
        const w=this.root.clientWidth, {x,y}=this.project(t.x,t.y)
        b?.remove()
        b=button('handle','',()=>{
          const live=this.now.towers.find(q=>q.id===id)
          if (live) this.openTower(live,{x,y})
        })
        b.style.cssText=`left:${Math.max(24,Math.min(w-24,x))}px;top:${y}px`
        this.find('.handles').append(b)
        this.handles.set(id,b)
        this.aimDirty=true
      }
      // Leave the cord below the reading and the operator beside it.
      b.classList.toggle('trimmed',s.shell.save.wearing.includes('festivalDecks'))
      const value=t.iced?'×'+t.iced:Math.floor(t.store*100)+'%'
      if (b.textContent!==value) {
        b.innerHTML=(t.iced?icon('mallet'):'')+value
        b.setAttribute('aria-label',t.iced?'Thaw '+named(t.kind)+' · '+t.iced+' left':'Vault menu · '+value+' full')
      }
    }
  }

  // The moving flask reuses this scratch point. Callers copy out its coordinates.
  private projected:Point={x:0,y:0}
  private project(x:number,y:number) {
    const w=this.root.clientWidth,h=this.root.clientHeight,s=fit(w,h)
    this.projected.x=w/2+(x-WORLD.w/2)*s
    this.projected.y=centerY(w,h)+(y-WORLD.h/2)*s
    return this.projected
  }

  private teach(line?:Lesson|null) {
    const board=this.scroll, tool=this.dipper
    if(this.practice && !reduced.matches && this.line>=0 && this.line!==line?.n && this.modal.hidden && !this.placing) {
      move(board.firstElementChild!,[{}, {transform:'translateY(7%) rotate(11deg)',offset:.4},{}],240)
      const splash=this.find('.finished')
      splash.style.left=tool.hidden?board.offsetLeft+board.offsetWidth*.16+'px':tool.style.left
      splash.style.top=tool.hidden?board.offsetTop+board.offsetHeight*.68+'px':tool.style.top
      move(splash,[{opacity:0,transform:'scale(.4,.2)'},{opacity:1,transform:'scale(.92,1.1)',offset:.34},
        {opacity:0,transform:'scale(1.35,.7)'}],410)
    }
    if (!line) {
      this.aimDirty=false
      if (this.line<0) return
      this.line=-1
      board.getAnimations().forEach(a=>a.cancel())
      tool.hidden=true
      board.inert=true
      move(board,[{}, {transform:'translate(6px,-2px) rotate(-1deg)',offset:.23},
        {transform:'translate(-110%,15px) rotate(5deg)',easing:'ease-in'}],165,()=>{if(this.line<0) board.hidden=true})
      return
    }
    const changing=this.line!==line.n, enteringBoard=board.hidden || this.line<0
    if (changing) {
      const words=board.querySelector("span")!, end=board.lastElementChild! as HTMLElement
      text(words,line.say)
      const prop=board.querySelector('i')!
      const lesson=line.at.at(-1)
      const item=lesson?.at==='build'?towerIcon(lesson.kind,1,0):
        lesson?.at==='weir'?art('gate'):lesson?.at==='upgrade'?art('mallet'):
        lesson?.at==='bag'||lesson?.at==='valve'?art(lesson.at):
        line.say.includes('Slush')?'art/towers/fx/slush.webp':''
      prop.hidden=!item
      if(item){
        prop.style.backgroundImage='url('+item+')'
        move(prop,[{transform:'translate(-20%,20%) rotate(-32deg) scale(.4)'},
          {transform:'translateY(-12%) rotate(6deg)',offset:.68},{}],320)
      }
      end.hidden=!line.end
      if (line.end) text(end,this.now.shell.save.stars.cork?'Back to the map':'Start the climb')
      this.line=line.n
      if (enteringBoard) board.getAnimations().forEach(a=>a.cancel())
      board.hidden=board.inert=false
      if (enteringBoard) {
        const slide=move(board,[{transform:'translate(-104%,22px) rotate(-7deg)'},
          {transform:'translate(5px,-2px) rotate(1deg)',offset:.67},{}],250)
        if (this.root.querySelector('.intro[inert]')) slide?.effect?.updateTiming({delay:270,fill:'backwards'})
      }
      else move(words,[{transform:'translateY(-5px)',opacity:.25},{}],135)
    }
    if (!changing && !this.aimDirty && line.at.at(-1)?.at!=='drop') return
    this.aimDirty=false
    const w=this.root.clientWidth,h=this.root.clientHeight, m=this.menu, l=this.layout
    let x=0,y=0,stone=-1,aim=false,button=false
    const scale=fit(w,h)
    let width=Math.max(58,186*scale),height=width*.72,landing=0
    for (const t of line.at) {
      let b:HTMLElement|null=null, point:Point|undefined, rise=0
      if ('i' in t) {
        if (t.at==='pad') stone=t.i
        const xy=t.at==='spot'?l.spots[t.i]:l[t.at==='pad'?'pads':t.at==='valve'?'valves':'weirs'][t.i]?.at
        if (xy) point=this.project(...xy)
        rise=t.at==='pad'?(this.now.towers.some(v=>v.pad===t.i)?115:0):t.at==='valve'?70:t.at==='weir'?45:0
      } else if (t.at==='road') point=this.project(t.x,t.y)
      else if (t.at==='drop') {
        for (const d of this.now.drops) if (d.id===t.id) point=this.project(d.x,d.y)
        rise=70
      } else if (t.at==='bag') {
        b=m.hidden?this.bag:m.querySelector('.rack:last-child .item[aria-disabled=false]')
      }
      else if (t.at==='next') b=this.next
      else if (t.at==='move') b=this.pop
      else if (t.at==='build' && WORLD.wide && m.hidden && (!aim || (this.held && this.held!==t.kind))) {
        b=this.bench.querySelector('[data-kind="'+t.kind+'"]')
      } else if (!m.hidden && (stone<0 || stone===this.selectedPad)) {
        b=m.querySelector(t.at==='build'?'[data-kind="'+t.kind+'"]':'.'+t.at)
      }
      if (b && b.offsetWidth && getComputedStyle(b).visibility==='visible') {
        // Layout offsets stay put while the rack and its buttons settle.
        const menu=m.contains(b),parent=menu?m:this.bench.contains(b)?this.bench:this.find('.dock')
        const plank=b.offsetParent===parent?null:b.offsetParent as HTMLElement
        const bx=b.offsetLeft+(plank?.offsetLeft??0)-parent.scrollLeft+b.offsetWidth/2
        const by=b.offsetTop+(plank?.offsetTop??0)-parent.scrollTop+b.offsetHeight/2
        if(menu && (bx<0 || bx>m.clientWidth || by<0 || by>m.clientHeight))continue
        const picture=b.querySelector('img')
        const extra=b===this.pop?b.offsetHeight*.28:0
        width=b.offsetWidth+(menu?4:12)
        height=b.offsetHeight+extra+8
        x=parent.offsetLeft+bx-(!WORLD.wide && menu && m.classList.contains('supplies')?m.offsetWidth/2:0)
        if(menu && picture && b.matches('.build,.item,.upgrade')){
          x+=picture.offsetLeft+(picture.offsetParent===b?b.offsetLeft:0)+picture.offsetWidth/2-bx-parent.scrollLeft
        }
        y=parent.offsetTop+by-extra/2
        landing=-height/2+(menu?7:b===this.pop?12:18)
        aim=button=true
      } else if (point && point.x>=0 && point.x<=w && point.y>=0 && point.y<=h) {
        x=point.x
        y=point.y-rise*scale/2
        height+=rise*scale
        landing=rise?-rise*scale/2:0
        aim=true
      }
    }
    if(!m.hidden&&!button&&aim&&x>m.offsetLeft-28&&x<m.offsetLeft+m.offsetWidth+28&&y+height/2>m.offsetTop-6&&y+landing-96<m.offsetTop+m.offsetHeight)aim=false
    const old=board.offsetTop
    const above=WORLD.wide?this.teacherSpot(aim?x:Infinity,y,width,height,!!line.end):this.fitMessage(board,line.end,aim?y:Infinity,height,landing)
    const top=board.offsetTop
    tool.hidden=!aim
    if (aim) {
      const side=y+landing<above+58
      tool.classList.toggle('in-menu',button && !m.hidden)
      tool.classList.toggle('control',button)
      tool.classList.toggle('pool',!landing)
      tool.classList.toggle('short',y+landing<above+98)
      tool.classList.toggle('side',side)
      if(side)landing=Math.max(landing,above+16-y)
      tool.style.cssText=`left:${x}px;top:${y}px;width:${width}px;height:${height}px;--land:${landing}px;scale:${x>w*.55 || (side && button && x>106)?-1:1} 1`
    }
    if (!enteringBoard && old!==top) {
      const from=line.end && Math.abs(old-top)<100?'translateY('+(old-top)+'px)':'translateX(-104%)'
      move(board,[{transform:from},{}],185)
    }
  }

  private teacherSpot(x:number,y:number,width:number,height:number,end:boolean) {
    const board=this.scroll,h=this.root.clientHeight,w=this.root.clientWidth
    const span=board.offsetHeight+(end?h*.1:0), low=h*.86-span, high=h*.09
    const m=this.menu
    for (const [left,top] of [[0,low],[0,low-span-.04*h],[0,high],[w-board.offsetWidth,low],[w-board.offsetWidth,high]]) {
      board.style.left=left+'px'
      board.style.top=top+'px'
      const right=left+board.offsetWidth,bottom=top+span
      // The practice waves after the first come up the lower road.
      if (left===0 && (this.bossId || (this.practice && this.now.phase==='wave' && this.now.wave>1))) continue
      if (x+width/2>left && x-width/2<right && y+height/2>top && y-height/2-90<bottom) continue
      if (!m.hidden && m.offsetLeft<right && m.offsetLeft+m.offsetWidth>left && m.offsetTop<bottom && m.offsetTop+m.offsetHeight>top) continue
      if (Array.from(this.find('.arrivals').children).some(el=>{
        const b=el as HTMLElement
        return b.offsetWidth && b.offsetLeft<right && b.offsetLeft+b.offsetWidth>left && b.offsetTop<bottom && b.offsetTop+b.offsetHeight>top
      })) continue
      break
    }
    return high
  }

  private fitMessage(board:HTMLElement,end=false,y=Infinity,height=0,landing=0) {
    const w=this.root.clientWidth,m=this.menu
    const scale=fit(w,this.root.clientHeight)
    const heat=this.find('.heat'),tokens=this.find('.tokens')
    const first=Math.max(this.bossId?180:0,this.controls.offsetTop+this.controls.offsetHeight,
      Math.max(heat.offsetTop+heat.offsetHeight,tokens.offsetTop+tokens.offsetHeight)+(this.find('.friend').hidden?0:18))+10
    // Fit the portrait, paper and final sign together. Prefer a gap between the water controls.
    const reserve=this.practice||!m.hidden?38:this.lookout.hidden?70:
      125+(this.lookout.open?this.lookout.querySelector('section')!.offsetHeight:0)
    const span=board.offsetHeight+(end?78:0)
    const last=this.find('.dock').offsetTop-span-reserve
    const fixtures=[...this.layout.valves,...this.layout.weirs].map(v=>({...this.project(...v.at)}))
    const paper=board===this.scroll?board.querySelector('div')!.offsetHeight:span
    const handles=Array.from(this.handles.values(),b=>b.getBoundingClientRect())
    const origin=this.root.getBoundingClientRect().top
    const old=board.offsetTop
    let top=first,best=Infinity
    for(let i=first;i<=last;i+=5){
      const bottom=i+span
      if(!m.hidden && bottom>m.offsetTop-8 && i<m.offsetTop+m.offsetHeight+8)continue
      if(bottom>y+landing-34 && i<y+height/2+9)continue
      const tight=bottom>y+landing-100 && i<y
      const covers=fixtures.some(f=>i+(f.x<w*.29?span:paper)>f.y-100*scale && i<f.y+38*scale)
      const handle=handles.some(r=>bottom>r.top-origin && i<r.bottom-origin)
      const cost=(handle?4:0)+(tight?2:0)+(covers?1:0)+(i===old?0:.5)
      if(cost<best){best=cost;top=i}
    }
    // Tuck behind a tall open rack or lookout only while it takes up the whole strip.
    board.style.visibility=best===Infinity&&(!m.hidden||this.lookout.open)?'hidden':''
    board.style.top=top+'px'
    return top<y?top+span:first
  }

  private preview(coming:GameState['coming'],later:GameState['later']) {
    const key=later.length?this.now.wave+'-'+later.join(';'):''
    if(key!==this.forecast){
      this.forecast=key
      this.lookout.hidden=!key
      this.lookout.open=false
      this.lookout.querySelector('section')!.innerHTML=later.map((wave,i)=>
        `<div><b>Wave ${this.now.wave+i+2}</b>${faces(wave)}</div>`).join('')
    }
    this.layout.ways.forEach((_,side)=>{
      const lane=coming[side]??[]
      const key=later.length+':'+lane.join(',')
      if (this.arrivals[side]===key) return
      this.arrivals[side]=key
      const counts=new Map<EnemyKind,number>()
      for (const k of lane) counts.set(k,(counts.get(k)??0)+1)
      const row=this.find('.arrivals').children[side]
      row.replaceChildren()
      if (!counts.size) return
      const list=[...counts]
      let page=0
      const draw=()=>{
        const visible=list.slice(page,page+3)
        const html=faces(visible)
        if (list.length<=3) {
          if(later.length)row.replaceChildren(button('peek',html,()=>{this.lookout.open=!this.lookout.open}))
          else row.innerHTML=html
          return
        }
        const b=button('more',html+'<i>›</i>',()=>{page=page+3>=list.length?0:page+3;draw()})
        b.setAttribute('aria-label',visible.map(([k,n])=>visitors[k][0]+' '+n).join(', ')+'. More arrivals')
        const focused=row.contains(document.activeElement)
        row.replaceChildren(b)
        if (focused) b.focus()
      }
      draw()
    })
  }

  private position(resize = false) {
    const {clientWidth:w,clientHeight:h} = this.root
    if(resize)this.trailLine=-2
    const scale = fit(w,h)
    const project = ([x,y]:number[])=>({x:w/2+(x-WORLD.w/2)*scale,y:centerY(w,h)+(y-WORLD.h/2)*scale})
    if (resize && this.now) this.towerHandles(this.now,true)
    if (resize && this.held) this.markPads()
    if (resize && this.placing) this.place(this.placing)
    if (resize && this.anchor) this.anchor = project(this.layout.pads[this.selectedPad].at)
    this.aimDirty=true
    this.layout.ways.forEach(([first],i)=>{
      const p=project(this.layout.roads[first][0])
      const row=this.find('.arrivals').children[i] as HTMLElement
      if (WORLD.wide) {
        // Some roads turn in through the lower or upper edge instead.
        const bottom=p.y>h*.9,top=p.y<h*.1
        if (bottom) {
          const start=p.x<h*.25?p.x+h*.08:0
          this.root.style.setProperty('--bank',start+'px')
          this.root.style.setProperty('--road',p.x+h*.08+'px')
        }
        const before=bottom && p.x>h*.14
        row.classList.toggle('vertical',top || (before && p.x<h*.33))
        row.style.right=before?w-p.x+h*.07+'px':'auto'
        row.style.left=before?'auto':(bottom||top?p.x+h*.072:Math.max(h*.012,p.x-h*.065))+'px'
        row.style.top=(bottom?(before && p.x<h*.33?h*.69:h*.79):top?h*.075:p.y-h*.115)+'px'
        return
      }
      // The entrances can be closer than two full rows of portraits.
      const other=this.layout.ways[1-i]?.[0]
      const side=other===undefined || this.layout.roads[first][0][0]<this.layout.roads[other][0][0]?0:1
      row.style.left=(this.layout.ways.length===2?w*(.25+side*.5):Math.min(w*.75,Math.max(w*.25,p.x)))+'px'
    })
    if (!this.anchor) return
    const m = this.menu, {x,y} = this.anchor
    const builds = m.classList.contains('builds')
    const heat=this.find('.heat'), tokens=this.find('.tokens')
    const topEdge = Math.max(this.controls.offsetTop+this.controls.offsetHeight,
      heat.offsetTop+heat.offsetHeight,this.hand?tokens.offsetTop+44:0)+4
    const bottomEdge = this.find('.dock').offsetTop - 6
    let left = 0, top = 0
    if (WORLD.wide) {
      const gap=.08*h
      left=x<w/2?x+gap:x-gap-m.offsetWidth
      left=Math.max(8,Math.min(w-m.offsetWidth-8,left))
      top=Math.max(topEdge,Math.min(y-m.offsetHeight/2,bottomEdge-m.offsetHeight))
    } else if(builds){
      const above=y-topEdge>bottomEdge-y
      m.style.maxHeight=Math.max(110,(above?y-topEdge:bottomEdge-y)-32)+'px'
      left=Math.min(w-m.offsetWidth-5,Math.max(5,x-m.offsetWidth/2))
      top=above?y-32-m.offsetHeight:y+32
    }else{
      // Keep the upgrade rack off the bend and clear of climbers.
      let best=Infinity
      const own = this.layout.pads[this.selectedPad].road
      const valves = this.layout.valves.map(v=>project(v.at))
      const gates = this.layout.weirs.map(w=>project(w.at))
      const roads = this.layout.roads.map(road=>road.map(project))
      const enemies = this.now.enemies.map(e=>project([e.x,e.y]))
      const width=m.offsetWidth,height=m.offsetHeight
      for (let l=6;l<=w-width-5;l+=6) for (let t=topEdge;t<=bottomEdge-height;t+=6) {
        const right=l+width, bottom=t+height
        if (l<x+19 && right>x-19 && t<y+12 && bottom>y-49) continue
        const distance = Math.hypot(l+width/2-x,t+height/2-y+16)
        let score = distance + 4*Math.max(0,distance-110) + 16*Math.max(0,distance-154)
        if (score>=best) continue
        const covers = (p:Point,dx:number,dy:number)=>p.x>l-dx && p.x<right+dx && p.y>t-dx && p.y<bottom+dy
        for (let i=0;i<roads.length;i++) for (const p of roads[i]) {
          if (covers(p,14,15)) score += i===own ? 10000 : 32
        }
        for (const e of enemies) if (covers(e,20,46)) score += 420
        for (const v of valves) if (covers(v,21,35)) score += 90
        for (const g of gates) if (covers(g,17,25)) score += 75
        if (score<best) {best=score;left=l;top=t}
      }
    }
    m.style.left = left+'px'
    m.style.top = top+'px'
    this.find('.pin').style.cssText = `left:${x}px;top:${y}px`
  }

  private inventory() {
    const s=this.now
    return JSON.stringify([s.supply,s.portable.map(p=>p.bed),s.traps.map(t=>t.id),
      s.towers.map(t=>[t.id,!!t.iced,!!t.copy]),available('bathMat',s,this.layout),available('chilledLadle',s,this.layout)])
  }

  private openBag() {
    this.dismiss()
    const m=this.menu, s=this.now
    this.bagState=this.inventory()
    this.bag.setAttribute('aria-expanded','true')
    m.className='menu supplies'
    m.hidden=false
    for (const keys of [Object.keys(SUPPLIES),Object.keys(TRAPS)]) {
      const shelf=document.createElement('div')
      shelf.className='rack'
      for (const k of keys as Item[]) {
        if (k==='bathMat' && !s.towers.some(t=>t.kind==='bathhouse'&&!t.copy)) continue
        if (k==='corkPlug' && !['baths','dam'].includes(this.layout.id)) continue
        const stock=supply(k)?s.supply[k]??0:0
        const price=stock?0:supply(k)?this.prices.supply[k]:this.prices.trap[k]
        const ready=available(k,s,this.layout)
        const b=button('item',icon(k==='portableWeir'?'gate':k)+(stock?'<b class="price">×'+stock+'</b>':cost(price)),()=>{
          if (!ready || this.now.shards<price) return
          if (k==='chilledLadle'||k==='bathMat') this.act({c:'supply',kind:k})
          else this.place(k)
        })
        if (ready) b.dataset.cost=String(price)
        b.setAttribute('aria-disabled',String(!ready||s.shards<price))
        this.describe(b,...itemName(k))
        shelf.append(b)
      }
      m.append(shelf)
    }
  }

  private place(k:Item) {
    this.dismiss()
    this.placing=k
    this.bagState=this.inventory()
    const m=this.menu
    m.hidden=false
    m.className='menu placement'
    const where=placement(m,k,this.now,this.layout,c=>this.act(c),()=>this.dismiss())
    const cancel=button('sign',icon(k==='portableWeir'?'gate':k)+where+' · Cancel',()=>this.dismiss())
    cancel.addEventListener('click',e=>e.stopPropagation())
    m.append(cancel)
  }

  private priced(cls: string, title: string, price: number, cmd: Command) {
    const b = button(cls,title+cost(price),()=>{
      if (price > this.now.shards) return
      if (WORLD.wide && !this.practice && cmd.c==='upgrade') this.send(cmd)
      else this.act(cmd)
    })
    b.dataset.cost = String(price)
    b.setAttribute('aria-disabled', String(price > this.now.shards))
    return b
  }

  private describe(b: HTMLButtonElement, name: string, detail: string, confirm = false) {
    const price=b.querySelector('.price')?.textContent
    b.setAttribute('aria-label', [name,detail,price?.startsWith('×')?price+' owned':price?price+' shards':''].join(' ').trim())
    const reveal = () => {
      clearTimeout(this.tipTimer)
      const tip = this.find('.tip')
      tip.replaceChildren(document.createElement('b'),document.createElement('span'))
      text(tip.firstElementChild!,name)
      text(tip.lastElementChild!,detail)
      tip.hidden = false
    }
    if (b.classList.contains('token')) b.onclick=()=>{
      reveal()
      this.tipTimer=window.setTimeout(()=>this.find('.tip').hidden=true,4000)
    }
    const build=b.classList.contains('build')
    const labelled=build||b.classList.contains('item')
    if (WORLD.wide && b.matches('.upgrade,.sell,.form')) return
    if(labelled){
      const words=document.createElement('span')
      words.className='description'
      const title=document.createElement('strong')
      title.textContent=name
      words.append(title,detail)
      b.append(words)
    }
    if (WORLD.wide) {
      b.onpointerenter=b.onfocus=()=>{
        if (build) {
          const [x,y]=this.layout.pads[this.selectedPad].at
          this.reach={x,y,r:RANGE[b.dataset.kind as TowerKind]}
        } else if (!labelled) reveal()
      }
      b.onpointerleave=b.onblur=()=>{
        if (build) this.reach=null
        this.find('.tip').hidden=true
      }
      return
    }
    let held=false, moved=false, start=0, x=0, y=0
    b.onpointerdown = e => {
      if (!e.isPrimary) return
      held=moved=false
      start=e.timeStamp
      x=e.clientX
      y=e.clientY
      if (build) {
        const [x,y]=this.layout.pads[this.selectedPad].at
        this.reach={x,y,r:RANGE[b.dataset.kind as TowerKind]}
      }
      clearTimeout(this.hold)
      this.hold = window.setTimeout(()=>{
        held = true
        this.menu.querySelectorAll('.form').forEach(el=>el.removeAttribute('aria-pressed'))
        if(!labelled)reveal()
      },build?550:350)
    }
    b.onpointermove=e=>{
      if (build && e.buttons && Math.hypot(e.clientX-x,e.clientY-y)>6) {
        moved=true
        if (!b.contains(document.elementFromPoint(e.clientX,e.clientY))) this.reach=null
      }
    }
    b.onpointerup = b.onpointercancel = b.onpointerleave = e => {
      clearTimeout(this.hold)
      if (held) this.find('.tip').hidden = true
      if (build) this.reach=null
      if (build && e.type==='pointerup') held=moved || e.timeStamp-start>=900
    }
    b.onfocus = ()=>{ if (!labelled && b.matches(':focus-visible')) reveal() }
    b.onblur = ()=>{ this.find('.tip').hidden=true }
    b.oncontextmenu = e => e.preventDefault()
    b.addEventListener('click',e=>{
      if (held && e.detail) {
        e.stopImmediatePropagation()
        held = false
      } else if (confirm && b.getAttribute('aria-pressed') !== 'true') {
        e.stopImmediatePropagation()
        reveal()
        this.menu.querySelectorAll('.form').forEach(el=>el.setAttribute('aria-pressed',String(el===b)))
      }
    },true)
  }

  openPad(pad: number, kind: 'land'|'water', at: Point) {
    if (this.root.hidden || !this.modal.hidden) return
    if (WORLD.wide && this.held) {
      const k=this.held
      if (!this.fits(k,pad) || !this.free(pad) || this.now.shards<this.prices.build[k]) return
      if (!this.repeat) this.dismiss()
      this.send({c:'build',kind:k,pad})
      return
    }
    this.dismiss()
    const twist=this.now.twist
    if (twist.k==='cistern' && twist.locks.some(lock=>lock.pad===pad&&!lock.open)) return
    this.selectedPad = pad
    const kinds = this.now.machines.filter(k=>(k==='wheel'||k==='vault') === (kind==='water'))
    this.menu.className = 'menu builds'
    if (!kinds.length) return
    for (const k of kinds) {
      const b=this.priced('build',machine(k),this.prices.build[k],{c:'build',kind:k,pad})
      b.dataset.kind=k
      this.describe(b,named(k),TOWERS[k].does)
      this.menu.append(b)
    }
    this.show(at)
  }

  openTower(t: Tower, at: Point) {
    if (this.root.hidden || !this.modal.hidden) return
    this.dismiss()
    if (t.iced) return this.send({c:'tapTower',tower:t.id})
    if (t.copy) return
    this.selectedTower = {...t}
    this.reach={x:t.x,y:t.y,r:t.range}
    this.selectedPad = t.pad
    const m = this.menu, k = t.kind, tower = t.id, p = this.prices
    const price = (base: number) => Math.round(base*(t.cheaper ?? 1))
    m.className = 'menu deck'
    const actions = document.createElement('div')
    actions.className = 'actions'
    if (!t.final) {
      if (t.level < 3) {
        const b = this.priced('upgrade',icon('mallet'),price(p.upgrade[k][t.level-1]),{c:'upgrade',tower})
        this.describe(b,named(k),'Upgrade to level '+(t.level+1))
        actions.append(b)
      } else for (const final of [1,2] as const) {
        const b = this.priced('form',machine(k,3,final),price(p.final[k][final-1]),{c:'upgrade',tower,final})
        this.describe(b,named(k,final),TOWERS[k].finals[final-1][1],true)
        actions.append(b)
      }
    }
    if (k==='vault') {
      const release=button('release', icon('wave')+'Let go<b></b>',()=>this.act({c:'tapTower',tower}))
      actions.append(release)
    }
    if (!this.practice) {
      const paid = p.build[k]+p.upgrade[k].slice(0,t.level-1).reduce((a,b)=>a+b,0)+(t.final?p.final[k][t.final-1]:0)
      const sell = button('sell',icon('sell')+`<span class="price">+${Math.floor(paid*.7)}</span>`,()=>this.act({c:'sell',tower}))
      this.describe(sell,'Sell',named(k,t.final))
      actions.append(sell)
    }
    const plank = document.createElement('div')
    plank.className = 'plank'
    m.append(actions,plank)
    this.now.crew.forEach((y,yeti)=>{
      const seated = t.yeti?.id === y.id
      const b = button('crew',seated ? icon('towel') : '',()=>this.act({c:'slot',tower,yeti}))
      const [name,power] = perk(y)
      this.describe(b,name,power)
      b.setAttribute('aria-pressed',String(seated))
      if (!this.portraits.has(y.id)) this.portraits.set(y.id,yetiIcon(y,120))
      this.portraits.get(y.id)!.then(canvas=>{
        if (!this.menu.contains(b)) return
        if (this.stowed.contains(canvas)) {
          const copy=canvas.cloneNode() as HTMLCanvasElement
          copy.getContext('2d')!.drawImage(canvas,0,0)
          canvas.replaceWith(copy)
        }
        b.prepend(canvas)
      })
      plank.append(b)
    })
    if (WORLD.wide) {
      const header=document.createElement('header')
      header.innerHTML=`<b>${named(k,t.final)}</b>Level ${t.level}<i class="bearing" aria-label="Aim" style="transform:rotate(${t.aim}rad)">➤</i>`
      m.prepend(header)
      const upgrade=actions.querySelector('.upgrade'),sell=actions.querySelector('.sell')
      upgrade?.querySelector('img')!.after('Upgrade')
      sell?.querySelector('img')!.after('Sell')
      if (!t.final) {
        const pair=document.createElement('div')
        pair.className='fork'
        TOWERS[k].finals.forEach(([name,detail],i)=>{
          const form=actions.querySelector('.form') || document.createElement('div')
          if (!form.children.length) form.innerHTML=machine(k,3,i+1)
          form.insertAdjacentHTML('beforeend',`<strong>${name}</strong><span>${detail}</span>`)
          pair.append(form)
        })
        header.after(pair)
      } else header.insertAdjacentHTML('afterend','<div>'+TOWERS[k].finals[t.final-1][1]+'</div>')
    }
    this.show(at)
    if (k==='vault') this.fill(t)
  }

  private fill(t: Tower) {
    const release = this.find('.menu .release') as HTMLButtonElement
    const value = Math.floor(t.store*100)+'%'
    if (release.lastElementChild!.textContent!==value) {
      text(release.lastElementChild!,value)
      release.setAttribute('aria-label','Let go · Vault '+value+' full')
    }
    const disabled=t.store<.25 || t.hot>0
    if (release.disabled!==disabled) release.disabled=disabled
  }

  private show(at: Point) {
    this.anchor = at
    this.find('.pin').hidden=false
    this.menu.hidden = false
    this.menu.scrollTop=0
    this.position()
  }

  private play(intro:HTMLElement) {
    intro.inert=true
    this.speed.before(this.sound)
    this.root.append(intro)
    move(intro.firstElementChild!,[{},
      {transform:'translateY(11px) rotate(-2deg)',offset:.21,easing:'ease-in'},
      {transform:'translate(22px,-70vh) rotate(8deg)'}],410,()=>intro.remove())
    const sign=intro.querySelector('button')!
    move(sign,[{}, {transform:'translateY(-8px) rotate(-7deg)',offset:.25,easing:'ease-in'},
      {transform:'translate(-14px,32vh) rotate(24deg)'}],325,()=>sign.style.opacity='0')
    intro.querySelectorAll('.best,.dare,.doors').forEach(el=>move(el,[{opacity:1},{opacity:0}],160,()=>el.remove()))
  }

  private cards(offer: CardKind[]) {
    this.modal.innerHTML = '<div class="draft"><div class="copy"><strong>Choose a blessing</strong><p>Tap to look</p></div><div class="fan"></div></div>'
    const pour=this.practice?this.dipper.cloneNode(true) as HTMLElement:null
    if(pour){
      pour.hidden=false
      pour.className='dipper choice'
      pour.removeAttribute('style')
    }
    let selected = -1
    offer.forEach((kind,i)=>{
      const [name,description] = CARDS[kind]
      const b = button('card',icon(kind)+`<span>${name}</span>`,()=>{
        if (selected === i) {
          this.send({c:'card',pick:i as 0|1|2})
          return
        }
        selected = i
        if(pour)b.append(pour)
        this.find('.fan').querySelectorAll('button').forEach(a=>a.setAttribute('aria-pressed',String(a===b)))
        text(this.find('.copy strong'),name)
        text(this.find('.copy p'),description+' Tap again to take it.')
      })
      if(pour && i===1)b.append(pour)
      b.dataset.card=kind
      b.setAttribute('aria-label',name+' · '+description)
      const offset = i-(offer.length-1)/2
      b.style.setProperty('--spread',offset*100+'%')
      b.style.setProperty('--angle',offset*9+'deg')
      b.style.setProperty('--lift',Math.abs(offset)*15+'px')
      if (!WORLD.wide) b.style.animationDelay = i*55+'ms'
      this.find('.fan').append(b)
    })
  }

  private take(draft:HTMLElement,pick:CardKind) {
    draft.querySelector('.choice')?.remove()
    const to=this.find('.tokens').lastElementChild
    const card=draft.querySelector<HTMLElement>('[data-card="'+pick+'"]')
    if (!card || !to) return draft.remove()
    move(draft.firstElementChild!,[{}, {opacity:0,transform:'translateY(-8px)'}],125,()=>draft.firstElementChild?.remove())
    draft.querySelectorAll('button').forEach((b,i)=>{
      if (b===card) return
      const turn=i===0?-1:1
      move(b,[{}, {transform:`translate(${turn*5}px,-6px) rotate(${turn*4}deg)`,offset:.18,easing:'ease-in'},
        {transform:`translate(${turn*32}px,52vh) rotate(${turn*28}deg)`}],225+i*22,()=>b.style.opacity='0')
    })
    const picture=card.firstElementChild!, a=picture.getBoundingClientRect(), b=to.getBoundingClientRect()
    const dx=b.x+b.width/2-a.x-a.width/2, dy=b.y+b.height/2-a.y-a.height/2
    const fold=picture.cloneNode() as HTMLElement
    card.append(fold)
    card.classList.add('fold')
    move(fold,[{}, {transform:'perspective(420px) rotateX(-166deg)',offset:.5},{}],370)
    move(to,[{opacity:0},{opacity:0,offset:.84},{opacity:1}],440)
    move(card,[
      {}, {transform:'translate(-6px,9px) rotate(-4deg)',offset:.18,easing:'ease-in'},
      {transform:`translate(${dx*.32+36}px,${dy*.48}px) rotate(16deg) scale(.57)`,offset:.64},
      {transform:`translate(${dx}px,${dy}px) scale(${(WORLD.wide?b.height:40)/a.height})`}],440,()=>draft.remove())
  }

  private go(to:'map'|'village') {
    return button('route',to==='map'?'Map':'Village',()=>this.send({c:'go',to}))
  }

  private result(won:boolean) {
    const {shell,score,wave,lives,maxLives}=this.now
    const {mode,reward:r,save}=shell
    const next=won?r?.next:null
    const stars=won?r?.stars??0:0
    const level=mode==='daily'?'Daily run':mode==='endless'?'Endless':LEVELS[shell.level][0]
    const best=mode==='daily'?(save.daily?.day===shell.today.day?save.daily.score:0):save.endless
    const record=mode==='daily' || mode==='endless'
      ? `<p>Score ${score} · Best ${mode==='endless'?'wave ':''}${best}${mode==='daily' && shell.rival?.score && shell.rival.day===shell.today.day?' · Friend '+shell.rival.score:''}</p>`:''
    const leak=this.leaked
    const end=leak?icon(leak)+visitors[leak][0]+' got through':'The well was plugged'
    const loot:string[]=[]
    if (won && r) {
      for (const k of r.machines) loot.push(machine(k)+named(k))
      if (r.tune) loot.push(icon('horn')+TUNES[r.tune])
    }
    const frost=r?.frost??0
    const count=Array.from({length:9},(_,i)=>'<b>+'+Math.round(i*frost/8)+'</b>').join('')
    this.modal.innerHTML=`<div class="result" style="--wait:${stars*.135+.225}s">
      <div class="place">${level}</div>
      ${stars?`<div class="stars" role="img" aria-label="${stars} stars">${'<span><img src="art/ui/brass-star.svg" alt=""></span>'.repeat(stars)}</div>`:''}
      <strong>${won?'Well saved!':'Wave '+wave}</strong>
      <p class="${won?'saved':'leak'}">${won?icon('well','Lives ')+lives+' / '+maxLives:end}</p>
      ${record}
      ${frost?`<p class="frost" aria-label="+${frost} frost"><i>${icon('frost').repeat(4)}</i><span aria-hidden="true"><span>${count}</span></span>frost</p>`:''}
      ${loot.length?`<div class="loot">${loot.map(thing=>'<div>'+thing+'</div>').join('')}</div>`:''}
      <div class="routes"></div></div>`
    const routes=this.find('.routes')
    const main=button('sign',next?'Next':won?'Play again':'Try again',()=>{
      this.send(next?{c:'level',id:next,mode}:{c:'again'})
    })
    if (next) main.setAttribute('aria-label','Next · '+LEVELS[next][0])
    routes.append(main)
    if (mode==='daily') {
      routes.classList.add('daily-routes')
      const daily=document.createElement('div')
      daily.append(button('route','Today’s board',()=>this.send({c:'go',to:'board'})))
      if (!shell.watching) daily.append(button('route post-score','',()=>this.send({c:'post'})))
      routes.append(daily)
    }
    routes.append(this.go('map'),this.go('village'))
    if (shell.tapes?.last && !shell.watching && !shell.friend) {
      routes.append(button('route','Watch',()=>this.send({c:'watch',what:'last'})))
    }
    shareButtons(routes,this.send,!!shell.tapes?.send&&mode==='daily'&&!shell.watching&&!shell.friend)
  }

  // The canvas closes a menu just before calling openPad. Keep the tool through that tap.
  close() {
    return this.held ? false : this.dismiss()
  }

  private dismiss() {
    this.reach=null
    this.aimDirty=true
    this.lookout.open=false
    clearTimeout(this.hold)
    clearTimeout(this.tipTimer)
    this.find('.tip').hidden = true
    if (this.held) {
      this.held=undefined
      this.marks.replaceChildren()
      this.bench.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
      return true
    }
    if (this.menu.hidden) return false
    this.find('.pin').hidden=true
    this.anchor = undefined
    this.placing=undefined
    this.bag.setAttribute('aria-expanded','false')
    this.selectedTower=undefined
    const m=this.menu, old=this.stowed
    if (!reduced.matches && this.modal.hidden) {
      restore(old)
      old.className=m.className.replace('menu','stowed')
      old.style.cssText=m.style.cssText
      const x=m.scrollLeft,y=m.scrollTop
      old.replaceChildren(...m.children)
      old.scrollTo(x,y)
      retire(old,[{}, {transform:'translateY(-3px) rotate(-1deg)',offset:.24},
        {transform:'translate(3px,16px) rotate(4deg)',opacity:0}],135)
    }
    this.menu.removeAttribute('style')
    this.menu.className='menu'
    this.menu.hidden = true
    this.menu.onclick = null
    this.menu.replaceChildren()
    return true
  }
  destroy() {
    clearTimeout(this.lossTimer)
    clearTimeout(this.hold)
    clearTimeout(this.tipTimer)
    window.removeEventListener('keydown',this.key)
    this.root.parentElement?.removeEventListener('pointerdown',this.pointer,true)
    this.root.parentElement?.removeEventListener('contextmenu',this.cancel)
    this.observer.disconnect()
    this.root.remove()
  }
}
