// Lays out the levels: writes src/data/levels/<id>.json and a flat guide picture for the painter in art/levels/<id>/guide.png.
// node tools/plan.mjs [id ...]     node tools/plan.mjs check <id> <painting>  draws the plan see-through over a painting
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const curve = (pts, step = 45) => { // smooth line through the points, evenly spaced
  const out = [], P = [pts[0], ...pts, pts.at(-1)];
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 40; k++) { const t = k / 40, [a, b, c, d] = P.slice(i - 1, i + 3);
    out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); }
  out.push(pts.at(-1)); const r = [out[0]]; let left = step;
  for (let i = 1; i < out.length; i++) { left -= Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]); if (left <= 0) { r.push(out[i]); left = step; } }
  if (Math.hypot(r.at(-1)[0] - out.at(-1)[0], r.at(-1)[1] - out.at(-1)[1]) > 8) r.push(out.at(-1));
  return r.map(p => p.map(Math.round));
};
const dist = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) / .6), toLine = (p, line) => { let best = 1e9; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy)); } return best; };

/** Only the lines and the level's own things are drawn by hand. Pads and tubs go where there is room and where they are useful. */
const LEVELS = {
  glass: { well: [560, 400], trunk: [[555, 470], [548, 560], [530, 640]], over: [[0, 0], [0, 1]], ways: [[0], [1]], land: 7, wet: 3,
    roads: [[[190, 2310], [200, 2150], [330, 2035], [560, 1990], [800, 1930], [945, 1810], [900, 1660], [690, 1580], [430, 1535], [200, 1450], [115, 1310], [230, 1190], [470, 1130], [740, 1080], [935, 970], [950, 820], [850, 690], [740, 580], [650, 480]],
      [[-80, 1480], [40, 1440], [110, 1330], [230, 1190], [470, 1130], [740, 1080], [935, 970], [950, 820], [850, 690], [740, 580], [650, 480]]],
    channels: [[[530, 640], [430, 700], [350, 800], [325, 940], [345, 1090], [330, 1250], [345, 1400], [370, 1560], [310, 1740], [330, 1900], [420, 2060], [455, 2310]], [[530, 640], [620, 730], [690, 850], [680, 990], [660, 1120], [600, 1290], [640, 1450], [660, 1600], [600, 1760], [655, 1920], [715, 2080], [740, 2310]]],
    valves: [[-1, 0, 1]], weirs: [[0, .22], [1, .2]], spots: 'over' },
  baths: { well: [420, 400], trunk: [[430, 470], [455, 550], [480, 640]], over: [], ways: [[0], [1]], land: 7, wet: 4,
    roads: [[[170, 2310], [160, 2150], [290, 2010], [410, 1870], [330, 1710], [160, 1610], [105, 1440], [240, 1310], [410, 1210], [390, 1060], [210, 970], [105, 840], [160, 690], [280, 580], [360, 480]],
      [[1160, 2170], [1000, 2110], [830, 2010], [735, 1860], [840, 1720], [980, 1600], [950, 1430], [790, 1330], [700, 1200], [800, 1070], [965, 960], [975, 810], [850, 690], [680, 590], [500, 490]]],
    channels: [[[480, 640], [390, 730], [290, 850], [290, 1010], [300, 1150], [240, 1300], [190, 1450], [250, 1590], [290, 1760], [220, 1910], [260, 2060], [350, 2190], [370, 2310]], [[480, 640], [590, 740], [715, 830], [805, 940], [800, 1070], [700, 1190], [590, 1290]],
      [[590, 1290], [690, 1430], [790, 1560], [850, 1710], [830, 1870], [900, 2040], [930, 2180], [920, 2310]], [[590, 1290], [530, 1420], [540, 1590], [580, 1760], [560, 1940], [600, 2120], [590, 2310]]],
    valves: [[-1, 0, 1], [1, 2, 3]], weirs: [[0, .3], [2, .3]], spots: [[0, .58], [1, .42], [3, .45]] },
  drydock: { well: [600, 400], trunk: [[600, 470], [615, 550], [635, 640]], over: [], ways: [[0, 2], [1]], land: 7, wet: 4,
    roads: [[[310, 2310], [300, 2150], [190, 2010], [115, 1850], [210, 1700], [390, 1610], [470, 1480], [385, 1350], [205, 1270], [110, 1120], [170, 970], [330, 880], [430, 760], [480, 610], [530, 490]],
      [[1160, 2010], [1010, 1950], [830, 1870], [735, 1730], [850, 1590], [985, 1470], [960, 1310], [800, 1220], [725, 1080], [830, 940], [965, 830], [940, 690], [810, 590], [670, 490]],
      [[310, 2310], [300, 2150], [190, 2010], [115, 1850], [210, 1700], [390, 1610], [470, 1480], [500, 1330], [480, 1170], [430, 1010], [420, 870], [440, 740], [480, 610], [530, 490]]],
    channels: [[[635, 640], [570, 760], [545, 900], [420, 1000], [285, 1090], [290, 1240], [290, 1390], [310, 1530], [290, 1670], [230, 1820], [260, 1960], [270, 2090], [420, 2200], [450, 2310]], [[635, 640], [680, 770], [690, 910], [790, 1020], [880, 1130], [890, 1260], [820, 1400]],
      [[820, 1400], [900, 1540], [960, 1700], [930, 1880], [900, 2060], [910, 2310]], [[820, 1400], [690, 1480], [610, 1620], [600, 1790], [640, 1960], [650, 2130], [660, 2310]]],
    valves: [[-1, 0, 1], [1, 2, 3]], weirs: [[0, .5], [3, .35]], spots: [[2, .52, 'road']] },
  cistern: { well: [560, 400], trunk: [[545, 460], [520, 520], [500, 590]], over: [], ways: [[0], [1]], land: 8, wet: 4, near: [540, 1200], locks: 3,
    roads: [[[140, 2310], [150, 2150], [300, 2030], [410, 1900], [300, 1760], [135, 1660], [115, 1500], [260, 1400], [430, 1320], [530, 1200], [420, 1090], [230, 1020], [135, 890], [240, 765], [450, 725], [690, 700], [810, 600], [740, 500], [640, 440]],
      [[930, 2310], [945, 2170], [830, 2040], [700, 1930], [780, 1790], [950, 1690], [985, 1530], [860, 1410], [660, 1330], [530, 1200], [420, 1090], [230, 1020], [135, 890], [240, 765], [450, 725], [690, 700], [810, 600], [740, 500], [640, 440]]],
    channels: [[[500, 590], [400, 660], [360, 780], [345, 920], [310, 1050], [255, 1190], [215, 1330], [205, 1450], [240, 1590], [215, 1720], [180, 1870], [215, 2010], [320, 2140], [350, 2310]], [[500, 590], [590, 660], [640, 770], [720, 890], [750, 1030], [760, 1170]],
      [[760, 1170], [840, 1290], [890, 1430], [840, 1590], [880, 1740], [900, 1900], [840, 2060], [760, 2180], [740, 2310]], [[760, 1170], [650, 1310], [560, 1440], [545, 1620], [560, 1800], [530, 1980], [545, 2310]]],
    valves: [[-1, 0, 1], [1, 2, 3]], weirs: [[0, .46], [3, .4]], spots: 'locks' },
  whirl: { well: [540, 400], trunk: [[540, 470], [530, 540], [510, 620]], over: [], ways: [[0], [1]], land: 7, wet: 3,
    roads: [[[250, 2310], [250, 2170], [400, 2070], [640, 2040], [840, 1960], [960, 1820], [985, 1650], [955, 1490], [860, 1370], [770, 1260], [830, 1130], [955, 1010], [975, 860], [850, 730], [720, 610], [620, 490]],
      [[-80, 1950], [50, 1900], [125, 1760], [105, 1590], [98, 1420], [140, 1270], [125, 1120], [190, 1010], [330, 955], [440, 880], [410, 790], [270, 730], [210, 620], [310, 530], [460, 470]]],
    channels: [[[510, 620], [430, 700], [350, 780], [290, 880], [275, 990], [300, 1100], [340, 1200]], [[510, 620], [600, 720], [690, 830], [780, 920], [860, 1030], [920, 1160], [925, 1280], [865, 1390], [860, 1550], [870, 1700], [830, 1850], [785, 1990], [765, 2140], [770, 2310]],
      [[340, 1200], [420, 1240], [490, 1300], [540, 1370]], [[340, 1200], [260, 1310], [225, 1440], [222, 1580], [245, 1720], [300, 1860], [390, 2000], [460, 2150], [480, 2310]]],
    valves: [[-1, 0, 1], [0, 2, 3]], weirs: [[1, .47], [3, .3]], spots: [[545, 1500]], pool: 235 },
  cascade: { well: [580, 400], trunk: [[580, 470], [590, 550], [600, 640]], over: [], ways: [[0], [1]], land: 8, wet: 4,
    roads: [[[210, 2310], [215, 2170], [330, 2070], [430, 1950], [330, 1830], [140, 1760], [105, 1600], [240, 1500], [410, 1410], [395, 1270], [220, 1190], [105, 1080], [130, 920], [280, 830], [420, 730], [470, 600], [510, 490]],
      [[1160, 2230], [1000, 2190], [800, 2130], [710, 2020], [840, 1920], [975, 1830], [960, 1690], [800, 1620], [720, 1510], [850, 1410], [980, 1320], [940, 1180], [780, 1110], [745, 990], [890, 900], [970, 780], [860, 660], [700, 570], [650, 480]]],
    channels: [[[600, 640], [530, 760], [470, 890], [400, 1000], [330, 1110], [300, 1230], [290, 1370], [230, 1500], [250, 1640], [260, 1790], [270, 1940], [300, 2090], [390, 2200], [420, 2310]], [[600, 640], [680, 760], [700, 880], [810, 960], [870, 1070], [850, 1200], [860, 1400], [830, 1530], [860, 1660], [850, 1800], [840, 1930], [780, 2060], [690, 2180], [660, 2310]]],
    valves: [[-1, 0, 1]], weirs: [[0, .36], [1, .3]], spots: [[575, 1300]], pool: 120 },
  dam: { well: [600, 520], trunk: [[590, 590], [565, 660], [530, 740]], over: [], ways: [[0], [1]], land: 8, wet: 4,
    roads: [[[520, 2310], [510, 2180], [370, 2080], [190, 2000], [110, 1850], [230, 1730], [420, 1650], [480, 1510], [360, 1400], [170, 1320], [105, 1170], [220, 1050], [390, 960], [380, 830], [440, 700], [530, 600]],
      [[1160, 2120], [1010, 2060], [850, 1990], [745, 1860], [830, 1720], [970, 1620], [970, 1470], [820, 1370], [700, 1260], [780, 1130], [940, 1040], [975, 890], [880, 770], [760, 680], [670, 600]]],
    channels: [[[530, 740], [500, 860], [510, 1000], [400, 1110], [280, 1200], [270, 1350], [280, 1500], [320, 1680], [260, 1840], [270, 2030], [330, 2170], [340, 2310]], [[530, 740], [620, 860], [700, 960], [810, 1090], [880, 1220], [880, 1400], [820, 1540], [900, 1680], [880, 1840], [900, 2010], [830, 2160], [820, 2310]]],
    valves: [[-1, 0, 1]], weirs: [[0, .42], [1, .5]], spots: [[190, 640], [820, 600], [960, 700]] },
};

