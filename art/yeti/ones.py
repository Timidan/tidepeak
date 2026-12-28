"""Hand-inked fittings for the walking rig. Run python art/yeti/ones.py from the root."""
from io import BytesIO
import json
from pathlib import Path
import subprocess
from PIL import Image

ink, cream, gold, brass, cedar, plum = '101123','fff5cf','ffbd43','b55b24','9f4228','49273f'
parts = []
cast = {}

def p(d, color, width=3, edge=ink):
    return f'<path d="{d}" fill="#{color}" stroke="#{edge}" stroke-width="{width}"/>'

def f(d, color):
    return p(d, color, 0)

def l(d, color=ink, width=1.8):
    return f'<path d="{d}" fill="none" stroke="#{color}" stroke-width="{width}"/>'

def o(x,y,rx,ry,color,width=2,edge=ink):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="#{color}" stroke="#{edge}" stroke-width="{width}"/>'

def g(transform, art):
    return f'<g transform="{transform}">{art}</g>'

def alpha(a, art):
    return f'<g opacity="{a}">{art}</g>'

def cord(d, color, w=5):
    return l(d,ink,w+3.8)+l(d,color,w)

def yeti(name, fur, face='Blue', mouth='Blue', eyes='', **options):
    global layers
    layers=[]
    cast[name+' Yeti']=dict(height=170,fur=int(fur,16),face=face,mouth=mouth,eyes=eyes,layers=layers,**options)

# Coordinates relative to the centre of each joint. Back pieces follow the chest
# without its squash. A suspended piece pivots at the supplied point.
def add(joint, art, x=0, y=0, motion=''):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="600" viewBox="-128 -180 256 300" stroke-linecap="round" stroke-linejoin="round">{art}</svg>'
    im=Image.open(BytesIO(subprocess.run(['rsvg-convert'],input=svg.encode(),stdout=subprocess.PIPE,check=True).stdout)).convert('RGBA')
    a,b,c,d=im.getbbox()
    assert a>0 and b>0 and c<512 and d<600
    key='one'+str(len(parts))
    parts.append((key,im.crop((a,b,c,d))))
    layers.append(dict(joint=joint,key=key,x=x,y=y,left=a/2-128-x,top=b/2-180-y,motion=motion))

def pack():
    sheet=Image.new('RGBA',(2048,2048))
    bottom=2
    rows=[]
    rect={}
    for key,im in sorted(parts,key=lambda pair:-pair[1].height):
        w,h=im.size
        for i,(x,y) in enumerate(rows):
            if x+w+2<=2048: break
        else:
            x,y=2,bottom
            bottom+=h+4
            i=len(rows)
            rows.append(None)
        assert bottom-2<=2048
        rows[i]=(x+w+4,y)
        rect[key]=[x,y,w,h]
        sheet.paste(im,(x,y))
    bottom-=2
    out=Path('public/art/yeti/ones.webp')
    sheet.crop((0,0,2048,bottom)).save(out,lossless=True,method=5)
    Path('src/view/yeti/ones.json').write_text(json.dumps(dict(rect=rect,cast=cast),separators=(',',':'))+'\n')
    print(len(cast),'yetis,',len(parts),'pieces, 2048 x',bottom,out.stat().st_size,'bytes')

# Clear lake ice. The back wall shows through the chipped edges of the front.
yeti('Frozen','c2ecfa',eyes='squint')
block='M-69 43 L-74 -34 L-65 -42 L-67 -78 L-41 -116 L-16 -121 L-8 -116 L24 -126 L59 -104 L68 -67 L63 -56 L73 -4 L57 48 L18 57 L6 52 L-36 53Z'
add('back',p(block,'309fc4',4)+f('M-65 -77 L-41 -116 L-16 -121 L-8 -116 L24 -125 L56 -104 L19 -96 L-31 -99Z','adf8fd'))
def fern(x,y,angle,s):
    return g(f'translate({x} {y}) rotate({angle}) scale({s})',l('M0 0 L0 -34 M-8 -14 L0 -6 L9 -15 M-6 -22 L0 -16 L7 -24 M-4 -29 L0 -25 L4 -29 M0 -9 L-15 -8 M-8 -8 L-12 -12 M0 -4 L10 -4','ebffff',2.3))
add('front',alpha(.14,f(block,'65e4ff'))+alpha(.62,f('M-69 43 L-74 -34 L-65 -42 L-67 -78 L-41 -116 L-54 -74 L-43 -37 L-50 31 L-18 47 L-36 53Z M24 -126 L59 -104 L68 -67 L63 -56 L73 -4 L57 48 L18 57 L6 52 L46 33 L56 -33 L49 -75 L55 -95Z','63e2f4'))
    +alpha(.37,f('M-54 -74 L-41 -116 L-16 -121 L-8 -116 L23 -124 L-20 -94Z M-50 12 L41 -78 L-11 0 L-35 21Z M-12 22 L24 -26 L2 12Z','ffffff'))
    +l('M-67 -77 L-41 -116 L-16 -121 L-8 -116 L23 -125 L47 -110 M-68 -60 L-65 -42 L-73 -32 L-69 42 L-37 52 M62 -84 L66 -67 L61 -56 M71 -4 L56 47 L32 53','d9ffff',3.2)
    +l('M-41 -115 L-54 -74 L-43 -37 M-53 -66 L-61 -55 M-45 -93 L-35 -103 L-19 -109 M-49 -27 L-50 30 L-32 44 M57 -101 L50 -77 M63 -56 L56 -33 L65 -10 M41 39 L52 31','ffffff',2.5)
    +fern(-68,-24,32,1)+fern(-64,-31,-13,.67)+fern(-35,-111,60,.8)+fern(52,43,-24,.87)+fern(54,39,16,.62)
    +o(-32,-59,2,3,'e8ffff',0)+o(-27,-64,1,1,'ffffff',0)+o(47,-17,2,2,'ffffff',0))


# The stone carver left broad plane changes on the brow and short parallel cuts.
yeti('Sculpted','aaa088','Purple','Blue Smirk','squint')
cuts=l('M-10 3 l8 -6 M-7 7 l9 -7 M-2 9 l7 -6','645566',2)+l('M-10 1 l7 -5 M-7 5 l8 -6','fff1ce',1.4)
add('skull',p('M-55 -21 L-60 -40 L-43 -44 L-48 -55 L-14 -60 L-2 -54 L8 -64 L39 -60 L53 -49 L43 -31 L14 -33 L-6 -29 L-27 -12 L-33 15 L-47 3Z','b5a68d',3.5)
    +f('M-58 -39 L-42 -43 L-46 -54 L-13 -58 L3 -49 L9 -62 L38 -58 L24 -46 L-22 -39 L-32 -27 L-44 -27Z','f3dfb8')
    +f('M-54 -21 L-34 -33 L24 -46 L51 -48 L42 -32 L14 -33 L-6 -29 L-26 -11 L-33 14 L-44 3Z','746678')
    +l('M-40 -43 L-32 -41 L-29 -47 L-11 -48 M24 -46 L18 -39 L22 -33')
    +g('translate(-43 -11) rotate(-20)',cuts)+g('translate(7 -40) scale(.7)',cuts))
add('torso',g('translate(20 20)',cuts)+f('M-21 7 L-9 18 L-13 33 L-24 19Z','746877'))
add('lower',g('rotate(-15) scale(.8)',cuts))

yeti('Marble Legend','fff8ed','Blue','Purple Smile')
vein=l('M-12 -15 Q-11 -6 -4 -5 L-5 1 Q4 3 5 9 L12 13 M-4 -5 L3 -9 L8 -7','8192ae',1.7)+l('M-4 -4 L-3 0 L5 5 M-10 -6 L-9 -3','da9e43',1.5)
# Wind-cut acanthus curls carved into a single block.
add('skull',p('M-53 5 Q-71 -28 -46 -46 Q-56 -63 -36 -69 Q-18 -73 -10 -52 Q0 -80 29 -71 Q47 -66 38 -53 Q57 -59 58 -35 Q48 -47 32 -37 Q23 -28 8 -34 Q-13 -41 -24 -20 Q-21 1 -42 9 Q-52 12 -53 5Z','fff9e8',3.5)
    +f('M-49 5 Q-28 -3 -34 -24 Q-47 -36 -54 -18 Q-50 -45 -29 -35 Q-19 -27 3 -41 Q24 -56 31 -44 Q51 -54 54 -40 Q44 -47 33 -37 Q20 -32 5 -36 Q-10 -40 -26 -20 Q-24 -1 -49 5Z','91acc3')
    +l('M-46 -46 Q-28 -65 -21 -43 Q-22 -36 -31 -43 M-10 -52 Q2 -40 13 -60 Q27 -71 32 -60 Q36 -52 25 -53 M-24 -20 C-31 -40 -57 -31 -50 -12 Q-41 -2 -38 -18', '534765',2.5)
    +g('translate(4 -55)',vein)+g('translate(-43 -4) scale(.7)',vein))
