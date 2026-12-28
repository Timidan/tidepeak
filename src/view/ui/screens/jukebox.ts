import { LEVELS, TUNES } from '../../../shared/names.ts'
import { add, art, button, keys, picture, still, type Frame, type Visit } from './common.ts'

export function jukebox(v:Visit):Frame{
  const wall=add(v.root,'div','listening')
  wall.style.backgroundImage='url('+art('tea')+')'
  const player=add(wall,'div','player interior')
  player.style.backgroundImage='url('+art('music')+')'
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
    b.style.left=(4+i%4*23)+'%'
    b.style.bottom=(i<4?25:3.2)+'%'
    const disc=picture(b,art(tune))
    disc.style.rotate=[-9,7,-6,10,8,-10,6,-5][i]+'deg'
    add(b,'span','',TUNES[tune])
    const state=add(b,'small','',open?'':'Level '+(i+1))
    if(!open)b.classList.add('sleeved')
    return (beat:number)=>{
      if(!open)return
      const active=v.shell.save.mix.includes(tune)
      if(b.getAttribute('aria-pressed')!==String(active)){
        b.setAttribute('aria-pressed',String(active))
        state.textContent=active?'On':'Off'
      }
      const pulse=(beat+i*.043)%1
      disc.style.translate=active?('0 '+(-5-(still.matches||!v.shell.sound?0:6*Math.sin(pulse*Math.PI*1.5)*Math.exp(-pulse*4)))+'%'):''
    }
  })
  return ({beat,shell})=>{
    if(mute.getAttribute('aria-pressed')!==String(shell.sound)){
      mute.setAttribute('aria-pressed',String(shell.sound))
      mute.textContent=shell.sound?'Sound on':'Sound off'
    }
    const playing=shell.sound&&shell.save.mix.length>0&&!still.matches
    mark.hidden=!playing
    if(playing)mark.style.rotate=(beat*360*33.33/85)%360+'deg'
    for(const update of sleeves)update(beat)
  }
}
