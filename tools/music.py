#!/usr/bin/env python3
"""Composes and renders the soundtrack of LUPINCH into public/audio.

Every tune is written out below as notes. FluidSynth plays the instruments (FluidR3 GM sound font), the beat machine and
the mix are numpy. Usage: python tools/music.py [track ...]
"""
import json, math, os, random, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
import mido, numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100; FONT = os.environ.get('SOUNDFONT', '/usr/share/sounds/sf2/FluidR3_GM.sf2'); OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio'); PRE, POST = 0.25, 0.4
# ---------------------------------------------------------------- notation
STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
KIND = {'m6': (0, 3, 7, 9), 'm7': (0, 3, 7, 10), 'm9': (0, 3, 7, 10, 14), '7': (0, 4, 7, 10), '7b9': (0, 4, 7, 10, 13), '7#9': (0, 4, 7, 10, 15), '9': (0, 4, 7, 10, 14), 'maj7': (0, 4, 7, 11), '6': (0, 4, 7, 9), 'm7b5': (0, 3, 6, 10), 'dim7': (0, 3, 6, 9), 'm': (0, 3, 7), 'mM7': (0, 3, 7, 11), '': (0, 4, 7), '7#5': (0, 4, 8, 10)}
def pitch(s):
    p, i = STEP[s[0]], 1
    while s[i] in '#b': p += 1 if s[i] == '#' else -1; i += 1
    return p + 12 * (int(s[i:]) + 1)
def tune(text):
    """'C5:1 Eb5:.5' r:2 C4+G4:1!' -> [(start, length, pitches, velocity)], in beats. ' short, ! loud, , soft."""
    t, d, out = 0.0, 1.0, []
    for w in text.replace('|', ' ').split():
        short, loud, soft = "'" in w, '!' in w, ',' in w; w = w.strip("'!,"); n, _, l = w.partition(':'); d = float(l.strip("'!,")) if l else d
        if n != 'r': out.append((t, d * (0.42 if short else 0.94), [pitch(q) for q in n.split('+')], 104 if loud else 62 if soft else 84))
        t += d
    return out, t
def chords(text, bpb=4):
    """'Cm6 | Dm7b5 G7' -> [(start, length, root, intervals)]"""
    out = []
    for i, bar in enumerate(text.split('|')):
        q = bar.split()
        for j, c in enumerate(q):
            k = 2 if len(c) > 1 and c[1] in '#b' else 1; r = (STEP[c[0]] + (0 if k == 1 else 1 if c[1] == '#' else -1)) % 12; out.append((i * bpb + j * bpb / len(q), bpb / len(q), r, KIND[c[k:]]))
    return out
def voice(prev, root, kind, lo, n=3):
    """Closest inversion to the chord before, so that hands barely move."""
    pcs = sorted({(root + i) % 12 for i in (kind if len(kind) <= n else (kind[1:4] if n == 3 else kind[1:n + 1] if len(kind) > n else kind))}); best, bs = None, 1e9
    for s in range(lo, lo + 12):
        if s % 12 not in pcs: continue
        v, p = [], s
        while len(v) < n:
            if p % 12 in pcs: v.append(p)
            p += 1
        c = sum(abs(a - b) for a, b in zip(v, prev)) if prev else abs(s - lo - 5)
        if c < bs: best, bs = v, c
    return best
# ---------------------------------------------------------------- beat machine
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def band(x, lo=None, hi=None, o=2):
    if lo: x = sosfilt(butter(o, lo, 'hp', fs=SR, output='sos'), x, axis=0)
    if hi: x = sosfilt(butter(o, hi, 'lp', fs=SR, output='sos'), x, axis=0)
    return x
R0 = np.random.default_rng(7); noise = lambda s: R0.standard_normal(int(s * SR))
def _kick(f0=170, f1=48, d=0.17, click=0.35): n = int(0.4 * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t / 0.028); return np.tanh(1.7 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, d)) + click * band(noise(0.4), 1800, 9000) * env(n, 0.0005, 0.004) * 0.3
def _clap(): n = int(0.32 * SR); x = band(noise(0.32), 900, 7000); e = sum(np.where(np.arange(n) >= int(o * SR), np.exp(-(np.arange(n) - int(o * SR)) / SR / 0.007), 0) for o in (0, 0.011, 0.022)) * 0.5 + np.where(np.arange(n) >= int(0.03 * SR), np.exp(-(np.arange(n) / SR - 0.03) / 0.075), 0); return x * e * 0.55
def _snare(): n = int(0.3 * SR); t = np.arange(n) / SR; return 0.6 * np.sin(2 * np.pi * (185 + 60 * np.exp(-t / 0.01)) * t) * env(n, 0.001, 0.07) + 0.5 * band(noise(0.3), 1500, 10000) * env(n, 0.001, 0.085)
def _hat(d=0.028): n = int(max(0.12, d * 5) * SR); return band(noise(max(0.12, d * 5) + 0.001)[:n], 7500, 15000) * env(n, 0.0008, d) * 0.7
def _shake(): n = int(0.14 * SR); return band(noise(0.14), 5200, 12000) * env(n, 0.022, 0.03) * 0.8
def _snap(): n = int(0.22 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 2350 * t) * 0.3 + band(noise(0.22), 1700, 6500) * 0.7) * env(n, 0.0006, 0.018) + band(noise(0.22), 1200, 4000) * env(n, 0.002, 0.05) * 0.09
def _tom(f): n = int(0.45 * SR); t = np.arange(n) / SR; return np.tanh(1.4 * np.sin(2 * np.pi * np.cumsum(f * (1 + 0.7 * np.exp(-t / 0.03))) / SR) * env(n, 0.001, 0.14)) + 0.12 * band(noise(0.45), 800, 5000) * env(n, 0.001, 0.02)
def _crash(): n = int(2.2 * SR); return band(noise(2.2), 3800, 15000) * env(n, 0.002, 0.55) * 0.5
def _rise(s=1.9): n = int(s * SR); t = np.arange(n) / SR; x = noise(s)[:n]; return band(x, 900, 9000) * (t / s) ** 2.4 * 0.5
def _rim(): n = int(0.08 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 1700 * t) + 0.6 * np.sin(2 * np.pi * 2600 * t)) * env(n, 0.0004, 0.009)
def _brush(): n = int(0.2 * SR); return band(noise(0.2), 2200, 9000) * env(n, 0.012, 0.045) * 0.6
def _swish(): n = int(0.5 * SR); t = np.arange(n) / SR; return band(noise(0.5), 1800, 6500) * np.sin(np.pi * np.clip(t / 0.5, 0, 1)) ** 2 * 0.3
KIT = dict(kick=_kick(), thud=_kick(120, 45, 0.12, 0.1), clap=_clap(), snare=_snare(), hat=_hat(), open=_hat(0.11), shake=_shake(), snap=_snap(), tomh=_tom(150), toml=_tom(92), crash=_crash(), rise=_rise(), rim=_rim(), brush=_brush(), swish=_swish())
# ---------------------------------------------------------------- song
class Part:
    def __init__(s, prog, level, pan=0.0, send=0.15, duck=0.0, lo=None, hi=None, drums=False, jitter=1.0): s.prog, s.level, s.pan, s.send, s.duck, s.lo, s.hi, s.drums, s.jitter, s.ev = prog, level, pan, send, duck, lo, hi, drums, jitter, []
