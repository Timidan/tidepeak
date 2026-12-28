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
  const display=picture(booth,art(selected),'display')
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
      if(selected===k)return
      selected=k
      if(!still.matches)display.animate([{transform:'translateY(-14%) rotate(-4deg)'},{transform:'translateY(2%)',offset:.75},{transform:'none'}],{duration:210})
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
    display.src=art(selected)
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
        button(actions,worn?'Take off':'Put on',()=>v.send({c:'wear',good:selected}),'action')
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
