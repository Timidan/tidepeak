"""Original ink drawings. Run from project root with librsvg and Pillow."""
from io import BytesIO
from pathlib import Path
from subprocess import check_output
import json
from PIL import Image

ink='130f19'
def path(d,fill='none',w=0,edge=ink):
    return f'<path d="{d}" fill="{colour(fill)}" stroke="#{edge}" stroke-width="{w}"/>'
def colour(c):
    return c if c=='none' else '#'+c
def line(d,w=2,c=ink):
    return path(d,'none',w,c)
def oval(x,y,rx,ry,c,w=0,edge=ink):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{colour(c)}" stroke="#{edge}" stroke-width="{w}"/>'
def cord(d,w=5,c='e49c4c'):
    return line(d,w+3)+line(d,w,c)+line(d,1.25,'ffe39a')
pieces={}
def piece(name,w,h,art):
    pieces['cl_'+name]=(w,h,art)

rock='M4 51 Q1 33 16 23 L50 9 Q81 0 115 11 Q129 14 140 30 L149 48 Q154 61 140 67 Q106 77 48 73 Q7 72 4 51Z'
piece('stone',156,80,
    path(rock,'829394',4)+path('M6 45 Q10 55 39 55 L65 50 L85 52 L124 41 L131 28 L147 46 Q153 59 141 64 Q99 76 40 70 Q9 68 6 45','455269')+
    path('M11 36 Q14 21 65 11 L103 11 L118 16 L88 17 L71 27 L41 28Z','bdd1c2')+
    line('M12 56 Q32 68 78 65 L94 62 M119 59 L139 54',2,'70849a')+
    path('M11 29 Q10 18 24 19 Q26 9 43 13 Q52 2 72 6 Q92 1 108 9 Q126 8 129 20 L118 18 Q113 21 107 17 Q103 25 93 22 L86 20 Q85 32 74 28 Q68 38 62 30 L60 22 Q44 33 36 28 L34 38 Q30 43 26 35 L24 29 Q15 34 11 29Z','53803e',2.6)+
    path('M14 26 Q17 19 27 22 Q29 12 46 16 Q50 8 64 8 L91 9 L78 14 L63 13 L49 21 L34 20 L29 26Z','b5cf57')+
    line('M33 16 L30 9 M34 14 L39 6 M75 8 L78 4 M102 14 L107 12',2.6,'30482c')+
    path('M92 42 l8 -8 11 -2 -4 6Z M20 50 l6 -3 5 4Z M117 26 l4 -2 2 5Z','536771')+
    cord('M45 10 Q33 37 48 72',7)+cord('M107 9 Q126 36 119 71',7)+

    line('M38 24 l7 4 M37 32 l7 5 M39 53 l8 4 M42 63 l8 4 M113 22 l7 -3 M115 29 l8 -3 M117 44 l7 -3 M117 57 l7 -3 M116 65 l7 -3',1.6,'8e4828'))
piece('fault',156,80,path('M54 73 L62 58 56 54 69 55 71 53 81 52 78 51 75 43 63 38 80 32 88 21 84 37 76 39 85 42 78 51 98 51 109 59 95 55 75 56 73 62 67 61Z',ink)+line('M54 69 L59 58 M68 37 L80 31 85 24 M84 58 L96 57',2,'b9e1d8'))
piece('sleet',53,24,path('M2 16 Q5 8 12 11 Q18 -1 31 6 Q43 3 51 15 Q52 20 41 19 L35 17 Q34 24 29 22 L25 17 Q6 21 2 16Z','a0edfa',2)+path('M5 14 L14 11 Q23 0 33 8 L44 9 L47 13 L34 11 L25 14 L20 11Z','ffffff'))

piece('strap',32,94,cord('M13 5 Q21 34 22 61 Q22 80 2 89',6)+line('M14 17 l6 -5 M16 29 l6 -4 M18 42 l6 -4 M19 56 l6 -5 M18 69 l6 -4 M14 78 l6 -1',1.6,'924728'))

piece('knot',32,18,cord('M4 9 Q14 14 28 9',6)+cord('M12 5 L17 13 M18 5 L22 12',4))