add('torso',g('translate(15 18) scale(1.4)',vein))
add('upper',vein)
add('leg',g('scale(.85)',vein))

yeti('Hologram','93e6e2','Purple','Blue Smirk','blank')
def foil(d):
    return ''.join(l(d,c,w) for c,w in [('40345c',8),('67eedc',6),('fff6b2',4),('f795a7',2.5),('abc4ff',1)])
add('skull',p('M-52 12 L-70 -39 L-65 -67 L2 -52 L37 -67 L53 -42 L43 -32 L-17 -27 L-25 5 L-45 23Z','5989be')
    +f('M-67 -39 L-64 -65 L2 -50 L-22 -39 L-31 -7Z M16 -38 L37 -64 L50 -43Z','a0fff1')
    +l('M-61 -59 L-44 -54 M-60 -55 L-48 -52 M-27 -39 L-18 -37 M-31 -36 L-16 -33 M31 -45 L42 -49 M29 -41 L45 -46','fff6b2',1.5)
    +foil('M-51 6 L-56 -38 L-29 -50 L14 -40 L35 -56')
    +l('M-62 -61 L-7 -50 M-65 -44 L-49 -8 M-46 -4 L-39 12 M15 -35 L42 -42','ffffff',2.4)
    +l('M-43 -29 h19 M-41 -24 h14 M-39 -19 h9','afedff',2))
add('torso',foil('M-25 15 Q-2 31 32 6')+l('M-18 29 L9 35 M9 28 L29 17','4778a1',2))
add('lower',g('scale(.7)',foil('M-16 3 L13 -8')))

yeti('Neon','283057','Pink','Blue Smile')
def tube(d,ends,c='20e6dd'):
    return cord(d,c,6)+l(d,'fffed8',1.9)+''.join(g(f'translate({x} {y}) rotate({r})',p('M-5 -5 H5 V5 H-5Z','69758b',2)+l('M-2 -3 V3',cream,2)) for x,y,r in ends)
add('skull',tube('M-38 12 L-47 -22 Q-48 -40 -37 -42 L-31 -42 L-31 -62 A10 10 0 0 1 -11 -62 L-11 -43 L2 -43 L11 -69 Q17 -81 26 -72 Q31 -67 20 -43 L36 -43 Q47 -43 48 -31',[(-38,12,-12),(48,-31,0)])
    +tube('M-28 -18 Q-20 -38 0 -34 L35 -35',[(-28,-18,25),(35,-35,90)],'f26964'))
add('torso',tube('M-26 8 Q-2 41 29 9',[(-26,8,-25),(29,9,33)],'ff8b53'))
add('lower',g('scale(.72)',tube('M-9 -15 Q-15 -3 -8 11',[(-9,-15,13),(-8,11,-20)])))

yeti('Cactus','7fbd58','Pink','Pink Smile')
def needles(x,y,r=0):
    return g(f'translate({x} {y}) rotate({r})',o(0,0,3.1,3.3,'42683e',0)+l('M-6 -5 L0 0 L1 -10 M1 -1 L6 -5','fff2b0',2))
def rib(d):
    return l(d,'266957',5)+l(d,'3c8c4a',2)
add('skull',p('M-48 -7 C-82 -7 -79 -53 -64 -52 Q-54 -52 -57 -34 Q-56 -27 -46 -29 C-44 -71 -22 -79 0 -67 Q11 -61 12 -49 Q25 -45 27 -58 Q30 -72 41 -66 Q56 -51 36 -32 L-16 -30 L-29 -3Z','73b448',3.6)
    +rib('M-62 -49 Q-71 -21 -44 -19 M-19 -68 Q-36 -58 -34 -12 M-13 -68 Q3 -53 -6 -34 M34 -60 Q40 -44 18 -38')
    +l('M-39 -42 Q-39 -58 -26 -62 M-19 -60 Q-24 -54 -23 -43','cced84',4)
    +needles(-41,-54,-37)+needles(-63,-45)+needles(-49,-9,-55)+needles(3,-46)+needles(41,-53,43)
    +p('M-22 -65 Q-52 -75 -34 -82 L-25 -78 Q-27 -98 -13 -82 Q3 -91 0 -76 Q10 -68 -11 -64Z','ef5062',2.6)
    +o(-16,-71,9,5,gold)+l('M-23 -73 L-30 -79 M-9 -74 L-5 -78',cream,2))
add('torso',rib('M3 0 Q-4 23 3 36 M26 2 Q31 17 23 29')+needles(5,21,33))
add('lower',rib('M-3 -17 Q-9 -3 -3 15')+needles(-8,-3,-54))
add('upper',needles(-12,0,-40))

yeti('Mummy','e6c379','Purple','Purple Smirk','squint')
def wrap(d):
    return p(d,'f8e2ac',2.3,'372439')
add('skull',wrap('M-57 -12 Q-56 -49 -17 -54 L21 -50 L49 -33 Q-14 -28 -30 23 L-50 16Z')
    +wrap('M-52 -32 Q-29 -58 15 -54 L44 -38 Q0 -43 -43 -13Z')
    +wrap('M-33 -50 Q-19 -61 -6 -58 Q10 -47 49 -36 L51 -25 Q9 -25 -33 -50Z')
    +wrap('M-52 -33 L-31 -19 L-35 2 L-55 -16Z')
    +f('M-51 -3 L-33 6 L-35 17 L-49 12Z M-36 -29 L-10 -42 L-22 -47Z','ad7951')
    +l('M-25 -51 Q6 -33 41 -31 M-46 -29 L-35 -21','fffbdf',3))
add('head',wrap('M-57 -9 Q-43 -27 -11 -28 L16 -19 L12 -9 Q-19 -19 -50 5Z')+l('M-44 -12 Q-16 -26 1 -18','ba935a'))
add('head',wrap('M-45 -8 Q-65 23 -50 39 L-60 59 L-71 56 L-67 49 L-74 50 Q-60 38 -68 23 Q-72 6 -53 -12Z')+f('M-64 9 Q-65 30 -51 38 L-58 50 L-65 52 Q-53 42 -64 29Z','aa774a'),-48,-7,'sway')
wraps=wrap('M-16 -18 L15 -8 L12 4 L-17 -4Z')+wrap('M-14 5 L15 -7 L13 7 L-12 16Z')+l('M-9 7 L9 0','be955c')
add('lower',wraps)
add('leg',wraps)
add('torso',wrap('M-39 -4 L38 17 L31 34 L-39 8Z')+wrap('M-39 14 L32 -4 L35 11 L-33 30Z')+l('M-25 15 L24 3','bf8d5f'))

yeti('Gold Outline','313448','Purple','Pink')
def gilt(d):
    return l(d,ink,7)+l(d,'e58926',4.6)+l(d,'ffe171',2.8)
add('skull',gilt('M-29 28 Q-48 22 -54 4 L-45 7 Q-60 -13 -51 -25 L-44 -21 Q-34 -49 -6 -43 L-9 -52 L10 -43 Q37 -48 45 -30 M-34 12 Q-41 -10 -24 -21')
    +p('M-42 -38 L-59 -63 L-26 -56 L-19 -79 L-1 -55 L15 -72 L24 -48 L38 -52 L33 -37 L-11 -33Z','38243b',3)
    +gilt('M-41 -40 L-56 -61 L-25 -53 L-18 -74 L-1 -51 L13 -68 L23 -45 L35 -49 L32 -39 L-11 -35Z')
    +p('M-23 -48 L-14 -58 L-6 -48 L-14 -39Z',gold,2)+l('M-19 -48 L-14 -54',cream,3))
