"""Run from the project root to cut the original transparent sheets into the game atlas."""
from pathlib import Path
import json
from io import BytesIO
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

here = Path(__file__).parent
pieces = {}
def read(name):
    return Image.open(here / (name + '.png')).convert('RGBA')

def add(name, im, width, height=None):
    im = im.resize((width, height or round(im.height * width / im.width)), Image.Resampling.LANCZOS)
    pieces[name] = im

def cut(sheet, box):
    im = sheet.crop(box)
    alpha = np.array(im.getchannel('A'))
    alpha[alpha < 36] = 0
    im.putalpha(Image.fromarray(alpha))
    return im.crop(im.getbbox())

def polygon(points):
    mask = Image.new('L',(600,550))
    ImageDraw.Draw(mask).polygon(points,255)
    return mask

def blank():
    return Image.new('RGBA',(600,550))

def decal(name,im):
    # All face decals share coordinates on the head. Crop away unused space.
    x,y,r,b = im.getbbox()
    add(name, im.crop((x,y,r,b)),round((r-x)*.48),round((b-y)*.48))
    offsets[name] = [round(((x+r)/2-315)/5,2),round(((y+b)/2-280)/5,2)]

offsets = {}
base, rock, kit = map(read, ('base','rock','kit'))
# Cut the collection face into a pad, a hinged lip and movable eyelids.
faceMask = polygon([(215,226),(228,181),(254,151),(302,125),(349,128),(386,150),(417,130),(465,125),(502,141),(542,191),(545,245),(535,276),(571,308),(577,354),(552,392),(507,416),(443,436),(360,441),(284,433),(215,384),(196,354),(198,317),(218,295),(241,290)])
face = base.crop((0,0,600,550))
face.putalpha(faceMask)
lipMask = polygon([(195,340),(204,314),(224,298),(247,294),(276,301),(316,319),(350,319),(398,304),(438,304),(466,310),(492,305),(531,288),(550,290),(569,307),(576,334),(569,364),(542,397),(500,423),(427,440),(356,442),(285,431),(245,414),(214,388)])
lip = face.copy()
lip.putalpha(lipMask)
padMask = np.minimum(np.array(faceMask),255-np.array(lipMask))
padMask[323:] = 0
face.putalpha(Image.fromarray(padMask))
def colorize(im,color):
    a = np.array(im).astype(float)
    r,g,b = a[:,:,:3].transpose(2,0,1)
    blue = (b>r+45) & (b>g+18)
    a[blue,:3] = np.clip(np.array(color)*b[blue,None]/240 + (g[blue,None]-155)*.37,0,255)
    return Image.fromarray(a.astype('uint8'))
for color,rgb in [('Blue',(70,172,245)),('Pink',(255,136,159)),('Purple',(181,122,232))]:
    decal('pad'+color, colorize(face,rgb))
    decal('lip'+color, colorize(lip,(12,152,242) if color=='Blue' else rgb))
    im=blank()
    d=ImageDraw.Draw(im)
    for x,y,w,h in [(231,209,170,53),(403,199,130,50)]:
        d.chord((x,y-h+5,x+w,y+h),0,180,fill=rgb,outline='black',width=8)
        d.line((x,y+4,x+w,y+4),fill=rgb,width=14)
    decal('blink'+color, im)

def ellipse(name,bounds,fill,edge,width=8):
    im=blank()
    ImageDraw.Draw(im).ellipse(bounds,fill,edge,width)
    decal(name, im)
ellipse('wild',(220,140,403,277),'white','black',12)
ellipse('pupil',(280,200,336,256),'black','black')
# A curved opening follows the upward corners of the original lip crease.
opening=blank()
x=np.arange(240,540)
curve=1-((x-390)/150)**2
top=list(zip(x,326+curve*5))
bottom=list(zip(x[::-1],326+curve[::-1]*78))
ImageDraw.Draw(opening).polygon(top+bottom,'#10283f','black',8)
decal('open',opening)
ellipse('tongue',(298,355,455,393),'#ff8590','black',5)
ellipse('bubble',(250,180,350,280),'#ff5a16','#671606',9)
ellipse('shine',(250,180,295,225),'#fffbc0','#fffbc0')
ellipse('beam',(235,203,403,253),'#f5ffff','#00ecff',10)
glow=Image.new('L',(120,120))
ImageDraw.Draw(glow).ellipse((28,28,92,92),255)
im=Image.new('RGBA',glow.size,'white')
im.putalpha(glow.filter(ImageFilter.GaussianBlur(13)))
add('glow',im,96)
for name,box,width in [
    ('ladle',(0,0,1254,235),450),('cloud',(788,237,1254,530),190),('cup',(400,255,720,521),84),
    ('cork',(60,240,370,530),155),
    ('drop',(615,650,655,678),37)]:
    add(name,cut(kit,box),width)
