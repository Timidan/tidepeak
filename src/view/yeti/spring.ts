import { Container, Graphics, Sprite } from 'pixi.js'

const { sin, cos, PI, max, min } = Math
export const unit = (n:number) => max(0,min(1,n))
export function ease(n:number) { const t=unit(n); return t*t*(3-2*t) }
export function pulse(t:number,a:number,b:number,c:number,d:number) {
  return ease((t-a)/(b-a)) * (1-ease((t-c)/(d-c)))
}

// The shaft is 246 long. The open bowl is 142 from the near hand.
export function swingAt(t:number) {
  const load=pulse(t,0,.14,.15,.26), swing=pulse(t,.15,.29,.32,.60)
  return {x:-15-27*load+24*swing,y:-65-8*load-16*swing,
    angle:.16+.17*load-.67*swing+.12*pulse(t,.40,.48,.49,.60)}
}

export function springs(root:Container, sprite:(parent:Container,key:string,w:number)=>Sprite) {
  const back=root.addChild(new Container())
  back.zIndex=-1
  const front=root.addChild(new Container())
  const wet=sprite(back,'wet',224)
  const jets=[0,1,2].map(i=>{
    const s=sprite(back,'jet'+i,140)
    s.anchor.set(.48,.94)
    return s
  })
  const foam=sprite(front,'foam',200)
  const sheet=front.addChild(new Graphics())
  const spray=Array.from({length:27},()=>sprite(front,'drop',10))
  let drying=9, stoneX=0, stoneY=0, stoneScale=1, stoneFace=1
  return (dt:number,at:number,pop:boolean,splash:boolean,scale:number,face:number)=>{
    back.scale.set(face*scale,scale)
    front.scale.copyFrom(back.scale)
    const base=root.parent
    const x=(base?.x??0)+root.x, y=(base?.y??0)+root.y
    const depth=(base?.scale.x??1)*root.scale.x*scale
    if(pop&&at>.74&&at<1.24) {
      drying=0
      stoneX=x; stoneY=y; stoneScale=depth; stoneFace=face
    } else drying+=dt
    wet.position.set((stoneX-x)*face/depth,(stoneY-y)/depth)
    wet.visible=drying<2.1
    wet.alpha=.7*(1-ease(drying/2.1))
    wet.setSize((235*wet.alpha+45)*stoneScale/depth,(68*wet.alpha+14)*stoneScale/depth)
    wet.scale.x=Math.abs(wet.scale.x)*stoneFace*face
    jets.forEach((s,i)=>{
      const age=at-[.716,.675,.78][i]
      s.visible=pop&&age>0&&age<.63
      if(!s.visible) return
      const fall=ease((age-.19-i*.025)/.38)
      const height=(1-(1-unit(age/.16))**3)*(1-fall)
      s.position.set([-38,4,49][i]+(i-1)*fall*33,1)
      s.skew.x=(1-i)*(.07+fall*.48)
      s.setSize([112,99,117][i]*(.76+height*.24+fall*.42),[142,197,98][i]*height)
    })
    const wash=pop?pulse(at,.17,.31,.34,.51)*.46+pulse(at,.64,.82,1.23,1.5):splash?pulse(at,.51,.55,.565,.60):0
    foam.visible=wash>0
    foam.alpha=wash
    foam.position.set(pop?0:260,0)
    foam.setSize((pop?243:146)*Math.sqrt(wash),(pop?64:32)*wash)
    sheet.clear()
    for(const s of spray) s.visible=false
    if(pop) {
      // Each crest sheds a different spray. The droplets keep falling after the column folds.
      spray.forEach((s,i)=>{
        const j=i%3, t=at-.79-(i*37%17)*.013
        const h=[112,172,72][j]+sin(i*3)*20
        const dx=(j-1)*132+sin(i*17)*155, vy=-75-(i*37%143)
        const y=-h+vy*t+1220*t*t
        if(t<0||y>6) return
        s.visible=true
        s.position.set((j-1)*46+dx*t,y)
        s.rotation=Math.atan2(vy+2440*t,dx)
        s.setSize(8+i%7+7*t,5+i%5)
      })
    }
    if(!splash||at<.222||at>=.6) return
    // Consecutive slices of the sheet leave the moving bowl with different
    // velocities. Thin spots separate first, leaving shorter threads and spray.
    const edge:number[]=[], lip:number[]=[], thread:number[]=[], stream:number[]=[]
    for(let i=0;i<=24;i++){
      const u=i/24, release=.222+.113*u
      const age=at-release
      if(age<0) break
      const grip=swingAt(release)
      const x=grip.x+142*cos(grip.angle), y=grip.y+142*sin(grip.angle)-5
      const life=.31-.073*u+.01*sin(7*u), f=age/life
      if(f>1) continue
      const reach=325-133*u+8*sin(5*u)-x, lift=154-97*u+12*sin(u*4)
      const px=x+reach*f, py=y*(1-f)-lift*4*f*(1-f)
      const width=(7+9*sin(PI*u)+4*cos(17*u))*(1-ease((f-.21)/.41))
      if(f<.64){
        edge.push(px-width*.35,py-width)
        lip.unshift(px+width*.55,py+width)
        if(u>.23&&u<.85) thread.push(px+width*.32,py+width*.45)
      }
      if(f>.19&&f<.68&&i>5&&i<20) {
        const tear=ease((f-.22)/.36)
        stream.push(px+19*tear,py+(28+9*sin(9*u))*tear)
      }
      const split=.29+.19*(1+sin(i*2.7))
      if(f>split||i%7===0){
        const s=spray[i], flight=max(0,f-(i%7?split:0))
        const vx=sin(i*37)*72, vy=cos(i*13)*74
        s.visible=true
        s.position.set(px+flight*vx,py+flight*vy)
        s.rotation=Math.atan2(-y+lift*4*(2*f-1)+vy,reach+vx)
        s.setSize((12+sin(i*19)*5)*(1.5-flight),5+i%5)
      }
    }
    if(stream.length>=4) {
      sheet.poly(stream,false).stroke({width:7,color:0x1195a9,cap:'round'})
      sheet.poly(stream,false).stroke({width:3,color:0xadffff,cap:'round'})
    }
    if(edge.length>=4){
      sheet.poly(edge.concat(lip)).fill(0x0fcbd7).stroke({width:1.7,color:0x165671,join:'round'})
      sheet.poly(edge,false).stroke({width:3,color:0xeaffff,cap:'round'})
      if(thread.length>=4) sheet.poly(thread,false).stroke({width:4,color:0x96ffff,cap:'round'})
    }
  }
}
