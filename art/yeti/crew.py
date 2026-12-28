"""Draw on a 3x transparent master. Run from the repository root."""
import json
import subprocess
from pathlib import Path

parts = {}
ink = '101123'
white = 'fffdf1'
ice = '93c8e2'
blue = '314888'
deep = '172757'
gold = 'f4ae44'
cedar = 'cc7032'

def path(d, c='none', w=2.8, line=ink):
    fill = 'none' if c == 'none' else '#'+c
    return f'<path d="{d}" fill="{fill}" stroke="#{line}" stroke-width="{w}"/>'

def shade(d, c):
    return path(d, c, 0)

def pen(d, c=ink, w=1.55):
    return path(d, 'none', w, c)

def oval(x,y,a,b,c,w=2,line=ink):
    return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="#{c}" stroke="#{line}" stroke-width="{w}"/>'

def group(t, art):
    return f'<g transform="{t}">{art}</g>'

def add(name,w,h,art):
    parts['crew'+name] = (w,h,art)

# The short jacket opens at the hip. Double white piping follows the hem.
def coat(main, shadow, edge, sash):
    return (path('M14 17 Q22 6 43 5 L73 5 Q99 8 103 24 L101 50 L110 79 Q91 89 68 85 L61 76 L57 87 Q25 93 3 80 L12 48Z',main)
      +shade('M13 37 Q31 46 51 41 L87 23 L100 22 L99 51 L108 78 Q94 85 72 83 L82 68 L67 55 L52 65 L24 74 L42 58 L13 61 L9 68Z',shadow)
      +shade('M16 18 Q38 6 55 14 L47 26 L20 32 L24 24 L13 28Z','ffffff')
      +path('M30 10 L46 4 Q57 26 78 41 L68 50 Q49 37 30 10Z',edge,2)
      +path('M87 9 L99 14 Q71 43 68 63 L66 81 L57 87 Q52 53 87 9Z',edge,2)
      +pen('M5 73 Q25 84 57 79 M70 78 Q89 82 106 73',edge,4)
      +pen('M8 68 Q27 77 53 74 M77 73 Q96 72 104 68',edge,1.7)
      +path('M11 47 Q57 56 101 44 L103 56 Q55 70 10 59Z',sash,2.3)
      +pen('M14 50 Q50 58 98 47','fff5b5',2)
      +path('M62 52 Q50 48 46 61 L56 61 L49 70 L58 71 L65 60 L71 69 L78 65 L70 58 L79 53 Q76 46 62 52Z',sash,1.9)
      +oval(64,56,6,5,sash,1.5))
add('Happi',114,92,coat(blue,deep,white,'16b5c9'))
add('Sleeve',50,51,path('M12 6 Q29 -2 41 13 L47 42 Q25 52 3 44 L6 16Z',blue)
    +shade('M38 13 L45 41 L8 43 L26 30 L20 31Z',deep)
    +pen('M6 37 Q26 42 44 35',white,5)+pen('M9 31 L18 32 M10 18 Q11 8 23 8','7ca7ef',2))
add('Wrap',120,38,path('M5 12 Q20 16 39 9 Q76 -1 104 6 Q115 7 117 23 L102 23 Q69 21 40 33 L11 36 Q1 31 5 12Z',white)
    +shade('M6 20 Q16 29 41 20 L33 27 Q52 22 62 23 L31 32 L12 34Z',ice)
    +pen('M42 14 Q74 4 107 10 M47 26 Q92 15 113 19','4975aa',2)
    +path('M23 23 Q16 5 7 9 Q-2 19 9 29 Q18 36 27 28Z','e9fcff',2.4)
    +pen('M9 16 Q15 14 17 24 M25 22 L35 16','4e87ae',2))
add('Tail',57,35,path('M54 7 Q31 -3 20 9 L3 16 L10 20 L4 32 Q18 35 32 25 Q43 15 51 17Z',white)
    +shade('M48 10 Q26 14 21 25 L8 30 Q21 32 33 21 L48 16Z',ice)
    +pen('M13 13 L19 29 M18 12 L24 26',blue,2.2))
