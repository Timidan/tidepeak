import { Container } from 'pixi.js'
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
  part(rotor,'tiller',0,0,118,36,.085,.54)
  const rag = part(valve,'cloth',0,0,51,55,.15,.12)
  const outlet = valve.addChild(effect('fall'))
  outlet.anchor.set(.5,.04)
  let target = Math.PI, start = target, elapsed = 1, lag = 0, time = 0
  animate(valve,dt=>{
    time += dt
    const u = clamp((elapsed+=dt)/.69)
    const pull = .065*Math.sin(Math.PI*clamp(u/.25))
    const settle = .045*Math.sin(Math.PI*clamp((u-.64)/.36))
    const swing = ease((u-.21)/.51)-pull+settle
    const angle = start+(target-start)*swing
    const x = 82*Math.cos(angle)
    // The tie follows the handle. Its loose ends keep swinging under gravity.
    lag = (lag+(x-82*Math.cos(rotor.rotation))*.015)*Math.exp(-dt*7)
    rotor.rotation = angle
    rag.position.set(x,-66+66*Math.sin(angle))
    rag.rotation = .54-.32*Math.cos(angle)+lag+.12*Math.sin(time*4)+.19*Math.sin(u*17)*(1-u)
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
