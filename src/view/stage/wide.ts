import { GROUND, WORLD as UPRIGHT, type Captain, type Command, type Enemy, type GameEvent, type GameState, type Helper, type Layout, type LevelId, type Pt } from '../../shared/seam.ts'

// A phone holds a dam upright. A PC shows the same dam lying on its side: the well at the right, the climbers coming in from the left.
// The rules never know. Everything is turned a quarter on its way to the drawing, and a tap is turned back on its way to the rules,
// so a fight, its score and its replay are the same on both.
const EDGE = 135 // room above and below the roads in a wide painting

/** The world the drawing works in. `playH` of it is always on the screen, and on a phone `playW` too. */
export const WORLD = { w: UPRIGHT.w as number, h: UPRIGHT.h as number, playTop: UPRIGHT.playTop as number, playW: UPRIGHT.w as number, playH: UPRIGHT.playH as number, wide: false,
  /** How far a circle of the rules reaches across and down the drawing. */ gx: 1, gy: GROUND as number }
export function lay(wide: boolean) {
  Object.assign(WORLD, wide ? { w: UPRIGHT.h, h: UPRIGHT.w + 2 * EDGE, playTop: 0, playW: UPRIGHT.h, playH: UPRIGHT.w + 2 * EDGE, wide, gx: GROUND, gy: 1 } : { ...UPRIGHT, playW: UPRIGHT.w, wide, gx: 1, gy: GROUND })
}
/** A window with the room and the shape for it. A phone on its side has neither, and a squarer window would cut off the well. */
export const roomy = (w: number, h: number) => w >= 900 && h >= 560 && w / h >= 1.33
/** Screen pixels to one of the world's. A wide painting shows its full height, because machines stand near its top and bottom; only a very wide window trims a little of it to reach the sides. */
export const fit = (w: number, h: number) => WORLD.wide ? Math.max(h / WORLD.h, Math.min(w / WORLD.w, 1.09 * h / WORLD.h)) : Math.min(w / WORLD.playW, h / WORLD.playH)
/** The rules' own distance between two points of the drawing. */
export const far = (dx: number, dy: number) => Math.hypot(dx / WORLD.gx, dy / WORLD.gy)

const to = ([x, y]: Pt): Pt => [UPRIGHT.h - y, x + EDGE]
const put = <T extends { x: number; y: number }>(o: T): T => ({ ...o, x: UPRIGHT.h - o.y, y: o.x + EDGE })

/** Tubs that would stand on a building spot once the dam is turned, moved to free ground beside it. Drawing only. */
const clear: Partial<Record<LevelId, Record<number, Pt>>> = {
  baths: { 7: [557, 205], 10: [1002, 516] }, drydock: { 11: [985, 778] }, cistern: { 2: [1817, 1102], 6: [1448, 700] }, cascade: { 2: [797, 1171] },
}
export const wideLayout = (l: Layout): Layout => ({
  ...l, painting: l.painting.replace('ground.', 'wide.'), roads: l.roads.map(r => r.map(to)), trunk: l.trunk.map(to), channels: l.channels.map(c => c.map(to)),
  valves: l.valves.map(v => ({ ...v, at: to(v.at) })), well: to(l.well), weirs: l.weirs.map(w => ({ ...w, at: to(w.at) })), pads: l.pads.map(p => ({ ...p, at: to(p.at) })),
  spots: l.spots.map(to), tubs: l.tubs.map((t, i) => clear[l.id]?.[i] ?? to(t)), depth: [.84, 1.04],
})

/** Left and right mean something else once the dam is turned: whoever walks looks where they are going, whoever splashes looks at the nearest climber. */
function looking<T extends Captain | Helper>(o: T, was: T | null | undefined, enemies: Enemy[]): T {
  const t = put(o), dx = was ? t.x - was.x : 0
  let near: Enemy | undefined
  if (o.act === 'splash') for (const e of enemies) if (!near || far(e.x - t.x, e.y - t.y) < far(near.x - t.x, near.y - t.y)) near = e
  t.face = near ? (near.x < t.x ? -1 : 1) : Math.abs(dx) > .4 ? (dx < 0 ? -1 : 1) : was?.face ?? -1
  return t
}
const turned = new WeakMap<GameState, GameState>()
export function wideState(s: GameState, before?: GameState): GameState {
  let t = turned.get(s)
  if (!t) {
    const was = before && turned.get(before), enemies = s.enemies.map(put)
    t = { ...s, enemies, towers: s.towers.map(o => ({ ...put(o), aim: o.aim + Math.PI / 2 })), patches: s.patches.map(put), traps: s.traps.map(put), drops: s.drops.map(put),
      shots: s.shots.map(o => { const [tx, ty] = to([o.tx, o.ty]); return { ...put(o), tx, ty } }), links: s.links.map(l => ({ ...l, from: to(l.from), to: to(l.to) })),
      helpers: s.helpers.map(h => looking(h, was?.helpers.find(o => o.id === h.id), enemies)),
      captain: looking(s.captain, was?.captain, enemies), mate: s.mate && looking(s.mate, was?.mate, enemies) }
    turned.set(s, t)
  }
  // The shell and the beat change between steps.
  const { lesson } = s.shell
  return Object.assign(t, { beat: s.beat, shell: lesson ? { ...s.shell, lesson: { ...lesson, at: lesson.at.map(a => a.at === 'road' ? put(a) : a) } } : s.shell })
}
export const wideEvent = (e: GameEvent): GameEvent => {
  const o = ('x' in e ? put(e) : { ...e }) as GameEvent
  if ('enemy' in o) o.enemy = put(o.enemy)
  if (o.e === 'seal') o.at = o.at.map(to)
  if (o.e === 'swap') { o.a = to(o.a); o.b = to(o.b) }
  return o
}
/** A command back into the rules' own numbers. */
export const upright = (c: Command): Command => 'x' in c && c.x !== undefined && c.y !== undefined ? { ...c, x: c.y - EDGE, y: UPRIGHT.h - c.x } : c
