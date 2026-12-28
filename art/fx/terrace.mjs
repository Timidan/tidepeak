// Original small props for the stage. Run from the project root with node.
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
let svg='', paths='', x=0,y=0,row=0
const rect={}, ink='#211624', cream='#ffebae', white='#fffdf1'
const gradient=(name,...colors)=>{
  svg+='<linearGradient id="'+name+'" x2="20%" y2="100%">'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>'
  return 'url(#'+name+')'
}
const wood=gradient('wood','ffd681','d07c39','8f3f23'), brass=gradient('brass','fff6bc','ffc452','b64d1e','ffd678'), ice=gradient('ice','efffff','82ecfa','2887b5','173857')
const shape=(tag,fill,line,w)=>{paths+='<'+tag+' fill="'+(fill||'none')+'" stroke="'+(line||'none')+'" stroke-width="'+w+'"/>'}
const p=(d,c,line=ink,w=3)=>shape('path d="'+d+'"',c,line,w)
const l=(d,c=cream,w=2)=>p(d,null,c,w)
const o=(x,y,a,b,c,line=null,w=2)=>shape('ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'"',c,line,w)
const group=(t,f)=>{paths+='<g transform="'+t+'">';f();paths+='</g>'}
function cut(k,w,h){
  if(x+w+6>1024){x=0;y+=row;row=0}
  svg+='<g transform="translate('+(x+3+w/2)+' '+(y+3+h/2)+')">'+paths+'</g>'
  rect[k]=[x+3,y+3,w,h]
  x+=w+6;row=Math.max(row,h+6);paths=''
}
let seed=387
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
// Split cedar slats and two warp cords.
for(let i=-4;i<=4;i++) group('translate('+i*17+' '+(rnd()*4-2)+') skewX(-10)',()=>{
  p('M-8-39 Q-7-42 7-40L8 38 5 42H-8Z',wood,ink,2.3)
  l('M-6 34V-38H5M-3-22V-6','#ffdb8e',1.7)
  l('M3 33Q-2 19 3 1M4-31V-16','#854323',1.3)
  if(i%3===1)o(1,4,3,6,'#af5529','#723820',1)
})
for(let j of [-29,28]){
  for(let i=-4;i<=4;i++)group('translate('+(i*17-j*.18)+' '+j+')',()=>{
    p('M-10 0Q-4-7 9-2L10 3Q-3 0-10 5Z','#cd954a',ink,1.7)
    l('M-8 0L2-2M-3-1L0 2')
  })
}
cut('cedar',184,94)
for(let i=0;i<3;i++){
  const ry=15+8*i
  o(0,3,65,ry,'#be8853',ink)
  o(-1,-2,64,ry,'#fff2c8','#854527')
  for(let j=0;j<104+i*28;j++){
    const a=j*2.4, r=j<42?1:Math.sqrt(rnd())
    const x=Math.cos(a)*r*63, y=Math.sin(a)*r*ry
    group('translate('+x+' '+y+') rotate('+(rnd()*145)+')',()=>{
      o(0,0,5,2.9,y>9&&rnd()<.43?'#f2d39f':white,'#c99d6f',.86)
      l('M-3-1H1','#fff',1.3)
    })
  }
  cut('rice'+i,144,80)
}
p('M-3 23Q-1-1-5-24L3-24Q0 1 4 24Z',white,'#c58b55',1.1)
cut('sticky',14,54)
// Copper samovar in a stall. The projecting shelf takes loose cups.
p('M-56 32V-43H53V36Z','#572a23')
for(const a of [-52,51]) group('translate('+a+' 0)',()=>{
  p('M-6 51V-47H6V49Z',wood)
  l('M-3-36V35')
  p('M-7 48V38H7V48Z',brass)
})
p('M-60 24L-52 12H50L63 23V35L-62 37Z',wood)
l('M-59 25H61')
p('M-34-23Q-60-36-46-6L-27 0M30-24Q57-38 43-6L27-1',brass)
p('M-27 14Q-42-19-24-33L20-35Q38-19 25 14Z',gradient('urn','fff5b5','ca6b32','713421','e09b51'))
o(-1,-32,27,6,brass,ink)
p('M-10-37V-44H6V-37Z',brass)
l('M-24-21Q-28-10-22-4M-13-23L-16-16',white,3)
l('M-29-3Q0 5 27-3','#78c8d7',5)
p('M-5-10H6V1L-2 10H-9L-4-1Z',brass)
p('M-68-32L-49-60L36-64L68-38Q65-22 41-31Q31-20 16-28Q0-18-17-27Q-34-19-39-27Q-62-20-68-32Z',gradient('awning','6ac1c8','18658b','11294b'))
l('M-65-34Q0-28 64-38M-39-30L-31-56M-17-30L-16-57M16-32L12-57M41-34L26-57','#ffdb83',3)
l('M-48-56L34-60','#d3ffff',3)
cut('stall',146,134)
p('M-14-6Q-13 13 0 11Q13 11 14-6Z','#bddcea')
o(0,-6,14,5,'#ac4b1e',white,2)
l('M-10-1Q0 6 11-1','#175c97',3)
l('M-9-6L-4-7',cream)
cut('china',36,30)
p('M-80-2L-56-34L46-39L73-23L82 6L66 29L-45 38L-77 23Z',gradient('rim','e1eece','8ba2a6','324251'))
p('M-79-6L-55-35L48-39L75-22L80 1L60 19L-52 27L-77 12Z',gradient('soap','fffddd','91cbbb','ecf9de'),'#414253',2)
l('M-74-7L-53-32L34-35M-56 22L15 17M33 15L54 14',white,3)
l('M-45 6L-10-21M-29 3L1-20M26 3L51-21',white,5)
l('M-58 12Q-48-1-20-2M19-14Q47-11 63 1','#609c9e',1.5)
o(50,4,8,4,'#80cccd','#fff')
cut('soap',174,88)
for(const y of [-17,13])group('translate(0 '+y+')',()=>{
  p('M-49-5Q-66-17-64-4Q-73 11-49 5L49 6Q69 14 64 1Q69-16 48-6Z',gradient('bone'+(y+25),'fffcd3','e5ba86','884530'))
  l('M-56-5L-51-3H21')
})
for(let j=-2;j<=2;j++)group('translate('+j*23+' 0)',()=>{
  p('M-8-24L4-28L8 20L-1 29L-6 21Z',ice)
  l('M-4-21V13','#efffff',3)
})
cut('grate',146,66)
p('M-12 25L-10 4L3-29L13 10L8 29Z',ice,'#142337')
p('M-8 1L2-24L-1 10L-9 23Z',white,null)
l('M0 9L10 14','#befaff')
cut('fang',32,66)
// Blue willow porcelain, freshly split on the rim.
for(let i=0;i<14;i++) {
  const a=2.4*i,d=Math.sqrt(i/14)
  group('translate('+Math.cos(a)*71*d+' '+Math.sin(a)*39*d+') rotate('+(i*73)+')',()=>{
    p(i%2?'M-11-9L1-4L14-7L5 12L-8 8Z':'M-13-6Q0-11 16-6L1 11Z','#9fcede',ink,2.7)
    l('M-9-4L3-2L11-5','#2365b2',4)
    l('M-10-7L2-5L12-7',white,3)
    l('M-5 0L-1 6',white)
  })
}
cut('shards',188,122)
const puddle='M-78-12Q-71-28-47-25Q-24-49 9-33C52-43 49-22 77-16Q103 9 57 17Q51 36 9 32C-8 46-23 26-51 31Q-64 28-59 17Q-100 12-78-12Z'
for(const soup of [true,false]) {
  p(puddle,soup?gradient('stock','fff59a','eb9421','c4530d','ffa833'):gradient('gum','ffb82c','aace41','617621','b46b1f'),'#4d3021')
  l('M-74-10Q-68-24-47-21Q-27-40-9-33M57-18Q79-15 80-6M-58 22Q-50 31-31 26','#fff7b4',3)
  for(let i=0;i<21;i++){
    const a=i*2.4,d=Math.sqrt(i/21),u=Math.cos(a)*d*71,v=Math.sin(a)*d*33,w=3+rnd()*8
    o(u,v,w,w*.59,soup?'#ffc343':'#c7941d',soup?'#be6716':'#88631d',1.8)
    o(u-w*.26,v-w*.25,w*.51,w*.15,'#fff6a5')
  }
  if(soup) for(let i=0;i<3;i++) group('translate('+(i-1)*32+' '+[7,-15,10][i]+') rotate('+[-14,9,-28][i]+')',()=>{
    const curl=['M-28 6Q-18-19-6-9C12 7-17 15-8 1S18-9 23-1','M-32 4Q-12-12-1-8C15-1-4 10-8 3S20-11 31 4','M-38-2Q-16-16 6-4C17 6-5 10-6 4S21-4 28 5'][i]
    l(curl,'#924615',8);l(curl,'#ffda61',5);l(curl,'#ffffbb',1.8)
  })
  else {
    p('M-44 3Q-50-19-29-24Q-10-25-11-14Q5-9-4 10Q-27 23-44 3Z',gradient('bubble','ffffa1','9aba2d','b57a0e'),'#78501c',2)
    l('M-41-9Q-37-20-28-18',white,4)
  }
  if(soup) for(const [u,v] of [[-48,-12],[43,-11],[26,21],[-12,11],[10,-4],[-8,24]])group('translate('+u+' '+v+') rotate('+u+')',()=>o(0,0,6,3,'#84a944','#37451c',1.6))
  cut(soup?'stock':'gum',188,96)
}
p('M-78-4L-56-34L-2-44L59-32L85-3L79 16L35 39L-26 44L-80 24Z',ice,'#283b56')
p('M-78-8L-52-34L-1-43L63-30L82 0L42 30L-23 37L-76 18Z',gradient('dusk','ffcca4','8dcbed','4185ac','183f68'),'#d3ffff')
p('M-69 17L-40 0L-29 8L-12-11L7 5L22-3L50 9L32 24L-23 30Z','#a3d8f0',null)
l('M-53 1L-12-34M-46 11L10-37M3 19L51-23','#efffff',4)
l('M12 23L57-16','#defeff',10)
cut('mirror',184,104)
o(0,0,84,49,gradient('pool','103545','0b98a2','51e6cb'),ink,6)
for(let i=0;i<35;i++){
  const a=i*2.4,d=Math.sqrt(rnd())*68
  o(Math.cos(a)*d,Math.sin(a)*d*.52,rnd()*7+1,1,rnd()<.46?'#2a99a3':'#9bebdb')
}
for(let i=0;i<18;i++){
  const a=i*Math.PI/9, w=15+rnd()*5, h=10+rnd()*6
  group('translate('+Math.cos(a)*79+' '+Math.sin(a)*44+') rotate('+Math.atan2(.56*Math.cos(a),-Math.sin(a))*57.3+') scale('+w/18+' '+h/14+')',()=>{
    p('M-18-5L-11-14H11L18-5L16 8L3 13L-13 9Z','#51404a',ink,2.5)
    p('M-17-6L-9-14L10-13L16-5L9 4L-10 3Z',i%3?'#8f8390':'#b99579','#574958',1.5)
    l('M-13-7L-8-12H3','#ffdeb3',2.5)
  })
}
cut('pool',214,140)
for(let i=0;i<6;i++)group('rotate('+60*i+') scale('+[1,.6,.94,.68,.99,.85][i]+')',()=>{
  l('M-8-57Q43-62 35-18Q38-38 23-41','#85f9ee',3)
  o(30,-39,2,1,white);o(27,-44,1,1,white)
  l('M2-52Q32-47 22-21Q12-9 18-7','#edfdf4',2)
})
cut('eddy',132,132)
// Wet hawser: short lengths between the moving knots.
p('M-22-4H22V4H-22Z','#9d5329',ink,2)
for(let x=-20;x<22;x+=9){
  l('M'+x+' 3l4-6','#55251c',2)
  l('M'+(x+3)+' 0l2-3','#ffd58a',2.8)
}
l('M-18 3H8','#6ea9a5',1.2)
cut('rope',48,14)
p('M-19-10L-1-20L19-13L17 11L1 20L-17 13Z',ice)
p('M-17-10L0-3L17-12L0-18Z','#cfffff','#fff',2)
l('M0-2L1 17M-13-4V6','#fff',2)
cut('cube',46,46)
p('M-16 1Q-34-16-32 0Q-30 11-13 10M13 10Q25 10 33-11L24-10L12-3',brass)
p('M-13-14Q-29-2-13 16Q0 22 15 15Q26 0 12-14Z',gradient('porcelain','fffdee','93cfe3','41679d'))
o(0,-14,16,5,brass,ink)
o(0,-21,6,4,brass,ink)
l('M-17-3Q-8 9 16 1','#1c3962',4)
l('M-13-6L-9-8',white,4)
cut('pot',74,56)
p('M-20-2Q-10-11 0-7Q8-15 21-3Q10 8-10 6Z','#ed9429','#914620',2)
l('M-12-3L-5-5M5-6L12-5',cream,3)
cut('tea',48,28)
// Oblique cut through the advancing lip, tapering into broken foam.
p('M-22-52Q12-38 14-20Q23 3 14 28Q8 46-20 53Q10 32-5 19Q-17 8-4-13Q7-35-22-52Z',gradient('front','bcecdc','2994ac','39dfdd','176085'),null)
l('M-14-48Q10-39 13-21L18-19Q23-8 17 1Q23 12 14 23Q14 40-9 48','#e1ffff',5)
l('M1-32Q13-21 9-7M7 8Q11 28-5 34','#affff9',3)
for(let j=0;j<17;j++)o(9+rnd()*13,rnd()*46-23,rnd()*2,1.8,white)
cut('crest',54,112)
const silk=gradient('north','c3faff00','80ffd536','a4ffe189','66c4ce99','e0feff00')
for(let j=0;j<17;j++) {
  const v=8*Math.sin(j*.53)
  p('M'+(-34+j*4)+' '+(v-60)+'l-3 117h8l4-117Z',silk,null)
}
l('M-33 41Q-15 47 2 40T33 41','#cffbfa',2)
cut('silk',84,136)
p('M-28 0L-16-4L-7-3L2-7L14-3L28 1L15 4L6 3L-4 7L-18 3Z',ice,'#163751',1.3)
l('M-22 0L-5-1L3-5L8-3L19-1',white)
cut('braid',62,20)
// Hammered gold disc and its dark lacquer label.
o(0,0,44,44,brass,ink,4)
for(let j=15;j<44;j+=4)o(0,0,j,j,null,'#9c5020',1.6)
p('M-13-6L-34-22L-20-35L-8-12ZM7 12L19 37L34 22L13 6Z','#fffaaf',null)
o(0,0,15,15,'#1b3855',ink,2)
o(0,0,6,6,cream)
o(0,0,3,3,ink)
cut('record',96,96)
p('M-34-22L-28 19Q0 36 28 20L34-22Z',wood)
o(0,-20,34,14,'#e9a361',ink,3)
for(let j=0;j<27;j++){
  const a=j*2.4,d=Math.sqrt(rnd())*30
  o(Math.cos(a)*d,-20+Math.sin(a)*d*.31,1+rnd()*2,1,'#894126')
}
l('M-31-1Q-6 16 31 0','#6c321d',10)
l('M-31-3Q-6 14 31-2',cream,4)
l('M-23 4L-20 17M-8 10L-7 20','#ae5526')
cut('cork',80,78)
p('M-6-35L-8 58L5 58L8-35Z',wood)
p('M-36-51Q-41-31-35-14H33L36-52Z',wood)
o(-31,-33,10,20,'#f4b466',ink,3)
o(-31,-34,6,14,null,'#944224',2)
l('M-17-49V-18M22-50V-16',ink,9)
l('M-17-49V-19M22-50V-16','#ffc768',4)
l('M-3 1V48')
cut('mallet',92,124)
p('M-80-7Q-87 0-80 9L25 8Q43 48 78 13Q83-17 34-12L21-6Z',wood)
o(52,0,28,13,'#0a6489',ink,3)
p('M27 3Q39-6 57-1T77-3Q70 15 46 11Z',ice,'#d0fffa',2)
l('M-78-3L15-2M-64 3H-39')
l('M-26-6V6M-18-6V6','#174664',5)
cut('scoop',178,68)
// Split platform cap, dislodged slate and paper creases.
p('M-22 9L-14-13L7-18L22-2L17 14L-13 17Z','#62464a')
p('M-21 6L-13-12L7-17L12 0L-2 7Z','#b89674','#573936',1.8)
l('M-15-4L-11-11L2-14')
cut('chip',52,42)
p('M-21-10L1-5L18-14L14 8L-12 14Z','#f9efdb')
p('M1-5L14 8L-6 9Z','#ea7731',ink,1)
cut('leaf',50,36)
p('M-38-2L-6-5L4 0L32-5L40 0L1 4L-8 2L-40 5Z','#fffbd2','#f59822',2.5)
cut('bolt',88,16)
l('M-3-19V-6L4-10V7L-3 10V19','#10332c',8)
l('M-3-19V-6L4-10V7L-3 10V19','#9ffacc',3)
cut('stroke',20,50)
p('M-82 45L-89-12L-58-78L-24-102L32-93L74-60L90-13L74 70L46 92L-38 97L-72 77Z','#8ddaff66','#1c384e',4)
p('M-80 42L-84-17L-55-74L-18-98L-40-61L-64-37Z','#d4ffffbb','#ceffff')
p('M70-56L86-13L72 67L46 89L13 92L46 61L61 20Z','#217bae99','#a1e6fd')
l('M-55-18L-19-65M-37-12L-8-49M-61 76L-37 89L-5 91','#e0ffff',5)
cut('rime',196,216)
p('M-72 85L-54 17L-29 8L-36-35L12-58L19-91M-32 12L20 19L61-22L84-19M-32-21L-59-50',null,'#d2ffff',7)
l('M-72 85L-54 17L-29 8L-36-35L12-58L19-91M-32 12L20 19L61-22L84-19M-32-21L-59-50','#366a91',3)
cut('cracks',196,216)
paths+='<rect x="-135" y="-111" width="270" height="222" rx="37" fill="#241926" stroke="#170f15" stroke-width="20"/><rect x="-135" y="-111" width="270" height="222" rx="37" fill="none" stroke="#ce6628" stroke-width="13"/><rect x="-130" y="-106" width="260" height="212" rx="32" fill="none" stroke="#ffcf66" stroke-width="4"/>'
cut('frame',298,248)
// The lip curls inwards before the sheet shreds into fingers.
p('M-44-57Q-9-65 43-58Q32-20 33 12L46 57L24 39L17 58L7 51L-4 63L-22 45L-37 60L-32 24Z',gradient('sluice','09405c','12acc6','61f1ed','cdfffc'),null)
l('M-42-55Q-18-59 34-57M-42-54Q-32-20-31 20L-39 58M39-55Q22-22 40 51M-24-35L-16 29M-12-53Q-8-44-5-25M19-41L14 23M-4 24L-4 51','#deffff',3)
l('M-24-50L-19-30M7-58L4-9M22-23Q24 8 30 33M-20 12L-19 38','#0996b4',3)
cut('sheet',100,136)
p('M-86-60H86V60H-86Z',gradient('incoming','21a3b9','146989','0b3959'),null)
for(let i=0;i<34;i++) group('translate('+(rnd()*137-69)+' '+(rnd()*111-56)+')',()=>{
  l('M-12 2Q-6-2 0 0L11-1',i%2?'#0b416e73':'#95f4f875',1+rnd()*2)
})
cut('inlet',172,120)
// The back course inside the well is gradually exposed.
o(0,0,99,43,gradient('pit','0a1924','1a3241','574944','30303a'),'#201925',2)
l('M-94-7 Q-66-35 0-33 T93-8 M-88 21Q-62-9 0-7T88 17','#101622',4)
l('M-54-35L-53-25M-8-42L-7-34M37-39L37-29M67-29L67-22M-34-28L-33-4M16-32L14-7M80-15L79 9M-82-13L-80 13','#0e1922',3)
l('M-77-10Q-56-26-30-26M19-29L34-27M43-25L62-20','#536469',2)
cut('lining',204,92)
o(0,0,98,41,gradient('sourceWater','07516a','0faabc','2cc5c9','76e4e6'),'#04364a',3)
l('M-81-8Q-55-33 32-27 M40-25L62-20 M-52 20Q0 32 63 16','#7ddce5',3)
l('M-45 3Q-39-10-6-11 M20-9Q64 1 35 9M-20 2Q4 11 15-1','#dcffff',3)
o(-9,-7,9,2,white);o(36,15,6,2,'#75edeb')
cut('water',204,92)
// A doubled orange cord and a frayed pennant for the second captain.
const cord='M-78-12Q-73 8-33 9Q17 14 45 5Q70-8 52-12Q35-6 51 4L68 8'
l(cord,ink,13);l(cord,'#da451d',8)
for(let i=0;i<14;i++){
 const x=-72+i*9,t=(x+9)/67
 l('M'+x+' '+(8-15*t*t)+'l-3 4','#ffce65',2.8)
}
p('M56 4L80-3 75 4 87 9 60 13Z',wood,ink,3)
l('M62 5L73 2M66 8L78 7',cream,1.7)
cut('scarf',182,44)
const source='<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="'+2*(y+row)+'" viewBox="0 0 1024 '+(y+row)+'" stroke-linejoin="round" stroke-linecap="round">'+svg+'</svg>'
const png=execFileSync('rsvg-convert',{input:source,maxBuffer:8e6})
execFileSync('magick',['png:-','-quality','95','public/art/fx/terrace.webp'],{input:png})
writeFileSync('src/view/fx/terrace.json',JSON.stringify(rect)+'\n')
