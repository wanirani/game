# 밤의 경기장을 팀 색 두 가지로: 고른 칸의 바탕
import numpy as np, os
from PIL import Image, ImageOps
exec(open('/tmp/claude-0/s/784790624879/scratchpad/look/final/work/art.py').read().split("RAMP=")[0].split('# 1)')[0].replace('import shutil',''))
RAMP={'kor':['#0c0307','#9c0f24','#e8283c','#fff'],'jpn':['#070512','#38229c','#6a48ee','#fff'],'chn':['#120501','#a84a00','#f2a900','#fff'],'fra':['#030816','#123ca4','#2b6cf2','#fff'],'eng':['#10040b','#95175e','#e53c94','#fff'],'ita':['#0a0412','#591b8a','#9a3fdc','#fff'],'gre':['#020f14','#076c82','#12b3cf','#fff'],'egy':['#120501','#a23604','#f2701a','#fff'],'dream':['#08090c','#3c4252','#9aa3b8','#fff']}
hx=lambda h:np.array([int((h+h[1:] if len(h)==4 else h)[i:i+2],16) for i in(1,3,5)],float)
im=ImageOps.grayscale(Image.open(RAW+'night.png').convert('RGB')).crop((560,0,2048,1152)); im=ImageOps.autocontrast(im,cutoff=.6).resize((930,720),Image.LANCZOS)
v=np.asarray(im,float)/255; v=np.clip(v*1.15,0,1)**.62; t=0
for k,c in RAMP.items():
    c=[hx(x) for x in c]; o=np.stack([np.interp(v,[0,.42,.78,1],[q[i] for q in c]) for i in range(3)],-1)
    n=save(Image.fromarray(o.astype('uint8')),f'night_{k}.webp',62); t+=n
print('night duo',t,'KB'); Image.open(ART+'night_kor.webp').save(O+'work/n.jpg')
