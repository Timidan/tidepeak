import { Container, Sprite } from 'pixi.js'
import { makeCaptain } from '../../yeti/index.ts'
import { BOSSES, LEVELS } from '../../../shared/names.ts'
import { CLIMBS } from '../../../sim/climbs.ts'
import type { BossKind, CaptainKind, LevelId, Mode, Save } from '../../../shared/seam.ts'
import { add, art, button, hint, keys, picture, place, shareButtons, sound, still, ui, type Frame, type Visit } from './common.ts'

const route=keys(LEVELS)
// Anchors on the winding stair, in the painting's 350 x 1050 sketch.
const phoneGates=[[118,851],[122,685],[197,568],[96,482],[176,412],[153,319],[191,246],[172,140]]
const trips={daily:'Daily run',endless:'Endless glacier',expedition:'Weekly expedition',together:'Play with a friend'}
const detours=[[257,756],[274,372],[81,78],[260,913]]


const phoneLandings=[[74,863],[87,665],[232,565],[57,473],[213,406],[111,310],[217,235],[133,132]]
const phoneBends=[
  [[110,844],[138,817],[168,769],[174,721],[141,695]],
  [[88,651],[112,629],[164,606],[214,587]],
  [[218,538],[152,512],[87,497]],
  [[76,451],[127,429],[154,408],[204,385]],
  [[223,374],[211,348],[160,333]],
  [[98,290],[129,269],[187,254]],
  [[200,211],[151,196],[182,163]]
]
const falls=[[221,109,12,34],[262,110,12,33],[286,106,8,27],[254,181,6,20],[263,355,10,32],[269,561,6,46],[55,201,10,15],[153,224,19,18],[126,250,16,11]]
// Coordinates on the 800 × 450 panorama. Feet land on the treads, just outside each arch.
const ridge=[[153,343],[228,286],[311,264],[362,229],[444,205],[565,180],[527,125],[638,91]]
const steps=[[125,355],[201,295],[294,277],[341,250],[419,239],[544,205],[518,151],[611,96]]
const turns=[
  [[148,351],[174,344],[193,332],[190,320],[170,308],[177,297]],
  [[221,291],[244,285],[268,282]],
  [[313,276],[336,270],[350,262]],
  [[361,242],[381,240],[400,240]],
  [[439,235],[444,220],[466,212],[491,209],[519,208]],
  [[563,198],[567,184],[551,174],[532,166]],
  [[536,141],[562,135],[590,133],[616,133],[640,130],[647,120],[630,110]]
]
const sights=[[100,300],[245,308],[264,241],[392,204],[468,176],[617,161],[562,103],[710,83]]
let previous:Save['stars']|undefined
export function remember(stars:Save['stars']){previous??={...stars}}