piece('lash',156,80,cord('M6 44 Q58 61 146 43',5)+cord('M36 53 l12 -8 M37 47 l12 6',4))

# Bamboo spar, linen ribs, patched sailcloth
piece('kite',266,92,
 path('M4 76 Q47 21 127 5 Q205 11 262 63 Q193 49 141 86 Q77 55 4 76Z','df3f31',4)+
 path('M8 73 Q59 38 128 11 L54 63Z','f99832')+
 path('M65 62 Q97 33 127 9 L139 83 Q94 65 65 62Z','ffc84a')+
 path('M146 81 L131 9 Q173 25 207 58 Q171 63 146 81Z','a62331')+
 path('M142 58 L133 21 Q162 34 178 52 L161 49Z M208 56 L178 28 246 57Z','f47434')+
 path('M82 59 L111 31 107 54 119 68Z','ffefae')+
 path('M28 53 L53 36 61 53 39 66Z','2399a0',2)+line('M33 46 l4 6 M40 41 l4 6 M50 59 l-4 -5 M58 54 l-4 -5',2,'ffdeb0')+
 path('M175 34 l19 -7 15 17 -20 6Z','f9d37b',2)+line('M184 28 l3 6 M191 45 l2 6 M198 43 l2 6',2,'7b3331')+
 line('M63 63 Q90 29 126 8 M208 56 Q180 23 129 8',2.5)+
 cord('M5 75 Q123 10 261 62',4)+cord('M127 5 L141 86',5)+
 line('M128 38 l10 -5 M128 34 l10 -5 M39 55 l4 7 M219 47 l-3 9 M131 59 l6 -1',2.7,'66312b')+
 line('M14 63 Q57 19 121 8 M142 9 Q202 15 250 53',2.6,'ffce65'))
piece('line',8,100,line('M4 0V100',5)+line('M4 0V100',2,'ffca74'))
piece('tail',59,34,path('M56 9 Q37 1 26 13 Q16 20 2 11 L10 20 3 25 Q17 32 32 20 Q41 12 55 17Z','ec4937',3)+path('M36 9 L43 6 46 16 39 17Z','ffd654'))
piece('fold',126,62,path('M121 12 Q97 5 75 22 L49 16 6 48 39 46 27 59 78 53Z','cc3836',4)+
 path('M11 46 L47 21 69 26 36 42Z M34 56 L100 24 73 50Z','ffa431')+
 path('M36 39 L68 30 45 42 83 37 93 26Z','882037')+
 path('M22 35 l14 -10 5 8 -16 9Z','43a3ae',2)+cord('M7 49 L121 12 M32 58 L119 13',4))

piece('mist',115,174,
 path('M51 169 Q20 165 28 142 C-4 134 0 105 19 98 Q10 70 34 60 Q22 34 52 31 Q78 28 61 5 Q91 10 84 43 Q111 51 97 79 Q125 99 96 123 Q104 148 79 150 Q77 169 51 169Z','a5d1df',3,'34516b')+
 path('M19 126 C-9 97 38 109 23 86 Q20 72 41 63 Q30 39 56 36 Q80 32 69 12 Q83 24 77 44 C106 54 90 81 78 73 C101 70 111 109 83 117 Q93 131 74 140 Q71 157 48 155 Q57 151 55 138 Q23 146 32 118Z','e0f4f3')+
 path('M23 73 Q30 65 42 64 Q33 36 62 36 Q80 33 76 22 Q80 40 60 45 Q50 49 54 63 Q69 53 79 65 Q59 63 52 77 Q42 65 23 73Z M12 111 Q15 99 26 100 Q41 100 42 114 Q29 102 12 111Z M44 131 Q69 137 82 116 Q80 139 44 131','fffdf1'))
piece('watch',81,36,path('M4 20 Q4 6 17 9 L44 15 Q62 5 76 6 Q81 24 63 26 Q51 28 44 21 Q24 37 4 20Z','ffb957',4)+
 path('M8 14 L38 19 Q19 32 8 14 M49 18 L72 10 Q69 24 49 18','fffbd3')+
 oval(30,19,4,6,ink)+oval(66,16,4,6,ink))
