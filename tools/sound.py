"""Every sound in the game, built from the recordings in art/sound: real water, wood, stone, copper, glass and cork. The strings are modelled, then played through a recorded wooden body.
Writes public/sound/*.mp3 and sounds.json. Run: python3 tools/sound.py, or with `effects` to leave the music alone"""
import glob, json, os, subprocess, sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.signal import butter, fftconvolve, lfilter, sosfilt
SR = 44100; BEAT = 60 / 85; rng = np.random.default_rng(5555); OUT = 'public/sound'; os.makedirs(OUT, exist_ok=True)
T = lambda s: np.arange(int(s * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, min(hi, 20000), 'low', fs=SR, output='sos'), x)
    return x
def fade(x, a=.002, r=.03):
    n, m = min(len(x), max(1, int(a * SR))), min(len(x), max(1, int(r * SR))); x = x.copy(); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m) ** 2; return x
norm = lambda x, p=1.: x / (np.abs(x).max() + 1e-9) * p
def read(f): return os.path.splitext(os.path.basename(f))[0], np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
with ThreadPoolExecutor(8) as pool: R = dict(pool.map(read, [f for f in glob.glob('art/sound/*') if not f.endswith('.md')]))
def start(x): return x[max(0, int(np.argmax(np.abs(x) > .06 * np.abs(x).max())) - 60):]
def at_speed(x, r): return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)  # like a tape: slower is lower and longer
def hit(name, r=1., s=None): x = at_speed(start(R[name]), r); return fade(norm(x[:int(s * SR)] if s else x), .0005, .04)
any_of = lambda name, r=1., s=None: hit(f'{name}_00{rng.integers(5)}', r * rng.uniform(.96, 1.04), s)
def mix(*parts):
    y = np.zeros(max(int(a * SR) + len(x) for a, x, _ in parts))
    for a, x, g in parts: i = int(a * SR); y[i:i + len(x)] += x * g
    return y
IR = band(rng.standard_normal(int(.7 * SR)), 180, 4200) * np.exp(-T(.7) / .13); IR /= np.sqrt((IR ** 2).sum())
def room(x, wet=.16): w = fftconvolve(x, IR); w[:len(x)] = w[:len(x)] * wet + x; w[len(x):] *= wet; return w

# ---- water: short overlapping pieces of real pours, chosen and pitched so it never repeats ----
POUR = {'pour': (1.4, 6.0), 'maker': (1.0, 3.7), 'fizz': (.3, 4.0)}
def water(s, speed, env, names=('pour', 'maker'), size=(.09, .3)):
    y = np.zeros(int((s + 4) * SR)); t = 0.
    while t < s:
        n = names[rng.integers(len(names))]; a, b = POUR[n]; w = rng.uniform(*size); r = speed * rng.uniform(.88, 1.14); i = int(rng.uniform(a, b - w * r) * SR); g = at_speed(R[n][i:i + int(w * r * SR) + 2], r); g = g / (np.sqrt((g ** 2).mean()) + 1e-5) * .1 * np.sin(np.linspace(0, np.pi, len(g))) ** 1.2 * env(t)
        k = int(t * SR); y[k:k + len(g)] += g; t += w * rng.uniform(.18, .4)
    return y[:int((s + .1) * SR)]
def singles(x, floor=.02):  # cut a recording of drips into single drips
    e = np.abs(x); hot = np.flatnonzero(e > floor); cuts, last = [], -9e9
    for i in hot:
        if i - last > .09 * SR: cuts.append(i)
        last = max(last, i)
    return [fade(norm(x[max(0, i - 80):i + int(.12 * SR)]), .001, .04) for i in cuts if i + .12 * SR < len(x)]
DRIPS = singles(R['surface']) + [hit('bubble', s=.12), hit('drop', s=.2)]
def drips(s, n, r=(.6, 1.5), when=lambda: rng.uniform()):
    y = np.zeros(int((s + .5) * SR))
    for _ in range(n): d = at_speed(DRIPS[rng.integers(len(DRIPS))], rng.uniform(*r)); i = int(when() * s * SR); y[i:i + len(d)] += d * rng.uniform(.15, 1) ** 2
    return y
