import { Application, Assets, Container, Rectangle, RenderTexture, Sprite, Texture } from 'pixi.js'
import { type GameState, type Layout, type Pt, type View } from '../shared/seam.ts'
import { nth } from '../shared/book.ts'
import { loadFx, textures } from './fx/art.ts'
import { reach } from './fx/reach.ts'
import { effectsArt } from './towers/fx.ts'
import { effects } from './fx/index.ts'
import { actors, type Parts } from './stage/actors.ts'
import { centerY, unit } from './stage/path.ts'
import { WORLD, fit, lay, roomy, upright, wideEvent, wideLayout, wideState } from './stage/wide.ts'
import { weather } from './stage/air.ts'
import { loadDetails } from './stage/levels.ts'
import { plates, streams } from './water/index.ts'

import { loadClimbers, loadYetis, makeCaptain, makeVolcanic, makeYeti } from './yeti/index.ts'
import { loadLater, loadTowers, makeProps, makeTower } from './towers/index.ts'
import { dailyPrint, keepDaily, paint } from './postcard.ts'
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

// The dams that have been painted lying on their side.
const wides = import.meta.glob('/public/art/levels/*/wide.webp',{query:'?url'})
const lying = (layout:Layout)=>roomy(innerWidth,innerHeight) && '/public/'+layout.painting.replace('ground.','wide.') in wides

// A phone's picture is small enough for every pixel it has. A big window stops at about two and a half million, so the game keeps its pace.
const sharp = (w:number,h:number)=>Math.min(2,devicePixelRatio,WORLD.wide?Math.max(1,Math.sqrt(2.5e6/(w*h))):2)

const fronts = import.meta.glob('/public/art/levels/*/*front.webp',{query:'?url'})
const pictures = (layout:Layout) => {
  const front = layout.painting.replace('ground.','front.').replace('wide.','wide-front.')
  return [Assets.load<Texture>(layout.painting),fronts['/public/'+front] ? Assets.load<Texture>(front) : undefined,loadDetails(layout.id)] as const
}

let later:Promise<unknown>|undefined