add('torso',gilt('M-29 9 Q-26 24 -9 29 L-11 21 L4 34 L27 25 L34 9'))
add('lower',gilt('M-9 -15 L-13 2 L-8 -1 L-8 12'))
add('leg',gilt('M-12 -9 L-12 12 L-6 16'))

yeti('X Ray','285077','Blue','Blue','blank')
bone='c6ffed'
add('skull',p('M-33 17 L-37 -2 C-69 -34 -34 -60 1 -54 Q36 -54 45 -29 Q7 -21 -14 -17 L-23 15Z',bone,3)
    +f('M-33 -12 L-33 -31 L-23 -22 L-20 -31 L-8 -27 L-24 -15 L-27 7Z','4a96a5')
    +l('M-34 -38 Q-14 -53 13 -44','ffffff',4)
    +p('M-55 -46 Q-74 -47 -70 -58 Q-69 -65 -62 -62 Q-58 -77 -48 -65 L-20 -48 L-24 -39Z',bone)+l('M-57 -59 L-35 -49','70b8ba',3)
    +p('M-37 -40 L-16 -67 Q-11 -78 -4 -69 Q7 -72 7 -60 L-24 -32 Q-28 -26 -32 -31 Q-42 -30 -37 -40Z',bone)+l('M-24 -44 L-11 -60','70b8ba',3))
add('torso',cord('M4 -6 L6 32',bone,6)+''.join(cord(f'M-23 {y-6} Q-27 {y+5} 5 {y} Q30 {y+2} 28 {y-8}',bone,4.5) for y in [5,16,27]))
joint=p('M-4 -9 Q-12 -11 -8 -16 Q-6 -20 0 -16 Q8 -20 8 -12 L4 -8 L4 8 Q11 10 8 16 Q6 19 0 16 Q-9 20 -9 11 L-4 8Z',bone,2)
add('lower',joint)
add('leg',g('rotate(12)',joint))


# Stout work clothes. The upper flap tucks under the beard.
def jacket(c,shade,trim,hem=37):
    return (p(f'M-45 -17 Q-41 -38 -15 -37 L34 -29 Q47 -22 44 4 L50 {hem-4} Q13 {hem+10} -47 {hem-3} L-40 13Z',c,3.6)
        +f(f'M-38 -6 Q-7 24 42 -2 L48 {hem-6} Q30 {hem+2} -44 {hem-5} L-35 24 L-12 18 L-37 15Z',shade)
        +l(f'M-43 {hem-9} Q4 {hem+3} 45 {hem-9}',trim,3)
        +l(f'M19 1 L16 {hem-1}',ink,2.4)+l(f'M23 3 L20 {hem-3}',trim,2.4)
        +o(10,17,3,3,trim,1.6)+o(9,16,1,1,cream,0))
def brim(c,sh,band):
    return (p('M-50 -27 Q-54 -66 -9 -67 Q35 -69 43 -37 L62 -32 Q68 -26 54 -24 Q14 -38 -47 -20Z',c,3.4)
        +f('M-48 -30 Q-10 -33 4 -46 L-9 -46 Q9 -52 9 -63 Q35 -58 42 -36 L-8 -34Z',sh)
        +l('M-47 -28 Q-7 -42 41 -34',band,6)
        +l('M-46 -24 Q-3 -38 46 -31',ink,2)
        +l('M-42 -44 Q-36 -56 -18 -59',cream,3.5))
def band(c):
    return (p('M-52 -31 Q-5 -55 44 -34 L51 -25 Q6 -37 -48 -15Z',c)
        +l('M-48 -28 Q-12 -44 34 -34',cream,2))
def brassring(x,y,r):
    return o(x,y,r,r,gold,2.7)+o(x,y,r*.53,r*.53,plum,2)+l(f'M{x-r*.7} {y-r*.35} l3 -3',cream,2.5)

yeti('Evan','fec28f','Blue','Purple Smirk')
add('torso',jacket('236e82','173752',gold))
add('head',brim('fbb639','ba5029','ffec91')+cord('M-25 -42 L-41 -72 L-73 -66 L-75 -55',brass,6)
    +l('M-42 -74 L-72 -68',gold,2)+o(-26,-43,6,6,gold)+brassring(-75,-55,5))
add('head',cord('M-75 -54 L-75 -8','ffe592',1.8)+p('M-80 -11 H-70 L-70 -6 Q-57 -1 -64 10 L-75 26 L-87 9 Q-92 0 -80 -6Z',gold)
    +f('M-74 21 Q-57 1 -72 -5 L-75 5Z',brass)+l('M-82 5 L-79 -1 M-78 -7 H-72',cream,3),-75,-54,'sway')

yeti('George','bec9d9','Pink','Blue','squint')
add('torso',jacket('953b35','5b2940','ffbd70'))
add('back',g('rotate(-13 -49 -52)',p('M-80 -100 H-14 V10 H-86 V-93Z','713444',3.6)
    +p('M-82 -103 Q-80 -109 -72 -109 H-18 V-95 H-82Z','ffefba',2.4)
    +l('M-75 -102 H-34','ae734a',1.5)
    +p('M-83 -95 H-18 V3 H-83Z','218483')+l('M-76 -94 V1 M-80 -87 H-30 M-80 -4 H-29',gold,3)
    +p('M-73 -60 Q-67 -83 -52 -78 Q-63 -76 -56 -66 Q-65 -72 -73 -60Z',cream,1.6)
    +p('M-87 -34 H-30 V-24 H-87Z',brass)+o(-74,-29,3,3,gold,1)))
add('head',band('234d68')+p('M-37 -24 L-7 -76 L-1 -79 L-1 -68 L-28 -20Z',gold,2.4)
    +l('M-6 -66 L-10 -69 M-29 -26 L-35 -30')+cord('M-49 -12 L-22 -13',brass,3)
    +'<g fill-opacity=".18">'+o(-3,-11,19,17,'ffdf90',3)+o(33,-13,15,15,'ffdf90',3)+'</g>'+l('M15 -13 Q17 -16 19 -13',ink,3))

yeti('Sam','c38e6c','Purple','Pink Smile')
add('torso',jacket('675169','342942','e1c999')+p('M-30 12 H5 L2 29 L-24 26Z','b45c37',2.3)+l('M-25 16 H1',cream))
add('head',band('de5229')+p('M-41 -31 Q-62 -55 -66 -33 L-57 -25 L-75 -15 Q-69 1 -45 -19Z','de5229')+o(-45,-25,9,8,'ff9443'))
add('back',g('translate(-8 -3) rotate(-15 -55 -62) translate(-110 -104) rotate(180)',p('M-63 -78 L-67 -117 Q-53 -127 -42 -117 L-46 -78Z','b65327',3.5)
    +f('M-52 -117 L-44 -117 L-48 -80 L-55 -80Z','693142')+l('M-61 -113 L-59 -89','ffb75d',3)
    +p('M-65 -85 H-44 V-72 H-65Z',gold)+p('M-61 -72 H-48 L-39 15 L-70 19Z','8395a9',3)
    +f('M-59 -70 L-55 -70 L-56 12 L-67 16Z','d4f4ef')+l('M-66 -21 L-43 -21 M-66 -14 L-43 -14',ink,6)+l('M-66 -21 L-43 -21 M-66 -14 L-43 -14',cedar,3.6)))

yeti('Kostas','50768b','Blue','Pink Smirk')
add('torso',jacket('bb672e','703032','f9c664'))
add('head',brim('277474','19405a','80c8ac')+cord('M-27 -49 V-65 C-27 -89 4 -89 4 -65 V-53','b9c9c4',6)
    +p('M-35 -59 L7 -64 L12 -34 L-31 -29Z',gold)+f('M-32 -38 L7 -53 L10 -35 L-30 -31Z','d98328')
    +o(-13,-50,5,5,ink,0)+f('M-14 -50 L-18 -38 L-8 -39Z',ink)+l('M-30 -54 L-22 -55',cream,3))
add('head',g('rotate(18 -47 -18)',cord('M-47 -19 L-47 30 L-38 30 L-38 24 M-46 18 H-38',gold,6)+brassring(-47,-14,12)+l('M-48 -1 V24',cream,1.5)),-47,-18,'sway')

