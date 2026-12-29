import { Assets, Container, Sprite } from 'pixi.js'
import { type Pt, type Tower, type TowerKind } from '../../shared/seam.ts'
import { WORLD } from '../stage/wide.ts'
import type { TowerSprite } from '../parts.ts'
import { casts, clamp, ease, part } from './art.ts'
import { fxUrl, vapour } from './fx.ts'
import frames from './parts.json'
import { siphon, mortar, bell, wheel } from './machines.ts'
import * as second from './second.ts'
import * as village from './village.ts'
import { towerStates, type Move } from './states.ts'

const wrap = (build: typeof wheel): typeof wheel => (root,tier,muzzle,t) => towerStates(root,build(root,tier,muzzle,t),muzzle)
const machines = { siphon: wrap(siphon), mortar: wrap(mortar), bell: wrap(bell), wheel: wrap(wheel), ...second.machines, ...village.machines } as Record<TowerKind, typeof wheel>

export { loadLater, loadTowers } from './art.ts'
export { makeProps } from './props.ts'

export function towerIcon(kind: TowerKind, level: number, final = 0): string {
  return 'art/towers/' + kind + (final ? 3 + final : level) + '.webp'
}

// Offset the existing painted parts after the working rig has posed. Undo only
// these offsets before the next pose so a firing head can still track its target.
function fitting(deck:Sprite,rag:Sprite,body:Container,mode:'build'|'upgrade'|'sell'){
  const sale=mode==='sell', change=mode==='upgrade'
  const group=body.children.length===1?body.children[0]:body
  const pieces=[deck,...group.children,rag].map((part,i)=>{
    const rank=i===0?0:part===rag?3:i===1?1:2
    const delay=sale?(3-rank)*.038:change?(rank-1)*.065:rank*.102
    return {part,rank,delay,x:0,y:0,a:0,alpha:part.alpha}
  })
  return (time:number,reset=false)=>{
    for(const p of pieces){
      const {part,rank,delay}=p
      if(change && (rank===0||rank===3))continue
      if(reset){
        part.x-=p.x;part.y-=p.y;part.rotation-=p.a;part.alpha=p.alpha
        continue
      }
      const u=clamp((time-delay)/(sale?.14:change?.156:.155))
      const lift=sale?u*u:1-u*u
      const arc=Math.sin(u*Math.PI)
      p.x=(rank%2?1:-1)*arc*(sale?20:9)
      p.y=-lift*(rank===0?35:rank===3?19:65)
      p.a=rank===3?-.87*arc:(rank%2?1:-1)*arc*(sale?.41:.13)
      p.alpha=part.alpha
      part.x+=p.x;part.y+=p.y;part.rotation+=p.a
      part.alpha*=sale?clamp((1-u)*2):clamp(u*3)
    }
  }
}

export type StageTower = TowerSprite & { fit(mode:'build'|'sell'):void; readonly load?: Sprite; readonly release?: number }

export function makeTower(initial: Tower, live = false): StageTower {
  const root = new Container(), machine = root.addChild(new Container())
  const shadow = root.addChildAt(new Sprite(),0)
  shadow.y = -24
  const side = initial.x < 110 ? 1 : -1
  const room = Math.min(initial.x, WORLD.w-initial.x)
  machine.scale.x = Math.min(1,Math.max(.8,room/92))
  const deck: Pt = [side * 44, -6], muzzle: Pt = [0, -100]
  const board=part(root, 'deck', deck[0], 0, 79, 40)
  const rag=part(root,'cloth',side*70,2,27,28,.15,.15)
  rag.scale.x*=-side
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let motion:ReturnType<typeof fitting>|undefined, old:Container|undefined, age=0
  function fit(mode:'build'|'sell'|'upgrade'){
    if(!live || reduced.matches)return
    motion?.(age,true)
    motion=fitting(board,rag,machine,mode)
    age=0
  }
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
    if(motion){
      motion(age,true)
      age+=dt
      if(age>=.5||reduced.matches)motion=undefined
    }
    if(old && (age>.16||!motion)){old.destroy({children:true});old=undefined}
    if(old){
      old.y=-26*(age/.16)**2
      old.x=side*23*ease(age/.16)
      old.rotation=side*.21*ease(age/.16)
      old.alpha=1-ease((age-.035)/.093)
    }
    const next = t.final ? 3+t.final : t.level
    if (next !== tier) {
      const upgrading=tier && live && !reduced.matches
      motion=undefined
      old?.destroy({children:true})
      old=undefined
      if(upgrading){
        old=root.addChildAt(new Container(),2)
        old.scale.copyFrom(machine.scale)
        old.addChild(...machine.removeChildren())
      }else for (const child of machine.removeChildren()) child.destroy({children:true})
      tier = next
      const row = Math.max(0,['siphon','mortar','bell','wheel'].indexOf(t.kind))
      shadow.texture = second.cast(t.kind,tier) ?? village.cast(t.kind,tier) ?? casts[row*5+tier-1]
      shadow.scale.set(2*machine.scale.x,1.5)
      shadow.x = -105*machine.scale.x
      move = machines[t.kind](machine, tier, local, t)
      load=bellFace=undefined
      if (live) useStageShots(machine)
      if(upgrading)fit('upgrade')
    }
    elapsed += dt
    time += dt
    const power = clamp(t.power)
    const dry=1-clamp(power*4)
    machine.tint = 0xffffff-(Math.round(120*dry)<<16)-(Math.round(108*dry)<<8)-Math.round(95*dry)
    ;(move as Move)(t, dt, elapsed, shot, time, beat)
    if (load) load.visible=elapsed>(tier===5?.8:.5)
    muzzle[0] = (bellFace?.x??local[0]) * machine.scale.x
    muzzle[1] = bellFace ? bellFace.y+(.5-bellFace.anchor.y)*bellFace.height : local[1]
    fog(time, clamp(t.blinded * 6))
    motion?.(age)
    shadow.alpha=board.alpha
  }
  update(initial, 0)
  return {root, deck, muzzle, update, fit,
    get load() { return load },
    // Match the tip of the rocker and the release angle of the long arm.
    get release() { return tier===5 ? .31 : tier===4 ? .165*1.3 : .165 },
    fire() { elapsed = 0; shot++ },
    destroy() { root.destroy({children:true}) },
  }
}