# Expose the inner cedar grain as the bowl empties.
wood=np.array(pieces['ladle']).astype(float)
r,g,b=wood[:,:,:3].transpose(2,0,1)
inside=(b>r+50)&(g>r+50)&(np.indices(b.shape)[1]>346)
wood[inside,:3]=np.stack((g[inside]*.67+36,g[inside]*.33+18,g[inside]*.13+10),axis=1)
add('emptied',Image.fromarray(wood.astype('uint8')),450)
# A curled lock from the crown. Feather just its root into the hot coat.
lock=base.crop((338,6,424,78))
a=np.array(lock).astype(float)
a[:,:,:3]*=[.62,.26,.11]
a[:,:,3]*=np.linspace(1.65,0,72).clip(0,1)[:,None]
add('curl',Image.fromarray(a.astype('uint8')),49)
lever=Image.new('RGBA',(940,174))
lever.paste(kit.crop((4,82,885,165)),(0,46))
lever.alpha_composite(cut(kit,(70,240,370,530)).resize((171,171)),(768,1))
add('lever',lever,200)
spring=read('spring')
for i,(l,r) in enumerate([(0,478),(478,1016),(1016,1536)]):
    block=cut(spring,(l,0,r,340))
    a=np.array(block).astype(float)
    # Leave the fractures, snow and boundary opaque over the frozen animal.
    depth=nd.distance_transform_edt(a[:,:,3]>115)
    a[:,:,3]*=np.maximum(np.clip(1-depth/35,.0,1),.48+.43*(a[:,:,0]/255)**3)
    mask=Image.new('RGBA',block.size,'white')
    mask.putalpha(Image.fromarray(np.clip((depth-1)*120,0,255).astype('uint8')))
    add('shell'+str(i),mask,175)
    add('ice'+str(i),Image.fromarray(a.astype('uint8')),271)
for name,box,w in [
    ('jet0',(0,340,500,680),203),('jet1',(520,340,920,680),163),
    ('jet2',(951,340,1536,680),215),('foam',(485,730,1060,986),325),
    ('steam',(1100,684,1440,1024),84),('towelL',(32,691,262,1024),99),('towelR',(262,691,480,1024),99)]:
    add(name,cut(spring,box),w)
# Take the wet footprint from the same broken ring as the foam.
wet=pieces['foam'].copy()
wet.putalpha(Image.fromarray(nd.binary_fill_holes(np.array(wet)[:,:,3]>90).astype('uint8')*200))
wet.paste((12,41,57),mask=wet.getchannel('A'))
add('wet',wet,160)
decal('flushed',colorize(face,(255,66,55)))

boxes=[(15,5,615,555),(630,15,1241,555),(40,560,420,967),(470,565,752,967),(841,586,1166,956),(25,982,310,1253),(360,981,725,1254),(748,984,1224,1253)]
rockBoxes=[(25,3,610,531),(628,15,1242,531),(35,531,392,910),(469,530,731,917),(831,540,1163,920),(23,916,343,1246),(379,919,718,1247),(731,917,1241,1244)]
names=['head','body','upper','lower','leg','fist','hand','foot']
widths=[252,222,100,87,90,65,67,96]
def basalt(im):
    # Keep the yellow cores in the interior of deep fissures. No molten silhouette.
    a=np.array(im).astype(float)
    r,g,b=a[:,:,:3].transpose(2,0,1)
    depth=nd.distance_transform_edt(a[:,:,3]>110)
    edge=np.clip(1-depth/(im.width*.065),0,1)
    warm=np.clip((r-b-32)/80,0,1)
    a[:,:,:3]+=(np.array([51,47,59])-a[:,:,:3])*(warm*edge)[:,:,None]
    return Image.fromarray(a.astype('uint8'))

def cool(im,part):
    a=np.array(im).astype(float)
    r,g,b=a[:,:,:3].transpose(2,0,1)
    m=np.clip((r-b-40)/110,0,1)*np.clip((r-182)/48,0,1)
    if part=='head': m[(np.array(faceMask)>0)] = 0
    a[:,:,:3] += (np.array([12,89,152])-a[:,:,:3])*m[:,:,None]
    return Image.fromarray(a.astype('uint8'))
