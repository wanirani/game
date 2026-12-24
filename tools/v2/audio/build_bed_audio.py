#!/usr/bin/env python3
"""The sound of the places (AMBIENCE, 2026-12-23): loops and rare single sounds of the 3D edition -> assets/v2/audio/bed/ + its index.json,
and the few new step layers -> assets/v2/audio/ (merged into the index there). Everything is computed from formulas here: no recording, no download.

  python3 tools/v2/audio/build_bed_audio.py [--only wind_roofs,mug] [--wav DIR]        (docs/v2/SOUND_FEEL.md 20)

LOOPS are periodic by construction: every noise is shaped in the frequency domain over exactly one loop length (so it wraps), every slow movement
is a whole number of cycles, every grain is added modulo the length, the echo is a circular convolution. The file holds PRE seconds of the loop's
end before it and POST seconds of its beginning after it: the player loops [PRE, PRE + len], and an AAC decoder's delay moves both points alike.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_feel_audio as F  # noqa: E402

B, SR, TAU = F.B, F.SR, F.TAU
RATE = 24000                  # what the files are written at - the rate they are decoded at (ambience.js)
PRE, POST = 0.15, 0.3
OUT = F.ROOT / 'assets' / 'v2' / 'audio' / 'bed'
tt, bp, lp, hp = F.tt, F.bp, F.lp, F.hp


# ───────────────────────────── periodic tools ─────────────────────────────
def shaped(r, n, H):
    """n samples of noise whose spectrum is H(f): periodic in n, rms 1"""
    f = np.fft.rfftfreq(n, 1 / SR)
    X = np.fft.rfft(r.standard_normal(n)) * H(np.maximum(f, 1.0))
    y = np.fft.irfft(X, n)
    return y / (np.sqrt(np.mean(y * y)) + 1e-12)


def band(lo, hi, sl=2.0):
    """a soft band: slopes of 6*sl dB an octave on both sides"""
    return lambda f: 1 / (1 + (lo / f) ** (2 * sl)) ** 0.5 / (1 + (f / hi) ** (2 * sl)) ** 0.5


def slow(r, n, k, depth=1.0):
    """a slow periodic curve 0..1: the sum of the first k whole cycles with random phases"""
    x = np.arange(n) / n
    y = np.zeros(n)
    for c in range(1, k + 1):
        y += np.sin(TAU * (c * x + r.random())) / c ** 0.55
    y = (y - y.min()) / (y.max() - y.min())
    return 1 - depth + depth * y


def shelf(y, fc, db):
    """lift (or lower) everything above fc by db, softly (circular: a loop stays a loop)"""
    f = np.fft.rfftfreq(len(y), 1 / SR)
    return np.fft.irfft(np.fft.rfft(y) * 10 ** (db / 20 / (1 + (fc / np.maximum(f, 1)) ** 3)), len(y))


def cyc(n, k, ph=0.0):
    return np.sin(TAU * (k * np.arange(n) / n + ph))


def add(y, s, at):
    """add a grain at second `at`, wrapping round the loop"""
    n = len(y)
    i = int(at * SR) % n
    while len(s):
        m = min(len(s), n - i)
        y[i:i + m] += s[:m]
        s = s[m:]
        i = 0


def room(y, r, sec, damp=2500.0, wet=0.5, pre=0.02, wrap=True):
    """a long echo: exponentially dying noise, darker as it dies; wrap = circular (loops)"""
    m = int(sec * SR)
    t = np.arange(m) / SR
    h = lp(r.standard_normal(m), damp, 1) * np.exp(-t * 6.9 / sec)
    h += 0.6 * lp(r.standard_normal(m), damp * 0.35, 1) * np.exp(-t * 4.6 / sec)
    h[:int(pre * SR)] = 0
    h /= np.sqrt(np.sum(h * h)) + 1e-12
    n = len(y) if wrap else len(y) + m
    if wrap and m > n:
        h = sum((np.pad(h[k:k + n], (0, n - len(h[k:k + n]))) for k in range(0, m, n)))
    e = np.fft.irfft(np.fft.rfft(y, n) * np.fft.rfft(h, n), n)
    d = y if wrap else np.pad(y, (0, m))
    return (1 - wet) * d + wet * e


def crackle(y, r, count, lo=900, hi=7000, g=1.0, tau=(0.0006, 0.004)):
    n = len(y)
    for _ in range(count):
        tu = tau[0] + r.random() ** 2 * (tau[1] - tau[0])
        t = tt(tu * 7)
        if len(t) < 8:
            continue
        f = lo * (hi / lo) ** r.random()
        s = (r.standard_normal(len(t)) * 0.6 + np.sin(TAU * f * t + r.random() * 6)) * np.exp(-t / tu)
        add(y, g * (0.15 + 0.85 * r.random() ** 3) * s, r.random() * n / SR)


# ───────────────────────────── voices ─────────────────────────────
VOW = {'a': (730, 1150, 2600), 'o': (480, 820, 2500), 'u': (330, 720, 2300), 'e': (490, 1650, 2500), 'i': (310, 2050, 2900), 'm': (260, 1000, 2100)}


def glottal(f, r, breath=0.12):
    """a throat: falling harmonics (summed, so nothing folds back) + breath. f = the pitch curve"""
    ph = np.cumsum(f) / SR * TAU
    top = max(1, int(min(4200, SR / 2.2) / float(np.max(f))))
    y = np.zeros(len(f))
    for k in range(1, top + 1):
        y += np.sin(k * ph + 0.3 * k) / k ** 1.25
    return y + breath * r.standard_normal(len(f))


def mouth(x, v, up=1.0):
    y = np.zeros(len(x))
    for f0, q, a in zip(VOW[v], (6, 8, 9), (1.0, 0.62, 0.22)):
        f0 *= up
        y += a * bp(x, f0 * (1 - 0.5 / q), f0 * (1 + 0.5 / q), 1)
    return y


def talk(r, dur, f0, up):
    """a stretch of talk nobody can follow: syllables with a falling line"""
    y = np.zeros(int(dur * SR) + SR // 4)
    at = 0.0
    lift = 1.0
    while at < dur - 0.2:
        d = 0.09 + 0.13 * r.random()
        t = tt(d)
        f = f0 * lift * (1.08 - 0.16 * t / d + 0.05 * np.sin(TAU * 3 * t + r.random() * 6))
        s = mouth(glottal(f, r, 0.3), 'aoeuimoa'[int(r.integers(0, 8))], up) * np.sin(np.pi * np.minimum(1, t / d)) ** 0.7
        if r.random() < 0.35:
            c = tt(0.035)
            add(y, 0.25 * bp(r.standard_normal(len(c)), 1500, 4200) * np.exp(-c / 0.01), at)
        add(y, s * (0.6 + 0.5 * r.random()), at + 0.01)
        at += d * (0.92 + 0.25 * r.random())
        lift = 0.86 + 0.32 * r.random() if r.random() < 0.25 else lift * (0.985 + 0.02 * r.random())
        if r.random() < 0.12:
            at += 0.16 + 0.3 * r.random()
    return y


def laugh(r, f0, up, n=6):
    y = np.zeros(int((0.2 + n * 0.19) * SR))
    at = 0.0
    for i in range(n):
        d = 0.13 - 0.004 * i
        t = tt(d)
        f = f0 * (1.32 - 0.075 * i) * (1.05 - 0.2 * t / d)
        s = mouth(glottal(f, r, 0.5), 'a' if i % 3 else 'e', up) * np.minimum(1, t / 0.018) * np.exp(-t / 0.055)
        c = tt(0.07)
        s[:len(c)] += 0.3 * bp(r.standard_normal(len(c)), 700, 2600)[:len(s)] * np.exp(-c / 0.02) * 0.5
        add(y, s * (1 - 0.09 * i), at)
        at += 0.155 + 0.02 * r.random()
    return y


# ───────────────────────────── loops ─────────────────────────────
def wind(name, dur, body=(180, 620), howl=((410, 9), (640, 12)), howl_g=0.5, air=0.12, k=4, deep=0.35):
    """wind: a body of low-mid noise that swells, gusts that sing in narrow bands, a little air on top (kept under 3 kHz: no hiss on a phone)"""
    r = F.rng_for(name)
    n = int(dur * SR)
    g = slow(r, n, k, 0.72)
    y = shaped(r, n, band(*body, 1.5)) * g
    y += deep * shaped(r, n, band(50, 160, 2)) * slow(r, n, k, 0.6)
    for i, (f, q) in enumerate(howl):
        gust = np.clip(slow(r, n, k + i, 1.0) * g * 1.5 - 0.45, 0, 1)
        y += howl_g * gust * shaped(r, n, band(f * (1 - 0.5 / q), f * (1 + 0.5 / q), 5)) * (0.75 + 0.25 * cyc(n, int(dur * 0.7) + i, r.random()))
    y += air * shaped(r, n, band(900, 2300, 2)) * g ** 1.6
    return y, r, n


def wind_roofs():
    y, r, n = wind('wind_roofs', 12, howl=((330, 9), (520, 12)), howl_g=0.55)
    for f, a in ((55, 0.5), (82.4, 0.42), (110, 0.3), (116.5, 0.2), (220, 0.09), (233, 0.06)):      # the red moon's low hum: a minor ninth that beats slowly
        c = round(f * n / SR)
        y += 0.42 * a * cyc(n, c, r.random()) * (0.7 + 0.3 * cyc(n, 1 + int(f) % 3, r.random()))
    for _ in range(9):                                               # shingles and loose boards ticking in the gusts
        t = tt(0.05)
        add(y, 0.5 * r.random() * np.sin(TAU * (380 + 500 * r.random()) * t) * np.exp(-t / 0.008), r.random() * 12)
    return y


def blaze():
    """a house on fire: a roar that flutters, big and small cracks"""
    r = F.rng_for('blaze')
    n = 7 * SR
    fl = slow(r, n, 46, 0.55) * slow(r, n, 5, 0.4)
    y = shaped(r, n, band(110, 420, 1.3)) * fl + 0.5 * shaped(r, n, band(45, 120, 2)) * slow(r, n, 9, 0.6) + 0.2 * shaped(r, n, band(700, 2400, 1.5)) * fl ** 2
    crackle(y, r, 190, g=1.7)
    crackle(y, r, 16, 260, 900, 2.6, (0.004, 0.018))
    return y


def fire():
    """a brazier, a torch, a forge at rest"""
    r = F.rng_for('fire')
    n = 6 * SR
    fl = slow(r, n, 60, 0.6)
    y = 0.75 * shaped(r, n, band(180, 640, 1.3)) * fl + 0.16 * shaped(r, n, band(900, 2600, 1.5)) * fl ** 2
    crackle(y, r, 62, g=1.5)
    crackle(y, r, 5, 400, 1100, 1.8, (0.003, 0.01))
    return y


def feast():
    """people at tables, nobody's words: twenty voices far apart, a laugh now and then, wood and clay"""
    r = F.rng_for('feast')
    n = 14 * SR
    y = np.zeros(n)
    for i in range(22):
        man = i % 3 != 0
        f0 = (105 + 45 * r.random()) if man else (190 + 60 * r.random())
        g = 0.35 + 0.65 * r.random()
        at = r.random() * 14
        for _ in range(3):
            d = 1.2 + 2.6 * r.random()
            add(y, g * lp(talk(r, d, f0, 1.0 if man else 1.16), 1500 + 1700 * g, 1), at)
            at += d + 1.0 + 2.2 * r.random()
    for at, f0, up in ((2.1, 150, 1.0), (5.4, 250, 1.16), (6.0, 135, 1.0), (9.8, 230, 1.15), (12.2, 160, 1.02)):
        add(y, 1.1 * lp(laugh(r, f0, up, 5 + int(r.integers(0, 3))), 2600, 1), at)
    y = y / (np.sqrt(np.mean(y * y)) + 1e-9)
    for _ in range(11):
        add(y, (0.5 + r.random()) * 1.2 * (mug_hit(r) if r.random() < 0.6 else plate(r)), r.random() * 14)
    y = shelf(room(y, r, 0.9, 2200, 0.3), 800, 12)                    # words' edges come through: without it the feast is a hum behind a wall
    return y / np.sqrt(np.mean(y * y)) + 0.12 * shaped(r, n, band(150, 700, 1.5))


