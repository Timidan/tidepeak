import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { basin, steam } from './basin.ts'
import { VILLAGE } from '../../../shared/names.ts'
import { bossOf, RARE, yeti } from '../../../shared/book.ts'
import type { BuildingKind, TowerKind } from '../../../shared/seam.ts'
import { makeYeti } from '../../yeti/index.ts'
import { towerIcon } from '../../towers/index.ts'
import { add, art, button, hint, keys, picture, sound, still, ui, type Frame, type Visit } from './common.ts'

const machines:Partial<Record<BuildingKind,TowerKind>>={noodles:'noodle',porch:'organ',falls:'vault',workshop:'prism'}
const lots=keys(VILLAGE)
const base=[331,308,333,309,326,304,331,306]
const road=1800,lot=road/9
function piece(parent:Container,path:string,x:number,y:number,width:number,height=width){
  const s=parent.addChild(new Sprite())
  s.position.set(x,y)
  s.anchor.set(.5,1)
  function paint(texture:Texture){
    if(s.destroyed) return
    s.texture=texture
    s.scale.set(Math.min(width/texture.width,height/texture.height))
  }
  const ready=Assets.cache.has(path)&&Assets.get<Texture>(path)
  if(ready)paint(ready)
  else void Assets.load<Texture>(path).then(paint)
  return s
}
function shadow(group:Container,x:number,y:number,r:number){
  return group.addChild(new Graphics().ellipse(x+3,y,r,r*.23).fill({color:0x200f24,alpha:.47}))
}