function createView():View {
  let print:Promise<Blob>|undefined, capture:()=>Promise<Blob>
  let ready:((source:Texture['source'])=>void)|undefined, draw: View['frame'] | undefined, resize: (()=>void) | undefined, dispose: (()=>void) | undefined
  let shown:Layout|undefined
  return {
    async start(host,layout,prices,send) {
      dispose?.()
      shown = layout
      print=undefined
      const wide = lying(layout)
      lay(wide)
      host.classList.toggle('wide',wide)
      if (wide) {
        const rules = send
        send = c=>rules(upright(c))
        layout = wideLayout(layout)
      }
      const app = new Application()
      const [parts,flow,texture,overlay,details] = await Promise.all([
        realParts(),Assets.load<Texture>('art/fx/flow.webp'),...pictures(layout),loadFx(),app.init({preference:'webgl',resolution:sharp(innerWidth,innerHeight),autoDensity:true,
          autoStart:false,backgroundAlpha:wide?1:0,antialias:false, eventMode:'none'})
      ])
      const canvas = app.canvas as HTMLCanvasElement
      texture.source.autoGenerateMipmaps = true
      const backdrop = document.createElement('div')
      backdrop.className = 'range '+layout.id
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
      const ends = (wide?[]:[0,1]).map(bottom=>{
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
      if (wide) layout.pads.filter(p=>p.kind==='water').forEach(({at:[x,y]},i)=>{
        // The plate's own paint again, over the stream that runs beneath it.
        const [dx,rx] = plates(layout.id)[i]
        const c = document.createElement('canvas'), g = c.getContext('2d')!, k = texture.source.pixelWidth/WORLD.w
        c.width = 200*k; c.height = 142*k
        g.scale(k,k)
        for (const low of [0,9]) g.ellipse(100+dx,66+low,rx,.7*rx,0,0,2*Math.PI)
        g.clip()
        g.drawImage(texture.source.resource,(x-100)*k,(y-62)*k,200*k,142*k,0,0,200,142)
        const plate = world.addChild(new Sprite(Texture.from(c)))
        plate.position.set(x-100,y-62)
        plate.setSize(200,142)
      })
      const range = reach(river.roads)
      world.addChild(fx.floor,range.root,people.root)
      if (overlay) world.addChild(new Sprite(overlay)).setSize(WORLD.w,WORLD.h)
      world.addChild(people.sky,fx.air,air.root,people.portrait)
      const ui = new parts.Ui(host,layout,prices,send)
      const scene = app.stage.addChild(new Container()), screens = new Screens(host,scene,prices,send)
      const motion = matchMedia('(prefers-reduced-motion: reduce)')
      let state:GameState | undefined, cost = 1/60, paused = false
      let width=0, height=0, scale=1, nudge=1, lean=1, focusX=0, focusY=0
      resize = ()=>{
        const w = width = host.clientWidth || innerWidth, h = height = host.clientHeight || innerHeight
        scale = fit(w,h)
        app.renderer.resize(w,h,sharp(w,h))
        world.scale.set(scale)
        world.position.set((w-WORLD.w*scale)/2,centerY(w,h)-WORLD.h*scale/2)
        people.portrait.y = Math.max(295,(122-world.y)/scale)
        paused = false
        for (const end of ends) {
          end.visible = world.y+12*scale>0
          if (end.visible) end.setSize(WORLD.w,WORLD.playTop+world.y/scale+12)
        }
        blur.hidden = world.x<=0
        canvas.style.clipPath = world.x>0 ? 'inset(0 '+world.x+'px)' : 'none'
      }
      resize()
      // Decoding sheets alone leaves the first use to upload and generate mipmaps.
      // Prepare the fight batches and the hot walker's curved steam under the cover.
      const sheets=[texture,overlay,flow,range.texture,...Object.values(details),
        ...Object.values(textures),...Object.values(effectsArt)]
      for(const name of ['yeti/parts','yeti/bosses','yeti/climbers','yeti/crew','towers/parts','towers/cast','towers/second','towers/village']){
        if(Assets.cache.has('art/'+name+'.webp'))sheets.push(Assets.get<Texture>('art/'+name+'.webp'))
      }
      const sources=new Set(sheets.map(t=>t?.source))
      for(const source of sources)if(source)app.renderer.texture.initSource(source)
      ready=source=>app.renderer.texture.initSource(source)
      const first=makeYeti(nth(0),'walker')
      first.pose('walk',1)
      first.tick(1/60,64)
      const sample=RenderTexture.create({width:2,height:2})
      app.renderer.render({container:first.root,target:sample})
      sample.destroy(true)
      first.destroy()
      const observer = new ResizeObserver(resize)
      observer.observe(host)
      const live = ({shell,phase}:GameState)=>!shell.paused && !shell.watching && !shell.title && shell.screen==='fight' && (phase==='calm' || phase==='wave')
      type Under = {pad?:number; tower?:number}
      /** What is under the pointer, the nearest first. */
      function under(event:PointerEvent, open:boolean) {
        const actions: {d:number; run:()=>void; what?:Under}[] = []
        const pt:Pt = [0,0]
        if (!event.isPrimary || !state || !live(state)) return {actions,pt}
        const box = canvas.getBoundingClientRect(), s = world.scale.x
        const x = (event.clientX-box.left-world.x)/s+world.pivot.x, y = (event.clientY-box.top-world.y)/s+world.pivot.y
        pt[0] = x; pt[1] = y
        function offer([a,b]:Pt, r:number, run:()=>void, height=0, what?:Under) {
          const d = Math.hypot(x-a,Math.max(0,y-b,b-height-y))
          if (d<=Math.max(r,24/s)) actions.push({d,run,what})
        }
        for (const drop of state.drops) {
          const flask=people.drops.get(drop.id)
          offer([flask?.x??drop.x,flask?.y??drop.y],79,()=>send({c:'pickup',drop:drop.id}),52)
        }
        if (!open) for (const [valve,{at}] of layout.valves.entries()) offer(at,92,()=>send({c:'valve',valve}),78)
        if (!open) for (const [weir,{at}] of layout.weirs.entries()) offer(at,74,()=>send({c:'weir',weir}),37)
        for (const [i,p] of layout.pads.entries()) {
          const tower = state.towers.find(t=>t.pad===i)
          const at = {x:world.x+(p.at[0]-world.pivot.x)*s,y:world.y+(p.at[1]-world.pivot.y)*s}
          // A frozen machine and a vault worth emptying want the tap itself; everything else opens its menu.
          const direct = tower && (tower.iced>0 || (tower.kind==='vault' && tower.store>=.5 && state.phase==='wave'))
          if (!state.twist || state.twist.k!=='dam' || !state.twist.smashed.includes(i))
            offer(p.at,77,()=>direct?send({c:'tapTower',tower:tower.id}):tower?ui.openTower(tower,at):ui.openPad(i,p.kind,at),tower?135:0,tower?{tower:tower.id}:{pad:i})
        }
        const reach = state.twist.k==='glass' ? 84 : state.twist.k==='whirl' ? 150 : state.twist.k==='cascade' ? 120 : 0
        if (reach && !open) for (const [spot,at] of layout.spots.entries()) offer(at,reach,()=>send({c:'twist',spot}))
        if (!open && x>=0 && x<=WORLD.w) for (const road of river.roads) {
          const hit = road.nearest(x,y)
          offer(road.at(hit.f),78,()=>send({c:'move',x,y}))
        }
        actions.sort((a,b)=>a.d-b.d)
        return {actions,pt}
      }
      function tap(event:PointerEvent) {
        if (!event.isPrimary || event.button!==0 || !state || !live(state)) return
        const {actions,pt} = under(event,ui.close()) // a tap that puts a menu away does nothing else, unless it picks another machine
        actions[0]?.run()
        fx.ping(pt,!!actions.length)
      }
      let over = ''
      function hover(event:PointerEvent) {
        if (event.pointerType!=='mouse') return
        const {actions:[first]} = event.type==='pointerleave' ? {actions:[]} : under(event,false)
        canvas.style.cursor = first?.what || first?.d<40 ? 'pointer' : ''
        const now = JSON.stringify(first?.what ?? null)
        if (now!==over) { over = now; ui.hover?.(first?.what ?? null) }
      }
      canvas.addEventListener('pointerdown',tap)
      canvas.addEventListener('pointermove',hover)
      canvas.addEventListener('pointerleave',hover)
      let ended=0
      const dailyBest=(s:GameState)=>s.shell.mode==='daily' && s.score===s.shell.save.daily?.score
      capture=()=>{
        const now=state!
        const card=paint(app,world,now)
        if(dailyBest(now))keepDaily(now,card)
        return card
      }
      draw = (prev,now,events,f,dt)=>{
        const still = paused && now.shell.paused
        if (state && now.t<state.t) {fx.reset();nudge=lean=1}
        paused = now.shell.paused
        state = now
        if (still) { ui.update(now,events); return }
        if (dt>0) cost += (Math.min(.12,dt/now.shell.speed)-cost)*.06
        const low = motion.matches || cost>.024
        const around = !now.shell.title && now.shell.screen!=='fight'
        world.visible = !around
        scene.visible = around
        screens.frame(now,events,dt,width,height)
        if (around) { ui.update(now,events); app.render(); return }
        const step = motion.matches ? dt*.25 : dt
        river.frame(prev,now,f,step)
        people.frame(prev,now,events,f,dt,motion.matches)
        fx.frame(prev,now,f,dt,low,events,people)
        air.frame(step,low)
        for(const e of events){
          if(e.e==='boss'||e.e==='cork'||(e.e==='burst' && e.volume>=38))nudge=0
          if(e.e==='cooled' && e.enemy.boss){
            focusX=Math.max(0,Math.min(WORLD.w,e.enemy.x))
            focusY=e.enemy.y-110
            lean=0
          }
        }
        if(motion.matches)nudge=lean=1
        nudge=unit(nudge+dt/.23)
        lean=unit(lean+dt/.42)
        const kick=9*Math.sin(Math.PI*Math.sqrt(nudge))*(1-nudge)
        const zoom=.024*Math.sin(Math.PI*lean)**2
        world.scale.set(scale*(1+zoom))
        world.pivot.set(focusX*zoom/(1+zoom),(focusY*zoom-kick)/(1+zoom))
        ui.update(now,events)
        range.frame(ui.reach,dt,motion.matches)
        app.render()
        if(now.phase!=='won'&&now.phase!=='lost'){
          ended=0
          print=undefined
        }else if(!now.shell.title && !print && dailyBest(now)){
          ended||=performance.now()
          if(performance.now()-ended>=(now.shell.watching?0:650))print=capture()
        }
      }
      dispose = ()=>{
        observer.disconnect()
        canvas.removeEventListener('pointerdown',tap)
        canvas.removeEventListener('pointermove',hover)
        canvas.removeEventListener('pointerleave',hover)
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
    frame(prev,now,events,blend,dt) {
      if (WORLD.wide) { prev=wideState(prev); now=wideState(now,prev); events=events.map(wideEvent) }
      draw?.(prev,now,events,blend,dt)
    },
    postcard: now=>now.shell.screen==='fight'?(print??=capture()):dailyPrint(now),
    rest: () => later ??= Promise.all([loadClimbers(),loadLater()]).then(()=>{
      for(const name of ['yeti/bosses','yeti/climbers','towers/second','towers/village'])ready?.(Assets.get<Texture>('art/'+name+'.webp').source)
    }).catch(error=>{later=undefined; throw error}),
    warm(layout) { return Promise.all(pictures(lying(layout)?wideLayout(layout):layout)).catch(()=>{}) },
    resize() { resize?.() },
    turned: () => !!shown && lying(shown)!==WORLD.wide,
    destroy() { dispose?.() }
  }
}
export const view:View = createView()