def crickets():
    """a warm night: near and far crickets (kept at 3.4 - 4.3 kHz and soft), leaves that hardly move"""
    r = F.rng_for('crickets')
    n = 9 * SR
    y = np.zeros(n)
    for i in range(7):
        f = 3300 + 950 * r.random()
        near = 0.25 + 0.75 * r.random() ** 2
        reps = int(9 * (0.9 + 0.8 * r.random()))
        ph = r.random() * 9
        for j in range(reps):
            if r.random() < 0.12:
                continue
            for k in range(3):
                t = tt(0.017)
                add(y, near * np.sin(TAU * f * (1 + 0.003 * r.standard_normal()) * t) * np.sin(np.pi * t / 0.017) ** 2, ph + 9 * j / reps + 0.026 * k + 0.004 * r.standard_normal())
    y = 0.55 * y / (np.sqrt(np.mean(y * y)) + 1e-9)
    y = room(y, r, 0.5, 5000, 0.3)
    leaf = slow(r, n, 5, 0.8)
    y += 0.55 * shaped(r, n, band(240, 900, 1.3)) * leaf + 0.2 * shaped(r, n, band(1300, 3000, 1.5)) * leaf ** 2 * slow(r, n, 70, 0.5)
    return y


def wind_grave():
    y, r, n = wind('wind_grave', 13, body=(220, 800), howl=((560, 14), (760, 16), (880, 18)), howl_g=0.5, air=0.2, k=5, deep=0.25)
    for _ in range(16):                                              # dead branches touching
        t = tt(0.09)
        f = 500 + 900 * r.random()
        add(y, 0.55 * r.random() * (np.sin(TAU * f * t) + 0.5 * np.sin(TAU * f * 1.58 * t)) * np.exp(-t / 0.012), r.random() * 13)
    return y