for name,box,rockBox,w in zip(names,boxes,rockBoxes,widths):
    fur = base.crop(box) if name=='head' else cut(base,box)
    stone=rock.crop(rockBox).resize((600,550)) if name=='head' else cut(rock,rockBox)
    if name=='head':
        # Fill behind the moving face, following the black contours.
        for im,c in [(fur,'#eef5ff'),(stone,'#393441')]:
            im.paste(c, (0,0,600,550),faceMask.crop((15,5,615,555)).filter(ImageFilter.MaxFilter(15)))
    if name in ('foot','hand','fist'):
        add('blush'+name,colorize(fur,(244,105,83)),w)
    add(name,fur,w)
    stone=basalt(stone)
    add('rock'+name,stone,round(w*1.5))
    add('cold'+name,cool(stone,name),round(w*1.5))
    # Singed fringe follows the individual inked locks, inside the alpha.
    if name in names[:5]:
        a=np.array(pieces[name]).astype(float)
        depth=nd.distance_transform_edt(a[:,:,3]>95)
        y,x=np.indices(depth.shape)
        fade=np.clip(1-depth/(5+w*.052),0,1)*np.clip((y/a.shape[0]-.22)*2,0,1)
        a[:,:,:3]*=[.72,.30,.09]
        a[:,:,3]*=fade
        add('singe'+name,Image.fromarray(a.astype('uint8')),round(w*.72))

# Each wardrobe layer is fitted to either the torso or the crown socket.
hats, clothes, extras = map(read, ('hats','clothes','extras'))
for i,name in enumerate(['blueBand','grayBand','redBand','plush','halo','viking','tieBand','crown','fish']):
    x,y=(i%3)*418,(i//3)*418
    add(name,cut(hats,(x,y,x+418,y+418)),[222,232,232,256,159,256,232,171,168][i])
for i,name in enumerate(['pouch','glacier','hoodie','flowers','jersey','sun','coat','camo','ski']):
    row=i//3
    x=[0,417,834] if row!=1 else [0,428,823]
    x0,x1=(x+[1254])[i%3:i%3+2]
    add(name,cut(clothes,(x0,row*418,x1,row*418+418)),191)
for name,w,box in [
    ('patch',116,(0,90,429,354)),('coin',57,(429,45,783,391)),('goggles',165,(789,88,1254,376)),
    ('flame',83,(13,402,354,800)),('aurora',349,(363,429,821,754)),('scroll',84,(830,438,1240,763)),
    ('orb',50,(0,822,377,1227)),('lantern',60,(434,768,759,1246)),('flake',90,(779,781,1254,1254))]:
    add(name,cut(extras,box),w)
# Preserve the ink and cel shading while masking each material to all the furry joints.
patterns=read('patterns')
for i,material in enumerate(['RGB','Ice','Circuit Board','Cave Painting','Emerald','Super Saiyan 4','Water','Cosmic Outline','BAYC Gold','Tie Dye']):
    x,y=44+(i%3)*402,44+(i//3)*402
    pattern = hats.crop((165,975,330,1064)) if i==9 else patterns.crop((x,y,x+361,y+361))
    for part in names[:5]:
        im=pieces[part]
        swatch=np.array(pattern.resize(im.size,Image.Resampling.LANCZOS)).astype(float)
        a=np.array(im).astype(float)
        a[:,:,:3]*=swatch[:,:,:3]/255
        if material=='Cosmic Outline':
            depth=nd.distance_transform_edt(a[:,:,3]>150)
            a[(depth>3)&(depth<6),:3]=[65,240,255]
        add(material+part,Image.fromarray(a.astype('uint8')),round(im.width*.84))

def pack():
    # Fill gaps in earlier rows to keep the original sheet dimensions.
    atlas = Image.new('RGBA',(2048,1901))
    gap=4
    bottom=gap
    rows=[]
    rect={}
    for key,im in sorted(pieces.items(),key=lambda item:-item[1].height):
        w,h=im.size
        for i,(x,y) in enumerate(rows):
            if x+w+gap<=atlas.width:
                break
        else:
            i=len(rows)
            x,y=gap,bottom
            rows.append((x,y))
            bottom+=h+gap
        assert bottom<=atlas.height
        rect[key]=[x,y,w,h]
        atlas.paste(im,(x,y))
        rows[i]=(x+w+gap,y)
    print(len(rect),atlas.size)
    dest=Path('public/art/yeti/parts.webp')
    buffer=BytesIO()
    atlas.save(buffer,format='WEBP',quality=91,method=4)
    dest.write_bytes(buffer.getvalue())
    Path('src/view/yeti/atlas.json').write_text(json.dumps(dict(rect=rect,offsets=offsets),separators=(',',':'))+'\n')
pack()
