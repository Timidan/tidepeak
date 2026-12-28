import { CELLS, WORLD, type CardKind, type Command, type GameEvent, type GameState, type Prices, type Pt, type EnemyKind, type Traits, type Tower, type TowerKind } from '../../shared/seam.ts'
import type { UiPart } from '../parts.ts'
import cork from '../../data/levels/cork.json'
import { powersOf } from '../../sim/powers.ts'
import { centerY, path } from '../stage/path.ts'
import { yetiIcon } from '../yeti/index.ts'
import { towerIcon } from '../towers/index.ts'
import './ui.css'

type Point = { x: number; y: number }
const channels = cork.channels.map(points => path(points as Pt[]))
const machines = {
  siphon: ['Bamboo siphon', 'Pressure needle', 'Split nozzle'],
  mortar: ['Slush mortar', 'Avalanche bowl', 'Glacier lobber'],
  bell: ['Copper steam bell', 'Resonance bell', 'Sub-bass drum'],
  wheel: ['Sluice wheel', 'Hydro turbine', 'Mist cannon'],
}
const effects = {
  siphon: ['Pierce a line', 'Three jets'],
  mortar: ['Knock back', 'Leave ice'],
  bell: ['Boost hits', 'Stun longer'],
  wheel: ['Double shards', 'Slow crowds'],
}
const blessings: Record<CardKind, string[]> = {
  flashFreeze: ['Flash freeze', 'Flip the valve to trap wet yetis in ice. Wheels pause for 6 seconds.'],
  steamToSnow: ['Steam to snow', 'Steam falls as snow, slowing the yetis behind it.'],
  upwardSiphon: ['Upward siphon', 'Idle bamboo siphons pour water into dry channels.'],
}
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
  if (power.trait === 'Storm Cloud') return ['Storm cloud','Rain wets the road']
  if (power.trait === 'Ice Laser') return ['Ice laser','5th shot slows yetis']
  if (power.trait === 'None') return ['Living spring','Feed the channel']
  return [power.trait[0]+power.trait.slice(1).toLowerCase(),power.words]
}
const machine = (kind: TowerKind, level = 1, final = 0) =>
  `<img draggable="false" src="${towerIcon(kind,level,final)}" alt="${machines[kind][final]}">`
let font: FontFace | undefined

export class Ui implements UiPart {
  private root = document.createElement('div')
  private find = (s: string) => this.root.querySelector<HTMLElement>(s)!
  private prices: Prices
  private send: (c: Command) => void
  private now!: GameState
  private controls: HTMLElement
  private sound: HTMLButtonElement
  private portraits = new Map<number,Promise<HTMLCanvasElement>>()
  private arrivals = ['', '']
  private selectedPad = 0
  private hold?: number
  private speed: HTMLButtonElement
  private menu: HTMLElement
  private guide: HTMLElement
  private modal: HTMLElement
  private pop: HTMLButtonElement
  private gate: HTMLButtonElement
  private next: HTMLButtonElement
  private observer: ResizeObserver
  private anchor?: Point
  private cooled = 0
  private lastTime = -1
  private guided = false
  private phase = ''
  private charge = -1
  private stock = -1
  private counters: NodeListOf<Element>
  private bonus: HTMLElement
  private lastShards = -1

  constructor(host: HTMLElement, prices: Prices, send: (c: Command) => void) {
    this.prices = prices
    this.send = send
    if (!font) {
      font = new FontFace('Tide Sans', 'url("art/ui/SourceSans3-Black.woff2")', {weight:'900'})
      document.fonts.add(font)
    }
    const r = this.root
    r.className = 'tide-ui'
    for (const name of ['sign','shelf','ledge','bucket','peg']) r.style.setProperty('--'+name, `url("${art(name)}")`)
    r.innerHTML = `<div class="stats"><span>${icon('well','Lives ')}<b></b></span>
      <span>${icon('wave','Wave ')}<b></b></span><span>${icon('shard','Shards ')}<b></b></span></div>
      <div class="controls"></div><div class="dock"></div>
      <div class="arrivals"><div></div><div></div></div>
      <div class="guide" hidden>${icon('mallet')}${icon('point')}</div>
      <div class="menu" hidden></div><div class="modal" hidden></div>`
    this.counters = r.querySelectorAll('.stats b')
    this.menu = this.find('.menu')
    this.guide = this.find('.guide')
    this.modal = this.find('.modal')
    this.pop = button('pop', `<i></i>${icon('ladle','Lofi’s Pop')}`, () => this.act({c:'pop'}))
    this.gate = button('gate', icon('gate','Portable gate ')+'<b></b>', () => this.place())
    this.next = button('call sign', 'Call now<span>+<b></b>'+icon('shard',' shards')+'</span>', () => this.act({c:'next'}))
    this.find('.dock').append(this.gate,this.next,this.pop)
    this.bonus = this.find('.call b')
    const pause = button('pause','<i></i>',()=>this.act({c:'pause'}))
    pause.setAttribute('aria-label','Pause')
    this.speed = button('speed','',()=>this.act({c:'speed'}))
    this.speed.setAttribute('aria-label','Change speed')
    this.sound = button('sound',icon('horn'),()=>this.act({c:'sound'}))
    this.controls = this.find('.controls')
    this.controls.append(pause,this.sound,this.speed)
    host.append(r)
    this.observer = new ResizeObserver(() => this.position(true))
    this.observer.observe(r)
  }

