import type { Body, Dress, Now, Sheet } from './dress.ts'
import sheet from './ones.json' with { type:'json' }

type Layer = (typeof sheet.cast)['Frozen Yeti']['layers'][number]
interface Look extends Dress {
  fur:number; face:string; mouth:string; eyes:string
  layers:Layer[]
}
const cast:Record<string,Look> = sheet.cast
export const ones:Sheet = {url:'art/yeti/ones.webp',rect:sheet.rect}
export const lookOf = (one?:string) => one ? cast[one] : undefined

// Pieces are inked at twice world size. The crop origin is relative to the
// suspension point, so a swinging object keeps its hook on the supporting bone.
export function fit(look:Look,b:Body) {
  const sockets:Record<string,Body['head'][]> = {
    head:[b.head], skull:[b.joints.skull], torso:[b.torso], back:[b.behind], front:[b.figure], base:[b.behind],
    upper:b.joints.arms.map(a=>a.upper), lower:b.joints.arms.map(a=>a.lower),
    leg:b.joints.legs.map(a=>a.thigh)
  }
  const move:((n:Now)=>void)[]=[]
  for(const {joint,key,x,y,left,top,motion} of look.layers) for(const parent of sockets[joint]) {
    const [,,w,h]=ones.rect[key]
    const s=b.sprite(parent,key,w/2,h/2,x,y)
    s.anchor.set(-2*left/w,-2*top/h)
    const followsChest=joint==='back'||joint==='front'
    if(joint==='base') move.push(n=>{s.visible=n.pose!=='tub'})
    if(followsChest||motion) move.push(n=>{
      if(followsChest) {
        s.rotation=b.torso.rotation
        const c=Math.cos(s.rotation), d=Math.sin(s.rotation)
        s.position.set(b.torso.x+x*c-y*d,n.chest+x*d+y*c)
      }
      if(!motion) return
      if(motion==='fire') {
        s.skew.x=.06*Math.sin(n.time*9)+.05*Math.sin(n.time*16)
        s.scale.y=.5+.025*Math.sin(n.time*14)
        return
      }
      if(motion==='flame') {
        s.scale.y=.5+.055*Math.sin(13*n.time)+.03*Math.sin(21*n.time)
        s.rotation=.13*Math.sin(9*n.time)-n.head.tilt*.72
        return
      }

      // Loose ends trail the second half of the step and settle against the coat.
      const wave=n.pose==='walk' ? .26*Math.sin(n.phase-.86)
        : n.pose==='cooled' ? .32*Math.sin(35*n.at)*Math.max(0,1-2*n.at)
        : .045*Math.sin(n.time*3)
      s.rotation=wave*(motion==='tail'?.52:1)-(followsChest?0:n.head.tilt*.65)
    })
  }
  return (n:Now)=>{for(const update of move)update(n)}
}