yeti('Adeniyi','ffdeb0','Purple','Blue Smile')
add('torso',jacket('34576e','192942','84d4c7')+p('M-29 4 L-16 9 L-19 32 L-34 26Z','c87944'))
add('head',brim('e96632','8d3833','ffba44')+g('rotate(-5)',p('M-59 -63 H46 L55 -53 V-35 H-59Z','aa5431')
    +p('M-43 -58 H36 Q43 -58 43 -49 Q43 -40 36 -40 H-43Z','9beef4',2.6)
    +f('M-42 -48 L40 -48 Q41 -42 35 -42 H-42Z','249cb7')
    +o(6,-50,10,6,'fff9c3',1.5)+l('M-9 -58 V-41 M21 -58 V-42 M-40 -55 H-16 M26 -55 H34',cream,2.4)
    +l('M-57 -57 V-39 M48 -54 V-38',gold,4)+o(-50,-51,3,3,ink,0)))

yeti('BL','ffbca4','Purple','Purple Smile')
add('torso',jacket('248882','17445a','f2c298'))
add('head',p('M-49 -28 Q-66 -60 -23 -62 Q7 -61 12 -35Z','ca3447')+f('M-47 -30 Q-6 -41 -10 -58 Q6 -51 10 -36Z','852644')
    +l('M-44 -48 Q-38 -55 -27 -55','ff9578',4)+band('343658')
    +''.join(l(f'M{x} {y} L{u} {v}',ink,3)+o(x,y,5,5,c) for x,y,u,v,c in [(-60,-65,-41,-42,gold),(-35,-80,-30,-48,'74e1d4'),(6,-74,-10,-48,cream)]))
add('head',p('M-41 -29 C-74 -25 -34 26 -61 51 L-44 59 C-10 18 -62 -17 -32 -22Z',gold,2.6)
    +l('M-48 -15 L-42 -14 M-48 -8 L-39 -8 M-46 -2 L-40 -3 M-44 6 L-35 4 M-42 13 L-36 12 M-42 20 L-32 20 M-43 28 L-38 28 M-45 35 L-35 38 M-48 42 L-42 45')
    +p('M-57 47 L-41 55 L-45 61 L-62 52Z','916247',2),-41,-22,'sway')

yeti('Designer','a7cbc2','Pink','Purple')
add('torso',jacket('455577','292643','e3986a'))
add('back',g('rotate(-12 -52 -53)',p('M-81 -114 H22 V12 H-81Z','bc642e',3.6)
    +p('M-74 -108 H15 V3 H-74Z','fff1bd',2)+l('M-68 -32 V-62 L-45 -77 L-26 -68 V-34 M-70 -55 H-29 M-69 -40 H-33 M-65 -71 L-48 -85','387382',2)
    +p('M-50 -117 H-14 V-100 H-50Z','748496')+l('M-45 -105 H-19',cream,2)))
add('head',p('M-43 -28 Q-60 -42 -31 -56 Q-17 -77 8 -61 Q25 -59 44 -28 Q4 -39 -43 -28Z','314264')
    +f('M-37 -41 Q-26 -56 -2 -59 L-15 -52 L-5 -51Z','6e83a6')+band('dd623d')
    +g('rotate(-32 -43 -16)',p('M-49 5 V-57 L-44 -72 L-38 -57 V5Z',gold,2.5)+f('M-47 -60 L-44 -72 L-40 -60Z',ink)+l('M-46 -51 V-7',cream,2)+p('M-49 -3 H-38 V9 H-49Z','e56352',2)))

yeti('Green Painter','85cb79','Blue','Pink Smile')
add('torso',jacket('f5dfae','baa075','256050')+o(-10,21,8,5,'30795a',0)+o(4,26,4,4,'eb5835',0))
add('head',p('M-45 -25 C-86 -43 -44 -71 -10 -63 Q-23 -79 -5 -71 L1 -62 C46 -63 61 -39 28 -34Z','20835a',3.5)
    +f('M-53 -34 Q5 -32 15 -59 Q57 -48 28 -36 L-42 -26Z','154551')
    +l('M-47 -48 Q-40 -56 -19 -57','97d874',4)+band('183f40')
    +p('M-37 -15 L-64 -50 L-55 -56 L-30 -22Z','cf7636')
    +p('M-74 -58 Q-82 -66 -81 -82 Q-76 -76 -63 -77 Q-46 -74 -56 -54Z','81c74b')
    +f('M-78 -77 Q-64 -77 -68 -61 L-72 -66 L-73 -59Z','226442')
    +p('M-70 -57 L-55 -65 L-49 -52 L-61 -44Z',gold,2.6)
    +l('M-63 -56 L-57 -59',cream,2.6)+o(-32,9,5,8,'367c38',0))

yeti('President','ede2d0','Pink','Blue Smile')
add('torso',jacket('304972','1e294a',gold,43)+p('M-41 -13 Q-26 13 30 45 L49 31 Q4 12 -18 -26Z','d9363f')
    +l('M-35 -9 Q-16 16 30 40 M-23 -16 Q-7 9 44 31',gold,2.6))
add('head',band('78263d')+cord('M-43 -31 L-51 -15',gold,5)+brassring(-45,-32,9))
add('head',o(-52,25,6,8,'d48a34')+p('M-77 16 Q-69 8 -69 -3 C-69 -26 -39 -30 -37 -4 Q-36 9 -27 13 L-26 20 Q-55 28 -77 21Z',gold)
    +f('M-58 14 Q-41 2 -49 -18 Q-39 -14 -38 0 Q-36 10 -29 13Z',brass)
    +l('M-75 16 Q-49 19 -29 14 M-69 8 Q-59 11 -38 7',plum,2.2)
    +l('M-63 0 Q-64 -11 -56 -14 M-71 19 H-60',cream,3),-52,-17,'sway')


# Night watch. The waxed hood has one long folded peak and a copper throat clasp.
yeti('Batman','526782','Blue','Blue Smirk','squint')
add('torso',jacket('253048','151b35','507283',49)+p('M-36 -4 L42 -9 L48 19 Q7 34 -41 13Z','37475a')+brassring(5,16,6))
add('skull',p('M-50 37 Q-68 -6 -51 -47 L-52 -83 L-11 -63 Q38 -61 52 -26 Q-13 -47 -24 2 L-10 31 L-33 44Z','27334a',4)
    +f('M-48 -77 L-15 -60 L11 -56 Q-37 -58 -53 -17 L-48 -48Z','4d6680')
    +f('M-45 32 Q-61 -45 15 -42 Q-26 -42 -27 0 L-15 30 L-30 39Z','10172c')
    +l('M-47 -73 L-41 -48 L-45 -34 M-36 -38 Q-13 -60 18 -48','7fa5b4',2.6)
    +l('M-41 25 Q-56 -48 25 -39','b76d39',2.3))

def lamp(c,glass,wide):
    return g(f'scale({wide} 1)',cord('M-10 -2 Q-11 -26 0 -27 Q14 -24 11 -2',brass,3)
        +p('M-15 0 Q-32 26 -14 45 H14 Q32 26 15 0Z',glass)
        +f('M-13 39 Q-23 25 -14 10 L-7 3 Q-13 22 3 38Z',cream)
        +l('M-14 8 Q-20 22 -13 38 M12 8 Q20 22 11 39 M-21 26 H20',brass,1.6)
        +p('M-19 -4 H19 V6 H-19Z M-16 41 H16 V49 H-16Z',c,2.6)
        +l('M-14 0 H5 M-10 44 H5',gold,2))
