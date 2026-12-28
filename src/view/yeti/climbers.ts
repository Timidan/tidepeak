import { Container } from 'pixi.js'
import type { Body, Dresses, Sheet } from './dress.ts'
import { ease, unit } from './spring.ts'
import rect from './climbers.json' with { type: 'json' }

export const sheets: Sheet[] = [{url:'art/yeti/climbers.webp',rect}]
export const dresses: Dresses = {}
const {sin,cos,PI}=Math

function piece(b:Body,parent:Container,key:string,x=0,y=0) {
  const name='cl_'+key
  return b.sprite(parent,name,sheets[0].rect[name][2]/2,undefined,x,y)
}
// Transform a painted socket into the frame of its parent.
function pin(c:Container,x:number,y:number) {
  const a=c.rotation
  return {x:c.x+x*cos(a)-y*sin(a),y:c.y+x*sin(a)+y*cos(a)}
}

dresses.boulder={
  height:177,bare:true,gait:'stamp',crouch:10,tuck:6,
  wear(b) {
    const cap=b.head.addChild(new Container())
    piece(b,cap,'stone')
    const crack=piece(b,cap,'fault')
    piece(b,cap,'lash')
    const snow=piece(b,cap,'sleet')
    // Two lengths of rope pass under the chin, clear of the mouth.
    const sling=b.head.addChildAt(new Container(),0)
    piece(b,sling,'knot',2,43)
    for(const side of [-1,1]) {
      const rope=piece(b,sling,'strap',side*40+2,0)
      rope.scale.x=side
    }
    return n=>{
      const rock=.053*sin(n.phase-.84)
      cap.position.set(-4,-68+2*n.strike)
      cap.rotation=rock-.55*n.head.tilt
      crack.visible=n.enemy?.guard===0
      const seat=pin(cap,-58,26)
      const grip=pin(b.head,seat.x,seat.y)
      b.hold(-1,grip.x,grip.y,-2.6+rock)
      const t=(n.time*.44)%1, slide=ease(t/.61), fall=unit((t-.55)/.45)
      snow.visible=!crack.visible
      snow.position.set(29+46*slide+23*fall,-31+34*slide**2+121*fall**2)
      snow.rotation=slide*.82+fall
      snow.alpha=ease(t/.12)*(1-ease((fall-.58)/.42))
    }
  }
}

function tie(s:Container,x:number,y:number,u:number,v:number) {
  s.position.set((x+u)/2,(y+v)/2)
  s.height=Math.hypot(u-x,v-y)+2
  s.rotation=Math.atan2(x-u,v-y)
}

dresses.glider={
  height:138,iceHeight:270,bare:true,gait:'drag',flight:true,
  wear(b) {
    const wing=b.behind.addChild(new Container())
    piece(b,wing,'kite')
    const tails=[-1,1].map(side=>piece(b,wing,'tail',side*129,44))
    const lines=[-1,1].map(()=>piece(b,b.behind,'line'))
    const wreck=piece(b,b.behind,'fold')
    const tow=piece(b,b.behind,'line')
    let lift=1,first=true
    return n=>{
      const flying=(n.enemy?.high??1)>0
      const t=n.time
      lift=first?+flying:unit(lift+(flying?1:-1)*n.dt*3.6)
      first=false
      const air=ease(lift)
      wing.visible=lift>0
      wing.position.set(-9+14*sin(t*2)-75*(1-air),-54-134*air+5*sin(t*4))
      wing.rotation=.135*sin(2*t+.64)+.036*sin(5*t)-.42*(1-air)
      wing.scale.set(.42+.58*air,.16+.84*air)
      wing.alpha=ease(lift*2)
      wreck.visible=tow.visible=lift<.52
      wreck.position.set(-110+4*sin(n.phase),-25-3*n.strike-42*air)
      wreck.rotation=.06*sin(n.phase*2)-.1
      wreck.alpha=tow.alpha=1-wing.alpha
      const tip=pin(wreck,56,-19)
      tie(tow,-63,-42,tip.x,tip.y)
      for(let i=0;i<2;i++) {
        const side=i?1:-1
        const tail=tails[i]
        tail.anchor.set(.92,.35)
        tail.position.set(side*127,i?16:29)
        tail.rotation=-.87+.27*sin(6*t+i*3)+.12*sin(9*t)
        const socket=pin(wing,side*98*wing.scale.x,7*wing.scale.y)
        const x=side*(63+7*air), y=-42-79*air+side*wing.rotation*53
        tie(lines[i],x,y,socket.x,socket.y)
        lines[i].alpha=wing.alpha
        const reach=i?ease(air*2):1
        if(reach) b.hold(i?1:-1,x*reach+n.hands.far.x*(1-reach),y*reach+n.hands.far.y*(1-reach),side*(.34+1.8*air)*reach)
      }
    }
  }
}

