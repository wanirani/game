# turns the 3D edition to piece 4 in the tree given as argument: PIECE, the two file lists, the frozen ids. Run once.
import sys, re, json
R = sys.argv[1].rstrip('/') + '/'
def rd(p): return open(R + p, encoding='utf-8').read()
def wr(p, s): open(R + p, 'w', encoding='utf-8').write(s)
p = 'src/v2/data/index.js'; s = rd(p); assert s.count('export const PIECE = 2;') == 1, 'PIECE'; wr(p, s.replace('export const PIECE = 2;', 'export const PIECE = 4;'))
add = [l for l in rd('tools/v2/workflows/piece4/ship_add.txt').split('\n') if l.split('#')[0].strip()]
f = lambda l: l.split('#')[0].strip()
mus = [f(l) for l in add if f(l).startswith('assets/audio/')]; v2 = [f(l) for l in add if f(l).startswith('assets/v2/')]; rest = [l for l in add if f(l) not in mus and f(l) not in v2]; assert not rest, rest
why = {'sad': 'west_now', 's05': 'fort_now, dawn_road', 'prologue': 'west_past', 's15': 'forge_now', 'smith': 'forge_past', 'boss4': 'boss_gareth'}
s = rd('tools/deploy/web3d_ship.txt'); have = {f(l) for l in s.split('\n')}; new = [m for m in mus if m not in have]
if new:
    i = s.index('assets/audio/music/boss2.m4a'); j = s.index('\n', i) + 1
    s = s[:j] + ''.join(f'{m:<36}#   {why.get(m.split("/")[-1][:-4], "")}\n' for m in new) + s[j:]; wr('tools/deploy/web3d_ship.txt', s)
s = rd('tools/deploy/v2_ship.txt'); have = {f(l) for l in s.split('\n')}; new2 = [m for m in v2 if m not in have]
if new2:
    snd = [m for m in new2 if '/audio/' in m]; oth = [m for m in new2 if '/audio/' not in m]
    s = s.rstrip('\n') + '\n\n# ───── 5장 「새벽의 서약」 (2026-12-25) ─────\n# 인물 · 손에 드는 것 · 초상 · 그림 · 배경 사물 (%d)\n%s\n# 소리 (%d)\n%s\n' % (len(oth), '\n'.join(sorted(oth)), len(snd), '\n'.join(sorted(snd))); wr('tools/deploy/v2_ship.txt', s)
p = 'tools/v2/fixtures/piece4_ids.json'; s = rd(p); d = json.loads(s); d['frozen'] = True; wr(p, json.dumps(d, ensure_ascii=False, indent=1) + '\n' if s.startswith('{\n') else json.dumps(d, ensure_ascii=False))
print('PIECE 4 · music', len(new), '· files', len(new2), '· ids frozen')
