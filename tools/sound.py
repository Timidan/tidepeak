"""Every sound in the game, built from the recordings in art/sound: real water, wood, stone, copper, glass and cork. The strings are modelled, then played through a recorded wooden body.
Writes public/sound/*.mp3 and sounds.json. Run: python3 tools/sound.py, or with `effects` to leave the music alone"""
import glob, json, os, subprocess, sys, zlib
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
def pipe(f, press):  # a blown pipe (Cook's jet model): breath crosses the lip, the air column answers, and the two settle on a note
    n = len(f); noise = band(rng.standard_normal(n), 200, 7000); noise = (noise / noise.std()).tolist(); L = 4096; bore = [0.] * L; jet = [0.] * L; low = dc_in = dc = 0.; out = [0.] * n; D = (SR / (f * 2 / 3) - 1.9).tolist(); P = press.tolist()
    for i in range(n):
        d = D[i]; k = int(d); q = d - k; b = bore[(i - k) & 4095] * (1 - q) + bore[(i - k - 1) & 4095] * q; low = .4 * -b + .6 * low; dc = low - dc_in + .99 * dc; dc_in = low
        jet[i & 4095] = P[i] * (1 + .09 * noise[i]) - .5 * dc; d *= .32; k = int(d); q = d - k; x = jet[(i - k) & 4095] * (1 - q) + jet[(i - k - 1) & 4095] * q; x = max(-1., min(1., x * (x * x - 1))); bore[i & 4095] = x + .5 * dc; out[i] = bore[i & 4095]
    return np.array(out)
def heard(x, f):  # the note a pipe really gives, near the one asked for
    x = x * np.hanning(len(x)); X = np.abs(np.fft.rfft(x, 1 << 18)); q = np.fft.rfftfreq(1 << 18, 1 / SR); w = (q > f * .8) & (q < f * 1.25); return q[w][X[w].argmax()]
