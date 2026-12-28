import { WORLD, type CardKind, type Command, type GameEvent, type GameState, type Layout, type Lesson, type Prices, type EnemyKind, type Traits, type Tower, type TowerKind } from '../../shared/seam.ts'
import type { UiPart } from '../parts.ts'
import { CARDS, TOWERS, SUPPLIES, TRAPS, CAPTAINS, CLIMBERS, BOSSES, LEVELS, TUNES } from '../../shared/names.ts'
import { powersOf } from '../../sim/powers.ts'
import { RANGE, RARE_PAYS } from '../../sim/data.ts'
import { available, itemName, placement, supply, type Item } from './placement.ts'
import { centerY } from '../stage/path.ts'
import { yetiIcon } from '../yeti/index.ts'
import { towerIcon } from '../towers/index.ts'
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
let font: FontFace | undefined

export class Ui implements UiPart {
  private root = document.createElement('div')
  private find = (s: string) => this.root.querySelector<HTMLElement>(s)!
  private layout: Layout
  private placing?: Item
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
  private noticeUntil=0
  private greeted=0
  private selectedPad = 0
  private selectedTower?: Tower
  private handles = new Map<number,HTMLButtonElement>()
  private hold?: number
  private speed: HTMLButtonElement
  private menu: HTMLElement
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
  private charge = -1
  private captain = ''
  private hand = ''
  private tipTimer?: number
  private counters: NodeListOf<Element>
  private bonus: HTMLElement
  private lastShards = -1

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
    r.style.setProperty('--paper','url("art/ui/bath-note.svg")')
    r.addEventListener('error',e=>{
      const img=e.target
      if (!(img instanceof HTMLImageElement)) return
      if (img.closest('.portrait')) {img.parentElement!.className='pop scoop';img.src=art('ladle')}
      else if (img.closest('.arrivals,.notice,.leak') && !img.src.endsWith('/plain.webp')) img.src=art('plain')
    },true)
    for (const name of ['sign','shelf','ledge','bucket','peg']) r.style.setProperty('--'+name, `url("${art(name)}")`)
    r.innerHTML = `<div class="stats"><span>${icon('well','Lives ')}<b></b></span>
      <span>${icon('wave','Wave ')}<b></b></span><span>${icon('shard','Shards ')}<b></b></span></div>
      <div class="handles"></div><div class="friend" hidden></div><div class="controls"></div><div class="dock"></div>
      <div class="arrivals">${layout.ways.map(()=>'<div></div>').join('')}</div>
      <div class="tokens" aria-label="Blessings held"></div><div class="heat" hidden><b></b><div role="meter" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
      <div class="notice" role="status" hidden></div>
      <div class="teacher" hidden>${icon('captain-lofi','Lofi')}<div role="status"></div></div>
      <div class="dipper" hidden><img src="art/ui/dipper.svg" alt=""><i></i></div>
      <div class="pin" hidden></div><div class="tip" role="status" hidden></div><div class="menu" hidden></div><div class="modal" hidden></div>`
    this.lookout.hidden=true
    this.lookout.innerHTML='<summary>Lookout</summary><section></section>'
    this.find('.arrivals').append(this.lookout)
    this.counters = r.querySelectorAll('.stats b')
    this.menu = this.find('.menu')
    this.scroll = this.find('.teacher')
    this.scroll.append(button('sign','Start the climb',()=>this.act({c:'skip'})))
    this.dipper = this.find('.dipper')
    this.root.addEventListener('transitionend',()=>{this.aimDirty=true})
    this.menu.onscroll=()=>{this.aimDirty=true}
    this.modal = this.find('.modal')
    this.bag = button('bag', icon('bag'), () => this.menu.classList.contains('supplies')&&!this.menu.hidden?this.close():this.openBag())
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
    host.append(r)
    this.observer = new ResizeObserver(() => this.position(true))
    this.observer.observe(r)
  }

  private act(command: Command) {
    this.close()
    this.send(command)
  }

  update(s: GameState, events: GameEvent[]) {
    if (s.t<this.lastTime) {
      this.leaked=undefined
      this.close()
    }
    this.now = s
    this.lastTime = s.t
    for (const event of events) {
      if (event.e === 'leak') this.leaked=event.enemy.kind

    }
    const {title,paused,speed,sound,best} = s.shell
    if (!title && s.shell.screen!=='fight') {
      if (!this.root.hidden) {this.close();this.root.hidden=true;this.phase=''}
      return
    }
    if (this.root.hidden) {this.root.hidden=false;this.position()}
    const practice=s.shell.mode==='lesson'
    if (practice!==this.practice) {
      this.practice=practice
      this.root.classList.toggle('practice',practice)
      this.phase=''
    }
    const rival=s.shell.rival
    const phase = title ? 'title' : paused ? 'paused' : s.phase === 'cards' ? 'cards:'+s.offer.join(',') :
      s.phase==='won'||s.phase==='lost' ? s.phase+':'+JSON.stringify(s.shell.reward) : s.phase
    if (this.phase !== phase) {
      this.phase = phase
      this.modal.hidden = phase === 'wave' || phase === 'calm'
      this.modal.classList.toggle('start',title)
      this.controls.hidden = !this.modal.hidden
      this.find('.handles').hidden=!this.modal.hidden
      if (!this.modal.hidden) this.find('.friend').hidden=true
      this.find('.arrivals').hidden = !this.modal.hidden
      this.find('.notice').hidden = true
      this.find('.heat').hidden = true
      this.find('.tokens').hidden = !this.modal.hidden
      this.aimDirty=true
      if (!title && this.sound.parentElement !== this.controls) this.speed.before(this.sound)
      this.modal.replaceChildren()
      this.find('.stats').hidden = !this.modal.hidden
      this.find('.dock').hidden = !this.modal.hidden || !!s.shell.watching
      if (!this.modal.hidden) {
        this.teach(null)
        this.close()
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
            intro.append(button('sign','Play',()=>this.send({c:'play'})),this.sound)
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
    if (!this.modal.hidden) return
    text(this.speed,speed+'×')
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
      const tokens=this.find('.tokens')
      tokens.replaceChildren()
      for (const k of new Set(s.cards)) {
        const b=button('token',icon(k),()=>{})
        this.describe(b,...CARDS[k])
        tokens.append(b)
      }
      tokens.scrollLeft=tokens.scrollWidth
    }
    const boss=s.enemies.find(e=>e.boss)
    const heat=this.find('.heat')
    if (heat.hidden===!!boss) heat.hidden=!boss
    if (boss) {
      const name=visitors[boss.kind][0],percent=Math.max(0,Math.round(100*boss.heat/boss.max))
      const meter=heat.lastElementChild!
      text(heat.firstElementChild!,name)
      if (meter.getAttribute('aria-label')!==name) meter.setAttribute('aria-label',name)
      if (meter.getAttribute('aria-valuenow')!==String(percent)) {
        meter.setAttribute('aria-valuenow',String(percent))
        heat.style.setProperty('--heat',percent+'%')
      }
    }
    if (!practice) this.preview(calm?s.coming:[],calm?s.later:[])
    const notice=this.find('.notice')
    if (!notice.hidden && s.t>=this.noticeUntil) notice.hidden=true
    // Two phones that no longer agree matter more than a newcomer's introduction.
    if (s.mate && s.shell.note) { if (notice.textContent!==s.shell.note) notice.replaceChildren(s.shell.note); notice.hidden=false; this.noticeUntil=s.t+1 }
    else if (!practice && !s.shell.lesson && notice.hidden && this.menu.hidden) {
      const newcomer=s.enemies.find(e=>!this.seen.has(e.kind)), guest=s.enemies.find(e=>e.yeti.one&&!e.boss)
      if (s.wave<3) this.greeted=0
      if (guest && this.greeted!==guest.yeti.id) {
        this.greeted=guest.yeti.id
        notice.innerHTML=`<div><b>${guest.yeti.one}</b>One of a kind. Pays ${RARE_PAYS}</div>`
        notice.hidden=false
        this.noticeUntil=s.t+4.5*speed
      } else if (newcomer) {
        const k=newcomer.kind, [name,line]=visitors[k]
        notice.innerHTML=icon(k)+`<div><b>${name}</b>${line}</div>`
        notice.hidden=false
        this.noticeUntil=s.t+4.5*speed
        this.seen.add(k)
        remember('seen',JSON.stringify([...this.seen]))
      }
    }
    const [lives,wave,shards] = this.counters
    text(lives,s.lives)
    text(shards,s.shards)
    const number=s.wave+Number(calm)
    text(wave,`${number}${s.waves?'/'+s.waves:''}${calm ? ' · '+Math.ceil(s.countdown)+'s' : ''}`)
    if (this.next.hidden === calm) this.next.hidden = !calm
    if (calm) text(this.bonus,Math.max(0,Math.floor(s.countdown*2)))
    const captain=CAPTAINS[s.captain.kind]
    if (s.captain.kind!==this.captain) {
      this.captain=s.captain.kind
      this.charge=-1
      const img='captain-'+this.captain
      const pop=button('pop portrait','<i></i>'+icon(img)+'<b></b>',()=>{if (this.charge===100) this.act({c:'pop'})})
      this.describe(pop,captain.name+' · '+captain.move[0],captain.move[1])
      if (this.pop) this.pop.replaceWith(pop)
      else this.find('.dock').append(pop)
      this.pop=pop
    }
    const charge = Math.floor(s.captain.pop * 100)
    if (charge !== this.charge) {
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
      if (!t || t.iced || t.copy) this.close()
      else if (t.kind!==before.kind || t.cheaper!==before.cheaper || t.level!==before.level || t.final!==before.final || t.yeti?.id!==before.yeti?.id)
        this.openTower(t,this.anchor!)
      else {
        if (t.kind==='vault') this.fill(t)
        if (this.reach) { this.reach.x=t.x; this.reach.y=t.y; this.reach.r=t.range }
      }
    } else if (this.anchor && (s.towers.some(t=>t.pad===this.selectedPad) ||
      (s.twist.k==='dam' && s.twist.smashed.includes(this.selectedPad)))) this.close()
    if (this.lastShards !== s.shards && !this.menu.hidden) {
      for (const b of this.menu.querySelectorAll<HTMLButtonElement>('[data-cost]')) {
        const disabled = Number(b.dataset.cost) > s.shards
        if (b.getAttribute('aria-disabled') !== String(disabled)) b.setAttribute('aria-disabled',String(disabled))
      }
    }
    this.lastShards = s.shards
    this.teach(s.shell.watching || this.placing ? null : s.shell.lesson)
  }

  // The canvas releases a charged vault directly. Keep a named target
  // on the cistern itself so the player can still inspect it or upgrade.
  private towerHandles(s:GameState,resize=false) {
    for (const [id,b] of this.handles) {
      if (!s.towers.some(t=>t.id===id && (t.iced || t.kind==='vault'))) {
        b.remove()
        this.handles.delete(id)
      }
    }
    for (const t of s.towers) {
      if (t.copy || !(t.iced || t.kind==='vault')) continue
      const id=t.id
      let b=this.handles.get(id)
      if (!b || resize) {
        const w=this.root.clientWidth,h=this.root.clientHeight,scale=Math.min(w/WORLD.w,h/WORLD.playH)
        const x=w/2+(t.x-WORLD.w/2)*scale,y=centerY(w,h)+(t.y-WORLD.h/2)*scale
        b?.remove()
        b=button('handle','',()=>{
          const live=this.now.towers.find(q=>q.id===id)
          if (live) this.openTower(live,{x,y})
        })
        b.style.cssText=`left:${Math.max(24,Math.min(w-24,x))}px;top:${y}px`
        this.find('.handles').append(b)
        this.handles.set(id,b)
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

  private project(x:number,y:number) {
    const w=this.root.clientWidth,h=this.root.clientHeight,s=Math.min(w/WORLD.w,h/WORLD.playH)
    return {x:w/2+(x-WORLD.w/2)*s,y:centerY(w,h)+(y-WORLD.h/2)*s}
  }

  private teach(line?:Lesson|null) {
    const board=this.scroll, tool=this.dipper
    if (!line) {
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
      const words=board.children[1], end=board.lastElementChild! as HTMLElement
      text(words,line.say)
      end.hidden=!line.end
      if (line.end) text(end,this.now.shell.save.stars.cork?'Back to the map':'Start the climb')
      this.line=line.n
      if (enteringBoard) board.getAnimations().forEach(a=>a.cancel())
      board.hidden=board.inert=false
      if (enteringBoard) move(board,[{transform:'translate(-104%,22px) rotate(-7deg)'},
        {transform:'translate(5px,-2px) rotate(1deg)',offset:.67},{}],250)
      else move(words,[{transform:'translateY(-5px)',opacity:.25},{}],135)
    }
    const moving=line.at.at(-1)?.at==='drop'
    if (!changing && !this.aimDirty && !moving) return
    this.aimDirty=false
    const w=this.root.clientWidth,h=this.root.clientHeight, m=this.menu, l=this.layout
    let x=0,y=0,stone=-1,aim=false
    for (const t of line.at) {
      let b:HTMLElement|null=null, point:Point|undefined, gap=20
      if ('i' in t) {
        if (t.at==='pad') stone=t.i
        const xy=t.at==='spot'?l.spots[t.i]:l[t.at==='pad'?'pads':t.at==='valve'?'valves':'weirs'][t.i]?.at
        if (xy) point=this.project(...xy)
        gap=t.at==='pad'?(this.now.towers.some(v=>v.pad===t.i)?66:16):t.at==='valve'?41:28
      } else if (t.at==='road') {point=this.project(t.x,t.y);gap=9}
      else if (t.at==='drop') {
        const d=this.now.drops.find(d=>d.id===t.id)
        if (d) point=this.project(d.x,d.y)
        gap=32
      } else if (t.at==='bag') b=this.bag
      else if (t.at==='next') b=this.next
      else if (t.at==='move') {b=this.pop;gap=25}
      else if (!m.hidden && (stone<0 || stone===this.selectedPad)) {
        b=m.querySelector(t.at==='build'?'[data-kind="'+t.kind+'"]':'.'+t.at)
      }
      if (b && b.offsetWidth && m.contains(b)) {
        const bx=b.offsetLeft-m.scrollLeft+b.offsetWidth/2, by=b.offsetTop-m.scrollTop
        if (bx<0 || bx>m.clientWidth || by+b.offsetHeight/2<0 || by+b.offsetHeight/2>m.clientHeight) continue
        x=m.offsetLeft+bx
        y=m.offsetTop+by-3
        if (b.classList.contains('crew')) {x+=b.parentElement!.offsetLeft;y+=b.parentElement!.offsetTop}
        aim=true
      } else if (b && b.offsetWidth && getComputedStyle(b).visibility==='visible') {
        const r=b.getBoundingClientRect(), root=this.root.getBoundingClientRect()
        x=r.x-root.x+r.width/2
        y=r.y-root.y-(b===this.pop?gap:2)
        aim=true
      } else if (point && point.x>=0 && point.x<=w && point.y>=0 && point.y<=h) {
        x=point.x;y=point.y-gap;aim=true
      }
    }
    tool.hidden=!aim
    if (aim) {
      tool.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) scaleX('+(x>w*.55?-1:1)+')'
    }
    // Keep the lesson in its current clear strip. Reserve the whole ladle stroke.
    const first=this.controls.offsetTop+this.controls.offsetHeight+6+(this.find('.heat').hidden?0:48)
    const last=this.find('.dock').offsetTop-board.offsetHeight-(this.practice?38:100)-(line.end?78:0)
    const clear=(top:number)=>{
      const bottom=top+board.offsetHeight+(line.end?78:0)
      return top>=first && top<=last && (!aim || bottom<y-72 || top>y+75) &&
        (m.hidden || bottom<m.offsetTop-8 || top>m.offsetTop+m.offsetHeight+8)
    }
    const old=board.offsetTop
    if (clear(old)) return
    let top=clear(first)?first:last
    if (!clear(top)) for (let i=first+12;i<last;i+=12) if(clear(i)){top=i;break}
    board.style.top=top+'px'
    if (!enteringBoard && old!==top) move(board,[{transform:'translateX(-104%)'},{}],185)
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
    const scale = Math.min(w/WORLD.w,h/WORLD.playH)
    const project = ([x,y]:number[])=>({x:w/2+(x-WORLD.w/2)*scale,y:centerY(w,h)+(y-WORLD.h/2)*scale})
    if (resize && this.now) this.towerHandles(this.now,true)
    if (resize && this.placing) this.place(this.placing)
    if (resize && this.anchor) this.anchor = project(this.layout.pads[this.selectedPad].at)
    this.aimDirty=true
    this.layout.ways.forEach(([first],i)=>{
      const p=project(this.layout.roads[first][0])
      const row=this.find('.arrivals').children[i] as HTMLElement
      // The entrances can be closer than two full rows of portraits.
      const other=this.layout.ways[1-i]?.[0]
      const side=other===undefined || this.layout.roads[first][0][0]<this.layout.roads[other][0][0]?0:1
      row.style.left=(this.layout.ways.length===2?w*(.25+side*.5):Math.min(w*.75,Math.max(w*.25,p.x)))+'px'
    })
    if (!this.anchor) return
    const m = this.menu, {x,y} = this.anchor
    const builds = m.classList.contains('builds')
    const choices = m.querySelectorAll<HTMLButtonElement>('.build')
    const count = choices.length
    // On a tight switchback, trade one leaf of choices for a shorter reach.
    const shapes = !builds ? [[0,0]] : count<3 ? [[count,1],[1,count]] :
      count===3 ? [[3,1],[1,3],[2,2],[2,1],[1,2]] : [[3,2],[2,3],[2,2],[4,1],[1,4],[3,1],[1,3],[2,1],[1,2]]
    const own = this.layout.pads[this.selectedPad].road
    const valves = this.layout.valves.map(v=>project(v.at))
    const gates = this.layout.weirs.map(w=>project(w.at))
    const roads = this.layout.roads.map(road=>road.map(project))
    const enemies = this.now.enemies.map(e=>project([e.x,e.y]))
    const heat=this.find('.heat'), tokens=this.find('.tokens')
    const topEdge = Math.max(this.controls.offsetTop+this.controls.offsetHeight,
      heat.offsetTop+heat.offsetHeight,this.hand?tokens.offsetTop+44:0)+4
    const bottomEdge = this.find('.dock').offsetTop - 6
    // Try both orientations before moving away from the pad. Test along
    // the bend with clearance for the width of a climber.
    let best = Infinity, left = 0, top = 0, cols = 0
    let rows = 0
    const item=m.querySelector<HTMLElement>('.build:not([hidden])')
    const row = builds?parseFloat(getComputedStyle(m).gridAutoRows):0
    for (const [n,lines] of shapes) {
      const scroll=n*lines===2 && count>2
      const width = item ? n*item.offsetWidth+(scroll && n===2?12:0) : m.offsetWidth
      const height = item ? lines*row+8+(scroll && lines===2?12:0) : m.offsetHeight
      for (let l=6;l<=w-width-5;l+=6) for (let t=topEdge;t<=bottomEdge-height;t+=6) {
        const right=l+width, bottom=t+height
        if (l<x+19 && right>x-19 && t<y+12 && bottom>y-(builds?16:49)) continue
        const distance = Math.hypot(l+width/2-x,t+height/2-y+16)
        const capacity=n*lines
        let score = distance + 4*Math.max(0,distance-110) + 16*Math.max(0,distance-154)
        if (capacity<count) score += (6-capacity)*35
        if (capacity===2 && count>2) score += 260
        if (capacity>count) score += 20
        if (score>=best) continue
        const covers = (p:Point,dx:number,dy:number)=>p.x>l-dx && p.x<right+dx && p.y>t-dx && p.y<bottom+dy
        for (let i=0;i<roads.length;i++) for (const p of roads[i]) {
          if (covers(p,14,15)) score += i===own ? 10000 : builds ? 3500 : 32
        }
        for (const e of enemies) if (covers(e,20,46)) score += 420
        for (const v of valves) if (covers(v,21,35)) score += 90
        for (const g of gates) if (covers(g,17,25)) score += 75
        if (score<best) {best=score;left=l;top=t;cols=n;rows=lines}
      }
    }
    if (builds) {
      m.style.setProperty('--cols',String(cols))
      m.style.setProperty('--end',String(rows))
      m.querySelector('.turn')?.remove()
      m.classList.remove('narrow','across')
      const slots=cols*rows
      choices.forEach(b=>b.hidden=false)
      if (slots===2 && count>slots) {
        // Two thumb widths between roads. Scroll the rack rather than
        // spending half that space on a button for every single machine.
        m.classList.add(cols===1?'narrow':'across')
      } else if (slots<count) {
        const size=slots-1
        let page=0
        const turn=button('turn','',()=>{page=page+size>=count?0:page+size;draw()})
        const draw=()=>{
          this.aimDirty=true
          choices.forEach((b,i)=>b.hidden=i<page||i>=page+size)
          const more=page+size<count
          turn.innerHTML=more?'›<small>More</small>':'‹<small>First</small>'
          turn.setAttribute('aria-label',more?'More machines':'First machines')
        }
        m.append(turn)
        draw()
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
    this.close()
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
    this.close()
    this.placing=k
    this.bagState=this.inventory()
    const m=this.menu
    m.hidden=false
    m.className='menu placement'
    const where=placement(m,k,this.now,this.layout,c=>this.act(c))
    const cancel=button('sign',icon(k==='portableWeir'?'gate':k)+where+' · Cancel',()=>this.close())
    cancel.addEventListener('click',e=>e.stopPropagation())
    m.append(cancel)
  }

  private priced(cls: string, title: string, price: number, cmd: Command) {
    const b = button(cls,title+cost(price),()=>{
      if (price <= this.now.shards) this.act(cmd)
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
        reveal()
      },build?550:350)
    }
    b.onpointermove=e=>{
      if (build && e.buttons && Math.hypot(e.clientX-x,e.clientY-y)>6) moved=true
    }
    b.onpointerup = b.onpointercancel = b.onpointerleave = e => {
      clearTimeout(this.hold)
      if (held) this.find('.tip').hidden = true
      if (build) this.reach=null
      if (build && e.type==='pointerup') held=moved || e.timeStamp-start>=900
    }
    b.onfocus = ()=>{ if (b.matches(':focus-visible')) reveal() }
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
    this.close()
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
    this.close()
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
      this.portraits.get(y.id)!.then(canvas=>{if (b.isConnected) b.prepend(canvas)})
      plank.append(b)
    })
    this.show(at)
    if (k==='vault') this.fill(t)
  }

  private fill(t: Tower) {
    const release = this.find('.release') as HTMLButtonElement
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
    this.position()
  }

  private cards(offer: CardKind[]) {
    this.modal.innerHTML = '<div class="draft"><div class="copy"><strong>Choose a blessing</strong><p>Tap to look</p></div><div class="fan"></div></div>'
    let selected = -1
    offer.forEach((kind,i)=>{
      const [name,description] = CARDS[kind]
      const b = button('card',icon(kind)+`<span>${name}</span>`,()=>{
        if (selected === i) {
          b.disabled = true
          this.send({c:'card',pick:i as 0|1|2})
          return
        }
        selected = i
        this.find('.fan').querySelectorAll('button').forEach(a=>a.setAttribute('aria-pressed',String(a===b)))
        text(this.find('.copy strong'),name)
        text(this.find('.copy p'),description+' Tap again to take it.')
      })
      b.setAttribute('aria-label',name+' · '+description)
      const offset = i-(offer.length-1)/2
      b.style.setProperty('--angle',offset*9+'deg')
      b.style.setProperty('--lift',Math.abs(offset)*15+'px')
      b.style.animationDelay = i*55+'ms'
      this.find('.fan').append(b)
    })
  }

  private go(to:'map'|'village') {
    return button('route',to==='map'?'Map':'Village',()=>this.send({c:'go',to}))
  }

  private result(won:boolean) {
    const {shell,score,wave,lives,maxLives}=this.now
    const {mode,reward:r,save}=shell
    const next=won?r?.next:null
    const stars=won?r?.stars??0:0
    const level=mode==='daily'?'Daily tide':mode==='endless'?'Endless':LEVELS[shell.level][0]
    const best=mode==='daily'?(save.daily?.day===shell.today.day?save.daily.score:0):save.endless
    const record=mode==='daily' || mode==='endless'
      ? `<p>Score ${score} · Best ${mode==='endless'?'wave ':''}${best}${mode==='daily' && shell.rival?.score && shell.rival.day===shell.today.day?' · Friend '+shell.rival.score:''}</p>`:''
    const leak=this.leaked
    const end=leak?icon(leak)+visitors[leak][0]+' got through':'The well ran dry'
    const loot:string[]=[]
    if (won && r) {
      for (const k of r.machines) loot.push(machine(k)+named(k))
      if (r.tune) loot.push(icon('horn')+TUNES[r.tune])
    }
    this.modal.innerHTML=`<div class="result" style="--wait:${stars*.22+.29}s">
      <div class="place">${level}</div>
      ${stars?`<div class="stars" role="img" aria-label="${stars} stars">${'<img src="art/ui/brass-star.svg" alt="">'.repeat(stars)}</div>`:''}
      <strong>${won?'Well saved!':'Wave '+wave}</strong>
      <p class="${won?'saved':'leak'}">${won?icon('well','Lives ')+lives+' / '+maxLives:end}</p>
      ${record}
      ${r?.frost?`<p class="frost">${icon('shard')}+${r.frost} frost</p>`:''}
      ${loot.length?`<div class="loot">${loot.map(thing=>'<div>'+thing+'</div>').join('')}</div>`:''}
      <div class="routes"></div></div>`
    const routes=this.find('.routes')
    const main=button('sign',next?'Next':won?'Play again':'Try again',()=>{
      this.send(next?{c:'level',id:next,mode}:{c:'again'})
    })
    if (next) main.setAttribute('aria-label','Next · '+LEVELS[next][0])
    routes.append(main,this.go('map'),this.go('village'))
    if (shell.tapes?.last && !shell.watching && !shell.friend) {
      routes.append(button('route','Watch',()=>this.send({c:'watch',what:'last'})))
      if (mode==='daily' && shell.tapes.send) {
        const share=button('route','Share',()=>this.send({c:'share',said:word=>text(share,word)}))
        routes.append(share)
      }
    }
  }

  close() {
    this.reach=null
    this.aimDirty=true
    this.lookout.open=false
    clearTimeout(this.hold)
    clearTimeout(this.tipTimer)
    this.find('.tip').hidden = true
    if (this.menu.hidden) return false
    this.find('.pin').hidden=true
    this.anchor = undefined
    this.placing=undefined
    this.bag.setAttribute('aria-expanded','false')
    this.selectedTower=undefined
    this.menu.removeAttribute('style')
    this.menu.className='menu'
    this.menu.hidden = true
    this.menu.onclick = null
    this.menu.replaceChildren()
    return true
  }
  destroy() {
    clearTimeout(this.hold)
    clearTimeout(this.tipTimer)
    this.observer.disconnect()
    this.root.remove()
  }
}
