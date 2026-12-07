"""Sound design for the 9 s 4D logo intro -> logo_audio.wav"""
import wave, os, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
HERE = os.path.dirname(os.path.abspath(__file__))
import sys
CUT = sys.argv[1] if len(sys.argv) > 1 else 'reg'
WARPS = {'reg': [(0, 0), (3.0, 2.6), (6.0, 5.4), (9.0, 7.5)], 'short': [(0, 0), (3.0, 1.55), (5.6, 3.45), (9.0, 4.7)], 'master': [(0, 0), (9.0, 9.0)]}
WP = WARPS[CUT]
def M(t):
    for (m0, o0), (m1, o1) in zip(WP, WP[1:]):
        if t <= m1: return o0 + (o1 - o0) * (t - m0) / (m1 - m0)
    return WP[-1][1]
def D(a, d): return M(a + d) - M(a)
SR = 44100; TOTAL = WP[-1][1]; N = int(TOTAL * SR)
rng = np.random.default_rng(5)
def tt(d): return np.arange(int(d * SR)) / SR
def note(m): return 440 * 2 ** ((m - 69) / 12)
def lp(x, f): return sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b): return sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
def add(buf, sig, t0, g=1.0, pan=0.0):
    i = int(t0 * SR)
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); sig = np.stack([sig * l, sig * r], 1) * 1.414
    n = min(len(sig), len(buf) - i)
    if n > 0: buf[i:i + n] += sig[:n] * g
def sweep(f0, f1, d, curve=1.0):
    x = tt(d); k = (x / d) ** curve; f = f0 * (f1 / f0) ** k; return np.sin(2 * np.pi * np.cumsum(f) / SR)

dry = np.zeros((N, 2)); wet = np.zeros((N, 2))

# --- Morse (identical timing to app.js): R = .-.  B = -...
DOT, DASH, GAP = .12, .34, .11
MORSE = []; t = .45
for s in '.-.': d = DOT if s == '.' else DASH; MORSE.append((t, d)); t += d + GAP
t += .3
for s in '-...': d = DOT if s == '.' else DASH; MORSE.append((t, d)); t += d + GAP
for k, (a, d) in enumerate(MORSE):
    dd = D(a, d); a = M(a); d = dd; x = tt(d + .25); f = 880
    s = (np.sin(2 * np.pi * f * x) + .25 * np.sin(4 * np.pi * f * x) + .1 * np.sin(2 * np.pi * f * 3 * x))
    e = np.minimum(1, x / .006) * np.clip((d - x) / .03 + 1, 0, 1) ** 2
    add(wet, s * e * .16, a, 1, (-.25 if k % 2 else .25))
    add(dry, s * e * .10, a)

# --- low drone + air from the start
x = tt(TOTAL); drone = (np.sin(2 * np.pi * 41.2 * x) * .5 + np.sin(2 * np.pi * 61.7 * x) * .25) * np.minimum(1, x / 1.2) * np.clip((M(3.1) - x) / .15, 0, 1)
add(dry, drone * .22, 0)
air = lp(hp(rng.standard_normal(int(M(3.0) * SR)), 2000), 7000); xa = tt(M(3.0))
add(wet, air[:len(xa)] * (xa / M(3.0)) ** 2 * .05, 0, 1, 0)

# --- swirling riser 0.3 -> 3.0
d = D(.3, 2.7); x = tt(d); n = rng.standard_normal(len(x)); out = np.zeros_like(x)
for i in range(6):  # moving band-pass
    seg = slice(int(i * len(x) / 6), int((i + 1) * len(x) / 6)); lo = 300 * 1.5 ** i; out[seg] = bp(n, lo, lo * 2.2)[seg]
riser = lp(out, 9000) * (x / d) ** 2.2 * (1 + .35 * np.sin(2 * np.pi * (2 + 6 * x / d) * x))
add(wet, np.stack([riser, np.roll(riser, 900)], 1) * .16, M(.3))
dt_ = D(.4, 2.6); tone = sweep(110, 880, dt_, 1.6) * (tt(dt_) / dt_) ** 2.5 * .06; add(wet, tone, M(.4))
# reverse cymbal into the hit
d = D(1.7, 1.3); x = tt(d); rc = hp(rng.standard_normal(len(x)), 4500) * (x / d) ** 3.5 * .16; add(dry, rc, M(3.0) - d)