def piece(name, a, s, r=1., rise=.004, fall=.08): return fade(norm(at_speed(R[name][int(a * SR):int((a + s * r) * SR) + 2], r)), rise, fall)  # one whole, uncut stretch of a recording
def body_of_water(s, speed, layers):  # many people pouring at once: stretches of real pouring on top of each other, levelled so no single gulp stands out
    n = int(s * SR); y = np.zeros(n)
    for k in range(layers):
        name, (a, b) = [('pour', (.62, 5.9)), ('pour', (.62, 5.9)), ('maker', (2.0, 3.6))][k % 3]; r = speed * rng.uniform(.78, 1.28); w = min(b - a, s * r + .02); i = int(rng.uniform(a, b - w) * SR); x = at_speed(R[name][i:i + int(w * SR) + 2], r)
        x = np.resize(x, n) if len(x) < n else x[:n]; e = np.sqrt(np.convolve(x ** 2, np.ones(1323) / 1323, 'same')) + 2e-3; y += x / e ** .6
    return y / (np.sqrt((y ** 2).mean()) + 1e-9)
def splash(big):  # the slap as it lands, the sheet thrown up, and what falls back
    s = .3 + .55 * big; t = T(s); up = .09 + .1 * big; sheet = body_of_water(s, 1.15 - .5 * min(1, big), 9)[:len(t)] * (np.minimum(1, t / .004) * np.exp(-t / (.05 + .09 * big)) + .32 * np.exp(-((t - up) / (.05 + .05 * big)) ** 2))
    return fade(mix((0, norm(band(sheet, 90)), .9), (0, band(any_of('impactSoft_medium', .75 - .25 * min(1, big), .22), 40, 700), .3 + .35 * min(1, big)), (up, drips(.2 + .5 * big, int(3 + 9 * big), (.6, 1.1), lambda: min(.99, rng.exponential(.35))), .22)), .0008, .14)
def rush(s, speed, up, down):  # a body of water let go: three long stretches of the pour on top of each other
    t = T(s); env = np.minimum(1, t / up) * np.exp(-np.maximum(0, t - up) / down); y = body_of_water(s, speed, 9)[:len(t)]
    return norm(y * env)

# ---- instruments ----
def string(m, s, bright, hold, wood, r=1., bend=0., touch=.5):  # a plucked string, heard through a recorded knock on wood
    f = hz(m); d = SR / f - .5; n = int(d); k = d - n; burst = band(rng.standard_normal(n), None, 700 + 6500 * bright * touch); p = max(1, int(n * rng.uniform(.13, .22))); x = np.zeros(int(s * SR)); x[:n] = burst; x[p:p + n] -= burst * .85
    loop = np.convolve([(1 - bright) / 2 + .02, 1 - (1 - bright) - .04, (1 - bright) / 2 + .02], [1 - k, k]); a = np.zeros(n + 4); a[0] = 1; a[n - 1:n + 3] -= loop * hold; y = lfilter([1], a, x)
    if bend: q = 2 ** (-bend / 12 * np.exp(-np.arange(len(y)) / SR / .06)); y = np.interp(np.cumsum(q), np.arange(len(y)), y)
    body = hit(wood, r, .07); body = body * np.exp(-T(len(body) / SR)[:len(body)] / .018); y = .45 * norm(y) + .55 * norm(fftconvolve(y, body)[:len(y)]); return fade(norm(y), .001, .15) * touch
def tines(m, s, touch):  # an old electric piano: soft hammer, a little bark when hit harder, slow shake
    f = hz(m); t = T(s); bark = np.exp(-t / .22) * .9 * touch ** 1.5; y = np.sin(2 * np.pi * f * t + bark * np.sin(2 * np.pi * f * t) + .25 * bark * np.sin(2 * np.pi * 7 * f * t)) * np.exp(-t / (.9 + 90 / f)) + .12 * np.sin(2 * np.pi * 2 * f * 1.001 * t) * np.exp(-t / .5)
    k = any_of('impactSoft_medium', 1.5, .05); y[:len(k)] += .1 * k * touch; return fade(y * touch, .004, .15)
