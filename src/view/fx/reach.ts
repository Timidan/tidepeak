import { Container, Sprite, Texture } from 'pixi.js'
import { GROUND } from '../../shared/seam.ts'
import { mark } from './art.ts'
import type { UiPart } from '../parts.ts'
import { mix, unit, type path } from '../stage/path.ts'

// A shallow runnel with a dark wet lip and scraps of ice on the inside bank.
function runnel() {
  const c=document.createElement('canvas')
  c.width=c.height=800
  const g=c.getContext('2d')!
  g.translate(400,400)
  g.lineCap='round'
  function line(r:number,width:number,ink:string,start=0,end=2*Math.PI) {
    g.beginPath()
    for(let a=start;a<=end+.005;a+=.005){
      const d=r+1.4*Math.sin(19*a)+.9*Math.sin(43*a)+.6*Math.cos(87*a)
      g.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    g.strokeStyle=ink
    g.lineWidth=width
    g.stroke()
  }
  line(374,25,'#072433ae')
  line(376,14,'#079ba9')
  line(379,7,'#adfff5')
  for(let i=0;i<31;i++){
    const a=i*.203+.06*Math.sin(13*i)
    line(366+4*Math.cos(i*5),3+2*Math.sin(i*7),'#66e2db',a,a+.09+.05*Math.sin(i))
    line(377,6,'#fffde2',a,a+.04+.03*Math.cos(i*2))
  }
  const texture=Texture.from(c)
  texture.source.autoGenerateMipmaps=true
  return texture
}

export function reach(roads:ReturnType<typeof path>[]) {
  const root=new Container(), rim=new Sprite(runnel())
  rim.anchor.set(.5)
  // The wet sheen follows the actual stair treads, including the other side of a switchback.
  const steps=roads.flatMap(road=>Array.from({length:Math.ceil(road.length/37)},(_,i)=>{
    const [x,y]=road.at(i*37/road.length)
    const s=root.addChild(mark('glow',94+8*Math.sin(i*11),63))
    s.position.set(x,y)
    s.tint=0x17e2eb
    return s
  }))
  root.addChild(rim)
  let x=0,y=0,r=0,tx=0,ty=0,tr=0,ax=0,ay=0,ar=0,time=1
  function frame(at:UiPart['reach'],dt:number,reduce:boolean){
    if((at?.r??0)!==tr || at && (at.x!==tx||at.y!==ty)){
      tx=at?.x??x; ty=at?.y??y; tr=at?.r??0
      ax=r?x:tx; ay=r?y:ty; ar=r; time=0
    }
    if(time===1)return
    time=reduce?1:unit(time+dt/(tr?.2:.14))
    const u=time*time*(3-2*time)
    x=mix(ax,tx,u); y=mix(ay,ty,u)
    r=mix(ar,tr,!ar?1-(1-time)**3:!tr?time*time:u)
    root.visible=r>0
    if(!r)return
    rim.position.set(x,y)
    rim.scale.set(r/379,r/379*GROUND)
    for(const s of steps) s.alpha=.48*unit((r-Math.hypot(x-s.x,(y-s.y)/GROUND))/30)
  }
  root.visible=false
  return {root,frame,texture:rim.texture,destroy:()=>rim.texture.destroy(true)}
}