def leaves():
    """leaves over the graves in 1697 (the crickets are laid over it)"""
    r = F.rng_for('leaves')
    n = 10 * SR
    g = slow(r, n, 5, 0.85)
    return shaped(r, n, band(260, 1100, 1.3)) * g + 0.42 * shaped(r, n, band(1500, 3400, 1.5)) * g ** 1.8 * slow(r, n, 110, 0.55) + 0.2 * shaped(r, n, band(60, 180, 2))


def wind_slats():
    y, r, n = wind('wind_slats', 12, body=(160, 520), howl=((294, 16), (440, 18), (588, 22), (740, 22)), howl_g=0.8, air=0.12, k=6, deep=0.5)
    fl = np.maximum(0, cyc(n, 12 * 9)) ** 3 * np.clip(slow(r, n, 5, 1.0) - 0.5, 0, 1)      # a slat that trembles in the gusts
    return y + 1.3 * fl * shaped(r, n, band(300, 1200, 2))


def deep():
    """the ossuary tonight: the breath of the deep - in, out - and a far low chord of the vault"""
    r = F.rng_for('deep')
    n = 16 * SR
    b = np.maximum(0, cyc(n, 3, 0.0)) ** 1.6
    b2 = np.maximum(0, -cyc(n, 3, 0.07)) ** 2.2
    y = b * shaped(r, n, band(170, 520, 1.6)) + 0.7 * b2 * shaped(r, n, band(110, 330, 1.6)) + 0.35 * shaped(r, n, band(60, 200, 2))
    y = room(y, r, 4.5, 900, 0.55)
    for f, a in ((73.4, 0.5), (110, 0.4), (146.8, 0.34), (155.6, 0.2), (220, 0.2), (293.7, 0.08)):
        y += 0.6 * a * cyc(n, round(f * 16), r.random()) * (0.6 + 0.4 * cyc(n, 1 + int(f) % 4, r.random()))
    return y


