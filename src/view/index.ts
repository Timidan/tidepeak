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
import { opening } from './stage/opening.ts'
import { ease } from './yeti/spring.ts'
import { weather } from './stage/air.ts'
import { loadDetails } from './stage/levels.ts'
import { plates, rim, streams } from './water/index.ts'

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

/** The round plate under each valve, read off the wide paintings: its middle from the valve's spot, and its half width and height. */
const hubs: Record<string,number[][]> = {
  cork:[[-2,0,70,51]], glass:[[2,1,69,57]], baths:[[-3,2,70,48],[0,2,69,50]], whirl:[[2,5,74,49],[-1,4,72,48]],
  cascade:[[5,7,70,57]], drydock:[[4,3,74,56],[2,7,82,57]], dam:[[0,2,75,48]], cistern:[[0,-5,77,65],[1,3,70,53]],
}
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
      const soft = blur.getContext('2d')!
      if (wide) {
        // Beside the painting on a very wide window: its own scenery mirrored, out of focus.
        blur.width = 720
        blur.height = 135
        soft.filter = 'blur(2.5px)'
        for (const i of [0,1,2]) {
          soft.setTransform(i%2?1:-1,0,0,1,i%2?240:240*(i+1),0)
          soft.drawImage(texture.source.resource,0,0,240,135)
        }
        blur.style.cssText = 'position:absolute;opacity:.62'
      } else {
        blur.width = 24
        blur.height = 48
        soft.drawImage(texture.source.resource,0,0,24,48)
        blur.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:.36'
      }
      backdrop.append(blur)
      canvas.style.cssText = 'display:block;position:absolute;inset:0;touch-action:none'
      host.append(backdrop,canvas)
      const world = app.stage.addChild(new Container())
      const ground = world.addChild(new Sprite(texture))
      ground.setSize(WORLD.w,WORLD.h)
      if(wide)ground.blendMode='none' // The painting is opaque across the entire canvas.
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
      if (wide) {
        // The painting's own stone again, over the stream that runs beneath it.
        const over = (x:number,y:number,w:number,h:number,shape:(g:CanvasRenderingContext2D)=>void)=>{
          const c = document.createElement('canvas'), g = c.getContext('2d')!, k = texture.source.pixelWidth/WORLD.w
          c.width = w*k; c.height = h*k
          g.scale(k,k)
          shape(g)
          g.clip()
          g.drawImage(texture.source.resource,x*k,y*k,w*k,h*k,0,0,w,h)
          const stone = world.addChild(new Sprite(Texture.from(c)))
          stone.position.set(x,y)
          stone.setSize(w,h)
        }
        layout.pads.filter(p=>p.kind==='water').forEach(({at:[x,y]},i)=>{
          const [dx,rx] = plates(layout.id)[i]
          over(x-100,y-62,200,142,g=>{for (const low of [0,9]) g.ellipse(100+dx,66+low,rx,.7*rx,0,0,2*Math.PI)})
        })
        layout.valves.forEach(({at:[x,y]},i)=>{
          const [dx,dy,rx,ry] = hubs[layout.id][i]
          over(x-100,y-80,200,160,g=>{for (const low of [-6,6]) g.ellipse(100+dx,80+dy+low,rx,ry-6,0,0,2*Math.PI)})
        })
        const [x,y] = layout.well, edge = rim(layout.id)
        over(x-150,y-90,130,180,g=>{
          g.moveTo(130,0)
          for (const [dy,dx] of [[-90,edge[0][1]],...edge,[90,edge.at(-1)![1]]]) g.lineTo(150+dx,90+dy)
          g.lineTo(130,180)
        })
      }
      const range = reach(river.roads)
      world.addChild(fx.floor,range.root,people.root)
      if (overlay) world.addChild(new Sprite(overlay)).setSize(WORLD.w,WORLD.h)
      const title=opening(host,layout,river)
      world.addChild(people.sky,fx.air,air.root,title.spray)
      const ui = new parts.Ui(host,layout,prices,send)
      let meeting=0, since=0, duration=0, quake=0
      ui.meet=e=>{
        meeting=e.id
        since=performance.now()
        duration=e.boss?2600:1800
      }
      const scene = app.stage.addChild(new Container()), screens = new Screens(host,scene,prices,send)
      const motion = matchMedia('(prefers-reduced-motion: reduce)')
      let state:GameState | undefined, cost = 1/60, paused = false
      let lightTitle=false
      let width=0, height=0, scale=1, nudge=1, lean=1, focusX=0, focusY=0
      resize = ()=>{
        const w = width = host.clientWidth || innerWidth, h = height = host.clientHeight || innerHeight
        scale = fit(w,h)
        app.renderer.resize(w,h,lightTitle?1:sharp(w,h))
        world.scale.set(scale)
        world.position.set((w-WORLD.w*scale)/2,centerY(w,h)-WORLD.h*scale/2)
        paused = false
        for (const end of ends) {
          end.visible = world.y+12*scale>0
          if (end.visible) end.setSize(WORLD.w,WORLD.playTop+world.y/scale+12)
        }
        blur.hidden = world.x<=0
        if (wide) Object.assign(blur.style,{left:world.x-WORLD.w*scale+'px',top:world.y+'px',width:3*WORLD.w*scale+'px',height:WORLD.h*scale+'px'})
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
        if (state && now.t<state.t) {fx.reset();nudge=lean=1;meeting=quake=0}
        paused = now.shell.paused
        state = now
        if (still) { ui.update(now,events); return }
        if (dt>0) cost += (Math.min(.12,dt/now.shell.speed)-cost)*.06
        // On slow high-DPI desktops keep the dam at one pixel per CSS pixel.
        // Keep the logo and controls at device resolution and restore the fight on exit.
        const light=wide && now.shell.title && (lightTitle || cost>.042) && sharp(width,height)>1
        if (light!==lightTitle) {
          lightTitle=light
          app.renderer.resize(width,height,light?1:sharp(width,height))
        }
        const low = motion.matches || cost>.024
        const around = !now.shell.title && now.shell.screen!=='fight'
        world.visible = !around
        scene.visible = around
        screens.frame(now,events,dt,width,height)
        if (around) { ui.update(now,events); app.render(); return }
        const step = motion.matches ? dt*.25 : dt
        const intro=title.time(now,motion.matches)
        river.frame(prev,now,f,step,intro)
        people.frame(prev,now,events,f,dt,motion.matches,intro)
        title.draw(intro)
        fx.frame(prev,now,f,dt,low,events,people)
        air.frame(step,low,now.shell.title && !motion.matches,unit((intro-1.09)*1.7))
        const time=performance.now()
        for(const e of events){
          if(e.e==='boss')quake=time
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
        const r=motion.matches||!quake?1:unit((time-quake)/590)
        const kick=16*Math.sin(r*32)*(1-r)**2+9*Math.sin(Math.PI*Math.sqrt(nudge))*(1-nudge)
        let zoom=.024*Math.sin(Math.PI*lean)**2
        if(meeting){
          const u=unit((time-since)/duration)
          const actor=people.walking.get(meeting)
          if(actor && !motion.matches){
            focusX=Math.max(0,Math.min(WORLD.w,actor.node.x))
            focusY=Math.max(0,Math.min(WORLD.h,actor.node.y-90))
            zoom=.11*ease(u/.32)*ease((1-u)/.48)
            people.greet(actor,u)
          }
          if(!actor || u===1)meeting=0
        }
        if(intro<2.46){
          const pull=ease((intro-1.03)/1.43)
          zoom=(wide?2.42:1.34)*(1-pull)
          focusX=wide?WORLD.w-200:411
          focusY=wide?WORLD.h*.47:0
        }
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
        title.finish()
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