// The stair scrolls with the browser. Trace the captain's actual joints into a small
// canvas on that scroll layer, then leave the last drawing alone at the landing.
function climb(land:HTMLElement,kind:CaptainKind,index:number,walk:boolean,wide:boolean){
  const [landings,bends,gates]=wide?[steps,turns,ridge]:[phoneLandings,phoneBends,phoneGates]
  const [x,y]=landings[index]
  const tile=place(add(land,'canvas','guide'),x/(wide?8:3.5),y/(wide?4.5:10.5))
  tile.width=tile.height=164
  const ctx=tile.getContext('2d')!
  const actor=makeCaptain(kind)
  const scale=kind==='bram'?.175:.214
  actor.root.scale.set(scale)
  function ink(node:Container){
    if(!node.visible||!node.alpha)return
    ctx.save()
    ctx.globalAlpha*=node.alpha
    ctx.translate(node.x,node.y)
    ctx.rotate(node.rotation)
    ctx.scale(node.scale.x,node.scale.y)
    if(node instanceof Sprite){
      const {source,frame:f}=node.texture
      ctx.drawImage(source.resource as CanvasImageSource,f.x,f.y,f.width,f.height,-node.anchor.x*f.width,-node.anchor.y*f.height,f.width,f.height)
    }else for(const child of node.children)ink(child)
    ctx.restore()
  }
  const path=walk?[landings[index-1],...bends[index-1],[x,y]]:[[x,y]]
  let end=false,face:1|-1=x<gates[index][0]?1:-1
  return (t:number,dt:number)=>{
    if(end)return
    const u=still.matches||!walk?1:Math.min(1,Math.max(0,(t-.43)/1.16))
    const step=(path.length-1)*(u-.075*Math.sin(u*Math.PI*2)),i=Math.floor(step)
    const [a,b]=path[i],[c,d]=path[i+1]??path[i]
    const px=a+(c-a)*(step-i),py=b+(d-b)*(step-i)
    if(u===1)face=x<gates[index][0]?1:-1
    else if(c!==a)face=c>a?1:-1
    actor.root.position.set(px,py)
    actor.act(u>0&&u<1?'walk':'idle',t,face)
    actor.tick(dt)
    tile.style.transform='translate('+((px-x)/(wide?.5:.74))+'%,'+((py-y)/(wide?.5:.74))+'%)'
    ctx.clearRect(0,0,164,164)
    ctx.save()
    ctx.translate(82,150)
    ctx.scale(164/74,164/90)
    ctx.fillStyle='#160e20a8'
    ctx.beginPath();ctx.ellipse(1,0,16,3,0,0,Math.PI*2);ctx.fill()
    ctx.translate(-px,-py)
    ink(actor.root)
    ctx.restore()
    if(u===1){end=true;actor.root.destroy({children:true})}
  }
}

