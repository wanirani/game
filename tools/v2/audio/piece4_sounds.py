"""The sounds of the order's fortress (PIECE 4, SOUND, 2026-12-24; docs/v2/SOUND_FEEL.md 22): recipes only, all by formula, nothing bought. build_bed_audio.py takes them in:

  python3 tools/v2/audio/build_bed_audio.py --only anvil,iron_dull     (one of these again; the rest of the files is left as it is)

The names are those of docs/v2/PIECE4.md 8.7. THE SCALE: D minor without its sixth, from D5 (587.33 Hz) up to D6 = seven notes. The anvil rings in D6: it is the seventh note.
bed/  loops    furnace  a great fire behind iron doors, slow swell    bellows  in 0.9, out 1.3, and the leather    links  chains that hang and touch
      singles  anvil  one stroke of the living forge    anvil_note  the note that lies under a stroke, in D5 (the player's rate makes the seven of it)
               wood_crack_far, horse_breath, iron_groan, plates_rattle, quench  (rare single sounds)
main bank      everything a rule or the story calls by name (feel/table.js P4X). They are NOT in the index's `names`: only chapter 5 fetches them (feel.warm4)
"""
import numpy as np

import build_bed_audio as Z

F, SR, TAU, tt, bp, lp, hp, add, shaped, band, slow, cyc, creak, crackle, out, room = Z.F, Z.SR, Z.TAU, Z.tt, Z.bp, Z.lp, Z.hp, Z.add, Z.shaped, Z.band, Z.slow, Z.cyc, Z.creak, Z.crackle, Z.out, Z.room
D5 = 587.33


def ex(t, tau, a=0.0012):
    return np.minimum(1, t / a) * np.exp(-t / tau)


def hump(t, p, k=2.0):
    u = t / t[-1]
    return np.where(u < p, (u / p) ** k, ((1 - u) / (1 - p)) ** k)


def noise(r, sec):
    return r.standard_normal(int(sec * SR))


def zeros(sec):
    return np.zeros(int(sec * SR))


def metal(r, sec, f0, parts, wob=0.0):
    """struck iron: parts = [(ratio, level, dies in s)]"""
    t = tt(sec)
    return sum(g * ex(t, d, 0.0006) * np.sin(TAU * f0 * q * (1 + 0.0016 * (r.random() - 0.5)) * t + wob * np.sin(TAU * 5 * t) + r.random() * 6) for q, g, d in parts)


def thud(sec, f, tau, up=2.0):
    """a blow in the ground with its upper part (a phone carries nothing under 150 Hz)"""
    t = tt(sec)
    fr = f * (1 + 1.1 * np.exp(-t / 0.018))
    y = np.sin(TAU * np.cumsum(fr) / SR) * ex(t, tau, 0.001)
    return y + 0.55 * np.sin(TAU * np.cumsum(fr * 2.63) / SR) * ex(t, tau * 0.55, 0.001) * up / 2 + 0.3 * np.sin(TAU * np.cumsum(fr * 5.1) / SR) * ex(t, tau * 0.3, 0.001) * up / 2


def links(r, y, at0, secs, rate, f0=1700.0, g=1.0, grow=0.0):
    """a chain that runs: `rate` links a second, each a short double tick"""
    k, at = 0, at0
    while at < at0 + secs:
        t = tt(0.07)
        f = f0 * (0.8 + 0.5 * r.random())
        s = sum(np.sin(TAU * f * q * t + r.random() * 6) * np.exp(-t / (0.017 / q ** 0.6)) * a for q, a in ((1, 1), (1.47, 0.7), (2.31, 0.5), (0.41, 0.6)))
        u = (at - at0) / secs
        add(y, g * (0.6 + 0.4 * r.random()) * (1 + grow * u) * (s + 0.5 * hp(r.standard_normal(len(t)), 2500) * np.exp(-t / 0.003)), at)
        at += (0.75 + 0.5 * r.random()) / rate
        k += 1
    return y


def sizzle(r, sec, lo=3200, hi=9000, tau=0.18):
    t = tt(sec)
    x = bp(r.standard_normal(len(t)), lo, hi)
    g = lp(np.abs(r.standard_normal(len(t))) ** 3, 160)
    return x * (0.35 + g / (np.abs(g).max() + 1e-9)) * ex(t, tau, 0.006)


def dirt(r, y, at, secs, k, g=0.4, lo=300, hi=2600):
    for _ in range(k):
        t = tt(0.02 + 0.03 * r.random())
        add(y, g * r.random() ** 1.5 * bp(r.standard_normal(len(t)), lo + 500 * r.random(), hi) * np.exp(-t / 0.008), at + secs * r.random() ** 1.6)
    return y