add('Pail',62,70,pen('M7 38 Q6 3 28 4 Q52 3 55 35',ink,7)+pen('M7 38 Q6 3 28 4 Q52 3 55 35','e7b86d',3)
    +path('M3 29 L59 29 L54 60 C52 70 14 70 9 61Z',cedar)
    +shade('M42 35 L57 32 L52 59 Q51 65 29 66 L39 61Z','843822')
    +shade('M10 33 L19 36 L22 62 L14 60Z','ffbd62')
    +pen('M20 38 L23 64 M35 40 L34 65 M48 36 L45 63 M15 45 L16 50','592532',1.6)
    +path('M6 48 Q28 59 56 48 L55 54 Q30 65 7 54Z','38677a',1.8)
    +pen('M10 51 L22 54 M37 55 L46 54',ice,1.7)
    +oval(31,29,28,10,'ffba59',2.8)+oval(31,29,23,6,'813626',1.7)
    +pen('M7 27 Q11 22 23 22','fff4ae',2))
add('Fill',48,15,oval(24,7,22.6,6,'0ecbd8',1,'0a7892')+pen('M5 7 Q12 2 23 4 M30 10 L39 8','edffff',2))
add('Oar',166,37,path('M4 14 L96 13 C111 13 105 4 123 4 L155 2 Q167 3 162 31 L121 34 C108 34 108 23 97 23 L5 24 Q1 21 4 14Z','d4813e')
    +shade('M5 21 L106 18 L126 28 L160 23 L161 29 L120 32 L104 22 L5 23Z','904128')
    +pen('M9 16 L99 15 M113 11 Q118 7 129 7 L152 5','ffdc89',2.3)
    +pen('M125 18 Q135 13 155 16 M133 22 L142 22','994122',1.8)
    +path('M93 12 L104 11 L105 24 L93 25Z','289eb3',2)+pen('M96 14 L97 21',white))
add('Litter',204,36,path('M22 4 Q95 27 182 5 L165 25 Q112 42 43 27Z',blue)+pen('M5 7 Q101 20 199 7',ink,9)+pen('M5 7 Q101 20 199 7',cedar,5)+pen('M6 6 L50 10 M111 12 L170 9','ffca62',2)+pen('M37 10 L42 24 M160 11 L158 26',white,5))
# Pack with clear gutters for mip levels.
def pack():
    rect, rows, sheet = {}, [], []
    bottom = 9
    for key,(w,h,art) in sorted(parts.items(),key=lambda kv:-kv[1][1]):
        w,h=w*3,h*3
        for i,(x,y) in enumerate(rows):
            if x+w+9<=2048: break
        else:
            x,y=9,bottom
            i=len(rows)
            rows.append(None)
            bottom+=h+9
        rows[i]=(x+w+9,y)
        rect[key]=[x,y,w,h]
        sheet.append(group(f'translate({x} {y}) scale(3)',art))
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="{bottom}" stroke-linejoin="round" stroke-linecap="round">'+''.join(sheet)+'</svg>'
    png='art/yeti/crew.png'
    subprocess.run(['rsvg-convert','-o',png],input=svg.encode(),check=True)
    subprocess.run(['magick',png,'-quality','93','public/art/yeti/crew.webp'],check=True)
    Path('src/view/yeti/crew.json').write_text(json.dumps(rect,separators=(',',':'))+'\n')
    print(len(parts),bottom,Path('public/art/yeti/crew.webp').stat().st_size)