class Song:
    def __init__(s, name, bpm, bars, bpb=4, swing=0.5, unit=1.0, room=0.9, seed=1, loud=-16.5, abr=112): s.name, s.bpm, s.bars, s.bpb, s.swing, s.unit, s.room, s.loud, s.abr, s.parts, s.beats, s.ducks, s.lines, s.harm, s.r = name, bpm, bars, bpb, swing, unit, room, loud, abr, {}, [], [], [], [], random.Random(seed)
    @property
    def len(s): return s.bars * s.bpb * 60 / s.bpm
    def sec(s, b):
        u = s.unit; q = math.floor(b / u); f = b / u - q; f = f * 2 * s.swing if f < 0.5 else s.swing + (f - 0.5) * 2 * (1 - s.swing); return (q + f) * u * 60 / s.bpm
    def part(s, name, *a, **k): s.parts[name] = Part(*a, **k); return s.parts[name]
    def note(s, p, b, d, n, v=84): s.parts[p].ev.append((b, d, n, v))
    def play(s, p, bar, text, up=0, vel=0, times=1):
        ev, L = tune(text)
        if abs(L - round(L / s.bpb) * s.bpb) > 0.01 or bar * s.bpb + L * times > s.bars * s.bpb + 0.01: print(f'!! {s.name}/{p} bar {bar}: {L} beats')
        s.lines.append((p, bar * s.bpb, ev, up))
        for k in range(times):
            for t, d, ns, v in ev:
                for n in ns: s.note(p, bar * s.bpb + k * L + t, d, n + up, v + vel)
        return L * times
    def beat(s, bar, n, every=1, **pats):
        """Drum patterns: digits 1-9 are loudness, dots are rests; the string spans `every` bars."""
        for b in range(0, n, every):
            for k, pt in pats.items():
                for i, c in enumerate(pt):
                    if c != '.': s.beats.append(((bar + b + i * every / len(pt)) * s.bpb, k, (9 if c == 'x' else int(c)) / 9))
    def duck(s, bar, n, step=2):
        for i in range(int(n * s.bpb / step)): s.ducks.append(bar * s.bpb + i * step)
    # -------- accompaniment
    def pompe(s, p, bar, ch, v=70, lo=52):
        pv = None
        for t, d, r, k in ch:
            pv = voice(pv, r, k, lo)
            for b in range(int(d)):
                on = int(t + b) % 2; q = bar * s.bpb + t + b
                for i, n in enumerate(pv): s.note(p, q + i * 0.012, 0.2 if on else 0.34, n, v + (12 if on else -16))
                if on and s.r.random() < 0.4: [s.note(p, q + 0.5, 0.1, n, v - 28) for n in pv]
    def walk(s, p, bar, ch, lo=33, v=88):
        last = None
        for i, (t, d, r, k) in enumerate(ch):
            nx = ch[(i + 1) % len(ch)][2]; root = lo + (r - lo) % 12; root = root - 12 if root > lo + 9 and last and last < root - 6 else root; seq = [root]
            tones = [root + x for x in k[:4]] + [root + 12, root - 12 + k[2]]
            while len(seq) < int(d) - 1: seq.append(s.r.choice([x for x in tones if x != seq[-1] and abs(x - seq[-1]) <= 9 and lo - 5 <= x <= lo + 17] or [root + 7]))
            if d >= 2: tgt = lo + (nx - lo) % 12; seq.append(tgt + (s.r.choice([-1, 1, 2]) if abs(tgt - seq[-1]) < 8 else -1))
            for j, n in enumerate(seq[:int(d)]): s.note(p, bar * s.bpb + t + j, 0.86, n, v + (6 if j == 0 else 0)); last = n
    def two(s, p, bar, ch, lo=33, v=88):
        for i, (t, d, r, k) in enumerate(ch):
            root = lo + (r - lo) % 12; five = root + k[2] - (12 if root + k[2] > lo + 12 else 0); q = bar * s.bpb + t; s.note(p, q, min(d, 2) * 0.8, root, v)
            if d >= 4: s.note(p, q + 2, 1.5, five, v - 6)
            if d >= 4 and s.r.random() < 0.45: nx = lo + (ch[(i + 1) % len(ch)][2] - lo) % 12; s.note(p, q + 3.5, 0.4, nx - 1, v - 16)
    def bounce(s, p, bar, ch, lo=33, v=92):
        for t, d, r, k in ch:
            root = lo + (r - lo) % 12
            for b in range(int(d)): s.note(p, bar * s.bpb + t + b, 0.62, [root, root + 12, root + k[2], root + 12][b % 4] - (12 if root > lo + 6 and b % 4 else 0), v - (b % 2) * 14)
    def stride(s, p, bar, ch, v=76, lo=58):
        pv = None
        for t, d, r, k in ch:
            pv = voice(pv, r, k, lo); root = 36 + (r - 36) % 12
            for b in range(int(d)):
                q = bar * s.bpb + t + b
                if (t + b) % 2 == 0: n = root + (0 if (t + b) % 4 == 0 else k[2] - 12 if root + k[2] > 48 else k[2]); s.note(p, q, 0.5, n, v + 6); s.note(p, q, 0.5, n + 12, v - 8)
                else: [s.note(p, q, 0.3, n, v) for n in pv]
    def pad(s, p, bar, ch, lo=55, v=56, n=3):
        pv = None; s.harm += [(bar * s.bpb + t, d, r, k) for t, d, r, k in ch]
        for t, d, r, k in ch:
            pv = voice(pv, r, k, lo, n)
            for x in pv: s.note(p, bar * s.bpb + t, d * 1.02, x, v)
    def stab(s, p, bar, ch, pat, lo=58, v=96, n=3, d=0.28):
        pv = None
        for t, L, r, k in ch:
            pv = voice(pv, r, k, lo, n)
            for i, c in enumerate(pat):
                b = i * s.bpb / len(pat)
                if c != '.' and t % s.bpb <= b < t % s.bpb + L: [s.note(p, bar * s.bpb + t - t % s.bpb + b, d, x, v - (0 if c == 'x' else 22)) for x in pv]
    def solo(s, p, bar, ch, lo=65, hi=88, v=80, rest=0.22, step=0.5, trip=0.0):
        """Improvises: chord tones on the beat, neighbours between them, and a breath every two bars."""
        cur, up = (lo + hi) // 2, 1
        for t, d, r, k in ch:
            tones = [x for x in range(lo, hi + 1) if (x - r) % 12 in {i % 12 for i in k}]; b = 0.0
            while b < d - 1e-6:
                g = (t + b) % (2 * s.bpb); beat = abs(b - round(b)) < 1e-6
                if g >= 2 * s.bpb - 1.5 or s.r.random() < rest * (0.5 if beat else 1): b += step; continue
                if beat and trip and s.r.random() < trip and d - b >= 1:
                    q = sorted(tones, key=lambda x: abs(x - cur))[:4]; q.sort(reverse=up < 0)
                    for i in range(3): s.note(p, bar * s.bpb + t + b + i / 3, 0.3, q[min(i, len(q) - 1)], v - 6)
                    cur = q[min(2, len(q) - 1)]; b += 1; continue
                if beat: c = [x for x in tones if 0 < (x - cur) * up <= 5] or [x for x in tones if abs(x - cur) <= 5 and x != cur] or tones; cur = s.r.choice(c)
                else: nx = min(tones, key=lambda x: abs(x - (cur + 3 * up)) + (x == cur) * 9); cur = nx - up if s.r.random() < 0.55 else nx
                if cur > hi - 4: up = -1
                elif cur < lo + 4: up = 1
                elif s.r.random() < 0.2: up = -up
                s.note(p, bar * s.bpb + t + b, step * (0.9 if s.r.random() < 0.6 else 0.5), max(lo, min(hi, cur)), v + (8 if beat else -6)); b += step
    # -------- rendering
    def render_part(s, name, p, tmp):
        n = int(s.len * SR); T = 3.2; mid = mido.MidiFile(ticks_per_beat=1000); tr = mido.MidiTrack(); mid.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=1000000)); ch = 9 if p.drums else 0; tr.append(mido.Message('program_change', channel=ch, program=p.prog, time=0)); r = random.Random(name); ev = []
        for b, d, k, v in p.ev:
            t0 = s.sec(b) + r.gauss(0, 0.005) * p.jitter; t1 = max(t0 + 0.04, s.sec(b + d)); v = int(max(18, min(124, v + r.gauss(0, 5)))); ev += [(max(0.0, t0), 1, k, v), (t1, 0, k, 0)]
        ev.sort(key=lambda e: (e[0], e[1])); last = 0
        for t, on, k, v in ev: q = int(round(t * 1000)); tr.append(mido.Message('note_on' if on else 'note_off', channel=ch, note=k, velocity=v, time=max(0, q - last))); last = max(last, q)
        tr.append(mido.Message('note_off', channel=ch, note=0, velocity=0, time=max(0, int((s.len + T) * 1000) - last))); f = os.path.join(tmp, name.replace('/', '_')); mid.save(f + '.mid'); subprocess.run(['fluidsynth', '-ni', '-R', '0', '-C', '0', '-g', '0.7', '-r', str(SR), '-F', f + '.wav', FONT, f + '.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        x, _ = sf.read(f + '.wav', always_2d=True); x = np.pad(x, ((0, max(0, n + int(T * SR) - len(x))), (0, 0)))[:n + int(T * SR)]; y = x[:n].copy(); q = x[n:]; y[:len(q)] += q; return y
    def render(s):
        n = int(s.len * SR); mix = np.zeros((n, 2)); wet = np.zeros((n, 2)); duck = np.ones(n); report = []
        for b in s.ducks: i = int(s.sec(b) * SR) % n; w = 1 - 0.75 * np.exp(-np.arange(int(0.3 * SR)) / SR / 0.075); j = np.arange(len(w)); np.minimum.at(duck, (i + j) % n, w)
        with tempfile.TemporaryDirectory() as tmp:
            for name, p in s.parts.items():
                if not p.ev: continue
                y = band(s.render_part(name, p, tmp), p.lo, p.hi); lv = loud(y); y *= 10 ** ((p.level - lv) / 20); report.append(f'{name} {lv:.0f}')
                a = (p.pan + 1) * math.pi / 4; y = np.stack([(y[:, 0] * 0.75 + y[:, 1] * 0.25) * math.cos(a) * 1.41, (y[:, 1] * 0.75 + y[:, 0] * 0.25) * math.sin(a) * 1.41], 1); 
                if p.duck: y *= (1 - p.duck * (1 - duck))[:, None]
                mix += y; wet += y * p.send
        dr = np.zeros((n, 2)); rr = random.Random(5)
        for b, k, v in s.beats: i = int(max(0, s.sec(b) + rr.gauss(0, 0.002)) * SR) % n; x = KIT[k] * v * LEVEL[k]; pn = PAN.get(k, 0); j = (i + np.arange(len(x))) % n; dr[j, 0] += x * (1 - max(0, pn)); dr[j, 1] += x * (1 + min(0, pn))
        mix += dr; wet += band(dr, 400) * 0.1; m = int(s.room * 2.4 * SR); g = np.random.default_rng(3); ir = band(g.standard_normal((m, 2)), 250, 6500) * np.exp(-np.arange(m) / SR / (s.room * 0.36))[:, None]; ir[:int(0.012 * SR)] *= 0.2; ir /= np.sqrt((ir ** 2).sum(0)); w2 = np.concatenate([wet, wet]); rv = np.stack([fftconvolve(w2[:, c], ir[:, c])[n:2 * n] for c in (0, 1)], 1); y = band(mix + rv, 38); y = y - 0.32 * band(y, None, 95, 1) + 0.55 * band(y, 4200, None, 1); y *= 10 ** ((s.loud - loud(y)) / 20); y = np.tanh(y * 1.25) / 1.25; pk = np.abs(y).max(); y *= min(1, 0.94 / pk); return y, report
    def save(s):
        y, rep = s.render(); a, b = int(PRE * SR), int(POST * SR); f = os.path.join(OUT, s.name); z = np.concatenate([y[-a:], y, y[:b]]); sf.write(f + '.wav', z, SR, subtype='PCM_16'); subprocess.run(['lame', '--quiet', '--abr', str(s.abr), '-h', f + '.wav', f + '.mp3'], check=True); os.remove(f + '.wav'); return f'{s.name}: {s.len:.3f} s, loud {loud(y):.1f}, peak {np.abs(y).max():.2f}, {os.path.getsize(f + ".mp3") // 1024} KB | ' + ', '.join(rep), s.name, s.len
LEVEL = dict(kick=0.5, thud=0.32, clap=0.36, snare=0.35, hat=0.17, open=0.16, shake=0.16, snap=0.34, tomh=0.34, toml=0.4, crash=0.2, rise=0.22, rim=0.16, brush=0.16, swish=0.18); PAN = dict(hat=0.25, open=0.25, shake=-0.35, snap=-0.12, tomh=-0.3, toml=0.3, rim=0.3, crash=-0.2, brush=0.12)
def loud(y):
    """Loudness of the parts that are actually sounding, in dB, weighted roughly like the ear."""
    x = y if y.ndim == 2 else y[:, None]; x = band(x, 90, None, 1); x = x + 0.6 * band(x, 1800, None, 1); k = SR // 5; e = np.array([(x[i:i + k] ** 2).mean() for i in range(0, len(x) - k + 1, k)]); e = e[e > e.max() * 0.004]; return 10 * math.log10(e.mean() + 1e-12)

# ================================================================ the tunes
A1 = "C5:.5' r:.5 r:.5 B4:.5' C5:.5' r:.5 r:.5 Eb5:.5! | Eb5:1.5 D5:.5 C5:.5 A4:.5 G4:1 | F4:.5' r:.5 r:.5 E4:.5' F4:.5' r:.5 r:.5 Ab4:.5! | Ab4:1.5 G4:.5 F4:.5 D4:.5 C4:1 | B3:.5 D4:.5 F4:.5 Ab4:.5 G4:.5 F4:.5 D4:.5 B3:.5 | G4:.5 B4:.5 D5:.5 F5:.5! Eb5:.5 D5:.5 B4:.5 G4:.5 |"
E1 = "C5:1.5 G4:.5 Eb5:1.5 C5:.5 | D5:.5 Db5:.5 C5:.5 B4:.5' r:2 |"; E2 = "C5:.5 Eb5:.5 G5:1! F#5:.5 G5:.5 r:1 | C6:.5' r:.5 G5:.5' r:.5 C5:1' r:1 |"
BR = "C5:1 Ab4:.5 C5:.5 F5:1.5! Eb5:.5 | D5:.5 F5:.5 Ab5:1.5! G5:.5 F5:1 | G5:1 Eb5:.5 G5:.5 Bb5:1.5! Ab5:.5 | G5:.5 Ab5:.5 G5:.5 Eb5:.5 C5:2 | F5:1 D5:.5 F5:.5 Ab5:1.5! G5:.5 | F5:.5 Eb5:.5 D5:.5 B4:.5 G4:2 | Eb5:.5 D5:.5 C5:.5 A4:.5 C5:2 | B4:.5 C5:.5 D5:.5 F5:.5 Ab5:.5! G5:.5 F5:.5 D5:.5 |"
A2nd = "G4:.5' r:.5 r:.5 G4:.5' G4:.5' r:.5 r:.5 C5:.5! | C5:1.5 B4:.5 A4:.5 F#4:.5 Eb4:1 | C4:.5' r:.5 r:.5 B3:.5' C4:.5' r:.5 r:.5 F4:.5! | F4:1.5 E4:.5 D4:.5 B3:.5 Ab3:1 | G3:.5 B3:.5 D4:.5 F4:.5 E4:.5 D4:.5 B3:.5 G3:.5 | D4:.5 G4:.5 B4:.5 D5:.5! C5:.5 B4:.5 G4:.5 D4:.5 |"
CA = "Cm6 | Cm6 | Fm6 | Fm6 | G7b9 | G7 | Cm6 | "; CB = "Fm7 | Bb7 | Ebmaj7 | Abmaj7 | Dm7b5 | G7 | Cm6 | G7"
def title():
    s = Song('title', 104, 32, swing=0.64, room=1.1, seed=3); s.part('acc', 21, -19, -0.15, 0.2); s.part('acc2', 21, -24, 0.3, 0.2); s.part('vio', 40, -20.5, 0.2, 0.3); s.part('gtr', 25, -25, -0.45, 0.1); s.part('gt2', 24, -27, 0.45, 0.12); s.part('bass', 32, -20, 0, 0.05, hi=3200); s.part('vib', 11, -25, 0.35, 0.3); s.part('str', 49, -29, 0, 0.4); s.part('cl', 71, -23, 0.1, 0.25)
    for bar, ch in ((0, CA + 'G7'), (8, CA + 'Cm6'), (16, CB), (24, CA + 'Cm6 G7')):
        c = chords(ch); s.pompe('gtr', bar, c, 70); (s.walk if bar in (16,) else s.two)('bass', bar, c); s.pad('str', bar, c, 60, 50)
        if bar >= 8: s.pompe('gt2', bar, c, 56, 57)
    s.play('acc', 0, A1 + E1); s.play('acc', 8, A1 + E2); s.play('acc2', 8, A2nd + "Eb4:1.5 C4:.5 G4:1.5 Eb4:.5 | r:4 |"); s.play('vio', 16, BR); s.play('acc2', 16, "Ab4+C5:4 | Ab4+D5:4 | G4+Bb4:4 | G4+C5:4 | F4+Ab4:4 | F4+B4:4 | Eb4+A4:4 | F4+B4:4"); s.play('acc', 24, A1 + "C5:.5 Eb5:.5 G5:1! F#5:.5 G5:.5 r:1 | C5:.5' r:.5 G4:.5' r:.5 r:2 |"); s.play('cl', 24, A2nd + "Eb4:4 | r:4", 12, -10)
    for b in (1, 3, 9, 11, 25, 27): s.play('vib', b, "r:2 G5:.333 C6 Eb6 G6:1" if b % 4 == 1 else "r:2 F5:.333 Ab5 C6 D6:1")
    s.play('vib', 7, "r:1 G5:.333 B5 D6 F6 D6 B5 G5:1"); s.play('vib', 31, "r:1 B5:.333 D6 F6 Ab6 F6 D6 B5:1"); s.beat(0, 32, brush='.3.8.3.8', swish='5.5.'); s.beat(16, 8, hat='..4...4.', rim='...4'); s.beat(0, 32, thud='4...3...'); return s
def _street():
    s = Song('street', 248, 80, swing=0.6, room=0.7, seed=11, loud=-15.5); C = chords(CA + 'G7'), chords(CA + 'Cm6'), chords(CB), chords('Cm6 | Cm6 | Cm6 | Cm6 | Fm6 | Fm6 | Cm6 | Cm6 | Ab7 | Ab7 | G7 | G7 | Cm6 | Cm6 | Dm7b5 | G7'); s.form = [(0, C[0]), (8, C[1]), (16, C[2]), (24, C[1]), (32, C[3]), (48, C[0]), (56, C[1]), (64, C[2]), (72, C[0])]; return s
def street():
    s = _street(); s.part('cl', 71, -18.5, -0.1, 0.18, 0.25, 180); s.part('tpt', 59, -18.5, 0.15, 0.2, 0.25, 250); s.part('gtr', 25, -22.5, -0.4, 0.06, 0.4, 220, 6000); s.part('gt2', 24, -25, 0.45, 0.06, 0.4, 250); s.part('bass', 32, -17, 0, 0.02, 0.55, None, 2600); s.part('sub', 38, -21, 0, 0, 0.7, None, 420); s.part('pno', 0, -22, 0.3, 0.1, 0.35, 140); s.part('sax', 65, -21, -0.3, 0.15, 0.3, 160); s.part('tbn', 57, -21.5, 0.35, 0.15, 0.3); s.part('vib', 11, -20.5, 0.25, 0.25, 0.2); s.part('vio', 40, -19, 0.05, 0.22, 0.25, 200); s.part('str', 48, -28, 0, 0.3, 0.6)
    for bar, c in s.form:
        s.pompe('gtr', bar, c, 74); s.bounce('bass', bar, c)
        if bar not in (48,): s.bounce('sub', bar, c, 33, 88)
        if bar in (16, 24, 32, 64, 72): s.pompe('gt2', bar, c, 60, 58)
        if bar in (32, 48, 56): s.stride('pno', bar, c, 78)
        if bar in (24, 56, 72): s.pad('str', bar, c, 62, 54)
    s.play('cl', 0, A1 + E1); s.play('cl', 8, A1 + E2); s.play('tpt', 8, "r:28 | r:.5 G4:.5' G4:.5' r:.5 G4:1' r:1 "); s.play('tpt', 16, BR); s.play('cl', 16, "r:4 | r:2 Bb5:.5 Ab5:.5 F5:.5 D5:.5 | r:4 | r:2 Eb5:.5 G5:.5 C6:.5 Eb6:.5 | r:4 | r:2 B5:.5 D6:.5 F6:.5 D6:.5 | r:4 | r:4", 0, -8); s.play('cl', 24, A1 + E2, 0, 4); s.play('tpt', 24, A2nd + "Eb4:.5 G4:.5 C5:1! B4:.5 C5:.5 r:1 | Eb5:.5' r:.5 C5:.5' r:.5 G4:1' r:1")
    rf = "r:1 C5:.5' Eb5:.5' r:.5 C5:.5!' r:1 | r:.5 G4:.5' C5:.5' Eb5:.5' F#5:.5! F5:.5 Eb5:.5 C5:.5'"; r2 = "r:1 C5:.5' Eb5:.5' r:.5 G5:.5!' r:1 | r:.5 G5:.5' F#5:.5' F5:.5' Eb5:.5! C5:.5 A4:.5 G4:.5'"; rf4 = "r:1 F4:.5' Ab4:.5' r:.5 F4:.5!' r:1 | r:.5 C4:.5' F4:.5' Ab4:.5' B4:.5! Bb4:.5 Ab4:.5 F4:.5'"; rab = "r:1 Ab4:.5' C5:.5' r:.5 Eb5:.5!' r:1 | r:.5 Eb5:.5' Gb5:.5' Eb5:.5' C5:.5! Ab4:.5 Gb4:.5 Eb4:.5'"; rg = "r:1 G4:.5' B4:.5' r:.5 D5:.5!' r:1 | r:.5 F5:.5' D5:.5' B4:.5' Ab4:.5! G4:.5 F4:.5 D4:.5'"
    R = ' '.join((rf, r2, rf4, rf, rab, rg, r2)) + " D5:.5' r:.5 F5:.5' r:.5 Ab5:1! r:1 | G5:.5 F5:.5 D5:.5 B4:.5 G4:1!' r:1"; s.play('tpt', 32, R, 0, 6); s.play('sax', 32, R, -12); s.play('tbn', 40, "Ab3:.5' r:3.5 | Gb3:.5' r:3.5 | G3:.5' r:3.5 | F3:.5' r:3.5 | Eb3:.5' r:3.5 | G3:.5' r:3.5 | Ab3:1 F3:1 D3:2 | G3:1 F3:1 D3:1 B2:1"); s.play('cl', 38, "r:2 G5:.5 Ab5:.5 A5:.5 Bb5:.5 | B5:.5 C6:.5 r:3")
    s.solo('vib', 48, s.form[5][1], 65, 89, 82, 0.2); s.solo('vib', 56, s.form[6][1], 67, 91, 84, 0.16, trip=0.12); s.play('cl', 56, "r:4 | r:2.5 G5:.5' G5:.5' r:.5 | r:4 | r:2.5 Ab5:.5' Ab5:.5' r:.5 | r:4 | r:4 | r:4 | G4:.5 A4:.5 B4:.5 C5:.5 D5:.5 Eb5:.5 F5:.5 F#5:.5"); s.solo('vio', 64, s.form[7][1], 67, 94, 88, 0.1, trip=0.2); s.play('vio', 72, A1 + "C5:.5 Eb5:.5 G5:.5 C6:.5 Eb6:.5 D6:.5 C6:.5 G5:.5 | F5:.5 D5:.5 B4:.5 G4:.5 F4:.5 D4:.5 B3:1!'", 0, 6); s.play('cl', 72, A2nd + "Eb5:1 C5:1 G4:1 Eb4:1 | r:4", 12, -10); s.play('tbn', 72, "C3:.5' r:3.5 | A2:.5' r:3.5 | F3:.5' r:3.5 | D3:.5' r:3.5 | G3:.5' r:3.5 | F3:.5' r:3.5 | Eb3:.5' r:3.5 | G3:.5' r:.5 G3:.5' r:2.5")
    s.beat(0, 48, 2, kick='x.x.x.x.', clap='..7...7.'); s.beat(0, 48, 2, hat='.6.6.6.6', shake='1313131313131313'); s.beat(8, 8, 2, open='...4...4'); s.beat(24, 24, 2, open='.3.5.3.5'); s.duck(0, 48); s.beat(48, 8, 2, snap='..8...8.', hat='.4.4.4.4', rim='4.....4.'); s.beat(56, 6, 2, kick='x.x.x.x.', clap='..7...7.', hat='.5.5.5.5'); s.duck(56, 6); s.beat(62, 2, 2, snare='23344567', rise='x.......'); s.beat(64, 16, 2, kick='x.x.x.x.', clap='..8...8.', hat='.6.6.6.6', open='.3.5.3.5', shake='1313131313131313'); s.duck(64, 16); s.beat(78, 2, 2, snare='.....458', tomh='....67..', toml='......78')
    for b in (0, 32, 64): s.beat(b, 2, 2, crash='7.......')
    return s
def street_x():
    s = _street(); s.name = 'street_x'; s.abr = 96; s.part('low', 57, -19, 0.2, 0.12, 0.4); s.part('brs', 61, -18.5, -0.15, 0.2, 0.3); s.part('hi', 48, -23, 0.1, 0.3, 0.4); s.part('syn', 81, -25, 0, 0.1, 0.6, 120, 2600); s.part('tim', 47, -21, 0, 0.2)
    for i, (bar, c) in enumerate(s.form):
        n = int(sum(x[1] for x in c) / 4); s.stab('brs', bar, c, '...x..o.' if i % 2 else 'x..x....', 60, 100)
        for t, d, r, k in c:
            root = 36 + (r - 36) % 12
            for b in range(int(d)): s.note('syn', bar * 4 + t + b, 0.45, root + (12 if b % 4 == 3 else 0), 92); s.note('syn', bar * 4 + t + b + 0.5, 0.4, root + (12 if b % 2 else 0), 74)
            s.note('low', bar * 4 + t, 0.9, root, 100); s.note('low', bar * 4 + t + 2.5, 0.4, root + 1, 84); s.note('low', bar * 4 + t + 3, 0.7, root, 92); s.note('tim', bar * 4 + t, 0.8, root, 96)
            hi = 79 + (r + k[2] - 79) % 12
            for b in range(int(d) * 2): s.note('hi', bar * 4 + t + b / 2, 0.45, hi + (1 if b % 2 else 0), 66 + (b % 4 == 0) * 14)
        s.beat(bar, n, 2, snare='..63..64..63.464', tomh='4..4..4.4..4..4.'); s.beat(bar + n - 1, 1, 1, tomh='7.7.....', toml='....8.8.')
    return s
HA = "r:.5 Bb4:.5 C5:.5 D5:.5 Eb5:1.5 D5:.5 | C5:1 Bb4:.5 G4:1.5 r:1 | r:.5 Ab4:.5 Bb4:.5 C5:.5 D5:1.5 C5:.5 | Bb4:1 Ab4:.5 F4:1.5 r:1 | r:.5 D5:.5 F5:.5 D5:.5 Bb4:1 D5:1 | E5:1 D5:.5 Db5:.5 C5:1.5 r:.5 | Ab5:1 G5:.5 F5:.5 Eb5:.5 C5:.5 Ab4:1 |"; HB = "C5:1.5 Eb5:.5 G5:2 | B4:1.5 Eb5:.5 F5:2 | D5:1.5 F5:.5 Bb5:1 A5:.5 F5:.5 | E5:2 r:.5 Bb4:.5 C5:.5 E5:.5 | Ab5:1.5 G5:.5 F5:1 Eb5:1 | D5:1 B4:1 G4:1 F5:1 | Eb5:1.5 D5:.5 C5:1 Bb4:1 | Ab4:1 C5:.5 D5:1.5 r:1"
def hideout():
    s = Song('hideout', 88, 32, swing=0.54, unit=0.5, room=0.9, seed=21, loud=-18.5); ca = 'Ebmaj7 | Cm7 | Fm7 | Bb7 | Gm7 | C7 | Fm7 | Bb7'; cb = 'Abmaj7 | Abm6 | Gm7 | C7 | Fm7 | G7 | Cm7 | Bb9'; s.part('fl', 73, -20.5, 0.1, 0.3); s.part('vib', 11, -21, -0.25, 0.3); s.part('ep', 4, -22, 0.2, 0.15, hi=4200); s.part('gtr', 24, -23, -0.4, 0.12); s.part('bass', 32, -19, 0, 0.03, hi=2400); s.part('acc', 21, -24, 0.3, 0.3); s.part('str', 49, -30, 0, 0.4)
    for bar, ch in ((0, ca), (8, ca), (16, cb), (24, ca)):
        c = chords(ch); pv = pw = None
        for t, d, r, k in c:
            q = bar * 4 + t; root = 31 + (r - 31) % 12; five = root + k[2] - (12 if root + k[2] > 43 else 0); pv = voice(pv, r, k, 53, 3); pw = voice(pw, r, k, 57, 4)
            for b, n, v in ((0, root, 92), (1.5, root, 70), (2, five, 86), (3.5, five, 68)): s.note('bass', q + b, 1.35 if b in (0, 2) else 0.4, n, v)
            for b in (0, 1, 1.5, 2.5, 3.5) if int(t / 4) % 2 == 0 else (0.5, 1.5, 2, 3): [s.note('gtr', q + b, 0.4, n, 66 + (b in (1.5, 2.5)) * 12) for n in pv]
            for b, d2 in ((0.5, 1.2), (2.5, 1.3)): [s.note('ep', q + b, d2, n, 60) for n in pw]
        s.pad('str', bar, c, 60, 46)
    s.play('fl', 0, HA + "Bb4:1.5 C5:.5 D5:1 r:1"); s.play('vib', 8, HA + "Bb4:1.5 C5:.5 D5:1 r:1", 12); s.play('fl', 9, "r:2.5 G5:.5 F5:.5 D5:.5 | r:4 | r:2.5 F5:.5 Eb5:.5 D5:.5 | r:8 | r:4 | r:1 Bb5:.5 Ab5:.5 F5:.5 D5:.5 Bb4:1", 0, -14); s.play('acc', 16, HB); s.play('vib', 16, "r:2.5 G5:.5 C6:.5 Eb6:.5 | r:2.5 Eb5:.5 Ab5:.5 B5:.5 | r:4 | r:1 E5:.333 G5 Bb5 C6:2 | r:4 | r:1 B5:.333 D6 F6 G6:2 | r:4 | r:4", 0, -8); s.play('fl', 24, HA + "Bb4:1.5 C5:.5 D5:2"); s.solo('vib', 24, chords(ca), 70, 91, 58, 0.55, 0.5)
    s.beat(0, 32, 1, brush='2.4.2.632.4.2.62', rim='x..5..5...5..5..', thud='7.....4.7.....4.'); s.beat(16, 8, 1, shake='3252325232523252'); s.beat(0, 32, 4, swish='4...............'); return s
def plan():
    s = Song('plan', 108, 24, swing=0.55, unit=0.5, room=0.7, seed=31, loud=-18); c = chords('Dm7 | Dm7 | Dm7 | Dm7 | Gm7 | Gm7 | Dm7 | A7#9'); s.part('bass', 32, -17.5, 0, 0.03, hi=2600); s.part('mut', 28, -23, -0.4, 0.1); s.part('vib', 11, -21, 0.3, 0.3); s.part('fl', 73, -21, -0.1, 0.25); s.part('ep', 4, -23, 0.35, 0.15); s.part('cl', 71, -22, 0.1, 0.2); s.part('str', 48, -29, 0, 0.35)
    B = "D2:.75 D2:.25' r:.5 F2:.5 G2:.5 G#2:.5 A2:.5 C3:.5"; B2 = "D3:.5' r:.25 C3:.25 A2:.5 G2:.5 F2:.5 D2:.5' C2:.5 C#2:.5"; G = "G2:.75 G2:.25' r:.5 Bb2:.5 C3:.5 C#3:.5 D3:.5 F2:.5"; Q = "A2:.75 A2:.25' r:.5 C#3:.5 E3:.5 G3:.5 F#2:.5 E2:.5"
    for b in (0, 8, 16): s.play('bass', b, ' | '.join((B, B2, B, B2, G, G, B, Q))); s.stab('ep', b, c, '..x...o.', 58, 70, 4, 0.4); s.pad('str', b, c, 62, 46)
    for b in range(24): r = [0, 0, 0, 0, 5, 5, 0, 7][b % 8]; [s.note('mut', b * 4 + i / 4, 0.12, 62 + r + n - (12 if r == 7 else 0), 70 + (i % 4 == 0) * 14) for i, n in ((0, 0), (1, 0), (3, 3), (4, 5), (6, 0), (7, 3), (10, 7), (11, 5), (13, 3), (14, 0))]
    M = "r:1 D5:.5' F5:.5' r:.5 A5:.5! G5:.5 F5:.5 | D5:2 r:2 | r:1 D5:.5' F5:.5' r:.5 A5:.5! C6:.5 A5:.5 | G5:.5 F5:.5 D5:1 r:2 | r:1 G5:.5' Bb5:.5' r:.5 D6:.5! C6:.5 Bb5:.5 | G5:1.5 F5:.5 D5:2 | F5:.5 E5:.5 Eb5:.5 D5:.5 r:2 | C#5:.5' r:.5 G5:.5' r:.5 C6:1 r:1"; s.play('fl', 0, M); s.solo('vib', 8, c, 69, 89, 74, 0.3, 0.5, 0.1); s.play('cl', 16, M, -12); s.play('vib', 16, M, 0, -10); s.play('fl', 17, "r:2 A5:.25 C6:.25 D6:.5' r:1 | r:4 | r:2 D6:.25 C6:.25 A5:.5' r:1 | r:4 | r:2 D6:.5 Bb5:.5 G5:1", 0, -8)
    s.beat(0, 24, 1, snap='....x.......x...', hat='4.2.5.2.4.2.5.23', thud='8......5..7.....'); s.beat(8, 16, 1, shake='2141214121412141', rim='..4...4....4....'); s.beat(16, 8, 1, kick='7......4..6.....'); return s
def _stealth(): s = Song('stealth', 92, 32, swing=0.6, room=1.5, seed=41, loud=-19.5); s.form = [(0, chords(CA + 'G7')), (8, chords(CA + 'Cm6')), (16, chords('Abmaj7 | Abmaj7 | G7 | G7 | Fm6 | Fm6 | Dm7b5 | G7b9')), (24, chords(CA + 'Dm7b5 G7'))]; return s
def stealth():
    s = _stealth(); s.part('piz', 45, -20, -0.15, 0.3); s.part('cb', 32, -19, 0, 0.1, hi=1800); s.part('bsn', 70, -20.5, 0.2, 0.25); s.part('cel', 8, -23, 0.35, 0.4); s.part('trm', 44, -31, 0, 0.5); s.part('cl', 71, -22, -0.25, 0.3); s.part('vib', 11, -24, -0.35, 0.4)
    for bar, c in s.form:
        for t, d, r, k in c:
            root = 33 + (r - 33) % 12; q = bar * 4 + t
            for b, n, v in ((0, root, 90), (1.5, root + k[2] - (12 if root > 38 else 0), 62), (2, root + k[1], 74), (3, root + k[2], 70)) if d >= 4 else ((0, root, 88),): s.note('cb', q + b, 0.45, n, v)
        s.pad('trm', bar, c, 60, 44)
    s.play('piz', 0, A1 + E1); s.play('bsn', 8, A1 + E2, -12); s.play('piz', 8, "r:2 G5:.5' C6:.5' Eb6:.5' r:.5 | r:4 | r:2 Ab5:.5' C6:.5' F6:.5' r:.5 | r:4 | r:2 F5:.5' Ab5:.5' B5:.5' r:.5 | r:4 | r:2 Eb5:.5' G5:.5' C6:.5' r:.5 | r:4", 0, -10)
    s.play('cel', 16, "Eb6:.5 C6:.5 G5:.5 Eb5:.5 r:2 | r:1 G5:.5 C6:.5 Eb6:1 r:1 | D6:.5 B5:.5 G5:.5 F5:.5 r:2 | r:1 F5:.5 B5:.5 D6:1 r:1 | C6:.5 Ab5:.5 F5:.5 D5:.5 r:2 | r:1 D5:.5 Ab5:.5 C6:1 r:1 | F6:.5 D6:.5 C6:.5 Ab5:.5 F5:.5 D5:.5 C5:1 | B5:.5' r:.5 Ab5:.5' r:.5 F5:.5' r:1.5"); s.play('bsn', 16, "C3:1 r:1 Eb3:1 r:1 | G3:1.5 Eb3:.5 C3:1 r:1 | B2:1 r:1 D3:1 r:1 | F3:1.5 D3:.5 B2:1 r:1 | Ab2:1 r:1 C3:1 r:1 | D3:1.5 C3:.5 Ab2:1 r:1 | D3:.5' r:.5 F3:.5' r:.5 Ab3:1 r:1 | G3:.5' r:.5 F3:.5' r:.5 D3:.5' r:1.5")
    s.play('cl', 24, A1 + E2, -12); s.play('piz', 24, A2nd + "r:4 | r:4", 12, -8); s.solo('vib', 24, s.form[3][1], 72, 93, 56, 0.6)
    s.beat(0, 32, 1, snap='..7...7.', swish='4...4...'); s.beat(8, 24, 1, hat='3.2.3.23'); s.beat(16, 16, 1, thud='6.....4.', shake='1212121212121212'); return s
def stealth_x():
    s = _stealth(); s.name = 'stealth_x'; s.abr = 88; s.loud = -17.5; s.part('low', 48, -18.5, -0.2, 0.2); s.part('tim', 47, -19, 0.1, 0.25); s.part('brs', 61, -20, 0.2, 0.3); s.part('trm', 44, -23, 0.1, 0.4); s.part('bas', 33, -18.5, 0, 0.02)
    for bar, c in s.form:
        for t, d, r, k in c:
            root = 36 + (r - 36) % 12; q = bar * 4 + t
            for i in range(int(d * 4)): n = [0, 0, 12, 0, 1, 0, 12, 0][i % 8]; s.note('low', q + i / 4, 0.16, root + n, 76 + (i % 4 == 0) * 20)
            for i in range(int(d * 2)): s.note('bas', q + i / 2, 0.38, root - 12 if root > 40 else root, 90 if i % 2 == 0 else 72)
            for b in (0, 1.5, 2, 3.5): 
                if b < d: s.note('tim', q + b, 0.5, root, 96 if b in (0, 2) else 78)
        s.stab('brs', bar, c, 'x.....o...x.....', 58, 96, 3, 0.35); s.pad('trm', bar, c, 72, 62)
    s.beat(0, 32, 1, kick='x.....5.x...5...', snare='....7.......7..3', hat='5353535353535353'); s.beat(7, 32, 8, crash='.'); return s
W1 = "D5:2 G5:1 | Bb5:2 A5:1 | A5:1 F#5:1 D5:1 | C5:3 | Eb5:2 D5:1 | C5:1 A4:1 F#4:1 | Bb4:1 D5:1 G5:1 | G5:2 r:1 | F5:2 G5:1 | B5:2 D6:1 | C6:1 G5:1 Eb5:1 | C5:3 | D5:1 G5:1 Bb5:1 | A5:1 F#5:1 D5:1 | G5:2 D5:1 | G5:1' r:2"; W2 = "F5:1 D5:1 F5:1 | Bb5:2 A5:1 | G5:1 Eb5:1 G5:1 | C6:2 A5:1 | F5:1 A5:1 C6:1 | Eb6:2 C6:1 | D6:3 | D6:1 C6:1 Bb5:1 | G5:2 Bb5:1 | G5:1 Bb5:1 Db6:1 | D6:2 Bb5:1 | B5:1 D6:1 F6:1 | E6:2 C6:1 | A5:1 C6:1 Eb6:1 | D6:1 Bb5:1 F5:1 | F#5:1 A5:1 C6:1"
WA = 'Gm | Gm | D7 | D7 | D7 | D7 | Gm | Gm | G7 | G7 | Cm | Cm | Gm | D7 | Gm | D7'; WB = 'Bb | Bb | F7 | F7 | F7 | F7 | Bb | Bb7 | Eb | Edim7 | Bb | G7 | C7 | F7 | Bb | D7'
def _ball(): s = Song('ball', 176, 64, 3, room=1.9, seed=51, loud=-18); s.form = [(0, chords(WA, 3)), (16, chords(WA, 3)), (32, chords(WB, 3)), (48, chords(WA, 3))]; return s
def ball():
    s = _ball(); s.part('vio', 40, -19, -0.25, 0.3); s.part('vns', 48, -20, -0.2, 0.35); s.part('cl', 71, -22, 0.15, 0.3); s.part('fl', 73, -21.5, 0.25, 0.3); s.part('hn', 60, -24, 0.3, 0.4); s.part('vc', 42, -22, 0.35, 0.3); s.part('piz', 45, -23.5, 0.2, 0.25); s.part('cb', 32, -21, 0.05, 0.12); s.part('harp', 46, -24, -0.4, 0.35); s.part('tri', 9, -29, 0.4, 0.3); s.part('tim', 47, -24, 0, 0.35)
    for bar, c in s.form:
        pv = None
        for t, d, r, k in c:
            q = bar * 3 + t; root = 33 + (r - 33) % 12; pv = voice(pv, r, k, 57, 3); s.note('cb', q, 0.85, root + (0 if int(t / 3) % 2 == 0 else k[2] - (12 if root > 38 else 0)), 90)
            for b in (1, 2): [s.note('piz' if bar != 32 else 'harp', q + b, 0.4, n, 72 - b * 4) for n in pv]
            if int(t / 3) % 4 == 3: [s.note('harp', q + i / 3, 0.6, [root + 24 + x for x in (*k[:3], 12, 12 + k[1], 12 + k[2], 24, 24 + k[1], 24 + k[2])][i], 62 + i * 2) for i in range(9)]
        s.pad('hn', bar, c, 53, 58)
    s.play('vio', 0, W1); s.play('cl', 0, "Bb4:2 D5:1 | G5:2 F#5:1 | F#5:1 D5:1 A4:1 | A4:3 | A4:2 Bb4:1 | A4:1 F#4:1 D4:1 | G4:1 Bb4:1 D5:1 | D5:2 r:1 | D5:2 D5:1 | G5:2 G5:1 | G5:1 Eb5:1 C5:1 | G4:3 | Bb4:1 D5:1 G5:1 | F#5:1 C5:1 A4:1 | Bb4:2 Bb4:1 | Bb4:1' r:2"); s.play('fl', 16, W1, 12, -4); s.play('vns', 16, W1); s.play('vc', 16, "G3:3 | D3:3 | F#3:3 | A3:3 | C4:3 | A3:3 | G3:2 A3:1 | Bb3:2 G3:1 | B3:3 | D4:2 F4:1 | Eb4:3 | G3:3 | D4:3 | C4:3 | Bb3:2 A3:1 | G3:1 r:2"); s.play('vns', 32, W2); s.play('vio', 32, W2, 0, 4); s.play('vc', 32, "D4:3 | F4:2 D4:1 | Eb4:3 | A3:3 | C4:3 | A3:2 C4:1 | Bb3:3 | Ab3:3 | Bb3:3 | Bb3:3 | F4:3 | D4:3 | E4:3 | C4:3 | Bb3:3 | A3:3"); s.play('fl', 34, "r:1 G6:.5 F6:.5 Eb6:.5 D6:.5 | C6:1 r:2 | r:3 | r:1 A6:.5 G6:.5 F6:.5 Eb6:.5 | D6:1 r:2", 0, -8); s.play('vns', 48, W1, 0, 8); s.play('vio', 48, W1, 12); s.play('fl', 48, "r:1 G6:.5 A6:.5 Bb6:.5 A6:.5 | G6:1 r:2 | r:1 F#6:.5 G6:.5 A6:.5 G6:.5 | F#6:1 r:2 | r:1 C6:.5 D6:.5 Eb6:.5 D6:.5 | C6:1 r:2 | r:1 G5:.5 A5:.5 Bb5:.5 D6:.5 | G6:1 r:2 | r:3 | r:1 G6:.5 F6:.5 D6:.5 B5:.5 | C6:1 r:2 | r:1 G5:.5 C6:.5 Eb6:.5 G6:.5", 0, -6); s.play('cl', 48, W1, -12)
    for b in range(0, 64, 2): s.note('tri', b * 3 + 0, 1, 91, 60)
    for b in (14, 15, 30, 31, 46, 47, 62, 63): r = 43 if b % 2 == 0 and b != 46 else 38; [s.note('tim', b * 3 + i, 0.8, r, 84) for i in range(3 if b % 2 else 1)]
    s.beat(48, 16, 1, brush='.44'); return s
def ball_x():
    s = _ball(); s.name = 'ball_x'; s.abr = 88; s.part('low', 48, -19, -0.2, 0.25); s.part('tim', 47, -19, 0.1, 0.3); s.part('trm', 44, -23, 0, 0.4); s.part('brs', 61, -20.5, 0.25, 0.3)
    for bar, c in s.form:
        for t, d, r, k in c:
            root = 36 + (r - 36) % 12; q = bar * 3 + t
            for i in range(6): s.note('low', q + i / 2, 0.3, root + (0, 0, 12, 0, 12, 0)[i], 98 if i == 0 else 76)
            s.note('tim', q, 0.6, root, 100); s.note('tim', q + 2, 0.4, root, 74); s.note('tim', q + 2.5, 0.4, root, 80)
        s.stab('brs', bar, c, 'x..x..', 58, 92, 3, 0.4); s.pad('trm', bar, c, 74, 62)
    s.beat(0, 64, 1, snare='5.3.63', kick='x.....', hat='.4.4.4'); return s
TA = "E4:.5 E4:.5 G4:.5 E4:.5 B4:.5! A4:.5 G4:.5 F#4:.5 | E4:1' G4:.5 E4:.5 C#5:.5! B4:.5 G4:1 | A4:.5 A4:.5 C5:.5 A4:.5 E5:.5! D5:.5 C5:.5 B4:.5 | A4:1' B4:.5 G4:.5 E4:2 | E5:.5 E5:.5 D5:.5 C5:.5 Bb4:.5! C5:.5 G4:1 | F#4:.5 A4:.5 B4:.5 D#5:.5 F#5:1! D#5:1 | E5:.5 D5:.5 B4:.5 G4:.5 A#4:.5 B4:.5 G4:.5 E4:.5 | F#4:.5' r:.5 B3:.5' r:.5 D#4:.5 F#4:.5 A4:.5 B4:.5"; TB = "B4:1.5 D5:.5 G5:2! | F#5:1.5 E5:.5 D5:2 | C5:1.5 E5:.5 A5:1.5! G5:.5 | F#5:1 D#5:1 B4:2 | B4:1.5 D5:.5 G5:1 B5:1! | A5:1.5 F#5:.5 D5:2 | C5:.5 E5:.5 G5:.5 Bb5:.5! A5:.5 G5:.5 E5:.5 C5:.5 | B4:.5 D#5:.5 F#5:.5 A5:.5 C6:.5! A5:.5 F#5:.5 D#5:.5"
def _train(): a = 'Em6 | Em6 | Am6 | Em6 | C7 | B7 | Em6 | B7'; s = Song('train', 152, 40, swing=0.53, room=0.8, seed=61, loud=-16.5); s.form = [(0, chords(a)), (8, chords(a)), (16, chords('G6 | D7 | Am6 | B7 | G6 | D7 | C7 | B7b9')), (24, chords(a)), (32, chords('Em6 | Em6 | Em6 | Em6 | Am6 | Am6 | C7 | B7'))]; return s
def train():
    s = _train(); s.part('tw', 27, -19.5, -0.2, 0.22, 0.15); s.part('gtr', 25, -23.5, 0.4, 0.06, 0.2, 200); s.part('bass', 32, -18, 0, 0.02, 0.2, None, 3000); s.part('hrm', 22, -22, 0.2, 0.25); s.part('vio', 40, -19.5, -0.05, 0.22); s.part('cl', 71, -21, 0.25, 0.2); s.part('acc', 21, -25, -0.35, 0.2); s.part('pno', 3, -24, 0.3, 0.1)
    for bar, c in s.form: s.pompe('gtr', bar, c, 72); (s.walk if bar in (16, 32) else s.two)('bass', bar, c, 28); s.pad('acc', bar, c, 57, 54)
    s.play('tw', 0, TA); s.play('tw', 8, TA); s.play('cl', 8, TA, 12, -8); s.play('vio', 16, TB); s.play('hrm', 16, "G4+B4:4 | F#4+A4:4 | E4+C5:4 | F#4+A4:4 | G4+B4:4 | F#4+D5:4 | E4+G4:4 | F#4+A4:4"); s.play('vio', 24, TA, 12); s.play('tw', 24, TA, 0, -4); s.solo('pno', 32, s.form[4][1], 64, 88, 84, 0.12, 0.5, 0.1); s.play('hrm', 32, "r:2 B4:.5 D5:.5 E5:1 | r:4 | r:2 E5:.5 D5:.5 B4:1 | r:4 | r:2 C5:.5 D5:.5 E5:1 | r:4 | r:4 | r:4")
    s.beat(0, 40, 1, brush='4353435343534353', thud='8...5...8...5.3.', shake='2.3.2.3.2.3.2.3.'); s.beat(8, 24, 1, snare='..2.5.2...2.5.23', hat='..4...4...4...4.'); s.beat(32, 8, 1, rim='x..5..x...5.x...', kick='7...7...7...7...'); s.beat(39, 1, 1, snare='2323343445566788'); s.beat(16, 1, 1, crash='6'); s.beat(24, 1, 1, crash='5'); return s
def train_x():
    s = _train(); s.name = 'train_x'; s.abr = 88; s.part('low', 57, -19, 0.2, 0.12); s.part('brs', 61, -19, -0.2, 0.2); s.part('dst', 29, -23, 0.3, 0.1, 0, 110, 3800); s.part('hi', 48, -22, 0, 0.3)
    for bar, c in s.form:
        for t, d, r, k in c:
            root = 28 + (r - 28) % 12; q = bar * 4 + t
            for i in range(int(d * 2)): s.note('dst', q + i / 2, 0.3, root + 12 + (7 if i % 8 == 7 else 0), 96 if i % 2 == 0 else 72); s.note('dst', q + i / 2, 0.3, root + 19, 70)
            s.note('low', q, 0.8, root + 12, 100); s.note('low', q + 1.5, 0.4, root + 12, 84); s.note('low', q + 3, 0.8, root + 13, 90); hi = 76 + (r + k[1] - 76) % 12; [s.note('hi', q + i / 2, 0.4, hi + (i % 2), 70) for i in range(int(d * 2))]
        s.stab('brs', bar, c, '..x...x...o.x...', 58, 100)
    s.beat(0, 40, 1, kick='x...x...x...x...', snare='....8..3....8.34', open='..5...5...5...5.', tomh='.....4.......4..'); return s
def chase():
    s = Song('chase', 176, 48, swing=0.58, room=0.7, seed=71, loud=-15); up = lambda t: t; ca, cb = CA + 'G7', CB; dA = 'Dm6 | Dm6 | Gm6 | Gm6 | A7b9 | A7 | Dm6 | G7'; cc = 'Cm6 | Cm6 | Eb7 | D7 | Cm6 | Cm6 | Ab7 | G7'; s.part('brs', 61, -17.5, 0.15, 0.15, 0.2); s.part('tpt', 56, -18, -0.15, 0.16, 0.2); s.part('sax', 66, -20, 0.3, 0.12, 0.2); s.part('vio', 40, -19.5, -0.3, 0.2, 0.2); s.part('cl', 71, -20.5, 0.35, 0.2, 0.2); s.part('bass', 33, -16.5, 0, 0.02, 0.35, None, 3600); s.part('gtr', 25, -22.5, -0.45, 0.06, 0.3, 200); s.part('pno', 0, -21, 0.35, 0.1, 0.25); s.part('tbn', 57, -20, 0.05, 0.12, 0.2)
    for bar, c in ((0, ca), (8, CA + 'Cm6'), (16, cb), (24, cc), (32, cc), (40, dA)):
        c = chords(c); s.pompe('gtr', bar, c, 78); (s.bounce if bar in (24, 32) else s.walk)('bass', bar, c, 33, 96)
        if bar in (8, 24, 32, 40): s.stride('pno', bar, c, 84)
        s.stab('tbn', bar, c, '...x...o' if bar != 24 else 'x..x..x.', 50, 90, 3, 0.3)
    s.play('tpt', 0, A1 + E1, 0, 10); s.play('sax', 0, A1 + E1, -12); s.play('brs', 8, A1 + E2, 0, 8); s.play('vio', 8, "r:4 | r:1 G5:.5 A5:.5 B5:.5 C6:.5 D6:.5 Eb6:.5 | r:4 | r:1 C5:.5 D5:.5 E5:.5 F5:.5 G5:.5 Ab5:.5 | r:4 | r:4 | r:4 | G5:.5 Ab5:.5 A5:.5 Bb5:.5 B5:.5 C6:.5 D6:.5 Eb6:.5", 0, 4); s.play('vio', 16, BR, 0, 8); s.play('cl', 16, BR, 12, -6); s.play('tpt', 16, "r:2 Ab4:.5' Ab4:.5' r:1 | r:2 F4:.5' F4:.5' r:1 | r:2 G4:.5' G4:.5' r:1 | r:2 Eb4:.5' Eb4:.5' r:1 | r:2 F4:.5' F4:.5' r:1 | r:2 D4:.5' D4:.5' r:1 | r:2 Eb4:.5' Eb4:.5' r:1 | G4:.5' B4:.5' D5:.5' F5:.5' G5:1!' r:1")
    X = "C5:.5' C5:.5' r:.5 Eb5:.5! r:.5 F#5:.5 F5:.5 Eb5:.5 | C5:.5' r:.5 A4:.5' r:.5 C5:1! r:1 | Eb5:.5' Eb5:.5' r:.5 G5:.5! r:.5 Bb5:.5 A5:.5 G5:.5 | F#5:.5' r:.5 D5:.5' r:.5 A4:1! r:1 | C5:.5' C5:.5' r:.5 Eb5:.5! r:.5 F#5:.5 F5:.5 Eb5:.5 | C5:.5' r:.5 Eb5:.5' r:.5 G5:1! r:1 | Ab5:.5 G5:.5 Gb5:.5 Eb5:.5 C5:.5 Bb4:.5 Ab4:.5 Gb4:.5 | F4:.5 G4:.5 B4:.5 D5:.5 F5:.5 D5:.5 G5:1!'"; s.play('brs', 24, X, 0, 8); s.play('sax', 24, X, -12, 4); s.solo('cl', 32, chords(cc), 67, 94, 92, 0.08, 0.5, 0.2); s.play('brs', 32, "C4+Eb4+G4:.5' r:3.5 | r:2 C5:.5' C5:.5' r:1 | Eb4+G4+Bb4:.5' r:3.5 | r:2 A4:.5' A4:.5' r:1 | C4+Eb4+G4:.5' r:3.5 | r:2 G4:.5' G4:.5' r:1 | Ab4:.5' r:.5 C5:.5' r:.5 Eb5:.5' r:.5 Gb5:1!' | F5:.5 D5:.5 B4:.5 G4:.5 F5:1!' r:1", 0, 4)
    s.play('tpt', 40, A1 + "C5:.5 Eb5:.5 G5:1! F#5:.5 G5:.5 r:1 | r:4", 2, 10); s.play('brs', 40, A1 + "C5:1 Eb5:1 G5:2 | r:4", 2 - 12, 4); s.play('vio', 40, "A5:.5 D6:.5 A5:.5 F5:.5 A5:.5 D6:.5 F6:.5 D6:.5 | B5:.5 A5:.5 F5:.5 D5:.5 F5:1 r:1 | G5:.5 Bb5:.5 D6:.5 G6:.5 F6:.5 D6:.5 Bb5:.5 G5:.5 | E5:.5 G5:.5 Bb5:.5 D6:.5 r:2 | A5:.5 C#6:.5 E6:.5 G6:.5 F6:.5 E6:.5 C#6:.5 A5:.5 | Bb5:.5 A5:.5 G5:.5 E5:.5 C#5:.5 E5:.5 G5:.5 A5:.5 | D6:.5 A5:.5 F5:.5 D5:.5 F5:1 r:1 | G5:.5 B5:.5 D6:.5 F6:.5 D6:.5 B5:.5 G5:.5 F5:.5"); s.play('sax', 47, "G4:.5 F4:.5 D4:.5 B3:.5 G3:1!' r:1")
    s.beat(0, 48, 1, kick='x...x...x...x...', snare='....8......28...', hat='5.3.5.3.5.3.5.3.'); s.beat(16, 8, 1, open='..6...6...6...6.'); s.beat(24, 16, 1, open='..5...5...5...5.', shake='2222222222222222'); s.beat(24, 8, 1, tomh='....5.....5.....', toml='......5.....6...'); s.duck(0, 48, 1)
    for b in (0, 8, 16, 24, 32, 40): s.beat(b, 1, 1, crash='6...............')
    for b in (7, 15, 23, 31, 39, 47): s.beat(b, 1, 1, snare='........4.5.6.78', tomh='........6.6.....', toml='............7.7.')
    return s
ALL = dict(title=title, street=street, street_x=street_x, hideout=hideout, plan=plan, stealth=stealth, stealth_x=stealth_x, ball=ball, ball_x=ball_x, train=train, train_x=train_x, chase=chase)
def check(n):
    """Lists long or accented melody notes that rub against the harmony."""
    s = ALL[n](); H = sorted(s.harm + [(b * s.bpb + t, d, r, k) for b, c in getattr(s, 'form', []) for t, d, r, k in c]); out = []
    for p, b0, ev, up in s.lines:
        for t, d, ns, v in ev:
            if d < 0.8 and v < 100: continue
            q = b0 + t; h = [x for x in H if x[0] <= q + 0.26 < x[0] + x[1]]
            if h: _, _, r, k = h[-1]; bad = [x + up for x in ns if (x + up - r) % 12 not in {i % 12 for i in k} and any((x + up - r - i) % 12 == 1 for i in k)]; out += [f'{p}@{int(q // s.bpb) + 1}.{q % s.bpb + 1:g}:{x} over {r}{k}' for x in bad]
    return f'{n}: ' + ('; '.join(out) or 'clean')
def go(n): return ALL[n]().save()
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); names = [a for a in sys.argv[1:] if a != 'check'] or list(ALL)
    if 'check' in sys.argv: print('\n'.join(check(n) for n in names)); sys.exit()
    with ProcessPoolExecutor(4) as ex:
        f = os.path.join(OUT, '..', '..', 'src', 'audio', 'tracks.json'); T = json.load(open(f)) if os.path.exists(f) else {}
        for line, n, L in ex.map(go, names): print(line, flush=True); T[n] = round(int(L * SR) / SR, 6)
        json.dump(T, open(f, 'w'), separators=(',', ':'))
