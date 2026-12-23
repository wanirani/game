# 화면에 실제로 나온 글자가 그 자리의 글꼴에 다 있는가.  glyph.py <texts.json>
# texts.json = { "아무 열쇠": [제목 글꼴인가(true · false), "화면의 글"], … }  화면을 도는 검사 스크립트가 모아 적는다
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fontlib import has

if len(sys.argv) < 2:
    sys.exit('쓰는 법: glyph.py <texts.json>')
face = {True: has('cut-black') | has('cut-black-more'), False: has('cut-text') | has('cut-text-more')}
T = json.load(open(sys.argv[1], encoding='utf8')); bad = 0
for cut, s in T.values():
    m = [c for c in s if ord(c) > 32 and c not in face[bool(cut)]]
    if m:
        bad += 1; print(s[:50], '(제목)' if cut else '(본문)', ' '.join(sorted(set(m))))
print(len(T), '글 ·', bad, '곳에서 글자가 모자람'); sys.exit(1 if bad else 0)