def cut(y, sec):
    n = int(sec * SR)
    y = y[:n].copy()
    m = int(0.03 * SR)
    y[-m:] *= np.linspace(1, 0, m)
    return y


# ───────────────────────────── the anvil ─────────────────────────────
ANVIL = [(1, 1.0, 0.46), (0.5, 0.42, 0.16), (1.503, 0.5, 0.3), (2.02, 0.42, 0.24), (2.74, 0.34, 0.15), (3.62, 0.24, 0.1), (5.1, 0.16, 0.05), (0.29, 0.6, 0.06)]


def anvil(name):
    """the hammer on the anvil: a hard short blow, then the iron's D6, then the hammer's small bounce"""
    r = F.rng_for('anvil')
    y = zeros(1.75)
    add(y, metal(r, 1.6, D5 * 2, ANVIL), 0)
    add(y, 0.6 * thud(0.3, 118, 0.045), 0)
    add(y, 0.7 * bp(noise(r, 0.05), 900, 7000) * ex(tt(0.05), 0.004, 0.0003), 0)
    add(y, 0.17 * metal(r, 0.9, D5 * 2, ANVIL[:6]), 0.19)
    return cut(out(y, r, 1.5, 2600, 0.3), 1.7)


def anvil_note(name):
    r = F.rng_for('anvil_note')
    y = zeros(1.7)
    t = tt(1.6)
    for q, g, d in ((1, 1, 0.55), (2.002, 0.35, 0.34), (3.01, 0.12, 0.18), (0.5, 0.25, 0.4)):
        add(y, g * ex(t, d, 0.012) * np.sin(TAU * D5 * q * t + r.random() * 6), 0)
    return cut(out(y, r, 1.6, 2600, 0.35), 1.65)


# ───────────────────────────── beds ─────────────────────────────
def furnace():
    r = F.rng_for('furnace')
    n = 10 * SR
    sw = 0.72 + 0.28 * cyc(n, 3)
    y = (shaped(r, n, band(60, 210, 1.4)) + 0.75 * shaped(r, n, band(190, 620, 1.3)) * slow(r, n, 50, 0.5)) * sw + 0.13 * shaped(r, n, band(900, 2600, 1.5)) * slow(r, n, 60, 0.8) * sw
    crackle(y, r, 40, 300, 1100, 1.3, (0.003, 0.012))
    return y


def bellows():
    r = F.rng_for('bellows')
    n = 9 * SR
    x = np.arange(n) / SR
    y = np.zeros(n)
    a, b = shaped(r, n, band(500, 1500, 1.8)), shaped(r, n, band(180, 900, 1.5))
    for i in range(4):                                                        # four breaths of 2.25 s: in 0.9, out 1.3
        t0 = i * 2.25
        u = np.clip((x - t0) / 0.9, 0, 1)
        v = np.clip((x - t0 - 0.92) / 1.3, 0, 1)
        y += 0.42 * a * np.sin(np.pi * u) ** 1.4 + b * np.sin(np.pi * v ** 0.6) ** 1.3
        c = creak(r, 0.5, 34, 58, 10, (520, 1100, 1900))
        add(y, 0.9 * c, t0 + 0.75 + 0.05 * r.random())
        add(y, 0.5 * thud(0.2, 95, 0.04), t0 + 2.2)
    return y


def links_loop():
    r = F.rng_for('links')
    n = 12 * SR
    y = 0.16 * shaped(r, n, band(160, 520, 1.5)) * slow(r, n, 5)
    for i in range(9):
        links(r, y, 12 * r.random(), 0.12 + 0.5 * r.random() ** 2, 9, 1100 + 500 * r.random(), 0.16 + 0.34 * r.random())
    for i in range(3):
        add(y, 0.5 * creak(r, 1.3, 26, 44, 14, (310, 760, 1500)), 12 * r.random())
    return room(y, r, 2.6, 1900, 0.6)


# ───────────────────────────── rare single sounds ─────────────────────────────
def wood_crack_far(name):
    r = F.rng_for(name)
    y = zeros(1.9)
    for at, g in ((0, 1), (0.05 + 0.05 * r.random(), 0.5), (0.24 + 0.2 * r.random(), 0.35)):
        t = tt(0.12)
        add(y, g * (bp(noise(r, 0.12), 320, 2400) * np.exp(-t / 0.011) + 0.8 * np.sin(TAU * (330 - 700 * t) * t) * np.exp(-t / 0.025)), at)
    return lp(out(y, r, 2.4, 1600, 0.75), 1800)


def saw(f, t):
    p = np.cumsum(f) / SR if np.ndim(f) else f * t
    return 2 * (p % 1) - 1


