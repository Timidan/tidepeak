import { GROUND, type Pt } from '../../shared/seam.ts'

// Keep the top bathers below the compact controls. Use the same centre
// when projecting a pad or converting a tap back to channel coordinates.
export const centerY = (w:number,h:number) => h/2 + (w<=360 && h<=640 ? 44 : 0)

export const mix = (a: number, b: number, f: number) => a + (b - a) * f
export const unit = (n: number) => Math.max(0, Math.min(n, 1))

// Distances are along the polyline, not vertex indices. A water cell can straddle a bend.
export function path(points: Pt[]) {
  let length = 0
  const segments = points.slice(1).map(([x, y], i) => {
    const [a, b] = points[i], dx = x - a, dy = y - b
    const start = length, size = Math.hypot(dx, dy/GROUND)
    length += size
    return { a, b, dx, dy, start, size }
  }).filter(s => s.size)
  function at(f: number): Pt {
    const d = unit(f) * length
    const s = segments.find(s => s.start + s.size >= d) ?? segments[segments.length - 1]
    const u = (d - s.start) / s.size
    return [s.a + s.dx * u, s.b + s.dy * u]
  }
  function nearest(x: number, y: number, result = {distance:0,f:0}) {
    let distance = Infinity, f = 0
    for (const s of segments) {
      const u = unit(((x - s.a) * s.dx + (y - s.b) * s.dy / (GROUND*GROUND)) / (s.size * s.size))
      const d = (x - s.a - s.dx * u) ** 2 + ((y - s.b - s.dy * u) / GROUND) ** 2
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
