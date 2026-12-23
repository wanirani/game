"""The sounds of the Rose Convent (PIECE 2, MAGIC, 2026-12-23; docs/v2/SOUND_FEEL.md 21): recipes only, all by formula. build_bed_audio.py takes them in and builds them with its own:

  python3 tools/v2/audio/build_bed_audio.py --only psalm,glass_tick     (one of these again; the rest of the files is left as it is)

bed/  loops    psalm    six sisters behind two walls, a slow line in unison and fifths        held   one held note, thin as the rim of a glass (the hall where time stands)
      singles  glass_tick  a cold pane works in its lead    petals  a handful of dry petals comes down    broom  a straw broom, three strokes    spoon  a spoon in a wooden bowl
main bank      candle_catch  a wick takes the flame    candle_note  one note of a glass bell over D (the scale is the player's: lights.js)    rose_chord  the seventh candle: the chord fills the room
               gust  a gust comes in through a window    veil_breath  a breath through cloth    glass_ring  a mirror takes the light    glass_lid  the lid of a glass case    thorn  a thick wet stem cracks
"""
import numpy as np

import build_bed_audio as Z

F, SR, TAU, tt, bp, lp, hp, add, room, shaped, band, slow, sing, out = Z.F, Z.SR, Z.TAU, Z.tt, Z.bp, Z.lp, Z.hp, Z.add, Z.room, Z.shaped, Z.band, Z.slow, Z.sing, Z.out
D5 = 587.33


def ex(t, tau, a=0.002):
    return np.minimum(1, t / a) * np.exp(-t / tau)


def hump(t, p, k=2.0):
    """rises to 1 at the part p of its length and falls again"""
    u = t / t[-1]
    return np.where(u < p, (u / p) ** k, ((1 - u) / (1 - p)) ** k)


def psalm():
    r = F.rng_for('psalm')
    n = 20 * SR
    y = np.zeros(n)
    L = [(0, 1.9, 'u'), (2, 0.8, 'o'), (3, 1.6, 'a'), (5, 0.8, 'a'), (3, 1.0, 'o'), (2, 2.2, 'o'), (None, 0.9, 'o'), (3, 1.1, 'a'), (7, 1.7, 'a'), (5, 0.8, 'o'), (3, 0.8, 'a'), (2, 1.0, 'o'), (-2, 0.9, 'u'), (0, 3.3, 'u'), (None, 0.1, 'u')]
    for i in range(6):
        base = 293.66 * (0.7492 if i == 4 else 1.4983 / 2 if i == 5 else 1) * (1 + 0.004 * r.standard_normal())
        add(y, (0.8 if i < 4 else 0.5) * sing(r, base, L, 1.14 + 0.06 * r.random(), 0.24, 0.007, 4.7 + 0.7 * r.random(), 0.12), 0.09 * r.random())
    y = lp(y, 1900, 1)
    y /= np.sqrt(np.mean(y * y)) + 1e-9
    return room(y, r, 3.6, 1700, 0.7) + 0.04 * shaped(r, n, band(150, 500, 1.5))


def held():
    r = F.rng_for('held')
    n = 12 * SR
    x = np.arange(n) / SR
    y = np.zeros(n)
    for f, g in [(440, 1.0), (880, 0.34), (1320, 0.1), (659.26, 0.16)]:
        k = round(f * 12)
        y += g * (np.sin(TAU * k / 12 * x) + 0.8 * np.sin(TAU * (k + 3) / 12 * x + 1)) * (0.75 + 0.25 * slow(r, n, 4))
    return y / 1.4 + 0.12 * shaped(r, n, band(1700, 4200, 2)) * slow(r, n, 6)