def elder(light):
    wool,shade,trim=('f5e8bd','c4986a','995838') if light else ('312c38','191a2b','b54b33')
    yeti('Jedi' if light else 'Sith','e4d7bd' if light else '746479','Blue' if light else 'Pink','Purple' if light else 'Pink Smirk','squint' if light else '')
    add('torso',jacket(wool,shade,trim,44)+p('M-38 -12 Q-24 12 23 33 L38 20 L-10 -21Z',trim)+l('M-18 2 L25 27',gold))
    add('skull',p('M-49 33 Q-67 -8 -46 -43 Q-18 -76 21 -57 Q45 -44 49 -25 Q18 -41 -11 -31 Q-31 -18 -24 9 L-31 37Z',wool,3.6)
        +f('M-48 28 Q-67 -19 -24 -48 L-30 -33 Q-14 -51 21 -43 L39 -32 Q-19 -53 -27 -7 L-28 17Z',shade)
        +l('M-41 18 Q-49 -35 -14 -40 Q17 -47 38 -33',trim,4)
        +l('M-38 -38 Q-21 -55 2 -55',cream if light else '706078',3.5))
    add('head',p('M-23 5 Q-30 30 10 40 Q-34 43 -36 15 L-30 22 L-34 0Z','fff9e4' if light else 'a49aaa',2.5)
        +l('M-30 12 Q-27 26 -17 30','837a7a' if light else '5e495c'))
    if light:
        add('back',cord('M-29 -2 L-48 -108 L-78 -101 L-76 -93','995634',6)+l('M-49 -110 L-78 -103',gold,2))
        add('back',g('translate(-77 -66)',lamp('b8532a','ffbc38',.86)),-77,-93,'sway')
    else:
        add('head',p('M-47 -37 Q-44 -58 -24 -56 L-19 -49 Q-32 -50 -37 -38Z','823c33')+g('translate(-45 -48) scale(.78 .76)',lamp('602637','ff6737',1.16)))
elder(True)
elder(False)

yeti('Avatar','429ce3','Blue','Purple Smile',tuck=-12,crouch=-5)
stripe='213f80'
add('skull',f('M-47 -28 L-22 -18 L-37 -32 L-18 -27 L-28 -45 L-10 -35 L-12 -48 L2 -32 L13 -45 L15 -29 L33 -42 L27 -31 L47 -32 L34 -21 L-19 -5 L-45 1 L-33 -8 L-54 -10 L-41 -15Z',stripe)
    +p('M-26 -39 Q-17 -43 -28 -56 Q-33 -68 -15 -68 Q9 -72 16 -58 L3 -42Z','2866ab')
    +l('M-16 -63 L-6 -52 M0 -60 L-2 -55','76d8f5',3)
    +p('M-26 -48 L5 -55 L8 -43 L-24 -37Z','ca7537')+l('M-22 -44 L3 -49',cream,2.2))
add('lower',f('M-13 -12 L8 -8 L-13 -4Z M-14 2 L6 6 L-10 10Z',stripe))
add('leg',f('M-15 -8 L8 -3 L-14 1Z M-11 8 L12 4 L10 11Z',stripe))
add('torso',cord('M-41 -16 Q-6 55 41 -8',cedar,4)+''.join(o(x,y,8,9,c,2.3)+l(f'M{x-5} {y-3} l4 -3','ffdb82',2)+l(f'M{x+3} {y-2} l-3 5',plum,1.5) for x,y,c in [(-31,0,brass),(-20,12,cedar),(-6,18,'e79347'),(10,19,cedar),(25,13,brass),(36,1,'e18836')]))

yeti('Nightcrawler','65467b','Purple','Pink Smile')
add('back',cord('M-19 19 C-86 57 -103 -3 -92 -28 C-83 -52 -57 -35 -70 -20','553054',13)
    +l('M-90 13 Q-101 -7 -89 -29 Q-82 -39 -76 -34','ac799b',3)
    +p('M-75 -21 Q-64 -30 -61 -11 L-65 -15 L-68 -6 L-80 -13Z','65467b'),-19,19,'tail')
add('torso',jacket('755044','3b2835','db914b'))
add('head',band('722e31')+o(-24,-46,28,7,brass,3)+p('M-36 -46 L-35 -69 L-12 -67 L-13 -44Z','f9bc68')
    +p('M-36 -70 Q-27 -67 -12 -69 L-10 -61 Q-15 -55 -17 -62 Q-22 -66 -25 -57 L-27 -48 Q-33 -45 -32 -56 L-38 -61Z','fff3c3',2)
    +l('M-25 -69 L-24 -76',ink,2.5))
add('head',p('M-24 -68 Q-37 -75 -26 -94 Q-25 -87 -18 -84 Q-10 -75 -24 -71Z','ff8328',2.2)
    +f('M-24 -72 Q-29 -77 -24 -84 Q-16 -75 -24 -72Z','fffab2'),-24,-71,'flame')

yeti('Silver Surfer','adbfcf','Blue','Blue Smirk','squint',slide=True)
add('base',p('M-88 -14 Q-71 -34 10 -34 Q82 -33 90 -16 L86 -5 Q14 14 -84 -3Z','66768b',3.2)
    +o(1,-15,89,16,'b8c7cc',3)+f('M-86 -15 L-49 -26 L-30 -23 L-48 -3 L-74 -8Z M42 -2 L64 -24 L81 -20 L64 -5Z','fff3d5')
    +l('M-80 -6 Q-27 9 67 -3','e1fffa',2))
def pewter(d):
    return l(d,'465378',12)+l(d,'9cabb4',8)+l(d,'fffde4',4)
add('skull',p('M-49 7 Q-70 -8 -62 -39 L-52 -32 L-55 -58 Q-38 -43 -29 -51 L-35 -69 Q-10 -50 6 -55 Q29 -57 43 -32 Q-15 -37 -27 -13Z','939faf')
    +f('M-52 -14 L-56 -33 L-46 -26 L-48 -48 L-39 -39 L-18 -46 L-24 -56 L-9 -49 L11 -46 L-14 -39 L-23 -26Z','fffdea')
    +f('M-53 -5 L-25 -21 L-9 -38 L29 -38 L-18 -26 L-34 -5 L-47 6Z','3e4e69'))
add('torso',pewter('M-23 17 L-4 25 L25 10'))
add('lower',g('scale(.74)',pewter('M-6 -13 L-11 0 L-6 10')))

def belt(c):
    return (cord('M-43 13 Q5 29 44 13',c,12)
        +l('M-40 9 L-35 19 M-30 12 L-25 23 M-19 15 L-14 25 M-8 16 L-3 27 M5 16 L10 27 M17 16 L22 24 M29 13 L34 21 M38 10 L42 17',cedar,2.3)
        +cord('M6 20 L-2 39 M9 20 L23 34',c,7)+o(8,19,8,8,c,2.5))
yeti('Goku','ba5436','Pink','Blue Smile')
add('torso',belt('ffcd77'))
add('skull',p('M-47 -4 Q-73 -12 -75 -43 L-57 -34 Q-70 -54 -53 -79 Q-45 -58 -33 -58 Q-32 -84 -4 -87 Q-13 -73 0 -57 Q12 -77 34 -69 Q22 -56 43 -36 L-15 -24 L-35 -2Z','b9432c',4)
    +f('M-63 -30 L-51 -19 Q-57 -42 -52 -59 L-31 -40 L-21 -65 L-15 -40 L8 -33 L-21 -28 L-43 -8Z','6b2c36')
    +l('M-52 -69 Q-53 -58 -40 -51 M-28 -59 Q-24 -73 -14 -78 M10 -56 L21 -63','ffb44a',4)
    +band('19726b'))

yeti('Sasuke','69788e','Purple','Pink Smirk')
add('torso',belt('be985b'))
add('head',p('M-77 -24 Q-35 -56 -7 -77 Q2 -82 12 -75 L74 -31 Q62 -25 47 -25 Q-1 -36 -61 -15Z','d79a4a',3.5)
    +f('M-62 -27 L-7 -74 L13 -72 L-19 -44 L24 -48 L54 -34 L-4 -38Z','f5cd6e')
    +l('M-63 -24 L-12 -67 M-39 -32 L-3 -69 M-17 -35 L4 -68 M10 -35 L10 -62 M37 -34 L19 -62 M56 -32 L27 -55','945031',2)
    +l('M-61 -27 Q-7 -47 64 -32 M-45 -45 Q-11 -58 44 -49',ink,2.4)
    +l('M-68 -24 Q-3 -45 63 -30','ffe295',2))
add('back',g('rotate(-27 -63 -50)',p('M-70 -121 H-55 V20 H-70Z','f1bd60')
    +l('M-69 -116 H-56 M-69 -78 H-56 M-69 -13 H-56',cedar,4)+l('M-66 -110 V-26','fff3a9',2)
    +''.join(o(-61,y,2.7,3,ink,0) for y in [-106,-94,-64,-52,-40,-28])))

yeti('Terminator','938586','Blue','Purple Smirk')
def pipe(d):
    return cord(d,'c96635',7)+l(d,'ffbb67',2.3)