def iron_groan(name):
    r = F.rng_for(name)
    t = tt(1.5)
    b = 1 - 0.06 * (t / 1.5) ** 1.4
    f0 = 84 if name.endswith('1') else 71
    s = saw(f0 * b * (1 + 0.004 * np.sin(TAU * 6 * t)), t) + saw(f0 * 1.013 * b, t)
    y = zeros(1.9)
    h = np.minimum(1, t / 0.16) * np.minimum(1, (1.5 - t) / 0.5)
    add(y, h * (bp(s, 220, 420, 1) + 0.8 * bp(s, 560, 760, 1) + 0.5 * bp(s, 1250, 1600, 1) + 0.35 * lp(s, 200)) * (0.75 + 0.25 * np.sin(TAU * 9 * t + 2 * np.sin(TAU * 1.3 * t))), 0)
    add(y, 0.1 * h * bp(noise(r, 1.5), 900, 2600), 0)
    return out(y, r, 2.0, 1500, 0.4)


def horse_breath(name):
    r = F.rng_for(name)
    y = zeros(1.5)
    for at, g, d in ((0, 0.7, 0.4), (0.52 + 0.1 * r.random(), 1, 0.62)):
        t = tt(d)
        fl = 1 + 0.55 * np.sin(TAU * (24 - 9 * t / d) * t)                    # the lips
        add(y, g * (bp(noise(r, d), 300, 900) + 0.35 * bp(noise(r, d), 1100, 2600)) * hump(t, 0.22, 1.3) * fl, at)
    return out(y, r, 0.5, 2200, 0.18)


def plates_rattle(name):
    r = F.rng_for(name)
    y = zeros(0.75)
    at = 0.0
    for k in range(5):
        add(y, (0.5 + 0.5 * r.random()) * metal(r, 0.16, 1500 + 1300 * r.random(), ((1, 1, 0.02), (1.61, 0.7, 0.015), (2.7, 0.4, 0.008), (0.37, 0.5, 0.012))), at)
        at += 0.03 + 0.08 * r.random()
    return out(y, r, 0.6, 2800, 0.2)


def quench(name):
    r = F.rng_for(name)
    y = zeros(1.5)
    t = tt(1.25)
    x = noise(r, 1.25)
    u = t / 1.25
    hi, lo = bp(x, 3500, 8000), bp(x, 900, 2400)
    g = lp(np.abs(noise(r, 1.25)) ** 2, 40)
    add(y, (hi * (1 - u) ** 1.5 + 0.9 * lo * np.sin(np.pi * np.clip(u * 0.9 + 0.06, 0, 1))) * np.minimum(1, t / 0.02) * (1 - u) ** 0.8 * (0.5 + g / g.max()), 0)
    for _ in range(26):                                                       # it boils
        s = tt(0.03)
        f = 260 + 700 * r.random()
        add(y, 0.5 * r.random() * np.sin(TAU * (f * s + f * 7 * s * s)) * np.exp(-s / 0.009), 0.05 + 0.95 * r.random() ** 1.3)
    return out(y, r, 0.6, 3200, 0.15)


# ───────────────────────────── the blows ─────────────────────────────
def iron_dull(name):
    """black iron: it takes the blow and gives nothing back"""
    r = F.rng_for(name)
    y = zeros(0.2)
    k = 0.94 + 0.12 * r.random()
    add(y, lp(metal(r, 0.19, 205 * k, ((1, 1, 0.034), (1.83, 0.9, 0.026), (2.9, 0.7, 0.018), (4.4, 0.35, 0.01))) + 0.7 * noise(r, 0.19) * ex(tt(0.19), 0.006, 0.0004), 900, 1), 0)
    add(y, 0.7 * thud(0.18, 92, 0.03), 0)
    return cut(lp(y, 1500, 1), 0.17)


def iron_glow(name):
    """glowing iron: it rings and spits"""
    r = F.rng_for(name)
    y = zeros(0.62)
    k = 0.96 + 0.08 * r.random()
    add(y, metal(r, 0.5, 2400 * k, ((1, 1, 0.085), (0.5, 0.6, 0.06), (1.47, 0.6, 0.06), (2.12, 0.34, 0.035), (0.21, 0.7, 0.03))), 0)
    add(y, 0.6 * hp(noise(r, 0.04), 2500) * ex(tt(0.04), 0.004, 0.0003), 0)
    add(y, 0.95 * sizzle(r, 0.55, 3000, 8500, 0.15), 0.012)
    return cut(out(y, r, 0.4, 4200, 0.1), 0.6)