dresses.wraith={
  height:164,bare:true,gait:'weary',quiet:true,
  wear(b) {
    const skin=b.figure.children.filter(s=>s!==b.behind)
    piece(b,b.torso,'rag',2,10)
    const scarf=piece(b,b.torso,'strip',-22,0)
    scarf.anchor.set(.93,.33)
    const cloud=piece(b,b.figure,'mist')
    const wisps=[0,1,2,3].map(()=>b.sprite(b.figure,'steam',51))
    const watch=piece(b,b.figure,'watch')
    watch.width=93
    const prints=b.joints.legs.map(()=>({s:piece(b,b.behind,'print'),age:1,x:0,y:0}))
    return n=>{
      const clear=unit(((n.enemy?.seen??0)-.08)/.92), hidden=1-clear, t=n.time
      for(const s of skin) s.alpha=clear
      scarf.rotation=-.62+.2*sin(n.phase-1.1)
      cloud.position.set(n.head.x*.5,-94+3*cos(t*4))
      cloud.skew.x=.11*sin(t*3)
      cloud.alpha=hidden
      watch.position.set(n.head.x*.65+7,n.head.y-2)
      watch.rotation=n.head.tilt*.55
      watch.alpha=hidden
      watch.height=46-32*Math.max(0,cos(t*2))**90
      wisps.forEach((s,i)=>{
        const u=(t*(.72+i*.073)+.27*i)%1, side=i%2?1:-1
        s.position.set(side*(28+17*sin(4*u+i)+clear*(34+u*46)),-36-u*166)
        s.rotation=side*(.46+u)
        s.setSize(45+33*u,75+39*u)
        s.alpha=(1-.5*clear)*sin(PI*u)
      })
      // Keep the damp print on the road as its foot lifts away.
      const road=b.root.parent, depth=(road?.scale.x??1)*b.scale*b.root.scale.x
      prints.forEach((mark,i)=>{
        const f=b.joints.legs[i].foot, {s}=mark
        if(!f.rotation) {
          mark.age=0
          mark.x=(road?.x??0)+f.x*n.face*depth
          mark.y=(road?.y??0)+(f.y+14)*depth
        } else mark.age+=n.dt
        s.alpha=hidden*(1-ease(mark.age/.47))
        s.position.set((mark.x-(road?.x??0))*n.face/depth,(mark.y-(road?.y??0))/depth)
        s.rotation=i?.14:-.18
      })
    }
  }
}

