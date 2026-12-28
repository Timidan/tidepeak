import { BOSS_IDS, yeti } from '../../../shared/book.ts'
import { yetiIcon } from '../../yeti/index.ts'
import { keys, picture, ui } from './common.ts'

export function portrait(parent:HTMLElement,id:number,px=156){
  const boss=keys(BOSS_IDS).find(k=>BOSS_IDS[k]===id)
  if(boss){parent.prepend(picture(parent,ui(boss),'mythic'));return}
  const t=yeti(id)
  if(t) void yetiIcon(t,px).then(canvas=>{if(parent.isConnected)parent.prepend(canvas)})
}