def glass_tick(name):
    r = F.rng_for(name)
    y = np.zeros(int(0.7 * SR))
    at = 0.0
    for k in range(2 + int(r.integers(0, 2))):
        t = tt(0.22)
        f = 2300 + 900 * r.random()
        s = sum(g * np.sin(TAU * f * q * t + r.random() * 6) * np.exp(-t / d) for q, g, d in [(1, 1, 0.03), (1.58, 0.6, 0.022), (2.7, 0.3, 0.012), (0.36, 0.5, 0.02)])
        add(y, (1 - 0.3 * k) * (s + 0.5 * hp(r.standard_normal(len(t)), 4000) * np.exp(-t / 0.0015)), at)
        at += 0.07 + 0.2 * r.random()
    return out(y, r, 0.8, 4200, 0.3)


def petals(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.5 * SR))
    for _ in range(46):
        t = tt(0.02 + 0.03 * r.random())
        add(y, (0.15 + 0.6 * r.random() ** 2) * bp(r.standard_normal(len(t)), 1400, 6500) * hump(t, 0.3), 1.25 * r.random() ** 1.3)
    t = tt(1.4)
    return out(y[:len(t)] + 0.16 * bp(r.standard_normal(len(t)), 700, 3000) * hump(t, 0.25), r, 0.5, 3000, 0.2)


def broom(name):
    r = F.rng_for(name)
    y = np.zeros(int(2.0 * SR))
    for k in range(3):
        t = tt(0.42)
        s = bp(r.standard_normal(len(t)), 900, 4800) * hump(t, 0.35, 1.4)
        for _ in range(26):
            u = tt(0.012)
            add(s, 0.5 * r.random() * bp(r.standard_normal(len(u)), 2000, 7000) * np.exp(-u / 0.003), 0.38 * r.random())
        add(y, (0.8 + 0.2 * r.random()) * s, 0.6 * k + 0.05 * r.random())
    return out(y, r, 0.6, 2400, 0.22)


def spoon(name):
    r = F.rng_for(name)
    y = np.zeros(int(0.7 * SR))
    for k, at in enumerate([0, 0.16 + 0.06 * r.random(), 0.4]):
        t = tt(0.12)
        f = 900 + 260 * r.random()
        add(y, (1, 0.5, 0.75)[k] * (np.sin(TAU * f * t) * np.exp(-t / 0.011) + 0.7 * np.sin(TAU * f * 0.41 * t) * np.exp(-t / 0.018) + 0.3 * np.sin(TAU * f * 3.1 * t) * np.exp(-t / 0.02) + 0.3 * bp(r.standard_normal(len(t)), 1500, 5000) * np.exp(-t / 0.004)), at)
    return out(y, r, 0.5, 2600, 0.2)


def candle_catch(name):
    r = F.rng_for(name)
    y = np.zeros(int(0.75 * SR))
    t = tt(0.5)
    add(y, 0.9 * bp(r.standard_normal(len(t)), 240, 1500) * hump(t, 0.16, 1.6) + 0.35 * bp(r.standard_normal(len(t)), 1800, 6000) * hump(t, 0.1, 2.4), 0)      # the soft "fff" of a flame that takes hold
    for _ in range(9):
        u = tt(0.01)
        add(y, (0.3 + 0.5 * r.random()) * bp(r.standard_normal(len(u)), 1500, 7000) * np.exp(-u / 0.0016), 0.02 + 0.45 * r.random() ** 1.6)
    return out(y, r, 0.7, 2600, 0.22)


def glassbell(f0, dur, r, bright=1.0):
    t = tt(dur)
    y = np.zeros(len(t))
    for q, g, d in [(1, 1.0, 0.42), (2, 0.5, 0.3), (3, 0.22, 0.2), (4.02, 0.16, 0.13), (6.1, 0.1 * bright, 0.07), (8.3, 0.06 * bright, 0.045)]:
        y += g * ex(t, dur * d, 0.003) * (np.sin(TAU * f0 * q * 0.9993 * t) + np.sin(TAU * f0 * q * 1.0007 * t + 1)) * 0.5
    return y