def bolt(x,y):
    return o(x,y,4,4,'b1c7c7',1.7)+l(f'M{x-1.5} {y+1.5} l3 -3',plum,1.4)
add('skull',p('M-50 25 L-59 -9 L-48 -39 L-27 -50 L4 -42 L-20 -24 L-15 -19 L-24 4 L-19 28 L-35 23 L-36 33Z','35445b')
    +pipe('M-42 17 L-52 -3 L-40 -33 L-15 -40 L-3 -62 L12 -56 L7 -44')
    +pipe('M-30 22 L-39 -3 L-29 -24 L-13 -28')
    +p('M-61 -19 L-27 -10 L-30 6 L-62 -1Z','568083')+bolt(-54,-10)+bolt(-36,-5))
add('head',o(-2,-11,20,20,'ab4d2c',3)+o(-2,-11,14,14,'263549',2.6)+o(-2,-11,7,7,'ffab39')+o(-5,-14,3,3,cream,0)+bolt(-16,-20))
add('torso',pipe('M-14 -1 V20 H9 V32')+pipe('M2 -3 V9 H23 V23')+bolt(-14,11)+bolt(16,9))
add('lower',p('M-14 -9 L13 -4 L12 9 L-14 5Z','507078')+bolt(-7,-1)+bolt(6,2))


# Visitors, musicians and the pass patrol.
yeti('Mariner','f6e4b6','Blue','Pink Smirk')
add('torso',jacket('245988','212948',cream)
    +l('M-39 8 Q-30 16 9 9 M-36 20 Q-18 26 9 21',cream,5)
    +p('M14 2 L4 23 L12 19 L20 28 L24 6Z','cc382f',2))
add('head',p('M-50 -28 C-85 -48 -46 -73 -7 -65 C35 -79 68 -57 39 -37 L32 -24Z','fff5d7',3.5)
    +f('M-53 -49 Q-30 -37 9 -46 L-10 -51 Q30 -51 42 -60 Q52 -47 35 -38 L-44 -30Z','a4bfd0')
    +p('M-43 -41 Q4 -50 41 -40 L56 -32 Q62 -27 46 -24 L12 -31 L-44 -22Z','213752')
    +l('M-39 -35 Q-10 -44 33 -38 M13 -32 L48 -28',gold,2.6)
    +o(-14,-45,12,12,'25627f',2.6)+p('M-21 -42 L-8 -42 Q-14 -47 -14 -53 L-19 -44Z',cream,1.3)+l('M-21 -39 H-8','81e4e7',2))
add('head',p('M-44 -36 Q-48 -28 -76 -35 L-70 -26 L-80 -18 Q-60 -12 -42 -23Z','d84330'),-46,-31,'sway')

yeti('Lucha','eb9142','Pink','Blue Smile','wild')
add('torso',belt('30a79e')+p('M-12 10 L14 8 L18 24 L1 31 L-14 24Z',gold,2.5)+o(1,18,6,6,'d83742',2))
add('skull',p('M-49 21 Q-69 -2 -51 -35 L-65 -67 Q-42 -65 -22 -51 Q-1 -57 16 -49 L45 -67 L42 -42 Q58 -24 52 3 L33 8 L15 -7 L-15 11 L-26 35Z','c42d47',3.7)
    +f('M-50 17 Q-58 -3 -49 -25 L-26 -2 L-25 31Z','72203c')
    +p('M-54 -55 L-24 -37 L-37 -31 L-31 -17 L-43 -26Z M26 -43 L40 -56 L35 -36Z',gold,2.3)
    +p('M-19 -48 Q-1 -36 13 -33 L23 -48 L19 -26 L12 -13 L3 -25 L-21 -29 L-31 -37 L-9 -34Z','50d6c7',2.6))
add('head',p('M-35 -29 Q-15 -36 -2 -29 Q-26 -19 -15 -3 L-28 11 L-25 -6Z',gold,2.4)
    +l('M-45 5 L-30 16 M-45 -3 L-37 3',cream,2.6))

yeti('Tibetan Sherpa','cd9679','Blue','Purple Smile')
add('back',p('M-80 -83 H-7 V17 H-80Z','bf7031',3.3)
    +cord('M-78 23 V-108 M-22 -110 V16 M-84 -92 H-12 M-85 -5 H-9','72402c',6)
    +p('M-89 -97 Q-61 -109 -13 -99 L-10 -77 L-85 -72Z','bb392f')
    +o(-82,-86,12,14,'e5723d')+l('M-84 -78 Q-92 -88 -83 -92 Q-75 -93 -80 -85 L-83 -87',plum,2.5)
    +p('M-84 -69 Q-60 -77 -34 -69 L-34 -17 L-84 -14Z','466c59')
    +cord('M-84 -62 L-43 -25 M-42 -65 L-84 -23 M-65 -101 L-67 -70','e5b269',4)
    +''.join(o(-79+i,-46,10,21,'d09654',2.2) for i in [0,6,12])
    +o(-69,-46,5,13,'594331',2)+cord('M-89 -51 L-57 -49',cream,3))
add('torso',jacket('933b31','572438','d6914f',42)+cord('M-37 -19 Q-28 21 -16 19 L31 5','d89e52',6)
    +l('M-39 28 Q-4 39 44 27','55b6a3',3))
add('head',p('M-40 -28 Q-45 -56 -10 -63 Q25 -61 40 -29Z','983439')
    +l('M-36 -44 Q-4 -57 32 -43','f3b355',4)+band('433149')+l('M-47 -24 Q-15 -39 42 -31','52c0b1',3))

yeti('Koto','fff2d5','Pink','Purple','squint')
add('torso',jacket('11676c','19304a','ffc677')+l('M-38 18 Q-32 6 -24 20 Q-16 9 -10 20 Q-4 11 4 22','76c8ad',3))
add('back',g('rotate(-17 -59 -52)',p('M-80 18 Q-85 -43 -77 -119 Q-62 -129 -42 -122 Q-32 -50 -41 15Z','c57439',3.5)
    +p('M-78 -110 L-77 -119 Q-56 -129 -42 -122 L-41 -112Z','5a2a28',2)
    +l('M-77 -101 L-42 -104 M-78 -16 H-42','522643',4)
    +''.join(p(f'M{x-4} {y+7} l4 -10 l5 10Z','fff7c7',1.3)+l(f'M{x} -115 V10',cream,1.35) for x,y in [(-73,-64),(-67,-82),(-61,-47),(-55,-37),(-49,-72)])))
add('head',p('M-48 -18 Q-65 -42 -31 -50 Q-40 -70 -18 -75 Q7 -77 7 -52 Q34 -54 44 -31 L9 -35 L-15 -26 L-23 -38Z','282338')
    +l('M-28 -62 Q-18 -72 -5 -62 M-16 -46 Q-6 -52 7 -48','705970',3)
    +cord('M-47 -38 L9 -63',gold,3)+o(-41,-42,13,9,'cc4248')+o(-33,-33,10,11,'f67053')+o(-42,-34,6,6,gold))
add('head',l('M-42 -31 L-42 1 M-48 -34 V-8',gold,2.5)+o(-42,2,5,6,'f35b47')+o(-48,-9,4,4,gold),-42,-31,'sway')

yeti('Chinese','f4e6c5','Blue','Pink Smile')
add('torso',jacket('c82735','872043','ffb74a',44)
    +l('M-38 -6 L-4 35 M-16 -4 L13 28 M-40 12 L-21 35 M-37 26 L-9 -4 M-24 35 L10 0 M-3 37 L13 19 M23 24 L42 3 M24 2 L45 24','f45d42',1.8)
    +''.join(cord(f'M5 {y} Q-4 {y-6} -3 {y} Q-4 {y+6} 5 {y} H24 Q33 {y+5} 33 {y} Q33 {y-5} 24 {y}',gold,2.2)+o(12,y,3,3,'fff3b3',1.3) for y in [8,21,34]))
add('upper',p('M-15 -13 Q-5 -28 13 -20 L17 11 Q-1 23 -19 12Z','bc263d')
    +l('M-15 -2 L3 14 M-3 -11 L15 7 M-13 12 L7 -14','f46b48',2)+l('M-15 10 Q1 18 14 9',gold,3))
