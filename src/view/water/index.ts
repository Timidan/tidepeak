import { Container, Geometry, Mesh, Shader, type Texture } from 'pixi.js'
import { CELLS, TRUNK_CELLS, type GameState, type Layout, type Pt } from '../../shared/seam.ts'
import { mix, path, unit } from '../stage/path.ts'
import { WORLD } from '../stage/wide.ts'
import traced from '../levels/beds.json'
import cork from '../levels/cork.json'
import fragment from './stream.frag?raw'

const vertex = `
in vec2 aPosition;
in vec4 aBed, aBanks, aDepth;
uniform float uSurge;
uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix;
out vec4 bed, banks, depth;
void main(){
    bed = aBed;
    banks = aBanks;
    depth = aDepth;
    float rise=11.*(uSurge*clamp(aDepth.x,0.,1.)+smoothstep(1.3,3.,aDepth.x));
    vec2 surface=aPosition-vec2(0.,rise*(1.-aBed.w)*(1.-aBanks.x));
    gl_Position=vec4((uProjectionMatrix*uWorldTransformMatrix*uTransformMatrix*vec3(surface,1.)).xy,0.,1.);
}`

// Heights where each level's painting drops a step, written with the painting.
const drops = import.meta.glob<typeof cork>('../levels/*.json',{eager:true,import:'default'})

/** Where each plate in the water was really painted: how far right of its spot, and half its width. */
export const plates = (id:string)=>(traced as Record<string,number[][][]>)[id].at(-2)!
/** Where the trunk ends at the well's stone, row by row: below the well's spot, and left of it. */
export const rim = (id:string)=>(traced as Record<string,number[][][]>)[id].at(-1)!