def flute(m, s, touch):  # breath over a hole: air first, then the note, which only starts to waver when it is held
    n = int((s + .18) * SR); t = np.arange(n) / SR; f = hz(m); up = 1 - np.exp(-t / .045); env = up * np.clip((s + .14 - t) / .14, 0, 1) ** 1.5; held = np.clip((t - .35) / .5, 0, 1); wave = held * np.sin(2 * np.pi * 4.9 * t + rng.uniform(0, 6)); ph = 2 * np.pi * np.cumsum(f * 2 ** ((-.35 * np.exp(-t / .05) + .12 * wave) / 12)) / SR
    slow = band(rng.standard_normal(n), None, 9); slow /= np.abs(slow).max() + 1e-9; y = np.sin(ph) + (.22 + .1 * touch) * np.sin(2 * ph + .4) + .12 * touch * np.sin(3 * ph + 1.1) + .03 * np.sin(4 * ph); air = band(rng.standard_normal(n), f * .8, f * 3.2); return norm((y * (1 + .1 * wave + .08 * slow) + air * (.16 + .7 * np.exp(-t / .05))) * env) * touch
GLASS = fade(R['glass'][int(.42 * SR):int(1.5 * SR)], .001, .3); GLASS = norm(start(GLASS))
glass = lambda m, s=1.6: fade(norm(at_speed(GLASS, hz(m) / 985)[:int(s * SR)]), .0008, .25)  # a struck glass, retuned
copper = lambda r, s=2.6: room(fade(norm(at_speed(start(R['impactBell_heavy_001']), r)[:int(s * SR)]), .0006, .4), .3)

