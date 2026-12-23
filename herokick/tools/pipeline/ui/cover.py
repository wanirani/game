# 게임 전체의 글자가 새 글꼴 두 벌에 있는가. 한글이 하나라도 모자라면 종료 코드 1 → fonts.py 로 다시 굽는다
import glob, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT
from fontlib import has

have = has('cut-black') & has('cut-text')
STR = re.compile(r"'(?:[^'\\\n]|\\.)*'|\"(?:[^\"\\\n]|\\.)*\"|`(?:[^`\\]|\\.)*`")
miss, seen = {}, 0
for p in [f for ext in ('js', 'json') for f in glob.glob(os.path.join(ROOT, 'src', '**', '*.' + ext), recursive=True)] + glob.glob(os.path.join(ROOT, 'css', '*.css')):
    s = re.sub(r'/\*.*?\*/', '', open(p, encoding='utf8').read(), flags=re.S)
    if p.endswith('.js'):
        s = re.sub(r'(^|[\s;{}(,])//[^\n]*', '', s)
    for m in STR.finditer(s):
        for c in m.group(0):
            if ord(c) > 126:
                seen += 1
                if c not in have:
                    miss.setdefault(c, set()).add(os.path.relpath(p, ROOT))
han = {c: sorted(v)[:3] for c, v in sorted(miss.items()) if '가' <= c <= '힣'}
etc = {c: sorted(v)[:3] for c, v in sorted(miss.items()) if c not in han}
print('본 글자 %d · 모자란 한글 %d %s' % (seen, len(han), han or ''))
print('모자란 기호 · 한자 %d (시스템 글꼴이나 붓 글꼴로 그려진다) %s' % (len(etc), etc or ''))
sys.exit(1 if han else 0)