# Snow walrus. Saddle girth wraps under the near flipper, brow plate under the tusk caps.
add('Haunch',156,86,path('M5 53 Q17 18 52 16 Q60 6 87 9 Q132 -2 150 33 Q158 54 139 73 Q104 88 52 80 Q29 77 19 66 L7 69 L12 60 L2 61Z','d7eff6',3.7)
    +shade('M12 56 Q39 69 66 59 L60 54 Q87 62 100 34 L150 39 Q146 84 87 80 Q36 81 24 65 L10 66 L19 59Z','7296bc')
    +shade('M14 42 Q25 26 44 23 L36 30 L58 27 Q36 35 31 46 L30 40Z',white)
    +pen('M25 53 Q30 59 39 59 M44 65 L51 66','406486',2)
    +path('M45 16 Q76 21 104 4 L119 40 Q99 58 59 62 L53 53 L41 51Z',blue,3)
    +pen('M47 44 Q80 50 109 29',white,5)+pen('M54 52 Q79 54 93 46','42c8cb',3)
    +path('M63 17 Q69 59 65 81 L79 82 Q87 47 78 15Z','984228',2.5)
    +path('M63 38 L82 36 L83 49 L64 52Z',gold,2)+path('M68 41 L78 40 L79 46 L68 47Z','813b2f',1.3))
add('Fin',66,34,path('M5 14 C11 -1 24 0 37 8 Q50 12 63 26 Q60 32 49 28 Q47 33 35 30 Q26 34 14 30 Q-1 25 5 14Z','85a8c8',3.1)
    +shade('M8 15 Q18 -1 43 15 L29 13 L37 18 Q21 13 8 22Z','deeff7')
    +pen('M48 28 L39 21 M35 30 L28 23 M14 22 L17 24','273853',2))
add('Walrus',117,101,path('M8 48 Q5 17 37 9 L31 5 L51 7 L58 2 L64 7 Q106 3 110 40 L114 53 L107 50 Q110 75 93 84 Q63 105 26 85 Q8 79 7 60 L2 63Z','eef9ff',3.6)
    +shade('M12 46 L25 60 L18 57 Q39 83 79 62 L107 49 Q108 88 71 93 Q21 98 10 61 L6 61Z','8fb2ce')
    +shade('M15 38 Q24 8 53 12 L44 15 L63 14 L46 23 L23 31Z',white)
    +pen('M32 36 Q42 32 49 36 M84 33 L94 32','40648b',3)
    +oval(43,44,7,8,ink)+oval(91,41,6,7,ink)
    +oval(41,41,2.7,2.8,white,0)+oval(90,38,2,2,white,0)
    +oval(70,74,25,13,'462f41',2.4)
    +path('M83 64 Q83 87 94 96 Q101 91 100 60Z','ffedb8',3)
    +path('M42 68 Q41 91 53 99 Q65 93 60 66Z','fff0c3',3)
    +shade('M45 78 L55 80 L51 94Z M87 77 L95 77 L94 91Z',white)
    +path('M69 47 Q84 38 100 48 C116 66 98 80 74 70 Q64 80 40 72 C17 67 37 41 69 47Z','d69a72',3)
    +shade('M35 65 Q53 71 72 59 Q89 65 104 58 Q98 75 74 68 Q53 79 35 65Z','a15b4d')
    +path('M56 45 C60 37 84 36 87 44 Q89 51 73 56 Q59 54 56 45Z','2a3145',2.7)
    +pen('M62 45 L71 43','91acc1',2.5)
    +pen('M49 54 L20 51 M50 59 L14 62 M51 63 L23 73 M93 51 L111 46 M94 56 L115 56 M93 62 L111 68',ink,1.9))
add('TuskGuard',118,93,path('M7 44 L5 24 Q22 2 52 4 Q93 -3 109 22 L110 30 Q74 21 62 39 Q43 22 17 45 L11 58Z','355483',3)
    +shade('M9 25 Q27 6 52 7 L29 14 L38 13 L12 31Z','97d2de')
    +pen('M15 40 Q37 20 62 34 Q80 19 107 26',gold,4)
    +path('M37 7 L55 4 L70 34 L61 41Z','df873c',2)
    +oval(56,25,5,5,gold,2)+oval(16,29,3,3,gold)+oval(99,18,3,3,gold)
    +path('M40 72 L62 76 L60 90 L42 88Z M83 71 L101 68 L101 82 L87 85Z','b56831',2.5)
    +pen('M44 77 L59 80 M88 75 L98 73','ffe386',3))


