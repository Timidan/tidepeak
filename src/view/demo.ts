import { Texture } from 'pixi.js'
import cork from '../data/levels/cork.json'
import { CELLS, STEP, TRUNK_CELLS, type GameEvent, type GameState, type Layout, type Prices, type Side, type TowerKind, type Traits } from '../shared/seam.ts'
import { createView } from './index.ts'
import { mix, path, unit } from './stage/path.ts'
import { standins, testGround, testLayout } from './stage/standins.ts'

const params = new URLSearchParams(location.search)
const mock = params.has('test')
const layout = mock ? testLayout() : cork as Layout
const view = createView(mock ? {parts:standins,painting:Texture.from(testGround(layout))} : undefined)
const roads = layout.roads.map(path), channels = layout.channels.map(path)
const gates = channels.map((r,i)=>r.nearest(...layout.weirs[i]).f)
const costs:Prices['upgrade'] = {siphon:[70,100],mortar:[85,120],bell:[80,110],wheel:[60,100]}
const prices:Prices = {build:{siphon:85,mortar:125,bell:110,wheel:100},upgrade:costs,final:costs,portableWeir:65}
const crew:Traits[] = ['White','Orange','Gray'].map((fur,i)=>({id:i+1,fur,eyes:i===2?'Ice Laser':'Normal',head:i===1?'Storm Cloud':'None',mouth:'Blue Smile',clothes:'None',aura:'None',face:'Blue'}))
let flip = false, picked = false
const toggled = [false,false]
const shell: GameState['shell'] = {title:false,paused:false,speed:1,sound:false,best:0}
let goal = roads[0].at(.51), from = goal, start = 0, time = 0
const inputs:GameEvent[] = []
const host = document.querySelector('main')!
await view.start(host,layout,prices,c=>{
  host.dataset.command = JSON.stringify(c)
  if (c.c==='pause') shell.paused=!shell.paused
  if (c.c==='speed') shell.speed=shell.speed===1?2:1
  if (c.c==='sound') shell.sound=!shell.sound
  if (c.c==='valve') flip=!flip
  if (c.c==='weir') toggled[c.side]=!toggled[c.side]
  if (c.c==='lofi') {from=[state.lofi.x,state.lofi.y];goal=[c.x,c.y];start=time}
  if (c.c==='pickup' && state.drops[0]) {picked=true;inputs.push({...state.drops[0],e:'pickup'})}
})

function scene(t:number):GameState {
  const valve:Side = (t>=14 && t<34)!==flip?1:0
  const closed = (t>=4 && t<9)!==toggled[0]
  const frozen = t>=23 && t<29 ? 29-t : 0
  const cells = (fn:(f:number)=>number) => Float32Array.from({length:CELLS},(_,i)=>fn((i+.5)/CELLS))
  function volume(side:Side) {
    return cells(f=>{
      const d = t-(t<14? -8:t<34?14:34)
      const full = side===valve
      const wet = unit(.5+5*(d*.19-f))
      const normal = (full?wet:1-wet)*(t>31?1.55:1)
      if (side) return normal
      if (closed) return f<=gates[0]?1+2*unit((t-4)*.6):1-unit((t-4)*.55)
      if (t>=9 && t<14) {
        const front = gates[0]+(t-9)*.31-f
        return unit(1+front*13)*(normal+1.75*Math.exp(-((front*12)**2)))
      }
      return normal
    })
  }
  const k = unit((t-start)/1.2), step = k*k*(3-2*k)
  const [dx,dy] = channels[valve].at(.38+.06*Math.sin(.65*t))
  const s:GameState = {t,shell:{...shell},phase:'wave',wave:t<31?1:2,waves:2,countdown:0,lives:12,maxLives:12,shards:340,
    valve,valveReady:0,weirs:[closed,toggled[1]],weirReady:[0,0],crew,coming:[[],[]],cards:[],offer:[],supply:{portableWeir:1},
    cork:unit((t-30.8)*5),surge:0,pressure:t>31?2:1,beat:t*85/60,portable:[],plugs:[],
    water:{trunk:new Float32Array(TRUNK_CELLS).fill(1),side:[volume(0),volume(1)],
      cold:[cells(()=>0),cells(f=>t>18&&t<29?unit((t-18)*.6-f):0)],frozen},
    soaking:[{yeti:crew[2],tub:1},{yeti:crew[1],tub:6}],shots:[],enemies:[],patches:[],towers:[],
    drops:picked?[]:[{id:45,side:valve,x:dx,y:dy}],
    lofi:{x:mix(from[0],goal[0],step),y:mix(from[1],goal[1],step),face:goal[0]<from[0]?-1:1,
      act:t>=35.2&&t<36.7?'pop':k<1?'walk':t%6<.6?'splash':'idle',at:t>=35.2&&t<36.7?t-35.2:t%6,pop:unit(t/35)}}
  for (let i=0;i<17;i++) {
    const boss=i===16, side:Side=i%2?1:0, age=t-(boss?40:i*2.8-13)
    if (age<0) continue
    const pos=boss?age/34:Math.min(1,age/23)
    if (!boss && i%3===1 && age>=18) {
      s.soaking.push({yeti:crew[i%3],tub:[8,3,9,5,7,0][Math.floor(i/3)]})
      continue
    }
    if (pos>=1) continue
    const [x,y] = roads[side].at(pos)
    s.enemies.push({id:i,kind:boss?'volcanic':i%4===0?'boilover':i%3===2?'sprinter':'walker',side,x,y,pos,
      heat:100-85*pos,max:100,wet:0,stun:0,slow:0,frozen:side?frozen:0,yeti:crew[i%3]})
  }
  const kinds:TowerKind[] = ['siphon','mortar','wheel','bell']
  for (const [i,pad] of [1,5,8,2].entries()) {
    if (i===3 && t<3) continue
    const [x,y]=layout.pads[pad].at
    const target=s.enemies.find(e=>e.side===layout.pads[pad].side)
    const aim=target?Math.atan2(target.y-y,target.x-x):0
    s.towers.push({id:i,pad,x,y,kind:kinds[i],level:t<12?1:t<20?2:3,final:t>=32?i===2?2:1:0,
      aim,power:valve===layout.pads[pad].side?1:.12,cooldown:0,range:275,blinded:0,yeti:crew[2-i]??null})
    const u=((t+i*.5)%2)/[.45,.83,.49,1][i]
    if (!target || i===3 || u>1) continue
    s.shots.push({id:i,kind:i===1?'slush':i===2?'spray':t%10<2?'beam':'jet',x:mix(x,target.x,u),y:mix(y,target.y,u),
      z:90-55*u+(i===1?760*u*(1-u):0),tx:target.x,ty:target.y})
  }
  if (t>=45 && t<54) s.portable.push({side:1,cell:33,left:54-t})
  if (t>=48 && t<56) s.plugs.push({side:0,cell:34,left:56-t})
  return s
}

