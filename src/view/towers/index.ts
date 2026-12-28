import { Container, Sprite } from 'pixi.js'
import { WORLD, type Pt, type Tower, type TowerKind } from '../../shared/seam.ts'
import type { TowerSprite } from '../parts.ts'
import { casts, clamp, part } from './art.ts'
import { vapour } from './fx.ts'
import { siphon, mortar, bell, wheel } from './machines.ts'

export { loadTowers } from './art.ts'
export { makeProps } from './props.ts'

export function towerIcon(kind: TowerKind, level: number, final = 0): string {
  return 'art/towers/' + kind + (final ? 3 + final : level) + '.webp'
}

export function makeTower(initial: Tower): TowerSprite {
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
  let move: ReturnType<typeof siphon>
  function update(t: Tower, dt: number) {
    const next = t.final ? 3+t.final : t.level
    if (next !== tier) {
      for (const child of machine.removeChildren()) child.destroy({children:true})
      tier = next
      const row = ['siphon','mortar','bell','wheel'].indexOf(t.kind)
      shadow.texture = casts[row*5+tier-1]
      shadow.scale.set(2*machine.scale.x,1.5)
      shadow.x = -105*machine.scale.x
      move = ({ siphon, mortar, bell, wheel })[t.kind](machine, tier, local, t)
    }
    elapsed += dt
    time += dt
    const power = clamp(t.power)
    machine.tint = power < .04 ? 0x8793a0 : 0xffffff
    move(t, dt, elapsed, shot, time)
    muzzle[0] = local[0] * machine.scale.x
    muzzle[1] = local[1]
    fog(time, clamp(t.blinded * 6))
  }
  update(initial, 0)
  return {root, deck, muzzle, update,
    fire() { elapsed = 0; shot++ },
    destroy() { root.destroy({children:true}) },
  }
}