export function map(v:Visit):Frame {
  const {wide,root,shell:{save,today}}=v
  const gates=wide?ridge:phoneGates,dx=wide?8:3.5,dy=wide?4.5:10.5
  const current=route.find(id=>!save.stars[id])??'dam'
  const before=previous??save.stars,at=route.indexOf(current)
  const won=v.shell.reward?.stars&&!v.shell.watching&&!still.matches?v.shell.level:null
  const reveal=!!won&&!before[won]&&route[at-1]===won&&!save.stars[current]
  previous={...save.stars}
  const scroll=add(root,'div','ascent scroll')
  const land=add(scroll,'div','mountain')
  scroll.style.backgroundImage="url("+art("horizon")+")"
  scroll.style.setProperty('--mountain','url("'+art(wide?'wide-ascent':'ascent')+'")')
  const canvas=add(land,'canvas','spray')
  canvas.width=wide?800:350;canvas.height=wide?450:1050
  const ctx=canvas.getContext('2d')!
  const guide=climb(land,save.captain,at,reveal,wide)
  const story:Animation[]=[]
  const tell=(el:HTMLElement,keys:Keyframe[],delay:number,duration:number)=>{
    const motion=el.animate(keys,{delay,duration,fill:'backwards',easing:'ease-out'})
    if(el.classList.contains('yes'))motion.onfinish=()=>sound(el,'star')
    story.push(motion)
  }
  let skip=false
  root.addEventListener('pointerdown',()=>{skip=true;for(const a of story)a.cancel()},{once:true,capture:true})
  function play(parent:HTMLElement,id:LevelId,mode:Mode,label='Play'){
    button(parent,label,()=>{v.close();v.send({c:'level',id,mode})},'action')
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
          shareButtons(sheet,v.send,tapes.send)
        }
        if(rival?.day===today.day && rival.score!==null)
          button(sheet,'Watch your friend’s '+rival.score,()=>v.send({c:'watch',what:'rival'}),'plank')
      }
    } else if(mode==='endless'){
      add(sheet,'p','','Best wave · '+save.endless)
      if(save.stars.drydock) play(sheet,'glass',mode)
      else add(sheet,'p','','Clear '+LEVELS.drydock[0]+' first')
    } else {
      const at=save.expedition?.at??0
      today.expedition.forEach((id,i)=>add(sheet,'p',i===at?'warm':'',(i+1)+' · '+LEVELS[id][0]))
      if(save.expedition) add(sheet,'p','',save.expedition.lives+' lives left')
      play(sheet,today.expedition[at],mode,at?'Continue':'Play')
    }
  }
  button(root,'Today’s board',()=>v.go('board'),'trail board-road')
  button(root,v.shell.tour?'Back to my climb':'Open every dam',()=>v.send({c:'tour'}),'trail tour')
  route.forEach((id,i)=>{
    const [x,y]=gates[i],locked=i>0&&!save.stars[route[i-1]]
    if(reveal&&id===current){
      const bank=place(add(land,'i','mist clearing'),x/dx,y/dy)
      tell(bank,[{opacity:.98},{opacity:.86,transform:'translate(15%,-8%)',offset:.46},{opacity:0,transform:'translate(74%,-36%)'}],1150,473)
    }
    if(locked&&!wide){
      const cloud=place(add(land,'i','mist'),i%2?74:23,y/10.5-4)
      cloud.style.transform='scale('+(i%2?-1:1)+','+(.68+i*.05)+')'
    }
    const [a,b]=wide?sights[i]:[[19,782],[71,643],[22,558],[74,457],[21,373],[74,284],[29,199],[72,81]][i]
    const spot=place(button(land,"Visit "+LEVELS[id][0],()=>level(id,i,locked),"landmark",""),wide?a/dx:a,b/dy)
    spot.tabIndex=-1;spot.setAttribute("aria-hidden","true")
    const gate=button(land,LEVELS[id][0],()=>level(id,i,locked),'arch '+(locked?'shut':save.stars[id]?'lit':'hot'),String(i+1))
    place(gate,x/dx,y/dy)
    if(wide){
      const result=()=>{const n=save.stars[id]??0;return '★'.repeat(n)+'☆'.repeat(3-n)}
      for(const target of [gate,spot])hint(target,...LEVELS[id],result)
      if(locked)add(gate,'i','padlock')
    }
    if(save.stars[id]) {
      const row=add(gate,'span','chimes')
      for(let j=0;j<3;j++){
        const star=add(row,'i',j<save.stars[id]?'yes':'')
        if(won===id&&j>=Number(before[id]??0)&&j<save.stars[id])
          tell(star,[{opacity:0,transform:'translateY(-81%) rotate(38deg)'},{opacity:1,transform:'rotate(-17deg)',offset:.49},{transform:'rotate(6deg)',offset:.78},{transform:'none'}],290+j*94,248)
      }
    } else if(!locked) {
      for(let j=0;j<3;j++) add(gate,'i','vapour')
      const name=add(gate,'span','next',LEVELS[id][0])
      if(!wide&&x<104)name.style.translate='12% 0'
      if(reveal){
        const dark=add(gate,'i','unlit')
        tell(dark,[{opacity:1},{opacity:0}],1590,145)
        tell(name,[{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],1735,156)
      }
    }
  })
  keys(trips).forEach((mode,i)=>{
    const [x,y]=wide?[[123,166],[379,110],[682,277],[576,336]][i]:detours[i]
    place(button(land,trips[mode],()=>trip(mode),'trail'),x/dx,y/dy)
  })
  place(button(land,'Practice',()=>v.send({c:'learn'}),'trail practice'),wide?14:21,wide?48:88)
  let width=0,height=0,t=0
  return (_,dt,w,h)=>{
    if(!wide&&(width!==w||height!==h)) {
      width=w;height=h
      scroll.scrollTop=land.offsetTop-scroll.offsetTop+land.offsetHeight*gates[route.indexOf(current)][1]/1050-h*.49
    }
    if(friendBox?.isConnected&&lastFriend!==JSON.stringify([v.shell.friend,v.shell.note])) friend(friendBox)
    t+=dt
    guide(skip?2:t,dt)
    if(still.matches) return
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='#edffff'
    for(const [x,y,width,drop] of wide?[[684,90,7,23],[714,92,8,30],[742,92,7,22],[608,200,7,37],[406,258,6,37],[246,345,5,29]]:falls){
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
