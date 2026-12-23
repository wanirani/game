# 메뉴 그림 도구가 함께 쓰는 길 · 색 · 저장. 게임 폴더 어디에 두어도 이 파일의 자리에서 뿌리를 찾는다.
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..', '..'))
ASSETS = os.path.join(ROOT, 'assets')
MENU = os.environ.get('HK_MENU_OUT') or os.path.join(ASSETS, 'ui', 'menu')           # 나온 그림이 놓이는 곳
INBOX = os.environ.get('HK_INBOX') or os.path.join(ROOT, 'tools', 'pipeline', '.work', 'inbox')   # 큰 원본 (git 에 없음)
RAW = os.environ.get('HK_MENU_RAW') or os.path.join(INBOX, 'menu')                    # 바탕 · 셔츠 원본 PNG (git 에 없음)

ROSTER = json.load(open(os.path.join(ROOT, 'src', 'data', 'roster.json'), encoding='utf8'))
TEAMS = {t['id']: t for t in ROSTER['teams']}
TEAM_OF = {h: t['id'] for t in ROSTER['teams'] for h in t['lineup']}
CAPTAINS = [t['captain'] for t in ROSTER['teams']]

# 두 색 사다리: 어둠 → 팀 색의 그늘 → 팀 색 → 밝음. 노랑 · 주황은 어둠을 붉은 갈색으로 보낸다(그대로 두면 탁한 올리브가 된다).
# 'duo' 는 동료 초상, 'night' 는 고른 칸의 바탕(밤의 경기장). 여기 없는 팀은 ramp_of() 가 팀 색에서 짓는다.
DUO = {
    'kor': ['#12040a', '#8c0f22', '#e2263a', '#ffd9d2'], 'jpn': ['#0a0718', '#35209a', '#6d4cf0', '#e4ddff'],
    'chn': ['#1c0802', '#9a4300', '#f0a800', '#fff0b8'], 'fra': ['#050a1c', '#123a9c', '#2b6cf2', '#d8e6ff'],
    'eng': ['#170510', '#8f165a', '#e53c94', '#ffdcee'], 'ita': ['#0e0518', '#561a86', '#9a3fdc', '#eedcff'],
    'gre': ['#03141a', '#07687c', '#12b3cf', '#d6fbff'], 'egy': ['#1a0702', '#9a3303', '#f2701a', '#ffe6cc'],
}
NIGHT = {
    'kor': ['#0c0307', '#9c0f24', '#e8283c', '#ffffff'], 'jpn': ['#070512', '#38229c', '#6a48ee', '#ffffff'],
    'chn': ['#120501', '#a84a00', '#f2a900', '#ffffff'], 'fra': ['#030816', '#123ca4', '#2b6cf2', '#ffffff'],
    'eng': ['#10040b', '#95175e', '#e53c94', '#ffffff'], 'ita': ['#0a0412', '#591b8a', '#9a3fdc', '#ffffff'],
    'gre': ['#020f14', '#076c82', '#12b3cf', '#ffffff'], 'egy': ['#120501', '#a23604', '#f2701a', '#ffffff'],
    'dream': ['#08090c', '#3c4252', '#9aa3b8', '#ffffff'],
}


def rgb(h):
    return [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def ramp_of(team, table):
    """표에 있으면 그 줄, 없으면 roster 의 팀 색에서 네 점을 짓는다 (새 팀)."""
    if team in table:
        return table[team]
    if team not in TEAMS:
        sys.exit('모르는 팀: %s (roster.json 의 teams[].id · dream)' % team)
    import colorsys
    h, s, v = colorsys.rgb_to_hsv(*[c / 255 for c in rgb(TEAMS[team]['colors']['primary'])])
    gold = .06 < h < .2; dark = h - .065 if gold else h                                # 노랑 · 주황의 그늘은 붉은 쪽으로
    if gold and h > .11:
        h -= .022                                                                     # 레몬빛은 불빛 색까지 당긴다
    pts = [(dark, min(1, s * 1.05), .08), (dark, min(1, s * 1.1), .60), (h, s, max(v, .9)), (h, s * (.0 if table is NIGHT else .16), 1)]
    return ['#%02x%02x%02x' % tuple(round(c * 255) for c in colorsys.hsv_to_rgb(a % 1, b, c)) for a, b, c in pts]


def ladder(v, stops, colors):
    """밝기 v(0…1) 를 네 색 사다리에 앉힌다."""
    import numpy as np
    from PIL import Image
    c = [np.array(rgb(x), float) for x in colors]
    return Image.fromarray(np.stack([np.interp(v, stops, [q[i] for q in c]) for i in range(3)], -1).astype('uint8'))


def save(im, name, q, method=6, **kw):
    p = os.path.join(MENU, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, quality=q, method=method, **kw)
    n = os.path.getsize(p)
    print('%-34s %4d x %-4d %6.1f KB' % (os.path.relpath(p, ROOT) if p.startswith(ROOT) else p, im.width, im.height, n / 1024))
    return n


def raw(name):
    p = os.path.join(RAW, name)
    return p if os.path.exists(p) else None


def heroes(ids):
    bad = [h for h in ids if h not in TEAM_OF]
    if bad:
        sys.exit('모르는 영웅: %s (roster.json 의 lineup)' % ', '.join(bad))
    return ids
