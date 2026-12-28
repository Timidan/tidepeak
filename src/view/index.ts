import { Application, Assets, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { WORLD, type GameState, type Pt, type View } from '../shared/seam.ts'
import { loadFx } from './fx/art.ts'
import { effects } from './fx/index.ts'
import { actors, type Parts } from './stage/actors.ts'
import { weather } from './stage/air.ts'
import { streams } from './water/index.ts'

async function realParts(): Promise<Parts> {
  // Resolve only installed modules at build time. The isolated demo supplies its own parts.
  const modules = import.meta.glob(['./yeti/index.ts','./towers/index.ts','./ui/index.ts'])
  const [y,t,u] = await Promise.all(['yeti','towers','ui'].map(async name=>{
    const load = modules['./'+name+'/index.ts']
    if (!load) throw new Error('Missing view part '+name)
    return load()
  }))
  const parts = Object.assign({},y,t,u) as Parts & {loadYetis():Promise<void>;loadTowers():Promise<void>}
  await Promise.all([parts.loadYetis(),parts.loadTowers()])
  return parts
}

export function createView(test?:{parts:Parts; painting?:Texture}):View {
  let draw: View['frame'] | undefined, resize: (()=>void) | undefined, dispose: (()=>void) | undefined
  return {
    async start(host,layout,prices,send) {
      dispose?.()
      const app = new Application()
      const fronts = import.meta.glob('/public/art/levels/*/front.webp',{query:'?url'})
      const front = layout.painting.replace(/ground\.webp$/,'front.webp')
      const [parts,texture,overlay] = await Promise.all([
        test?.parts ?? realParts(), test?.painting ?? Assets.load<Texture>(layout.painting),
        fronts['/public/'+front] && !test?.painting ? Assets.load<Texture>(front) : undefined,
        loadFx(),app.init({preference:'webgl',resolution:Math.min(2,devicePixelRatio),autoDensity:true,
          autoStart:false,backgroundAlpha:0,antialias:false, eventMode:'none'})
      ])
      const canvas = app.canvas as HTMLCanvasElement
      const backdrop = document.createElement('div')
      const position = host.style.position
      if (getComputedStyle(host).position==='static') host.style.position = 'relative'
      backdrop.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#092033;pointer-events:none'
      const blur = document.createElement('div')
      blur.style.cssText = 'position:absolute;inset:-25px;background-size:100% 100%;filter:blur(15px) brightness(.42)'
      blur.style.backgroundImage = 'url("'+layout.painting+'")'
      backdrop.append(blur)
      canvas.style.cssText = 'display:block;position:absolute;inset:0;touch-action:none'
      host.append(backdrop,canvas)
      const world = app.stage.addChild(new Container())
      const ground = world.addChild(new Sprite(texture))
      ground.setSize(WORLD.w,WORLD.h)
      const river = streams(layout), fx = effects(layout,river)
      const people = actors(layout,parts,river,fx.splash), air = weather(layout)
      world.addChild(river.root)
      // Restore the painted platforms on top of the live channel.
      const plates = world.addChild(new Sprite(texture))
      plates.setSize(WORLD.w,WORLD.h)
      const mask = world.addChild(new Graphics())
      for (const p of layout.pads) if (p.kind==='water') {
        mask.ellipse(p.at[0],p.at[1]+12,67,44).fill(0xffffff)
        mask.ellipse(...p.at,66,39).fill(0xffffff)
      }
      plates.mask = mask
      world.addChild(fx.floor,people.root)
      if (overlay) world.addChild(new Sprite(overlay)).setSize(WORLD.w,WORLD.h)
      world.addChild(people.sky,fx.air,air.root)
      const ui = new parts.Ui(host,prices,send)
      const motion = matchMedia('(prefers-reduced-motion: reduce)')
      let state:GameState | undefined, cost = 1/60
      resize = ()=>{
        const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight
        const scale = Math.min(w/WORLD.w,h/WORLD.playH)
        app.renderer.resize(w,h,Math.min(devicePixelRatio,2))
        world.scale.set(scale)
        world.position.set((w-WORLD.w*scale)/2,(h-WORLD.h*scale)/2)
        blur.hidden = world.x<=0 && world.y<=0
      }
      resize()
      const observer = new ResizeObserver(resize)
      observer.observe(host)
      function tap(event:PointerEvent) {
        if (!event.isPrimary || event.button!==0 || !state) return
        const box = canvas.getBoundingClientRect(), s = world.scale.x
        const x = (event.clientX-box.left-world.x)/s, y = (event.clientY-box.top-world.y)/s
        const pt:Pt = [x,y]
        const actions: {d:number; run:()=>void}[] = []
        function offer([a,b]:Pt, r:number, run:()=>void, height=0) {
          const d = Math.hypot(x-a,Math.max(0,y-b,b-height-y))
          if (d<=Math.max(r,24/s)) actions.push({d,run})
        }
        ui.close()
        for (const drop of state.drops) offer([drop.x,drop.y],79,()=>send({c:'pickup',drop:drop.id}),52)
        offer(layout.valve,92,()=>send({c:'valve'}),78)
        for (const side of [0,1] as const) offer(layout.weirs[side],74,()=>send({c:'weir',side}),37)
        for (const [i,p] of layout.pads.entries()) {
          const tower = state.towers.find(t=>t.pad===i)
          const at = {x:world.x+p.at[0]*s,y:world.y+p.at[1]*s}
          offer(p.at,77,()=>tower?ui.openTower(tower,at):ui.openPad(i,p.kind,at),tower?135:0)
        }
        if (x>=0 && x<=WORLD.w) for (const road of river.roads) {
          const hit = road.nearest(x,y)
          offer(road.at(hit.f),78,()=>send({c:'lofi',x,y}))
        }
        actions.sort((a,b)=>a.d-b.d)
        actions[0]?.run()
        fx.ping(pt,!!actions.length)
      }
      canvas.addEventListener('pointerdown',tap)
      draw = (prev,now,events,f,dt)=>{
        state = now
        cost += (Math.min(.12,dt)-cost)*.06
        const low = motion.matches || cost>.024
        const step = motion.matches ? dt*.25 : dt
        river.frame(prev,now,f,step,low)
        people.frame(prev,now,events,f,dt,motion.matches)
        fx.frame(prev,now,f,dt,low,events)
        air.frame(step,low)
        ui.update(now,events)
        app.render()
      }
      dispose = ()=>{
        observer.disconnect()
        canvas.removeEventListener('pointerdown',tap)
        ui.destroy()
        people.destroy()
        river.destroy()
        app.destroy(true,{children:true})
        backdrop.remove()
        host.style.position = position
        draw = resize = dispose = undefined
      }
    },
    frame(...args) { draw?.(...args) },
    resize() { resize?.() },
    destroy() { dispose?.() }
  }
}
export const view:View = createView()