add('Snow',160,158,path('M5 66 Q3 47 24 27 L23 21 L40 18 Q54 2 84 5 Q115 2 137 29 L144 31 L144 39 Q164 62 153 103 L156 108 L148 111 Q132 150 86 154 Q38 158 19 126 L11 126 L13 119 Q0 97 5 81 L2 74Z','c9eefa',3.7)
    +shade('M9 88 Q32 116 51 113 L45 106 Q74 116 88 103 L83 114 Q113 115 135 86 L133 93 Q149 81 154 64 Q158 91 147 107 L151 106 L146 109 Q124 154 77 152 Q24 150 9 88Z','89b6d8')
    +shade('M20 110 Q76 167 146 104 Q121 152 77 151 Q42 148 20 110Z','658bb8')
    +shade('M7 82 L11 59 L14 64 Q14 39 40 21 Q74 -3 114 14 L135 31 L120 26 L124 33 Q109 25 103 31 Q96 21 75 29 L82 32 Q44 30 30 74 L25 65 L18 90Z','fffef3')
    +pen('M15 85 L19 93 M38 113 Q53 125 63 123 M109 120 L117 114',white,3))
add('Drift',106,54,path('M2 18 Q8 2 22 10 Q30 -2 47 14 Q75 22 89 3 Q106 5 103 21 L98 18 Q95 34 81 32 Q61 58 29 48 L31 41 Q10 42 2 18Z','ddf6ff',2.1,'44769c')
    +shade('M6 18 Q15 7 24 13 L30 10 Q41 7 50 17 Q77 24 91 6 L98 10 L78 23 L84 23 Q53 36 46 25 L44 30Z',white)
    +shade('M18 35 L40 35 L36 43 Q63 47 83 29 Q79 46 34 48 L34 40Z',ice))
add('Clump',27,20,path('M2 12 L8 3 L18 4 L25 12 L21 16 L10 18Z',white,1.8,'427596')+shade('M4 12 L16 10 L21 6 L24 12 L13 17Z',ice))


# Tashi's eyebrows, chin whiskers and reed-bound slats.
add('Bathrobe',114,92,coat('2e968f','134567','ffedc2','a54326'))
add('Brows',84,24,path('M3 14 L11 14 L5 19 Q16 23 25 16 L23 20 Q33 20 42 13 Q53 18 61 16 L59 13 L79 14 L74 9 L82 10 Q78 0 61 3 L43 9 Q29 3 15 6 L17 9Z','fffce6',2.2)
    +shade('M16 18 L33 10 L29 14 L40 11 Q34 17 27 17 L28 14Z M48 12 L67 9 L62 12 L55 12 L56 15Z','a3bdd0'))
add('Beard',93,46,path('M6 3 Q19 17 49 16 Q70 16 87 4 L85 15 L91 13 Q88 22 77 24 L81 27 L67 28 Q62 37 49 42 L50 36 L33 43 L35 37 Q19 36 12 26 L19 26 L2 14 L8 15Z',white,2.3)
    +shade('M8 10 L30 21 L25 21 L38 30 L37 25 L52 34 L54 26 L72 19 L68 24 L83 17 L74 22 L76 25 L66 26 L53 38 L54 31 L37 39 L39 34 L21 30 L24 26Z',ice))
def mat(turn):
    return (path('M5 16 Q5 4 24 4 L81 6 Q100 11 97 29 Q92 43 76 41 L19 40 Q5 38 5 16Z',cedar,3)
      +shade('M11 23 L75 25 L88 39 L19 38Z','8c4023')
      +pen('M12 15 L71 15 M11 25 L69 26 M17 33 L75 34','632b26',2)
      +pen('M17 9 L57 10 M32 18 L68 18','ffd581',2)
      +path('M26 4 Q18 24 29 40 L40 40 Q30 23 37 5Z','246277',2)
      +pen('M30 7 L29 14 M30 26 L34 37','62cdca',3)
      +oval(80,23,17,18,'ffbf65',2.8)
      +group(f'rotate({turn} 80 23)',pen('M91 34 C73 45 57 16 78 11 C94 8 97 29 84 31 Q73 31 75 22 Q78 17 83 22','793624',2.6)))
