import { Container, Geometry, Mesh, Shader } from 'pixi.js'
import { CELLS, TRUNK_CELLS, type GameState, type Layout, type Pt, type Side } from '../../shared/seam.ts'
import { mix, path, unit } from '../stage/path.ts'
import { mark } from '../fx/art.ts'
import fragment from './stream.frag?raw'

const vertex = `
in vec2 aPosition;
in vec2 aUV;
in vec4 aFlow;
uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix;
out vec2 vUV;
out vec4 vFlow;
void main(){
    vUV = aUV;
    vFlow = aFlow;
    gl_Position = vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(aPosition,1.)).xy,0.,1.);
}`

export function streams(layout: Layout) {
  const roads = layout.roads.map(path)
  const root = new Container()
  const shader = Shader.from({ gl: { vertex, fragment }, resources: { river: {
    uTime: { value: 0, type: 'f32' }, uIce: { value: 0, type: 'f32' }
  } } })
  function strip(line: Pt[], side?: Side) {
    const route = path(line), n = side === undefined ? TRUNK_CELLS : CELLS
    const positions: number[] = [], uv: number[] = [], indices: number[] = []
    const flow = new Float32Array((n * 2 + 1) * 8)
    const levels = new Float32Array(n), cold = new Float32Array(n)
    const gate = side === undefined ? 0 : route.nearest(...layout.weirs[side]).f
    // Vertices at cell centres AND boundaries preserve single-cell plugs.
    for (let i = 0; i <= 2*n; i++) {
      const f = i / (2*n), [x,y] = route.at(f)
      const [a,b] = route.at(f-0.5/n), [c,d] = route.at(f+0.5/n)
      const len = Math.hypot(c-a,d-b)
      const distance = Math.min(...roads.map(r => r.nearest(x,y).distance))
      const ford = unit((84-distance)/40)
      for (const w of [-58,58]) {
        positions.push(x+w*(d-b)/len, y-w*(c-a)/len)
        uv.push(w, f*route.length)
      }
      flow[8*i+2] = flow[8*i+6] = ford
      const j = i*2
      if (i) indices.push(j-2,j-1,j,j,j-1,j+1)
    }
    const geometry = new Geometry({ attributes: {
      aPosition: { buffer: new Float32Array(positions), format:'float32x2' },
      aUV: { buffer:new Float32Array(uv), format:'float32x2' },
      aFlow: { buffer:flow, format:'float32x4' }
    }, indexBuffer:new Uint16Array(indices) })
    root.addChild(new Mesh({geometry, shader}))
    // The nine upstream pool cells hold triple volume (see Channel.step).
    const gateCell = Math.floor(gate*n)
    const spray = new Container()
    root.addChild(spray)
    const falls = (side===undefined?[.14]:[.32,.58,.83,.998]).map(f=>{
      const sprite = spray.addChild(mark('fall',111,95))
      sprite.position.set(...route.at(f))
      sprite.anchor.set(.51,f>.99?.08:.49)
      return {sprite,f}
    })
    const flecks = Array.from({length:n},(_,i)=>{
      const sprite = spray.addChild(mark('glow',9,18))
      return {sprite,f:(i+.5)/n,offset:Math.sin(i*15)*.79}
    })
    let travel = 0
    function update(prev: GameState, now: GameState, blend: number, dt: number, low:boolean) {
      const get = (s: GameState) => side === undefined ? s.water.trunk : s.water.side[side]
      const before = get(prev), after = get(now)
      let sum = 0
      for (let i=0; i<n; i++) {
        levels[i] = mix(before[i], after[i], blend)
        cold[i] = side === undefined ? 0 : mix(prev.water.cold[side][i], now.water.cold[side][i], blend)
        sum += levels[i]
      }
      const frozen = now.water.frozen>0
      const closed = side !== undefined && now.weirs[side]
      const speed = 9*Math.sqrt(Math.max(.15,sum/n))
      travel += dt*speed*route.length/n
      for (const {sprite,f} of falls) {
        const volume = levels[Math.floor(f*n)]
        sprite.visible = !frozen && volume>.07
        if (!sprite.visible) continue
        sprite.alpha = unit(volume*2.4)
        sprite.setSize(106*Math.sqrt(Math.min(1.6,volume)),(f>.99?144:77)+6*Math.sin(travel*.029+f*37))
      }
      for (let i=0;i<flecks.length;i++) {
        const flake = flecks[i], sprite = flake.sprite
        const cell = Math.floor(flake.f*n), h = levels[cell]
        const pooled = side!==undefined && cell<=gateCell && cell>gateCell-9
        const rate = closed && cell===gateCell ? .9 : 9*Math.sqrt(Math.max(.15,h))
        flake.f = (flake.f+dt*rate/n/(pooled?3:1))%1
        sprite.visible = !frozen && h>.09 && (!low || i%3===0)
        if (!sprite.visible) continue
        const [x,y] = route.at(flake.f)
        const [a,b] = route.at(flake.f-.01)
        const angle = Math.atan2(y-b,x-a)
        const offset = flake.offset*Math.min(42,34*Math.sqrt(h))
        sprite.position.set(x-Math.sin(angle)*offset,y+Math.cos(angle)*offset)
        sprite.rotation = angle-Math.PI/2
        sprite.alpha = .68+.29*Math.sin(i+travel*.021)
        sprite.setSize(7+6*cold[cell],15+h*4)
      }
      for (let i=0; i<=2*n; i++) {
        const a = Math.max(0,(i-1)>>1), b = Math.min(n-1,i>>1)
        const level = (levels[a]+levels[b])*.5
        const k = i*8
        flow[k] = flow[k+4] = level
        flow[k+1] = flow[k+5] = (cold[a]+cold[b])*.5
        flow[k+3] = flow[k+7] = travel
      }
      geometry.getBuffer('aFlow').update()
    }
    return { route, gate, levels, update, geometry }
  }
  const pieces = [strip(layout.channels[0],0),strip(layout.channels[1],1),strip(layout.trunk)]
  function frame(prev: GameState, now: GameState, blend: number, dt: number, low:boolean) {
    const u = shader.resources.river.uniforms
    u.uIce = Number(now.water.frozen > 0)
    const step = u.uIce ? 0 : dt
    u.uTime += step
    for (const p of pieces) p.update(prev,now,blend,step,low)
  }
  function destroy() {
    root.destroy({children:true})
    for (const p of pieces) p.geometry.destroy(true)
    shader.destroy()
  }
  return { root, pieces, frame, destroy, roads }
}