def clang(r, sec, f, k=1.0):
    return metal(r, sec, f, ((1, 1, 0.2 * k), (1.51, 0.75, 0.15 * k), (2.17, 0.6, 0.11 * k), (2.9, 0.42, 0.07 * k), (4.3, 0.26, 0.035 * k), (0.53, 0.5, 0.1 * k)))


def hook_throw(name):
    r = F.rng_for(name)
    y = zeros(1.0)
    t = tt(0.72)
    u = t / 0.72
    x = noise(r, 0.72)
    f = 520 + 900 * u ** 1.6
    add(y, 0.9 * hump(t, 0.7, 1.4) * (np.sin(TAU * np.cumsum(f) / SR) * 0.35 + 0.55 * bp(x, 500, 1500) * (1 - u) + 0.65 * bp(x, 1300, 3000) * u) * (0.65 + 0.35 * np.sin(TAU * np.cumsum(7 + 13 * u) / SR)), 0)
    links(r, y, 0.12, 0.72, 24, 1500, 0.42, 0.9)
    return out(y, r, 0.7, 2800, 0.16)


def hook_shield(name):
    r = F.rng_for(name)
    y = zeros(1.0)
    add(y, clang(r, 0.8, 640, 0.9), 0)
    add(y, 0.8 * thud(0.25, 108, 0.045), 0)
    add(y, 0.5 * bp(noise(r, 0.04), 1200, 7000) * ex(tt(0.04), 0.004, 0.0003), 0)
    links(r, y, 0.12, 0.42, 17, 1250, 0.3, -0.7)
    return out(y, r, 0.8, 2600, 0.2)


def shield_set(name):
    r = F.rng_for(name)
    y = zeros(0.75)
    add(y, thud(0.45, 60, 0.085, 2.4), 0)
    add(y, 0.7 * metal(r, 0.6, 182, ((1, 1, 0.16), (2.03, 0.8, 0.12), (3.4, 0.5, 0.07), (5.3, 0.25, 0.03))), 0.006)
    dirt(r, y, 0.01, 0.3, 16, 0.5)
    return out(y, r, 0.7, 2200, 0.18)


def shield_bash(name):
    r = F.rng_for(name)
    y = zeros(0.8)
    add(y, 0.8 * clang(r, 0.6, 410, 0.8), 0)
    add(y, thud(0.35, 74, 0.06, 2.2), 0)
    add(y, 0.55 * bp(noise(r, 0.05), 500, 4200) * ex(tt(0.05), 0.006, 0.0003), 0)
    return out(y, r, 0.6, 2400, 0.15)


def shield_ram(name):
    r = F.rng_for(name)
    y = zeros(1.25)
    for i, at in enumerate((0, 0.13, 0.25)):                                  # three steps, then the wall gives
        add(y, (0.3 + 0.1 * i) * (thud(0.12, 105, 0.03, 2.4) + 0.4 * metal(r, 0.12, 900, ((1, 1, 0.02), (1.7, 0.6, 0.012)))), at)
    add(y, 0.8 * clang(r, 0.6, 380, 0.8) + 0, 0.36)
    add(y, thud(0.4, 66, 0.075, 2.4), 0.36)
    dirt(r, y, 0.38, 0.6, 44, 0.8, 240, 2400)
    return out(y, r, 0.8, 2200, 0.18)


def molten_drop(name):
    r = F.rng_for(name)
    y = zeros(0.75)
    for i, at in enumerate((0, 0.13 + 0.07 * r.random(), 0.33 + 0.1 * r.random())):
        t = tt(0.05)
        add(y, 0.5 * np.sin(TAU * (900 * t - 5200 * t * t)) * np.exp(-t / 0.01), at)
        add(y, (1 - 0.22 * i) * sizzle(r, 0.24, 2600, 8000, 0.06), at + 0.008)
    return out(y, r, 0.4, 3600, 0.12)


def heat_rise(name):
    r = F.rng_for(name)
    y = zeros(0.75)
    t = tt(0.66)
    u = t / 0.66
    f = D5 * 1.5 * 2 ** (u * 7 / 12)
    p = np.cumsum(f) / SR
    add(y, hump(t, 0.82, 1.1) * (np.sin(TAU * p) + 0.45 * np.sin(TAU * p * 2.76) + 0.2 * np.sin(TAU * p * 4.1) + 0.35 * bp(noise(r, 0.66), 2500, 7000) * u), 0)
    return out(y, r, 0.5, 3600, 0.15)