def sing(r, base, notes, v_up=1.0, breath=0.1, vib=0.011, rate=5.2, glide=0.1):
    """one voice: notes = [(semitones | None, seconds, vowel)]. Pitch slides between the notes, the vibrato opens on the long ones"""
    dur = sum(d for _, d, _ in notes)
    n = int(dur * SR)
    f = np.zeros(n)
    amp = np.zeros(n)
    i = 0
    last = None
    seg = []
    for s, d, v in notes:
        m = int(d * SR)
        if s is None:
            f[i:i + m] = last if last else base
        else:
            q = base * 2 ** (s / 12)
            t = np.arange(m) / SR
            p = (last if last else q * 0.97)
            f[i:i + m] = q + (p - q) * np.exp(-t / glide)
            f[i:i + m] *= 1 + vib * np.clip((t - 0.25) / 0.5, 0, 1) * np.sin(TAU * rate * t)
            amp[i:i + m] = np.minimum(1, t / 0.12) * np.minimum(1, (d - t) / 0.16 + 0.35) * (0.8 + 0.2 * np.sin(np.pi * t / d))
            last = q
        seg.append((i, m, v))
        i += m
    f[i:] = last
    amp = lp(amp, 9, 1)
    x = glottal(f, r, breath)
    y = np.zeros(n)
    for v in sorted({v for _, _, v in seg}):
        w = np.zeros(n)
        for a, m, q in seg:
            if q == v:
                w[a:a + m] = 1
        y += mouth(x, v, v_up) * lp(w, 7, 1)
    return y * amp


def monks():
    """monks far off behind walls: a slow line in fourths and fifths, the words lost in the stone"""
    r = F.rng_for('monks')
    n = 18 * SR
    y = np.zeros(n)
    L = [(0, 2.2, 'o'), (2, 0.9, 'a'), (3, 1.9, 'a'), (2, 0.9, 'o'), (0, 2.3, 'u'), (None, 0.7, 'u'), (3, 1.4, 'o'), (5, 1.6, 'a'), (3, 0.9, 'a'), (2, 1.3, 'o'), (0, 2.8, 'o')]
    for i in range(6):
        base = 110 * (1.4983 if i in (3, 4) else 0.5 if i == 5 else 1) * (1 + 0.004 * r.standard_normal())
        add(y, (0.9 if i < 3 else 0.55) * sing(r, base, L, 0.98 + 0.05 * r.random(), 0.2, 0.006, 4.6 + 0.5 * r.random(), 0.14), 0.06 * r.random())
    y = lp(y, 1500, 1)
    y /= np.sqrt(np.mean(y * y)) + 1e-9
    return room(y, r, 4.0, 1300, 0.72) + 0.05 * shaped(r, n, band(120, 420, 1.5))


def song():
    """HER song, heard through the vaults: one woman's voice, few notes, falling (A - B flat - A, the half step that aches), a long echo"""
    r = F.rng_for('song')
    n = 20 * SR
    y = np.zeros(n)
    L = [(0, 1.7, 'o'), (1, 1.3, 'a'), (0, 0.9, 'a'), (-2, 0.8, 'o'), (-4, 2.6, 'u'), (None, 1.6, 'u'),
         (3, 1.5, 'a'), (1, 0.8, 'a'), (0, 1.2, 'o'), (-2, 0.9, 'o'), (0, 0.6, 'a'), (-4, 0.9, 'o'), (-7, 2.9, 'u')]
    add(y, sing(r, 440, L, 1.17, 0.16, 0.012, 5.4, 0.13), 0.3)
    add(y, 0.3 * sing(r, 440 * 1.004, L, 1.2, 0.3, 0.014, 4.9, 0.2), 0.42)       # her own echo from the other side
    y = lp(y, 3000, 1)
    y /= np.sqrt(np.mean(y * y)) + 1e-9
    return shelf(room(y, r, 4.8, 2200, 0.62), 750, 9)


def candles():
    """many candles in a still room: hardly a sound, soft flutters"""
    r = F.rng_for('candles')
    n = 7 * SR
    y = 0.5 * shaped(r, n, band(140, 520, 1.4)) * slow(r, n, 30, 0.7)
    for _ in range(12):
        t = tt(0.12 + 0.2 * r.random())
        add(y, 1.5 * r.random() * bp(r.standard_normal(len(t)), 260, 900) * np.sin(np.pi * t / t[-1]) ** 2 * (0.6 + 0.4 * np.sin(TAU * 23 * t)), r.random() * 7)
    crackle(y, r, 14, 1200, 5000, 0.9)
    return y


# ───────────────────────────── single sounds ─────────────────────────────
def mug_hit(r):
    t = tt(0.16)
    f = 620 + 260 * r.random()
    return (np.sin(TAU * f * t) * np.exp(-t / 0.018) + 0.6 * np.sin(TAU * f * 2.31 * t) * np.exp(-t / 0.011) + 0.8 * np.sin(TAU * 190 * t) * np.exp(-t / 0.03)) + 0.3 * bp(r.standard_normal(len(t)), 700, 3000) * np.exp(-t / 0.005)