dresses.furnace={
  height:183,bare:true,gait:'stamp',lean:.24,crouch:8,
  wear(b) {
    const pack=b.behind.addChild(new Container())
    const plume=[0,1,2].map(()=>b.sprite(b.behind,'steam',49))
    for(const p of plume) p.tint=0x655268
    piece(b,pack,'stove')
    const door=piece(b,pack,'grate',-45,24)
    door.anchor.x=.07
    piece(b,b.torso,'belt',0,7)
    const embers=Array.from({length:5},()=>piece(b,b.behind,'spark'))
    let age=2,down=false
    return n=>{
      const step=sin(n.phase*2-1.2)
      pack.position.set(b.torso.x-65,n.chest-40+step*3)
      pack.rotation=-.17+.055*sin(n.phase-.8)
      b.hold(-1,b.torso.x-18,b.torso.y+16,.39)
      if(n.strike>.66&&!down) age=0
      down=n.strike>.66
      age+=n.dt
      door.rotation=.2*sin(age*48)*Math.exp(-age*9)
      door.scale.x=.5*(1-.24*Math.abs(sin(age*37))*Math.exp(-age*7))
      const top=pin(pack,-14,-71)
      plume.forEach((s,i)=>{
        const f=(n.time*.92+i/3)%1
        s.position.set(top.x-35*f+7*sin(n.time*4+i)*f,top.y-5-83*f)
        s.setSize(23+54*f,31+58*f)
        s.rotation=-.5+.26*cos(f*6)
        s.alpha=(1-f)*ease(f/.13)
      })
      embers.forEach((s,i)=>{
        const f=age*2.35-i*.058
        s.visible=f>0&&f<1
        s.position.set(top.x+f*(i-2)*21,top.y-f*(95+17*(i%3))+104*f*f)
        s.rotation=(i-2)*.4+f
        s.alpha=1-f*f
      })
    }
  }
}

dresses.sponge={
  height:163,bare:true,gait:'waddle',tuck:-9,
  wear(b) {
    const far=b.joints.arms[0]
    b.figure.setChildIndex(far.upper,b.figure.getChildIndex(b.torso))
    b.figure.setChildIndex(far.lower,b.figure.getChildIndex(b.torso))
    const gut=b.torso.addChild(new Container())
    piece(b,gut,'sponge')
    const wrinkles=piece(b,gut,'crease')
    const ears=[-1,1].map(()=>piece(b,b.joints.skull,'ear'))
    const drops=Array.from({length:7},()=>b.sprite(b.figure,'drop',12))
    return n=>{
      const full=unit(((n.enemy?.size??1)-1)/1.2)
      const wobble=sin(n.phase*2-1.37)
      const w=.87+.53*full+.055*n.strike
      gut.position.set(4+full*6*sin(n.phase-.94),1+full*4+wobble*3)
      gut.rotation=-b.torso.rotation+.057*wobble
      gut.scale.set(w,1+full*.18-.044*wobble)
      wrinkles.alpha=1-ease(full*2)
      ears.forEach((s,i)=>{
        s.position.set(i?40:-41,i?-18:-13)
        s.rotation=(i?.42:-.42)+.11*wobble
        s.setSize(38+full*21,52+full*13)
      })
      b.joints.skull.scale.set(1+.21*full,1+.1*full)
      b.head.y-=full*14
      b.joints.skull.y=b.head.y
      drops.forEach((s,i)=>{
        const u=(n.phase/PI+.91-i*.041)%1
        const side=i%2?1:-1
        s.visible=n.pose==='walk'&&full>.06&&u>0&&u<.52
        if(!s.visible) return
        const f=u/.52
        s.position.set(b.torso.x+side*(w*49+(32+6*i)*f),-35+3*i-48*f+75*f*f)
        s.rotation=side*(-.75+2.2*f)
        s.alpha=ease(full*2)*(1-f**4)
      })
    }
  }
}