piece('print',46,24,oval(17,14,14,7,'224455',2,'90c5cb')+oval(38,8,6,5,'224455',2,'90c5cb')+oval(29,5,4,4,'224455',2,'90c5cb')+oval(21,5,3,3,'224455',2,'90c5cb'))
piece('rag',110,81,path('M9 8 Q35 27 92 4 L107 20 96 69 82 56 73 76 59 58 30 75 31 63 10 67 15 44 3 40Z','29516b',3)+
 path('M7 17 Q33 43 98 16 L94 32 Q64 57 10 42Z M19 51 L36 53 18 62Z M44 55 L73 48 59 54 41 68Z','7296a5')+
 line('M15 29 Q59 54 100 23 M34 59 L51 55 M80 51 L89 42',2.5,'c2e2de'))
piece('strip',84,34,path('M81 5 C55 2 43 31 3 13 L16 24 6 28 Q34 34 48 25 L43 31 80 19Z','52798a',3)+line('M22 23 Q48 28 68 10',3,'a2c9c6'))

piece('stove',112,162,
 path('M35 70 L28 23 55 21 67 68Z','373342',4)+
 path('M34 28 L41 26 46 55 38 59Z','767785')+
 path('M24 11 L59 8 62 23 Q46 32 25 26Z','b75d39',4)+oval(42,11,19,7,'251825',3)+oval(40,13,13,3,'ff5b15')+
 line('M30 23 L40 23 M54 51 L57 44',3,'ffb947')+
 path('M7 72 L39 55 87 54 106 72 107 141 71 158 14 146Z','393546',4)+
 path('M10 73 L38 55 85 56 103 73 69 82Z','757482')+
 path('M68 80 L102 68 104 138 68 154Z','222134')+
 path('M5 68 L69 76 104 65 108 74 70 87 5 79Z M11 133 L70 142 106 129 108 140 70 156 11 145Z','bc6034',3)+
 line('M9 71 L63 78 M15 136 L67 144',2.6,'ffbf61')+
 path('M14 120 L12 96 Q16 75 42 83 Q67 87 65 107 L65 133 15 128Z','fb4313',3)+
 path('M24 122 Q18 114 27 102 L31 111 Q42 107 37 91 Q57 102 51 116 L59 106 60 126Z','ffab0d')+
 path('M27 124 Q39 117 41 105 Q53 116 50 127Z','fff291')+
 path('M15 126 L23 118 35 124 45 120 53 126 64 121 64 132Z','652735',2)+
 line('M82 96 L94 91 M82 107 L95 102 M82 117 L94 113',4,'ff671b')+
 ''.join(oval(x,y,2.5,2.5,'ffd670',1.4) for x,y in [(11,75),(63,81),(20,140),(65,149)]))
piece('grate',60,60,
 path('M6 51 L4 23 Q5 1 28 5 Q53 6 55 27 L56 56Z','none',6)+
 line('M6 51 L4 23 Q5 1 28 5 Q53 6 55 27 L56 56Z',2,'94605a')+
 line('M17 7 L19 50 M29 6 L31 54 M42 10 L45 54',5)+line('M14 12 L16 42 M27 14 L28 48 M40 14 L42 47',1.7,'f79a43')+
 path('M49 27 h9 v14 h-9Z','ed9c48',2))
piece('belt',92,60,path('M6 24 L80 3 89 19 15 52Z','843d2b',4)+line('M11 27 L79 7 M16 47 L81 21',2,'db8740')+path('M41 14 L60 9 68 31 47 39Z','f89b36',3)+line('M49 20 L56 18 60 27 52 30Z',4,'693537'))
piece('spark',10,17,path('M4 16 Q-2 11 6 1 L9 11Z','ff7411')+path('M4 14 L4 8 7 11Z','fffa81'))

# Pores are scooped out, with a bright lower lip.
def pore(x,y,r):
    return oval(x,y+2,r+1,r*.78,'ffdb72')+oval(x,y,r,r*.79,'a9481d',1.5,'84341d')+oval(x-1,y-1,r*.7,r*.45,'6e301c')