# ───────────────────────────── stone, fire, gate ─────────────────────────────
def slab_slide(name):
    r = F.rng_for(name)
    y = zeros(1.55)
    t = tt(0.95)
    u = t / 0.95
    x = noise(r, 0.95)
    gr = lp(np.abs(noise(r, 0.95)) ** 2, 55)
    gr = 0.35 + gr / gr.max()
    add(y, gr * np.minimum(1, t / 0.05) * (bp(x, 150, 380) * (1.2 - 0.5 * u) + 1.3 * bp(x, 380, 900) * (0.5 + 0.8 * u) + 0.5 * bp(x, 900, 2400) * (0.3 + u)) * (0.9 + 0.5 * u), 0)
    add(y, 1.5 * thud(0.4, 66, 0.07, 4.4), 0.95)
    add(y, 2.6 * bp(noise(r, 0.12), 260, 1800) * ex(tt(0.12), 0.018, 0.0006), 0.95)
    dirt(r, y, 0.97, 0.4, 24, 1.8)
    return out(y, r, 0.9, 1900, 0.18)


def thaw_fire(name):
    """a fire that stood still for ten years: it is drawn in backwards, holds, and goes"""
    r = F.rng_for(name)
    y = zeros(1.7)
    t = tt(0.75)
    u = t / 0.75
    x = noise(r, 0.75)
    add(y, u ** 3 * (bp(x, 240, 800) + 0.6 * bp(x, 900, 3200) * u), 0)
    s = tt(0.85)
    z = noise(r, 0.85)
    add(y, 1.5 * ex(s, 0.2, 0.008) * (bp(z, 180, 700) + 0.5 * bp(z, 900, 3000) * np.exp(-s / 0.08)), 0.79)
    add(y, 0.9 * thud(0.3, 85, 0.06), 0.79)
    c = zeros(0.8)
    crackle(c, r, 34, 600, 3200, 1.0, (0.002, 0.01))
    add(y, 0.7 * c * np.linspace(1, 0, len(c)), 0.84)
    return out(y, r, 0.9, 2600, 0.2)


def portcullis(name):
    r = F.rng_for(name)
    y = zeros(1.9)
    links(r, y, 0, 1.12, 14, 1150, 0.7, 0.2)
    add(y, 0.5 * creak(r, 1.1, 40, 70, 12, (260, 640, 1400)), 0)
    add(y, 1.5 * clang(r, 0.7, 300, 1.0), 1.18)
    add(y, 1.4 * thud(0.35, 70, 0.07, 2.4), 1.18)
    return out(y, r, 1.3, 2100, 0.25)


def grate_fall(name):
    r = F.rng_for(name)
    y = zeros(1.15)
    links(r, y, 0, 0.3, 42, 1500, 0.42, 0.8)
    add(y, 1.3 * clang(r, 0.75, 220, 1.0) + 0.5 * clang(r, 0.75, 710, 0.6), 0.31)
    add(y, 1.1 * thud(0.3, 82, 0.055, 2.4), 0.31)
    return out(y, r, 1.1, 2300, 0.22)


def big_chain(name):
    r = F.rng_for(name)
    y = zeros(1.6)
    links(r, y, 0, 1.3, 9, 620, 1.0, 0.1)
    links(r, y, 0.03, 1.25, 9, 1500, 0.3)
    add(y, 0.5 * creak(r, 1.3, 30, 46, 12, (240, 520, 1200)), 0)
    return out(y, r, 1.2, 1900, 0.25)


def valve(name):
    r = F.rng_for(name)
    y = zeros(2.3)
    t = tt(0.95)
    f = 1150 + 340 * np.sin(TAU * 0.8 * t) + 260 * t
    p = np.cumsum(f * (1 + 0.012 * lp(noise(r, 0.95), 60) * 6)) / SR
    add(y, 0.5 * hump(t, 0.4, 0.9) * (np.sin(TAU * p) + 0.5 * np.sin(TAU * 2.01 * p) + 0.3 * np.sin(TAU * 3.02 * p)) * (0.6 + 0.4 * np.sin(TAU * 31 * t)), 0)
    add(y, 0.8 * creak(r, 0.95, 60, 40, 9, (380, 900, 2100)), 0)
    s = tt(1.25)
    u = s / 1.25
    x = noise(r, 1.25)
    add(y, 1.1 * (1 - u) ** 1.4 * np.minimum(1, s / 0.03) * (bp(x, 900, 2600) * (1 - u) ** 2 + bp(x, 300, 900) * (1 - 0.5 * u) + 0.5 * bp(x, 160, 420)), 0.9)
    add(y, 1.4 * thud(0.25, 100, 0.05), 0.9)
    return out(y, r, 1.0, 2200, 0.2)