dresses.blower={
  height:153,bare:true,gait:'weary',lean:-.13,
  wear(b) {
    const tuft=piece(b,b.joints.skull,'tuft',-60,-7)
    const cheeks=[-1,1].map(side=>{
      const s=piece(b,b.head,'cheek',side*39+16,6)
      b.head.setChildIndex(s,0)
      return s
    })
    const pump=b.figure.addChildAt(new Container(),b.figure.getChildIndex(b.joints.arms[0].hand))
    const leather=piece(b,pump,'leather',-49)
    const boards=[-1,1].map(()=>piece(b,pump,'board'))
    piece(b,pump,'beak',24)
    const wind=['gust','leaf','leaf','gust'].map(k=>piece(b,b.figure,k))
    const dust=[0,1,2].map(()=>b.sprite(b.figure,'steam',25))
    for(const s of dust) s.tint=0xf2ac55
    return n=>{
      const beat=(n.time*.84)%1
      const press=ease((beat-.33)/.27)*(1-ease((beat-.66)/.34))
      const h=34-23*press
      pump.position.set(b.torso.x+76-6*press,n.chest+13+3*sin(n.phase))
      pump.rotation=-.12-.12*press
      leather.height=2*h
      boards.forEach((s,i)=>{
        const side=i?1:-1
        s.anchor.x=.95
        s.rotation=-side*Math.atan(h/110)
        const hand=pin(pump,-(i?54:110)*cos(s.rotation),-(i?54:110)*sin(s.rotation))
        b.hold(i?1:-1,hand.x,hand.y,s.rotation)
        cheeks[i].setSize(33-10*press,32-9*press)
      })
      const tip=pin(pump,52,-2)
      const gust=ease((beat-.38)/.17)*(1-ease((beat-.6)/.32))
      tuft.rotation=.28*gust+.08*sin(7*n.time)
      dust.forEach((s,i)=>{
        const f=(beat-.39-i*.05)/.49
        s.visible=f>0&&f<1
        if(!s.visible) return
        s.position.set(tip.x+11+111*f,tip.y-27*f+8*i+7*sin(f*6+i))
        s.rotation=1.13+.19*sin(5*f)
        s.alpha=.74*sin(f*PI)
        s.setSize(18+20*f,38+32*f)
      })
      wind.forEach((s,i)=>{
        const f=(beat-.41-.042*i)/.42, side=i%2?1:-1
        s.visible=f>0&&f<1
        if(!s.visible)return
        s.position.set(tip.x+(i%3?6:28)+127*f,tip.y+side*29*f-31*f+6*sin(i+7*f))
        s.rotation=i%3?side*4*f:-.25
        s.alpha=sin(PI*f)
        if(i===2) s.tint=0xffcb58
      })
    }
  }
}

dresses.cinder={
  height:83,bare:true,quiet:true,skin:'cl_ash',gait:'fast',lean:.08,
  wear(b) {
    // One small, baked skin. Stagger the coal colour and jut of the horns.
    const seed=b.scale*137%1
    const hot=seed<.33?0xffbd90:seed<.66?0xffe4ab:0xffffff
    return n=>{
      b.joints.skull.tint=n.heat>.38?hot:0x9cb7dc
      b.joints.skull.scale.y=1+seed*.11
      b.joints.skull.rotation+=.09*sin(n.phase-.63)
    }
  }
}

dresses.stack={
  height:122,iceHeight:410,bare:true,gait:'waddle',quiet:true,
  wear(b) {
    piece(b,b.torso,'hem',0,10)
    const riders=[0,1].map(i=>{
      const coat=b.behind.addChild(new Container())
      piece(b,coat,'cape')
      if(!i) piece(b,coat,'patch',-56,-25)
      const head=b.figure.addChild(new Container())
      b.sprite(head,'head',117,106).tint=i?0xffaa69:0x90d0ff
      b.sprite(head,i?'padPink':'padBlue',72,40,14,-8)
      const blush=b.sprite(head,'flushed',72,40,14,-8)
      const blink=b.sprite(head,i?'blinkPink':'blinkBlue',64,14,12,-8)
      b.sprite(head,i?'lipBlue':'lipPurple',76,31,14,16).rotation=i?.05:-.07
      if(!i) b.sprite(head,'patch',55,31,6,-13)
      const wrap=piece(b,head,'collar',2,48)
      const paw=b.sprite(head,'hand',27,24,i?-51:53,45)
      paw.rotation=i?.45:-.55
      return {coat,head,blink,wrap,blush}
    })
    return n=>{
      let x=n.head.x,y=n.head.y
      for(const [i,r] of riders.entries()) {
        const lag=n.phase-.73-i*.74
        const lean=sin(lag)*.14+.04*cos(n.time*2+i)
        const h=99+3*cos(2*lag)+i*5
        r.coat.position.set(x+lean*50,y-h*.46)
        r.coat.rotation=lean
        x+=lean*99
        y-=h
        r.head.position.set(x,y)
        r.head.rotation=.61*lean+.06*sin(n.time*3+i)
        r.blush.alpha=.58*n.heat
        r.blink.visible=cos(n.time*2.1+4*i)>.987
        r.wrap.rotation=-.3*lean
      }
    }
  }
}

