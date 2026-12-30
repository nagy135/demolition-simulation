"""Cuts and layers the sounds in public/sounds out of public-domain field recordings.

    python3 src/ui/tools/sounds.py <folder with the recordings, as <number>.wav>

The numbers are Freesound ids; the recordings come from the CC0 part of the FSD50K collection (see src/ui/CREDITS.md).
Needs numpy, scipy, soundfile and ffmpeg. Writes mono.ogg, stereo.ogg and bank.json: where in them each sound lies.
"""
import json, os, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 48000
SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '../../../public/sounds')
R = np.random.default_rng(11)
used = set()
_raw = {}


def load(i, a=0.0, b=None):
    """A stretch of a recording, seconds."""
    used.add(i)
    if i not in _raw:
        x, sr = sf.read(f'{SRC}/{i}.wav', always_2d=True)
        x = x.mean(1)
        _raw[i] = resample_poly(x - x.mean(), SR, sr) if sr != SR else x - x.mean()
    x = _raw[i]
    return x[int(a * SR):int(b * SR) if b else None].copy()


def hp(x, f, n=2): return sosfiltfilt(butter(n, f, 'hp', fs=SR, output='sos'), x)
def lp(x, f, n=2): return sosfiltfilt(butter(n, f, 'lp', fs=SR, output='sos'), x)
def band(x, a, b): return lp(hp(x, a), b)


def low(x, semitones):
    """Played slower: larger, heavier things. Negative = lower."""
    r = 2 ** (semitones / 12)
    n = int(len(x) / r)
    return np.interp(np.arange(n) * r, np.arange(len(x)), x) if r <= 1 else np.interp(np.arange(n) * r, np.arange(len(x)), lp(x, min(SR * .45 / r, 21000)))


def fade(x, a=.002, b=.05):
    x = x.copy()
    n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    if n: x[:n] *= np.linspace(0, 1, n)
    if m: x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return x


def decay(x, tau, hold=0.0): return x * np.exp(-np.maximum(0, np.arange(len(x)) / SR - hold) / tau)
def peak(x, p=1.0): return x * (p / max(1e-9, np.abs(x).max()))
def push(x, k): return np.tanh(x * k) / np.tanh(k)


def loud(x):
    """Level of the loudest 60 ms, which is about what the ear goes by for a blow."""
    n = int(.06 * SR)
    e = np.convolve(x ** 2, np.ones(n) / n, 'same') if len(x) > n else np.array([np.mean(x ** 2)])
    return np.sqrt(e.max())


def level(x, rms=.22, top=.98):
    x = x * (rms / max(1e-9, loud(x)))
    p = np.abs(x).max()
    return push(x / top, min(3.0, p / top)) * top if p > top else x


def mix(*layers):
    """(sound, gain, delay in seconds)..."""
    n = max(len(x) + int(d * SR) for x, _, d in layers)
    y = np.zeros(n)
    for x, g, d in layers:
        k = int(d * SR)
        y[k:k + len(x)] += x * g
    return y


def onsets(x, gap=.12, floor=.08):
    """Where something hits something."""
    n = int(.004 * SR)
    e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same'))[::n]
    s = np.sqrt(np.convolve(x ** 2, np.ones(n * 12) / n / 12, 'same'))[::n]
    out, last = [], -1e9
    for k in range(2, len(e)):
        if e[k] > floor * e.max() and e[k] > 1.8 * s[max(0, k - 9)] and (k - last) * n / SR > gap:
            out.append(max(0, (k - 2) * n)); last = k
    return out


def cuts(i, longest=.5, gap=.12, floor=.08, a=0.0, b=None, shortest=.05):
    """Every single blow of a recording by itself, at the same loudness."""
    x = load(i, a, b)
    o = onsets(x, gap, floor) + [len(x)]
    out = []
    for p, q in zip(o, o[1:]):
        y = x[p:min(q, p + int(longest * SR))]
        if len(y) > shortest * SR: out.append(level(fade(y, .0008, min(.08, len(y) / SR / 3))))
    return out


def pick(pool): return pool[R.integers(len(pool))]


