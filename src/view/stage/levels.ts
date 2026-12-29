import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import { CELLS, type GameEvent, type GameState, type Layout, type LevelId, type Pt } from '../../shared/seam.ts'
import pieces from '../yeti/atlas.json'
import { brush } from '../fx/art.ts'
import type { streams } from '../water/index.ts'
import { mix, unit } from './path.ts'
import { WORLD } from './wide.ts'

const {cos,sin,PI}=Math
// Mouth, first shelf, then the pool below the tall western face.
const falls:Pt[][]=[[[0,0],[-7,70],[31,178]],[[0,0],[36,50]],[[0,0],[-36,38]]]
const parts:Record<LevelId,string[]>={
  cork:[], glass:['plug','plug-open','crack'], baths:['vent'], drydock:['rudder','waterline','tide'],
  cistern:['lock','pip'], whirl:['swirl','rim'], cascade:['scale-post','scale-beam','pan-heat','pan-water'],
  dam:['burst','rubble']
}
const loaded=new Map<string,Promise<Record<string,Texture>>>()

// The level painters' strips use three equal frames, left to right.
export function loadDetails(id:LevelId) {
  const prior=loaded.get(id)
  if(prior)return prior
  const tiles:Record<string,Texture>={}
  const ready=Promise.all(parts[id].map(async key=>{
    const tex=await Assets.load<Texture>('art/levels/'+id+'/parts/'+key+'.webp')
    tex.source.autoGenerateMipmaps=true
    tiles[key]=tex
    if(key==='vent'||key==='lock'||key==='crack'||key==='burst'){
      const width=tex.width/3, rows=key==='burst'?4:1, height=tex.height/rows
      for(let j=0;j<3*rows;j++)tiles[key+j]=new Texture({source:tex.source,frame:new Rectangle(width*(j%3),height*Math.floor(j/3),width,height)})
    }
  })).then(()=>tiles)
  loaded.set(id,ready)
  return ready
}

