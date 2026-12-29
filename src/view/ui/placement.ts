import { CELLS, type Command, type GameState, type Layout, type Pt, type SupplyKind, type TrapKind } from '../../shared/seam.ts'
import { SUPPLIES, TOWERS, TRAPS } from '../../shared/names.ts'
import { centerY, path } from '../stage/path.ts'
import { WORLD, far, fit } from '../stage/wide.ts'

export type Item = SupplyKind | TrapKind
export const supply = (kind:Item):kind is SupplyKind=>kind in SUPPLIES
export const itemName = (kind:Item)=>supply(kind)?SUPPLIES[kind]:TRAPS[kind]
const free = (s:GameState,bed:number)=>!s.portable.some(p=>p.bed===bed)
const originals = (s:GameState)=>s.towers.filter(t=>!t.copy&&!t.iced)

export function available(kind:Item,s:GameState,layout:Layout) {
  if (!supply(kind)) return s.traps.length<8
  if (kind==='portableWeir') return layout.channels.some((_,bed)=>free(s,bed))
  if (kind==='glacierMirror') return originals(s).length>0
  if (kind==='chilledLadle') return s.captain.pop<1 && s.captain.act!=='pop'
  if (kind==='bathMat') return s.helpers.some(h=>h.tower && h.health<1)
  return true
}

// The ink and the hit map come from the same valid points. A touch picks
// the closest one, a keyboard user can step along the chalk marks.
export function placement(m:HTMLElement,kind:Item,s:GameState,layout:Layout,send:(c:Command)=>void,cancel:()=>void) {
  const w=m.clientWidth,h=m.clientHeight,scale=fit(w,h)
  const channel=kind==='portableWeir'||kind==='iceGrate'
  const single=kind==='corkPlug'||kind==='glacierMirror'
  const where=kind==='corkPlug'?(layout.id==='dam'?'crack':'vent'):kind==='glacierMirror'?'machine':channel?'channel':'road'
  const points:{x:number;y:number;cmd:Command}[]=[]
  let marks='', stroke='',last:Pt|undefined
  function point([a,b]:Pt,cmd:Command,label:string) {
    const x=w/2+(a-WORLD.w/2)*scale,y=centerY(w,h)+(b-WORLD.h/2)*scale
    const spot={x,y,cmd}
    points.push(spot)
    if (single) marks+=`<ellipse cx="${x}" cy="${y}" rx="25" ry="14"/>`
    else stroke+=(last?'L':'M')+x+' '+y
    if (!last || Math.hypot(x-last[0],y-last[1])>=48) {
      last=[x,y]
      if (x<20 || x>w-20 || y<24 || y>h-58) return
      const b=document.createElement('button')
      b.className='target'
      b.style.cssText=`left:${x}px;top:${y}px`
      b.setAttribute('aria-label',itemName(kind)[0]+' · '+label)
      b.onclick=e=>{if (!e.detail) { e.stopPropagation(); send(cmd) }}
      m.append(b)
    }
  }
  if (kind==='glacierMirror') for (const t of originals(s)) {
    last=undefined
    point([t.x,t.y-30],{c:'supply',kind,tower:t.id},TOWERS[t.kind].name)
  }
  else if (kind==='corkPlug') layout.spots.forEach(([x,y],i)=>{
    last=undefined
    point([x,y],{c:'supply',kind,x,y},where+' '+(i+1))
  })
  else (channel?layout.channels:layout.roads).forEach((line,bed)=>{
    if (kind==='portableWeir'&&!free(s,bed)) return
    const route=path(line), count=channel?CELLS:Math.ceil(route.length/12)
    last=undefined
    for (let at=0;at<count;at++) {
      const f=channel?(at+.5)/count:at/count
      if (kind==='portableWeir' && (at<3||at>=CELLS-2)) continue
      if (kind==='iceGrate' && (at<2||at>=CELLS-1)) continue
      if (!channel && kind!=='bucketBrigade' && (f<.04||f>.93)) continue
      const [x,y]=route.at(f)
      if (!supply(kind)&&s.traps.some(t=>far(t.x-x,t.y-y)<105)) {last=undefined;continue}
      const cmd:Command=kind==='portableWeir'?{c:'supply',kind,bed,at}:supply(kind)?{c:'supply',kind,x,y}:{c:'trap',kind,x,y}
      point([x,y],cmd,`${where} ${bed+1}, ${Math.round(f*100)}%`)
    }
  })
  const ink=single?marks:`<path d="${stroke}"/>`
  m.insertAdjacentHTML('afterbegin',`<svg aria-hidden="true" class="${channel?'rope':'chalk'}"><g>${ink}</g>${ink}</svg>`)
  m.onclick=e=>{
    if (e.target!==m && !(e.target as Element).classList.contains("target")) return
    const box=m.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top
    let best=single?35:26, selected:Command|undefined
    for (const p of points) {
      const d=Math.hypot(x-p.x,y-p.y)
      if (d<best) {best=d;selected=p.cmd}
    }
    if (selected) send(selected)
    else if (WORLD.wide) cancel()
  }
  return 'Tap a '+where
}