def candle_note(name):
    r = F.rng_for(name)
    y = glassbell(D5, 2.2, r)
    t = tt(2.2)
    y += 0.2 * np.sin(TAU * D5 / 2 * t) * ex(t, 0.6, 0.05)
    v = sing(r, D5 / 2, [(0, 1.7, 'a'), (None, 0.05, 'a')], 1.16, 0.3, 0.006, 5, 0.05)
    add(y, 0.22 * v / (np.abs(v).max() + 1e-9) * hump(tt(len(v) / SR + 1e-6)[:len(v)], 0.3, 1.2), 0.03)
    return out(y, r, 2.0, 3400, 0.3)


def rose_chord(name):
    """D over three octaves, a third and a fifth between: voices that open from oo to ah, a low pipe, seven small glass bells running up, the vault answering"""
    r = F.rng_for(name)
    y = np.zeros(int(6.6 * SR))
    t = tt(6.2)
    env = np.minimum(1, (t / 1.5) ** 1.5) * np.clip((6.2 - t) / 3.4, 0, 1) ** 1.3
    for f, g in [(146.83, 0.7), (220, 0.5), (293.66, 0.6), (369.99, 0.42), (440, 0.4), (587.33, 0.3), (739.99, 0.14)]:
        for q, a in [(1, 1), (2, 0.4), (3, 0.18), (4, 0.1)]:
            y[:len(t)] += 0.5 * g * a * np.sin(TAU * f * q * (1 + 0.0007 * r.standard_normal()) * t + r.random() * 6) * env
    for f, up in [(293.66, 1.12), (369.99, 1.14), (440, 1.15), (587.33, 1.18), (220, 1.02)]:
        for _ in range(2):
            v = sing(r, f * (1 + 0.003 * r.standard_normal()), [(0, 1.1, 'o'), (0, 4.2, 'a'), (None, 0.05, 'a')], up, 0.18, 0.008, 4.8 + 0.6 * r.random(), 0.1)
            u = np.arange(len(v)) / SR
            add(y, 0.55 * v / (np.sqrt(np.mean(v * v)) + 1e-9) * 0.35 * np.minimum(1, (u / 1.3) ** 1.4) * np.clip((5.3 - u) / 2.4, 0, 1), 0.12 * r.random())
    for k, s in enumerate([0, 4, 7, 12, 16, 19, 24]):
        add(y, 0.5 * (0.8 + 0.05 * k) * glassbell(D5 * 2 ** (s / 12) / 2, 1.8, r, 1.2), 0.1 + 0.115 * k)
    return out(lp(y, 8000, 1), r, 3.4, 3200, 0.36)


def gust(name):
    r = F.rng_for(name)
    t = tt(1.7)
    n = len(t)
    e = hump(t, 0.36, 1.7)
    y = shaped(r, n, band(130, 620, 1.4)) * e + 0.6 * shaped(r, n, band(700, 2400, 1.6)) * e ** 2
    f = 420 + 330 * e
    y += 0.16 * np.sin(TAU * np.cumsum(f) / SR) * e ** 2 * (0.6 + 0.4 * lp(r.standard_normal(n), 9) * 20)
    for _ in range(24):
        u = tt(0.03)
        add(y, 0.5 * r.random() * bp(r.standard_normal(len(u)), 1600, 6000) * hump(u, 0.3), 0.25 + 1.1 * r.random())
    return out(y, r, 0.7, 2200, 0.2)


def veil_breath(name):
    r = F.rng_for(name)
    t = tt(0.95)
    n = len(t)
    e = hump(t, 0.62, 1.5)
    y = bp(r.standard_normal(n), 380, 1500) * e + 0.5 * bp(r.standard_normal(n), 1900, 4600) * e ** 2.2
    y += 0.35 * bp(r.standard_normal(n), 800, 1200) * e * (0.7 + 0.3 * np.sin(TAU * 13 * t))
    return out(y, r, 0.8, 2600, 0.28)


