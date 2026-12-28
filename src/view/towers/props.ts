import { Container, Sprite } from 'pixi.js'
import type { Props } from '../parts.ts'
type Side = 0 | 1
import { clamp, ease, part } from './art.ts'
import { textures } from '../fx/art.ts'
import { effect, vapour } from './fx.ts'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')

// The stage renders on demand. Keep prop motion tied to rendering, with no global ticker.
function animate(node: Container, tick: (dt: number) => void) {
  let last = performance.now()
  node.onRender = () => {
    const now = performance.now()
    tick(Math.min(.09,(now-last)*.001))
    last = now
  }
}

function sluice(side: Side) {
  const root = new Container()
  const board = part(root,'panel',0,-29,89,69)
  part(root,'gate',0,14,side ? 141 : 135,121,.5,1)
  const rope=root.addChild(new Sprite(textures.braid))
  rope.visible=!!textures.braid
  rope.height=11
  rope.anchor.set(0,.5)
  rope.y=-88
  const knot=part(root,'cloth',0,0,32,37,.13,.1)
  const foam=root.addChild(effect('ladle'))
  if(textures.waterline)foam.texture=textures.waterline
  const drips=Array.from({length:3},()=>root.addChild(effect('bead')))
  let closed=false, head=0, stored=0, time=side*4, ready=0, wet=0, held=false
  animate(root,dt=>{
    time+=dt
    if(!held)ready=Math.max(0,ready-dt)
    const age=reduced.matches?1.2:1.2-ready, drop=clamp(age/.19), up=ease(age/(.23-.09*stored))
    const jump=stored*Math.sin(Math.PI*clamp((age-.09)/.18))
    const shut=closed?drop*drop:1-up
    const stress=shut*head
    board.y=-93+65*shut+5*stress-(closed?0:jump*20)
    board.rotation=reduced.matches?0:closed?.04*Math.sin(18*age)*ready:.08*jump
    board.width=89+7*stress
    board.height=69-6*stress
    board.skew.x=reduced.matches?0:stress*.036*Math.sin(19*time)*Math.sin(5*time)
    // The free end swings while the pawl is out, then catches on the crosspiece.
    const loose=reduced.matches?0:clamp(ready*7)
    const swing=loose*Math.sin(age*12)*(1-.55*age)
    rope.width=15+loose*16+shut*(35-19*stress)
    rope.rotation=Math.PI/2+.67*swing*(1-stress)
    knot.position.set(Math.cos(rope.rotation)*rope.width,rope.y+Math.sin(rope.rotation)*rope.width)
    knot.rotation=.12+.75*swing
    knot.tint=ready>0?0xa9907a:0xffffff
    foam.position.set(0,1-39*stress)
    foam.alpha=wet*shut*(.2+.77*head)
    foam.setSize(68+21*stress,18+29*stress+3*Math.sin(13*time))
    for(let i=0;i<drips.length;i++){
      const d=drips[i], u=(time*(1.8+i*.29)+i*.39)%1
      d.visible=!reduced.matches&&foam.visible&&stress>.18+i*.25
      if(!d.visible)continue
      d.position.set((i-1)*28,-31*stress+(33*stress+15)*u*u)
      d.setSize(6+4*stress,6+23*u*stress)
      d.alpha=1-u*u
    }
  })
  return {root, set(on:boolean,load=0,level=0,left?:number) {
    if(closed&&!on)stored=head
    closed=on
    held=left!==undefined
    ready=left??1.2
    head=load
    wet=clamp(level)
  }}
}

export function makeProps(): Props & {
  setWeir(side:Side,closed:boolean,load:number,level:number,ready:number):void
  turnValve(side:Side,ready:number):void
} {
  const gates = [sluice(0),sluice(1)]
  const valve = new Container()
  part(valve,'stone',0,15,152,83,.5,1)
  const shaft = valve.addChild(new Container({y:-66}))
  shaft.scale.y = .81
  const rotor = shaft.addChild(new Container())
  part(rotor,'valve',0,0,118,118)
  part(rotor,'tiller',0,0,118,36,.085,.54)
  const rag = part(valve,'cloth',0,0,51,55,.15,.12)
  const outlet = valve.addChild(effect('fall'))
  outlet.anchor.set(.5,.04)
  let target=Math.PI, start=target, ready=0, held=false, time=0
  animate(valve,dt=>{
    time+=dt
    if(!held)ready=Math.max(0,ready-dt)
    const age=reduced.matches?3:3-ready, u=clamp(age/.25)
    const swing=ease((u-.12)/.82)-.042*Math.sin(Math.PI*clamp(u/.16))
    const angle=start+(target-start)*swing
    const x = 82*Math.cos(angle)
    // The tie follows the handle. Its loose ends keep swinging under gravity.
    rotor.rotation=angle
    rag.position.set(x,-66+66*Math.sin(angle))
    const loose=reduced.matches?0:clamp(ready*6)
    rag.rotation=.45-.25*Math.cos(angle)+loose*(.85*Math.sin(11*age)*Math.exp(-age*.47)+.28*Math.sin(5*age))
    rag.height=55-loose*(17+7*Math.cos(11*age))
    rag.tint=ready>0?0x9a9379:0xffffff
    const dir = x>0 ? 1 : -1
    const flow = ease((Math.abs(x)-12)/66)
    outlet.position.set(69*dir,-20)
    outlet.rotation = -.42*dir
    outlet.setSize(51*flow,flow*(48+4*Math.sin(time*18)))
  })
  let count = 0
  const plug = new Container()
  const core = plug.addChild(new Container())
  const solid = part(core,'ice',0,-23,142,116)
  const broken = part(core,'cracked',0,-23,142,116)
  return {
    valve(side,ready) {
      rotor.rotation = start = target = side ? 0 : Math.PI
      rag.tint=ready>0?0x9a9379:0xffffff
      return valve
    },
    turnValve(side: Side,left?:number) {
      held=left!==undefined
      ready=left??3
      const next = side ? 0 : Math.PI
      if (next===target) return
      start = rotor.rotation
      target = next
    },
    weir(side) { return gates[side].root },
    setWeir(side:Side,on:boolean,load?:number,level?:number,ready?:number) { gates[side].set(on,load,level,ready) },
    tub() {
      const root = new Container()
      const id = count++
      const bath = part(root,id%3===1 ? 'towel' : 'bath',0,17,123+9*Math.cos(id*4),92+6*Math.sin(id*2),.5,1)
      bath.rotation = .046*Math.sin(id*5)
      if (id%4===0) bath.scale.x *= -1
      const mist = vapour(root,false,id*.27)
      let t = id*4.7
      animate(root,dt=>mist(t+=dt,1))
      return root
    },
    drop() {
      const root = new Container()
      const id = count++
      const flask = part(root,'drop',0,-18,61,78,.56,.72)
      const rest = (id%2 ? 1 : -1)*(1.05+.19*Math.sin(id*7))
      let time = 0
      animate(root,dt=>{
        time += dt
        const t = time % (2.65+.56*Math.cos(id))
        flask.rotation = rest + .37*Math.sin(12*t)*Math.exp(-3.8*t)
      })
      return root
    },
    cork(share) {
      broken.alpha = ease(share*3)
      solid.visible = broken.alpha<1
      plug.visible = share<1
      core.y = -ease((share-.68)/.32)*55
      core.rotation = share*.05*Math.sin(share*41)
      plug.alpha = 1-ease((share-.8)*5)
      return plug
    },
  }
}
