"""The dams lying on their side, for a PC screen. python3 tools/wide.py guide|check|beds <level>...
guide: the exact plan to paint over -> art/levels/<id>/wide-guide.png
check: the plan's lines over the finished painting (public/art/levels/<id>/wide.webp) -> art/levels/<id>/wide-check.jpg
beds:  finds where each channel really runs in the painting, so the water fits it -> src/view/levels/beds.json
       For every channel (and last the trunk): 49 pairs, how far the painted bed's middle is from the planned line, and half its width, both across the flow.
       After those, for each plate in the water: how far right of its spot it was painted, and half its width.
       Last, the edge of the well's stone where the trunk meets it."""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
OUT = 'src/view/levels/beds.json'; N = 49; what, levels = sys.argv[1], sys.argv[2:]
turn = lambda p: np.array([2400 - p[1], p[0] + 135.])  # the same quarter turn as src/view/stage/wide.ts
plan = lambda level: json.load(open(f'src/data/levels/{level}.json'))

def guide(level):
    d = plan(level); im = Image.new('RGB', (2400, 1350), '#3d6f78'); g = ImageDraw.Draw(im)
    def line(ps, w, c):
        ps = [tuple(turn(p)) for p in ps]; g.line(ps, fill=c, width=w, joint='curve')
        for x, y in ps: g.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=c)
    def disk(p, r, c, flat=.72): x, y = turn(p); g.ellipse((x - r, y - r * flat, x + r, y + r * flat), fill=c, outline='#222222', width=4)
    if d.get('basin') or level == 'whirl': disk(d['spots'][0], 170, '#2f62b5', .66)
    for r in d['roads']: line(r, 118, '#a8a29a')
    line(d['trunk'], 62, '#1b2c4d')
    for c in d['channels']: line(c, 62, '#1b2c4d')
    for p in d['pads']: disk(p['at'], 72, '#a06bd0' if p.get('locked') else '#e9d25a' if p['kind'] == 'water' else '#d9b98a')
    for v in d['valves']: disk(v['at'], 70, '#ffb000')
    for w in d['weirs']: x, y = turn(w['at']); g.rectangle((x - 14, y - 44, x + 14, y + 44), outline='#ff7a1a', width=6)
    for t in d['tubs']: disk(t, 34, '#7a4a2b')
    disk(d['well'], 112, '#dddddd')
    for s in d['spots']: disk(s, 20, '#e02020', 1)
    im.save(f'art/levels/{level}/wide-guide.png'); print(level, 'guide')

def check(level):
    d = plan(level); im = Image.open(f'public/art/levels/{level}/wide.webp').convert('RGB'); g = ImageDraw.Draw(im); assert im.size == (2400, 1350), im.size
    for r in d['roads']: g.line([tuple(turn(p)) for p in r], fill='#ff0050', width=6)
    for c in d['channels'] + [d['trunk']]: g.line([tuple(turn(p)) for p in c], fill='#00ffff', width=6)
    for k, c in (('pads', '#ffff00'), ('valves', '#ffffff'), ('weirs', '#ff8000')):
        for p in d[k]: x, y = turn(p['at']); g.line((x - 24, y, x + 24, y), fill=c, width=6); g.line((x, y - 24, x, y + 24), fill=c, width=6)
    for k, c in (('tubs', '#ff00ff'), ('spots', '#ff2020')):
        for p in d[k]: x, y = turn(p); g.ellipse((x - 30, y - 20, x + 30, y + 20), outline=c, width=5)
    x, y = turn(d['well']); g.ellipse((x - 112, y - 80, x + 112, y + 80), outline='#ffffff', width=5); im.save(f'art/levels/{level}/wide-check.jpg', quality=85); print(level, 'check')