def gust_warn(name):
    """half a second of breath drawn in: it must be heard over a fight"""
    r = F.rng_for(name)
    y = zeros(0.66)
    t = tt(0.5)
    u = t / 0.5
    x = noise(r, 0.5)
    add(y, u ** 1.7 * (0.8 * bp(x, 420, 1100) * (1 - 0.6 * u) + 1.1 * bp(x, 1000, 2900) * u) * np.minimum(1, (0.5 - t) / 0.025), 0)
    f = 260 * 2 ** (1.5 * u)
    add(y, 0.55 * u ** 1.5 * np.sin(TAU * np.cumsum(f) / SR) * np.minimum(1, (0.5 - t) / 0.025), 0)
    add(y, 0.8 * metal(r, 0.09, 1320, ((1, 1, 0.02), (1.6, 0.7, 0.012))), 0.0)      # the vent's lid ticks first
    return out(y, r, 0.4, 2800, 0.12)


def fire_gust(r, sec, side=0.0):
    t = tt(sec)
    x = noise(r, sec)
    fl = lp(np.abs(noise(r, sec)) ** 1.5, 22)
    fl = 0.6 + 0.6 * fl / fl.max()
    e = np.minimum(1, t / 0.05) * np.where(t < sec * 0.62, 1, np.clip((sec - t) / (sec * 0.38), 0, 1) ** 1.6)
    y = e * fl * (bp(x, 170, 620) + 0.6 * bp(x, 620, 1700) + (0.24 + side) * bp(x, 1700, 5200))
    c = zeros(sec)
    crackle(c, r, int(36 * sec), 500, 2600, 1.2, (0.002, 0.011))
    return y + 0.5 * c * e


def gust(name):
    r = F.rng_for('p4.' + name)
    y = zeros(1.75)
    add(y, fire_gust(r, 1.6), 0)
    add(y, 1.3 * thud(0.3, 84, 0.07), 0)
    return out(y, r, 0.8, 2400, 0.14)


def gust_split(name):
    """the same fire on his shield: it hisses to one side (the table lays one left and one right) over a ringing plate"""
    r = F.rng_for(name)
    y = zeros(1.0)
    add(y, fire_gust(r, 0.95, 0.75), 0)
    add(y, 0.7 * sizzle(r, 0.8, 2600, 7600, 0.4), 0.02)
    add(y, 0.35 * metal(r, 0.9, 430, ((1, 1, 0.4), (1.5, 0.6, 0.3), (2.3, 0.4, 0.2))) * (0.7 + 0.3 * np.sin(TAU * 13 * tt(0.9))), 0)
    return out(y, r, 0.6, 3000, 0.12)


# ───────────────────────────── plates, clasp, relief ─────────────────────────────
def plate_turn(name):
    r = F.rng_for(name)
    y = zeros(0.75)
    add(y, metal(r, 0.6, 1900, ((1, 1, 0.16), (1.5, 0.4, 0.1), (2.41, 0.3, 0.06), (0.5, 0.18, 0.08))) * (0.8 + 0.2 * np.sin(TAU * 17 * tt(0.6))), 0.05)
    add(y, 0.4 * metal(r, 0.05, 820, ((1, 1, 0.01), (2.2, 0.6, 0.006))), 0)
    return out(y, r, 0.8, 4200, 0.25)


def clasp_open(name):
    """one clear high bell note (A6 over D) above a spring that lets go"""
    r = F.rng_for(name)
    y = zeros(2.1)
    t = tt(2.0)
    for q, g, d in ((1, 1, 0.62), (2.003, 0.36, 0.36), (2.98, 0.2, 0.2), (4.2, 0.12, 0.1), (0.5, 0.34, 0.5)):
        add(y, g * ex(t, d, 0.0015) * np.sin(TAU * D5 * 3 * q * t + r.random() * 6), 0.045)
    s = tt(0.3)
    add(y, 0.45 * np.exp(-s / 0.07) * np.sin(TAU * (410 * s + 9 * np.sin(TAU * 27 * s))) + 0.5 * np.exp(-s / 0.004) * hp(noise(r, 0.3), 2000), 0)
    return out(y, r, 1.6, 4200, 0.3)


def clasp_shut(name):
    r = F.rng_for(name)
    y = zeros(0.22)
    for at, g, f in ((0, 0.7, 1250), (0.045, 1, 880)):
        add(y, g * (metal(r, 0.1, f, ((1, 1, 0.012), (1.9, 0.7, 0.008), (0.4, 0.8, 0.012))) + 0.6 * bp(noise(r, 0.1), 1500, 6000) * ex(tt(0.1), 0.002, 0.0002)), at)
    return out(y, r, 0.25, 2600, 0.08)


