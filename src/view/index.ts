import { reach } from './fx/reach.ts'
import { Application, Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import { WORLD, type GameState, type Layout, type Pt, type View } from '../shared/seam.ts'
import { loadFx } from './fx/art.ts'
import { effects } from './fx/index.ts'
import { actors, type Parts } from './stage/actors.ts'
import { centerY } from './stage/path.ts'
import { weather } from './stage/air.ts'
import { loadDetails } from './stage/levels.ts'
import { streams } from './water/index.ts'

import { loadYetis, makeCaptain, makeVolcanic, makeYeti } from './yeti/index.ts'
import { loadTowers, makeProps, makeTower } from './towers/index.ts'
import { Ui } from './ui/index.ts'
import { Screens } from './ui/screens/index.ts'

async function realParts(): Promise<Parts> {
  await Promise.all([loadYetis(),loadTowers()])
  // Reuse prefiltered levels when a large walker shrinks to crew or tub size.
  for (const path of ['art/yeti/parts.webp','art/towers/parts.webp']) {
    const atlas = Assets.get<Texture>(path)
    if (atlas) atlas.source.autoGenerateMipmaps = true
  }
  return {makeCaptain,makeVolcanic,makeYeti,makeProps,makeTower:t=>makeTower(t,true),Ui}
}

const fronts = import.meta.glob('/public/art/levels/*/front.webp',{query:'?url'})
const pictures = (layout:Layout) => {
  const front = layout.painting.replace(/ground\.webp$/,'front.webp')
  return [Assets.load<Texture>(layout.painting),fronts['/public/'+front] ? Assets.load<Texture>(front) : undefined,loadDetails(layout.id)] as const
}

function createView():View {
  let draw: View['frame'] | undefined, resize: (()=>void) | undefined, dispose: (()=>void) | undefined
  return {
    async start(host,layout,prices,send) {
      dispose?.()
      const app = new Application()
      const [parts,flow,texture,overlay] = await Promise.all([
        realParts(),Assets.load<Texture>('art/fx/flow.webp'),...pictures(layout),loadFx(),app.init({preference:'webgl',resolution:Math.min(2,devicePixelRatio),autoDensity:true,
          autoStart:false,backgroundAlpha:0,antialias:false, eventMode:'none'})
      ])
      const canvas = app.canvas as HTMLCanvasElement
      texture.source.autoGenerateMipmaps = true
      const backdrop = document.createElement('div')
      const position = host.style.position
      if (getComputedStyle(host).position==='static') host.style.position = 'relative'
      backdrop.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#092033;pointer-events:none'
      const blur = document.createElement('canvas')
      blur.width = 24
      blur.height = 48
      blur.getContext('2d')!.drawImage(texture.source.resource,0,0,24,48)
      blur.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:.36'
      backdrop.append(blur)
      canvas.style.cssText = 'display:block;position:absolute;inset:0;touch-action:none'
      host.append(backdrop,canvas)
      const world = app.stage.addChild(new Container())
      const ground = world.addChild(new Sprite(texture))
      ground.setSize(WORLD.w,WORLD.h)
      // Only stretch the outer paint on screens taller than the full canvas.
      // All scenery and touch targets inside the play area keep their scale.
      const ends = [0,1].map(bottom=>{
        const h = texture.height*WORLD.playTop/WORLD.h
        const frame = new Rectangle(0,bottom*(texture.height-h),texture.width,h)
        const edge = world.addChild(new Sprite(new Texture({source:texture.source,frame})))
        edge.anchor.y = 1-bottom
        edge.y = bottom ? WORLD.playTop+WORLD.playH : WORLD.playTop
        return edge
      })
      const river = streams(layout,flow), fx = effects(layout,river)
      const people = actors(layout,parts,river,fx.splash), air = weather(layout)
      world.addChild(river.root)
      const range = reach(river.roads)
      world.addChild(fx.floor,range.root,people.root)
      if (overlay) world.addChild(new Sprite(overlay)).setSize(WORLD.w,WORLD.h)
      world.addChild(people.sky,fx.air,air.root,people.portrait)
      const ui = new parts.Ui(host,layout,prices,send)
      const scene = app.stage.addChild(new Container()), screens = new Screens(host,scene,prices,send)
      const motion = matchMedia('(prefers-reduced-motion: reduce)')
      let state:GameState | undefined, cost = 1/60, paused = false
      resize = ()=>{
        const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight
        const scale = Math.min(w/WORLD.w,h/WORLD.playH)
        app.renderer.resize(w,h,Math.min(devicePixelRatio,2))
        world.scale.set(scale)
        world.position.set((w-WORLD.w*scale)/2,centerY(w,h)-WORLD.h*scale/2)
        people.portrait.y = Math.max(295,(122-world.y)/scale)
        paused = false
        for (const end of ends) {
          end.visible = world.y>0
          if (end.visible) end.setSize(WORLD.w,WORLD.playTop+world.y/scale)
        }
        blur.hidden = world.x<=0
        canvas.style.clipPath = world.x>0 ? 'inset(0 '+world.x+'px)' : 'none'
      }
      resize()
      const observer = new ResizeObserver(resize)
      observer.observe(host)
      function tap(event:PointerEvent) {
        if (!event.isPrimary || event.button!==0 || !state || state.shell.paused || state.shell.watching || state.shell.title || state.shell.screen!=='fight' || (state.phase!=='calm' && state.phase!=='wave')) return
        const box = canvas.getBoundingClientRect(), s = world.scale.x
        const x = (event.clientX-box.left-world.x)/s, y = (event.clientY-box.top-world.y)/s+world.pivot.y
        const pt:Pt = [x,y]
        const actions: {d:number; run:()=>void}[] = []
        function offer([a,b]:Pt, r:number, run:()=>void, height=0) {
          const d = Math.hypot(x-a,Math.max(0,y-b,b-height-y))
          if (d<=Math.max(r,24/s)) actions.push({d,run})
        }
        const open = ui.close() // a tap that puts a menu away does nothing else, unless it picks another machine
        for (const drop of state.drops) {
          const flask=people.drops.get(drop.id)
          offer([flask?.x??drop.x,flask?.y??drop.y],79,()=>send({c:'pickup',drop:drop.id}),52)
        }
        if (!open) for (const [valve,{at}] of layout.valves.entries()) offer(at,92,()=>send({c:'valve',valve}),78)
        if (!open) for (const [weir,{at}] of layout.weirs.entries()) offer(at,74,()=>send({c:'weir',weir}),37)
        for (const [i,p] of layout.pads.entries()) {
          const tower = state.towers.find(t=>t.pad===i)
          const at = {x:world.x+p.at[0]*s,y:world.y+p.at[1]*s}
          // A frozen machine and a vault worth emptying want the tap itself; everything else opens its menu.
          const direct = tower && (tower.iced>0 || (tower.kind==='vault' && tower.store>=.5 && state.phase==='wave'))
          if (!state.twist || state.twist.k!=='dam' || !state.twist.smashed.includes(i))
            offer(p.at,77,()=>direct?send({c:'tapTower',tower:tower.id}):tower?ui.openTower(tower,at):ui.openPad(i,p.kind,at),tower?135:0)
        }
        const reach = state.twist.k==='glass' ? 84 : state.twist.k==='whirl' ? 150 : state.twist.k==='cascade' ? 120 : 0
        if (reach && !open) for (const [spot,at] of layout.spots.entries()) offer(at,reach,()=>send({c:'twist',spot}))
        if (!open && x>=0 && x<=WORLD.w) for (const road of river.roads) {
          const hit = road.nearest(x,y)
          offer(road.at(hit.f),78,()=>send({c:'move',x,y}))
        }
        actions.sort((a,b)=>a.d-b.d)
        actions[0]?.run()
        fx.ping(pt,!!actions.length)
      }
      canvas.addEventListener('pointerdown',tap)
      draw = (prev,now,events,f,dt)=>{
        const still = paused && now.shell.paused
        if (state && now.t<state.t) fx.reset()
        paused = now.shell.paused
        state = now
        if (still) { ui.update(now,events); return }
        if (dt>0) cost += (Math.min(.12,dt/now.shell.speed)-cost)*.06
        const low = motion.matches || cost>.024
        const around = !now.shell.title && now.shell.screen!=='fight'
        world.visible = !around
        scene.visible = around
        screens.frame(now,events,dt,host.clientWidth||innerWidth,host.clientHeight||innerHeight)
        if (around) { ui.update(now,events); app.render(); return }
        const step = motion.matches ? dt*.25 : dt
        river.frame(prev,now,f,step)
        people.frame(prev,now,events,f,dt,motion.matches)
        fx.frame(prev,now,f,dt,low,events,people)
        air.frame(step,low)
        ui.update(now,events)
        range.frame(ui.reach,dt,motion.matches)
        app.render()
      }
      dispose = ()=>{
        observer.disconnect()
        canvas.removeEventListener('pointerdown',tap)
        ui.destroy()
        screens.destroy()
        people.destroy()
        range.destroy()
        river.destroy()
        app.destroy(true,{children:true})
        backdrop.remove()
        host.style.position = position
        draw = resize = dispose = undefined
      }
    },
    frame(prev,now,events,blend,dt) { draw?.(prev,now,events,blend,dt) },
    warm(layout) { return Promise.all(pictures(layout)).catch(()=>{}) },
    resize() { resize?.() },
    destroy() { dispose?.() }
  }
}
export const view:View = createView()