# ---- music: sixteen bars in parts that the game brings in and out ----
BARS = 16; N = int(round(BARS * 4 * BEAT * SR)); parts = {k: np.zeros((2, N)) for k in ('drums', 'bass', 'keys', 'harp', 'air', 'bells', 'flute', 'shaker', 'crackle')}; PAD = int(.25 * SR)
def save(name, x, rate='96k'): x = np.atleast_2d(x); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', str(len(x)), '-i', '-', '-b:a', rate, f'{OUT}/{name}.mp3'], input=(np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
def music():
    def put(part, x, beat, gain=1., pan=0., late=0., loose=.007):  # wraps round the end, so the loop has no seam
        whole = int(np.floor(beat)); part_of = beat - whole; beat = whole + (part_of + .1 * np.sin(np.pi * part_of) if part_of else 0); i = int((beat * BEAT + late + rng.normal(0, loose)) * SR); idx = (i + np.arange(len(x))) % N; s = parts[part]
        s[0][idx] += x * gain * np.cos((pan + 1) * np.pi / 4); s[1][idx] += x * gain * np.sin((pan + 1) * np.pi / 4)
    A = [[50, 57, 60, 64, 65], [43, 59, 60, 64, 65], [48, 55, 59, 62, 64], [45, 55, 60, 64, 71]]; B = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 66], [50, 57, 60, 65, 69], [43, 57, 60, 62, 65]]; C = [[41, 57, 60, 64, 69], [46, 57, 60, 62, 65], [45, 55, 60, 64, 67], [45, 57, 61, 64, 67]]
    CHORDS = A + B + A + C
    for b, c in enumerate(CHORDS):
        o = b * 4; rest = b % 8 == 7; nxt = CHORDS[(b + 1) % BARS]
        for beat, v in [(0, 1.)] + ([(2.5, .7)] if b % 2 else [(1.75, .4), (2.5, .75)]) + ([(3.75, .35)] if b % 4 == 2 else []): put('drums', band(any_of('impactSoft_heavy', .62, .4), 32, 900) * v, o + beat, .95)
        for beat, v in ((1, .8), (3, .9 if not rest else .5)): put('drums', band(hit(f'cloth{1 + rng.integers(4)}', 1.25 * rng.uniform(.95, 1.05), .22), 500, 9000) * v, o + beat, .5, .06, .012); put('drums', band(any_of('impactPlank_medium', 1.25, .12), 160, 5200) * v, o + beat, .3, .06, .014)
        for e in range(8):
            if rng.uniform() < (.95 if e % 2 else .75): put('shaker', band(hit(f'card-slide-{1 + rng.integers(5)}', rng.uniform(1.5, 1.8), .07), 3500) * rng.uniform(.5, 1), o + e / 2, .17 if e % 2 else .11, .35)
        for beat in (.75, 2.25, 3.25, 3.75):
            if rng.uniform() < .3: put('drums', band(hit(f'cloth{1 + rng.integers(4)}', 1.6, .1), 700, 8000), o + beat, .11, .1)
        if b % 4 in (1, 2): put('drums', any_of('impactWood_light', 1.1, .15), o + (2.5 if b % 2 else 1.5), .13, -.45)
        if rest:
            for i, beat in enumerate((3.25, 3.5, 3.75)): put('drums', any_of('impactWood_medium', 1.15 - .12 * i, .2), o + beat, .22, -.2 + .2 * i)
        low = lambda m: m - 12 if m > 47 else m
        line = [(0, low(c[0]), 1.4, .95), (1.5, low(c[0]) + (12 if b % 3 == 0 else 0), .4, .5), (2, low(c[0]) + 7, .9, .75)] + ([(3, low(c[0]) + 5, .45, .5)] if b % 2 else []) + [(3.5, low(nxt[0]) + (1 if b % 3 else -2), .45, .55)]
        for beat, m, s, v in line: put('bass', band(string(m, s * BEAT + .12, .42, .9965, 'impactWood_heavy_001', .8, touch=v), 34, 2600), o + beat, .85, 0, .01)
        for i, m in enumerate(c[1:]):  # rolled by hand, bottom to top, never twice the same way
            put('keys', tines(m, rng.uniform(1.9, 2.4) * BEAT, rng.uniform(.42, .62)), o + (0 if b % 2 == 0 else .5), .22, -.3 + .14 * i, .016 * i)
            if b % 4 in (0, 2) and i: put('keys', tines(m, 1.1 * BEAT, rng.uniform(.28, .4)), o + 2.5, .2, -.3 + .14 * i, .012 * i)
            elif b % 4 == 3 and i > 1: put('keys', tines(m + (12 if i == 2 else 0), .9 * BEAT, .3), o + 2 + .5 * (i - 1), .18, .1 * i)
    TUNE = [(0, 69, .8), (1.5, 72, .55), (2, 74, .8, 1), (6, 72, .5), (6.5, 69, .7), (8, 67, .65), (9, 64, .5), (10, 67, .7, 1), (17, 72, .55), (17.5, 74, .55), (18, 76, .85, 2), (21, 74, .5), (21.5, 72, .55), (23, 69, .6), (34, 69, .6), (34.5, 67, .5), (35, 64, .6), (38.5, 67, .55), (41, 62, .5), (41.5, 64, .6), (42, 67, .7, 1), (48, 65, .6), (49, 69, .5), (49.5, 72, .7), (51, 74, .7, 2), (56.5, 69, .5), (57, 67, .5), (57.5, 64, .7, 1), (61, 69, .4), (61.5, 73, .5)]
    for n in TUNE: put('harp', room(string(n[1], 2.6, .8, .9988, 'impactWood_light_002', 1., n[3] if len(n) > 3 else 0, n[2]), .3), n[0], .5, .2, 0, .012)
    for beat, m in ((4, 81), (5.5, 76), (12, 79), (13.5, 74), (20, 83), (28, 81), (29, 77), (29.5, 74), (36, 76), (44, 79), (45.5, 71), (53, 77), (60, 76), (62, 73)): put('bells', room(glass(m - 12), .4), beat, .13, -.4, 0, .015)
    # a wooden flute that answers the harp, only in the bars the harp leaves open
    for beat, m, long, v in ((11, 76, 1.4, .6), (12.5, 74, .4, .5), (13, 72, 2.4, .6), (24, 81, 1.4, .7), (25.5, 79, .4, .55), (26, 76, 2.6, .65), (30, 74, 1.6, .5), (43, 72, .9, .55), (44, 74, .9, .6), (45, 76, 2.8, .7), (56, 79, 1.4, .65), (57.5, 76, .4, .5), (58, 74, 3.4, .65)): put('flute', room(flute(m, long * BEAT, v), .45), beat, .5, .25, .02, .015)
    # an old record: dust in the groove, the same ticks each time round, and a little hum
    n = int(60 / 33.3 * SR); turn = np.zeros(n); ticks = rng.integers(0, n - 200, 14)
    for q in ticks: turn[q:q + 40] += rng.standard_normal(40) * np.exp(-np.arange(40) / rng.uniform(3, 9)) * rng.uniform(.2, 1) ** 2
    dust = np.resize(turn, N) * .7
    for q in rng.integers(0, N - 200, 260): dust[q:q + 40] += rng.standard_normal(40) * np.exp(-np.arange(40) / rng.uniform(2, 7)) * rng.uniform(.1, 1) ** 3
    parts['crackle'] += np.stack([band(dust, 700, 7000), band(np.roll(dust, 9), 700, 7000)]) + band(rng.standard_normal((2, N))[0], 400, 5000) * .012
    stream = water(N / SR, .8, lambda t: .7 + .3 * np.sin(t * .9), ('pour',), (1.2, 2.4))[:N]; parts['air'] += np.stack([stream, np.roll(stream, SR * 7)]) * .5
    for _ in range(26): put('air', at_speed(DRIPS[rng.integers(len(DRIPS))], rng.uniform(.7, 1.3)), rng.integers(BARS * 8) / 2, rng.uniform(.05, .2), rng.uniform(-.8, .8))
    drift = np.arange(N) + 7 * np.sin(2 * np.pi * np.arange(N) / N * 21) + 2 * np.sin(2 * np.pi * np.arange(N) / N * 150); level = {}
    for name, hi, loud in (('drums', 9000, .1), ('bass', 2400, .105), ('keys', 4000, .075), ('harp', 7000, .06), ('air', 7000, .02), ('bells', 8000, .035), ('flute', 5200, .05), ('shaker', 9500, .03), ('crackle', 7000, .012)):
        s = parts[name]; ring = np.concatenate([s[:, -SR:], s], 1); wet = np.stack([fftconvolve(c, IR)[:len(c)] for c in ring]); s = np.stack([band(ring[i] + (.05 if name == 'bass' else .14) * wet[1 - i], 28, hi)[SR:] for i in (0, 1)]); s = np.stack([np.interp(drift, np.arange(N), c, period=N) for c in s])
        s *= loud / np.sqrt((s ** 2).mean()); s = np.tanh(s * 1.1) / 1.1; level[name] = round(float(np.abs(s).max()), 2); save(name, np.concatenate([s[:, -PAD:], s, s[:, :PAD]], 1), '80k')
    print('peaks', level)

