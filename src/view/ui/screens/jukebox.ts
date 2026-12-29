import { LEVELS, TUNES } from '../../../shared/names.ts'
import { add, art, button, keys, picture, still, type Frame, type Visit } from './common.ts'

export function jukebox(v:Visit):Frame{
  const wall=add(v.root,'div','listening')
  if(!v.wide)wall.style.backgroundImage='url('+art('tea')+')'
  const player=add(wall,'div','player interior')
  player.style.backgroundImage='url('+art(v.wide?'wide-jukebox':'music')+')'
  const platter=add(player,'div','platter')
  if(v.shell.save.wearing.includes('goldRecord')) picture(platter,art('goldRecord'))
  const mark=add(platter,'i')
  const mute=button(player,'Sound',()=>v.send({c:'sound'}),'mute ink')
  const sleeves=keys(TUNES).map((tune,i)=>{
    const open=v.shell.save.tunes.includes(tune)
    const id=keys(LEVELS)[i]
    const b=button(player,TUNES[tune],()=>{
      if(open)v.send({c:'mix',tune})
      else {
        const sheet=v.show(TUNES[tune])
        picture(sheet,art(tune),'single')
        add(sheet,'p','','Clear '+LEVELS[id][0]+' to play this part.')
      }
    },'record ink','')
    b.style.left=(v.wide?49.1+i%4*11.25:4+i%4*23)+'%'
    b.style.bottom=(v.wide?(i<4?48:21.5):i<4?25:3.2)+'%'
    const hub=add(b,'div','hub')
    const disc=picture(hub,art(tune))
    if(open){
      picture(hub,art(tune),'label')
      add(hub,'i','needle')
    }
    let angle=[-9,7,-6,10,8,-10,6,-5][i]
    add(b,'span','',TUNES[tune])
    const state=add(b,'small','',open?'':'Level '+(i+1))
    if(!open)b.classList.add('sleeved')
    return (advance:number)=>{
      if(!open)return
      const active=v.shell.save.mix.includes(tune)
      if(b.getAttribute('aria-pressed')!==String(active)){
        b.setAttribute('aria-pressed',String(active))
        state.textContent=active?'On':'Off'
      }
      if(active&&advance){
        angle=(angle+advance*90)%360
        disc.style.transform='rotate('+angle+'deg)'
      }
    }
  })
  let last=-1,rotation=0
  return ({beat,shell})=>{
    if(mute.getAttribute('aria-pressed')!==String(shell.sound)){
      mute.setAttribute('aria-pressed',String(shell.sound))
      mute.textContent=shell.sound?'Sound on':'Sound off'
    }
    const advance=shell.sound&&!still.matches&&last>=0?Math.max(0,beat-last):0
    last=beat
    if(advance&&shell.save.mix.length){
      rotation=(rotation+advance*360*33.33/85)%360
      mark.style.transform='rotate('+rotation+'deg)'
    }
    for(const update of sleeves)update(advance)
  }
}
