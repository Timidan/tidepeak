import { Assets, Graphics, Sprite, Rectangle, Texture } from 'pixi.js'
import { CAPTAINS } from '../../../shared/names.ts'
import { yeti } from '../../../shared/book.ts'
import { powersOf } from '../../../sim/powers.ts'
import { makeCaptain } from '../../yeti/index.ts'
import { add, art, button, keys, picture, place, still, tipJar, ui, type Frame, type Visit } from './common.ts'
import { portrait } from './portrait.ts'

export function captains(v:Visit):Frame {
  const {scene,root,wide:pc}=v
  const room=scene.addChild(new Sprite())
  const boards=scene.addChild(new Sprite())
  room.anchor.x=boards.anchor.x=.5
  Assets.load<Texture>(art(pc?'wide-captains':'tea')).then(texture=>{
    const {source,width,height}=texture
    if(room.destroyed)return
    if(pc){room.texture=texture;return}
    const cut=Math.round(height*.43)
    room.texture=new Texture({source,frame:new Rectangle(0,0,width,cut)})
    boards.texture=new Texture({source,frame:new Rectangle(0,cut,width,height-cut)})
  })
  const floor=add(root,'div','floor interior')
  const chairs=keys(CAPTAINS).map((kind,i)=>{
    const captain=CAPTAINS[kind]
    const here=v.shell.save.captains.includes(kind)
    const spot=button(floor,captain.name,()=>{
      const sheet=v.show(captain.name)
      if(pc)picture(sheet,ui('captain-'+kind),'single')
      add(sheet,'p','',captain.does)
      const move=add(sheet,'div','row warm')
      picture(move,ui('move-'+kind))
      add(move,'strong','',captain.move[0])
      add(sheet,'p','',captain.move[1])
      if(!here){
        add(sheet,'p','warm','Tea house · Stage '+[0,1,2,2,3,1][i])
        button(sheet,'Village',()=>v.go('village'),'action')
      } else if(kind===v.shell.save.captain) add(sheet,'p','warm','Your captain')
      else button(sheet,'Choose',()=>{v.send({c:'captain',kind});v.close()},'action')
    },'chair ink','')
    const x=pc?[15,32,50,12,30,50][i]:[17,51,82,17,51,82][i]
    const y=pc?[50,47,50,79,76,79][i]:[32,30,33,52,50,53][i]
    place(spot,x,y)
    if(!here){
      const seat=add(spot,'i')
      seat.style.backgroundPosition=(i%3)*50+'% '+(i<3?0:100)+'%'
      seat.setAttribute('aria-label',captain.name)
    }
    const name=add(spot,'span','',captain.name.split(' ')[0])
    const actor=here?makeCaptain(kind):null
    if(actor) {
      const shade=scene.addChild(new Graphics().ellipse(0,0,85,18).fill({color:0x231228,alpha:.55}))
      scene.addChild(actor.root)
      actor.act('idle',0,i%3===2?-1:1)
      actor.tick(i*.21)
      let depth=Number(kind===v.shell.save.captain)
      return (dt:number,w:number,h:number,span:number)=>{
        const chosen=v.shell.save.captain===kind
        if(spot.getAttribute('aria-pressed')!==String(chosen)){
          name.textContent=(chosen?'✓ ':'')+captain.name.split(' ')[0]
          spot.setAttribute('aria-pressed',String(chosen))
        }
        const goal=Number(chosen)
        depth=still.matches?goal:depth+Math.sign(goal-depth)*Math.min(Math.abs(goal-depth),dt/(chosen?.235:.17))
        const step=depth*depth*(3-2*depth)
        const s=(pc?h*.211:Math.min(span*.25,h*.158))/[195,226,230,231,216,215][i]*(.94+.12*step)
        const face=i%3===2?-1:1
        actor.act(depth===goal?'idle':'walk',depth*.22,face)
        actor.root.position.set(w/2+(x/100-.5)*span+face*(step-1)*6,h*(y/100-.016*(1-step)))
        actor.root.scale.set(s)
        shade.position.copyFrom(actor.root.position)
        shade.scale.set(s)
        actor.tick(dt)
      }
    }
  })
  const bench=add(floor,'div','bench ink')
  const roster=add(floor,'div','roster ink')
  let mine=false,start=0,jar:(()=>void)|undefined
  function pick(id:number){
    const t=yeti(id)
    if(!t)return
    const sheet=v.show('Yeti #'+id)
    const head=add(sheet,'div','headshot')
    portrait(head,id,220)
    for(const p of powersOf(t).slice(0,2)) add(sheet,'p','',p.words)
    jar=tipJar(v,add(sheet,'div'),id)
    const crew=v.shell.save.crew
    if(crew.includes(id)) add(sheet,'p','warm','On your crew')
    else if(crew.length<3) button(sheet,'Add to crew',()=>{v.send({c:'crew',ids:[...crew,id]});v.close()},'action')
    else {
      add(sheet,'p','warm','Who should sit this one out?')
      const row=add(sheet,'div','row')
      for(const old of crew){
        const swap=button(row,'Replace #'+old,()=>{v.send({c:'crew',ids:crew.map(n=>n===old?id:n)});v.close()},'face ink','#'+old)
        portrait(swap,old)
      }
    }
  }
  function seat(where:HTMLElement,id:number){
    const b=button(where,'Yeti #'+id,()=>pick(id),'face ink','#'+id)
    b.dataset.id=String(id)
    portrait(b,id)
    return b
  }
  function fill(){
    const {save,bench:daily,wallet}=v.shell
    roster.replaceChildren()
    const row=add(roster,'div','row')
    if(!wallet?.yetis.length)mine=false
    const available=mine?wallet!.yetis:daily
    if(start>0) button(row,'Previous six',()=>{start-=6;fill()},'ink','‹')
    add(row,'strong','',mine?'Your yetis':'Borrow today')
    if(wallet?.yetis.length)button(row,mine?'Borrow':'My yetis',()=>{mine=!mine;start=0;fill()},'plank')
    if(start+6<available.length) button(row,'Next six',()=>{start+=6;fill()},'ink','›')
    const line=add(roster,'div','lineup')
    for(const id of available.slice(start,start+6)){
      const b=seat(line,id)
      if(save.crew.includes(id))b.classList.add('chosen')
    }
  }
  add(bench,'strong','','Your crew')
  let daily:number[]|undefined,owned:number[]|undefined,crew:number[]=[]
  return ({shell},dt,w,h)=>{
    jar?.()
    if(daily!==shell.bench||owned!==shell.wallet?.yetis){daily=shell.bench;owned=shell.wallet?.yetis;fill()}
    if(crew!==shell.save.crew){
      const seats=bench.querySelectorAll<HTMLElement>('.face:not([inert])')
      shell.save.crew.forEach((id,i)=>{
        const old=seats[i]
        if(id===crew[i])return
        const b=seat(bench,id)
        if(!old)return
        const left=old.offsetLeft
        old.before(b)
        if(still.matches)return old.remove()
        old.inert=true
        old.style.cssText='position:absolute;left:'+left+'px;bottom:6px'
        const away=old.animate([{transform:'none'},{transform:'translate(-15%,-13%) rotate(-5deg)'},{transform:'translate(-27%,-6%) scale(.78)',opacity:0}],{duration:154,fill:'forwards'})
        away.oncancel=away.onfinish=()=>old.remove()
        b.animate([{transform:'translate(22%,30%) rotate(6deg)',opacity:0},{transform:'translate(6%,-7%) rotate(-3deg)',opacity:1,offset:.68},{transform:'none'}],{duration:244,easing:'ease-out'})
      })
      crew=shell.save.crew
      roster.querySelectorAll<HTMLElement>('.face').forEach(b=>b.classList.toggle('chosen',crew.includes(Number(b.dataset.id))))
    }
    const span=pc?w:Math.min(w,540,h*.67)
    if(floor.style.width!==span+'px')floor.style.width=span+'px'
    if(pc){
      const width=Math.max(w,h*16/9)
      room.position.set(w/2,(h-width*9/16)/2)
      room.setSize(width,width*9/16)
    }else{
      const wide=Math.max(w,h*.84)
      room.x=boards.x=w/2
      boards.y=h*.274
      room.setSize(wide,boards.y+1)
      boards.setSize(wide,h-boards.y+120)
    }
    for(const tick of chairs) tick?.(still.matches?0:dt,w,h,span)
  }
}