def plate(r):
    t = tt(0.3)
    f = 1500 + 700 * r.random()
    return 0.4 * sum(np.sin(TAU * f * k * t + r.random() * 6) * np.exp(-t / (0.05 / k)) for k in (1, 1.52, 2.37))


def creak(r, dur, f0, f1, q=9, wood=(420, 1250, 2300)):
    """wood or rope that gives: a stick-slip train whose rate glides, ringing in the wood"""
    n = int(dur * SR)
    x = np.arange(n) / n
    f = f0 + (f1 - f0) * (0.5 - 0.5 * np.cos(np.pi * x)) + 6 * np.sin(TAU * 1.7 * x + r.random() * 6)
    ph = np.cumsum(f * (1 + 0.12 * lp(r.standard_normal(n), 30) * 5)) / SR
    p = np.diff(np.floor(ph), prepend=0) * (0.6 + 0.4 * r.random(n))
    y = sum(a * bp(p, w * (1 - 0.5 / q), w * (1 + 0.5 / q), 1) for w, a in zip(wood, (1, 0.8, 0.35)))
    y *= np.sin(np.pi * x) ** 0.6
    return y / (np.abs(y).max() + 1e-9)


def out(y, r, sec, damp, wet):
    return room(y, r, sec, damp, wet, wrap=False)


def shutter(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.5 * SR))
    add(y, 0.4 * creak(r, 0.5, 60, 95), 0)
    for at, g in ((0.55, 1.0), (0.71, 0.45), (0.98 + 0.1 * r.random(), 0.28)):
        t = tt(0.22)
        add(y, g * (np.sin(TAU * 128 * t) * np.exp(-t / 0.05) + 0.7 * np.sin(TAU * 310 * t) * np.exp(-t / 0.025) + 0.7 * bp(r.standard_normal(len(t)), 350, 1900) * np.exp(-t / 0.014)), at)
    return out(y, r, 0.9, 1600, 0.3)


def dog(name):
    r = F.rng_for(name)
    y = np.zeros(int(2.4 * SR))
    for at, g in ((0, 1), (0.34, 0.9), (1.15, 0.85), (1.5, 0.7)):
        t = tt(0.17)
        f = 330 * (0.8 + 0.75 * np.sin(np.pi * np.minimum(1, t / 0.15)) ** 0.8)
        add(y, g * mouth(glottal(f, r, 1.4), 'a', 0.95) * np.minimum(1, t / 0.012) * np.exp(-np.maximum(0, t - 0.06) / 0.035), at + 0.03 * r.random())
    return lp(out(y, r, 2.2, 1100, 0.6), 1700, 1)


def sign(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.5 * SR))
    add(y, creak(r, 0.62, 150, 210, 14, (880, 1580, 2650)), 0)
    add(y, 0.75 * creak(r, 0.55, 205, 140, 14, (820, 1490, 2500)), 0.8)
    return out(y, r, 0.6, 2200, 0.2)


def mug(name):
    r = F.rng_for(name)
    y = np.zeros(int(0.5 * SR))
    add(y, mug_hit(r), 0)
    if name.endswith('2'):
        add(y, 0.7 * mug_hit(r), 0.09)
    return out(y, r, 0.5, 2200, 0.2)


def laughs(name):
    r = F.rng_for(name)
    y = np.zeros(int(2.0 * SR))
    if name.endswith('1'):
        add(y, laugh(r, 145, 1.0, 7), 0)
        add(y, 0.6 * laugh(r, 235, 1.16, 5), 0.35)
    else:
        add(y, laugh(r, 255, 1.17, 6), 0)
        add(y, 0.5 * laugh(r, 128, 0.98, 6), 0.5)
    return out(lp(y, 2600, 1), r, 0.8, 1800, 0.35)


def hammer(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.9 * SR))
    for at, g in ((0, 1.0), (0.16, 0.35), (0.62, 0.95), (0.78, 0.3), (1.25, 1.0)):
        t = tt(0.5)
        s = sum(a * np.sin(TAU * f * (1 + 0.002 * r.random()) * t + r.random() * 6) * np.exp(-t / d) for f, a, d in ((1180, 1, 0.12), (1873, 0.7, 0.09), (2790, 0.6, 0.06), (4210, 0.4, 0.035), (420, 0.5, 0.03)))
        add(y, g * (s + 0.7 * bp(r.standard_normal(len(t)), 900, 6000) * np.exp(-t / 0.004)), at)
    return out(y, r, 0.8, 2600, 0.25)


def chain(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.2 * SR))
    for _ in range(15):
        t = tt(0.12)
        f = 1500 + 1900 * r.random()
        at = 0.9 * r.random() ** 1.2
        add(y, (0.3 + 0.7 * r.random()) * (1 - at * 0.6) * sum(np.sin(TAU * f * k * t + r.random() * 6) * np.exp(-t / (0.026 / k)) for k in (1, 1.43, 2.12)), at)
    y += creak(r, 1.2, 90, 130, 12, (700, 1300, 2100)) * 0.5
    return out(y, r, 0.6, 2400, 0.22)