def glass_ring(name):
    r = F.rng_for(name)
    y = np.zeros(int(2.1 * SR))
    t = tt(2.0)
    f = 880 * (1 if name.endswith('1') else 0.94)
    for q, g, d in [(1, 0.9, 0.7), (1.503, 0.5, 0.55), (2.01, 0.6, 0.5), (2.76, 0.4, 0.34), (4.07, 0.22, 0.2), (5.4, 0.14, 0.12)]:
        y[:len(t)] += g * ex(t, d, 0.006) * np.sin(TAU * f * q * (1 + 0.0009 * np.sin(TAU * 4.6 * t)) * t + r.random() * 6)
    y[:len(t)] += 0.4 * hp(r.standard_normal(len(t)), 5000) * ex(t, 0.012, 0.0006)
    add(y, 0.35 * bp(r.standard_normal(int(0.5 * SR)), 2500, 8000) * hump(tt(0.5), 0.1, 2), 0.02)
    return out(y, r, 1.2, 4500, 0.28)


def glass_lid(name):
    r = F.rng_for(name)
    y = np.zeros(int(1.3 * SR))
    t = tt(0.5)
    add(y, 0.25 * np.sin(TAU * np.cumsum(620 + 240 * t / 0.5) / SR) * hump(t, 0.5, 1.2) * (0.6 + 0.4 * np.sin(TAU * 31 * t)) + 0.2 * bp(r.standard_normal(len(t)), 900, 3000) * hump(t, 0.5), 0)
    u = tt(0.7)
    add(y, sum(g * np.sin(TAU * q * u) * np.exp(-u / d) for q, g, d in [(1180, 1, 0.12), (1890, 0.7, 0.1), (3120, 0.4, 0.06), (310, 0.8, 0.03)]) + 0.5 * hp(r.standard_normal(len(u)), 3000) * np.exp(-u / 0.002), 0.52)
    return out(y, r, 0.6, 3600, 0.22)


def thorn(name):
    r = F.rng_for(name)
    y = np.zeros(int(0.62 * SR))
    for at, g in [(0, 1), (0.03 + 0.03 * r.random(), 0.7), (0.1 + 0.05 * r.random(), 0.45)]:
        t = tt(0.09)
        add(y, g * (bp(r.standard_normal(len(t)), 420, 2100) * np.exp(-t / 0.013) + 0.4 * hp(r.standard_normal(len(t)), 3500) * np.exp(-t / 0.002)), at)
        add(y, g * 0.8 * np.sin(TAU * (260 - 500 * t) * t) * np.exp(-t / 0.022), at)
    for _ in range(16):                                                      # wet: small bubbles that rise
        u = tt(0.024)
        f = 500 + 900 * r.random()
        add(y, 0.35 * r.random() * np.sin(TAU * (f * u + f * 9 * u * u)) * np.exp(-u / 0.007), 0.03 + 0.3 * r.random())
    for _ in range(22):                                                      # the petals that come down after it
        u = tt(0.02)
        add(y, 0.2 * r.random() * bp(r.standard_normal(len(u)), 1800, 6000) * hump(u, 0.3), 0.12 + 0.42 * r.random())
    return out(y, r, 0.35, 2600, 0.14)


LOOPS = {'psalm': (psalm, 20, '28k'), 'held': (held, 12, '20k')}
SINGLES = {'glass_tick': (glass_tick, 2), 'petals': (petals, 2), 'broom': (broom, 2), 'spoon': (spoon, 2)}
STEPS = {'candle_catch': (candle_catch, 3), 'candle_note': (candle_note, 1), 'rose_chord': (rose_chord, 1), 'gust': (gust, 2), 'veil_breath': (veil_breath, 2), 'glass_ring': (glass_ring, 2), 'glass_lid': (glass_lid, 1), 'thorn': (thorn, 3)}
