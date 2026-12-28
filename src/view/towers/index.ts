import { Assets, Container, Sprite } from 'pixi.js'
import { WORLD, type Pt, type Tower, type TowerKind } from '../../shared/seam.ts'
import type { TowerSprite } from '../parts.ts'
import { casts, clamp, part } from './art.ts'
import { fxUrl, vapour } from './fx.ts'
import frames from './parts.json'
import { siphon, mortar, bell, wheel } from './machines.ts'
import * as second from './second.ts'
import * as village from './village.ts'
import { towerStates, type Move } from './states.ts'

const wrap = (build: typeof wheel): typeof wheel => (root,tier,muzzle,t) => towerStates(root,build(root,tier,muzzle,t),muzzle)
const machines = { siphon: wrap(siphon), mortar: wrap(mortar), bell: wrap(bell), wheel: wrap(wheel), ...second.machines, ...village.machines } as Record<TowerKind, typeof wheel>

export { loadTowers } from './art.ts'
export { makeProps } from './props.ts'

export function towerIcon(kind: TowerKind, level: number, final = 0): string {
  return 'art/towers/' + kind + (final ? 3 + final : level) + '.webp'
}

export type StageTower = TowerSprite & { readonly load?: Sprite; readonly release?: number }

export function makeTower(initial: Tower, live = false): StageTower {
  const root = new Container(), machine = root.addChild(new Container())
  const shadow = root.addChildAt(new Sprite(),0)
  shadow.y = -24
  const side = initial.x < 110 ? 1 : -1
  const room = Math.min(initial.x, WORLD.w-initial.x)
  machine.scale.x = Math.min(1,Math.max(.8,room/92))
  const deck: Pt = [side * 44, -6], muzzle: Pt = [0, -100]
  part(root, 'deck', deck[0], 0, 79, 40)
  const fog = vapour(root, true, initial.id * .137)
  let tier = 0, time = initial.id * .73, elapsed = 10, shot = 0
  const local: Pt = [0, 0]
  // The workshop plays a short sample shot on the machine. In battle the
  // stage carries that same load all the way to the target.
  let load: Sprite | undefined, bellFace: Sprite | undefined
  function useStageShots(parent: Container) {
    for (const part of parent.children) {
      if (!(part instanceof Sprite)) { useStageShots(part); continue }
      const tex=part.texture
      const is=(frame:number[])=>tex.frame.x===frame[0] && tex.frame.y===frame[1]
      if (!bellFace && (is(frames.gong)||is(frames.cup)||is(frames.drum))) bellFace=part
      if (tex===Assets.get(fxUrl('jet')) || tex===Assets.get(fxUrl('spray'))) part.visible=false
      if (tex===Assets.get(fxUrl('slush')) || is(frames.block)) load=part
    }
  }
  let move: ReturnType<typeof mortar>
  function update(t: Tower, dt: number, beat?: number) {
    const next = t.final ? 3+t.final : t.level
    if (next !== tier) {
      for (const child of machine.removeChildren()) child.destroy({children:true})
      tier = next
      const row = Math.max(0,['siphon','mortar','bell','wheel'].indexOf(t.kind))
      shadow.texture = second.cast(t.kind,tier) ?? village.cast(t.kind,tier) ?? casts[row*5+tier-1]
      shadow.scale.set(2*machine.scale.x,1.5)
      shadow.x = -105*machine.scale.x
      move = machines[t.kind](machine, tier, local, t)
      load=bellFace=undefined
      if (live) useStageShots(machine)
    }
    elapsed += dt
    time += dt
    const power = clamp(t.power)
    machine.tint = power < .04 ? 0x8793a0 : 0xffffff
    ;(move as Move)(t, dt, elapsed, shot, time, beat)
    if (load) load.visible=elapsed>(tier===5?.8:.5)
    muzzle[0] = (bellFace?.x??local[0]) * machine.scale.x
    muzzle[1] = bellFace ? bellFace.y+(.5-bellFace.anchor.y)*bellFace.height : local[1]
    fog(time, clamp(t.blinded * 6))
  }
  update(initial, 0)
  return {root, deck, muzzle, update,
    get load() { return load },
    // Match the tip of the rocker and the release angle of the long arm.
    get release() { return tier===5 ? .31 : tier===4 ? .165*1.3 : .165 },
    fire() { elapsed = 0; shot++ },
    destroy() { root.destroy({children:true}) },
  }
}