add('head',p('M-49 -26 Q-45 -61 -8 -64 Q35 -62 43 -33Z','b61d39',3.5)
    +f('M-39 -38 Q-25 -55 -10 -60 L-15 -51 L7 -56 L-7 -44Z','fa5941')
    +l('M-7 -61 Q-24 -54 -23 -34 M-4 -61 Q12 -54 16 -34','76203f',2)
    +o(-6,-64,9,6,gold)+band('1e454a')
    +p('M-14 -43 Q-23 -39 -19 -32 Q-13 -27 -7 -35 Q-8 -44 -14 -43Z','7ad4a5',2.3)+l('M-16 -39 L-14 -40',cream,2))

yeti('Samurai','676780','Purple','Blue Smirk','squint')
add('torso',jacket('343654','1b2039',brass)
    +''.join(cord(f'M-34 {y} Q-2 {y+9} 39 {y-1}','a13532',6) for y in [6,17,28])
    +l('M-17 8 L-17 30 M22 7 L22 29',gold,3))
add('head',p('M-49 -32 Q-45 -66 -4 -66 Q30 -65 41 -41 L59 -32 L36 -26 L-14 -29 L-35 -8 L-41 23 L-71 12Z','27324f',3.6)
    +f('M-42 -40 Q-28 -65 0 -62 Q-20 -56 -18 -43Z','506587')
    +l('M-48 -25 Q-14 -46 47 -33',gold,3)
    +''.join(cord(f'M{-50-i*5} {-22+i*13} l-7 11 l23 9','a73337',5) for i in range(3))
    +p('M0 -32 Q-40 -43 -44 -80 Q-28 -59 0 -53 Q25 -59 43 -83 Q36 -45 0 -32Z',gold)
    +f('M-24 -53 L-1 -37 L20 -52 L-2 -45Z',brass)+brassring(0,-39,9))

yeti('Soldier','bbb379','Blue','Blue')
add('torso',jacket('566948','2a3a33','bb985c')+p('M-32 6 L-4 8 L-7 32 L-33 28Z','999456',2.4)
    +l('M-30 13 L-19 19 L-6 13')+o(-19,18,3,3,gold,1.5))
add('head',p('M-57 -24 Q-63 -68 -8 -72 Q40 -73 46 -39 L63 -29 L52 -23 Q10 -32 -22 -21 L-52 -6Z','657943',4)
    +f('M-52 -30 Q-20 -35 6 -45 L-7 -48 Q22 -51 16 -65 Q39 -58 45 -36Z','364f42')
    +l('M-46 -44 Q-38 -63 -12 -65','cfd681',4)
    +l('M-54 -23 Q-6 -42 51 -32 M-50 -31 Q-18 -45 42 -40',ink,2.5)
    +p('M-36 -29 L-30 -12 L-35 10 L-48 -1 L-47 -25Z','8d7140')+bolt(-41,-17))

yeti('Fashion Diva','fbb8c4','Pink','Purple Smirk')
add('torso',jacket('784373','452449','e46064')+''.join(o(x,y,6,6,'fff4cd',1.8) for x,y in [(-22,6),(-14,15),(-4,21),(8,22),(20,18),(30,9)]))
add('head',p('M-84 -10 Q-87 -32 -48 -42 Q-45 -80 -6 -74 Q22 -73 26 -49 Q65 -50 82 -31 Q64 -32 26 -28 Q-42 -28 -84 -10Z','86325c',3.6)
    +f('M-78 -15 Q-48 -37 12 -41 L61 -36 L34 -31 Q-28 -32 -78 -15Z','381e3f')
    +p('M-47 -44 Q-17 -58 26 -51 L31 -42 Q-9 -45 -49 -30Z','e64742')
    +p('M-40 -40 Q-77 -49 -79 -83 Q-52 -84 -46 -67 L-55 -66 L-42 -59Z','49c8b3')
    +l('M-72 -76 L-42 -43','fff4c9',2.4)+brassring(-42,-42,9)
    +p('M-27 -27 L13 -20 L53 -27 Q50 -2 34 -2 Q24 1 17 -14 Q11 1 -4 -2 Q-20 -4 -27 -27Z','382141',2.8)
    +l('M-17 -20 L-10 -11 M-8 -18 L-4 -13 M29 -16 L36 -10','d38394',3))
add('head',brassring(-34,9,10)+o(-34,24,6,8,'fffbe4'),-34,2,'sway')

yeti('Disco','a976ba','Purple','Pink Smile','goggles')
add('torso',jacket('304071','172143','ffde76')+p('M-28 -7 L-19 19 L-7 14 L9 32 L30 6 L38 11 L38 -9Z','f8ecda'))
tiles=['7deae0','5588bc','ffc265','cf75a7','b9beef']
add('skull',p('M-51 17 Q-71 8 -61 -14 Q-81 -40 -51 -50 Q-52 -72 -23 -67 Q-4 -89 16 -68 Q45 -76 46 -53 Q67 -43 48 -24 Q-23 -41 -27 13Z','36233d',3.5)
    +''.join(g(f'translate({x} {y}) rotate({r})',p('M-6 -6 H6 V6 H-6Z',tiles[i%5],1.5)+l('M-4 2 V-4 H1',cream,1.4)) for i,(x,y,r) in enumerate([(-47,-34,14),(-29,-48,8),(-38,-16,16),(-8,-60,-6),(9,-46,7),(26,-56,8),(36,-39,13),(-53,-6,-12)])))


# The last eight carry the stranger things that grow on the mountain.
yeti('Zombie','9fbb72','Purple','Purple Smirk','blank')
add('skull',p('M-45 -22 L-58 -40 L-42 -38 L-37 -51 L-21 -42 L-9 -53 L14 -42 L9 -29 L-17 -25 L-26 -13Z','63506a',2.5)
    +p('M-36 -30 Q-23 -49 -36 -68 L-24 -74 Q-10 -56 -22 -32Z','fad9a0')
    +p('M-57 -50 C-59 -79 -22 -89 -8 -73 Q-1 -67 -3 -63 Q-32 -63 -57 -50Z','df4438',3)
    +l('M-52 -62 Q-48 -72 -34 -73','ff9150',3)
    +o(-33,-69,5,4,'ffedbd',0)+o(-17,-69,3,3,'ffedbd',0)
    +p('M-4 -36 Q9 -57 33 -50 Q28 -31 -4 -36Z','457646',2))
add('head',l('M-46 -20 L-26 -7 L-33 4 L-21 16 M-45 -10 L-36 -19 M-34 -4 L-26 -14 M-38 0 L-26 6 M-30 14 L-22 7',plum,2.8)
    +o(-2,-10,6,6,'f1b53b')+o(-1,-9,2.5,3,ink,0))
add('torso',p('M-21 10 L7 4 L13 26 L-16 30Z','725373',2.2)+l('M-18 6 L-15 13 M-8 4 L-6 11 M-3 24 V32 M6 22 L8 29',cream,2.4))

yeti('Sweet Treat','ffb09f','Pink','Blue Smile')
add('skull',p('M-52 -19 Q-59 -46 -24 -53 L36 -44 Q58 -32 46 -25 L31 -21 L-21 -14 L-32 4 L-46 -1Z','9e462f')
    +p('M-41 -37 Q-57 -67 -27 -73 Q-8 -79 0 -65 Q18 -76 28 -59 Q45 -57 43 -36 Q54 -23 46 -19 Q39 -15 37 -30 L21 -28 Q10 -36 -8 -29 L-22 -32 Q-28 -23 -28 -13 Q-34 -4 -40 -14 L-42 -27 Q-69 -30 -41 -37Z','fff0b4')
    +f('M-33 -42 Q-2 -48 -9 -60 Q3 -52 16 -57 Q15 -46 38 -44 L36 -33 L14 -35 L-9 -31 L-23 -36 L-37 -24Z','fa8c83')
    +l('M-37 -57 Q-31 -67 -19 -65 M-24 -52 L-20 -51 M12 -61 L16 -58','ffffff',4)
    +l('M-34 -45 L-29 -48 M-8 -57 L-4 -54 M21 -42 L29 -43','ac392c',3)
    +o(0,-68,12,12,'d22b3e',2.6)+o(-4,-73,4,3,'ffafa2',0)
    +l('M1 -76 Q5 -87 16 -89','392131',3.5))
