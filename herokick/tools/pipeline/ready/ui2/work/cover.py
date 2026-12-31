# src 전체의 글자(주석 뺌)가 새 글꼴에 있는가
import re,glob,sys
from fontTools.ttLib import TTFont
F='/tmp/claude-0/s/784790624879/scratchpad/look/final/';HK='/home/user/game/herokick/'
have=set(TTFont(F+'fonts/cut-text.woff2').getBestCmap())&set(TTFont(F+'fonts/cut-black.woff2').getBestCmap())
miss={}
for p in glob.glob(HK+'src/**/*.js',recursive=True)+glob.glob(HK+'src/**/*.json',recursive=True):
    s=open(p,encoding='utf8').read(); s=re.sub(r'/\*.*?\*/','',s,flags=re.S); s=re.sub(r'(^|[\s;{}(,])//[^\n]*','',s)
    for m in re.finditer(r"'(?:[^'\\\n]|\\.)*'|\"(?:[^\"\\\n]|\\.)*\"|`(?:[^`\\]|\\.)*`",s):
        for c in m.group(0):
            if ord(c)>126 and ord(c) not in have: miss.setdefault(c,set()).add(p[len(HK)+4:])
h={c:v for c,v in miss.items() if '가'<=c<='힣'}; o={c:v for c,v in miss.items() if c not in h}
print('한글 모자람',len(h),{c:sorted(v)[:2] for c,v in h.items()}); print('기호',{c:sorted(v)[:3] for c,v in o.items()})
