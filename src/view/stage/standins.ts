import { Container, Graphics } from 'pixi.js'
import type { Layout, Pt, Tower } from '../../shared/seam.ts'
import type { YetiSprite } from '../parts.ts'
import type { Parts } from './actors.ts'

const ink = {color:0x112033,width:5}, gold = 0xffb847
function disc(x:number,y:number,w:number,h:number,color:number) {
  return new Graphics().ellipse(x,y,w,h).fill(color).stroke(ink)
}
function testYeti(height:number,fur:number):YetiSprite {
  const root = new Container(), body = root.addChild(new Container())
  const shape = body.addChild(new Container())
  shape.scale.set(height/160)
  shape.addChild(disc(-29,-10,23,11,0x36c2ff),disc(30,-10,23,11,0x36c2ff),
    disc(0,-81,61,76,fur),disc(12,-108,49,35,0x79dcff),disc(14,-92,32,9,0x1379c2))
  for (const x of [-6,31]) shape.addChild(disc(x,-119,17,7,0xffffff),disc(x+6,-118,6,5,ink.color))
  let walk = false, time = 0
  return {root,height,pose(p,f){body.scale.x=f;walk=p==='walk'},
    tick(dt){ time+=dt; body.y = -(walk?12:3)*Math.abs(Math.sin(time*6));body.rotation = .05*Math.sin(time*6) },
    heat(n){shape.tint=n>.6?0xffccab:0xffffff},wet(){},frozen(b){body.tint=b?0x48eaff:0xffffff},
    destroy(){root.destroy({children:true})}}
}

export const standins:Parts = {
  makeYeti(t,k) { return testYeti(k==='boilover'?187:k==='sprinter'?122:154,k==='boilover'?0xff8943:0xfff2d9) },
  makeVolcanic(){return testYeti(310,0x5c4541)},
  makeLofi(){
    const l = testYeti(172,0xffffff)
    l.root.addChild(new Graphics().moveTo(0,-67).lineTo(103,-38).stroke({color:0xad5b19,width:12}),disc(104,-37,29,16,gold))
    return {root:l.root,act(a,t,f){l.pose(a==='walk'?'walk':'pant',f)},tick(dt){l.tick(dt,0)}}
  },
  makeTower(t) {
    const root = new Container()
    root.addChild(disc(0,-30,68,40,0x963e25))
    const machine = root.addChild(disc(0,-93,56,57,t.kind==='bell'?gold:0xb15827))
    root.addChild(disc(0,-93,33,33,t.kind==='wheel'?0x04e7ff:gold))
    let recoil=0
    return {root,deck:[-42,-53],muzzle:[0,-93],update(now,dt){recoil=Math.max(0,recoil-dt*5); machine.scale.y=1+.084*now.level-.21*recoil},fire(){recoil=1},destroy(){root.destroy({children:true})}}
  },
  makeProps() {
    const gates = [0,1].map(()=>new Graphics().roundRect(-62,-41,124,49,10).fill(0x964524).stroke(ink))
    const wheel = new Container()
    wheel.addChild(disc(0,-42,70,52,gold),disc(0,-42,51,34,0xae5020))
    const hand = wheel.addChild(disc(-34,-42,15,15,0x38ffff))
    return {valve:()=>wheel,turnValve(side){hand.x=side?68:0},weir:s=>gates[s],
      setWeir(s,on){gates[s].scale.y=on?1:.33},drop:()=>disc(0,-37,32,40,0x4bfaff),
      tub(){const node = new Container(); node.addChild(disc(0,-17,60,37,0xb45b2a),disc(0,-38,59,28,0x34cdec));return node},
      cork(share){const p=disc(0,-16,64,44,0x70e7ff);p.visible=share<1;return p}}
  },
  Ui:class {
    menu = document.createElement('output')
    constructor(host:HTMLElement) {
      host.append(this.menu)
      this.menu.style.cssText='position:absolute;color:white;background:#162036;border-radius:14px;padding:9px;transform:translate(-50%,-130%);font:16px sans-serif;pointer-events:none'
      this.close()
    }
    show(text:string,at:{x:number;y:number}) {
      this.menu.textContent=text
      this.menu.style.left=at.x+'px'
      this.menu.style.top=at.y+'px'
      this.menu.hidden=false
    }
    update(){}
    openPad(i:number,k:string,at:{x:number;y:number}){this.show('Build '+i,at)}
    openTower(t:Tower,at:{x:number;y:number}){this.show(t.kind,at)}
    close(){this.menu.hidden=true}
    destroy(){this.menu.remove()}
  }
}

// Deliberately asymmetric channels and crossings to exercise geometry independently of Cork.
export function testLayout():Layout {
  const pair = (p:Pt[])=>[p,p.map(([x,y]):Pt=>[1080-x,y+20])]
  return {id:'test',painting:'art/fx/springs.webp',well:[540,455],valve:[540,750],trunk:[[540,530],[540,750]],
    channels:pair([[540,750],[300,840],[270,1350],[268,2320]]),roads:pair([[420,2330],[105,1700],[430,1200],[100,760],[445,510]]),
    tubs:[[100,490],[230,405],[88,620],[237,550],[980,490],[850,405],[992,620],[843,550],[540,1440],[540,1950]],
    pads:pair([[114,2050],[425,1660],[110,1200]]).flat().concat([[268,1670],[270,1250],[812,1690],[810,1270]])
      .map((at,i)=>({at,side:at[0]<540?0:1,kind:i>=6?'water':'land'})),weirs:[[285,1100],[795,1120]],depth:[.82,1.08]}
}

export function testGround(l:Layout) {
  const c = document.createElement('canvas')
  c.width=1080;c.height=2400
  const g = c.getContext('2d')!
  g.fillStyle='#174a62';g.fillRect(0,0,c.width,c.height)
  g.lineJoin='round'
  for (const line of [...l.roads,l.trunk,...l.channels]) {
    g.beginPath()
    for (const p of line) g.lineTo(...p)
    g.lineWidth=l.roads.includes(line)?123:73
    g.strokeStyle=l.roads.includes(line)?'#9e8e89':'#102a3b';g.stroke()
  }
  for (const p of l.pads) {g.beginPath();g.ellipse(...p.at,66,40,0,0,Math.PI*2);g.fillStyle='#fbdc9a';g.fill()}
  return c
}
