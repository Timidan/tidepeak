import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { yeti } from '../../../shared/book.ts'
import { loadOnes, makeYeti, sprite } from '../../yeti/index.ts'
import { art, still, ui } from './common.ts'

export function layer(parent:Container,path:string,x:number,y:number,w:number,h:number){
  const s=parent.addChild(new Sprite())
  s.position.set(x,y)
  function paint(t:Texture){
    if(s.destroyed)return
    s.texture=t
    s.setSize(w,h)
  }
  if(Assets.cache.has(path))paint(Assets.get(path))
  else void Assets.load<Texture>(path).then(paint)
  return s
}

// A few curls from the rig's steam sheet, moving apart as they rise.
export function steam(parent:Container,x:number,y:number,size:number,n:number){
  const curls=Array.from({length:n},()=>sprite(parent,'steam',size))
  return (time:number,heat:number)=>{
    for(let i=0;i<n;i++){
      const puff=curls[i],u=(i*.618+time/(1.7+.21*(i%5)))%1
      puff.alpha=heat*Math.sin(u*Math.PI)*(.56-.28*u)
      puff.position.set(x+size*((i%2?1:-1)*(.8+.23*(i%3))+.42*Math.sin(6*u+i)+u*u),y-size*(u*1.6+.09*Math.cos(i)))
      puff.rotation=.4*Math.sin(5*u+i)
      puff.width=size*(.27+u)
      puff.height=puff.width*(1.31-.22*u)
    }
  }
}

const unit=(n:number)=>Math.max(0,Math.min(n,1))
export function basin(stage:Container,close:boolean){
  const lamps=[[-13,24,110],[310,39,95]].map(([x,y,size])=>{
    const post=stage.addChild(new Container())
    post.position.set(x,y)
    post.scale.set(size/220)
    layer(post,art('snowLanterns'),0,0,215,220)
    return post.addChild(new Graphics().poly([49,78,121,75,121,109,98,120,49,117]).fill(0x292637)
      .rect(60,84,26,27).rect(102,84,12,24).fill(0x546076)
      .moveTo(72,83).lineTo(72,113).moveTo(108,83).lineTo(108,110)
      .moveTo(59,92).lineTo(87,94).moveTo(60,101).lineTo(87,103).stroke({width:3,color:0x322534}))
  })
  layer(stage,art('spring'),0,0,400,340)
  const water=layer(stage,art('spring-water'),53,97,294,108)
  water.mask=stage.addChild(new Graphics().ellipse(200,151,147,54).fill(0xffffff))
  const ice=layer(stage,art('spring-ice'),0,0,400,340)
  ice.anchor.set(.5);ice.position.set(200,170)
  const bath=stage.addChild(new Container())
  bath.mask=stage.addChild(new Graphics().rect(-100,-180,600,334).ellipse(200,151,123,26).fill(0xffffff))
  const rings=Array.from({length:3},(_,i)=>stage.addChild(new Graphics()
    .arc(0,0,75+i*3,.23+i*.48,2.7+i*.65).stroke({width:3,color:0xe1ffff})
    .moveTo((75+i*3)*Math.cos(4.8+i*.15),(75+i*3)*Math.sin(4.8+i*.15))
    .arc(0,0,75+i*3,4.8+i*.15,5.74+i*.23).stroke({width:2,color:0xb9ffff})))
  const spray=Array.from({length:8},()=>stage.addChild(new Graphics().ellipse(0,0,2,4).fill(0xd6ffff)))
  const mist=steam(stage,200,149,68,7)
  let actor:ReturnType<typeof makeYeti>|undefined,chosen:number|null=null
  function choose(id:number|null){
    actor?.destroy();actor=undefined;chosen=id
    const traits=id===null?null:yeti(id)
    if(!traits)return
    function sit(){
      if(bath.destroyed||chosen!==id)return
      actor=makeYeti(traits!)
      bath.addChild(actor.root)
      actor.root.scale.set(144/actor.height)
    }
    if(traits.one)void loadOnes().then(sit)
    else sit()
  }
  const pour=close?spillways(stage):null
  let time=.6,heat=-1
  return (dt:number,warm:boolean,id:number|null,sent=false)=>{
    if(still.matches)dt=0
    time+=dt
    const goal=Number(warm)
    if(heat<0||still.matches)heat=goal
    else heat+=Math.sign(goal-heat)*Math.min(Math.abs(goal-heat),dt/.66)
    const rise=unit(heat*1.45),u=rise*rise*(3-2*rise)
    water.y=97+35*(1-u)
    water.tint=(Math.round(46+209*u)<<16)+(Math.round(77+178*u)<<8)+Math.round(116+139*u)
    ice.alpha=1-unit((heat-.09)*1.85)
    ice.setSize(400+u*12,340-u*28)
    lamps[0].alpha=1-unit((heat-.26)*7)
    lamps[1].alpha=1-unit((heat-.46)*9)
    if(id!==chosen&&(heat===0||id!==null))choose(id)
    if(actor)actor.root.visible=heat>0
    if(actor&&heat>0){
      const p=unit((heat-.16)/.72),land=p>.87
      actor.root.alpha=unit(heat*10)
      actor.pose(land?'tub':'walk',1)
      actor.root.rotation=land?0:.21*Math.sin(p*Math.PI)-.1*(1-p)
      // Match the height of the two poses as the legs go under.
      const crouch=7*Math.sin(unit(heat/.16)*Math.PI)
      const sink=9*Math.sin(unit((heat-.85)/.15)*Math.PI)
      actor.root.position.set(69+131*p,127+crouch+86*p*p-20*Math.sin(p*Math.PI)-(land?31:0)+sink)
      actor.tick(dt,0)
    }
    for(let i=0;i<spray.length;i++){
      const d=spray[i],p=unit((heat-.72-i*.009)/.21)
      d.visible=!!actor&&p>0&&p<1
      d.position.set(184+(i%2?1:-1)*(44+(18+i*4)*p),163-(13+7*(i%4))*4*p*(1-p))
      d.rotation=(i%2?1:-1)*p
    }
    for(let i=0;i<rings.length;i++){
      const r=rings[i],p=(time/(1.32+i*.14)+i*.38)%1
      r.alpha=u*(.82-.14*i)*Math.sin(Math.PI*p)
      r.position.set(200,166+2*Math.sin(i+time*3))
      r.scale.set(.78+.88*p,.1+.19*p)
    }
    mist(time,u)
    pour?.(dt,sent&&!still.matches)
  }
}

