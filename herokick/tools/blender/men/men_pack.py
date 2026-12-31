# men_pack.py: src/ 의 얼굴 · 머리카락 · 수염 · 표시 → assets/chars/men/ (men.bin 형식 v2 와 webp). 인자: 판 이름
#   src/face_f##.npz (P N ec rim iris lip …) skin_f##.png brow_f##.png eye_f##.png · hair_h##.npz (P N uv T alpha W) hair_h##.png scalp_h##.png · beard_b##.png + thick · mark_*.png
import sys, os, json, struct, shutil, numpy as np
from PIL import Image
import tables as t
B = '../'; SRC = B + 'src/'; TMP = B + 'out/men.new/'; OUT = B + 'out/men/'; Q, Y0 = 100000.0, 1.62
shutil.rmtree(B + 'out/men.new', ignore_errors=True); os.makedirs(TMP)
c = np.load(SRC + 'common.npz'); nv = len(c['uv']); arrs, blob = {}, bytearray()
KIND = {'uint16': 'u16', 'int16': 'i16', 'uint8': 'u8', 'int8': 'i8'}
def put(name, a): a = np.ascontiguousarray(a); arrs[name] = [len(blob), int(a.size), KIND[a.dtype.name]]; blob.extend(a.tobytes()); blob.extend(b'\0' * (-len(blob) % 4))
i16 = lambda a, q=Q: np.round(a * q).clip(-32767, 32767).astype(np.int16)
def pos(P): P = P.copy(); P[:, 1] -= Y0; return i16(P)
i8n = lambda N: np.round(N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9) * 127).astype(np.int8)
u8 = lambda a: np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)
put('index', c['T'].astype(np.uint16).ravel()); put('uv', np.round(c['uv'] * 65535).clip(0, 65535).astype(np.uint16)); # 턱 밑 · 목 앞의 외곽선은 없앤다: 고개를 숙이면 턱의 껍데기가 목과 옷깃 위에 토막 난 줄로 비쳤다. 턱의 앞은 위로 갈수록 굵어진다
_m, _n = c['mean'], np.load(SRC + 'face_f00.npz')['N']; _s = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); _j = _s(1.615, 1.590, _m[:, 1]) * _s(-.045, -.020, _m[:, 2]); _k = 1 - _j * (1 - _s(-.12, .12, _n[:, 1]) * _s(1.538, 1.560, _m[:, 1])); _f = _s(1.560, 1.545, _m[:, 1]) * _s(.25, .7, _n[:, 2]); _k *= 1 - _f; _k[(np.abs(_m[:, 0]) < .036) & (_m[:, 1] < 1.612) & (_m[:, 1] > 1.572) & (_m[:, 2] > .07)] = 0
put('alpha', u8(c['alpha'] * _k)); put('weight', c['weight'].astype(np.uint8))
LO, HI, LG = [-.115, 1.54, -.14], [.115, 1.80, .145], (5, 7, 5); mean = c['mean']; sel = c['bend']
def lattice(low):
    a, d = mean[sel], (low - mean)[sel]; out = []
    for k in range(LG[2]):
        for j in range(LG[1]):
            for i in range(LG[0]):
                q = np.array(LO) + (np.array(HI) - LO) * [i / (LG[0] - 1), j / (LG[1] - 1), k / (LG[2] - 1)]; r = np.linalg.norm(a - q, axis=1); g = np.exp(-((r - r.min()) / .018) ** 2); out.append((d * g[:, None]).sum(0) / g.sum())
    return np.array(out)
