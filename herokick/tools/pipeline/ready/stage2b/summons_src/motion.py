"""motion.py — 소환물 움직임 식(게임에 옮길 그대로)과 검수 자세. python3 motion.py gallop 8 → shot.py 의 --poses / --moves"""
import json, math, sys
D = 180 / math.pi
LEGS = {'bl': (0.00, 36, 48), 'br': (0.12, 36, 48), 'fl': (0.45, 38, 72), 'fr': (0.57, 38, 72)}    # 위상(바퀴) · 허벅지 흔들기° · 접기°
def gallop(u, k=1.0):
    """u = 걸음 바퀴(0..1). 축은 전부 x. + 는 발굽이 뒤로 / 고개가 아래로. k = 세기(걷기 .45, 전력 1)"""
    f = 2 * math.pi * u; P = {}
    for n, (ph, A, K) in LEGS.items():
        t = f + 2 * math.pi * ph; P['leg_' + n] = [k * (A * math.cos(t) - 3), 0, 0]; P['shin_' + n] = [k * (K * max(0, math.sin(t)) + 4), 0, 0]
    P['head'] = [k * (4 + 8 * math.cos(f - 2 * math.pi * .42)), 0, 0]; P['tail'] = [k * (34 + 10 * math.sin(f)), 6 * k * math.sin(f), 0]
    P['root'] = [k * 3.5 * math.cos(f - 2 * math.pi * .30), 0, 0]; return P, {'root': [0, k * (.045 + .04 * (1 + math.cos(f - 2 * math.pi * .97))), 0]}      # u≈0 에서 네 발이 다 뜬다
def row(u, k=1.0):
    """노 젓기: 담그기(z) 가 먼저, 젓기(y) 가 뒤따른다"""
    f = 2 * math.pi * u; P = {}
    for s, sg in (('l', 1), ('r', -1)):
        P['oars_' + s] = [0, 0, sg * (8 - 9 * math.cos(f)) * k]
        for i in range(1, 6): P[f'oar_{s}{i}'] = [0, sg * 24 * math.sin(f - .12 * (i - 3)) * k, 0]
    P['rock'] = [2.2 * math.sin(f), 0, 1.6 * math.sin(f * .5)]; P['head'] = [-5 * math.sin(f), 0, 0]; P['flag'] = [0, 14 * math.sin(f * 2), 0]; return P, {}
def recoil(t):
    """쏜 뒤 t 초: 포신이 먼저 밀리고(0.06 s) 포가가 튀며 물러났다가(0.12 s) 돌아온다"""
    e = lambda a, b: max(0, min(1, (t - a) / (b - a))); out = lambda x: 1 - (1 - x) ** 3; sm = lambda x: x * x * (3 - 2 * x)
    b = out(e(0, .06)) * (1 - sm(e(.10, .42))); c = out(e(.02, .16)) * (1 - sm(e(.30, .85))); hop = math.sin(math.pi * e(.02, .26))
    back = .55 * c; w = -back / .75 * D; p = 7 * hop / D                                                    # 포가 다리 끝(z = -1.75)을 딛고 앞이 들린다
    return {'root': [-p * D, 0, 0], 'wheel_l': [w, 0, 0], 'wheel_r': [w, 0, 0]}, {'barrel': [0, -.06 * b, -.42 * b], 'root': [0, 1.75 * math.sin(p) + .03 * hop, -back + 1.75 * (math.cos(p) - 1)]}
if __name__ == '__main__':
    fn = {'gallop': gallop, 'row': row, 'recoil': recoil}[sys.argv[1]]; n = sys.argv[2]; r = [fn(float(x)) for x in n.split(',')] if ',' in n else [fn(i / int(n)) for i in range(int(n))]
    print(json.dumps([a for a, _ in r])); print(json.dumps([b for _, b in r]))