add('Roll',100,45,mat(4))
add('Stack',115,117,group('translate(4 0) rotate(6 48 20)',mat(56))
    +group('translate(2 39) rotate(-4 48 20)',mat(-82))
    +group('translate(8 75) scale(1 .92)',mat(4))
    +path('M48 4 L62 5 Q56 31 60 54 L68 114 L52 115 Q40 46 48 4Z','62322b',2.7)
    +pen('M52 8 Q49 57 57 100','e68d47',2.7)
    +path('M46 43 L64 41 L66 56 L47 58Z',gold,2.4)+pen('M52 51 L62 50',ink,4))
add('Brush',43,137,path('M14 11 Q22 -3 27 11 L26 91 L15 90Z','aa5426',3)
    +pen('M18 13 L19 74','ffd16b',3)
    +path('M9 90 L33 90 Q41 98 37 117 L41 127 L32 123 L31 133 L25 127 L19 135 Q4 128 6 114 L2 118Z','ffe7a9',3)
    +shade('M29 97 L34 104 L35 119 L30 115 L28 128 L24 122 L18 131 L10 120 L23 123Z','b5804e')
    +pen('M14 101 L12 114 M22 106 L20 119 M30 111 L30 119','875334',1.8)
    +path('M7 81 L34 81 L35 97 L7 98Z','389d9e',3)+pen('M11 86 L28 86',white,2.6)+pen('M10 93 L30 93',deep,3))
add('Slat',16,56,path('M4 2 L12 2 L14 53 L2 53Z','e48b3d',2)+pen('M5 6 L5 40','ffdb82',2)+pen('M4 13 L13 13 M3 44 L13 44','753e28',4))


add('Parka',126,105,coat('9a3b29','571e2a','eb9542','4a2531')
    +path('M10 13 L5 6 L34 9 L39 6 L58 17 L102 6 L110 12 L106 17 L117 19 L110 26 L119 34 L110 35 L115 43 L97 40 L86 47 L86 41 L67 54 L66 49 L46 55 L39 45 L38 50 L17 42 L22 39 L9 36 L12 30 L3 27 L13 23 L6 16Z','ffe8bc',3)
    +shade('M12 26 L29 29 L23 32 L51 36 L45 39 L66 45 L103 26 L101 31 L113 33 L105 35 L110 40 L99 37 L89 43 L90 36 L71 49 L70 45 L49 52 L38 40 L36 46 L24 42 L28 38Z','ca946b')
    +path('M63 54 L70 49 L79 54 L75 65 L62 67 L58 59Z',gold,2.7)+oval(69,58,4,4,'257a8c',1.6))
add('Whistle',55,34,path('M4 7 L29 9 Q40 0 49 11 Q57 25 42 31 Q31 35 25 21 L3 17Z',gold,3)
    +shade('M6 14 L29 17 L43 29 L34 29 L26 19 L5 16Z','c36023')
    +oval(39,18,8,9,'ffd86a',2)+oval(40,18,4,5,'8b331c',1.6)
    +pen('M16 10 L24 11',ink,4)+pen('M28 12 L36 7',white,2))
add('Mane',123,50,path('M4 44 L11 29 L5 30 Q8 18 29 16 L22 10 L46 10 L42 3 L65 9 L81 2 L78 10 L101 8 L97 14 Q112 16 120 33 L111 30 L108 39 L98 26 L79 30 L72 27 L64 35 L40 27 L43 33 L26 29 L23 39 L17 37 L10 47Z','445470',3)
    +shade('M9 38 L18 25 L16 29 L38 17 L34 23 L63 28 L78 18 L77 22 L101 20 L113 27 L99 23 L79 28 L71 24 L63 32 L39 24 L39 30 L25 26 L21 36 L17 34Z','202d48')
    +shade('M16 22 L41 14 L40 17 L58 14 L51 19 L28 20 L31 17Z','a7bfd6'))
