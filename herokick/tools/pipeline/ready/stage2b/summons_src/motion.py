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
    P['root'] = [k * 3.5 * math.cos(f - 2 * math.pi * .30), 0, 0]; return P, {'root': [0, k * (-.05 + .05 * math.cos(2 * (f - 2 * math.pi * .53))), 0]}
def row(u, k=1.0):
    """노 젓기: 담그기(z) 가 먼저, 젓기(y) 가 뒤따른다"""
    f = 2 * math.pi * u; P = {}
    for s, sg in (('l', 1), ('r', -1)):
        P['oars_' + s] = [0, 0, sg * (8 - 9 * math.cos(f)) * k]
        for i in range(1, 6): P[f'oar_{s}{i}'] = [0, sg * 24 * math.sin(f - .12 * (i - 3)) * k, 0]
    P['root'] = [2.2 * math.sin(f), 0, 1.6 * math.sin(f * .5)]; P['head'] = [-5 * math.sin(f), 0, 0]; P['flag'] = [0, 14 * math.sin(f * 2), 0]; return P, {}
if __name__ == '__main__':
    fn = {'gallop': gallop, 'row': row}[sys.argv[1]]; n = int(sys.argv[2]); r = [fn(i / n) for i in range(n)]
    print(json.dumps([a for a, _ in r])); print(json.dumps([b for _, b in r]))