dresses.mini={
  height:112,bare:true,gait:'fast',
  wear(b) {
    const scrap=piece(b,b.behind,'flap')
    scrap.anchor.set(.91,.38)
    piece(b,b.torso,'collar',-2,7)
    return n=>{
      scrap.position.set(b.torso.x-23,n.chest-15)
      scrap.rotation=.12+.27*sin(n.phase*2-.91)+.11*sin(n.time*3)
    }
  }
}

dresses.medic={
  height:160,bare:true,gait:'look',
  wear(b) {
    const pole=piece(b,b.behind,'yoke')
    const cloth=piece(b,b.torso,'cloth',0,15)
    const buckets=[-1,1].map(side=>({
      side, cords:[piece(b,b.behind,'line'),piece(b,b.behind,'line')],
      bucket:piece(b,b.behind,'pail'),
      steam:[0,1].map(()=>b.sprite(b.behind,'steam',30))
    }))
    for(const arm of b.joints.arms) {
      b.figure.setChildIndex(arm.lower,b.figure.getChildIndex(b.head))
    }
    const spoon=piece(b,b.figure,'scoop')
    b.figure.setChildIndex(spoon,b.figure.getChildIndex(b.joints.arms[0].hand))
    spoon.anchor.set(.19,.38)
    const water=Array.from({length:9},()=>({s:piece(b,b.figure,'hotdrop'),x:0,y:0}))
    let age=2
    return n=>{
      pole.position.set(b.torso.x,n.chest-42)
      pole.rotation=.087*sin(n.phase-.57)
      cloth.rotation=-.17+.12*sin(n.phase-.84)
      let scoopX=90,scoopY=-55
      for(const {side,bucket,cords,steam} of buckets) {
        const top=pin(pole,side*95,side*4+1)
        const arc=.21*sin(n.phase-1+side*.41)
        bucket.position.set(top.x+55*sin(arc),top.y+66*cos(arc))
        bucket.rotation=-arc*.58
        for(let i=0;i<2;i++) {
          const end=pin(bucket,i?28:-28,-14)
          tie(cords[i],top.x,top.y,end.x,end.y)
          const f=(n.time*(1+i*.18)+i*.51+side*.23+1)%1
          steam[i].position.set(bucket.x+(i?6:-7)-9*f,bucket.y-27-56*f)
          steam[i].setSize(18+24*f,29+34*f)
          steam[i].alpha=sin(PI*f)
        }
        if(side<0) b.hold(-1,top.x+16,top.y+27,-2.25)
        else { scoopX=bucket.x; scoopY=bucket.y-17 }
      }
      if(age>=1.36&&(n.enemy?.held??0)<0) age=0
      age+=n.dt
      const up=ease((age-.18)/.33)*(1-ease((age-.83)/.53))
      const tip=ease((age-.48)/.21)*(1-ease((age-.8)/.29))
      const dip=ease(age/.18)*(1-ease((age-.18)/.25))
      spoon.rotation=-.12-.53*up+1.02*tip+.21*dip
      spoon.position.set(Math.max(45,scoopX-50)+29*up,scoopY-5+6*dip-31*up)
      b.hold(1,spoon.x,spoon.y,spoon.rotation+.7)
      const lip=pin(spoon,70,2)
      water.forEach((drop,i)=>{
        const {s}=drop
        const f=(age-.64-i*.024)/.36
        if(!s.visible&&f>=0) { drop.x=lip.x; drop.y=lip.y }
        s.visible=f>=0&&f<1
        if(!s.visible) return
        s.setSize(23-12*f*f+3*sin(i),8-4*f+2*cos(2*i))
        s.position.set(drop.x+(81-i*4)*f,drop.y-63*f+138*f*f)
        s.rotation=Math.atan2(276*f-63,81-i*4)
        s.alpha=1-f**4
      })
    }
  }
}

