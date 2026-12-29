import type { Shell } from '../../../shared/seam.ts'
import { add, art, button, type Frame, type Visit } from './common.ts'

export function postLabel(state:Shell['posting']){
  switch(state){
    case 'can':return 'Post my score'
    case 'asking':return 'Posting your score…'
    case 'posted':return 'Score posted'
    case 'failed':return 'Couldn’t post. Try again'
    default:return ''
  }
}

export function board(v:Visit):Frame{
  const wall=add(v.root,'div','notice ink')
  wall.style.backgroundImage='url('+art(v.wide?'wide-board':'shore')+')'
  add(wall,'h2','','Today’s board')
  const stand=add(wall,'div','stand')
  const ranks=add(stand,'div','ranks')
  const status=add(wall,'div','warm')
  status.setAttribute('role','status')
  const post=button(wall,'Post my score',()=>v.send({c:'post'}),'action')
  add(wall,'small','','Every run here is kept on Walrus, so anyone can replay it.')
  let shown:Shell['rows'],posting:Shell['posting'],note:string|undefined
  function list(rows:Shell['rows']){
    ranks.replaceChildren()
    stand.classList.toggle('few',(rows?.length??0)<5)
    if(!rows?.length)add(ranks,'p','',rows?'Nobody has posted today. The board is yours.':rows===null?'Reading the scores…':'The scores didn’t load. Open the board again.')
    else rows.slice(0,10).forEach(({mine,player,run,score},i)=>{
      const name=mine?'You':player.replace(/^0x/,'').slice(0,4)+'…'+player.slice(-4)
      const plank=add(ranks,'div','rank'+(mine?' warm':''))
      add(plank,'span','',String(i+1))
      add(plank,'span','',name)
      add(plank,'span','',String(score))
      button(plank,'Watch run '+(i+1),()=>v.send({c:'top',run}),'','Watch')
    })
  }
  list(shown=v.shell.rows)
  function update(shell:Shell){
    posting=shell.posting;note=shell.note
    const label=postLabel(posting)
    post.hidden=posting!=='can'&&posting!=='failed'
    if(!post.hidden){post.textContent=label;post.setAttribute('aria-label',label)}
    status.textContent=note||(post.hidden?label:'')
  }
  update(v.shell)
  return ({shell})=>{
    if(shell.rows!==shown)list(shown=shell.rows)
    if(shell.posting!==posting||shell.note!==note)update(shell)
  }
}