def branch(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.4 * SR))
    add(y, 0.7 * creak(r, 0.9, 34, 62, 7, (300, 760, 1500)), 0)
    t = tt(0.06)
    add(y, 0.8 * np.sin(TAU * 700 * t) * np.exp(-t / 0.007), 0.8 + 0.1 * r.random())
    return out(y, r, 0.6, 1800, 0.25)


def settle(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.2 * SR))
    t = tt(0.8)
    add(y, bp(r.standard_normal(len(t)), 120, 480) * np.exp(-((t - 0.22) / 0.16) ** 2) * (0.6 + 0.4 * np.abs(np.sin(TAU * 17 * t))) * 1.5, 0)
    for _ in range(9):
        q = tt(0.05)
        add(y, (0.2 + 0.5 * r.random()) * np.sin(TAU * (700 + 1500 * r.random()) * q) * np.exp(-q / 0.006), 0.3 + 0.7 * r.random() ** 1.6)
    return out(y, r, 1.0, 1500, 0.35)


def spade(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.5 * SR))
    t = tt(0.3)
    add(y, bp(r.standard_normal(len(t)), 700, 3000) * np.minimum(1, t / 0.05) * np.exp(-np.maximum(0, t - 0.08) / 0.05) + 0.35 * np.sin(TAU * 1720 * t) * np.exp(-t / 0.05), 0)   # iron into earth
    add(y, 0.8 * np.sin(TAU * 105 * t) * np.exp(-t / 0.04), 0.06)
    t = tt(0.5)
    add(y, 1.2 * bp(r.standard_normal(len(t)), 180, 1100) * np.exp(-((t - 0.09) / 0.08) ** 2), 0.75)                                                                              # and thrown aside
    for _ in range(12):
        q = tt(0.03)
        add(y, 0.3 * r.random() * bp(r.standard_normal(len(q)), 400, 2200) * np.exp(-q / 0.006), 0.85 + 0.45 * r.random())
    return out(y, r, 0.6, 1700, 0.25)


def drip(name):
    r = F.rng_for(name)
    y = np.zeros(int(0.5 * SR))
    f0 = {'1': 1150, '2': 820, '3': 1480}[name[-1]]
    for at, g, k in ((0, 1, 1), (0.13 + 0.05 * r.random(), 0.35, 1.3)):
        t = tt(0.09)
        f = f0 * k * (1 + 0.9 * (t / 0.09) ** 1.5)
        add(y, g * np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.02) * np.minimum(1, t / 0.0015), at)
    return out(y, r, 3.0, 2600, 0.52)


def rope(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.7 * SR))
    add(y, creak(r, 1.05, 26, 44, 6, (240, 540, 1150)), 0)
    add(y, 0.7 * creak(r, 0.5, 48, 30, 6, (260, 600, 1250)), 1.1)
    return out(y, r, 0.9, 1500, 0.3)


def cogs(name):
    r = F.rng_for(name)
    y = np.zeros(int(2.0 * SR))
    for i in range(6):
        t = tt(0.16)
        add(y, (1 if i % 2 == 0 else 0.6) * (np.sin(TAU * 240 * t) * np.exp(-t / 0.03) + 0.7 * np.sin(TAU * 910 * t) * np.exp(-t / 0.02) + 0.6 * bp(r.standard_normal(len(t)), 500, 2600) * np.exp(-t / 0.006)), i * 0.31 + 0.012 * r.random())
    return out(y, r, 1.1, 1500, 0.35)


def door(name):
    r = F.rng_for(name)
    y = np.zeros(int(2.2 * SR))
    add(y, 1.1 * creak(r, 1.1, 42, 88, 8, (330, 780, 1600)), 0)
    t = tt(0.5)
    add(y, 2.0 * (np.sin(TAU * 72 * t) * np.exp(-t / 0.12) + 0.6 * np.sin(TAU * 168 * t) * np.exp(-t / 0.06) + 0.5 * bp(r.standard_normal(len(t)), 200, 900) * np.exp(-t / 0.03)), 1.25)
    return lp(out(y, r, 3.2, 1100, 0.6), 2200, 1)


def bones(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.0 * SR))
    for _ in range(11):
        t = tt(0.06)
        f = 850 + 1300 * r.random()
        at = 0.75 * r.random() ** 1.5
        add(y, (1 - at) * (0.3 + 0.7 * r.random()) * (np.sin(TAU * f * t) + 0.5 * np.sin(TAU * f * 1.83 * t)) * np.exp(-t / 0.007), at)
    t = tt(0.8)
    y[:len(t)] += 0.5 * bp(r.standard_normal(len(t)), 300, 1400) * np.exp(-t / 0.25) * np.minimum(1, t / 0.05)          # dust running after
    return out(y, r, 2.4, 2000, 0.45)


def sob(name):
    """a ghost not yet seen: two caught breaths and a falling voice"""
    r = F.rng_for(name)
    y = np.zeros(int(1.9 * SR))
    for at in (0.0, 0.23):
        t = tt(0.16)
        add(y, 0.6 * bp(r.standard_normal(len(t)), 700, 2100) * np.sin(np.pi * t / 0.16) ** 2, at)
    k = 1.0 if name.endswith('1') else 1.14
    add(y, 1.4 * sing(r, 415 * k, [(0, 0.35, 'u'), (-1, 0.35, 'o'), (-5, 0.75, 'u')], 1.15, 0.5, 0.02, 6.5, 0.12), 0.42)
    return out(lp(y, 2600, 1), r, 2.0, 1800, 0.5)