def relief_note(name):
    """a low bronze note (D4 with its upper parts) and a breath that is let out at last"""
    r = F.rng_for(name)
    y = zeros(2.9)
    t = tt(2.8)
    for q, g, d in ((0.5, 0.5, 0.95), (1, 1, 0.8), (1.19, 0.3, 0.45), (1.5, 0.42, 0.5), (2, 0.7, 0.44), (3.01, 0.34, 0.26), (4.1, 0.2, 0.15)):
        add(y, g * ex(t, d, 0.006) * np.sin(TAU * D5 / 2 * q * (1 + 0.0012 * np.sin(TAU * 0.9 * t)) * t + r.random() * 6), 0)
    b = tt(1.5)
    x = noise(r, 1.5)
    add(y, 0.75 * hump(b, 0.2, 1.4) * (bp(x, 420, 1000) + 0.6 * bp(x, 1300, 2600)), 0.55)
    return out(y, r, 2.0, 2400, 0.35)


# ───────────────────────────── the captain, the light, the dawn ─────────────────────────────
def ray_light(name):
    r = F.rng_for(name)
    y = zeros(1.0)
    t = tt(0.9)
    for q, g, d in ((1, 1, 0.26), (2.0, 0.5, 0.18), (3.0, 0.24, 0.1), (5.02, 0.1, 0.05)):
        add(y, g * ex(t, d, 0.01) * np.sin(TAU * D5 * q * t + r.random() * 6), 0)
    add(y, 0.3 * hump(tt(0.35), 0.2) * bp(noise(r, 0.35), 3000, 8000), 0)
    return out(y, r, 1.2, 4200, 0.3)


def axe_stick(name):
    r = F.rng_for(name)
    y = zeros(1.35)
    add(y, 1.2 * thud(0.4, 64, 0.08, 2.6), 0)
    add(y, 1.0 * bp(noise(r, 0.12), 300, 3000) * ex(tt(0.12), 0.014, 0.0004), 0)
    t = tt(1.1)
    add(y, 0.8 * metal(r, 1.1, 340, ((1, 1, 0.42), (1.62, 0.7, 0.34), (2.71, 0.45, 0.2), (4.4, 0.25, 0.1))) * (0.6 + 0.4 * np.sin(TAU * np.cumsum(19 - 7 * t) / SR)), 0.015)
    dirt(r, y, 0.02, 0.4, 26, 0.8)
    return out(y, r, 1.0, 2300, 0.2)


def charge_scrape(name):
    r = F.rng_for(name)
    y = zeros(1.05)
    for at in (0, 0.5):
        t = tt(0.38)
        x = noise(r, 0.38)
        gr = lp(np.abs(noise(r, 0.38)) ** 2, 70)
        c = metal(r, 0.38, 760, ((1, 1, 9), (1.37, 0.8, 9), (2.21, 0.6, 9))) * (0.4 + gr / gr.max())
        add(y, (0.85 if at == 0 else 1) * hump(t, 0.55, 1.2) * (bp(x, 500, 2400) * (0.4 + gr / gr.max()) + 0.22 * c + 0.3 * bp(x, 2600, 6000)), at)
    return out(y, r, 0.7, 2800, 0.15)


def dawn_line(name):
    r = F.rng_for(name)
    y = zeros(1.9)
    t = tt(1.8)
    s = saw(D5 / 4 * (1 + 0.003 * np.sin(TAU * 5 * t)), t) + 0.8 * saw(D5 / 4 * 1.004, t) + 0.8 * saw(D5 / 2 * 0.998, t)
    add(y, np.sin(np.pi * t / 1.8) ** 0.8 * (lp(hp(s, 230, 1), 1100, 1) + 0.12 * bp(noise(r, 1.8), 900, 3000)), 0)
    return out(y, r, 1.6, 1800, 0.35)


def dawn_note(name):
    r = F.rng_for(name)
    y = zeros(1.9)
    t = tt(1.8)
    for q, g, d in ((1, 1, 0.6), (0.5, 0.4, 0.8), (1.19, 0.2, 0.3), (2, 0.7, 0.36), (3.01, 0.35, 0.2), (4.2, 0.2, 0.1), (5.6, 0.1, 0.06)):
        add(y, g * ex(t, d, 0.003) * np.sin(TAU * D5 * q * t + r.random() * 6), 0)
    return out(y, r, 1.7, 3200, 0.3)


def dawn_wall(name):
    """many iron feet, one step"""
    r = F.rng_for(name)
    y = zeros(1.0)
    for i in range(22):
        at = abs(0.016 * r.standard_normal())
        add(y, (0.4 + 0.6 * r.random()) * (thud(0.16, 88 + 40 * r.random(), 0.035, 2.4) + 0.35 * metal(r, 0.16, 700 + 900 * r.random(), ((1, 1, 0.022), (1.6, 0.7, 0.014)))), at)
    dirt(r, y, 0.02, 0.3, 20, 1.2)
    return out(y, r, 1.4, 2000, 0.3)