def cloud(seconds, layers):
    """Many blows on top of each other, few loud ones among many quiet ones: too even a stream sounds like rain. layers:
    pool, blows per second, pitch from-to, gain. Runs in a circle, so that it can be played for as long as it takes."""
    n = int(seconds * SR)
    y = np.zeros(n)
    for pool, rate, (p0, p1), gain in layers:
        for _ in range(int(rate * seconds)):
            g = low(pick(pool), R.uniform(p0, p1)) * gain * min(9.0, R.random() ** -.7) * .4
            k = R.integers(n)
            idx = (k + np.arange(len(g))) % n
            if len(g) > n: continue
            np.add.at(y, idx, g)
    return y


def circle(x, seconds, seam=1.5):
    """A stretch of a recording whose end runs into its beginning."""
    n, m = int(seconds * SR), int(seam * SR)
    x = x[:n + m]
    y = x[:n].copy()
    w = np.linspace(0, 1, m)
    y[:m] = x[:m] * np.sqrt(w) + x[n:n + m] * np.sqrt(1 - w)
    return y


mono, stereo = {}, {}
def add(name, x): mono.setdefault(name, []).append(x)
def wide(name, l, r): stereo.setdefault(name, []).append(np.stack([l, r], 1))


# ------------------------------------------------------------------------------------------------- raw material

def clip(i, a=0.0, b=None, st=0.0, f=(25, 20000)): return level(fade(band(low(load(i, a, b), st), f[0], min(f[1], 21000)), .0008, .06))

stones = cuts('398506', .5) + cuts('391882', .33, .2) + cuts('398508', .4) + cuts('398499', .3) + cuts('204110', .35)
steps = cuts('398778', .6, .3) + cuts('419931', .5, .25) + [clip(i, f=(90, 20000)) for i in ('422747', '422743', '422758')]
knocks = [clip(i, 0, .5, f=(60, 20000)) for i in ('422756', '422762')] + [x for x in cuts('349270', .4) + cuts('349263', .5)]
planks = sum((cuts(f'3492{k}', .7, .1, .12) for k in (63, 64, 65, 66, 67, 68, 69, 71, 72, 73)), [])
dump = [clip('321143', 0, 1.1, f=(60, 20000)), clip('104003', .2, 1.3, f=(80, 20000))]
twigs = cuts('183453', .5) + cuts('183451', .4) + cuts('164472', .4) + cuts('144890', .4) + cuts('351422', .5) + cuts('354104', .5) + cuts('400653', .3, .1, .15) + cuts('109359', .5) + cuts('386224', .4)
doors = cuts('268126', 1.0, .5, .3) + [clip('137083', 0, .5), clip('216872', .1, .5), clip('216879', .88, 1.2), clip('414848', .02, .9)]
fists = [clip('369075', .1, 1.2, f=(25, 9000)), clip('369096', .05, 1.0, f=(25, 9000)), clip('369109', .02, .9, f=(25, 9000)), clip('332668', .04, .5), clip('133282', .2, .9)]

# ------------------------------------------------------------------------------------------------------- charges

near = [clip('162261', 0, 1.2), clip('162261', 1.385, 2.17), clip('162265', 0, 1.6), clip('182431', 0, 1.1), clip('212678', 0, 1.2), clip('164646', .075, .8), clip('431825', .53, 1.45),
        clip('162263', 2.8, 4.2), clip('162263', 8.38, 8.92), clip('162263', 9.23, 10.6), clip('162263', 11.63, 12.35), clip('162263', 13.18, 14.0), clip('14742', 4.88, 6.4), clip('14742', 6.62, 8.6), clip('14742', 9.3, 10.4)]