piece('sponge',138,100,
 path('M9 53 Q1 36 17 28 Q20 9 42 13 Q59 -1 84 7 Q110 4 118 25 Q136 28 130 47 Q143 70 120 81 Q111 98 89 93 Q72 102 50 94 Q30 98 21 84 Q0 83 9 53Z','f5a725',4)+
 path('M10 61 Q26 82 50 79 Q94 91 125 50 Q129 65 118 74 L112 73 Q111 93 87 88 Q65 98 54 88 Q39 95 28 80 Q6 78 10 61Z','d26a23')+
 path('M12 50 Q7 33 24 30 Q25 14 43 18 Q62 3 87 13 L70 22 Q32 22 12 50Z','ffdf62')+
 ''.join(pore(*p) for p in [(20,46,6),(38,31,5),(46,58,11),(29,69,3),(58,80,5),(76,53,5),(87,71,9),(108,51,8),(106,27,4),(118,64,3),(63,40,3)])+
 line('M11 59 q1 6 6 7 M36 44 l3 -2 M76 84 q8 4 15 0 M98 40 l5 -2',2.5,'fff0a0'))
piece('crease',138,100,line('M12 46 Q12 68 31 60 M30 69 Q54 83 69 63 M47 42 Q61 39 68 46 M83 56 Q103 57 117 39 M104 75 Q122 78 127 55 M42 84 Q61 94 73 77',3,'87431e')+line('M14 57 Q19 66 32 63 M50 78 Q64 78 70 67 M107 78 L117 76',2,'ffeb92'))
piece('ear',50,64,path('M12 54 Q-3 40 9 27 Q3 9 18 11 Q27 -1 39 8 Q50 9 44 34 Q47 55 35 59 Q18 66 12 54Z','f9ae2b',3)+pore(19,32,7)+pore(31,15,4)+pore(28,48,5)+line('M12 22 Q9 16 19 14 L24 10',3,'ffed91'))

piece('leather',118,72,
 path('M11 5 L114 28 114 51 10 69 Q1 59 8 51 Q-1 41 8 32 Q1 16 11 5Z','803632',3)+
 path('M9 9 L101 28 13 28 Q5 23 9 9Z M8 34 L102 36 8 44Z M12 53 L85 48 8 61Z','cc5930')+
 line('M8 30 L100 34 M8 50 L98 43',4)+
 line('M13 15 L44 20 M11 36 L55 37 M12 56 L36 53',2,'ffb558'))
piece('board',135,18,path('M4 4 L126 3 132 11 118 15 5 14Z','c17535',3)+line('M8 7 H113',2,'ffe19c')+line('M35 4 v9 M40 4 v9 M108 4 v10',3))
piece('beak',69,44,path('M3 9 L21 8 23 14 Q39 19 57 6 L65 34 Q43 28 24 31 L20 36 4 35Z','c87531',3)+
 path('M22 23 L58 18 61 28 24 28Z','853a26')+
 line('M29 19 L48 15 M8 13 L18 13',3,'ffde85')+
 oval(59,20,7,16,'8e4626',3)+oval(61,19,4,11,ink)+oval(12,22,7,7,'deb853',2)+oval(10,20,2,2,'fff8bd'))
piece('tuft',83,64,path('M78 11 Q51 18 17 4 L29 18 Q17 19 3 11 Q10 30 24 34 L11 37 Q21 48 42 47 L33 55 Q66 62 78 39Z','ffe7d7',3.5)+path('M12 22 L39 33 29 35 57 39 50 49 71 42 62 54 39 54 48 45 22 41 31 34Z','c39688')+line('M26 10 Q45 25 70 22 M13 21 L25 27',2.8,'ffad42'))
piece('cheek',34,32,oval(17,16,15,13,'ff9781',2)+path('M5 15 Q12 25 27 20 Q12 37 5 15','c4514c')+line('M9 11 l4 -3',3,'ffe99d'))
piece('leaf',29,19,path('M3 14 Q5 0 26 4 Q21 19 3 14Z','e78a32',2)+line('M2 16 L17 9',1.7))
piece('gust',73,27,path('M1 20 Q17 2 46 9 C71 16 63 1 55 6 C64 -5 80 18 50 14 Q22 8 1 20 M20 24 Q39 14 71 22 Q49 21 20 24','ffe4ac'))

