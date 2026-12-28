import type { Container } from 'pixi.js'
import { GROUND } from '../../shared/seam.ts'
import { ease, unit } from './spring.ts'

const {sin, PI, hypot} = Math
// Distance per pair of steps, lift, forward lean and side-to-side weight transfer.
// Weary, stamp, waddle, left-foot drag, brow wipe, curious.
const gait=[
  [57,13,.24,5],[69,24,.15,6],[49,16,.12,11],
  [61,17,.21,7],[64,18,.19,5],[72,18,.11,6]
]
export function strideFor(root:Container,id:number,scale:number,hero:boolean,boss:boolean,fast:boolean,own=-1,slide=false){
  const style=own>=0?own:boss?1:hero?5:id%6
  const seed=(id*.618033989)%1
  const [length,lift,lean,sway]=gait[style]
  const cycle=slide?146:hero?131:boss?36:fast?78:length*(.94+seed*.12)
  let across=1, up=0, phase=hero?0:seed, lastX=0,lastY=0,tracking=false,oldFace=1,oldDepth=1
  const soles=[-1,1].map(side=>({side,plant:false,x:0,y:0,roll:0,knee:0}))
  return (walk:boolean,dt:number,speed:number,face:number)=>{
    // The stage positions a parent at the interpolated road point. In a stationary
    // preview use belt travel at the supplied speed instead.
    const stage=root.parent
    const x=(stage?.x??0)+root.x, y=(stage?.y??0)+root.y
    const depth=(stage?.scale.x??1)*root.scale.x*scale
    const follow=walk&&tracking&&face===oldFace
    const dx=follow?(x-lastX)*face/depth:0, dy=follow?(y-lastY)/depth:0
    const moved=hypot(dx,dy/GROUND)
    const travel=moved||speed*dt/depth
    if(moved){ across=dx/moved; up=dy/moved }
    else if(!follow){ across=1; up=0 }
    lastX=x;lastY=y;oldFace=face;tracking=walk
    if(walk) phase+=travel/cycle
    const step=phase%1, t=step*2%1
    const weight=walk?-sin(phase*2*PI+.45):0
    const strike=walk&&!slide?Math.exp(-((t-.115)**2)/.009):0
    const bob=slide?2*weight*weight:walk?(style===1?10:6)*strike-(style===2?3:6)*sin(t*PI)**2:0
    for(const foot of soles) {
      const side=foot.side, p=(step+(side===1?.5:0))%1
      if(slide) {
        const push=side*weight
        foot.x=side*36+push*21-5
        foot.y=-24+side*6+push*2
        foot.roll=push*.075
        foot.knee=15-push*6
        continue
      }
      const drag=style===3&&side===-1, plant=drag?.69:style===0?.61:.53
      const u=unit((p-plant)/(1-plant))
      const base=side*(style===2?33:hero?36:26)+4
      const leave=sin(PI*u)
      const shift=cycle*(plant*.5-p+ease(u))
      if(walk&&follow&&foot.plant&&p<plant&&travel>=0&&travel<cycle*.4){
        foot.x=foot.x*oldDepth/depth-(moved?dx:travel)
        foot.y=foot.y*oldDepth/depth-dy
      } else {
        foot.x=base+(walk?shift*across:0)
        foot.y=-14+(walk?shift*up-leave*(drag?3:fast?27:lift):0)
      }
      foot.plant=walk&&p<plant
      foot.roll=walk?leave*(drag?.11:.46-.79*u):0
      foot.knee=walk?leave*(drag?6:15)+strike*6:0
    }
    oldDepth=depth
    return {soles,style,lean:walk?(fast?.29:lean):0,shift:weight*sway,weight,bob,strike,phase:phase*2*PI}
  }
}