# --- impact at 3.0
x = tt(3.5); f = 30 + 70 * np.exp(-x * 9); boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 1.4)
crack = lp(rng.standard_normal(len(x)), 2500) * np.exp(-x * 20) * .6
add(dry, (boom * .9 + crack * .5), M(2.98))
add(wet, crack * .5, M(2.98))
def bell(f, d=3.0):
    x = tt(d); return sum(a * np.sin(2 * np.pi * f * r * x) * np.exp(-x * k) for r, a, k in [(1, 1, 1.2), (2.0, .4, 2), (3.01, .2, 3.5), (4.2, .12, 5)])
for k, m in enumerate([86, 90, 93, 98, 102]): add(wet, bell(note(m), 3.0) * .035, M(3.0) + k * .055, 1, (k - 2) * .25)
# glass ting
add(wet, bell(note(105), 2.0) * .04, M(3.05))

# --- warm chord (D add9) swelling under the wordmark
def strings(ms, d, att=1.0, rel=2.0, bright=2400):
    x = tt(d); L = np.zeros_like(x); R = np.zeros_like(x)
    for m in ms:
        for j, det in enumerate((-.006, -.002, .002, .006)):
            ph = np.cumsum(note(m) * (1 + det) * (1 + .002 * np.sin(2 * np.pi * 5 * x + j))) / SR; s = 2 * (ph % 1) - 1
            (L if j % 2 == 0 else R)[:] += s
    e = np.minimum(1, x / att) ** 1.6 * np.minimum(1, np.maximum(0, d - x) / rel)
    return np.stack([lp(lp(L, bright), bright), lp(lp(R, bright), bright)], 1) * e[:, None] * .02
CD = TOTAL - M(3.0)
add(wet, strings([50, 57, 62, 64, 66, 69], CD, att=.25, rel=min(2.2, CD * .45)), M(3.0), 1.0)
add(wet, strings([38, 45], CD, att=.2, rel=min(2.2, CD * .45), bright=600), M(3.0), 1.4)
def piano(m, v=.6, d=3.5):
    x = tt(d); f = note(m); s = np.zeros_like(x)
    for n in range(1, 10): fn = f * n * np.sqrt(1 + .0003 * n * n); s += (1 / n ** 1.3) * np.sin(2 * np.pi * fn * x) * np.exp(-x * (.6 + .4 * n))
    return s * np.minimum(1, x / .004) * v * .12
for k, m in enumerate([74, 78, 81, 86]): add(wet, piano(m, .55 - k * .05), M(4.05 + k * .22), 1, (k - 1.5) * .3)
add(wet, piano(90, .5, 4), M(5.25), 1, .2)   # tagline note
add(wet, bell(note(93), 2.5) * .03, M(5.3))
# letter glints
for i in range(17): add(wet, bell(note(96 + (i % 5) * 2), .5) * .008, M(4.05 + i * .045), 1, -.6 + i * .07)
# shine sweeps
def swish(d=.7):
    x = tt(d); return bp(rng.standard_normal(len(x)), 2500, 9000) * np.sin(np.pi * x / d) ** 2 * .07
add(wet, swish(), M(4.15)); add(wet, swish(.8) * .7, M(7.3))

# --- reverb + master
def ir(d=2.4):
    x = tt(d); r = np.stack([lp(rng.standard_normal(len(x)) * np.exp(-x * 6.9 / d), 7000) for _ in range(2)], 1); r[:int(.015 * SR)] = 0
    return r / np.sqrt((r ** 2).sum(0))
IR = ir(); rv = np.stack([fftconvolve(wet[:, c], IR[:, c])[:N] for c in range(2)], 1)
mix = dry + wet + rv * .45
mix[:, 0] = hp(mix[:, 0], 25); mix[:, 1] = hp(mix[:, 1], 25)
mix = np.tanh(mix * 1.3) / 1.3
fade = np.ones(N); fs = int(M(8.3) * SR); fade[fs:] = np.linspace(1, 0, N - fs) ** 1.5; mix *= fade[:, None]
mix = mix / (np.abs(mix).max() + 1e-9) * .9
w = wave.open(os.path.join(HERE, f'logo_audio_{CUT}.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((mix * 32767).astype(np.int16).tobytes()); w.close(); print('ok', [round(a, 2) for a, _ in MORSE])