# Small charcoal silhouette, a forked cinder through the temple.
piece('ashhead',120,110,path('M8 63 L3 66 Q4 48 16 38 Q6 31 11 10 Q20 28 38 24 L32 12 47 17 54 4 60 15 76 6 74 19 Q93 24 103 7 Q110 23 99 35 L112 30 109 46 117 57 112 60 117 76 110 74 107 91 96 87 87 100 76 96 64 106 52 99 37 103 32 96 18 98 19 88 7 85 12 77 3 79Z','2d2433',4)+
 path('M7 59 L26 34 15 29 14 22 33 31 53 25 48 19 55 12 60 22 71 14 66 25 84 27 57 34 24 45 23 63Z','584051')+
 path('M4 67 L18 57 17 42 30 32 23 52 37 60 24 63 18 78 12 73 14 64Z M44 16 L55 21 59 35 51 29Z M73 100 L82 89 95 83 88 96Z','ff5513')+
 line('M7 65 L21 57 23 44 M76 98 L83 92',3,'ffcb38')+line('M22 30 L15 21 M87 25 L97 19',3,'ffad34'))
piece('ashbody',104,90,path('M7 56 Q-1 17 26 9 L71 5 Q96 7 99 49 L95 64 100 72 83 70 81 81 69 77 51 87 40 80 24 84 20 73 5 75 11 64 3 64Z','302435',4)+
 path('M6 36 L32 45 39 59 67 50 80 32 83 54 62 66 48 85 41 68 26 67 23 52Z','ff4514')+line('M28 51 L36 63 57 61 75 49 M45 65 L49 75',4,'ffc435'))
for name,w,h in [('upper',39,50),('lower',35,47),('leg',44,50)]:
    piece('ash'+name,w,h,path(f'M5 33 Q-2 4 16 3 Q{w} 1 {w-4} 32 L{w-2} 39 21 36 17 45 8 40 3 45Z','352838',3)+line('M4 19 L16 24 20 32 31 29',4,'fc6124'))
for name,w,h in [('foot',56,29),('fist',27,26),('hand',28,26)]:
    piece('ash'+name,w,h,oval(w*.47,13,w*.4,10,'682732',3)+''.join(oval(w*(.48+i*.19),16,4 if w<30 else 7,8,'ea5020',2) for i in range(3)))


def button(x,y):
    return oval(x,y,8,8,'e29431',2)+oval(x-1,y-2,6,5,'ffd46a')+line(f'M{x-3} {y-1} l5 1',2.5)
piece('hem',135,93,path('M20 5 Q53 26 113 6 L130 74 Q96 98 72 83 L60 74 58 89 Q22 91 5 76Z','187972',4)+
 path('M19 18 L42 52 29 76 13 73Z M70 40 L109 18 96 59 108 76 79 78Z','115057')+
 line('M10 69 Q34 80 54 79 M74 74 Q102 85 125 69',5,'e59c37')+
 line('M63 35 L60 74 M71 40 L69 79',3)+button(67,55))
piece('cape',151,131,path('M6 119 Q18 87 11 53 Q3 20 25 6 Q67 17 126 5 Q141 15 141 56 Q137 88 148 113 Q121 131 91 123 L78 114 Q47 133 6 119Z','207e77',4)+
 path('M17 25 L31 19 32 86 18 114 13 114 Q26 64 17 25 M116 14 L133 20 130 87 140 111 107 119 89 109 116 80Z','15455a')+
 line('M23 15 Q15 28 17 42 M21 62 L21 85',3,'75c1a5')+
 line('M11 112 Q43 123 75 109 M84 109 Q110 125 142 107',4,'edb247')+
 button(19,92)+button(132,39))
