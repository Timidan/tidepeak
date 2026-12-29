import { Container } from 'pixi.js'
import type { GameState, Layout, Pt } from '../../shared/seam.ts'
import { brush } from '../fx/art.ts'
import type { streams } from '../water/index.ts'
import { pulse } from '../yeti/spring.ts'
import { unit } from './path.ts'
import { WORLD } from './wide.ts'

// The cover, camera and hanging signs all use wall time, independent of game speed.
export function opening(host:HTMLElement, layout:Layout, river:ReturnType<typeof streams>) {
  const spray=new Container({visible:false}), put=brush(spray,54)
  const [x,y]=layout.well, point:Pt=[0,0]
  let start=-1, finished=false
  function finish(e?:Event) {
    if (e instanceof PointerEvent && e.target instanceof Element) {
      // The sign can be caught in mid-swing. Keep its click when it settles.
      e.target.closest('button')?.setPointerCapture(e.pointerId)
    }
    finished=true
    host.classList.remove('opening')
    spray.visible=false
    window.removeEventListener('keydown',finish,true)
    window.removeEventListener('pointerdown',finish,true)
  }
  function time(s:GameState,reduce:boolean) {
    if (finished) return 5
    if (start<0) {
      let skip=reduce || layout.id!=='cork' || location.search || location.hash || s.shell.rival || s.shell.watching
      try {
        skip ||= !!sessionStorage.getItem('tidepeak.opening')
        sessionStorage.setItem('tidepeak.opening','1')
      } catch { /* storage disabled */ }
      if (skip) {finish();return 5}
      start=performance.now()+305
      host.classList.add('opening')
      window.addEventListener('keydown',finish,true)
      window.addEventListener('pointerdown',finish,true)
    }
    const t=Math.max(0,(performance.now()-start)/1000)
    if (!s.shell.title || t>=4.15 || reduce) {finish();return 5}
    return t
  }
  function draw(t:number) {
    spray.visible=t>.68 && t<3.38
    if(!spray.visible)return
    const jet=pulse(t,.84,1.13,1.3,1.95)
    if(jet) {
      put('geyser',x,y-181*jet,400*jet,459*jet,-.1)
      put('splash',x,y-85*jet,368*jet,246*jet)
    }
    for(let i=0;i<16;i++){
      const u=unit((t-.69-.018*i)/(.53+.017*i))
      if(!u||u===1)continue
      const d=i%2?1:-1, width=24+i%4*9
      put(i<4?'snow':'ice',x+d*(26+u*(119+i*10)),y-52+117*u-(105+16*(i%6))*4*u*(1-u),width,width*.82,d*u*5,1-u**4)
    }
    for(let i=0;i<river.pieces.length;i++){
      const trunk=i===layout.channels.length
      const f=trunk?(t-.88)/.38:(t-1.26)/1.11
      if(f<=0||f>=1)continue
      const route=river.pieces[i].route
      const [a,b]=route.at(f,point), [c,d]=route.at(f+.02,point)
      put('crest',a,b-13,134,122,Math.atan2(d-b,c-a))
      put('splash',a,b-28,139,111)
    }
    // The last wave leaves the channel and breaks in front of the camera.
    for(let i=0;i<(WORLD.wide?9:5);i++){
      const u=unit((t-2.23-i*.027)/.87)
      if(!u||u===1)continue
      const h=4*u*(1-u), w=WORLD.w
      const a=w*(i+.1)/(WORLD.wide?8:4), b=WORLD.h*(1.08-h*(.51+.18*Math.cos(i*8)))
      put('splash',a,b,w*(WORLD.wide?.5:1.24)*h,WORLD.h*(WORLD.wide?.87:.53)*h,(i-4)*.085)
      put('drop',a-77,b-WORLD.h*.46*h,67*h,123*h,.35*(i-3))
      put('drop',a+58,b-WORLD.h*.55*h,39*h,74*h,.6*Math.sin(i))
    }
    put.end()
  }
  return {time,draw,spray,finish}
}
