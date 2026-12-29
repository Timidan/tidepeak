import { Rectangle, type Application, type Container } from 'pixi.js'
import { LEVELS } from '../shared/names.ts'
import type { GameState } from '../shared/seam.ts'
import { WORLD } from './stage/wide.ts'

const paper='#ffebbc', ink='#193348', seal='#a93320'
async function image(name:string){
  const img=new Image()
  img.src='art/ui/'+name+'.webp'
  await img.decode()
  return img
}

async function png(canvas:HTMLCanvasElement):Promise<Blob>{
  // HTMLCanvasElement.toBlob may wait for an idle frame throughout the victory animation.
  const data=atob(canvas.toDataURL().split(',')[1])
  const bytes=new Uint8Array(data.length)
  for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
  const blob=new Blob([bytes],{type:'image/png'})
  if(blob.size<1500000)return blob
  const small=document.createElement('canvas')
  small.width=canvas.width*.85
  small.height=canvas.height*.85
  small.getContext('2d')!.drawImage(canvas,0,0,small.width,small.height)
  return png(small)
}

export async function paint(app:Application,world:Container,s:GameState){
  // Print the whole terrace at a fixed scale, independent of the window's crop and HUD.
  const [w,h,strip,k]=WORLD.wide?[1200,675,515,1]:[720,1440,1260,.7]
  const scene=app.renderer.extract.canvas({target:world,frame:new Rectangle(0,0,WORLD.wide?2400:1080,WORLD.wide?1350:2160),resolution:.5})
  const canvas=document.createElement('canvas')
  canvas.width=w*k
  canvas.height=h*k
  const ctx=canvas.getContext('2d',{alpha:false})!
  ctx.scale(k,k)
  ctx.drawImage(scene as HTMLCanvasElement,0,0,w,h)
  scene.width=0
  const [logo,hero]=await Promise.all([image('logo'),image('captain-'+s.captain.kind)])
  ctx.drawImage(logo,WORLD.wide?20:181,7,358,189)
  ctx.save()
  ctx.translate(0,strip)
  ctx.rotate(-.046)
  ctx.fillStyle=paper
  ctx.fillRect(-10,0,w+40,240)
  ctx.fillStyle=ink
  ctx.fillRect(-10,0,w+40,5)
  for(let x=-15;x<w+20;x+=54){
    ctx.fillStyle=x%108===39?seal:ink
    ctx.beginPath()
    ctx.moveTo(x,10);ctx.lineTo(x+25,10);ctx.lineTo(x+16,20);ctx.lineTo(x-9,20)
    ctx.fill()
  }
  ctx.font='900 43px "Tide Sans", sans-serif'
  ctx.fillStyle=ink
  ctx.fillText(LEVELS[s.shell.level][0],29,77,466)
  ctx.font='900 37px "Tide Sans", sans-serif'
  ctx.fillStyle=seal
  const score=s.shell.mode==='daily'||s.shell.mode==='endless'||!s.lives
  ctx.fillText(score?'Score '+s.score.toLocaleString('en')+'  ·  Wave '+s.wave:s.lives+' / '+s.maxLives+' lives kept',29,122,414)
  ctx.font='900 29px "Tide Sans", sans-serif'
  ctx.fillStyle=ink
  ctx.fillText('tidepeak.timidan.xyz',30,164)
  ctx.restore()
  // A tilted, inked postmark behind the captain.
  ctx.translate(w-120,strip+59-(w-720)*.046);ctx.rotate(.16)
  ctx.strokeStyle=seal
  for(const r of [102,111]){
    ctx.lineWidth=r===102?3:6
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()
  }
  ctx.lineWidth=4
  for(const y of [48,61,74]){
    ctx.beginPath();ctx.moveTo(score?-167:-247,y);ctx.bezierCurveTo(score?-142:-197,y+16,-137,y-25,-94,y);ctx.stroke()
  }
  ctx.beginPath();ctx.arc(0,0,101,0,Math.PI*2);ctx.rect(-114,-162,228,162);ctx.clip()
  ctx.rotate(-.23)
  ctx.drawImage(hero,-111,-153,222,259)
  return png(canvas)
}

// The map may be showing a different mountain. Keep just one daily print, with
// its day and score, so it cannot be mistaken for a later run or yesterday's.
let daily:{key:string,print:Promise<Blob>}|undefined
export function keepDaily(s:GameState,print:Promise<Blob>){
  const key=s.shell.today.day+'-'+s.score
  daily={key,print}
  void print.then(async blob=>{
    const cache=await caches.open('tidepeak-postcard')
    await cache.put('daily.png',new Response(blob,{headers:{'X-Run':key}}))
  }).catch(()=>{}) // private frames can still use the in-memory print
}
export async function dailyPrint(s:GameState){
  const key=s.shell.today.day+'-'+s.shell.save.daily?.score
  if(daily?.key===key)return daily.print
  const saved=await (await caches.open('tidepeak-postcard')).match('daily.png')
  if(saved?.headers.get('X-Run')===key)return saved.blob()
  throw Error('No print of this run')
}