OFF = {}
def flute(notes):  # notes: (start, midi, length, touch) in seconds; slurred, with the tongue only where there is a rest
    for m in {n[1] for n in notes} - set(OFF):
        f = hz(m); r = 1.
        for _ in range(3): r *= f / heard(pipe(np.full(int(.5 * SR), f * r), np.minimum(1.45, T(.5) / .05 * 1.45))[int(.2 * SR):], f)
        OFF[m] = r
    end = notes[-1][0] + notes[-1][2] + .15; t = T(end); f = np.full(len(t), hz(notes[0][1]) * OFF[notes[0][1]]); p = np.zeros(len(t))
    for a, m, long, v in notes: i, k = int(a * SR), int((a + long) * SR); f[i:] = hz(m) * OFF[m]; p[i:k] = 1.12 + .22 * v; p[i:i + int(.025 * SR)] *= .82
    slow = band(rng.standard_normal(len(t)), None, 6); slow /= np.abs(slow).max(); smooth = np.exp(-T(.12) / .016); smooth /= smooth.sum(); breath = np.exp(-T(.2) / .03); breath /= breath.sum(); f = np.exp(fftconvolve(np.concatenate([np.full(SR // 4, np.log(f[0])), np.log(f)]), smooth)[SR // 4:][:len(t)]); p = fftconvolve(p, breath)[:len(t)]
    held = np.zeros(len(t))
    for a, m, long, v in notes: i, k = int(a * SR), int((a + long) * SR); held[i:k] = np.clip((np.arange(k - i) / SR - .45) / .7, 0, 1)
    shake = held * np.sin(2 * np.pi * np.cumsum(4.6 + .5 * slow) / SR); tone = norm(band(pipe(f * 2 ** (.1 * shake / 12), p * (1 + .035 * shake + .04 * slow)), 250, 1500, 1)); air = band(rng.standard_normal(len(t)), 500, 5000); air *= np.abs(tone) + .35 * p / p.max(); return fade(norm(tone + .16 * norm(air)), .01, .1)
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
    for at, phrase in ((11, ((0, 74, 1.4, .5), (1.5, 72, .45, .4), (2, 69, 2.6, .5))), (24, ((0, 76, 1.4, .6), (1.5, 74, .45, .45), (2, 72, 2.6, .55), (6, 69, 1.7, .4))), (43, ((0, 69, .95, .45), (1, 72, .95, .5), (2, 74, 2.8, .6))), (56, ((0, 74, 1.4, .5), (1.5, 72, .45, .4), (2, 69, 3.4, .55)))):
        put('flute', room(flute([(b * BEAT, m, long * BEAT, v) for b, m, long, v in phrase]), .45), at, .5, .25, .02, .015)
    # an old record: dust in the groove, the same ticks each time round, and a little hum
    n = int(60 / 33.3 * SR); turn = np.zeros(n); ticks = rng.integers(0, n - 200, 14)
    for q in ticks: turn[q:q + 40] += rng.standard_normal(40) * np.exp(-np.arange(40) / rng.uniform(3, 9)) * rng.uniform(.2, 1) ** 2
    dust = np.resize(turn, N) * .7
    for q in rng.integers(0, N - 200, 260): dust[q:q + 40] += rng.standard_normal(40) * np.exp(-np.arange(40) / rng.uniform(2, 7)) * rng.uniform(.1, 1) ** 3
    parts['crackle'] += np.stack([band(dust, 700, 7000), band(np.roll(dust, 9), 700, 7000)]) + band(rng.standard_normal((2, N))[0], 400, 5000) * .012
    stream = water(N / SR, .8, lambda t: .7 + .3 * np.sin(t * .9), ('pour',), (1.2, 2.4))[:N]; parts['air'] += np.stack([stream, np.roll(stream, SR * 7)]) * .5
    for _ in range(26): put('air', at_speed(DRIPS[rng.integers(len(DRIPS))], rng.uniform(.7, 1.3)), rng.integers(BARS * 8) / 2, rng.uniform(.05, .2), rng.uniform(-.8, .8))
    drift = np.arange(N) + 7 * np.sin(2 * np.pi * np.arange(N) / N * 21) + 2 * np.sin(2 * np.pi * np.arange(N) / N * 150); level = {}
    for name, hi, loud in (('drums', 9000, .1), ('bass', 2400, .105), ('keys', 4000, .075), ('harp', 7000, .06), ('air', 7000, .02), ('bells', 8000, .035), ('flute', 5200, .04), ('shaker', 9500, .03), ('crackle', 7000, .012)):
        s = parts[name]; ring = np.concatenate([s[:, -SR:], s], 1); wet = np.stack([fftconvolve(c, IR)[:len(c)] for c in ring]); s = np.stack([band(ring[i] + (.05 if name == 'bass' else .14) * wet[1 - i], 28, hi)[SR:] for i in (0, 1)]); s = np.stack([np.interp(drift, np.arange(N), c, period=N) for c in s])
        s *= loud / np.sqrt((s ** 2).mean()); s = np.tanh(s * 1.1) / 1.1; level[name] = round(float(np.abs(s).max()), 2); save(name, np.concatenate([s[:, -PAD:], s, s[:, :PAD]], 1), '80k')
    print('peaks', level)

# ---- one-off sounds, all in one file ----
class Shelf(dict):  # every sound starts from its own dice, so changing one leaves the others as they were
    def __setitem__(self, k, x): global rng; super().__setitem__(k, x); rng = np.random.default_rng(zlib.crc32(k.encode()))
S = Shelf(); body = lambda r=.7, s=.9: piece('log', .58, s, r, .001, .3); crack = lambda r, s=.3: piece('log', rng.choice([3.0, 3.75, 6.0, 10.0, 11.95]), s, r, .001, .1)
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
# the later machines, and what climbers, bosses, the mountain and the player's own things do
drive = lambda x, k=4.: norm(np.tanh(norm(x) * k))  # pushed until a phone's small speaker carries the weight of a low thud
def split(n, s=.25):  # ice giving way: a snap, then a falling chirp, because in a sheet of ice the high notes run ahead of the low ones
    def one(): d = rng.uniform(.03, .09); t = T(d); f = 900 + rng.uniform(4000, 7500) * np.exp(-t / (d * .22)); return fade(mix((0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .3)), .5), (0, band(rng.standard_normal(int(.006 * SR)), 1500) * .4, 1)), .0003, .01)
    return mix(*[(0 if k == 0 else rng.uniform() ** 1.5 * s, one(), 1 if k == 0 else rng.uniform(.1, .6)) for k in range(n)])
heavy = lambda r, k=4.: drive(mix((0, any_of('impactSoft_heavy', r, .3), 1), (0, any_of('impactPlank_medium', r * .9, .2), .35)), k)
hiss = lambda s, r=1.5: mix((0, band(piece('maker', 2.4, s, r, .02, s * .7), 900), 1), (0, band(rush(s, 1.9, .03, s * .4), 1500), .5))
def scatter(s, n, make, late=1.6, g=(.2, .9)): return mix(*[(rng.uniform() ** late * s, make(), rng.uniform(*g)) for _ in range(n)])  # many small pieces landing, most of them early
def creak(s, a, b, r):  # wood that sticks and slips: the same small crack again and again, faster and slower, heard through a plank
    y = np.zeros(int((s + .2) * SR)); t = 0.
    while t < s: k = t / s; g = hit('knock', r * rng.uniform(.93, 1.08) * (1 + .25 * k), .045) * np.sin(np.pi * k) ** .6 * rng.uniform(.25, 1); i = int(t * SR); y[i:i + len(g)] += g; t += rng.uniform(.6, 1.5) / (a + (b - a) * np.sin(np.pi * k) ** 2)
    return norm(band(y, 160, 5200))
def cup(s):  # a thin stream: the note of the cup climbs as it fills
    x = body_of_water(s, 1.7, 7); y = np.zeros(len(x)); n = 1024; w = np.hanning(n)
    for i in range(0, len(x) - n, n // 2): f = 620 + 900 * (i / len(x)) ** 1.4; y[i:i + n] += band(x[i:i + n] * w, f * .8, f * 1.3, 1)
    return norm(fade(.8 * norm(y) + .25 * norm(band(x, 2500, 9000)), .05, .12))
glassy = lambda r: any_of('impactGlass_light', r, .25)
S['kettle'] = mix((0, norm(fade(band(piece('pour', 1.2, .95, 1.55, .08, .2), 500, 9000), .08, .2)), .8), (.05, cup(.85), .5), (.9, drips(.2, 3, (1.1, 1.6)), .4), (.02, any_of('impactPlate_light', 1.3, .2), .12))
S['harpoon'] = mix(*[(t, any_of('impactWood_light', 1.25, .08), .35) for t in (0, .07, .13)], (.2, any_of('impactWood_heavy', .8, .4), 1), (.2, any_of('impactPlank_medium', .75, .4), .7), (.22, band(hit('cloth4', 1.9, .3), 900), .5), (.24, fade(band(body_of_water(.35, 2., 5), 2500, 9000), .01, .3), .05), (.5, any_of('impactWood_medium', .7, .25), .35))
S['reel'] = mix(*[(i * .06 * (1 + .04 * i), band(any_of('impactWood_light', 1.7, .06), 500), .5) for i in range(9)], (0, creak(.6, 14, 30, 1.3), .3))
for i, c in enumerate(((50, 57, 62, 65), (48, 55, 60, 64))): S[f'organ{i}'] = room(mix(*[(.012 * k, tines(m, 1.7, .5), .5) for k, m in enumerate(c)], (0, gong(.2, 1.6), .25)), .35)
S['vault'] = mix((0, any_of('impactMetal_medium', .38, .7), .8), (.02, any_of('impactWood_heavy', .45, .6), 1), (.03, heavy(.6), .6), (.16, hiss(.4, 1.1), .2), (.2, rush(2.8, .45, .16, .9), 1), (.24, splash(1.7), .7), (.8, drips(1.8, 26, (.55, 1.)), .25)); S['prism'] = room(mix((0, any_of('impactSoft_medium', 1.5, .12), .7), (.06, any_of('impactGlass_medium', .9, .6), .7), (.07, glassy(1.7), .5), (.1, scatter(.35, 5, lambda: glassy(rng.uniform(1.9, 2.6)), 1.4), .2)), .3)
S['noodle'] = mix((0, any_of('impactWood_medium', .9, .25), .8), (.02, any_of('impactPlank_medium', 1.5, .15), .5), (.3, heavy(1.1), .5), (.3, drive(splash(.9), 2), .9), (.34, hit('dropLeather', .8), .6), (.5, drips(.5, 10, (.6, 1.1)), .4)); S['brazier'] = mix((0, fade(band(piece('maker', 2.4, 1., .55, .3, .6), 180, 1500), .3, .6), 1), (.25, scatter(.5, 4, lambda: glassy(rng.uniform(2.1, 2.8)), 1.), .1))
S['towel'] = mix((0, band(at_speed(piece('maker', 2.4, .16, 1.6, .12, .03), 1), 700, 7000), .35), (.15, band(any_of('impactPlank_medium', 2.6, .05), 1200), 1), (.15, band(hit('dropLeather', 2.4, .08), 600), .7), (.17, band(splash(.12), 900), .35))
wreck = lambda s, n: scatter(s, n, lambda: any_of(rng.choice(['impactPlank_medium', 'impactWood_light', 'impactWood_medium']), rng.uniform(.8, 1.6), .22))
S['thud'] = mix((0, body(.6, .7), 1), (0, any_of('impactPlank_medium', .7, .4), .7), (.08, ice(.3, 6), .3)); S['smash'] = mix((0, heavy(.62, 5), 1), (.01, any_of('impactWood_heavy', .55, .7), .9), *[(t, crack(q, .4), g) for t, q, g in ((.03, .8, .9), (.12, 1.05, .7), (.26, .9, .55))], (.18, wreck(.9, 11), .55), (.95, any_of('impactPlank_medium', .7, .4), .35))
S['glint'] = room(mix((0, glass(96, .5), .5), (0, ting(1.8, .4), .2)), .25); S['unfold'] = mix((0, band(hit('card-slide-1', .85), 700), .8), (.16, band(hit('card-slide-5', 1.05), 700), .7), (.33, band(hit('card-slide-4', .9), 700), .6), (.5, band(hit('cloth1', 1.7, .12), 900), .4))
S['crack'] = room(mix((0, any_of('impactGlass_medium', .5, .5), .7), (0, band(crack(2.1, .25), 500), 1), (.07, band(crack(2.6, .2), 700), .5), (.16, any_of('impactGlass_medium', .75, .35), .3), (.1, scatter(.45, 6, lambda: glassy(rng.uniform(1.5, 2.4)), 1.3), .25)), .3); S['thaw'] = mix((0, scatter(.2, 5, lambda: glassy(rng.uniform(1.2, 1.8))), .5), (.12, drips(.5, 10), .5))
S['hiss'] = hiss(1.1); S['steam'] = hiss(.7, 1.7); S['backfire'] = mix((0, hit('cork', .55, .3), 1), (0, any_of('impactTin_medium', .6, .5), .7), (.01, heavy(.9), .5), (.05, hiss(1.2, 1.3), 1), (.14, any_of('impactTin_medium', .85, .3), .2))
S['tumble'] = mix(*[(t, x, g) for t, q, w in ((0, .85, 1), (.24, 1., .85), (.46, 1.2, .7)) for x, g in ((heavy(q, 2.5), w), (band(hit(f'cloth{1 + rng.integers(4)}', .8, .3), 200), .6 * w), (hit('thud', q, .3), .4 * w))])
S['hush'] = room(band(piece('maker', 2.4, 1., .6, .4, .5), 200, 1800), .4); S['bolt'] = mix((0, scatter(.09, 9, lambda: band(crack(rng.uniform(2.4, 3.2), .05), 1500), 1., (.4, 1)), 1), (.04, fade(norm(R['thunder'][int(np.argmax(np.abs(R['thunder'])) - .03 * SR):][:int(1.7 * SR)]), .002, 1.1), .9), (.06, any_of('impactBell_heavy', .8, 1.4), .3), (.06, any_of('impactMetal_medium', .7, .8), .4)); S['whoosh'] = mix((0, band(at_speed(piece('maker', 2.4, .5, 1.1, .2, .2), 1), 400, 5000), .8), (.05, hit('cloth3', 1.1, .3), .4))
S['tea'] = room(mix((0, any_of('impactPlate_light', 1.2, .4), .3), (.1, glass(84, .8), .2), (.05, drips(.2, 2, (1., 1.4)), .4)), .3)
grind = lambda s, r: norm(mix(*[(t + rng.uniform(0, .05), fade(band(any_of('impactMining', r * rng.uniform(.6, 1.3), .3), 80, 6000), .012, .2), rng.uniform(.25, 1) * np.sin(np.pi * (t + .06) / (s + .12)) ** .5) for t in np.arange(0, s, .07)]))
S['stone'] = mix((0, grind(1.2, .7), 1), (.2, scatter(.9, 9, lambda: any_of('impactMining', rng.uniform(1.6, 2.4), .08), 1.), .2), (1.2, any_of('impactMining', .5, .5), 1), (1.2, heavy(.65), .6)); S['creak'] = mix((0, creak(.95, 11, 34, .8), 1), (.95, creak(.7, 16, 40, .95), .7), (.2, fade(body_of_water(1.5, .6, 6), .4, .6) * .06, .5), (1.6, any_of('impactWood_heavy', .55, .5), .6)); S['tide'] = rush(3.2, .5, 1.1, .9)
S['chime'] = room(mix((0, grind(.35, .8), .5), (.33, any_of('impactMining', .7, .3), .8), *[(.4 + i * .11, glass(m, 1.4), .4) for i, m in enumerate((76, 81, 88))]), .35)
S['place'] = mix((0, any_of('impactSoft_medium', .85, .25), .8), (.02, wood(50, .25), .4)); S['spring'] = mix((0, hit('metalLatch', 1.25, .2), .8), (.02, any_of('impactTin_medium', 1.5, .12), .4), (.03, any_of('impactWood_medium', 1.1, .25), .7))
S['stampede'] = mix(*[(.2 * n + o + rng.uniform(0, .03), x, g * (.45 + .55 * np.sin(np.pi * (n + .5) / 11))) for n in range(11) for o, x, g in ((0, any_of('impactSoft_heavy', rng.uniform(.5, .68), .35), 1), (.02, hit('thud', rng.uniform(.6, .8), .3), .5), (.05, splash(rng.uniform(.15, .3)), .3))])
S['vinyl'] = mix((0, hit('impactWood_light_000', 1.2, .1), .4), (.05, band(scatter(.8, 40, lambda: rng.standard_normal(60) * np.exp(-np.arange(60) / 9), 1.), 900, 7000), .12), *[(.18 + .13 * i, string(m, 1.4, .8, .9988, 'impactWood_light_002', 1., 0, .6), .5) for i, m in enumerate((62, 69, 72, 76))])
# what answers a finger, and what the place does by itself
for i in range(3): S[f'wood{i}'] = mix((0, any_of('impactWood_light', .82 + .07 * i, .12), 1), (.004, wood(55 + i, .1), .25))
for i in range(3): S[f'page{i}'] = fade(band(hit(('card-slide-1', 'card-slide-3', 'card-slide-5')[i], 1.05, .3), 250), .002, .1)
S['brass'] = mix((0, hit('metalClick', .8, .08), 1), (.03, hit('metalLatch', 1.3, .12), .35)); S['cloth'] = band(hit('cloth3', 1., .35), 150)
for i, x in enumerate((1.75, 1.95, 2.2, 2.45)): S[f'shard{i}'] = mix((0, glassy(x), 1), (.018, glassy(x * 1.12), .3))
for i, m in enumerate((74, 78, 81)): S[f'star{i}'] = room(mix((0, any_of('impactWood_light', 1.3, .06), .5), (.01, fade(norm(at_speed(start(R['smallbell']), hz(m) / hz(84))[:int(1.3 * SR)]), .001, .7), .8)), .2)
S['count'] = mix((0, hit('drop', .8, .3), 1), (0, wood(50, .12), .25)); S['rest'] = mix((0, any_of('impactWood_light', 1.5, .05), 1), (.05, any_of('impactWood_light', 1.7, .04), .35))
S['hammer'] = mix(*[(t, x, g) for t, v in ((0, .8), (.27, .9), (.54, 1.)) for x, g in ((any_of('impactPlank_medium', 1.05, .2), v), (any_of('impactWood_medium', .85, .2), .5 * v))])
S['brim'] = mix((0, splash(.1), .8), (.1, any_of('impactTin_medium', 1.2, .12), .25), (.12, drips(.3, 4, (.8, 1.2)), .6)); S['dip'] = mix((0, hit('bubble', .8, .15), .9), (.02, any_of('impactWood_light', .75, .08), .5), (.12, drips(.15, 2, (1., 1.4)), .3))
S['strain'] = mix((0, creak(.8, 9, 26, .7), 1), (.3, drips(.5, 4, (.7, 1.1)), .3)); S['gurgle'] = mix(*[(t, hit('bubble', v, .14), g) for t, v, g in ((0, .7, 1), (.11, .85, .7), (.27, .75, .8), (.33, 1.05, .4), (.52, .65, .5))], (.05, fade(band(piece('pour', 1., .5, 1.3), 500, 4000), .05, .4), .3))
S['fall'] = mix((0, rush(.9, .8, .22, .28), 1), (.12, hit('cloth3', .55, .5), .35)); S['door'] = mix((0, creak(.28, 14, 30, 1.1), .35), (.24, any_of('impactWood_medium', .75, .3), 1)); S['stair'] = mix((0, any_of('impactSoft_medium', 1.1, .15), .8), (.17, any_of('impactSoft_medium', 1.2, .15), .6), (.02, band(hit('cloth1', 1.3, .15), 400), .3))
S['coins'] = hit('handleCoins', 1., .7)
# as loud as each other on a phone, which plays little under 250 Hz
presence = lambda x: np.sqrt(np.convolve(band(x, 250) ** 2, np.ones(4410) / 4410, 'same').max())
loud = lambda x: x * min(.85 / (np.abs(x).max() + 1e-9), .2 / (presence(x) + 1e-9)); mark = np.zeros(int(.2 * SR)); mark[int(.05 * SR):int(.05 * SR) + 24] = .9; at, tape, table = .2, [mark], {}  # the mark lets the game find where the sounds really start, since phones pad mp3s differently
for k, x in S.items(): x = loud(fade(x, .0003, .02)); table[k] = [round(at + .02, 4), round(len(x) / SR, 4)]; gap = np.zeros(int(.02 * SR)); tape += [gap, x, np.zeros(int(.06 * SR))]; at += (len(gap) + len(x) + int(.06 * SR)) / SR
save('sounds', np.concatenate(tape), '96k')
flow = water(9.5, .95, lambda t: 1, ('pour',), (1.2, 2.2)) + .5 * water(9.5, .7, lambda t: 1, ('pour',), (1.2, 2.2))
x = int(.5 * SR); flow = flow[int(.3 * SR):int(9.3 * SR)]; r = np.linspace(0, 1, x); loop = flow[:-x].copy(); loop[:x] = flow[:x] * np.sqrt(r) + flow[-x:] * np.sqrt(1 - r); loop = norm(loop, .5); save('stream', np.concatenate([loop[-PAD:], loop, loop[:PAD]]), '64k')
json.dump({'pad': .25, 'loop': N / SR, 'stream': len(loop) / SR, 'sounds': table}, open(f'{OUT}/sounds.json', 'w'))
if 'effects' not in sys.argv: music()
for old in glob.glob(f'{OUT}/strings.mp3'): os.remove(old)
print(len(table), 'sounds in', round(at, 1), 's |', {f: f'{os.path.getsize(f"{OUT}/{f}") // 1024} KB' for f in sorted(os.listdir(OUT))})