add('Chops',105,46,path('M3 7 L14 10 L11 3 L27 20 L26 14 L43 26 L42 21 L59 26 L75 20 L74 24 L87 16 L89 19 L100 6 L98 24 L102 23 L94 33 L94 29 L77 41 L78 36 L64 44 L53 40 L49 44 L19 33 L23 29 L9 29 L13 24Z','3d5168',2.7)
    +shade('M15 17 L35 30 L33 26 L54 36 L55 32 L72 36 L88 25 L84 31 L96 24 L78 36 L80 33 L63 42 L53 37 L48 41 L25 33 L29 31Z','18253c'))


add('Tunic',114,92,coat('da5235','802237','ffdf92','164868'))
add('Flick',99,51,path('M5 43 Q28 36 23 14 L31 21 Q30 7 42 2 L41 13 Q59 4 79 10 L65 16 Q89 16 96 33 Q80 26 70 34 L76 27 Q52 25 40 39 L42 31 Q29 47 5 43Z','234367',3)
    +shade('M23 39 Q52 17 81 23 L64 25 L44 28 L46 24Z','388294')
    +pen('M40 21 L56 14 M36 23 L31 30','8ad8da',2.6))
add('Lash',79,18,path('M4 2 L15 9 L33 11 L15 13 L7 10 L10 8Z M58 10 L71 7 L76 2 L76 7 L72 11Z',ink,1.6))
add('Cans',104,51,pen('M13 8 Q43 59 91 7',ink,13)+pen('M13 8 Q43 59 91 7','397389',7)
    +pen('M36 29 Q53 38 73 24','83f8ec',2.8)
    +oval(83,19,16,16,deep,3)+oval(88,18,11,14,'e68c2e',2.6)+oval(89,18,6,8,'21c6ca',2)
    +oval(26,24,21,21,deep,3)+oval(20,24,16,18,gold,3)+oval(21,24,11,12,'15829a',2)
    +pen('M14 24 Q15 16 23 16 M85 16 L87 13',white,2.7)+pen('M21 25 L28 27','1fdeda',3))
add('Bell',83,93,oval(40,13,10,10,'93512f',3)+oval(41,13,5,6,deep,2)
    +path('M7 71 C23 56 6 15 40 16 C77 15 58 53 78 72Z','d2772d',3.6)
    +shade('M34 19 Q15 30 22 54 L19 67 L32 65 L30 34 L41 19Z','ffc557')
    +shade('M52 22 Q62 34 52 47 L50 42 L46 65 L71 67 Q64 26 52 22Z','924026')
    +pen('M24 37 Q25 27 34 24 M26 43 L26 49','fff2a8',3)
    +pen('M19 55 Q42 61 64 54 M20 32 L62 32','6f3020',3)
    +oval(40,72,37,11,'ffb346',3.6)+oval(41,76,32,6,'532638',2)
    +oval(42,82,8,8,gold,3)+oval(39,80,2,2,white,0))
add('Hammer',198,71,path('M7 30 L167 27 L168 43 L6 42Z','b45526',3)+pen('M12 33 L135 31','ffc164',3)
    +path('M4 26 L21 26 L20 45 L4 45Z','1b8398',3)+pen('M9 29 L8 40',gold,3)
    +path('M122 25 L149 24 L148 45 L122 46Z','247477',2.5)+pen('M126 27 L129 43 M134 27 L137 43',gold,3)
    +path('M146 6 Q162 0 187 6 Q199 30 189 62 Q168 70 144 64 Q137 31 146 6Z','a74a28',3.5)
    +shade('M146 13 L174 9 L170 16 L154 21 L158 44 L145 47Z','f49139')
    +pen('M150 27 L151 38 M160 27 Q159 36 165 41 M182 26 L181 42','592827',2)
    +path('M142 11 L191 10 L194 21 L142 23Z M142 48 L194 46 L191 58 L143 60Z',gold,2.7)
    +pen('M146 15 L169 14 M147 52 L165 51','fffbbc',3.6)
    +oval(178,34,8,9,deep,2.6)+oval(178,33,5,5,'24d8ce',1.4))