function layout(id) {
  const d = LEVELS[id], roads = d.roads.map(r => curve(r)), channels = d.channels.map(c => curve(c)), trunk = curve(d.trunk, 40), along = (line, t) => line[Math.round(t * (line.length - 1))];
  const crossing = (road, ch) => { const hits = []; let run = null; for (const p of ch) { const r = toLine(p, road); if (r < 60) { if (!run || r < run.r) run = { r, p }; } else if (run) { hits.push(run.p); run = null; } } return hits; };
  const over = d.over, bridges = over.flatMap(([r, c]) => crossing(roads[r], channels[c]).slice(0, 2));
  const valves = d.valves.map(([from, ...to]) => ({ at: channels[to[0]][0], from, to })), weirs = d.weirs.map(([bed, t]) => ({ at: along(channels[bed], t), bed }));
  let spots = d.spots === 'over' ? bridges : Array.isArray(d.spots) ? d.spots.map(s => s.length === 2 && s[1] > 1 ? s : along(s[2] === 'road' ? roads[s[0]] : channels[s[0]], s[1])) : [];
  const taken = [[d.well, 230], ...valves.map(v => [v.at, 150]), ...weirs.map(w => [w.at, 140]), ...spots.map(s => [s, (d.pool ?? 40) + 85])], pads = [];
  const free = (p, r, road, bed) => p[0] > 62 && p[0] < 1018 && roads.every(l => toLine(p, l) > road) && [trunk, ...channels].every(l => toLine(p, l) > bed) && taken.every(([q, k]) => dist(p, q) > k * r) && pads.every(q => dist(p, q.at) > 205 * r);
  const guards = p => roads.reduce((s, l) => s + l.filter(q => dist(p, q) < 330).length, 0), nearest = (p, lines) => lines.map((l, i) => [toLine(p, l), i]).sort((a, b) => a[0] - b[0])[0][1];
  const spread = p => pads.reduce((m, q) => Math.min(m, dist(p, q.at)), 700) / 60, pull = p => d.near ? Math.max(0, 9 - dist(p, d.near) / 60) : 0;
  const put = (n, kind, all) => { for (let i = 0; i < n; i++) { const best = all().map(p => ({ p, v: guards(p) + spread(p) + (pads.length < 3 ? pull(p) * 1.5 : 0) - (p[1] > 1950 ? 9 : 0) })).sort((a, b) => b.v - a.v)[0]; if (!best) { console.log(id, 'no room for', kind, i); return; }
    pads.push({ at: best.p, kind, road: nearest(best.p, roads), bed: nearest(best.p, channels) }); } };
  const grid = []; for (let y = 700; y < 1990; y += 14) for (let x = 64; x < 1018; x += 14) grid.push([x, y]);
  put(d.locks ?? 0, 'land', () => grid.filter(p => free(p, 1, 122, 92))); pads.forEach(p => p.locked = true); if (d.locks) spots = pads.map(p => p.at);
  put(d.wet, 'water', () => channels.flatMap(c => c.slice(4, -5)).filter(p => p[1] > 720 && p[1] < 1960 && roads.every(l => toLine(p, l) > 104) && taken.every(([q, k]) => dist(p, q) > k) && pads.every(q => dist(p, q.at) > 200)));
  put(d.land - (d.locks ?? 0), 'land', () => grid.filter(p => free(p, 1, 122, 92)));
  // tubs: most of them on the decks around the well, the rest wherever a ledge has room, never in rows
  const tubs = []; let seed = id.length * 7919 + id.charCodeAt(0); const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647, spare = [];
  for (let i = 0; i < 9000; i++) { const p = [Math.round(60 + rand() * 962), Math.round(348 + rand() ** 1.6 * 1560)]; if (free(p, .62, 112, 88) && (!d.pool || dist(p, spots[0]) > d.pool + 75)) spare.push(p); }
  for (const p of spare) { const deck = p[1] < 640; if (tubs.filter(q => (q[1] < 640) === deck).length < (deck ? 8 : 5) && tubs.every(q => dist(p, q) > (deck ? 118 : 150))) tubs.push(p); }
  return { id, painting: `art/levels/${id}/ground.webp`, roads, ways: d.ways, trunk, channels, over, valves, well: d.well, weirs, pads, spots, tubs, depth: [0.82, 1.08], pool: d.pool };
}
const line = (p, w, c, more = '') => `<polyline points="${p.map(q => q.join()).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
const oval = ([x, y], r, c, k = .6, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * k}" fill="${c}" stroke="#111" stroke-width="4" ${more}/>`;
const draw = (L, back) => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="2400">${back}${L.pool && L.id !== 'dam' ? oval(L.spots[0], L.pool, '#2aa7b8') : ''}${L.roads.map(r => line(r, 128, '#111')).join('')}${L.roads.map(r => line(r, 118, '#8a8088')).join('')}${[L.trunk, ...L.channels].map(c => line(c, 76, '#111')).join('')}${[L.trunk, ...L.channels].map(c => line(c, 62, '#1d4a5c')).join('')}${L.over.flatMap(([r]) => [r]).length ? L.spots.map(p => oval(p, 60, 'none', .6, 'stroke-dasharray="10 8"')).join('') : ''}${L.pads.map(p => oval(p.at, 66, p.locked ? '#9c6bd6' : p.kind === 'land' ? '#d9a066' : '#e8d24a')).join('')}${L.tubs.map(t => oval(t, 46, '#b5562c')).join('')}${L.weirs.map(({ at: [x, y] }) => `<rect x="${x - 48}" y="${y - 12}" width="96" height="24" fill="#f4511e" stroke="#111" stroke-width="4"/>`).join('')}${oval(L.well, 118, '#cfd8dc')}${L.valves.map(v => oval(v.at, 72, '#ffb300')).join('')}${L.id === 'cork' || L.id === 'cistern' ? '' : L.spots.map(p => oval(p, 34, '#e53935')).join('')}</svg>`;
const png = (svg, to) => execFileSync('magick', ['svg:-', to], { input: svg });
const read = id => JSON.parse(readFileSync(`src/data/levels/${id}.json`, 'utf8')), args = process.argv.slice(2);
if (args[0] === 'check') { const L = read(args[1]); png(draw(L, ''), `internal/tmp/plan-${L.id}.png`);
  execFileSync('magick', [args[2], '-resize', '1080x2400!', '(', `internal/tmp/plan-${L.id}.png`, '-channel', 'A', '-evaluate', 'multiply', '.5', '+channel', ')', '-composite', `art/levels/${L.id}/check.png`]);
} else for (const id of args.length ? args : Object.keys(LEVELS)) { const L = id === 'cork' ? read('cork') : layout(id); mkdirSync(`art/levels/${id}`, { recursive: true });
  if (id !== 'cork') { const { pool, ...plan } = L; writeFileSync(`src/data/levels/${id}.json`, JSON.stringify(plan).replace(/\],"(?=[a-z]+":)/g, '],\n"') + '\n'); }
  png(draw(L, '<rect width="1080" height="2400" fill="#7fd6dc"/><rect width="1080" height="240" fill="#3d4f8f"/>'), `art/levels/${id}/guide.png`); console.log(id, 'pads', L.pads.length, 'tubs', L.tubs.length, 'spots', L.spots.length); }
