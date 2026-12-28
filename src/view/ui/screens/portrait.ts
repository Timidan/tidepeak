import { BOSS_IDS, yeti } from '../../../shared/book.ts'
import { yetiIcon } from '../../yeti/index.ts'
import { keys, picture, ui } from './common.ts'

// The same face can be on the bench and in the line at once. Cache only small
// paintings, and copy the pixels rather than moving a canvas out of its seat.
const faces=new Map<number,Promise<HTMLCanvasElement>>()
export function face(id:number){
  const t=yeti(id)
  if(!t)return
  if(!faces.has(id)){
    if(faces.size>=32)faces.delete(faces.keys().next().value!)
    faces.set(id,yetiIcon(t,156))
  }
  return faces.get(id)
}

export function portrait(parent:HTMLElement,id:number,px=156){
  const boss=keys(BOSS_IDS).find(k=>BOSS_IDS[k]===id)
  if(boss){parent.prepend(picture(parent,ui(boss),'mythic'));return}
  const t=yeti(id)
  if(!t)return
  if(px!==156)void yetiIcon(t,px).then(canvas=>{if(parent.isConnected)parent.prepend(canvas)})
  else void face(id)?.then(original=>{
    if(!parent.isConnected)return
    const canvas=original.cloneNode() as HTMLCanvasElement
    canvas.getContext('2d')!.drawImage(original,0,0)
    parent.prepend(canvas)
  })
}