function changes(p:GameState,s:GameState):GameEvent[] {
  const events=inputs.splice(0)
  if (p.weirs[0]!==s.weirs[0]) events.push(s.weirs[0]?{e:'weir',side:0,closed:true}:{e:'burst',side:0,volume:6})
  if (p.valve!==s.valve) events.push({e:'valve',side:s.valve})
  if (!p.water.frozen && s.water.frozen) events.push({e:'freeze'})
  if (s.cork===1 && p.cork<1) events.push({e:'cork'})
  const crosses = (t:number)=>p.t<t&&s.t>=t
  if (crosses(36)) events.push({e:'pop',x:s.lofi.x,y:s.lofi.y,r:250})
  if (crosses(40)) events.push({e:'boss',enemy:s.enemies.find(e=>e.kind==='volcanic')!})
  if (crosses(48)) events.push({e:'dry',side:0})
  if (crosses(3)) events.push({e:'build',tower:3,x:s.towers[3].x,y:s.towers[3].y})
  if ([12,20,32].some(crosses)) for (const t of s.towers) events.push({e:'upgrade',tower:t.id,x:t.x,y:t.y})
  for (const enemy of p.enemies) if (!s.enemies.some(e=>e.id===enemy.id)) {
    const seat=s.soaking[p.soaking.length]
    events.push(seat?{e:'cooled',enemy,tub:seat.tub}:{e:'leak',enemy})
  }
  for (const a of s.shots) if (!p.shots.some(b=>a.id===b.id)) events.push({e:'fire',tower:a.id,kind:s.towers[a.id].kind,x:a.tx,y:a.ty})
  for (const a of p.shots) if (!s.shots.some(b=>a.id===b.id)) events.push({e:'hit',kind:a.kind,amount:35,x:a.tx,y:a.ty})
  if (Math.floor(p.t/4)!==Math.floor(s.t/4)) events.push({e:'ring',tower:3,x:s.towers[3].x,y:s.towers[3].y,r:280})
  if (p.t%6<.28 && s.t%6>=.28) events.push({e:'splash',x:s.lofi.x+64,y:s.lofi.y})
  return events
}

time = Math.max(0,Math.min(59.9,Number(params.get('at'))||0))
let state=scene(time), prev=state, last=performance.now(), carry=0
function frame(ms:number) {
  const dt=shell.paused?0:Math.min(.15,(ms-last)/1000)*shell.speed
  last=ms
  carry+=dt
  const events:GameEvent[]=[]
  while (carry>=STEP) {
    carry-=STEP
    time=(time+STEP)%60
    prev=state
    if (time<STEP) {flip=picked=false;toggled.fill(false);start=0;from=goal=roads[0].at(.51);prev=scene(0)}
    state=scene(time)
    events.push(...changes(prev,state))
  }
  state.shell={...shell}
  host.dataset.at=time.toFixed(2)
  view.frame(prev,state,events,carry/STEP,dt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