add('torso',p('M-38 4 Q-12 23 35 0 L29 25 L-4 38 L-33 26Z','cc793a')+l('M-29 14 L-11 31 M-6 15 L10 30 M9 12 L23 24 M20 10 L-11 31 M-6 15 L-18 27','ffce7f',2.5))

yeti('Gigabrain','b5d3ed','Pink','Purple','wild')
add('skull',p('M-54 -18 C-72 -30 -66 -55 -53 -57 Q-52 -77 -28 -73 Q-8 -92 5 -77 Q32 -86 39 -65 Q63 -63 51 -39 L43 -28 L-26 -23Z','eb7a89',3.8)
    +f('M-58 -40 Q-43 -26 -30 -46 Q-24 -34 -8 -48 Q14 -41 16 -60 Q28 -43 50 -54 L47 -37 L-33 -23 L-54 -26Z','b03d63')
    +l('M-53 -57 Q-32 -64 -37 -46 M-28 -73 Q-33 -56 -15 -56 Q-4 -54 -13 -44 M4 -76 Q-9 -64 7 -60 L5 -46 M38 -65 Q22 -69 23 -56 Q24 -48 34 -51 M-60 -41 Q-52 -50 -47 -42',plum,3)
    +l('M-47 -63 L-40 -67 M-20 -69 Q-18 -76 -10 -76 M12 -70 L22 -73 M37 -58 Q45 -61 46 -53','ffbfad',3.7)
    +p('M-55 -33 Q-6 -50 51 -37 L46 -26 Q-9 -37 -52 -19Z','437586')
    +l('M-48 -29 Q-18 -41 46 -33','90e6df',3)+bolt(-37,-29)+bolt(27,-31))
add('torso',pipe('M-35 1 L-22 21 H16 L26 7')+o(0,21,12,12,'31415b')+o(0,21,7,7,'8be4dc'))

yeti('Chimera','b26942','Purple','Pink Smirk')
def horn(x,y,r,size):
    return g(f'translate({x} {y}) rotate({r}) scale({size})',p('M20 13 C-19 36 -43 -15 -13 -30 Q12 -44 26 -20 Q35 5 8 7 C-6 7 -9 -12 4 -12 Q1 -4 10 -6 Q18 -10 10 -19 C-19 -32 -30 17 20 13Z','edb057',3.3)
        +l('M-18 -26 L-11 -18 M-5 -32 L-3 -23 M8 -34 L6 -23 M21 -26 L13 -20 M26 -15 L15 -14 M25 -5 L14 -7 M16 4 L13 -5',cedar,2)
        +l('M-22 -13 Q-18 -29 3 -29',cream,3))
add('skull',p('M-51 -9 L-83 -39 Q-54 -44 -32 -31 L-30 5Z','75303b')+horn(25,-43,18,.87)+horn(-40,-32,-17,1.15))
add('torso',p('M-33 1 L32 0 Q24 27 -4 36Z','4d9678')+l('M-21 9 Q-13 20 -6 8 Q2 20 11 7 Q15 15 22 8 M-10 20 Q-4 27 2 17 Q10 23 15 15','174655',2.5))
add('back',cord('M-20 25 Q-99 37 -78 -28','458064',9)+p('M-84 -23 Q-102 -37 -83 -45 L-66 -34 L-76 -24Z','7ab977')+o(-85,-36,4,4,gold)+o(-85,-36,2,3,ink,0),-20,25,'tail')

yeti('Angel','fff5cd','Blue','Pink Smile')
def wing(x,y,angle,k):
    return g(f'translate({x} {y}) rotate({angle}) scale({k} 1)',p('M1 11 Q-51 0 -54 -19 L-44 -17 Q-66 -30 -63 -44 L-51 -39 Q-73 -62 -64 -85 Q-51 -56 -22 -55 Q7 -52 1 11Z','fffbe0',3.5)
        +f('M-52 -59 Q-25 -34 -8 -47 L-3 7 Q-32 3 -45 -12 L-22 -8 L-49 -34 L-28 -25Z','9cc7da')
        +l('M-45 -18 Q-34 -12 -18 -12 M-51 -39 Q-40 -29 -25 -27 M-40 -43 Q-17 -41 -15 -31','465370',2.3))
add('back',wing(-30,-7,-4,1)+wing(26,-1,9,-.91))
add('head','<g fill-opacity="0">'+o(-3,-70,42,10,ink,9)+o(-3,-70,42,10,gold,4.7,gold)+'</g>'+l('M-42 -72 Q-33 -79 1 -80',cream,2.3))
add('torso',p('M-33 0 Q-3 25 37 0 L34 11 L-1 28 L-33 12Z',gold)+o(1,20,8,10,'64bfb5'))

yeti('Galaxy','403968','Purple','Blue Smirk')
def stars(x,y,s):
    return g(f'translate({x} {y}) scale({s})',f('M-10 0 L-2 -2 L0 -12 L3 -2 L10 0 L2 2 L0 11 L-2 3Z','ffde90')+o(10,10,2,2,'fffaf0',0)+o(-14,-9,2.5,2.5,'82c8eb',0))
add('skull',g('rotate(-16 -12 -48)',o(-12,-46,34,34,'5674bb',3.7)
    +f('M-44 -44 Q-5 -16 15 -63 Q39 -25 -10 -15 Q-36 -14 -44 -44Z','373361')
    +l('M-39 -54 Q-30 -75 -8 -73','a0edec',4)
    +p('M-45 -57 C-107 -41 -65 -23 22 -35 Q73 -49 19 -58 L21 -50 C71 -43 -73 -32 -45 -49Z','faab5c',2.8)
    +l('M-65 -43 Q-61 -31 -6 -38',cream,2.7))+stars(-42,-9,.8)+stars(-9,-56,.7))
add('torso',stars(9,18,1.25))
add('lower',stars(0,0,.64))

yeti('Fire','f26326','Pink','Pink Smirk')
flame=p('M-47 4 Q-67 -21 -53 -48 L-45 -33 Q-29 -57 -38 -72 L-19 -58 Q1 -62 6 -90 Q32 -71 18 -49 Q35 -49 39 -66 Q59 -34 43 -23 L-11 -22 L-29 8Z','eb4024',3.6)+f('M-44 -8 Q-53 -23 -48 -30 L-39 -19 Q-23 -37 -27 -53 L-17 -43 Q6 -54 9 -76 Q19 -42 3 -37 Q18 -29 38 -47 L34 -26 L-26 -14Z','ffa62a')+f('M-38 -11 Q-18 -18 -16 -37 L-10 -31 L0 -45 L-2 -26Z','fff477')
add('skull',flame,0,-20,'fire')
add('torso',f('M-22 11 Q-16 21 -7 8 L1 22 L15 7 L12 24 L28 15 L21 31 L-1 39 L-20 29Z','ffc436')+f('M-7 21 L-3 30 L9 24 L-2 35Z',cream))
add('lower',f('M-12 -2 L-4 7 L2 -13 L7 9 L11 1 L7 14 L-8 14Z','ffcd2c'))

yeti('Unicorn','ffe6e6','Blue','Purple Smile')
add('skull',p('M-51 -10 Q-81 -45 -63 -67 L-32 -47 Q-18 -69 4 -52 L30 -63 L37 -34 L-22 -11 L-26 26 L-45 35 L-42 17 L-60 24Z','53c3b4',3.3)
    +f('M-57 -57 L-50 -24 L-36 -40Z M-30 -38 Q-23 -55 -6 -51 Q-41 -28 -36 13 L-50 17Z','eb7398')
    +l('M-53 5 Q-54 -21 -34 -31 M-41 28 L-36 20','fff4c8',3)
    +g('rotate(14 7 -43)',p('M-5 -39 Q0 -74 9 -95 L20 -41 Q8 -31 -5 -39Z',gold,3.4)
        +l('M4 -75 L12 -79 M1 -63 L14 -69 M0 -51 L16 -57 M-1 -40 L16 -46',brass,2.6)
        +l('M4 -59 L8 -81',cream,2.6)))
add('torso',cord('M-38 -2 Q-24 27 34 6','54afaf',6)+p('M-6 17 L4 9 L14 18 L5 32Z','eb648f')+l('M-1 18 L4 14',cream,2.5))

pack()