# ───────────────────────────── step layers (main index) ─────────────────────────────
def grass(name):
    r = F.rng_for(name)
    t = tt(0.17)
    c = 0.03 + 0.015 * r.random()
    e = np.exp(-((t - c) / 0.022) ** 2) + 0.55 * np.exp(-((t - c - 0.055 - 0.02 * r.random()) / 0.03) ** 2)
    y = bp(r.standard_normal(len(t)), 900, 4200) * e * (0.7 + 0.3 * np.sin(TAU * (90 + 60 * r.random()) * t))
    return y + 0.9 * bp(r.standard_normal(len(t)), 110, 420) * np.exp(-((t - c) / 0.02) ** 2)


def heel(name):
    """a boot with a small heel (Sera)"""
    r = F.rng_for(name)
    t = tt(0.09)
    f = 520 + 90 * r.random()
    y = np.sin(TAU * f * t) * np.exp(-t / 0.009) + 0.6 * np.sin(TAU * f * 2.4 * t) * np.exp(-t / 0.005) + 0.7 * np.sin(TAU * 150 * t) * np.exp(-t / 0.018) + 0.4 * bp(r.standard_normal(len(t)), 900, 4500) * np.exp(-t / 0.004)
    add(y, 0.3 * bp(r.standard_normal(int(0.03 * SR)), 500, 2500) * np.exp(-tt(0.03) / 0.008), 0.045)
    return y


def plates(name):
    """plates of armour settling after a heavy step"""
    r = F.rng_for(name)
    y = np.zeros(int(0.3 * SR))
    for i in range(5):
        t = tt(0.14)
        f = 900 + 1500 * r.random()
        add(y, (0.35 + 0.65 * r.random()) * sum(np.sin(TAU * f * k * t + r.random() * 6) * np.exp(-t / (0.03 / k)) for k in (1, 1.37, 2.09, 2.9)), 0.11 * r.random() ** 0.8)
    return y + 0.4 * np.resize(bp(r.standard_normal(len(y)), 300, 1500), len(y)) * np.exp(-tt(0.3)[:len(y)] / 0.03)


# name -> (function, seconds, bit rate). A loop's level in the file: LUFS (400 ms windows, mean) LOOP_LUFS
LOOP_LUFS = -24.0
LOOPS = {'wind_roofs': (wind_roofs, 12, '24k'), 'blaze': (blaze, 7, '28k'), 'fire': (fire, 6, '28k'), 'feast': (feast, 14, '28k'), 'crickets': (crickets, 9, '28k'),
         'wind_grave': (wind_grave, 13, '24k'), 'leaves': (leaves, 10, '24k'), 'wind_slats': (wind_slats, 12, '24k'), 'deep': (deep, 16, '24k'),
         'monks': (monks, 18, '24k'), 'song': (song, 20, '24k'), 'candles': (candles, 7, '24k')}
SINGLES = {'shutter': (shutter, 2), 'dog': (dog, 1), 'sign': (sign, 2), 'mug': (mug, 2), 'laugh': (laughs, 2), 'hammer': (hammer, 1), 'chain': (chain, 2), 'branch': (branch, 2),
           'settle': (settle, 2), 'spade': (spade, 2), 'drip': (drip, 3), 'rope': (rope, 2), 'cogs': (cogs, 1), 'door': (door, 1), 'bones': (bones, 2), 'sob': (sob, 2)}
STEPS = {'grass': (grass, 3), 'heel': (heel, 2), 'plates': (plates, 3)}


def lufs_i(y):
    """mean loudness of a steady sound (K-weighted, ungated)"""
    k = B.kweight(y)
    return -0.691 + 10 * np.log10(np.mean(k * k) + 1e-12)