body = [clip('182431', 0, 1.1, -5, (22, 200)), clip('162265', 0, 1.2, -4, (22, 200)), clip('212678', 0, 1.0, -7, (22, 200)), clip('162263', 11.63, 12.35, -5, (22, 200))]
snap = [clip('162265', 0, .12, 0, (900, 20000)), clip('182431', 0, .1, 0, (900, 20000)), clip('164646', .08, .2, 2, (900, 20000)), clip('431825', .535, .66, 1, (900, 20000))]
for k in range(14):
    x = mix((near[k], 1.0, 0), (body[k % 4], .75, .001), (snap[(k * 3) % 4], .55, 0), (decay(low(pick(stones), -5), .2), .16, .09 + .1 * R.random()), (low(pick(dump), -6), .22, .012))
    x = decay(x, .5 if k % 7 == 0 else .19, .2 if k % 7 == 0 else .05)  # many follow each other: most must make room for the next
    add('shot', level(fade(hp(x[:int((1.9 if k % 7 == 0 else 1.0) * SR)], 24), .0004, .4), .3))
# what comes back from the hill and the houses, and rolls on
rolls = [('253953', 1.7, 9.2), ('38245', 1.4, 8.4), ('394071', 2.9, 10.5), ('38244', 1.5, 7.9), ('242013', .8, 8.3)]
for k in range(4):
    a, b = rolls[k], rolls[(k + 2) % 5]
    l, r = (band(load(*s), 28, 3000)[:int(6.4 * SR)] for s in (a, b))
    t = [decay(band(low(near[(k * 5 + j * 3) % len(near)], -3), 60, 2200), .7) for j in range(4)]
    n = int(6.4 * SR)
    def side(roll, d):
        y = np.zeros(n); y[:len(roll)] += level(roll, .2)
        y = decay(y, 1.9, .5)
        return fade(mix((y, .8, 0), (t[0], .5, d), (t[1], .34, d * 2.1), (t[2], .22, d * 3.4))[:n], .04, 1.5)
    L, Rr = side(l, .11), side(r, .15)
    M = (L + Rr) * .5
    g = .24 / loud(M)
    wide('echo', push((L * .75 + M * .25) * g, 1.2), push((Rr * .75 + M * .25) * g, 1.2))

# -------------------------------------------------------------------------------------------- what lands, by weight

for k in range(14):  # tonnes of concrete
    st = R.uniform(-3, 2)
    x = mix((low(pick(fists), -7 + st), 1.0, 0), (lp(low(pick(doors), -9 + st), 500), .55, .002), (low(near[(k * 4) % len(near)][:int(.5 * SR)], -9 + st), .5, 0), (low(dump[k % 2], -9 + st), .85, .001),
            (low(pick(knocks), -10 + st), .5, 0), (low(pick(stones), -12 + st), .6, .015), (low(pick(stones), -9), .3, .11), (low(pick(steps), -10), .4, .04),
            (low(pick(stones), -7), .2, .2 + .15 * R.random()), (low(pick(stones), -5), .12, .4 + .2 * R.random()))
    add('slam', level(fade(hp(decay(x, .34, .16)[:int(1.5 * SR)], 26), .0006, .4), .3))
for k in range(12):  # concrete giving way: a dull crack and grinding
    x = mix((low(pick(twigs), R.uniform(-17, -11)), .8, 0), (low(pick(steps), R.uniform(-13, -8)), .9, .006), (low(pick(knocks), -9), .55, 0), (low(pick(steps), R.uniform(-9, -4)), .5, .09), (low(pick(stones), -10), .4, .05))
    add('crunch', level(fade(hp(decay(x, .22, .1)[:int(.9 * SR)], 45), .0006, .25)))
for k in range(18):  # single blocks
    x = mix((low(pick(knocks), R.uniform(-9, -2)), 1.0, 0), (low(pick(stones), R.uniform(-10, -3)), .6, .001), (low(pick(stones), R.uniform(-6, 0)), .22, .06 + .08 * R.random()))
    add('stone', level(fade(lp(hp(decay(x, .13, .05)[:int(.55 * SR)], 55), 4500, 1), .0006, .15)))
for k in range(12):  # handfuls of small stuff
    x = cloud(.9, [(stones, 9, (-7, 1), 1.0), (steps, 3, (-5, 0), .5)])
    t = np.arange(len(x)) / SR
    add('grit', level(fade(hp(x * np.minimum(1, t / .03) * np.exp(-t / .3), 150), .001, .3)))
