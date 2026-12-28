import { GOODS } from '../../../shared/names.ts'
import type { GoodKind } from '../../../shared/seam.ts'
import { add, art, button, keys, picture, still, type Visit, type Frame } from './common.ts'

export function stall(v:Visit):Frame{
  const market=add(v.root,'div','listening')
  market.style.backgroundImage='url('+art('horizon')+')'
  const booth=add(market,'div','market interior')
  booth.style.backgroundImage='url('+art('market')+')'
  const stock=keys(GOODS)
  let selected:GoodKind=stock[0],order:GoodKind|undefined
  const display=button(booth,'Try on',tryOn,'display','')
  const sample=picture(display,art(selected))
  let preview=false
  function tryOn(){
    preview=!preview
    show()
  }
  function show(){
    // These details are cut from the dressed terrace, village and record player.
    sample.src=preview?'art/ui/try-'+selected+'.webp':art(selected)
    display.classList.toggle('fitted',preview)
    display.setAttribute('aria-label',(preview?'Show item · ':'Try on · ')+GOODS[selected][0])
    if(!still.matches)display.animate([{transform:'perspective(590px) rotateY(-24deg) rotate(-3deg)'},{transform:'rotate(1deg)',offset:.76},{transform:'none'}],{duration:192,easing:'ease-out'})
  }
  const name=add(booth,'div','ticket ink')
  const rack=add(booth,'div','goods')
  const info=add(booth,'div','counter')
  const desc=add(info,'div')
  const actions=add(info,'div','row')
  add(info,'small','','Free play. Looks only. Half goes to the Lofi Foundation’s water wells, 35 in 100 to the builders and 15 in 100 to real yetis’ tip jars.')
  const status=add(booth,'div','report ink')
  status.setAttribute('role','status')
  let tag='',connecting=false
  const picks=stock.map(k=>{
    const b=button(rack,GOODS[k][0],()=>{
      selected=k
      preview=true
      show()
      refresh()
    },'','')
    picture(b,art(k))
    return b
  })
  function connect(){
    const wallets=v.shell.wallets??[]
    connecting=true
    if(wallets.length<2){v.send({c:'wallet'});return}
    const sheet=v.show('Connect wallet')
    for(const wallet of wallets)button(sheet,wallet,()=>{v.close();v.send({c:'wallet',name:wallet})},'action')
  }
  function refresh(){
    const {wallet,save,paying,note,selling}=v.shell
    const [title,description,cost]=GOODS[selected]
    const owns=wallet?.goods.includes(selected),worn=save.wearing.includes(selected)
    const pending=paying==='asking'
    const sent=order===selected&&paying==='sent'
    name.textContent=title+' · '+cost.toLocaleString('en-US')+' $LOFI'
    desc.textContent=description
    picks.forEach((p,i)=>p.setAttribute('aria-pressed',String(stock[i]===selected)))
    const focused=actions.contains(document.activeElement)
    actions.replaceChildren()
    status.textContent=''
    if(pending)status.textContent='Check your wallet'
    else if(sent)status.textContent='Payment sent'
    else if((connecting||order)&&note)status.textContent=note
    else if(order&&paying==='failed')status.textContent='Payment failed'
    if(!wallet){
      button(actions,'Connect wallet',connect,'action').disabled=pending
    }else{
      connecting=false
      if(owns){
        button(actions,worn?'Take off':'Put on',()=>{v.send({c:'wear',good:selected});preview=!worn;show()},'action')
      }else if(selling===false){
        add(actions,'strong','warm','Sales are closed')
      }else if(wallet.lofi<cost){
        add(actions,'strong','warm','Not enough $LOFI')
      }else{
        const buy=button(actions,'Buy',()=>{
          order=selected
          buy.disabled=true
          v.send({c:'buy',good:selected})
        },'action')
        buy.disabled=pending||sent
      }
      button(actions,'Disconnect',()=>{order=undefined;v.send({c:'wallet'})},'ink').disabled=pending
    }
    if(focused)actions.querySelector<HTMLButtonElement>('button:enabled')?.focus({preventScroll:true})
  }
  return ({shell})=>{
    const next=[shell.wallet?.address,shell.wallet?.lofi,shell.wallet?.goods.join(),shell.save.wearing.join(),shell.selling,shell.paying,shell.note].join('|')
    if(next!==tag){tag=next;refresh()}
  }
}