dresses.skater={
  height:169,bare:true,gait:'none',slide:true,crouch:-2,tuck:8,lean:.49,
  wear(b) {
    const scarf=piece(b,b.behind,'streamer')
    scarf.anchor.set(.93,.5)
    piece(b,b.joints.skull,'fin',-43,-31)
    const skates=b.joints.legs.map(({foot})=>piece(b,foot,'skate',0,12))
    const spray=Array.from({length:8},()=>b.sprite(b.behind,'drop',12,6))
    return n=>{
      const push=sin(n.phase)
      scarf.position.set(b.torso.x-16,n.chest-29)
      scarf.rotation=.14+.15*sin(n.time*5)+.12*push
      b.hold(-1,-75+push*12,n.chest-13+push*11,-1.4)
      b.hold(1,67-push*15,n.chest+18-push*8,1)
      skates.forEach((s,i)=>{s.rotation=.04+.08*push*(i?1:-1)})
      spray.forEach((s,i)=>{
        s.visible=n.wet&&n.pose==='walk'
        if(!s.visible) return
        const f=(n.time*2.38+.39*i)%1
        const foot=b.joints.legs[i%2].foot
        s.position.set(foot.x-31-(47+6*i)*f,foot.y+18-(36+i*12)*f*(1-f))
        s.rotation=.49-f
        s.alpha=1-f*f
      })
    }
  }
}

dresses.mirror={
  height:172,bare:true,gait:'look',
  wear(b) {
    piece(b,b.torso,'hauberk',2,7)
    const plates=b.joints.arms.map(({upper,side})=>{
      const rim=b.behind.addChild(new Container())
      piece(b,rim,'wing')
      rim.scale.x=-side
      piece(b,upper,'mirror',4,-3)
      const flash=piece(b,rim,'gleam',0,-15)
      flash.setSize(32,44)
      return {side,rim,flash}
    })
    const glint=piece(b,b.torso,'gleam',-6,19)
    const rebound=Array.from({length:6},()=>b.sprite(b.figure,'drop',10))
    let face=1,turn=1
    return n=>{
      if(face!==n.face) turn=0
      face=n.face
      turn+=n.dt
      const sweep=sin(n.phase-.61)+.3*sin(n.time*2)
      plates.forEach(({side,rim,flash})=>{
        rim.position.set(b.torso.x+side*56,n.chest-40+side*5*sweep)
        rim.rotation=side*.16+.08*sweep
        flash.alpha=Math.max(0,1-4*Math.abs(sweep+.43*side),1-9*Math.abs(turn-.08*side-.15))
      })
      // Sim.look carries the half-second deflection timer on live climbers.
      // Menus and bare Enemy previews have no incoming fire.
      const e=n.enemy
      const timer=e&&'shake' in e&&typeof e.shake==='number'?e.shake:0
      glint.alpha=Math.max(0,1-5*Math.abs(sweep),1-10*Math.abs(turn-.14),ease((timer-.28)/.17))
      rebound.forEach((s,i)=>{
        const f=(.5-timer-.015*i)/.33
        s.visible=f>=0&&f<1
        if(!s.visible) return
        const rise=92+3*i
        s.position.set(b.torso.x-21-(136-i*3)*f,n.chest+19-rise*f+84*f*f)
        s.rotation=Math.atan2(rise-168*f,136-i*3)
        s.setSize(29-19*f+4*sin(i),9-4*f)
        s.alpha=1-f**3
      })
    }
  }
}