add('Bib',115,95,path('M22 6 L39 4 L47 35 L84 31 L80 5 L95 6 L107 44 L110 81 Q87 96 65 84 L57 79 L49 89 Q20 95 5 82 L12 46 L27 40Z','326790',3)
    +shade('M16 49 L21 68 L52 82 L44 85 L10 80Z M102 40 L108 78 L97 84 L69 82 L82 66Z','1b385d')
    +pen('M12 79 Q33 87 46 81 M70 79 L100 78 M35 41 L95 36','72bddd',2.7)
    +oval(39,38,5,5,gold)+oval(91,35,5,5,gold)
    +path('M9 55 Q65 65 105 51 L109 63 Q63 78 6 67Z','894328',2.8)
    +path('M50 58 L71 56 L73 70 L50 72Z',gold,2)+pen('M55 65 L66 64','65322b',5)
    +path('M11 50 L39 56 L35 82 L8 76Z M85 56 L109 49 L111 73 L91 79Z','c96229',2.3)
    +path('M10 50 L39 55 L37 65 L10 60Z M84 55 L110 48 L110 59 L89 65Z','efa749',2)
    +path('M19 56 L24 42 Q19 32 28 28 L27 35 L33 37 L37 30 Q40 39 32 44 L27 58Z','b4dbe2',2.3))
add('Cap',132,64,path('M6 55 Q-3 2 54 6 Q97 2 109 35 L128 42 L129 51 Q90 61 53 52 L24 60Z','17747e',3.6)
    +shade('M7 42 Q31 21 42 27 L37 19 L70 9 Q34 5 18 21Z','49bbbd')
    +pen('M14 44 L49 39 M31 24 Q43 13 59 11','b7faf2',2.4)
    +path('M29 47 Q76 19 121 38 L129 43 Q98 39 56 53 L29 58Z',gold,3)
    +path('M55 54 Q98 38 129 43 L129 51 Q90 55 77 53Z','9f4326',2)
    +path('M11 40 L83 19 L87 30 L11 53Z',deep,2.5)
    +oval(21,44,12,12,gold,3)+oval(21,44,6,6,'982f25',2)+pen('M18 47 L23 41',white,2)
    +oval(87,22,16,17,cedar,3)+oval(87,22,11,12,'9ef6ed',2.4)
    +pen('M82 22 Q82 17 87 15',white,3))
add('Freckles',70,18,''.join(oval(x,y,r,r,'77384b',0) for x,y,r in [(5,6,2),(12,11,2.4),(19,6,1.7),(57,7,2),(64,4,1.6),(63,12,1.6)]))
add('Wheel',94,94,
    pen('M47 10 L47 85 M14 28 L80 66 M14 66 L80 28',ink,13)
    +pen('M47 10 L47 85 M14 28 L80 66 M14 66 L80 28','c56828',8)
    +pen('M45 12 L45 77 M15 26 L77 62 M16 63 L76 29','ffcf64',2)
    +''.join(pen('M47 9 A38 38 0 1 1 46.9 9',c,w) for c,w in [(ink,17),('a54b23',11),('fda935',7)])
    +pen('M10 44 A37 37 0 0 1 46 10 M53 10 L62 13','fff09d',3.5)
    +oval(47,47,15,15,'ce6527',2.7)+path('M36 42 L47 34 L58 41 L58 52 L47 59 L36 54Z','ffcb50',2.3)
    +oval(47,47,6,6,'146978',2.2)+oval(45,45,2,2,white,0)
    +oval(13,63,7,8,'913321',2.4)+oval(12,61,4,5,'df7234',1.5))