export function streams(layout: Layout, flowMap: Texture) {
  const roads = layout.roads.map(path)
  const falls = !WORLD.wide && drops['../levels/'+layout.id+'.json'] || {ledges:[],trunk:[]}
  // Lying down, the stream keeps to the painted beds (tools/wide.py) and runs beneath the plates, which are laid over it.
  const beds = WORLD.wide ? (traced as Record<string,number[][][]>)[layout.id] : undefined
  const root = new Container()
  flowMap.source.addressMode = 'mirror-repeat'
  flowMap.source.autoGenerateMipmaps = true
  const shader = Shader.from({ gl: { vertex, fragment }, resources: { uSpring: flowMap.source, river: {
    uGold: {value:0,type:'f32'}, uSurge: {value:0,type:'f32'}, uTime: { value: 0, type: 'f32' }, uIce: { value: 0, type: 'f32' }
  } } })
  // One river draw. Strips keep independent cell tables and write directly
  // into disjoint spans of the same depth buffer, including the dry tail.
  const positions:number[] = [], span:number[] = [], banks:number[] = [], indices:number[] = []
  function strip(line: Pt[], bed?: number) {
    const route = path(line), n = bed === undefined ? TRUNK_CELLS : CELLS
    const weir = layout.weirs.findIndex(w=>w.bed===bed)
    // A channel that ends at a lower valve stops there. The others run on, out of the picture.
    const joins = bed===undefined || layout.valves.some(v=>v.from===bed)
    const crossed = bed===undefined ? [] : roads.filter((_,road)=>!layout.over.some(([r,c])=>r===road && c===bed))
    const gate = weir<0 ? -1 : route.nearest(...layout.weirs[weir].at).f
    const plates = layout.pads.filter(p=>p.bed===bed && p.kind==='water'), pads = beds ? [] : plates, trace = beds?.[bed ?? layout.channels.length]
    // Lip positions in ground.webp. Travel time compresses at each slow pool,
    // stretches down each chute. Rows continue beyond the last simulation cell.
    const ledges = bed===undefined ? falls.trunk : falls.ledges[bed] ?? []
    const rows = n*12, end = rows+(joins?0:42)
    const start=positions.length/2, levels=new Float32Array(n)
    const cold = new Float32Array(n), wet = new Float32Array(n)
    let travel = (bed ?? 0)*1.7
    for (let i=0;i<=end;i++) {
      const f = Math.min(1,i/rows), extra = Math.max(0,i-rows)*6
      let [x,y] = route.at(f)
      const [a,b] = route.at(f-.009), [c,d] = route.at(f+.009)
      const len = Math.hypot((d-b)/.6,c-a)
      let nx = (d-b)/(.6*len), ny = -.6*(c-a)/len
      const ford = crossed.reduce((w,road)=>Math.max(w,unit((87-road.nearest(x,y).distance)/54)),0)
      let fall = 0, roll = 0, split = 0, inner = 0
      let outer = 31 + ford*13, bank = 25
      if (trace) {
        const at = f*(trace.length-1), k = Math.min(trace.length-2,Math.floor(at)), l = Math.hypot(c-a,d-b)
        const middle = mix(trace[k][0],trace[k+1][0],at-k)
        nx = (d-b)/l; ny = (a-c)/l
        x += nx*middle; y += ny*middle
        outer = mix(trace[k][1],trace[k+1][1],at-k)-1
        bank = 9
      }
      for (const lip of ledges) {
        fall = Math.max(fall,unit(1-Math.abs(y-lip-8)/26))
        roll = Math.max(roll,unit(1-Math.abs(y-lip-22)/14))
      }
      // Each half has its own inner shore. Follow the oval stone face and
      // converge below its lower bevel, leaving the original cap untouched.
      for (const p of pads) {
        const dy = y-p.at[1]-3
        const align = unit((85-Math.abs(dy))/26)
        if (!align) continue
        x = mix(x,p.at[0],align)
        nx = mix(nx,1,align)
        ny *= 1-align
        inner = 63*Math.sqrt(Math.max(0,1-(dy/40)**2))
        split = unit((63-Math.abs(dy))/23)
        outer = Math.max(outer,Math.min(75,Math.max(inner+12,75*Math.sqrt(Math.max(0,1-(dy/54)**2)))))
        roll = Math.max(roll,unit(1-Math.abs(dy+46)/18),.8*unit(1-Math.abs(dy-48)/21))
      }
      if (bed===undefined && !trace) {
        // Cork's arch opens a little to the right of the line of the spillway.
        if (layout.id==='cork') x += 7*Math.sin(f*Math.PI) - 2*(1-f)
        outer -= 10*unit(1-f*6)
        ny *= unit(f*6)
      }
      if (bed!==undefined) roll = Math.max(roll,.67*unit(1-Math.abs(f*route.length-76)/28))
      if (extra && trace) {
        // Through the stone mouth, then over the edge.
        const over = unit(extra/72)*Math.PI/2
        x -= 47*Math.sin(over)
        y += 13*Math.sin(over)+Math.max(0,extra-34)
        nx = Math.sin(over); ny = Math.cos(over)
        fall = unit(extra/50)
        outer += extra*.06
      } else if (extra) {
        x -= 8*unit(extra/85)
        y += extra
        ny *= 1-unit(extra/35)
        fall = 1
        outer += extra*.09
      }
      const above = (gate-f)*n
      const pool = above>=0 && above<9 ? unit(Math.min(above+.3,9-above)) : 0
      const rate = (1+fall*1.85+split*.68+.23*ford)*(1-.45*roll)/(1+2*pool)
      travel += (extra?10:route.length/rows)/rate
      // The extra margin above the ordinary bed allows for a rising head.
      for (const sign of [-1,1]) for (const edge of [0,1]) {
        const w = sign*(edge ? outer+(1-split)*bank : inner)
        positions.push(x+w*nx,y+w*ny)
        span.push(sign*edge*(1+bank*(1-split)/(outer-inner)),travel,fall,ford)
        banks.push(split,roll,(f-gate)*n,extra/252)
      }
      const k = start+i*4
      if (i) for (const j of [k,k+2]) indices.push(j-4,j-3,j,j,j-3,j+1)
    }
    let previousTime = -1, wasClosed = false
    function update(prev: GameState, now: GameState, blend: number, dt:number, intro:number) {
      const before = bed===undefined ? prev.water.trunk : prev.water.beds[bed]
      const after = bed===undefined ? now.water.trunk : now.water.beds[bed]
      const closed = weir>=0 && now.weirs[weir].closed
      let dirty = wasClosed!==closed
      wasClosed=closed
      // A travelling head only in the title mesh. Never write into water.beds.
      const title=now.shell.title && layout.id==='cork' && intro<3.6
      const frontCell=n*(bed===undefined?(intro-.88)/.38:(intro-1.26)/1.11)
      for (let i=0;i<n;i++) {
        const old=levels[i], temp=cold[i], stain=wet[i]
        const level=mix(before[i],after[i],blend)
        levels[i] = title ? mix(unit(frontCell-i)*(1+unit(1-(frontCell-i)/6)),level,unit((intro-2.5)/1.1)) : level
        cold[i] = bed===undefined ? 0 : mix(prev.water.cold[bed][i],now.water.cold[bed][i],blend)
        wet[i] = Math.max(unit(levels[i]*1.65),title||now.t<previousTime?0:wet[i]-dt*.18)
        dirty ||= old!==levels[i] || temp!==cold[i] || stain!==wet[i]
      }
      previousTime = now.t
      if (!dirty) return false
      for (let i=0;i<=end;i++) {
        const cell = Math.max(0,Math.min(n-1,i/12-.5))
        const a = Math.floor(cell), b = Math.min(n-1,a+1), u = cell-a
        const h = mix(levels[a],levels[b],u)
        const chill = mix(cold[a],cold[b],u)
        const damp = mix(wet[a],wet[b],u)
        const front = mix(levels[Math.max(0,a-1)],levels[a],u)-mix(levels[b],levels[Math.min(n-1,b+1)],u)
        const fromGate=i/12-gate*n
        const head=closed ? unit(1-Math.abs(fromGate+1)/9)*unit(.6-fromGate) : 0
        // Overflow at a fixed obstruction is a standing roller, not a bore.
        const bore=closed ? front*unit((fromGate-1.7)/2) : front
        const offset=start*4+i*16
        for (let k=offset;k<offset+16;k+=4) {
          data[k] = h
          data[k+1] = chill
          data[k+2] = damp
          data[k+3] = head ? -head : Math.max(0,bore)
        }
      }
      return true
    }
    // The simulation carries flasks along the bed centre. Divert a flask
    // around a pad, keeping its hit area and pickup splash on the same arm.
    function floatX(x:number,y:number,id:number) {
      for (let i=0;i<pads.length;i++) {
        const at=pads[i].at, dy=Math.abs(y-at[1]-3)
        if (dy>=72) continue
        const shoulder=unit((72-dy)/44)
        const radius=69*Math.sqrt(Math.max(.14,1-(dy/54)**2))
        return mix(x,at[0]+(id%2?radius:-radius),shoulder*shoulder*(3-2*shoulder))
      }
      return x
    }
    /** A flask goes under a plate with the stream. */
    const under = (x:number)=>!!beds && plates.some(p=>Math.abs(x-p.at[0])<66)
    return {route,gate,ledges,levels,update,floatX,under}
  }
  const pieces = [...layout.channels.map(strip),strip(layout.trunk)]
  const data=new Float32Array(span.length)
  const geometry = new Geometry({ attributes: {
    aPosition: { buffer: new Float32Array(positions), format:'float32x2' },
    aBed: { buffer:new Float32Array(span), format:'float32x4' },
    aBanks: { buffer:new Float32Array(banks), format:'float32x4' },
    aDepth: { buffer:data, format:'float32x4' }
  }, indexBuffer:new Uint16Array(indices) })
  root.addChild(new Mesh({geometry, shader}))
  const buffer = geometry.getBuffer('aDepth')
  function frame(prev:GameState,now:GameState,blend:number,dt:number,intro=5) {
    const u = shader.resources.river.uniforms
    const frozen = now.water.frozen>0
    u.uGold = !frozen && now.shell.save.wearing.includes('goldWater') ? 1 : 0
    u.uIce = frozen ? unit(u.uIce+dt*2.4) : 0
    const step = frozen ? 0 : dt
    u.uTime += step
    let changed=false
    for (let i=0;i<pieces.length;i++) if(pieces[i].update(prev,now,blend,step,intro)) changed=true
    if(changed)buffer.update()
  }
  function surge(share:number) {
    shader.resources.river.uniforms.uSurge=share
  }
  function destroy() {
    root.destroy({children:true})
    geometry.destroy(true)
    shader.destroy()
  }
  return {root,pieces,surge,frame,destroy,roads}
}