def dawn_fall(name):
    r = F.rng_for(name)
    y = zeros(3.4)
    add(y, 1.0 * metal(r, 2.6, D5 * 2, [(q, g, d * 1.7) for q, g, d in ANVIL]), 0)
    add(y, 0.7 * metal(r, 3.0, D5, ((1, 1, 0.9), (2, 0.6, 0.6), (0.5, 0.7, 1.0), (1.5, 0.4, 0.6))), 0)
    add(y, 1.9 * thud(0.7, 58, 0.14, 2.6), 0)
    add(y, 0.9 * bp(noise(r, 0.1), 700, 7000) * ex(tt(0.1), 0.007, 0.0003), 0)
    dirt(r, y, 0.05, 0.9, 40, 0.7)
    return out(y, r, 3.0, 2200, 0.5)


LOOPS = {'furnace': (furnace, 10, '20k'), 'bellows': (bellows, 9, '20k'), 'links': (links_loop, 12, '20k')}
SINGLES = {'anvil': (anvil, 1), 'anvil_note': (anvil_note, 1), 'wood_crack_far': (wood_crack_far, 2), 'horse_breath': (horse_breath, 2)}
# name -> (function, variants). The rare singles of the beds that a rule calls too stand here once: the ambience takes them from this bank
STEPS = {'iron_dull': (iron_dull, 3), 'iron_glow': (iron_glow, 3), 'hook_throw': (hook_throw, 1), 'hook_shield': (hook_shield, 1), 'shield_set': (shield_set, 1), 'shield_bash': (shield_bash, 2), 'shield_ram': (shield_ram, 1),
         'molten_drop': (molten_drop, 2), 'heat_rise': (heat_rise, 1), 'slab_slide': (slab_slide, 1), 'thaw_fire': (thaw_fire, 1), 'portcullis': (portcullis, 1), 'grate_fall': (grate_fall, 1), 'big_chain': (big_chain, 1), 'valve': (valve, 1),
         'gust_warn': (gust_warn, 1), 'fire_gust': (gust, 1), 'gust_split': (gust_split, 2), 'plate_turn': (plate_turn, 1), 'clasp_open': (clasp_open, 1), 'clasp_shut': (clasp_shut, 1), 'relief_note': (relief_note, 1),
         'iron_groan': (iron_groan, 2), 'plates_rattle': (plates_rattle, 2), 'quench': (quench, 1),
         'ray_light': (ray_light, 1), 'axe_stick': (axe_stick, 1), 'charge_scrape': (charge_scrape, 1), 'dawn_line': (dawn_line, 1), 'dawn_note': (dawn_note, 1), 'dawn_wall': (dawn_wall, 1), 'dawn_fall': (dawn_fall, 1)}
# the whole chapter's sounds may weigh 0.4 MB: a tail ends where it says nothing more (name -> seconds, the last third fades), and what has no bright edge is written at 24 kHz
LEN = {'hook_throw': 1.1, 'hook_shield': 0.95, 'shield_set': 0.8, 'shield_ram': 1.2, 'heat_rise': 0.85, 'slab_slide': 1.6, 'thaw_fire': 1.7, 'portcullis': 2.0, 'grate_fall': 1.2, 'big_chain': 1.75, 'valve': 2.2, 'gust_warn': 0.62, 'fire_gust': 1.75,
       'gust_split': 1.05, 'plate_turn': 0.75, 'clasp_open': 1.9, 'relief_note': 2.6, 'iron_groan': 1.9, 'plates_rattle': 0.65, 'quench': 1.35, 'ray_light': 1.1, 'axe_stick': 1.35, 'charge_scrape': 1.15, 'dawn_line': 2.0, 'dawn_note': 1.6,
       'dawn_wall': 1.2, 'dawn_fall': 3.0, 'wood_crack_far': 1.5, 'horse_breath': 1.3}
BRIGHT = ('iron_glow', 'plate_turn', 'clasp_open', 'clasp_shut', 'molten_drop', 'gust_split', 'hook_shield', 'shield_bash', 'ray_light')


def trimmed(fn, sec):
    def f(name):
        y = np.asarray(fn(name), dtype=np.float64)[:int(sec * SR)].copy()
        m = len(y) // 3
        y[-m:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(m) / m)
        return y
    return f


for T in (SINGLES, STEPS):
    for k_ in T:
        if k_ in LEN:
            T[k_] = (trimmed(T[k_][0], LEN[k_]), T[k_][1])
