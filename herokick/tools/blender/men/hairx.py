# hairx.py <이름[:세모][:옵션…]> …: 받은 두상에서 머리카락만 떼어 공통 머리(평균 얼굴)에 맞춘 낮은 겉면 + 회색 그림 + 두피 가림판 → tmp/hair/<이름>.*
#   옵션: top=.97 pw=1.15 (민 옆의 맨 위 짙기와 옅어지는 빠르기), thin=2.0 (이보다 얇은 mm 는 두피 그림으로), long (목 · 어깨까지 내려온다), scalp=0 … (블렌더 파이썬)
import sys, os, json, numpy as np; sys.dont_write_bytecode = True
import bpy, fast, face2 as F
from unwrap import unwrap
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from PIL import Image
B = F.B; OUT = B + 'tmp/hair/'; os.makedirs(OUT, exist_ok=True); sm = F.sm; MEAN = F.common['mean']; n0 = F.n0; kind = F.kind; T0 = F.T; LOWT = np.asarray(F.common['T'])
def bend(Q, src, dst, s=.018):
    """낮은 머리 점의 옮김을 둘레로 번지게 (men.js 의 격자와 같은 셈)"""
    k = np.nonzero((kind == 0) & (MEAN[:n0, 1] > 1.545))[0]; a, d = src[k], (dst - src)[k]; o = np.empty_like(Q)
    for i in range(0, len(Q), 2000): r = np.linalg.norm(Q[i:i + 2000, None] - a[None], axis=2); g = np.exp(-((r - r.min(1, keepdims=True)) / s) ** 2); o[i:i + 2000] = (g @ d) / g.sum(1, keepdims=True)
    return Q + o
def bvh(V, T): return BVHTree.FromPolygons([tuple(map(float, v)) for v in V], [tuple(map(int, t)) for t in T])
def near(t, Q, maxd=.2):
    q, n, f, d = np.zeros((len(Q), 3)), np.zeros((len(Q), 3)), np.zeros(len(Q), int), np.full(len(Q), maxd)
    for i, p in enumerate(Q):
        h = t.find_nearest(Vector(p), maxd)
        if h[0] is not None: q[i], n[i], f[i], d[i] = h[0], h[1], h[2], h[3]
    return q, n, f, d
def signed(t, Q): q, n, f, d = near(t, Q); return np.where(((Q - q) * n).sum(1) >= 0, d, -d), n, q
def comp(g, on):
    """이어진 덩어리 번호"""
    lab = -np.ones(len(on), int); k = 0
    for s in np.nonzero(on)[0]:
        if lab[s] >= 0: continue
        st = [s]; lab[s] = k
        while st:
            a = st.pop()
            for b in g[1][g[0][a]:g[0][a + 1]]:
                if on[b] and lab[b] < 0: lab[b] = k; st.append(b)
        k += 1
    return lab
