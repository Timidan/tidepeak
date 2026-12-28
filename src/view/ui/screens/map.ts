import { BOSSES, LEVELS } from '../../../shared/names.ts'
import { CLIMBS } from '../../../sim/climbs.ts'
import type { BossKind, LevelId, Mode } from '../../../shared/seam.ts'
import { add, art, button, keys, picture, place, still, ui, type Frame, type Visit } from './common.ts'

const route=keys(LEVELS)
// Anchors on the winding stair, in the painting's 350 x 1050 sketch.
const gates=[[118,851],[122,685],[197,568],[96,482],[176,412],[153,319],[191,246],[172,140]]
const trips={daily:'Daily tide',endless:'Endless glacier',expedition:'Weekly expedition',together:'Play with a friend'}
const detours=[[257,756],[274,372],[78,94],[260,913]]
const stops={village:'Village',captains:'Captains',almanac:'Almanac',jukebox:'Music',stall:'Stall'}

export function map(v:Visit):Frame {
  const {root,shell:{save,today}}=v
  const current=route.find(id=>!save.stars[id])??'dam'
  const scroll=add(root,'div','ascent scroll')
  const land=add(scroll,'div','mountain')
  scroll.style.backgroundImage="url("+art("horizon")+")"
  scroll.style.setProperty('--mountain','url("'+art('ascent')+'")')
  const canvas=add(land,'canvas','spray')
  canvas.width=700;canvas.height=2100
  const ctx=canvas.getContext('2d')!
  ctx.scale(2,2)
  function play(parent:HTMLElement,id:LevelId,mode:Mode,label='Play'){
    button(parent,label,()=>v.send({c:'level',id,mode}),'action')
  }
  function level(id:LevelId,i:number,locked:boolean){
    const sheet=v.show(LEVELS[id][0])
    const boss=CLIMBS[id].waves.at(-1)!.find(([k])=>k in BOSSES)?.[0] as BossKind
    const line=add(sheet,'div','row')
    picture(line,ui(boss))
    add(line,'strong','','Beat '+BOSSES[boss][0])
    add(sheet,'p','',LEVELS[id][1])
    const count=save.stars[id]??0
    const stars=add(sheet,'div','stars','★'.repeat(count)+'☆'.repeat(3-count))
    stars.setAttribute('aria-label',count+' of 3 stars')
    if(locked) add(sheet,'p','','Clear '+LEVELS[route[i-1]][0]+' first')
    else play(sheet,id,'climb')
  }
  let friendBox:HTMLElement|undefined, lastFriend=''
  function friend(sheet:HTMLElement){
    friendBox=sheet
    const f=v.shell.friend
    lastFriend=JSON.stringify([f,v.shell.note])
    const box=sheet.querySelector('.friends')??add(sheet,'div','friends')
    box.replaceChildren()
    const body=box as HTMLElement
    if(v.shell.note)add(body,"p","warm",v.shell.note)
    if(f){
      add(body,'p','',f.state==='here'?'Your friend is here':f.state==='gone'?'Your friend left':'Send this code to your friend')
      add(body,'strong','code',f.code)
      if(f.state==='here') {
        add(body,'p','',LEVELS[current][0])
        play(body,current,'together')
      }
      if(f.state!=='gone') return
    }
    button(body,'Start',()=>v.send({c:'friend'}),'action')
    const form=add(body,'form','row')
    const input=add(form,'input')
    input.placeholder="Friend’s code"
    input.setAttribute('aria-label',input.placeholder)
    input.autocomplete='off';input.required=true
    add(form,'button','plank','Join')
    form.onsubmit=e=>{e.preventDefault();if(input.value.trim())v.send({c:'friend',code:input.value.trim()})}
  }
  function trip(mode:keyof typeof trips) {
    const sheet=v.show(trips[mode])
    if(mode==='together') return friend(sheet)
    if(mode==='daily'){
      add(sheet,'p','',LEVELS[today.daily][0])
      if(save.daily?.day===today.day) add(sheet,'p','','Best today · '+save.daily.score)
      play(sheet,today.daily,mode)
      if(!v.shell.friend){
        const {tapes,rival}=v.shell
        if(tapes?.daily){
          button(sheet,'Watch your best',()=>v.send({c:'watch',what:'daily'}),'plank')
          if(tapes.send){
            const share=button(sheet,'Send to a friend',()=>v.send({c:'share',said:word=>{share.textContent=word}}),'plank')
          }
        }
        if(rival?.day===today.day && rival.score!==null)
          button(sheet,'Watch your friend’s '+rival.score,()=>v.send({c:'watch',what:'rival'}),'plank')
      }
    } else if(mode==='endless'){
      add(sheet,'p','','Best wave · '+save.endless)
      if(save.stars.drydock) play(sheet,'glass',mode)
      else add(sheet,'p','','Clear The Walrus Drydock first')
    } else {
      const at=save.expedition?.at??0
      today.expedition.forEach((id,i)=>add(sheet,'p',i===at?'warm':'',(i+1)+' · '+LEVELS[id][0]))
      if(save.expedition) add(sheet,'p','',save.expedition.lives+' lives left')
      play(sheet,today.expedition[at],mode,at?'Continue':'Play')
    }
  }
  route.forEach((id,i)=>{
    const [x,y]=gates[i],locked=i>0&&!save.stars[route[i-1]]
    if(locked){
      const cloud=place(add(land,'i','mist'),i%2?74:23,y/10.5-4)
      cloud.style.transform='scale('+(i%2?-1:1)+','+(.68+i*.05)+')'
    }
    const [a,b]=[[19,782],[71,643],[22,558],[74,457],[21,373],[74,284],[29,199],[72,81]][i]
    const spot=place(button(land,"Visit "+LEVELS[id][0],()=>level(id,i,locked),"landmark",""),a,b/10.5)
    spot.tabIndex=-1;spot.setAttribute("aria-hidden","true")
    const gate=button(land,LEVELS[id][0],()=>level(id,i,locked),'arch '+(locked?'shut':save.stars[id]?'lit':'hot'),String(i+1))
    place(gate,x/3.5,y/10.5)
    if(save.stars[id]) {
      const row=add(gate,'span','chimes')
      for(let j=0;j<3;j++) add(row,'i',j<(save.stars[id]??0)?'yes':'')
    } else if(!locked) {
      for(let j=0;j<3;j++) add(gate,'i','vapour')
      add(gate,'span','next',LEVELS[id][0])
    }
  })
  keys(trips).forEach((mode,i)=>{
    const [x,y]=detours[i]
    place(button(land,trips[mode],()=>trip(mode),'trail'),x/3.5,y/10.5)
  })
  const dock=add(root,'nav','shelf')
  for(const to of keys(stops)){
    const b=button(dock,stops[to],()=>{
      if(to==='jukebox'&&!save.village.porch) {
        const sheet=v.show('Music porch')
        add(sheet,'p','','Build the music porch to open the jukebox')
        button(sheet,'Village',()=>v.go('village'),'action')
      } else v.go(to)
    },'','')
    picture(b,to==='captains'?ui('captain-'+save.captain):art(to))
    add(b,'span','',stops[to])
  }
  let size="",t=0
  return (_,dt,w,h)=>{
    if(size!==w+","+h) {
      size=w+","+h
      scroll.scrollTop=land.offsetTop-scroll.offsetTop+land.offsetHeight*gates[route.indexOf(current)][1]/1050-h*.49
    }
    if(friendBox?.isConnected&&lastFriend!==JSON.stringify([v.shell.friend,v.shell.note])) friend(friendBox)
    if(still.matches) return
    t+=dt
    ctx.clearRect(0,0,350,1050)
    ctx.fillStyle='#edffff'
    for(const [x,y,width,drop] of [[221,109,12,34],[262,110,12,33],[286,106,8,27],[254,181,6,20],[263,355,10,32],[269,561,6,46],[55,201,10,15],[153,224,19,18],[126,250,16,11]]){
      for(let j=0;j<12;j++){
        const u=(t*(1.3+j*.055)+j*.382+x)%1
        ctx.globalAlpha=.75*Math.sin(Math.PI*u)
        const dx=x+width*Math.sin(j*17)
        if(j<8) ctx.fillRect(dx-u*3,y+drop*u*u,.9,1+u*5)
        else ctx.fillRect(dx+u*6,y+drop-21*u*(1-u),1.4,1.5)
      }
    }
  }
}