function spillways(stage:Container){
  stage.addChild(new Graphics().ellipse(70,313,52,10).ellipse(342,317,38,8).fill({color:0x221222,alpha:.54}))
  layer(stage,ui('well'),18,238,96,83)
  layer(stage,art('spring-jar'),301,245,73,70)
  const streams=[[104,211,68,240,268,18],[287,209,338,238,255,6]].map(([x,y,lx,ly,end,w])=>{
    const slide=stage.addChild(new Graphics())
    slide.rotation=Math.atan2(ly-y,lx-x)
    const length=Math.hypot(lx-x,ly-y)
    for(const [width,color] of [[w,0x16c8e7],[w*.41,0xc5ffff]]){
      slide.rect(0,-width/2,length,width).fill(color)
    }
    const fall=stage.addChild(new Graphics().rect(-w/2,0,w,end-ly).fill(0x13c0df)
      .rect(-w*.31,0,w*.38,end-ly).fill(0xd6ffff))
    const drops=Array.from({length:w>10?9:4},()=>stage.addChild(new Graphics().ellipse(0,0,1.8,3).fill(0xacffff)))
    return (t:number)=>{
      const a=unit(t/.19),b=unit((t-.31)/.14)
      slide.position.set(x+(lx-x)*b,y+(ly-y)*b)
      slide.scale.x=a-b
      const tail=unit((t-.45)/.1)**2
      fall.position.set(lx,ly+tail*(end-ly))
      fall.scale.y=unit((t-.19)/.11)**2-tail
      for(let i=0;i<drops.length;i++){
        const d=drops[i],p=unit((t-.3-i*.022)/.17)
        d.visible=p>0&&p<1
        d.position.set(lx+(i%2?1:-1)*(10+i)*p,end-(10+i%4*4)*4*p*(1-p))
        d.rotation=(i%2?1:-1)*p
      }
    }
  })
  let elapsed=0.7
  return (dt:number,sent:boolean)=>{
    if(!sent&&elapsed>.7)return
    elapsed=sent?0:still.matches?1:elapsed+dt
    streams[0](elapsed);streams[1](elapsed-.033)
  }
}
