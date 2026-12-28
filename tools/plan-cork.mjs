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
const R = p => [1080 - p[0], p[1]], down = (pts, d) => pts.map(([x, y], i) => [x, y + (i && i < pts.length - 1 ? d : 0)]);
const roadL = [[420, 2330], [400, 2110], [270, 1890], [115, 1660], [265, 1440], [432, 1215], [270, 1000], [112, 810], [215, 640], [330, 560], [440, 515]];
const roadR = down(roadL, 35).map(R);
const chanL = [[540, 745], [430, 765], [320, 830], [275, 930], [265, 1100], [278, 1280], [262, 1450], [272, 1640], [262, 1850], [250, 2060], [225, 2330]];
const chanR = down(chanL, 30).map(R);
const cork = { id: 'cork', painting: 'art/levels/cork/ground.webp',
  roads: [curve(roadL), curve(roadR)], trunk: curve([[540, 540], [548, 640], [540, 745]], 40), channels: [curve(chanL), curve(chanR)],
  valve: [540, 745], well: [540, 450], weirs: [[266, 1098], [812, 1132]],
  pads: [[118, 2040, 'land', 0], [430, 1665, 'land', 0], [105, 1225, 'land', 0], [962, 2075, 'land', 1], [650, 1700, 'land', 1], [975, 1260, 'land', 1],
    [272, 1660, 'water', 0], [276, 1250, 'water', 0], [808, 1695, 'water', 1], [804, 1285, 'water', 1]].map(([x, y, kind, side]) => ({ at: [x, y], kind, side })),
  tubs: [[95, 470], [215, 400], [90, 610], [240, 505], [985, 470], [865, 400], [990, 610], [840, 505], [540, 1440], [540, 1950]], depth: [0.82, 1.08] };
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