export function terraces(layout:Layout,river:ReturnType<typeof streams>,floor:Container,air:Container) {
  const {spots,id}=layout
  const whirl=id==='whirl'?floor.addChild(new Container()):undefined
  const pool=whirl?.addChild(new Sprite({anchor:.5,visible:false}))
  if(whirl){whirl.position.set(...spots[0]);whirl.scale.y=WORLD.wide?.66:.6}
  const base=brush(floor,whirl?86:20), top=brush(air,id==='glass'?154:id==='cork'?0:64)
  let tiles:Record<string,Texture>|undefined
  loadDetails(id).then(t=>{tiles=t})
  const spotsAt=spots.map(([x,y])=>{
    let best=Infinity,bed=0,cell=0
    for(let b=0;b<layout.channels.length;b++){
      const hit=river.pieces[b].route.nearest(x,y)
      if(hit.distance<best){best=hit.distance;bed=b;cell=Math.min(CELLS-1,Math.floor(hit.f*CELLS))}
    }
    return {bed,cell,age:0}
  })
  const {gx,gy}=WORLD, point:Pt=[0,0], wet=new Float32Array(layout.pads.length)
  let time=0, radius=380, angle=0, velocity=0, strike=5
  function reset(){
    for(const p of spotsAt)p.age=0
    wet.fill(0)
    radius=380;angle=velocity=time=0;strike=5
  }
  function sheet(x:number,y:number,w:number,h:number,amount:number) {
    if(amount<=0)return
    const width=w*(.39+.61*amount), height=h*unit(amount*3)
    top('sheet',x,y+height*.5,width*(1+.047*sin(time*11)),height*1.14,0,.83)
    if(w>30)top('waterline',x,y+4,width*1.02,19,0,.74)
    for(let j=0;j<7;j++){
      const u=(time*(2.1+j*.07)+j*.351)%1
      top('drop',x+width*.32*sin(j*7),y+u*u*height,4+width*.025,7+22*u,PI,.84)
      const side=j%2?1:-1
      top('drop',x+side*width*(.18+u*(.31+j*.033)),y+height-1.31*width*u*(1-u),6,10,side*(u*3-.4),1-u*u)
    }
    top('wake',x,y+height,width*(1.67+.15*sin(time*16)),width*.55,0,.98)
  }
  function frame(now:GameState,events:GameEvent[],dt:number,reduced:boolean){
    const w=now.twist, art=tiles
    time+=dt*(reduced?.22:1)
    const flowing=now.water.frozen<=0
    if(w.k==='glass'&&art?.plug){
      for(let i=0;i<spots.length;i++){
        const [x,y]=spots[i],tap=spotsAt[i],p=w.plugs[i]
        const u=unit(Math.min(5-p.open,p.open)*4.3)
        if(u){
          const level=river.pieces[tap.bed].levels[Math.max(0,tap.cell-1)]
          top(art['plug-open'],x,y,90,70)
          if(flowing)sheet(x,y,107,84,unit(level*1.2)*u)
        }
        top(art.plug,x-31*u,y-63*u*(1.48-u*.48),90,70,-.39*u)
      }
      for(const c of w.cracks){
        const bed=river.pieces[c.bed]
        const [x,y]=bed.route.at((c.cell+.5)/CELLS,point)
        let stage=2
        for(const tap of spotsAt)if(tap.bed===c.bed && Math.abs(tap.cell-c.cell)<2){
          tap.age+=dt
          stage=Math.min(2,Math.floor(tap.age*7))
        }
        top(stage===0?art.crack0:stage===1?art.crack1:art.crack2,x+24,y+29,160,120)
        if(flowing)sheet(x+24,y+29,22,82,unit(bed.levels[c.cell]*1.3))
      }
    }else if(w.k==='baths'&&art?.vent){
      for(let i=0;i<w.vents.length;i++){
        const [x,y]=spots[i],v=w.vents[i],heat=v.doused?0:v.rise
        const heave=heat**3*(reduced?0:sin(32*time+i))
        const blast=unit(Math.min(1.2-v.blow,v.blow)*6)
        base(art.vent0,x,y,170,120,0,1,v.doused?0x7cadd4:0xffffff)
        if(heat>0&&!blast)base(art.vent1,x+3*heave,y-5*heat,170,120+12*heat+5*heave,0,unit(heat*1.4))
        if(blast){
          base(art.vent2,x,y,170,120,0,blast)
          top('geyser',x,y-95*blast,142*blast,243*blast,0,.68)
        }
        for(let j=0;j<7;j++){
          const u=(time*(.54+1.36*blast)+j*.31+i*.47)%1
          const size=32+u*(44+blast*90)
          top('glow',x+cos(j*8+u)*size*.37+33*u*u,y-14-u*(34+69*heat+245*blast),size,size*1.18,0,
            (.09+.41*heat+.68*blast)*sin(PI*u),v.doused?0xc7eeff:0xfff3df)
        }
      }
    }else if(w.k==='drydock'&&art?.rudder){
      const wash=70+640*w.tide-3*sin(time*3), y=2400-wash // the tide climbs with the road: from below, or from the left
      if(WORLD.wide){
        base('inlet',(wash-86)/2,WORLD.h/2,WORLD.h,wash+14,PI/2,.65)
        if(art.tide)top(art.tide,wash-36,WORLD.h/2,160,WORLD.h)
      }else{
        base('inlet',540,(y+2450)/2,1080,2450-y,0,.65)
        top(art.waterline,540,y+36,1080,160)
      }
      for(let j=0;j<layout.pads.length;j++){
        const [a,b]=layout.pads[j].at
        if(WORLD.wide?a<wash+15:b>y-15){
          wet[j]=1
          top('waterline',a,b-4,163,53,0,.9)
        }else if(wet[j]>0){
          const u=wet[j]=unit(wet[j]-dt*.43)
          base('waterline',a,b+10,148,45,0,u)
          for(let k=0;k<4;k++){
            const f=(time*2.5+j*.33+k*.27)%1
            top('drop',a+49*sin(k*2+j),b+18+37*f*f,6,7+9*f,PI,u*(1-f*f))
          }
        }
      }
      const a=mix(2.52,4,w.rudder)+(WORLD.wide?PI/2:0)+.027*sin(time*3)*sin(PI*w.rudder)
      const [x,b]=spots[0]
      top(art.rudder,x+77*cos(a)-63*sin(a),b+77*sin(a)+63*cos(a),210,182,a)
    }else if(w.k==='cistern'&&art?.lock){
      for(let i=0;i<w.locks.length;i++){
        const q=w.locks[i], [x,y]=layout.pads[q.pad].at, tap=spotsAt[i]
        if(q.open&&tap.age>=.67)continue
        if(q.open)tap.age+=dt
        const u=q.open?unit((tap.age-.15)/.51):0
        base(q.pips>=2?art.lock2:q.pips?art.lock1:art.lock0,x,y-32,190,170,0,1-unit(u*4))
        for(let j=-1;j<=1;j++) base(art.pip,x+40*j,y+29-j*j*6,40,40,0,1-u,j+1<q.pips?0xffffff:0x33465a)
        if(u)for(let j=0;j<10;j++){
          const size=22+9*sin(j*4),spread=reduced?.2:1
          top('fang',x+sin(j*5)*(23+u*106*spread),y-72+71*u*u-343*spread*u*(1-u)*cos(j*3),size,size*1.7,j+u*5,1-u*u)
        }
      }
    }else if(w.k==='whirl'&&pool&&art?.swirl){
      const [x,y]=spots[0]
      pool.texture=art.swirl;pool.visible=true
      const across=WORLD.wide?340:470
      pool.setSize(across,across)
      if(flowing)pool.rotation=reduced?time:w.turn
      radius+=(300+80*w.ring-radius)*unit(dt*(reduced?20:5))
      for(let j=0;j<46;j++){
        const a=j*PI/23+pool.rotation*.27, c=cos(a),s=sin(a)
        const h=(37+11*sin(a*9-time*4)+5*cos(j*7))*w.power
        const r=radius+4*sin(a*8+time*2)+3*sin(a*15-time*3)
        const xx=x+r*c*gx, yy=y+r*s*gy
        base('crest',xx,yy-h*.19,h,Math.hypot(gx*s,gy*c)*radius*.237,Math.atan2(gx*s,gy*c),.86)
        if(j%3===1&&flowing){
          const u=(time*1.8+j*.75)%1
          base('splash',xx-19*s*u,yy-14,32,41,a, .63*sin(PI*u))
          base('drop',xx-26*s*u,yy-2*h*u*(1-u),7,10,-s,1-u)
        }
      }
      top(art.rim,x,y+118,110,100)
    }else if(w.k==='cascade'&&art?.['scale-post']){
      const [x,y]=spots[0], beam=y-154
      const target=w.level?0:(w.water-w.heat)*.43
      for(let left=dt;left>0;left-=1/60){
        const step=Math.min(1/60,left)
        velocity+=((target-angle)*57-velocity*8)*step
        angle+=velocity*step
      }
      for(const e of events) if(e.e==='fill'){strike=0;velocity=-1.35}
      const a=reduced?target:angle+(w.level?.013*sin(time*35):0)
      base(art['scale-post'],x,y-96,170,220)
      base(art['scale-beam'],x,beam,260,50,a)
      for(let side=-1;side<=1;side+=2){
        const xx=x+117*side*cos(a),yy=beam+60+117*side*sin(a)
        base(side<0?art['pan-heat']:art['pan-water'],xx,yy,110,120)
        for(let j=0;j<5;j++){
          const u=(time*(1.42+j*.13)+j*.415)%1
          if(side<0)base('glow',xx+21*sin(j*8+u),yy+28-69*u,16+u*25,24+u*26,0,w.heat*sin(u*PI),0xffba65)
          else base('drop',xx+u*48*cos(j*7),yy+29-101*u*(1-u),6,9,PI*u,w.water*(1-u*u))
        }
      }
      if(strike<1.29){
        strike+=dt
        for(let b=0;b<layout.channels.length;b++)for(let j=0;j<5;j++){
          const u=unit((strike-.08*j)*1.24)
          const [a,c]=river.pieces[b].route.at(u,point)
          const lift=sin(PI*u)
          if(!j)top('splash',a,c-63*lift,186,192,b?.13:-.13,0.96*lift)
          else top('drop',a+34*sin(j*31),c-(48+11*j)*lift,11,23,PI+.13*j,lift)
          top('wake',a,c,163-9*j,63+6*j,sin(j)*.21,lift*(1-.13*j))
        }
      }
    }else if(w.k==='dam'&&art?.burst){
      for(const pad of w.smashed){
        const p=layout.pads[pad]
        if(p)base(art.rubble,p.at[0],p.at[1],170,130,.07*sin(pad))
      }
      for(let i=0;i<w.cracks.length;i++){
        const flow=w.cracks[i].flow
        if(!flow)continue
        const [x,y]=spots[i], t=time+i*1.54
        const jet=unit((flow-.17)*5), burst=unit((flow-.59)*4)
        const width=.64+.36*jet, length=.45+.55*jet, split=.69+.31*unit(flow*5)
        base(art['burst'+i],x,y+76*split,220*split,264*split)
        if(flow<=.01)continue
        const wet=unit((flow-.01)*12)
        if(jet<1)top(art['burst'+(3+i)],x,y+76*wet,220,264*wet,0,wet*(1-jet))
        if(jet){
          top(art['burst'+(6+i)],x,y+76*length,220*width,264*length,0,jet)
          if(burst)top(art['burst'+(9+i)],x,y+76*length,220*(.81+.19*burst),264*length,0,burst)
        }
        const force=.24+.36*jet+.4*burst
        top('wake',x,y-3,106*force,48*force,.07*sin(t*7),wet)
        if(!flowing)continue
        for(let k=1;k<falls[i].length;k++){
          const [a,b]=falls[i][k-1], [dx,dy]=falls[i][k]
          if(k>1&&!jet)break
          const reach=jet?length:.68*wet
          const px=x+dx*width,py=y+dy*reach
          for(let j=0;j<4;j++){
            const u=(t*(2.2+.14*j)+j*.367+k*.41)%1
            const v=u*(.43+.57*u)
            const edge=sin(j*11+k)*force
            const xx=x+mix(a,dx,Math.sin(u*1.57))*width+edge*(17+11*sin(PI*u))
            top('drop',xx,y+mix(b,dy,v)*reach,3+4*force,6+19*force*u,
              PI-Math.atan2((dx-a)*(1-u),u*(dy-b)),wet*sin(PI*u))
            if(!jet)continue
            const side=j%2?1:-1
            top('drop',px+side*(10+u*(28+j*5))*force,py+u*6-(77+13*j)*u*(1-u)*force,
              4+3*force,6+5*force,side*(u*2.7+.28),jet*(1-u*u))
          }
          if(!jet)continue
          const span=(i?92:k===1?87:102)*force
          if(k===falls[i].length-1)top('waterline',px,py+3,span,span*.24,i*.07,.64*jet)
          top('wake',px+3*sin(t*11),py-6,span,span*(.36+.046*sin(t*16+k)),0,jet)
        }
      }
    }
    base.end();top.end()
  }
  return {frame,reset}
}