pots = [clip('233606', .15, .9, f=(200, 20000)), clip('194684', .3, 1.2, f=(200, 20000))] + cuts('173600', .5) + cuts('173559', .5)
for k in range(12):  # roof tiles
    x = mix((low(pick(pots), R.uniform(-11, -5)), .9, 0), (low(pick(knocks), R.uniform(-1, 5)), .5, 0), (low(pick(stones), R.uniform(-4, 2)), .6, .004), (low(pick(stones), R.uniform(-2, 4)), .3, .07 + .06 * R.random()))
    add('tile', level(fade(hp(decay(x, .12, .04)[:int(.5 * SR)], 120), .0006, .15)))
for k in range(14):  # beams and boards
    x = mix((low(planks[(k * 3) % len(planks)], R.uniform(-7, -2)), 1.0, 0), (low(pick(planks), R.uniform(-9, -3)), .45, .07 + .1 * R.random()), (low(pick(doors), -3), .25, 0))
    add('wood', level(fade(hp(decay(x, .25, .1)[:int(.9 * SR)], 50), .0006, .25)))
for k in range(14):  # a beam snapping
    x = mix((low(twigs[(k * 5) % len(twigs)], R.uniform(-9, -4)), 1.0, 0), (low(pick(twigs), R.uniform(-5, 0)), .35, .02 + .05 * R.random()), (low(pick(planks), -8), .4, .002))
    add('snap', level(fade(hp(decay(x, .16, .06)[:int(.6 * SR)], 80), .0004, .2)))
panes = [('173559', 2.2), ('173560', 2.2), ('173592', 2.4), ('173601', 2.0), ('173606', 2.2), ('173614', 2.0), ('173621', 2.2), ('173622', 2.2), ('173623', 1.8), ('371786', 1.8), ('389793', 2.2), ('194684', 2.2)]
for i, s in panes:
    x = load(i); o = onsets(x, .3, .3)[0]
    add('glass', level(fade(hp(low(decay(x[o:o + int(s * SR)], .55, .2), R.uniform(-3, 0)), 140), .0006, .5)))
irons = cuts('386213', .7) + cuts('386214', .7) + cuts('386215', .7) + cuts('386218', .7) + cuts('340494', .6, .3) + [clip('399449', .36, 1.3, f=(60, 20000)), clip('334683', .75, 1.7, f=(80, 20000)), clip('414848', 0, 1.0)]
for k in range(10):  # tin, pipes, radiators
    x = mix((low(irons[(k * 3) % len(irons)], R.uniform(-11, -5)), .8, 0), (low(pick(irons), R.uniform(-9, -4)), .3, .08), (low(pick(knocks), -4), .6, 0))
    add('metal', level(fade(hp(decay(x, .2, .05)[:int(.9 * SR)], 90), .0006, .3)))
for k in range(9):  # something heavy into earth and rubble: more push than tone, or it turns into a drum
    x = mix((low(fists[k % len(fists)], R.uniform(-5, 0)), .55, 0), (lp(low(near[(k * 4 + 2) % len(near)][:int(.4 * SR)], -6), 260), .7, 0), (low(pick(steps), R.uniform(-13, -8)), .55, .004), (lp(low(pick(doors), -4), 700), .35, 0))
    add('soft', level(fade(hp(decay(x, .09, .04)[:int(.5 * SR)], 32), .0015, .2)))

# --------------------------------------------------------------------------------------------- what goes on for long

SECS = 9
heavy = mono['slam'] + mono['crunch']
storm = [('243778', 1.6, 14.0), ('242013', .5, 11.2), ('259316', .5, 14), ('427551', 1.2, 14)]
def flat(x, w=.35):
    """Evens out the swells of a recording: the building decides how loud it is."""
    n = int(w * SR)
    e = np.sqrt(np.convolve(x ** 2, np.hanning(2 * n) / np.hanning(2 * n).sum(), 'same')) + 1e-4
    return x / e * .1
def even(x, rms): return push(x * rms / np.sqrt(np.mean(x ** 2)), 1.0)
sides = []
for s in range(2):  # a house coming down: hundreds of heavy things at once over a rolling ground
    ground = circle(flat(band(load(*storm[s]), 26, 900)), SECS)
    mass = cloud(SECS, [(heavy, 11, (-9, -1), .5), (mono['crunch'], 15, (-9, 0), .42), (mono['stone'], 24, (-9, 0), .3)])
    sides.append((ground, mass))
