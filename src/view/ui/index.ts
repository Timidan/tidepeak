import { CELLS, WORLD, type CardKind, type Command, type GameEvent, type GameState, type Prices, type Pt, type Tower, type TowerKind } from '../../shared/seam.ts'
import type { UiPart } from '../parts.ts'
import cork from '../../data/levels/cork.json'
import { path } from '../stage/path.ts'
import './ui.css'

type Point = { x: number; y: number }
const channels = cork.channels.map(points => path(points as Pt[]))
const machines = {
  siphon: ['Bamboo siphon', 'Pressure needle', 'Split nozzle'],
  mortar: ['Slush mortar', 'Avalanche bowl', 'Glacier lobber'],
  bell: ['Copper steam bell', 'Resonance bell', 'Sub-bass drum'],
  wheel: ['Sluice wheel', 'Hydro turbine', 'Mist cannon'],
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
let font: FontFace | undefined

export class Ui implements UiPart {
  private root = document.createElement('div')
  private find = (s: string) => this.root.querySelector<HTMLElement>(s)!
  private prices: Prices
  private send: (c: Command) => void
  private now!: GameState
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

  constructor(host: HTMLElement, prices: Prices, send: (c: Command) => void) {
    this.prices = prices
    this.send = send
    if (!font) {
      font = new FontFace('Tide Sans', 'url("art/ui/SourceSans3-Black.otf")', {weight:'900'})
      document.fonts.add(font)
    }
    const r = this.root
    r.className = 'tide-ui'
    for (const name of ['frame','rim']) r.style.setProperty('--'+name, `url("${art(name)}")`)
    r.innerHTML = `<div class="stats"><span>${icon('well','Lives ')}<b></b></span>
      <span>${icon('wave','Wave ')}<b></b></span><span>${icon('shard','Shards ')}<b></b></span></div>
      <div class="dock"></div><div class="guide" hidden>${icon('upgrade')}</div>
      <div class="menu" hidden></div><div class="modal" hidden></div>`
    this.menu = this.find('.menu')
    this.guide = this.find('.guide')
    this.modal = this.find('.modal')
    this.pop = button('pop round', `<i></i>${icon('ladle','Lofi’s Pop')}`, () => this.act({c:'pop'}))
    this.gate = button('gate round', icon('gate','Portable gate ')+'<b></b>', () => this.place())
    this.next = button('call gold', 'Call now <span>+<b></b>'+icon('shard',' shards')+'</span>', () => this.act({c:'next'}))
    this.find('.dock').append(this.gate,this.next,this.pop)
    host.append(r)
    this.observer = new ResizeObserver(() => { if (this.now) this.position() })
    this.observer.observe(r)
  }

  private act(command: Command) {
    this.close()
    this.send(command)
  }

  update(s: GameState, events: GameEvent[]) {
    this.now = s
    if (s.t < this.lastTime) this.cooled = 0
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
    if (this.phase !== s.phase) {
      this.phase = s.phase
      this.modal.hidden = s.phase === 'wave' || s.phase === 'calm'
      this.modal.replaceChildren()
      if (!this.modal.hidden) {
        this.close()
        if (s.phase === 'cards') this.cards(s.offer)
        else this.result(s.phase === 'won')
      }
    }
    if (!this.modal.hidden) return
    const calm = s.phase === 'calm'
    const [lives,wave,shards] = this.root.querySelectorAll('.stats b')
    text(lives,s.lives)
    text(shards,s.shards)
    text(wave,`${s.wave + Number(calm)}/${s.waves}${calm ? ' · '+Math.ceil(s.countdown)+'s' : ''}`)
    if (this.next.hidden === calm) this.next.hidden = !calm
    if (calm) text(this.next.querySelector('b')!,Math.floor(s.countdown*2))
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
    if (!this.menu.hidden) for (const b of this.menu.querySelectorAll<HTMLButtonElement>('[data-cost]')) {
      const disabled = Number(b.dataset.cost) > s.shards
      if (b.disabled !== disabled) b.disabled = disabled
    }
    const hint = this.guided || !this.menu.hidden || s.wave > 1 ? '' : s.towers.length ? 'valve' : 'pad'
    if (this.guide.dataset.hint !== hint) {
      this.guide.dataset.hint = hint
      this.guide.hidden = !hint
      this.position()
    }
  }

  private position() {
    const {clientWidth:w,clientHeight:h} = this.root
    const scale = Math.min(w/WORLD.w,h/WORLD.playH)
    if (!this.guide.hidden) {
      const [x,y] = this.guide.dataset.hint === 'pad' ? cork.pads[1].at : cork.valve
      this.guide.style.left = w/2+(x-WORLD.w/2)*scale+'px'
      this.guide.style.top = h/2+(y-WORLD.h/2)*scale+'px'
    }
    if (!this.anchor) return
    const m = this.menu, {x,y} = this.anchor
    const left = Math.max(6,Math.min(x-m.offsetWidth/2,w-m.offsetWidth-6))
    const above = y > m.offsetHeight+96
    m.style.left = left+'px'
    m.style.top = Math.max(6,Math.min(above ? y-m.offsetHeight-30 : y+30,h-m.offsetHeight-6))+'px'
    m.style.transformOrigin = `${x-left}px ${above ? 'bottom' : 'top'}`
  }

  private place() {
    this.close()
    const m = this.menu
    m.hidden = false
    m.className = 'menu placement'
    m.append(button('gold','Tap a channel · Cancel',()=>this.close()))
    m.onclick = e => {
      if (e.target !== m) return
      const box = m.getBoundingClientRect()
      const scale = Math.min(box.width/WORLD.w,box.height/WORLD.playH)
      const x = (e.clientX-box.left-box.width/2)/scale+WORLD.w/2
      const y = (e.clientY-box.top-box.height/2)/scale+WORLD.h/2
      const side = x < WORLD.w/2 ? 0 : 1
      const hit = channels[side].nearest(x,y)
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

  openPad(pad: number, kind: 'land'|'water', at: Point) {
    if (!this.modal.hidden) return
    this.close()
    const kinds: TowerKind[] = kind === 'water' ? ['wheel'] : ['siphon','mortar','bell']
    this.menu.className = 'menu builds'
    for (const k of kinds) this.menu.append(this.priced('round',icon(k,machines[k][0]),this.prices.build[k],{c:'build',kind:k,pad}))
    this.show(at)
  }

  openTower(t: Tower, at: Point) {
    if (!this.modal.hidden) return
    this.close()
    const m = this.menu, k = t.kind, tower = t.id, p = this.prices
    m.className = 'menu deck framed'
    m.innerHTML = `<div class="title">${icon(k)}${machines[k][t.final]}${t.final ? '' : ' · '+t.level}</div>`
    const actions = document.createElement('div')
    actions.className = 'actions'
    if (!t.final) {
      if (t.level < 3) actions.append(this.priced('gold',icon('upgrade')+'Upgrade',p.upgrade[k][t.level-1],{c:'upgrade',tower}))
      else for (const final of [1,2] as const)
        actions.append(this.priced('gold',machines[k][final],p.final[k][final-1],{c:'upgrade',tower,final}))
    }
    const paid = p.build[k]+p.upgrade[k].slice(0,t.level-1).reduce((a,b)=>a+b,0)+(t.final?p.final[k][t.final-1]:0)
    actions.append(button('sell',icon('sell')+'Sell +'+Math.floor(paid*.7),()=>this.act({c:'sell',tower})))
    m.append(actions)
    this.now.crew.forEach((y,yeti)=>{
      const [face,power] = y.head === 'Storm Cloud' ? ['storm','Rain wets the road'] :
        y.eyes === 'Ice Laser' ? ['laser','Chill every fifth shot'] : ['plain','Feed the channel']
      const current = this.now.towers.find(a=>a.yeti?.id===y.id)
      const b = button('crew',icon(face)+power+`<em>${current?.id===tower?'Lift':current?'Move':'Seat'}</em>`,()=>this.act({c:'slot',tower,yeti}))
      b.setAttribute('aria-pressed',String(current?.id===tower))
      m.append(b)
    })
    this.show(at)
  }

  private show(at: Point) {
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
    this.modal.innerHTML = `<div class="result">${icon('logo','Tidepeak')}<div class="framed"><strong>${won?'Well saved!':'Well overrun'}</strong><p>${this.cooled} ${this.cooled===1?'yeti':'yetis'} cooled</p></div></div>`
    this.find('.result .framed').append(button('gold',won?'Play again':'Try again',()=>{
      if (this.root.dispatchEvent(new Event('tidepeak:replay',{bubbles:true,cancelable:true}))) location.reload()
    }))
  }

  close() {
    this.anchor = undefined
    this.menu.hidden = true
    this.menu.onclick = null
    this.menu.replaceChildren()
  }
  destroy() {
    this.observer.disconnect()
    this.root.remove()
  }
}