piece('collar',139,63,path('M5 6 Q44 44 72 35 Q102 42 133 5 L125 43 88 56 75 49 64 60 18 46Z','268e83',4)+
 path('M20 19 L69 39 60 53 24 41Z M81 43 L116 26 113 41 90 49Z','114957')+
 line('M15 19 Q31 32 62 41 M89 41 L120 24',4,'f8bc53')+button(74,44))
piece('patch',35,38,path('M3 9 L27 3 32 30 11 34Z','bd4037',3)+line('M8 14 L4 15 M19 10 L17 4 M28 20 L33 19 M15 30 L17 34',2,'ffcf74'))

piece('flap',100,58,path('M96 12 L91 47 Q63 50 49 40 L44 53 27 36 17 41 4 9 Q47 33 76 6Z','278579',4)+
 path('M14 18 Q42 35 78 10 L76 25 55 37 39 30 38 37Z','144459')+line('M11 18 L22 34 M44 44 L45 36 M56 39 Q75 45 90 41',4,'ffaf39')+button(68,27))

piece('yoke',224,39,path('M4 15 Q101 3 115 4 Q174 3 218 23 L219 36 Q162 19 115 20 L5 30Z','bf642f',4)+line('M9 19 Q171 0 213 26',3.5,'ffbd58')+line('M22 14 L24 27 M28 13 L30 26 M195 17 L190 28 M201 20 L197 31',4,'5b2d29')+line('M14 13 L17 29 M207 20 L204 33',4,'fbd488'))
piece('pail',65,64,path('M5 17 L60 15 56 52 Q37 69 11 54Z','b55c2c',4)+path('M10 20 L28 22 31 58 14 53Z','f1913b')+
 line('M19 27 L21 56 M34 30 L34 59 M49 28 L46 56',2)+
 path('M7 35 Q33 48 59 34 L57 47 Q35 60 9 47Z','384356',2)+line('M13 40 L27 44',2,'8ac7cf')+
 oval(32,16,29,13,'f5be66',3)+oval(32,16,24,9,'82412c',2)+oval(32,18,23,7,'ff8842')+
 line('M16 18 Q19 14 32 15 M44 19 l4 -1',3,'fff2ad')+oval(35,46,3,3,'ffcf6c',1.8))
piece('cloth',53,78,path('M6 6 Q23 16 46 4 L50 63 Q27 80 3 69 L8 46 4 37Z','f5edcd',3)+path('M7 51 L22 45 28 71 7 68Z','adb4bf')+
 path('M7 28 Q25 37 46 24 L47 38 Q32 52 6 43Z M6 54 Q32 66 49 49 L49 58 Q28 73 5 62Z','ca2b2f')+line('M10 20 L21 22 M32 13 L35 55',2,'fffcef'))
piece('scoop',92,36,path('M3 8 L74 13 74 22 3 17Z','dc8c39',3)+path('M55 14 Q57 35 74 33 Q90 32 90 13Z','ad4928',3)+oval(72,13,18,8,'ffcf68',3)+oval(72,13,14,4,'fa7625')+line('M58 21 l6 5 M65 12 L71 11',2.3,'fff4b0'))
piece('hotdrop',14,10,oval(7,5,7,5,'ff9b3a')+line('M2 3 L11 3',2,'fff5a8'))

piece('skate',104,40,
 path('M24 16 L4 6 10 20 4 34 25 26 72 30 Q91 35 101 15 L83 6 72 18Z','ffefbd',3)+
 path('M26 22 L73 23 83 28 73 29 25 25 10 31Z','97b8bf')+
 line('M27 23 L34 13 M41 25 L46 16 M54 25 L58 15 M66 24 L69 15',6)+
 line('M27 22 L34 13 M41 24 L46 16 M54 24 L58 15 M66 24 L69 15',2.8,'fff4c4')+
 oval(86,16,4,4,ink)+line('M94 21 L87 23 M75 18 L78 26',2)+
 path('M21 7 Q42 11 77 6 L73 16 Q54 20 24 16Z','31abaf',3)+line('M32 10 L48 12',2,'e0ffee'))