both = cloud(SECS, [(heavy, 9, (-9, 0), .5), (mono['crunch'], 10, (-8, 0), .4)])
def bed(x, y, g): return x / np.sqrt(np.mean(x ** 2)) * g + y / np.sqrt(np.mean(y ** 2))
roar = [bed(g, m + both * .7, .75) for g, m in sides]
wide('roar', *(even(lp(hp(x, 28), 3200, 1), .2) for x in roar))
both = cloud(SECS, [(mono['stone'], 9, (-6, 2), .5), (mono['wood'], 3, (-4, 2), .5), (mono['tile'], 7, (-5, 1), .4), (mono['crunch'], 4, (-5, 1), .4)])
wide('rubble', *(even(hp(cloud(SECS, [(mono['stone'], 14, (-6, 3), .5), (mono['grit'], 6, (-8, 0), .5), (mono['tile'], 9, (-5, 2), .4), (mono['wood'], 4, (-4, 2), .5), (mono['snap'], 3, (-4, 1), .4)]) + both * .7, 110), .17) for _ in range(2)))
wide('trickle', *(even(hp(cloud(SECS, [(mono['grit'], 6, (-1, 9), .5), (mono['stone'], 3.4, (1, 9), .22), (mono['tile'], 2, (2, 8), .2)]), 260), .1) for _ in range(2)))
sub = [circle(flat(band(low(load(*storm[(s + 2) % 4]), -5), 22, 85)), SECS) for s in range(2)]
wide('ground', *(even(x, .2) for x in sub))

# before and after: birds, a dog some streets away
def bird(a): return circle(band(load('344678', a, a + 14), 900, 9000), 12)
dog = decay(band(load('196127', 7.2, 10.2), 350, 1700), 9)
air = lambda a: circle(band(load('35296', a, a + 6.8), 60, 1200), 5.2, 1.2)
def hush(a, d, g):
    base = np.tile(air(a), 3)[:12 * SR]
    y = bird(d) / .01 * .006 + base / np.sqrt(np.mean(base ** 2)) * .006
    k = int(6.5 * SR); y[k:k + len(dog)] += lp(dog, 1100) / np.abs(dog).max() * g
    return y
wide('air', hush(.3, .5, .03), hush(1.6, 12.2, .018))

# ---------------------------------------------------------------------------------------------------------- write

os.makedirs(OUT, exist_ok=True)
bank = {'rate': SR, 'mono': {}, 'stereo': {}}
for name, group, ch in (('mono', mono, 1), ('stereo', stereo, 2)):
    t, parts = 0, []
    for k, xs in group.items():
        bank[name][k] = []
        for x in xs:
            x = np.clip(x, -1, 1).reshape(-1, ch)
            loop = k in ('roar', 'rubble', 'trickle', 'ground', 'air')
            if loop: x = np.concatenate([x[-SR // 10:], x, x[:SR // 10]])  # so that the codec sees no edge at the seam
            lead = SR // 10 if loop else 0
            bank[name][k].append([round((t + lead) / SR, 5), round((len(x) - 2 * lead) / SR, 5)])
            gap = np.zeros((int(.05 * SR), ch))
            parts += [x, gap]; t += len(x) + len(gap)
    y = np.concatenate(parts)
    sf.write(f'{OUT}/{name}.wav', y, SR, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{OUT}/{name}.wav', '-c:a', 'libopus', '-b:a', '88k' if ch == 1 else '144k', '-map_metadata', '-1', f'{OUT}/{name}.ogg'], check=True)
    if '--keep' not in sys.argv: os.remove(f'{OUT}/{name}.wav')
    print(name, f'{t / SR:.0f} s', {k: len(v) for k, v in group.items()}, os.path.getsize(f'{OUT}/{name}.ogg') // 1000, 'kB')
json.dump(bank, open(f'{OUT}/bank.json', 'w'), separators=(',', ':'))
print('recordings used:', ' '.join(sorted(used, key=int)))