head = {'v': 2, 'n': nv, 'eye': 37, 'eyeAt': [224, 2, 64, 40], 'q': Q, 'y0': Y0, 'slideMax': .005, 'lattice': {'lo': LO, 'hi': HI, 'n': LG}, 'faces': [], 'hair': [], 'beards': [], 'sliders': t.SLIDERS, 'marks': {}, 'mask': {}, 'arrays': arrs}
size = {'살': 0, '눈': 0, '눈썹': 0, '두피': 0, '머리': 0, '수염': 0, '표시': 0}
def save(im, name, kind, **k): im.save(TMP + name + '.webp', method=6, **k); size[kind] += os.path.getsize(TMP + name + '.webp')
def mask(name, kind, half=False, q=70):
    """가림판: 투명도 = 짙기 (검은 바탕). 비지 않은 네모만 잘라 담고 자리는 mask[이름] = [x, y, 너비, 높이] (512 칸). half = 절반 크기로 담는다"""
    im = Image.open(SRC + name + '.png').convert('L'); v = np.asarray(im) > 5
    if not v.any(): return False
    y, x = np.where(v.any(1))[0], np.where(v.any(0))[0]; x0, y0, x1, y1 = [int(k) for k in (x[0] // 2 * 2, y[0] // 2 * 2, min(512, (x[-1] + 2) // 2 * 2), min(512, (y[-1] + 2) // 2 * 2))]
    im = im.crop((x0, y0, x1, y1)); w, h = im.size; im = im.resize((w // 2, h // 2), Image.BOX) if half else im; e = Image.new('L', im.size, 0); save(Image.merge('RGBA', (e, e, e, im)), name, kind, quality=10, alpha_quality=q); head['mask'][name] = [x0, y0, w, h]; return True
for i in range(26):
    n = t.f(i); f = np.load(SRC + 'face_%s.npz' % n, allow_pickle=True); P = f['P']; put('p_' + n, pos(P)); put('n_' + n, i8n(f['N'])); put('l_' + n, i16(lattice(P), Q / 10)); m = json.loads(str(f['meta']))
    head['faces'].append({'id': n, 'fam': t.FAM[i], 'kin': t.FACE_KIN[i], 'tone': m.get('tone', t.TONE[i]), 'age': m.get('age', [20, 32]), 'iris': m['iris'], 'brow': n, 'deep': m.get('tone', t.TONE[i]) >= 4, 'top': round(float(P[:, 1].max()), 4), **({'lip': m['lip']} if m.get('lip') else {}), 'ec': f['ec'].round(5).tolist(), 'rim': f['rim'].round(2).tolist()})
    save(Image.open(SRC + 'skin_%s.png' % n).convert('RGB'), 'skin_' + n, '살', quality=m.get('q', 80)); mask('brow_' + n, '눈썹'); save(Image.open(SRC + 'eye_%s.png' % n).convert('RGBA'), 'eye_' + n, '눈', quality=88, alpha_quality=90)
for i in range(26):
    n = t.h(i); nm, kin, sil, fam, flip, band, hat, ln = t.HAIR[i]; H = dict(id=n, n=0, tris=0, kin=kin, sil=sil, fam=fam, flip=flip, band=band, hat=hat, bun=None, len=ln); mask('scalp_' + n, '두피', half=True, q=70)
    if os.path.exists(SRC + 'hair_%s.npz' % n):
        z = np.load(SRC + 'hair_%s.npz' % n); H['n'], H['tris'] = len(z['P']), len(z['T']); put('hi_' + n, z['T'].astype(np.uint16).ravel()); put('hp_' + n, pos(z['P'])); put('hn_' + n, i8n(z['N'])); put('hu_' + n, np.round(z['uv'] * 65535).clip(0, 65535).astype(np.uint16)); put('ha_' + n, u8(z['alpha'])); put('hw_' + n, z['W'].astype(np.uint8))
        if 'bun' in z: H['bun'] = [int(k) for k in z['bun']]
        save(Image.open(SRC + 'hair_%s.png' % n).convert('L').convert('RGB'), 'hair_' + n, '머리', quality=72)
    head['hair'].append(H)
for i, (nm, kin) in enumerate(t.BEARD):
    n = t.b(i); e = {'id': n, 'kin': kin, 'thick': 0}
    if i:
        mask('beard_' + n, '수염'); T = np.load(SRC + 'thick_%s.npy' % n); e['thick'] = round(float(T.max()) * 1000, 1)      # mm
        if T.max() > 0: put('bt_' + n, np.round(T * 1000 * 25).clip(0, 255).astype(np.uint8))        # 1 = 0.04 mm
    head['beards'].append(e)
for i in range(8): put('s_%d' % i, np.round(c['slide'][i] / .005 * 127).clip(-127, 127).astype(np.int8))
put('s_asym', np.round(c['asym'] / .005 * 127).clip(-127, 127).astype(np.int8))
for n, mul in json.load(open(SRC + 'marks.json')).items():
    if mask('mark_' + n, '표시'): head['marks'][n] = {'rect': head['mask'].pop('mark_' + n), 'mul': mul}
j = json.dumps(head, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-(len(j) + 8) % 4); open(TMP + 'men.bin', 'wb').write(b'HKMN' + struct.pack('<I', len(j)) + j + bytes(blob))
if os.path.exists(OUT): os.rename(OUT, B + 'out/men.old%d' % os.getpid()); 
os.rename(TMP, OUT); [shutil.rmtree(B + 'out/' + d) for d in os.listdir(B + 'out') if d.startswith('men.old')]
bn = os.path.getsize(OUT + 'men.bin'); print('men.bin', bn, '머리글', len(j), size, '모두', bn + sum(size.values()), '머리 세모', [h['tris'] for h in head['hair']])
A = os.environ.get('HK', '../herokick') + '/assets/chars/men/'; os.makedirs(A, exist_ok=True); [os.remove(A + f) for f in os.listdir(A)]; [os.link(OUT + f, A + f) for f in os.listdir(OUT)]