WY = [1.40, 1.46, 1.50, 1.53, 1.555, 2]; W4 = np.array([[1, 0, 0], [.55, .45, 0], [.12, .80, .08], [0, .53, .47], [0, 0, 1], [0, 0, 1]])
def hw(P): w = np.stack([np.interp(P[:, 1], WY, W4[:, k]) for k in range(3)], 1); w = np.round(w * 255).astype(int); w[:, 2] += 255 - w.sum(1); return w.astype(np.uint8)
def run(man, tris=1200, thin=2.0, long=0, grow=2, side=1, dark=.62, sink=2.4, clear=2.2, ymin=1.575, keep=0, gam=.75, earfree=1, base=3.2, rounds=60, fs=0, fb=0, full=0, fade=-1, zcut=9, top=.97, pw=1.15, **_):
    r = np.load(B + 'tmp/raw_%s.npz' % man); z = np.load(F.OUT + man + '.npz'); V, T, U, IM = r['V'].astype(float), r['T'].astype(int), r['U'], r['im']; nv = len(V); g = fast.graph(T, nv)
    C = np.zeros((nv, 3)); n = np.zeros(nv); c3 = fast.tex(IM, U)
    for k in range(3): np.add.at(C, T[:, k], c3[:, k]); np.add.at(n, T[:, k], 1)
    C /= np.maximum(n, 1)[:, None]; tone = z['tone']; L = F.lum(C) / F.lum(tone); N = F.vnorm(V, T); sat = (C.max(1) - C.min(1)) / np.maximum(C.max(1), 1)
    P0 = z['P'][:n0]; ear3 = np.load(B + 'tmp/g0.npz')['EARM'] if earfree else None; mt = bvh(MEAN[:n0], T0); none = np.zeros(nv, bool); Q = bend(V, P0, MEAN[:n0]); d, dn, dq = signed(mt, Q); y, zz, x = Q[:, 1], Q[:, 2], Q[:, 0]
    Ls = fast.relax(L, L, none, g, 3); face = (y < 1.700) & (zz > .055) & (np.abs(x) < .062); front = (y < 1.63) & (zz > .0)
    ez = (np.abs(x) > .056) & (y > 1.572) & (y < 1.668) & (zz > -.046) & (zz < .022) & ((d > .0030) | (dn[:, 2] < -.2) | (y < 1.64)) if earfree else none
    h = (L < dark) & (y > (1.40 if long else ymin)) & ~(face & (d < .0035)) & ~(front & (d < .004)) & ~ez; h |= (d > .008) & (y > 1.70); h &= ~((zz > zcut) & (y < 1.635))
    lab = comp(g, h); big = np.bincount(lab[lab >= 0]); on = np.isin(lab, np.nonzero(big > 250)[0]) & (lab >= 0); s = fast.relax(on.astype(float), on.astype(float), none, g, 6); on = s > .5
    def plug(m, n, w):
        c = comp(g, ~m & w); q = np.bincount(c[c >= 0]) if (c >= 0).any() else np.zeros(1, int); return m | ((c >= 0) & (q[np.maximum(c, 0)] < n))
    up_ = (y > 1.60) & (zz < .05) & ~ez; on = plug(on, 2500, np.ones(nv, bool)) & (on | up_)          # 숱 안의 작은 구멍은 메운다
    # 이 사람의 두개골 → 공통 두개골: 민 데(살이 비치는 데)는 두피에 붙이고, 짙은 머리는 두피 위로 — 결은 그대로 두고 통째로 부드럽게 민다
    ln = np.where(fs > 0, fb + (fs - fb) * sm(-.075, -.005, zz), -9.); low_ = y < ln - .004
    fixa = (~on | low_) & ~ez & ((Ls > .45) | low_) & (y > 1.585) & (zz < .055) & (np.abs(d) < .014) & (dn[:, 1] > -.5); fixb = face | front | (zz > .06) & ~on; need = np.where(on & ~ez, base / 1000 * (np.maximum(sm(.40, .26, Ls), sm(.80, .60, Ls)) if full else sm(.40, .26, Ls)) * sm(ln - .004, ln + .014, y) + .0004, -1.); p = np.zeros(nv); far = np.abs(d) > .025
    for _ in range(int(rounds)): p = fast.relax(p, np.where(fixa, -d, 0.), fixa | fixb, g, 10, .9985); lift = on & ~far; p[lift] = np.maximum(p[lift], (need - d)[lift])
    p = fast.relax(p, p, none, g, 8); Q = Q + dn * p[:, None]; d, dn, dq = signed(mt, Q)
    # 두께: 얇은 데는 두피 그림
    thick = fast.relax(d, d, none, g, 8); thin = min(thin, .9) if full else thin; body = on & (thick > thin / 1000) & (y > ln); lab = comp(g, body); big = np.bincount(lab[lab >= 0]); body = (lab >= 0) & np.isin(lab, np.nonzero(big > max(400, big.max() * .06))[0]); s = fast.relax(body.astype(float), body.astype(float), none, g, 5); body = s > .45; body = plug(body, 2500 if full else 900, y > ln) & (body | up_)
    QA, La = Q, L; ring = body.copy()
    for _ in range(int(grow)): t = ring[T].any(1); ring[T[t].ravel()] = True
    ring &= ~ez; tk = ring[T].all(1); vs = np.unique(T[tk]); m = -np.ones(nv, int); m[vs] = np.arange(len(vs)); Q, HT = Q[vs].copy(), m[T[tk]]; gh = fast.graph(HT, len(Q)); d2, n2 = d[vs], dn[vs]
    e = np.vstack([HT[:, [0, 1]], HT[:, [1, 2]], HT[:, [2, 0]]]); e.sort(1); u, ct = np.unique(e, axis=0, return_counts=True); bd = np.zeros(len(Q), bool); bd[u[ct == 1].ravel()] = True; free = np.abs(d2) > .009
    want = np.where(bd & ~free, -sink / 1000, np.where(body[vs], np.maximum(d2, clear / 1000), np.maximum(np.minimum(d2, .001), -sink / 1000))); push = np.where(np.abs(d2) > .03, 0, want - d2); ps = fast.relax(push, push, bd & ~free, gh, 4); ps = np.where(body[vs] & (d2 < .02) & ~bd, np.maximum(ps, clear / 1000 * .8 - d2), ps); ps[bd & ~free] = push[bd & ~free]; Q = Q + n2 * ps[:, None]
    # 낮추기
    me = bpy.data.meshes.new('h'); me.from_pydata([tuple(v) for v in Q], [], [tuple(int(k) for k in t) for t in HT]); o = bpy.data.objects.new('h', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    sm_ = o.modifiers.new('s', 'SMOOTH'); sm_.factor = .5; sm_.iterations = 2; dc = o.modifiers.new('d', 'DECIMATE'); dc.ratio = min(1, tris / len(HT)); dc.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; LP = np.array([v.co[:] for v in me.vertices]); LT = np.array([p.vertices[:] for p in me.polygons])
    ok = np.linalg.norm(np.cross(LP[LT[:, 1]] - LP[LT[:, 0]], LP[LT[:, 2]] - LP[LT[:, 0]]), axis=1) > 1e-10; LT = LT[ok]
    # 낮추며 두피 속으로 들어간 데는 도로 민다 (가장자리는 빼고)
    e = np.vstack([LT[:, [0, 1]], LT[:, [1, 2]], LT[:, [2, 0]]]); e.sort(1); u, ct = np.unique(e, axis=0, return_counts=True); bd_ = np.zeros(len(LP), bool); bd_[u[ct == 1].ravel()] = True
    nb_ = np.zeros(len(LP), bool); nb_[LT[bd_[LT].any(1)].ravel()] = True; in_ = ~bd_[LT].any(1)                # 가장자리와 닿은 데는 그대로 (턱이 지지 않게)
    for _ in range(4):
        dv, nv_, _ = signed(mt, LP); dc_, _, _ = signed(mt, LP[LT].mean(1)); lk = np.zeros(len(LP)); np.maximum.at(lk, LT.ravel(), np.repeat(np.clip(.0012 - dc_, 0, .006) * in_, 3)); lk = np.where(bd_ | (np.abs(dv) > .03), 0, np.maximum(lk, np.where(nb_, 0, np.clip(clear / 1000 * .7 - dv, 0, .006))))
        LP = LP + nv_ * lk[:, None]
    # 안쪽(두피 밑)에 다 묻힌 세모는 버린다
    cen = LP[LT].mean(1); dc_, _, _ = signed(mt, cen); dv, _, _ = signed(mt, LP); drop = (dv[LT] < -.0008).all(1); LT = LT[~drop]; gl = fast.graph(LT, len(LP)); cl = comp(gl, np.isin(np.arange(len(LP)), LT)); nt = np.bincount(cl[LT[:, 0]], minlength=cl.max() + 1); LT = LT[nt[cl[LT[:, 0]]] >= 24]; W, H = 1024, 512; uvp, isl, _ = unwrap(LP, LT, W, H); uv = uvp / [W, H]
    # 굽기: 옮긴 높은 겉면에서 밝기 · 가림
    HN = F.vnorm(Q, HT); ht = bvh(Q, HT); lv = F.lum(C[vs]); P2 = np.stack([uvp[..., 0], uvp[..., 1], np.zeros(uv.shape[:2])], -1).reshape(-1, 3); idx, bb, _ = fast.raster(P2, np.arange(len(P2)).reshape(-1, 3), W, H, cull=False); at = idx >= 0; k = idx[at]; pos = (LP[LT[k]] * bb[at][..., None]).sum(1); q, _, f, _ = near(ht, pos, .02)
    a = Q[HT[f]]; v0, v1, v2 = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0], q - a[:, 0]; d00, d01, d11, d20, d21 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1), (v2 * v0).sum(1), (v2 * v1).sum(1); den = d00 * d11 - d01 ** 2 + 1e-20; b1 = (d11 * d20 - d01 * d21) / den; b2 = (d00 * d21 - d01 * d20) / den; bc = np.clip(np.stack([1 - b1 - b2, b1, b2], 1), 0, 1); bc /= bc.sum(1, keepdims=True); uu = (U[tk][f] * bc[..., None]).sum(1); lc = F.lum(fast.tex(IM, uu))
    hd = lambda V_: fast.relax(V_, V_, np.zeros(len(V_), bool), gh, 30); cav = ((Q - hd(Q)) * HN).sum(1); cv_ = (cav[HT[f]] * bc).sum(1); gr = np.zeros((H, W)); wt = np.zeros((H, W), bool)
    med = np.median(lc); val = .5 * (np.clip(lc, 4, None) / med) ** gam; val = np.clip(val * (1 + np.clip(cv_ / .0022, -1, 1) * .22), .10, .95); gr[at] = val; wt[at] = True; fil = F.fill(np.repeat(gr[..., None], 3, 2) if False else gr[..., None], wt) if False else None
    im = np.where(wt, gr, 0); w = wt.astype(float)
    for s_ in (1, 2, 5, 14): b_ = F.fblur(im * w, s_); ww = F.fblur(w, s_); gfill = b_ / np.maximum(ww, 1e-5); new = (w == 0) & (ww > .02); im = np.where(new, gfill, im); w = np.where(new, 1., w)
    im = np.where(w > 0, im, .5); Image.fromarray(np.clip(im * 255, 0, 255).astype(np.uint8)).resize((512, 256), Image.BOX).save(OUT + man + '.png')
    # 점 나누기 (uv 솔기), 법선은 높은 겉면을 고르게 한 것
    key = np.concatenate([LT.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 4096).astype(int)], 1); uq, inv_ = np.unique(key, axis=0, return_inverse=True); P3 = LP[uq[:, 0]]; uv3 = uq[:, 1:] / 4096.; T3 = inv_.reshape(-1, 3)
    SN = fast.relax(HN, HN, np.zeros(len(HN), bool), gh, 5); SN /= np.linalg.norm(SN, axis=1, keepdims=True) + 1e-12; _, _, f3, _ = near(ht, P3, .05); N3 = SN[HT[f3]].mean(1); N3 /= np.linalg.norm(N3, axis=1, keepdims=True) + 1e-12; d3, _, _ = signed(mt, P3); al = sm(-.001, .005, d3)
    np.savez(OUT + man + '.npz', P=P3, N=N3, uv=uv3, T=T3, alpha=al, W=hw(P3))
    # 두피 가림판: 옮긴 겉면의 가까운 점이 어두운 만큼 + 머리카락 밑은 가득
    mp = MEANPOS[..., 1] > 1; ys, xs = np.nonzero(mp & (MEANPOS[..., 1] > 1.50)); skin_ = ~ez & ((y < 1.72) | on | (d > .006)); iq = np.nonzero(skin_ & (np.abs(d) < .03))[0]; ni, nd_ = fast.nearest(QA[iq], MEANPOS[ys, xs] + TN[ys, xs] * .001, .03, .003); okn = nd_ < .029
    hon = fast.relax(on.astype(float), on.astype(float), none, g, 4); Lq = fast.relax(La, La, none, g, 2); v_ = np.where(okn, sm(.84, .36, Lq[iq[np.maximum(ni, 0)]]) * sm(.15, .5, hon[iq[np.maximum(ni, 0)]]), 0); den = np.zeros((512, 512)); den[ys, xs] = v_
    # 머리가 나는 자리(귀를 돌아 목덜미까지)에서는 살빛보다 어두운 만큼 그대로, 읽지 못한 귀 둘레는 옆에서 번지게
    ht_ = np.zeros((512, 512)); ht_[ys, xs] = np.where(okn, sm(.86, .42, Lq[iq[np.maximum(ni, 0)]]), 0); vd = np.zeros((512, 512)); vd[ys, xs] = okn & (np.abs(d[iq[np.maximum(ni, 0)]]) < .02); vd *= HL > .02
    for s_ in (2, 5, 12, 25): q_ = F.fblur(ht_ * vd, s_) / np.maximum(F.fblur(vd, s_), 1e-4); t_ = (vd < .5) & (F.fblur(vd, s_) > .03) & mp; ht_ = np.where(t_, q_, ht_); vd = np.where(t_, 1., vd)
    ht_ = F.fblur(ht_ * mp, 1.2) / np.maximum(F.fblur(mp.astype(float), 1.2), .3); 
    if fade >= 0: ln2 = (fb + (fs - fb) * sm(-.075, -.005, _z)) if fs > 0 else np.full(_z.shape, 1.70); lo2 = np.maximum(_lo, np.interp(_z, [-.06, -.03, .01], [1.592, 1.655, 1.662])); q_ = np.clip((_y - lo2) / np.maximum(ln2 + .004 - lo2, .012), 0, 1); ht_ = fade + (top - fade) * q_ ** pw     # 이발기로 민 옆: 아래로 갈수록 옅다
    den = np.maximum(den * (1 - BACK), np.where(BACK > 0, np.maximum(ht_, .96 if full == 1 else full) * HL * BACK, 0) + den * (1 - BACK)) if 1 else den
    if side: xx = np.arange(512) - 255.25; w = sm(20, 60, -xx * side)[None, :] * .6; den = den * (1 - w) + den[:, ::-1] * w
    ear = z['ear']; den = np.where(F.dil(ear, 1), 0, den); tx = MEANPOS; ins = np.zeros((512, 512))
    tb = bvh(P3, T3)
    ys, xs = np.nonzero(mp & (tx[..., 1] > 1.60)); st = 3
    for yy, xk in zip(ys[::st], xs[::st]):
        p_ = Vector(tx[yy, xk]); n_ = Vector(TN[yy, xk]); hit = tb.ray_cast(p_ - n_ * .001, n_, .03)
        if hit[0] is not None: ins[yy, xk] = 1
    ins = F.fblur(ins * st, 3.0); den = np.maximum(den, sm(.45, .9, ins)); den = F.fblur(den, 1.1) / np.maximum(F.fblur(mp.astype(float), 1.1), .3) * mp
    # 솔기 밖으로 번지게, 가장자리는 옅게 · 짧은 털의 결
    w_ = mp.astype(float); e_ = F.fblur(w_, 1.0) > .999; o_ = den.copy(); k_ = e_ & mp
    for s_ in (2, 5, 12, 30): q_ = F.fblur(den * k_, s_) / np.maximum(F.fblur(k_.astype(float), s_), 1e-4); t_ = ~k_ & (F.fblur(k_.astype(float), s_) > .02); o_ = np.where(t_, q_, o_); den = np.where(t_, q_, den); k_ = k_ | t_
    mp = F.dil(mp, 12)
    soft = F.fblur(den, 5); fz = sm(.03, -.01, MEANPOS[..., 2]) ; den = den * (1 - fz) + np.minimum(den, sm(.28, .95, soft)) * fz
    fr = sm(.030, .050, MEANPOS[..., 2]) * mp; den = den * (1 - fr) + (den + den[:, ::-1]) / 2 * fr; den = den * (1 - fr) + sm(.30, .72, F.fblur(den, 5.0)) * fr                    # 이마 선은 매끈하게
    rn = np.random.default_rng(7).normal(0, 1, (512, 512)); rn = F.fblur(rn, .8); rn /= rn.std(); den = np.clip(den * (.955 + .05 * rn), 0, .97)
    Image.fromarray(np.clip(den * 255, 0, 255).astype(np.uint8)).save(OUT + man + '_scalp.png'); bpy.data.objects.remove(o); print(man, '받은 세모', int(tk.sum()), '→', len(T3), '점', len(P3), '낮은 끝', P3[:, 1].min().round(3), '높은 끝', P3[:, 1].max().round(3), '조각', isl, '채움', round(at.mean(), 2))
