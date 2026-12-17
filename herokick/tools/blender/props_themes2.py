"""themes2 세트 전체(빙판/화산/궁궐 돌마당/사막 유적 27종)를 다시 굽고 assets/props/index.themes2.json 을 쓴다.

    /opt/hk-venv/bin/python herokick/tools/blender/props_themes2.py              # 전부
    /opt/hk-venv/bin/python herokick/tools/blender/props_themes2.py ice_igloo    # 일부만 (색인은 전체를 다시 읽어 갱신)

테마별 스크립트(props_themes2_<theme>.py)는 단독으로도 돌릴 수 있지만 색인은 이 스크립트만 쓴다.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import props_themes2_common as cm          # noqa: E402  (bpy 를 먼저 올린다)
import hk_lowpoly as hk                    # noqa: E402
import props_themes2_ice as ice            # noqa: E402
import props_themes2_volcano as volcano    # noqa: E402
import props_themes2_palace as palace      # noqa: E402
import props_themes2_desert as desert      # noqa: E402

THEMES = (('ice', ice), ('volcano', volcano), ('palace', palace), ('desert', desert))
INDEX = os.path.join(cm.OUT, 'index.themes2.json')
KEYS = ('id', 'file', 'tris', 'size', 'theme', 'desc', 'anchor', 'emissive')


def entry_from_glb(theme, pr):
    """이미 구워진 GLB 에서 색인 항목을 다시 만든다 (일부만 다시 구울 때)."""
    path = os.path.join(cm.OUT, pr['id'] + '.glb')
    info = hk.inspect_glb(path)
    return dict(id=pr['id'], file=pr['id'] + '.glb', tris=info['tris'], size=[round(x, 2) for x in info['size']],
                theme=theme, desc=pr['desc'], anchor=pr.get('anchor', 'ground-centre'), emissive=bool(info['emissive']))


def main():
    only = [a for a in sys.argv[1:] if not a.startswith('-')]
    entries, bad = [], []
    for theme, mod in THEMES:
        todo = [pr for pr in mod.PROPS if not only or pr['id'] in only]
        built = {}
        if todo:
            hk.reset_scene()
            for e in cm.build(theme, mod.PROPS, [pr['id'] for pr in todo]):
                built[e['id']] = e
        for pr in mod.PROPS:
            e = built.get(pr['id']) or entry_from_glb(theme, pr)
            if e.get('problems'):
                bad.append((e['id'], e['problems']))
            budget = pr.get('budget')
            if budget and e['tris'] > budget:
                bad.append((e['id'], 'over budget %d > %d' % (e['tris'], budget)))
            entries.append({k: e[k] for k in KEYS})
    with open(INDEX, 'w', encoding='utf-8') as f:
        json.dump({'set': 'themes2', 'props': entries}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('INDEX %s  %d props  %d tris total' % (INDEX, len(entries), sum(e['tris'] for e in entries)))
    for b in bad:
        print('PROBLEM', b)
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