def beds(level):
    d = plan(level); traced = []; im = Image.open(f'public/art/levels/{level}/wide.webp').convert('RGB'); a = np.asarray(im).astype(float)
    hide = [(turn(p['at']), 84) for p in d['pads'] if p['kind'] == 'water'] + [(turn(v['at']), 78) for v in d['valves']] + [(turn(w['at']), 40) for w in d['weirs']] + [(turn(d['well']), 125)]
    seen = im.copy(); g = ImageDraw.Draw(seen); 
    for line in d['channels'] + [d['trunk']]:
        p = np.array([turn(q) for q in line]); seg = np.diff(p, axis=0); s = np.r_[0, np.cumsum(np.hypot(seg[:, 0] / .6, seg[:, 1]))]
        at = lambda f: np.array([np.interp(f * s[-1], s, p[:, 0]), np.interp(f * s[-1], s, p[:, 1])]); found = []
        for i in range(N):
            c = at(i / (N - 1)); u = at(min(1, i / (N - 1) + .009)) - at(max(0, i / (N - 1) - .009)); n = np.array([u[1], -u[0]]) / np.hypot(*u)
            if any(np.hypot(*(c - h)) < r - (11 if line is d['trunk'] else 0) for h, r in hide): found.append(None); continue
            ks = np.arange(-46, 47); q = np.clip((c + ks[:, None] * n).round().astype(int), 0, [2399, 1349]); px = a[q[:, 1], q[:, 0]]
            dark = (px.mean(1) < 82) & (px[:, 2] > px[:, 0] + 12); dark = np.convolve(dark, np.ones(7) / 7, 'same') > .5  # the seams between stones are thin
            best = None; k = 0
            while k < len(ks):
                if not dark[k]: k += 1; continue
                e = k
                while e < len(ks) and dark[e]: e += 1
                mid, half = (ks[k] + ks[e - 1]) / 2, (e - k) / 2
                if half > 9 and abs(mid) < 22 and (best is None or abs(mid) < abs(best[0])): best = (mid, half)
                k = e
            found.append(best)
        have = [i for i, b in enumerate(found) if b]; assert len(have) > (1 if line is d['trunk'] else 12), (level, len(have))
        mid, half = (np.interp(range(N), have, [found[i][j] for i in have]) for j in (0, 1)); pad = lambda v: np.r_[[v[0]] * 2, v, [v[-1]] * 2]
        mid, half = (np.array([np.median(pad(v)[i:i + 5]) for i in range(N)]) for v in (mid, half))
        traced.append([[round(float(m), 1), round(float(h), 1)] for m, h in zip(mid, half)]); print(level, len(have), 'of', N, 'seen; off by up to', round(float(abs(mid).max())), 'half widths', round(float(half.min())), 'to', round(float(half.max())))
        for i in range(N):
            c = at(i / (N - 1)); u = at(min(1, i / (N - 1) + .009)) - at(max(0, i / (N - 1) - .009)); n = np.array([u[1], -u[0]]) / np.hypot(*u); g.line([*(c + n * (mid[i] - half[i])), *(c + n * (mid[i] + half[i]))], fill='#00ffff' if found[i] else '#ff00ff', width=3)
    plates = []  # how far each plate in the water is from its spot, and half its width: where its pale stone ends and the dark bed begins, on either side
    for pad in d['pads']:
        if pad['kind'] != 'water': continue
        x, y = turn(pad['at']); p = np.array([turn(q) for q in d['channels'][pad['bed']]]); o = p[:, 0].argsort(); ends = []
        for side in (-1, 1):
            for t in range(56, 100):
                row = [a[int(v) - 4:int(v) + 5, int(x + side * (t + k))].mean() for k in range(7) for v in [np.interp(x + side * (t + k), p[o, 0], p[o, 1])]]
                if max(row) < 78: break
            v = np.interp(x + side * t, p[o, 0], p[o, 1]); ends.append((side * (t + 2), max(.8, (1 - ((v - y - 4) / 57) ** 2) ** .5)))
        (l, ql), (r, qr) = ends; rx = (r - l) / (ql + qr); dx = (l + rx * ql + r - rx * qr) / 2; sure = 60 < rx < 92 and abs(dx) < 14
        if not sure: print(level, 'plate', pad['at'], 'not measured, using the usual size: look at it in the game'); dx, rx = 0, 75
        plates.append([round(float(dx), 1), round(float(rx), 1)]); g.ellipse((x + dx - rx, y + 4 - rx * .7, x + dx + rx, y + 4 + rx * .7), outline='#ffff00' if sure else '#ff0000', width=3)
    traced.append(plates); print(level, 'plates', plates)
    wx, wy = turn(d['well']).astype(int); rim = []  # where the bed stops at the well's stone, row by row: [below the well's spot, left of it]
    for dy in range(-80, 91, 6):
        px = a[wy + dy - 1:wy + dy + 2, wx - 145:wx - 60].mean(0); dark = (px.mean(1) < 82) & (px[:, 2] > px[:, 0] + 12)
        stone = next((k for k in range(12, 78) if px[k:k + 6].mean() > 95), None)
        if dark[:12].mean() > .7 and stone: rim.append([dy, stone - 145 + 2])
    mid = np.median([x for _, x in rim]) if rim else -112; rim = [r for r in rim if abs(r[1] - mid) < 14] or [[0, -112]]; print(level, 'well', rim)
    traced.append(rim); g.line([(wx + x, wy + dy) for dy, x in [[-60, rim[0][1]], *rim, [70, rim[-1][1]]]], fill='#ff7a1a', width=3)
    seen.resize((1600, 900)).save(f'art/levels/{level}/wide-beds.jpg', quality=85); all = json.load(open(OUT)) if os.path.exists(OUT) else {}; all[level] = traced; json.dump(all, open(OUT, 'w'), separators=(',', ':'))

for level in levels: {'guide': guide, 'check': check, 'beds': beds}[what](level)