_q = MEAN[:n0]; MEANPOS = np.zeros((512, 512, 3)); TN = np.zeros((512, 512, 3)); TN[..., 1] = 1
_uv = F.common['uv'][:n0]; _P = np.stack([_uv[:, 0] * 512, _uv[:, 1] * 512, np.zeros(n0)], 1); _i, _b, _ = fast.raster(_P, T0, 512, 512, cull=False); _k = _i >= 0; _N = F.vnorm(_q, T0); MEANPOS[_k] = (_q[T0[_i[_k]]] * _b[_k][..., None]).sum(1); TN[_k] = (_N[T0[_i[_k]]] * _b[_k][..., None]).sum(1)
# 머리가 나는 자리: 관자놀이 · 구레나룻 · 귀 둘레 5 mm · 목덜미 (HL), 이마 선은 받은 대로 (BACK = 이마가 아닌 곳)
_y, _z = MEANPOS[..., 1], MEANPOS[..., 2]; _lo = np.interp(_z, [-.115, -.09, -.060, -.045, -.036, -.028, .004, .010, .024, .030, .046], [1.592, 1.592, 1.597, 1.606, 1.622, 1.640, 1.648, 1.640, 1.640, 1.664, 1.690]); HL = sm(-.004, .004, _y - _lo) * (_y > 1); BACK = sm(.044, .034, _z) * (_y > 1)
_er = np.zeros((512, 512)); _g = np.load(B + 'tmp/g0.npz')['EARM'] if os.path.exists(B + 'tmp/g0.npz') else None
_e2 = (F.EARM[F.TD] * F.bm).sum(2) > .30; HL = HL * (1 - F.fblur(F.dil(_e2 & (_y > 1), 3).astype(float), 1.2))
def view(man, tone=(176, 124, 98), hairc=(38, 31, 28)):
    """평균 얼굴에 얹어 다섯 쪽 + 받은 두상 다섯 쪽"""
    h = np.load(OUT + man + '.npz'); a = np.asarray(Image.open(OUT + man + '.png')).astype(float)[..., None] / 255; im = np.clip(a * 2, 0, 3) * np.array(hairc) * 1.7; sc = np.asarray(Image.open(OUT + man + '_scalp.png')).astype(float)[..., None] / 255 * .93; sk = np.ones((512, 512, 3)) * np.array(tone); sk = sk * (1 - sc) + np.array(hairc) * sc; U0 = np.stack([_uv[:, 0], 1 - _uv[:, 1]], 1)[T0]; HU = np.stack([h['uv'][:, 0], 1 - h['uv'][:, 1]], 1)[h['T']]; out = []; r = np.load(B + 'tmp/raw_%s.npz' % man); bx = (-.13, .13, 1.50, 1.84)
    def two(y, p): a_, za, _, _ = fast.shot(MEAN[:n0], T0, U=U0, im=sk, yaw=y, box=bx, ppm=1250, light=True, pitch=p); b_, zb, _, _ = fast.shot(h['P'], h['T'], U=HU, im=im, yaw=y, box=bx, ppm=1250, light=True, N=h['N'], pitch=p); return Image.fromarray(np.where((zb > za)[..., None], np.asarray(b_), np.asarray(a_)))
    V = ((0, 0), (-.7, 0), (-1.57, 0), (1.57, 0), (3.14, 0), (2.5, .7)); return fast.col([fast.row([fast.shot(r['V'], r['T'], U=r['U'], im=r['im'], yaw=y, box=bx, ppm=1250, pitch=p)[0] for y, p in V]), fast.row([two(y, p) for y, p in V])])
if __name__ == '__main__':
    R = []
    for a in sys.argv[1:]:
        m, *o = a.split(':'); k = {}
        for q in o: x, _, v = q.partition('='); k[x] = float(v) if v else 1
        if 'tris' in k: k['tris'] = int(k['tris'])
        for q in ('grow',): k[q] = int(k.get(q, 2))
        run(m, **k); R.append(view(m))
    fast.col(R).save(B + 'tmp/hair.jpg', quality=88)