piece('streamer',126,42,path('M123 8 L119 33 Q91 39 64 25 Q33 10 5 23 L19 13 5 8 Q31 0 72 11 Q93 19 123 8Z','0097a4',3)+
 path('M44 9 Q72 9 87 19 L109 20 99 26 70 18Z','59e4d6')+line('M32 7 L25 16 M39 6 L33 17 M111 14 L114 31',3,'ffec89'))
piece('fin',92,51,path('M90 27 L34 24 6 4 12 21 3 37 30 32 Q64 42 85 45Z','42c9c0',4)+
 path('M12 12 L29 26 10 32 18 22Z','138892')+line('M37 29 L63 34',3,'fcf7be'))

piece('hauberk',121,95,path('M12 6 L111 7 117 65 95 86 72 90 58 83 35 92 6 73Z','823e32',4)+
 path('M11 38 L37 55 32 81 11 71Z M40 58 L64 53 63 78 36 86Z M69 55 L89 51 96 77 71 84Z M96 54 L113 37 112 63 101 74Z','e38241',2)+
 path('M15 53 L29 60 27 76 12 68Z M42 61 L60 57 59 72 41 81Z M72 62 L87 54 90 72 76 80Z','ffe19a')+
 path('M9 22 L34 30 36 54 12 47Z M36 25 L66 28 62 55 40 58Z M68 26 L92 22 94 49 68 55Z M97 24 L113 17 115 41 99 49Z','66bac6',3)+
 path('M18 33 L29 35 17 46Z M43 28 L64 32 42 53Z M72 31 L90 27 75 50 72 50Z M102 29 L112 22 104 42Z','fff7d9')+
 line('M33 45 l7 -1 M60 45 l10 -3 M91 39 l9 -4 M61 67 l8 -1 M34 69 h5',2.6,'362132'))
piece('wing',56,107,path('M36 103 L5 79 17 58 4 30 39 4 52 34 46 75Z','b05830',4)+
 path('M10 32 L37 10 46 36 29 66Z','86bcc4',2)+path('M12 32 L37 12 25 53Z','dcffff')+
 path('M24 55 L39 14 44 28Z M28 59 L45 32 32 58Z','ffffff')+
 path('M10 77 L21 58 43 72 34 95Z','ffb652',2)+path('M14 76 L23 62 25 88Z','fff5ab')+oval(30,73,4,4,'92432c',1)+line('M10 27 L35 8 M13 85 L27 96',2,'ffcd6d'))
piece('mirror',47,53,path('M5 22 L19 4 43 17 39 43 13 49Z','da7639',3)+path('M10 23 L22 9 38 19 34 38 16 44Z','69adb9',2)+
 path('M12 23 L22 11 29 16 15 34Z M19 41 L34 19 27 39Z','f5ffff')+line('M9 18 L20 5',2,'ffdf81'))
piece('gleam',39,55,path('M1 42 L38 2 16 49 10 53 24 25 6 47Z','fffce1'))

def pack():
    rect={}
    cells=[]
    x=y=row=4
    for name,(w,h,art) in sorted(pieces.items(),key=lambda pair:-pair[1][1]):
        if x+w+4>960:
            x=4
            y+=row+4
            row=0
        rect[name]=[x*2,y*2,w*2,h*2]
        cells.append(f'<svg x="{x}" y="{y}" width="{w}" height="{h}">{art}</svg>')
        row=max(row,h)
        x+=w+4
    height=y+row+4
    sheet=f'<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="{height*4}" viewBox="0 0 960 {height}" stroke-linejoin="round" stroke-linecap="round">{"".join(cells)}</svg>'
    png=check_output(['rsvg-convert'],input=sheet.encode())
    Path('art/yeti/climbers.png').write_bytes(png)
    game=Image.open(BytesIO(png)).resize((1920,height*2),Image.Resampling.LANCZOS)
    dest=Path('public/art/yeti/climbers.webp')
    buffer=BytesIO()
    game.save(buffer,format='WEBP',quality=93,method=4)
    dest.write_bytes(buffer.getvalue())
    Path('src/view/yeti/climbers.json').write_text(json.dumps(rect,separators=(',',':'))+'\n')
    print(len(rect),game.size,dest.stat().st_size)
pack()
