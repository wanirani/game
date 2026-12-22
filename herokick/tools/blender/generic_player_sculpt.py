#!/usr/bin/env python3
"""generic_player_sculpt.py - the sculpted head and skull of the ordinary footballer (numpy only).

The head is a signed distance field built from soft blobs. generic_player.py shoots rays at it to place the
low-poly face, takes the vertex normals from its gradient, and the hair pieces measure their gap from the skull here.
GAME coordinates: +X = the player's left, +Y up, +Z front, metres, 1.8 m reference body (chin 1.535, crown 1.79).
Everything is symmetric in x, so the fields fold x first.
"""
import numpy as np


# ---------------------------------------------------------------- primitives (p = (n, 3))
def length(v):
    return np.sqrt(np.maximum((v * v).sum(-1), 1e-18))


def ellipsoid(p, c, r):
    q = (p - np.asarray(c, float))
    r = np.asarray(r, float)
    k0 = length(q / r)
    k1 = length(q / (r * r))
    return k0 * (k0 - 1.0) / k1


def capsule(p, a, b, ra, rb=None):
    """Segment with a radius that runs from ra to rb (close enough to a round cone for soft shapes)."""
    a = np.asarray(a, float); b = np.asarray(b, float)
    rb = ra if rb is None else rb
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0.0, 1.0)
    return length(p - a - t[:, None] * ab) - (ra + (rb - ra) * t)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b + (a - b) * h - k * h * (1.0 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def fold(p):
    q = np.array(p, float, copy=True)
    q[:, 0] = np.sqrt(q[:, 0] ** 2 + 9e-6)          # rounded, so that no crease runs down the middle
    return q


# ---------------------------------------------------------------- skull and head
def skull(p):
    """Bare cranium: what every hair piece sits on. Does not change with the build."""
    q = fold(p)
    d = ellipsoid(q, (0, 1.7000, -0.0120), (0.0775, 0.0890, 0.0985))
    d = smin(d, ellipsoid(q, (0, 1.7100, 0.0340), (0.0670, 0.0610, 0.0590)), 0.032)      # forehead
    d = smin(d, ellipsoid(q, (0.0120, 1.6740, -0.0520), (0.0590, 0.0560, 0.0500)), 0.034)  # back of the head
    return d


def head(p, b=0.0):
    """Head and neck. b = build: -1 slim, 0 normal, +1 big (only cheeks, jaw and neck move)."""
    q = fold(p)
    w = max(b, 0.0); s = max(-b, 0.0)
    ch = 1.0 + 0.08 * w - 0.035 * s
    d = skull(p)
    # face mass, cheekbones, jaw, chin
    d = smin(d, ellipsoid(q, (0, 1.6300, 0.0260), (0.0690 * ch, 0.0820, 0.0620)), 0.028)
    d = smin(d, ellipsoid(q, (0.0480 * ch, 1.6330, 0.0420), (0.0220, 0.0170, 0.0270)), 0.022)
    d = smin(d, capsule(q, (0.0455 * ch, 1.5960, 0.0040), (0.0110 * ch, 1.5560, 0.0670), 0.0188 + 0.003 * w, 0.0158 + 0.002 * w), 0.028)
    d = smin(d, capsule(q, (0.0560 * ch, 1.6450, -0.0020), (0.0455 * ch, 1.5960, 0.0040), 0.0170, 0.0184 + 0.002 * w), 0.026)
    d = smin(d, ellipsoid(q, (0, 1.5545, 0.0750), (0.0230, 0.0170, 0.0165)), 0.018)
    if w > 0:
        d = smin(d, ellipsoid(q, (0.0300, 1.5920, 0.0520), (0.0290, 0.0300, 0.0260 + 0.004 * w)), 0.022)
    # brow ridge, then eye sockets, then lids
    d = smin(d, capsule(q, (0.0080, 1.6800, 0.0835), (0.0460, 1.6840, 0.0620), 0.0105, 0.0095), 0.016)
    d = smax(d, -ellipsoid(q, (0.0325, 1.6610, 0.1030), (0.0235, 0.0145, 0.0200)), 0.014)
    d = smin(d, ellipsoid(q, (0.0325, 1.6600, 0.0715), (0.0175, 0.0125, 0.0150)), 0.006)
    # nose: bridge, tip, wings
    d = smin(d, capsule(q, (0, 1.6720, 0.0840), (0, 1.6240, 0.1050), 0.0082, 0.0108), 0.014)
    d = smin(d, ellipsoid(q, (0, 1.6190, 0.1080), (0.0130, 0.0108, 0.0122)), 0.009)
    d = smin(d, ellipsoid(q, (0.0128, 1.6145, 0.0985), (0.0084, 0.0076, 0.0100)), 0.007)
    # mouth: muzzle, lips, the line between them, the dip over the chin
    d = smin(d, ellipsoid(q, (0, 1.5880, 0.0690), (0.0320, 0.0250, 0.0260)), 0.018)
    d = smin(d, capsule(q, (0.0030, 1.5908, 0.0935), (0.0205, 1.5868, 0.0835), 0.0050, 0.0032), 0.006)
    d = smin(d, capsule(q, (0.0, 1.5786, 0.0932), (0.0175, 1.5816, 0.0840), 0.0062, 0.0036), 0.006)
    d = smax(d, -capsule(q, (0, 1.5846, 0.1000), (0.0235, 1.5842, 0.0905), 0.0016, 0.0012), 0.0040)
    d = smax(d, -capsule(q, (0, 1.5680, 0.1020), (0.0120, 1.5676, 0.0990), 0.0060, 0.0050), 0.010)
    # neck and its front muscles; the trapezius runs down under the collar
    n = 1.0 + 0.13 * w - 0.06 * s
    neck = capsule(q, (0, 1.4400, -0.0160), (0, 1.6000, -0.0120), 0.0570 * n, 0.0500 * n)
    neck = smin(neck, capsule(q, (0.0420 * n, 1.6000, -0.0200), (0.0120, 1.4700, 0.0290), 0.0130, 0.0125), 0.026)
    neck = smin(neck, capsule(q, (0.0140, 1.5650, -0.0420), (0.1050, 1.4480, -0.0480), 0.0230 * n, 0.0360 * n), 0.036)
    neck = smin(neck, ellipsoid(q, (0, 1.5200, 0.0330), (0.0120, 0.0130, 0.0110)), 0.014)
    return smin(d, neck, 0.014)


def normal(f, p, h=0.0022):
    n = np.empty_like(p)
    for k in range(3):
        e = np.zeros(3); e[k] = h
        n[:, k] = f(p + e) - f(p - e)
    return n / length(n)[:, None]


def shoot(f, o, d, tmax=0.5, steps=160, relax=0.85):
    """March rays from o along unit d until they touch f. -> points (rays that miss stay at their closest place)."""
    o = np.asarray(o, float); d = np.asarray(d, float)
    t = np.zeros(len(o)); best = np.full(len(o), 1e9); tb = t.copy()
    for _ in range(steps):
        v = f(o + d * t[:, None])
        better = np.abs(v) < best
        best = np.where(better, np.abs(v), best); tb = np.where(better, t, tb)
        if best.max() < 1e-5:
            break
        t = np.minimum(t + np.where(np.abs(v) < 1e-5, 0.0, v * relax), tmax)
    return o + d * tb[:, None]