export function village(v:Visit):Frame {
  const {root,scene,wide}=v
  const width=wide?1600:road,height=wide?900:600
  const terrace=[[438,654],[228,599],[253,357],[534,367],[1068,357],[1337,353],[1380,612],[1142,661]]
  const scroller=add(root,'div','scroll lane')
  const street=add(scroller,'div','street')
  if(!wide)scroller.onwheel=e=>{if(!e.deltaX) scroller.scrollLeft+=e.deltaY}
  const world=scene.addChild(new Container())
  piece(world,art(wide?'wide-village':'shore'),width/2,height,width,height)
  let site=-1,siteY=0,elapsed=2
  const purse=add(root,'div','purse ink')
  const source=picture(purse,ui('frost'))
  const payment=Array.from({length:7},(_,i)=>{
    const shard=piece(scene,ui('frost'),0,0,19+i%3*3)
    shard.visible=false
    return shard
  })
  let fromX=0,fromY=0
  const balance=add(purse,'span')
  const previews=new Map<BuildingKind,HTMLImageElement>()
  function inspect(k:BuildingKind){
    const {village,frost}=v.shell.save,stage=village[k]??0
    const sheet=v.show(VILLAGE[k][0])
    const preview=add(sheet,'div','row preview')
    const img=previews.get(k)!
    preview.append(img)
    const machine=machines[k]
    if(machine) picture(preview,towerIcon(machine,1))
    const images=Array.from(preview.querySelectorAll('img'))
    if(!wide&&images.some(i=>!i.complete)){
      sheet.style.visibility='hidden'
      const [slide]=sheet.getAnimations()
      slide?.pause()
      void Promise.allSettled(images.map(i=>i.decode())).then(()=>{
        if(!sheet.matches(':modal'))return
        sheet.style.visibility=''
        slide?.play()
      })
    }
    add(sheet,'p','',VILLAGE[k][1])
    if(stage<3){
      const cost=v.prices.village[k][Number(stage)]
      add(sheet,'p','warm','Stage '+(stage+1)+' · '+cost+' frost')
      const b=button(sheet,'Build',()=>{v.send({c:'raise',what:k});v.close()},'action')
      b.disabled=frost<cost
      if(b.disabled) add(sheet,'p','','Earn '+(cost-frost)+' more frost in a fight')
    }else add(sheet,'p','warm','Fully built')
    if(k==='teahouse'||(k==='porch'&&stage)) button(sheet,k==='porch'?'Jukebox':'Captains',()=>v.go(k==='porch'?'jukebox':'captains'),'plank')
  }
  const plots=lots.map((k,i)=>{
    const [x,y]=wide?terrace[i]:[(i+.5+(i>=4?1:0))*lot,base[i]]
    const group=world.addChild(new Container())
    group.position.set(x,y)
    const b=button(street,VILLAGE[k][0],()=>inspect(k),'lot ink','')
    b.style.left=x/(width/100)+'%';b.style.top=y/(height/100)+'%'
    if(wide)hint(b,...VILLAGE[k],()=>{
      const stage=v.shell.save.village[k]??0
      return stage===3?'Fully built':'Stage '+(stage+1)+' · '+v.prices.village[k][stage]+' frost'
    })
    add(b,'span','',VILLAGE[k][0])
    const lumber=piece(world,art('timber'),x+66,y+5,60+i%3*3)
    const state={stage:-1,group,b,lumber,update:(_dt:number)=>{}}
    return state
  })
  const fountain=world.addChild(new Container())
  fountain.scale.set(wide?.64:.51)
  if(wide)fountain.position.set(672,256)
  else fountain.position.set(road/2-102,184)
  const drawSpring=basin(fountain,false)
  const door=button(street,'Warm Spring',()=>v.go('spring'),'lot ink','')
  door.style.left='50%';door.style.top=wide?'48%':'54%'
  add(door,'span','','Warm Spring')
  const {wearing,met,bosses}=v.shell.save
  if(wearing.includes('koiPond')) piece(world,art('koiPond'),wide?963:763,wide?441:387,96)
  if(wearing.includes('snowLanterns')){
    for(const [x,y,s] of wide?[[354,419,64],[615,393,57],[1235,424,63],[1490,520,71]]:[[208,315,55],[573,320,57],[1219,314,60],[1588,316,71]]) piece(world,art('snowLanterns'),x,y,s)
  }
  const lanterns=world.addChild(new Container())
  const curls=plots.map(({group},i)=>{
    const x=group.x+(i<4?-1:1)*(i===0||i===7?76:98)
    if(!i||i===7||(!wearing.includes('snowLanterns')&&Math.abs(x-road/2)>140)){
      const height=65+(i*17)%24
      shadow(lanterns,x,group.y,14)
      piece(lanterns,art(i%3===2?'lanterns2':'lanterns1'),x,group.y,height)
    }
    return steam(lanterns,group.x,group.y-4,51+i%3*6,5)
  })
  let clock=0
  const guests=[...met.filter(id=>RARE.includes(id)),...met.filter(id=>!yeti(id)?.one)].slice(0,24)
  function build(i:number,stage:number) {
    const k=lots[i],plot=plots[i],{group,b}=plot
    const raising=plot.stage>=0&&!still.matches
    plot.stage=stage
    // Decode the next picture while the player walks.
    const preview=new Image()
    preview.alt=''
    preview.draggable=false
    preview.fetchPriority='low'
    preview.src=art(k+Math.min(stage+1,3))
    previews.set(k,preview)
    void preview.decode().catch(()=>{})
    for(const part of group.removeChildren()) part.destroy({children:true})
    b.querySelectorAll('img').forEach(a=>a.remove())
    b.classList.toggle('empty',!stage)
    const size=(wide?[168,174,194,218]:[121,130,169,190])[stage]
    shadow(group,0,-8,size*.42)
    if(!stage){
      piece(group,art(k+stage),-6,-3,size,wide?139:100)
      plot.lumber.position.set(group.x-53,group.y+2)
      picture(b,ui('mallet'))
      if(k==='tubs'&&wearing.includes('jadeTubs')) piece(group,art('jadeTubs'),-60,-24,98)
      return
    }
    plot.lumber.x=group.x+(i%2?-1:1)*size*.4
    const jade=k==='tubs'&&wearing.includes('jadeTubs')
    const house=piece(group,art(jade?'jadeTubs':k+stage),0,0,size)
    const seat=({tubs:0,noodles:1,porch:2} as Partial<Record<BuildingKind,number>>)[k]
    const guest=seat===undefined?null:yeti(guests[seat+(wide?5:0)])
    const occupant=guest&&makeYeti(guest)
    let bowl:Sprite|undefined
    if(occupant){
      occupant.root.visible=!raising
      const tub=k==='tubs',eating=k==='noodles'
      group.addChild(occupant.root)
      occupant.root.scale.set((tub?size*.42:eating?66:68)/occupant.height)
      occupant.root.position.set(tub?-size*.04:eating?-48:0,tub?-size*(jade?.4:stage===3?.35:stage===2?.51:.46):eating?5:-7)
      occupant.pose(eating?'cooled':'tub',i===6?-1:1)
      if(tub){
        const rim=group.addChild(new Graphics().ellipse(-5,occupant.root.y-size*.29,size*.32,size*.25).fill(0xffffff))
        occupant.root.mask=rim
      }
      if(eating)bowl=piece(group,art('bowl'),-27,-6,43)
      if(k==='porch'){
        occupant.root.y=-size*.09
        piece(group,ui('shelf'),0,-1,80)
      }
    }
    const spray=k==='falls'?group.addChild(new Graphics()):null
    let t=raising?0:2
    const parts:Container[]=[]
    house.visible=!raising
    if(raising){
      site=group.x;siteY=group.y;elapsed=0
      const origin=source.getBoundingClientRect(),box=root.getBoundingClientRect()
      fromX=origin.x+origin.width/2-box.x;fromY=origin.bottom-box.y
      const hit=picture(b,ui('mallet'),'strike')
      const rope=picture(b,art('coil'),'haul')
      rope.onanimationend=()=>{hit.remove();rope.remove()}
    }
    plot.update=dt=>{
      if(house.width<=1)return
      t=still.matches?2:t+dt
      // Follow the hoops around a tub, the beam under a roof, or the joints on a post.
      if(t>=.8){
        house.visible=true
        if(parts.length){
          for(const part of parts)part.destroy({children:true})
          parts.length=0
        }
      }else if(!parts.length){
        const w=house.width/2,h=house.height,tub=k==='tubs'
        const seams=tub?(stage===1?[.76,.45]:stage===2?[.68,.36]:[.78,.52]):k==='lanterns'?[.85,.55]:[.72,.43]
        const cut=[h,h*seams[0],h*seams[1],0]
        const bow=tub?[0,w*.32,w*.56,0]:[0,-4,5,0]
        for(let j=0;j<3;j++){
          const section=group.addChild(new Container())
          const layer=section.addChild(new Sprite(house.texture))
          layer.anchor.copyFrom(house.anchor)
          layer.scale.copyFrom(house.scale)
          const a=cut[j]-h,b=cut[j+1]-h
          layer.mask=section.addChild(new Graphics().moveTo(-w,a).quadraticCurveTo(0,a+bow[j],w,a)
            .lineTo(w,b).quadraticCurveTo(0,b+bow[j+1],-w,b).closePath().fill(0xffffff))
          parts.push(section)
        }
      }
      for(let j=0;j<parts.length;j++){
        const part=parts[j],u=Math.min(1,Math.max(0,(t-.14-j*.17)/.27))
        part.alpha=Math.min(1,u*4)
        part.rotation=(j===1?-.06:.03)*(1-u)
        part.y=-(1-u*u)*(k==='tubs'?15+3*j:29+5*j)
      }
      if(occupant){
        if(bowl){
          const sip=Math.max(0,Math.sin(t*1.8))**3
          occupant.root.rotation=.11*sip
          bowl.position.set(-28-6*sip,-6-19*sip)
          bowl.rotation=-.24*sip
        }
        occupant.root.visible=t>.68
        occupant.root.alpha=Math.min(1,Math.max(0,(t-.68)*9))
        if(bowl)bowl.visible=occupant.root.visible
        occupant.tick(dt,0)
      }
      if(spray&&t>.7){
        spray.clear()
        for(let n=0;n<17;n++){
          const u=(t*(1.3+n*.03)+n*.387)%1
          const x=size*((stage===3?-.08:.02)+.13*Math.sin(n*7)+.06*u)
          const y=stage===3?-.22:-.15
          const rise=n<7?-.13*4*u*(1-u):-.14*(1-u*u)
          spray.ellipse(x,size*(y+rise),1.1,n<7?1.4:2.5).fill({color:0xeeffff,alpha:.85*Math.sin(u*Math.PI)})
        }
      }
    }
  }
  // A short stretch of paving per walker. The rig reads actual travel from its parent.
  const swimmers=wide?guests.slice(0,5):[]
  const bathers=swimmers.map((id,i)=>{
    const guest=makeYeti(yeti(id)!)
    const x=790+[0,-119,122,-199,203][i],y=[536,519,530,542,526][i]
    const bath=world.addChild(new Container())
    bath.position.set(x,y)
    bath.addChild(guest.root)
    guest.root.scale.set((95+id%19)/guest.height)
    guest.root.y=12
    guest.heat(0)
    guest.pose('tub',x>800?-1:1)
    guest.tick(i*.29,0)
    guest.root.mask=bath.addChild(new Graphics().rect(-100,-180,200,172).ellipse(0,-8,61,10).fill(0xffffff))
    const wake=bath.addChild(new Graphics().arc(0,0,44,.08,3.04).stroke({color:0xdcffff,width:4}))
    return (dt:number)=>{
      guest.tick(dt,0)
      const u=(clock/(1.6+i*.17)+i*.37)%1
      wake.scale.set(.76+.53*u,.12+.09*u)
      wake.alpha=.9*Math.sin(Math.PI*u)
    }
  })
  const visitors=guests.slice(wide?5:guests.length>3?3:0, Math.min(19-bosses.length,3+Math.ceil(Math.sqrt(met.length))))
  const walkers=[...bosses.map(b=>({t:bossOf(b),kind:b})),...visitors.map(id=>({t:yeti(id)!,kind:undefined}))]
  // Keep the two walking lanes clear of the pool and the steps to the houses.
  const paving=[[602,643],[696,650],[791,646],[890,640],[984,646],[649,704],[748,715],[846,712],[943,698],
    [397,447],[515,436],[1080,430],[1196,444],[247,696],[1349,694]]
  const crowd=(wide?walkers.slice(0,paving.length):walkers).map(({t,kind},i)=>{
    const seat=kind?undefined:([0,2,6] as number[])[guests.indexOf(t.id)-(wide?5:0)]
    const guest=makeYeti(t,kind)
    const band=world.addChild(new Container())
    const tall=kind?72+i%4*3:49+t.id%14
    shadow(band,0,-3,tall*.37)
    band.addChild(guest.root)
    guest.root.scale.set(tall/guest.height)
    guest.heat(0)
    const center=wide?paving[i][0]:113+Math.round(i*15/Math.max(walkers.length-1,1))*105
    const y=kind?439+15*Math.sin(i*3.7):421+16*Math.sin(i*3.7)
    band.y=wide?paving[i][1]:y
    const path=wide?16+t.id%9:Math.min(80,Math.max(14,720/walkers.length-29))+t.id%8
    let time=i*1.93
    return (dt:number)=>{
      const attention=elapsed-i*.024
      const watch=Math.abs(band.x-site)<224&&attention>0&&attention<1.06
      if(!watch)time+=dt
      const half=1.9+path*.04+(t.id%13)*.1,phase=time%(half*2)
      const u=phase%half/half
      const face=phase<half?1:-1
      band.x=center-path*face*Math.cos(Math.PI*u)
      band.visible=!(seat!==undefined&&plots[seat].stage>0)&&band.x*world.scale.x+world.x>-120&&band.x*world.scale.x+world.x<root.clientWidth+120
      if(band.visible){
        const toward=site>band.x?1:-1
        const tilt=watch?Math.min(1,attention*7,(1.06-attention)*5):0
        guest.pose(watch?'cooled':'walk',watch?toward:face)
        guest.root.rotation=-toward*.19*tilt
        guest.root.y=-3*tilt
        guest.tick(dt,0)
      }
    }
  })
  const arrows=add(root,'div','along')
  if(!wide)for(const dir of [-1,1]){
    const b=button(arrows,dir<0?'Previous building':'Next building',()=>{
      scroller.scrollBy({left:dir*lot*world.scale.x,behavior:still.matches?'instant':'smooth'})
    },'back','‹')
    if(dir>0)b.classList.add('onward')
  }
  const [left,right]=arrows.children as HTMLCollectionOf<HTMLElement>
  let oldSize=0
  return ({shell:{save,spring,wallet}},dt,w,h)=>{
    if(still.matches)dt=0
    const scale=Math.max(w/width,h/height)
    if(oldSize!==scale){
      const first=!oldSize
      oldSize=scale
      street.style.width=scale*width+'px';street.style.height=scale*height+'px'
      street.style.top=(h-scale*height)/2+'px'
      if(wide)street.style.left=(w-scale*width)/2+'px'
      world.scale.set(scale)
      if(first&&!wide)scroller.scrollLeft=(scale*road-w)/2
    }
    if(!wide){
      left.style.visibility=scroller.scrollLeft<1?"hidden":"visible"
      right.style.visibility=scroller.scrollLeft+w>=road*scale-1?"hidden":"visible"
    }
    world.position.set(wide?(w-scale*width)/2:-scroller.scrollLeft,(h-scale*height)/2)
    if(balance.textContent!==save.frost+' frost') balance.textContent=save.frost+' frost'
    for(let i=0;i<plots.length;i++){
      const plot=plots[i]
      const stage=save.village[lots[i]]??0
      if(plot.stage!==stage)build(i,stage)
      plot.lumber.visible=stage<3&&save.frost>=v.prices.village[lots[i]][Number(stage)]
      plot.update(dt)
    }
    const warm=!!wallet&&!!spring?.warm
    drawSpring(dt,warm,spring?.yeti??save.crew[0]??null)
    lanterns.visible=warm
    clock+=dt
    for(const tick of bathers)tick(dt)
    if(warm){
      for(let i=0;i<curls.length;i++){
        const x=plots[i].group.x*scale+world.x
        if(x>-170&&x<w+170)curls[i](clock+i*.73,1.14)
      }
    }
    if(elapsed<1.6){
      elapsed=still.matches?2:elapsed+dt
      const target=site*scale+world.x
      for(let i=0;i<payment.length;i++){
        const shard=payment[i],u=(elapsed-i*.031)/.32
        if(shard.visible&&u>=1&&i%3===0&&!still.matches)sound(root,'shard')
        shard.visible=u>=0&&u<1
        if(!shard.visible)continue
        shard.x=fromX+(target-fromX)*u+(i%2?-1:1)*(27+i*4)*Math.sin(Math.PI*u)
        shard.y=fromY+(siteY*scale+world.y-fromY-28)*u*u
        shard.rotation=u*(i%2?4:-5)
      }
    }
    for(const tick of crowd)tick(dt)
  }
}