# ---- one-off sounds, all in one file ----
S = {}; body = lambda r=.7, s=.9: piece('log', .58, s, r, .001, .3); crack = lambda r, s=.3: piece('log', rng.choice([3.0, 3.75, 6.0, 10.0, 11.95]), s, r, .001, .1)
gong = lambda r, s=3.: fade(norm(band(at_speed(start(R['bell']), r)[:int(s * SR)], 60, 5200)), .001, .8)  # the desk bell, slowed until it is as big as a door
ting = lambda r=1., s=1.2: fade(norm(at_speed(start(R['bell']), r)[:int(s * SR)]), .0005, .6)
wood = lambda m, s=.5: fade(norm(at_speed(start(R['knock']), hz(m) / hz(64.5))[:int(s * SR)]), .0005, .1)  # one real knock on wood, retuned like the bars of a marimba
def squirt(i): s = .42; t = T(s); return mix((0, norm(body_of_water(s, .92 + .1 * i, 9)[:len(t)] * (np.minimum(1, t / .015) * np.exp(-t / .07) + .22 * np.exp(-((t - .17) / .09) ** 2))), .75), (0, band(any_of('impactWood_heavy', .62 + .05 * i, .3), 70, 1500), .42), (.02, wood(40 + 2 * i, .22), .3), (.14, drips(.25, 4, (.7, 1.1)), .15))
def slap(i): return mix((0, band(any_of('impactSoft_heavy', .8 - .06 * i, .3), 45, 900), .6), (0, splash(.35 + .12 * i), .75), (.05, band(hit(f'cloth{1 + i}', .8, .25), 200, 5000), .25))
for i in range(3): S[f'jet{i}'] = fade(squirt(i), .001, .1); S[f'hit{i}'] = fade(slap(i), .001, .15); S[f'splash{i}'] = splash(.45 + .2 * i)
for i, m in enumerate((64, 67, 69, 71, 74, 76)): S[f'cooled{i}'] = mix((0, splash(.3), .5), (.05, wood(m), .7), (.17, wood(m + (3 if m in (64, 69, 71, 74, 76) else 4)), .55))
S['mortar'] = mix((0, hit('beltHandle1', .7, .25), .35), (.05, piece('log', 3.75, .35, 1.5, .03), .3), (0, body(1.3, .3), .8), (.01, wood(45, .3), .7), (.03, splash(.2), .3)); S['slush'] = mix((0, splash(.8), .8), (0, body(1.5, .25), .5), (.03, piece('log', 3.75, .3, 1.3), .25))
S['bell0'] = gong(.16); S['bell1'] = gong(.18); S['drum'] = mix((0, body(.45, .9), 1), (0, wood(38, .4), .5))
S['build'] = mix((0, wood(57, .3), .7), (.15, wood(54, .3), .8), (.31, body(1.2, .4), .8)); S['upgrade'] = mix((0, wood(59, .3), .6), (.13, wood(62, .3), .7), (.28, ting(.45, 1.4), .4)); S['sell'] = mix((0, wood(55, .3), .7), (.11, wood(50, .3), .7), (.2, hit('cloth1', .8), .4)); S['slot'] = mix((0, wood(62, .3), .6), (.12, hit('cloth2', 1), .3), (.2, wood(69, .4), .6))
S['valve'] = mix((0, hit('metalLatch', .7), .5), (.09, wood(43, .3), .5), (.3, hit('metalLatch', .55), .6), (.2, rush(1.3, 1.05, .3, .4), .7)); S['weir'] = mix((0, wood(40, .4), .8), (.09, body(1.05, .4), .8), (.14, rush(.8, 1., .05, .22), .45))
S['burst'] = mix((0, body(.62), .9), (0, splash(1.6), .9), (.03, rush(2.6, .55, .1, .8), 1), (.05, rush(1.8, 1., .15, .5), .4), (.5, drips(1.6, 24, (.6, 1.1)), .25))
def ice(s, n): return mix(*[(rng.uniform() ** 1.7 * s, crack(rng.uniform(1.7, 2.9), .16), rng.uniform(.2, .9)) for _ in range(n)], *[(rng.uniform(.1, .8) * s, ting(rng.uniform(1., 1.5), .5), .05) for _ in range(3)])
S['freeze'] = room(ice(.9, 14), .15); S['snow'] = mix((0, piece('log', 3.75, .5, .9, .05), .5), (0, hit('cloth3', .7), .5)); S['steam'] = band(piece('maker', 2.6, .8, 1.25, .02, .6), 1200)
S['cork'] = mix((0, ice(.7, 12), .4), (.62, hit('cork', .3), 1), (.6, crack(1.4), .8), (.62, room(body(.55, 1.), .3), .9), (.68, splash(1.4), .7), (.7, rush(2.6, .68, .25, 1), .9), (.9, drips(1.6, 24, (.6, 1.2)), .25))
S['card'] = mix((0, hit('card-slide-2'), .7), (.1, wood(69), .5), (.2, wood(74), .6)); S['pickup'] = mix((0, splash(.2), .5), (.06, wood(76), .5), (.15, ting(.75, 1.1), .3)); S['leak'] = room(mix((0, body(.8), .7), (.06, splash(1.5), 1), (.3, rush(.9, .6, .1, .3), .4)), .3); S['nope'] = mix((0, wood(47, .25), .7), (.11, wood(44, .3), .7)); S['tap'] = wood(66, .2)
S['wave'] = mix((0, gong(.11, 3.4), .7), (.55, gong(.145, 3.2), .7)); S['boss'] = mix((0, body(.45), 1), (.75, body(.4), 1), (.75, gong(.075, 4.), .6), (.8, hit('thunder', .9, 2.6), .6)); S['pop'] = mix((0, rush(.8, .8, .75, .05), .4), (.76, body(.6), .9), (.76, splash(1.2), 1), (.8, rush(1.4, .8, .05, .4), .7))
def run(notes, step, s, sour=0): y = mix(*[(i * step, room(string(m, 2.4, .8, .9988, 'knock', 1., sour, .7), .3), .5) for i, m in enumerate(notes)], *[(i * step, wood(m), .5) for i, m in enumerate(notes)], *[(i * step + .02, glass(m), .2) for i, m in enumerate(notes) if i % 2 == 0]); return fade(y[:int(s * SR)], .001, .6)
S['won'] = mix((0, run((60, 64, 67, 71, 74, 76, 79), .14, 3.6), .9), (1., splash(1.), .4)); S['lost'] = mix((0, run((69, 65, 62, 57), .34, 3.4, 1), .8), (1.05, body(.5), .5))
# the later machines
S['kettle'] = mix((0, band(rush(.4, 1.5, .05, .12), 500), .5), (.1, hit('glass', 1.7, .3) if 'glass' in R else ting(1.4, .3), .12), (.12, wood(74, .2), .35), (.16, splash(.12), .5))
S['harpoon'] = mix((0, string(38, .5, .35, .985, 'impactWood_heavy_001', .7, 0, 1.), .7), (0, hit('beltHandle1', .9, .2), .6), (.05, band(hit('cloth2', 1.3, .3), 600), .4), (.16, body(1.25, .25), .6)); S['reel'] = mix(*[(i * .07, crack(rng.uniform(2.2, 2.6), .07), .45) for i in range(8)], (0, piece('log', 3.75, .6, .8, .05), .35))
for i, c in enumerate(((50, 57, 62, 65), (48, 55, 60, 64))): S[f'organ{i}'] = room(mix(*[(.012 * k, tines(m, 1.7, .5), .5) for k, m in enumerate(c)], (0, gong(.2, 1.6), .25)), .35)
S['vault'] = mix((0, hit('metalLatch', .5), .5), (.05, body(.42, 1.1), .9), (.08, rush(2.8, .5, .12, .9), 1), (.1, splash(1.7), .7), (.6, drips(1.8, 26, (.55, 1.)), .25)); S['prism'] = room(mix((0, glass(86, 1.2), .5), (.04, glass(93, 1.), .3), (0, ice(.25, 4), .45)), .3)
S['noodle'] = mix((0, hit('beltHandle1', .6, .3), .4), (.02, wood(43, .3), .6), (.06, band(any_of('impactSoft_medium', .6, .3), 50, 900), .7), (.1, splash(.45), .55)); S['brazier'] = mix((0, band(piece('maker', 2.6, .9, .8, .25, .5), 300, 2600), .6), (.1, ice(.5, 5), .3))
S['towel'] = mix((0, hit('cloth1', .8, .3), .8), (.09, any_of('impactSoft_medium', 1., .2), .6), (.1, splash(.2), .35)); S['thud'] = mix((0, body(.6, .7), 1), (0, any_of('impactPlank_medium', .7, .4), .7), (.08, ice(.3, 6), .3)); S['smash'] = mix((0, body(.45, 1.), 1), (0, any_of('impactPlank_medium', .55, .6), .9), (.05, ice(.8, 14), .6), (.3, any_of('impactPlank_medium', .8, .4), .4), (.52, any_of('impactWood_light', .8, .3), .4))
# what climbers and bosses do
S['glint'] = room(mix((0, glass(96, .5), .5), (0, ting(1.8, .4), .2)), .25); S['unfold'] = mix((0, hit('card-slide-1', .8), .8), (.12, hit('card-slide-4', 1.1), .7), (.24, hit('cloth4', 1.5, .2), .4)); S['crack'] = room(ice(.45, 9), .2); S['thaw'] = mix((0, ice(.3, 6), .6), (.12, drips(.5, 10), .5))
S['hiss'] = mix((0, band(piece('maker', 2.4, 1.1, 1.5, .04, .7), 900), 1), (0, band(rush(.9, 1.9, .05, .4), 1500), .5)); S['backfire'] = mix((0, body(.5), 1), (.02, band(piece('maker', 2.4, .9, 1.2, .01, .6), 700), .8), (.1, rush(1.2, .8, .05, .4), .5)); S['tumble'] = mix(*[(t, any_of('impactSoft_medium', r, .25), .8) for t, r in ((0, .9), (.13, 1.), (.24, 1.15))], (.05, wood(60, .2), .3))
S['hush'] = room(band(piece('maker', 2.4, 1., .6, .4, .5), 200, 1800), .4); S['bolt'] = mix((0, crack(1.1, .3), 1), (.02, hit('thunder', 1.5, 1.4), 1), (.05, hit('metalLatch', .6), .4)); S['whoosh'] = mix((0, band(at_speed(piece('maker', 2.4, .5, 1.1, .2, .2), 1), 400, 5000), .8), (.05, hit('cloth3', 1.1, .3), .4))
S['tea'] = room(mix((0, hit('glass', 1.4, .5) if 'glass' in R else ting(1.2, .5), .25), (.1, glass(84, .8), .25)), .3)
# the mountain's own machinery, and what the player lays down
S['stone'] = mix((0, piece('log', 3.75, 1.1, .5, .12, .4), 1), (.95, body(.55, .7), .8)); S['creak'] = mix((0, piece('log', 10., 1.3, .55, .1, .4), .8), (.2, piece('log', 3.75, .9, .7, .2, .3), .5), (1.1, body(.5, .8), .8)); S['tide'] = rush(3.2, .5, 1.1, .9); S['chime'] = room(mix(*[(i * .11, glass(m, 1.4), .4) for i, m in enumerate((76, 81, 88))], (0, wood(64, .3), .3)), .4)
S['place'] = mix((0, any_of('impactSoft_medium', .85, .25), .8), (.02, wood(50, .25), .4)); S['spring'] = mix((0, hit('metalLatch', 1.1, .25), .6), (.03, any_of('impactWood_medium', .9, .3), .7)); S['stampede'] = mix(*[(t + rng.uniform(0, .03), any_of('impactSoft_heavy', rng.uniform(.5, .75), .3), .5 + .4 * np.sin(np.pi * t / 1.8)) for t in np.arange(0, 1.8, .11)], (0, rush(1.8, .7, .5, .6), .35))
loud = lambda x: x * min(.85 / (np.abs(x).max() + 1e-9), .2 / (np.sqrt((x[:int(.25 * SR)] ** 2).mean()) + 1e-9)); mark = np.zeros(int(.2 * SR)); mark[int(.05 * SR):int(.05 * SR) + 24] = .9; at, tape, table = .2, [mark], {}  # the mark lets the game find where the sounds really start, since phones pad mp3s differently
for k, x in S.items(): x = loud(fade(x, .0003, .02)); table[k] = [round(at + .02, 4), round(len(x) / SR, 4)]; gap = np.zeros(int(.02 * SR)); tape += [gap, x, np.zeros(int(.06 * SR))]; at += (len(gap) + len(x) + int(.06 * SR)) / SR
save('sounds', np.concatenate(tape), '96k')
flow = water(9.5, .95, lambda t: 1, ('pour',), (1.2, 2.2)) + .5 * water(9.5, .7, lambda t: 1, ('pour',), (1.2, 2.2))
x = int(.5 * SR); flow = flow[int(.3 * SR):int(9.3 * SR)]; r = np.linspace(0, 1, x); loop = flow[:-x].copy(); loop[:x] = flow[:x] * np.sqrt(r) + flow[-x:] * np.sqrt(1 - r); loop = norm(loop, .5); save('stream', np.concatenate([loop[-PAD:], loop, loop[:PAD]]), '64k')
json.dump({'pad': .25, 'loop': N / SR, 'stream': len(loop) / SR, 'sounds': table}, open(f'{OUT}/sounds.json', 'w'))
if 'effects' not in sys.argv: music()
for old in glob.glob(f'{OUT}/strings.mp3'): os.remove(old)
print(len(table), 'sounds in', round(at, 1), 's |', {f: f'{os.path.getsize(f"{OUT}/{f}") // 1024} KB' for f in sorted(os.listdir(OUT))})
