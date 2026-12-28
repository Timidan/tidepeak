// Lays out The Cork Terrace: writes src/data/levels/cork.json and a flat guide picture for the painter.
import { writeFileSync } from 'node:fs';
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
const Y = y => Math.round(400 + (y - 440) * .93), P = pts => pts.map(([x, y, ...r]) => [x, Y(y), ...r]); // the climb, pulled up a little to leave the bottom for thumbs
const roadL = P([[440, 2480], [420, 2250], [355, 2060], [225, 1910], [112, 1735], [140, 1580], [285, 1455], [430, 1340], [455, 1225], [370, 1110], [240, 1015], [120, 900], [95, 798], [165, 709], [320, 605], [490, 520]]);
const roadR = P([[1160, 2075], [1010, 2010], [880, 1935], [790, 1845], [680, 1755], [650, 1645], [720, 1545], [850, 1455], [955, 1340], [985, 1200], [935, 1045], [900, 910], [950, 780], [925, 650], [830, 550], [705, 541]]);
const chanL = P([[470, 720], [385, 735], [305, 800], [262, 910], [255, 1040], [232, 1200], [275, 1430], [322, 1690], [268, 1920], [180, 2110], [120, 2290]]);
const chanR = P([[470, 720], [590, 765], [710, 850], [765, 980], [782, 1190], [800, 1330], [792, 1500], [806, 1690], [792, 1860], [735, 2030], [675, 2290]]);
const spot = ([x, y]) => P([[x, y]])[0];
const cork = { id: 'cork', painting: 'art/levels/cork/ground.webp',
  roads: [curve(roadL), curve(roadR)], trunk: curve(P([[590, 520], [555, 610], [470, 720]]), 40), channels: [curve(chanL), curve(chanR)],
  valve: spot([470, 720]), well: spot([600, 440]), weirs: [spot([246, 1115]), spot([797, 1580])],
  pads: [[72, 1990, 'land', 0], [478, 1705, 'land', 0], [80, 1265, 'land', 0], [985, 1655, 'land', 1], [635, 1335, 'land', 1], [785, 685, 'land', 1],
    [321, 1690, 'water', 0], [233, 1225, 'water', 0], [806, 1700, 'water', 1], [782, 1190, 'water', 1]].map(([x, y, kind, side]) => ({ at: spot([x, y]), kind, side })),
  tubs: P([[85, 455], [208, 382], [325, 440], [198, 505], [82, 554], [862, 398], [980, 445], [1015, 545], [518, 950], [626, 1000], [482, 1040], [610, 1097], [560, 1965]]), depth: [0.82, 1.08] };
writeFileSync('src/data/levels/cork.json', JSON.stringify(cork).replace(/\],"(?=[a-z]+":)/g, '],\n"') + '\n');
const line = (p, w, c) => `<polyline points="${p.map(q => q.join()).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const oval = ([x, y], r, c, k = .6) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * k}" fill="${c}" stroke="#111" stroke-width="4"/>`;
const draw = back => `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="2400">${back}${cork.roads.map(r => line(r, 128, '#111') + line(r, 118, '#8a8088')).join('')}${[cork.trunk, ...cork.channels].map(c => line(c, 76, '#111') + line(c, 62, '#1d4a5c')).join('')}${cork.pads.map(p => oval(p.at, 66, p.kind === 'land' ? '#d9a066' : '#e8d24a')).join('')}${cork.tubs.map(t => oval(t, 46, '#b5562c')).join('')}${cork.weirs.map(([x, y]) => `<rect x="${x - 48}" y="${y - 12}" width="96" height="24" fill="#f4511e" stroke="#111" stroke-width="4"/>`).join('')}${oval(cork.well, 118, '#cfd8dc')}${oval(cork.valve, 72, '#ffb300')}</svg>`;
const png = (svg, to) => execFileSync('magick', ['svg:-', to], { input: svg });
png(draw('<rect width="1080" height="2400" fill="#7fd6dc"/><rect width="1080" height="240" fill="#3d4f8f"/>'), 'art/levels/cork/guide.png');
if (process.argv[2]) { // check a painting: the plan drawn see-through over it
  png(draw('').replace('<svg ', '<svg opacity="1" '), 'internal/tmp/plan.png');
  execFileSync('magick', [process.argv[2], '-resize', '1080x2400!', '(', 'internal/tmp/plan.png', '-channel', 'A', '-evaluate', 'multiply', '.5', '+channel', ')', '-composite', 'art/levels/cork/check.png']);
}
