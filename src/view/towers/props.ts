import { Container, Graphics } from 'pixi.js'
import type { Props } from '../parts.ts'
import type { Side } from '../../shared/seam.ts'
import { clamp, ease, part } from './art.ts'
import { effect, vapour } from './fx.ts'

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
  const foam = root.addChild(effect('ladle'))
  foam.position.set(0,4)
  let closed = false, shut = 0, head = 0, actual: number | undefined, time = side*4
  animate(root,dt=>{
    time += dt
    shut = clamp(shut+(closed ? 1 : -1)*dt*2.6)
    // If the stage only supplies transitions, approximate the gradual load.
    head = actual ?? clamp(head+(closed ? dt*.33 : -dt*2.1))
    const stress = shut*head
    board.y = -93 + ease(shut)*65 + stress*3
    board.skew.x = stress*.038*Math.sin(22*time)*Math.sin(5*time)
    foam.alpha = closed ? .43*stress : head
    foam.setSize(87+32*head,15+29*head)
  })
  return {root, set(on: boolean, volume?: number) {
    closed = on
    actual = volume===undefined ? undefined : clamp((volume-1)*.5)
  }}
}

export function makeProps(): Props & { setWeir(side: Side, closed: boolean, volume?: number): void } {
  const gates = [sluice(0),sluice(1)]
  const valve = new Container()
  part(valve,'stone',0,15,152,83,.5,1)
  const shaft = valve.addChild(new Container({y:-66}))
  shaft.scale.y = .81
  const rotor = shaft.addChild(new Container())
  part(rotor,'valve',0,0,118,118)
  rotor.addChild(new Graphics().poly([0,-10,46,-10,46,-24,83,0,46,24,46,10,0,10])
    .fill(0x50effb).stroke({width:5,color:0x122028,join:'round'}))
  const outlet = valve.addChild(effect('fall'))
  outlet.setSize(37,43)
  outlet.anchor.set(.5,.06)
  let target = Math.PI, start = target, elapsed = 1
  animate(valve,dt=>{
    const u = clamp((elapsed+=dt)/.58)
    const twist = ease(u*1.46) + .055*Math.sin(Math.PI*clamp((u-.57)/.43)) - .036*Math.sin(Math.PI*clamp(u/.27))
    rotor.rotation = start+(target-start)*twist
    const dir = Math.cos(rotor.rotation)>0 ? 1 : -1
    outlet.position.set(70*dir,-18)
    outlet.rotation = -.35*dir
    outlet.alpha = Math.abs(Math.cos(rotor.rotation))
  })
  let count = 0
  const plug = new Container()
  const core = plug.addChild(new Container())
  const solid = part(core,'ice',0,-23,142,116)
  const broken = part(core,'cracked',0,-23,142,116)
  return {
    valve(side,ready) {
      rotor.rotation = start = target = side ? 0 : Math.PI
      valve.alpha = ready>0 ? .83 : 1
      return valve
    },
    turnValve(side) {
      const next = side ? 0 : Math.PI
      if (next===target) return
      start = rotor.rotation
      target = next
      elapsed = 0
    },
    weir(side) { return gates[side].root },
    setWeir(side: Side,on: boolean,volume?: number) { gates[side].set(on,volume) },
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
      const gem = part(root,'drop',0,-26,61,78,.5,.6)
      let t = count++*.81
      animate(root,dt=>{
        t+=dt
        gem.y=-26+4*Math.sin(t*2.8)+2*Math.sin(t*4.5)
        gem.rotation = .09*Math.sin(t*3.1)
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
