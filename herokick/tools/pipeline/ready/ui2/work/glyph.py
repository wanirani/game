# 화면에 나온 글자가 두 글꼴에 다 있는가
import sys,json
from fontTools.ttLib import TTFont
D='/tmp/claude-0/s/784790624879/scratchpad/look/final/'
a=set(TTFont(D+'fonts/cut-black.woff2').getBestCmap());b=set(TTFont(D+'fonts/cut-text.woff2').getBestCmap())
t=json.load(open(D+'work/texts.json'))
for k,(c,s) in t.items():
    m=[x for x in s if ord(x)>32 and ord(x) not in (a if c else b)]
    if m: print(k[:50],c,m)
print(len(t),'texts')