def resample(y, rate, per=False):
    n = int(round(len(y) * rate / SR))
    if per:                                                            # a loop: exact, through its own spectrum
        X = np.fft.rfft(y)
        return np.fft.irfft(X[:n // 2 + 1], n) * (n / len(y))
    return B.to_out(y, rate)


def main():
    import piece2_sounds as P2                      # PIECE 2 (MAGIC): the convent's own recipes, built and listed with these
    import piece4_sounds as P4                      # PIECE 4 (SOUND): the fortress of the order; its main bank samples stay out of `names`, so that the other chapters never fetch them
    LOOPS.update(P2.LOOPS), SINGLES.update(P2.SINGLES), STEPS.update(P2.STEPS)
    LOOPS.update(P4.LOOPS), SINGLES.update(P4.SINGLES), STEPS.update(P4.STEPS)
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--wav', default='')
    a = ap.parse_args()
    only = set(x for x in a.only.split(',') if x)
    OUT.mkdir(parents=True, exist_ok=True)
    ixp = OUT / 'index.json'
    old = json.loads(ixp.read_text()) if ixp.exists() else {'files': {}}
    files, sfx, bad = {}, {}, []

    def save_wav(fid, y, rate):
        if a.wav:
            Path(a.wav).mkdir(parents=True, exist_ok=True)
            B.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', 'pipe:0', str(Path(a.wav) / (fid + '.wav'))], np.clip(y, -1, 1).astype(np.float32).tobytes())

    for name, (fn, dur, br) in LOOPS.items():
        sfx[name] = dict(f=[name], g=1.0, lazy=1, loop=[PRE, dur])
        if only and name not in only and name in old['files']:
            files[name] = old['files'][name]
            continue
        y = np.asarray(fn(), dtype=np.float64)
        n = dur * SR
        assert len(y) == n, name
        X = np.fft.rfft(y)
        f = np.fft.rfftfreq(n, 1 / SR)
        X *= 1 / (1 + (38 / np.maximum(f, 1)) ** 6) ** 0.5             # nothing under 38 Hz
        y = np.fft.irfft(X, n)
        y *= 10 ** ((LOOP_LUFS - lufs_i(np.tile(y, 1))) / 20)
        pk = 10 ** (-3 / 20)
        if np.abs(y).max() > pk:                                       # single cracks are rounded off, the bed keeps its level
            y = np.where(np.abs(y) > pk * 0.6, np.sign(y) * (pk * 0.6 + pk * 0.4 * np.tanh((np.abs(y) - pk * 0.6) / (pk * 0.4))), y)
        yo = resample(y, RATE, True)
        m, p, q = len(yo), int(PRE * RATE), int(POST * RATE)
        z = np.concatenate([yo[m - p:], yo, yo[:q]])
        B.encode(z, OUT / name, 1, br, RATE)
        path = OUT / (name + '.m4a')
        files[name] = dict(dur=round(len(z) / RATE, 4), on=0, ch=1, lufs=round(float(lufs_i(y)), 1), lufs_m=round(float(B.lufs_m(y)), 1), peak=round(float(20 * np.log10(np.abs(y).max())), 2),
                           dpk=round(float(B.decoded_peak(path, 1)), 2), m4a=B.h8(path), bytes=path.stat().st_size)
        save_wav(name, z, RATE)
        print(f"loop {name:11s} {dur:3d} s  {files[name]['lufs']:6.1f} LUFS  max {files[name]['lufs_m']:6.1f}  pk {files[name]['dpk']:6.2f}  {files[name]['bytes']:6d} B", flush=True)

    def single(fid, y, dst, rate, br, target=F.TARGET):
        ceil = F.CEIL
        for _ in range(6):
            z = F.master(y, ceil)
            zo = B.to_out(z, rate)
            B.encode(zo, dst / fid, 1, br, rate)
            dpk = B.decoded_peak(dst / (fid + '.m4a'), 1)
            if dpk <= -1.0:
                break
            ceil -= max(0.1, dpk + 1.0) + 0.25
        on = np.nonzero(np.abs(zo) > 0.003)[0]
        path = dst / (fid + '.m4a')
        save_wav(fid, zo, rate)
        m = dict(dur=round(len(zo) / rate, 4), on=round(float(on[0]) / rate, 4) if len(on) else 0, ch=1, lufs=round(float(B.lufs_ev(z)), 1), lufs_m=round(float(B.lufs_m(z)), 1),
                 peak=round(float(B.true_peak(z)), 2), dpk=round(float(dpk), 2), m4a=B.h8(path), bytes=path.stat().st_size)
        if dpk > -0.95:
            bad.append(fid)
        print(f"     {fid:11s} {m['dur']:5.2f} s  {m['lufs']:6.1f} LUFS  M {m['lufs_m']:6.1f}  pk {m['dpk']:6.2f}  {m['bytes']:6d} B", flush=True)
        return m

    for name, (fn, k) in SINGLES.items():
        ids = [f'{name}_{i + 1}' for i in range(k)]
        sfx[name] = dict(f=ids, g=1.0, lazy=1)
        for fid in ids:
            files[fid] = old['files'][fid] if only and name not in only and fid in old['files'] else single(fid, np.asarray(fn(fid), dtype=np.float64), OUT, RATE, '32k')
    ixp.write_text(json.dumps(dict(version=1, rate=RATE, formats=['m4a'], names=list(sfx), sfx=sfx, files=files), ensure_ascii=False, separators=(',', ':')) + '\n')
    tot = sum(f['bytes'] for f in files.values())

    mp = OUT.parent / 'index.json'
    ix = json.loads(mp.read_text())
    st = 0
    for name, (fn, k) in STEPS.items():
        ids = [f'{name}_{i + 1}' for i in range(k)]
        if not (only and name not in only and ids[0] in ix['files']):
            for fid in ids:
                ix['files'][fid] = single(fid, np.asarray(fn(fid), dtype=np.float64), OUT.parent, *((B.OUT_RATE, '72k') if name not in P4.STEPS else (B.OUT_RATE, '48k') if name in P4.BRIGHT else (RATE, '30k')))
        ix['sfx'][name] = dict(f=ids, g=1.0, **({'lazy': 1} if name in P2.STEPS else {'lazy': 1, 'p4': 1} if name in P4.STEPS else {}))   # (the convent's: fetched after the core sounds)
        if name not in ix['names'] and name not in P4.STEPS:
            ix['names'].append(name)
        st += sum(ix['files'][f]['bytes'] for f in ids)
    mp.write_text(json.dumps(ix, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'{len(files)} files in bed/, {tot / 1024:.0f} KB + steps {st / 1024:.0f} KB')
    if bad or tot + st > 1700 * 1024:
        print('PEAK OR SIZE OVER:', bad, tot + st)
        sys.exit(1)


if __name__ == '__main__':
    main()