  private act(command: Command) {
    this.close()
    this.send(command)
  }

  update(s: GameState, events: GameEvent[]) {
    this.now = s
    if (s.t < this.lastTime || ((this.phase === 'won' || this.phase === 'lost') && this.phase !== s.phase)) this.cooled = 0
    this.lastTime = s.t
    for (const event of events) {
      if (event.e === 'cooled') this.cooled++
      if (event.e === 'valve' && !this.guided) {
        this.guided = true
        try { localStorage.setItem('tidepeak.guide','1') } catch { /* private frame */ }
      }
    }
    if (!this.phase) {
      try { this.guided ||= !!localStorage.getItem('tidepeak.guide') } catch { /* private frame */ }
    }
    const {title,paused,speed,sound,best} = s.shell
    const phase = title ? 'title' : paused ? 'paused' : s.phase === 'cards' ? 'cards:'+s.offer.join(',') : s.phase
    if (this.phase !== phase) {
      this.phase = phase
      this.modal.hidden = phase === 'wave' || phase === 'calm'
      this.modal.classList.toggle('start',title)
      this.controls.hidden = !this.modal.hidden
      this.find('.arrivals').hidden = phase !== 'calm'
      if (!title && this.sound.parentElement !== this.controls) this.speed.before(this.sound)
      this.modal.replaceChildren()
      this.find('.stats').hidden = this.find('.dock').hidden = !this.modal.hidden
      if (!this.modal.hidden) {
        this.guide.hidden = true
        this.guide.dataset.hint = ''
        this.close()
        if (title || paused) {
          if (title) {
            this.modal.innerHTML = `<div class="intro">${icon('logo','Tidepeak')}</div>`
            const intro = this.find('.intro')
            if (best) intro.insertAdjacentHTML('beforeend',`<span class="best">${icon('well','Best ')}${best}</span>`)
            intro.append(button('sign','Play',()=>this.send({c:'play'})),this.sound)
          } else {
            this.modal.append(button('sign','Continue',()=>this.send({c:'pause'})),
              button('restart','Start again',()=>this.send({c:'again'})))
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
    if (!this.modal.hidden) return
    text(this.speed,speed+'×')
    const calm = s.phase === 'calm'
    if (calm) this.preview(s.coming)
    const [lives,wave,shards] = this.counters
    text(lives,s.lives)
    text(shards,s.shards)
    text(wave,`${s.wave + Number(calm)}/${s.waves}${calm ? ' · '+Math.ceil(s.countdown)+'s' : ''}`)
    if (this.next.hidden === calm) this.next.hidden = !calm
    if (calm) text(this.bonus,Math.max(0,Math.floor(s.countdown*2)))
    const charge = Math.floor(s.lofi.pop * 100)
    if (charge !== this.charge) {
      this.charge = charge
      this.pop.disabled = charge < 100
      this.pop.style.setProperty('--charge',charge+'%')
      this.pop.setAttribute('aria-label',charge === 100 ? 'Pop ready' : 'Pop '+charge+'%')
    }
    const stock = s.supply.portableWeir
    if (stock !== this.stock) {
      this.stock = stock
      this.find('.gate b').innerHTML = stock ? '×'+stock : cost(this.prices.portableWeir)
    }
    const unavailable = s.portable.length >= 2 || (!stock && s.shards < this.prices.portableWeir)
    if (this.gate.disabled !== unavailable) this.gate.disabled = unavailable
    if (this.lastShards !== s.shards && !this.menu.hidden) {
      for (const b of this.menu.querySelectorAll<HTMLButtonElement>('[data-cost]')) {
        const disabled = Number(b.dataset.cost) > s.shards
        if (b.disabled !== disabled) b.disabled = disabled
      }
    }
    this.lastShards = s.shards
    const hint = this.guided || !this.menu.hidden || s.wave > 1 ? '' : s.towers.length ? 'valve' : 'pad'
    if (this.guide.dataset.hint !== hint) {
      this.guide.dataset.hint = hint
      this.guide.hidden = !hint
      if (hint) this.position()
    }
  }

  private preview(coming: GameState['coming']) {
    coming.forEach((lane,side)=>{
      const key = lane.join(',')
      if (this.arrivals[side] === key) return
      this.arrivals[side] = key
      const counts = new Map<EnemyKind,number>()
      for (const k of lane) counts.set(k,(counts.get(k) ?? 0)+1)
      this.find('.arrivals').children[side].innerHTML = Array.from(counts,([kind,n])=>
        `<span>${icon(kind,kind)}${n}</span>`).join('')
    })
  }

  private position(resize = false) {
    const {clientWidth:w,clientHeight:h} = this.root
    const scale = Math.min(w/WORLD.w,h/WORLD.playH)
    const project = ([x,y]:number[])=>({x:w/2+(x-WORLD.w/2)*scale,y:centerY(w,h)+(y-WORLD.h/2)*scale})
    if (resize && this.anchor) this.anchor = project(cork.pads[this.selectedPad].at)
    if (!this.guide.hidden) {
      const pad = this.guide.dataset.hint === 'pad'
      const p = project(pad ? cork.pads[1].at : cork.valve)
      this.guide.style.left = p.x+'px'
      this.guide.style.top = p.y-(pad?8:14)+'px'
    }
    cork.roads.forEach((road,i)=>{
      const row = this.find('.arrivals').children[i] as HTMLElement
      const p = project(road[0])
      row.style.left = Math.min(w-6,Math.max(6,p.x))+'px'
      row.style.top = Math.min(h-105,p.y-8)+'px'
    })
    if (!this.anchor) return
    const m = this.menu, {x,y} = this.anchor
    const width = m.offsetWidth, height = m.offsetHeight
    const side = cork.pads[this.selectedPad].side
    const valve = project(cork.valve)
    const gates = cork.weirs.map(project)
    const roads = cork.roads.map(road=>road.map(project))
    const enemies = this.now.enemies.map(e=>project([e.x,e.y]))
    // Fit the small group into the nearest gap beside the tower. Penalize
    // covering its own lane first, then the far lane and the valve.
    let best = Infinity, left = 0, top = 0
    for (let l=5;l<=w-width-4;l+=9) for (let t=100;t<=h-height-110;t+=9) {
      if (l<x+34 && l+width>x-34 && t<y+20 && t+height>y-76) continue
      const distance = Math.hypot(l+width/2-x,t+height/2-y+22)
      let score = distance + 6*Math.max(0,distance-125)
      for (const i of [0,1]) for (const pt of roads[i]) {
        if (pt.x>l-16 && pt.x<l+width+16 && pt.y>t-10 && pt.y<t+height+15)
          score += i===side ? 1800 : 6
      }
      for (const e of enemies) {
        if (e.x>l-18 && e.x<l+width+18 && e.y>t && e.y<t+height+46) score += 48
      }
      if (valve.x>l-20 && valve.x<l+width+20 && valve.y>t-12 && valve.y<t+height+35) score += 125
      for (const g of gates) {
        if (g.x>l-17 && g.x<l+width+17 && g.y>t-18 && g.y<t+height+25) score += 175
      }
      if (score<best) {best=score;left=l;top=t}
    }
    m.style.left = left+'px'
    m.style.top = top+'px'
    m.classList.toggle('tip-below',top>y && left<x+34 && left+width>x-34)
  }

  private place() {
    this.close()
    const m = this.menu
    m.hidden = false
    this.guide.hidden = true
    this.guide.dataset.hint = ''
    m.className = 'menu placement'
    m.append(button('sign','Tap a channel · Cancel',()=>this.close()))
    m.onclick = e => {
      if (e.target !== m) return
      const box = m.getBoundingClientRect()
      const scale = Math.min(box.width/WORLD.w,box.height/WORLD.playH)
      const x = (e.clientX-box.left-box.width/2)/scale+WORLD.w/2
      const y = (e.clientY-box.top-centerY(box.width,box.height))/scale+WORLD.h/2
      const hits = channels.map(c=>c.nearest(x,y))
      const side = hits[0].distance < hits[1].distance ? 0 : 1
      const hit = hits[side]
      const at = Math.floor(hit.f*CELLS)
      if (hit.distance*scale <= 32 && at > 2 && at < CELLS-2 && !this.now.portable.some(p=>p.side===side))
        this.act({c:'portableWeir',side,at})
      else text(m.firstElementChild!,'Try a free channel · Cancel')
    }
  }

  private priced(cls: string, title: string, price: number, cmd: Command) {
    const b = button(cls,title+cost(price),()=>this.act(cmd))
    b.dataset.cost = String(price)
    b.disabled = price > this.now.shards
    return b
  }

  private describe(b: HTMLButtonElement, name: string, detail: string, confirm = false) {
    b.setAttribute('aria-label', [name,detail,b.textContent].join(' '))
    const reveal = () => {
      const tip = this.find('.tip')
      tip.replaceChildren(document.createElement('b'),document.createElement('span'))
      text(tip.firstElementChild!,name)
      text(tip.lastElementChild!,detail)
      tip.hidden = false
    }
    let held = false
    b.onpointerdown = () => {
      held = false
      clearTimeout(this.hold)
      this.hold = window.setTimeout(()=>{
        held = true
        this.menu.querySelectorAll('.form').forEach(el=>el.removeAttribute('aria-pressed'))
        reveal()
      },350)
    }
    b.onpointerup = b.onpointercancel = b.onpointerleave = () => {
      clearTimeout(this.hold)
      if (held) this.menu.querySelector('.tip')?.setAttribute('hidden','')
    }
    b.oncontextmenu = e => e.preventDefault()
    b.addEventListener('click',e=>{
      if (held) {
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
    if (!this.modal.hidden) return
    this.close()
    this.selectedPad = pad
    const kinds: TowerKind[] = kind === 'water' ? ['wheel'] : ['siphon','mortar','bell']
    this.menu.className = 'menu builds'
    for (const k of kinds) {
      const b = this.priced('build',machine(k),this.prices.build[k],{c:'build',kind:k,pad})
      this.describe(b,machines[k][0],{siphon:'Rapid jets',mortar:'Splash crowds',bell:'Push yetis back',wheel:'Spray and earn shards'}[k])
      this.menu.append(b)
    }
    this.show(at)
  }

  openTower(t: Tower, at: Point) {
    if (!this.modal.hidden) return
    this.close()
    this.selectedPad = t.pad
    const m = this.menu, k = t.kind, tower = t.id, p = this.prices
    const price = (base: number) => Math.round(base*(t.cheaper ?? 1))
    m.className = 'menu deck'
    const actions = document.createElement('div')
    actions.className = 'actions'
    if (!t.final) {
      if (t.level < 3) {
        const b = this.priced('upgrade',icon('mallet'),price(p.upgrade[k][t.level-1]),{c:'upgrade',tower})
        this.describe(b,machines[k][0],'Upgrade to level '+(t.level+1))
        actions.append(b)
      } else for (const final of [1,2] as const) {
        const b = this.priced('form',machine(k,3,final),price(p.final[k][final-1]),{c:'upgrade',tower,final})
        this.describe(b,machines[k][final],effects[k][final-1],true)
        actions.append(b)
      }
    }
    const paid = p.build[k]+p.upgrade[k].slice(0,t.level-1).reduce((a,b)=>a+b,0)+(t.final?p.final[k][t.final-1]:0)
    const sell = button('sell',icon('sell')+`<span class="price">+${Math.floor(paid*.7)}</span>`,()=>this.act({c:'sell',tower}))
    this.describe(sell,'Sell',machines[k][t.final])
    actions.append(sell)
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
  }

  private show(at: Point) {
    this.menu.insertAdjacentHTML('beforeend','<div class="tip" hidden></div>')
    this.anchor = at
    this.menu.hidden = false
    this.guide.hidden = true
    this.guide.dataset.hint = ''
    this.position()
  }

  private cards(offer: CardKind[]) {
    this.modal.innerHTML = '<div class="draft"><div class="copy"><strong>Choose a blessing</strong><p>Tap to look</p></div><div class="fan"></div></div>'
    let selected = -1
    offer.forEach((kind,i)=>{
      const [name,description] = blessings[kind]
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
      const offset = i-(offer.length-1)/2
      b.style.setProperty('--angle',offset*9+'deg')
      b.style.setProperty('--lift',Math.abs(offset)*15+'px')
      b.style.animationDelay = i*55+'ms'
      this.find('.fan').append(b)
    })
  }

  private result(won: boolean) {
    this.modal.innerHTML = `<div class="result">${icon('logo','Tidepeak')}
      <strong>${won?'Well saved!':'Well overrun'}</strong>
      <p>${icon('well','Lives saved ')}${Math.max(0,this.now.lives)} / ${this.now.maxLives}</p>
      <p>${icon('plain')}${this.cooled} cooled</p></div>`
    this.find('.result').append(button('sign',won?'Play again':'Try again',()=>this.send({c:'again'})))
  }

  close() {
    if (this.menu.hidden) return
    clearTimeout(this.hold)
    this.anchor = undefined
    this.menu.removeAttribute('style')
    this.menu.hidden = true
    this.menu.onclick = null
    this.menu.replaceChildren()
  }
  destroy() {
    clearTimeout(this.hold)
    this.observer.disconnect()
    this.root.remove()
  }
}