add('Nozzle',87,43,path('M5 12 L35 9 L62 13 L78 5 L80 38 L61 30 L34 32 L4 30Z','cc6a2d',3)
    +shade('M10 25 L62 23 L76 31 L11 29Z','883527')
    +pen('M27 15 L59 17','ffd983',3)
    +path('M4 6 L24 6 L24 36 L4 36Z','218491',3)+pen('M10 11 L10 30 M17 11 L17 30','9df9e8',2.6)
    +oval(74,21,10,18,gold,3)+oval(77,21,5,12,deep,2.4))


add('Silk',114,92,coat('a52d55','53244e','ffcd83','16999a')
    +path('M70 64 L89 69 L79 72 L84 87 L67 80 L54 88 L59 70Z','1ba6a7',2.5)
    +pen('M64 68 L59 82 M70 68 L79 79','78ebe1',2))
add('Bun',92,65,path('M7 26 Q2 6 28 4 Q56 -1 65 27 L88 47 L73 45 Q59 51 55 45 Q40 47 24 60 L24 53 L6 63 L15 43 L3 46Z','452446',3.4)
    +shade('M18 44 Q43 46 59 23 L58 41 L25 54 L28 48 L12 59Z','241a39')
    +pen('M13 23 Q19 6 42 12 M24 27 Q35 14 50 19','a15b70',3.5)
    +pen('M14 41 Q38 33 59 24',ink,9)+pen('M14 41 Q38 33 59 24','e65642',4.5))
add('Pin',30,75,path('M12 28 L17 28 L20 71 L14 71Z',gold,2.5)
    +path('M3 8 Q15 0 27 8 L20 33 L10 33Z','ffcd69',2.6)
    +pen('M9 9 L13 27 M15 7 L15 28 M21 9 L18 27','8e4226',1.8)
    +oval(15,31,8,6,'279e96',2.2)+oval(13,29,2,2,white,0))
add('Tray',164,26,path('M3 6 Q75 1 161 5 L153 19 Q102 25 14 22Z','aa4328',3)
    +shade('M19 16 Q104 17 155 12 L151 18 L18 21Z','662037')
    +pen('M8 9 Q73 5 156 8','ffbf59',3)+pen('M24 16 L48 16 M120 15 L142 14','ef8541',2))
def pot(c,shadecolor,trim):
    return (pen('M14 35 C-3 -5 56 -5 45 36',ink,8)+pen('M14 35 C-3 -5 56 -5 45 36','d08339',4)
      +path('M44 35 Q56 36 57 21 L69 21 L65 27 Q63 45 47 47Z',c,2.7)
      +pen('M55 21 L68 20',ink,3)
      +path('M19 24 C-1 26 -1 54 21 59 L42 59 Q63 47 44 25Z',c,3)
      +shade('M8 47 Q42 56 45 28 Q58 44 40 57 L22 57Z',shadecolor)
      +pen('M8 46 Q25 55 50 45',trim,3)
      +path('M12 28 Q13 15 43 19 L48 28 Q31 32 12 28Z',trim,2.5)
      +oval(29,18,6,4,gold,2)+pen('M12 38 Q13 34 18 33 M19 25 L27 22','fffde4',2.8)
      +path('M23 39 Q28 32 33 40 L29 46Z',trim,1.6))
add('Jade',72,63,pot('41c2b3','087279','ffe281'))
add('China',72,63,pot('fff5d8','b9c8d3','4365a8'))
add('Oolong',72,63,pot('e35a36','923330','ffc347'))
add('Tea',26,15,path('M2 7 Q12 7 17 2 Q28 5 22 11 Q16 16 2 7Z','ffb23e',1.5,'904322')+pen('M15 6 L19 5',white,2))


add('Seat',92,40,path('M5 8 Q24 18 69 7 L82 3 L89 19 Q68 39 23 35 L9 31Z','7e3827',3.4)
    +shade('M14 17 Q38 20 84 9 L86 17 Q65 28 16 26Z','b65326')
    +pen('M13 13 Q52 22 80 8','ffba56',3)+pen('M19 29 L44 30','e88037',2.4))

pack()