// Trace the *current* pose, including loose gear and feet, through the glass.
// One small shared alpha plate for the spans, updated at animation cadence.
export function throughIce(sky:Container,layout:Layout) {
  const side=128, slots=8
  function canvas(w:number,h:number){
    const el=document.createElement('canvas')
    el.width=w;el.height=h
    return el.getContext('2d')!
  }
  const pen=canvas(side,side), plate=canvas(side*slots,side)
  const atlas=Texture.from(plate.canvas)
  const rims=Array.from({length:slots},(_,i)=>{
    const frame=new Rectangle(side*i,0,side,side)
    const sprite=sky.addChild(new Sprite(new Texture({source:atlas.source,frame})))
    sprite.anchor.set(.5,.91)
    sprite.visible=false
    return {sprite,id:-1}
  })
  let lights:Container
  function trace(node:Container){
    if(node===lights)return
    if(!node.visible||!node.renderable||node.alpha<.26)return
    node.updateLocalTransform()
    const m=node.localTransform
    pen.save()
    pen.transform(m.a,m.b,m.c,m.d,m.tx,m.ty)
    if(node instanceof Sprite){
      const {source,frame,orig,trim}=node.texture
      const steam=frame.x===pieces.rect.steam[0] && frame.y===pieces.rect.steam[1]
      if(!steam && source.resource?.width)pen.drawImage(source.resource,frame.x,frame.y,frame.width,frame.height,
        (trim?.x??0)-node.anchor.x*orig.width,(trim?.y??0)-node.anchor.y*orig.height,frame.width,frame.height)
    }else for(const part of node.children)trace(part)
    pen.restore()
  }
  let n=0, age=1, dirty=false
  function show(id:number,rig:Container,height:number,x:number,y:number,scale:number){
    let opacity=0
    for(const [a,b] of layout.spots)opacity=Math.max(opacity,unit((136-Math.hypot(x-a,(y-b)*1.5))/55))
    if(!opacity||n===slots)return
    const rim=rims[n], at=n++*side, s=rim.sprite
    const width=height*1.56
    if(age>.07||rim.id!==id){
      dirty=true;rim.id=id
      pen.clearRect(0,0,side,side)
      pen.save()
      pen.translate(side/2,side*.91)
      pen.scale(side/width,side/width)
      lights=rig.children[0].children[1]
      trace(rig)
      pen.restore()
      plate.clearRect(at,0,side,side)
      for(let k=0;k<8;k++)plate.drawImage(pen.canvas,at+2.1*cos(k*PI/4),2.1*sin(k*PI/4))
      plate.globalCompositeOperation='source-atop'
      plate.fillStyle='#ff993d'
      plate.fillRect(at,0,side,side)
      plate.globalCompositeOperation='destination-out'
      plate.globalAlpha=.86
      plate.drawImage(pen.canvas,at,0)
      plate.globalAlpha=1
      plate.globalCompositeOperation='source-over'
    }
    s.visible=true;s.alpha=.95*opacity
    s.position.set(x,y);s.setSize(width*scale)
  }
  function end(dt:number){
    if(dirty){atlas.source.update();age=0;dirty=false}
    age+=dt
    for(let i=n;i<slots;i++){rims[i].sprite.visible=false;rims[i].id=-1}
    n=0
  }
  return {show,end,destroy(){atlas.destroy(true)}}
}
