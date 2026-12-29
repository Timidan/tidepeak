import type { Pt } from '../../shared/seam.ts'
import { WORLD, far } from './wide.ts'

// Keep the top bathers below the compact controls. Use the same centre
// when projecting a pad or converting a tap back to channel coordinates.
export const centerY = (w:number,h:number) => h/2 + (WORLD.wide ? 0 : w<=360 && h<=640 ? 44 : Math.max(0,44-Math.max(0,h-w*16/9)/2))

export const mix = (a: number, b: number, f: number) => a + (b - a) * f
export const unit = (n: number) => Math.max(0, Math.min(n, 1))

// Distances are along the polyline, not vertex indices. A water cell can straddle a bend.
export function path(points: Pt[]) {
  let length = 0
  const segments = points.slice(1).map(([x, y], i) => {
    const [a, b] = points[i], dx = x - a, dy = y - b
    const start = length, size = far(dx, dy)
    length += size
    return { a, b, dx, dy, start, size }
  }).filter(s => s.size)
  function at(f: number,out:Pt=[0,0]): Pt {
    const d = unit(f) * length
    let i=0
    while(i<segments.length-1 && segments[i].start+segments[i].size<d) i++
    const s=segments[i]
    const u = (d - s.start) / s.size
    out[0]=s.a+s.dx*u
    out[1]=s.b+s.dy*u
    return out
  }
  const {gx,gy} = WORLD
  function nearest(x: number, y: number, result = {distance:0,f:0}) {
    let distance = Infinity, f = 0
    for (const s of segments) {
      const u = unit(((x - s.a) * s.dx / (gx*gx) + (y - s.b) * s.dy / (gy*gy)) / (s.size * s.size))
      const d = ((x - s.a - s.dx * u) / gx) ** 2 + ((y - s.b - s.dy * u) / gy) ** 2
      if (d < distance) {
        distance = d
        f = (s.start + u * s.size) / length
      }
    }
    result.distance = Math.sqrt(distance)
    result.f = f
    return result
  }
  return { length, at, nearest }
}
