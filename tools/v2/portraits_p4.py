#!/usr/bin/env python3
"""The busts of piece 4 (Bran's chapter) in the shape of the others (tools/v2/portraits_p2.py: 880 x 1168, crown to chin 484 rows, transparent round the person).
   python3 tools/v2/portraits_p4.py <dir with the generated pictures>     then: python3 tools/v2/portraits_fit.py
Sources: tools/higgsfield/manifest_piece4.json (bust_*). A beard is no chin: the row given is where the jaw ends under it. The helm is set by its horns, not by its crown."""
import sys
import numpy as np
import portraits_p2 as P
def rd(n):   # the green of the ground out of the fine hair: where the picture is not solid, green may not stand above red and blue; a thin green veil with almost no body goes
    p = P.rd(n); r, g, b, a = p[..., 0], p[..., 1], p[..., 2], p[..., 3]; m = np.maximum(r, b); over = np.clip(g - m, 0, 1); thin = a < 0.985; near = P.gaussian_filter(thin.astype(float), 6) > 0.02
    p[..., 1] = np.where(near, np.minimum(g, m + 0.01), g); p[..., 3] = np.where(near & thin, a * (1 - P.ss(0.03, 0.16, over)), a); return p
def widen(p, n, side):   # a shoulder that the picture's edge cuts off goes on for n columns: the cloth beside the edge mirrored, each column moved along the slope of the outline
    q = p if side == 'l' else p[:, ::-1]; top = lambda x: int(np.argmax(q[:, x, 3] > 0.5)); k = (top(0) - top(60)) / 60; o = np.zeros((p.shape[0], n, 4))
    for i in range(n):
        d = int(round(2 * k * (i + 1))); c = q[:, i + 1]; o[:, n - 1 - i] = np.concatenate([np.zeros((d, 4)), c[:p.shape[0] - d]]) if d > 0 else c
    q = np.concatenate([o, q], 1); return q if side == 'l' else q[:, ::-1]
if __name__ == '__main__':
    put = P.put
    put('bran', rd('b_bran'), 33, 500, 520, 0.6); put('bran__grim', rd('b_bran_grim'), 32, 530, 552, 0.6); put('bran__moved', rd('b_bran_moved'), 25, 570, 560, 0.6)
    put('gareth', rd('b_gareth_helm'), 26, 540, 560, 0.6); put('gareth__bare', rd('b_gareth'), 39, 560, 507, 0.58)
    put('osvin', rd('b_osvin'), 38, 470, 507, 0.58)
    try: put('greta', rd('b_greta'), 29, 566, 560, 0.56)
    except FileNotFoundError: print('greta: no picture yet')
    try:   # the two faces after the answer of the open pot: Hadwin I laughs (his calm bust is piece 1's), Osvin is moved
        put('hadwin1__laugh', widen(widen(rd('b_hadwin_laugh'), 90, 'l'), 90, 'r'), 44, 578, 603, 0.56); put('osvin__moved', widen(widen(rd('b_osvin_moved'), 60, 'l'), 60, 'r'), 32, 503, 560, 0.585)
    except FileNotFoundError: print('hadwin1__laugh, osvin__moved: no pictures yet')
