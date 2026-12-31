# 배경 · 두 색 초상 · 색 입힌 셔츠. 모두 우리 그림에서 굽는다
import json,os,glob
from PIL import Image, ImageOps, ImageFilter, ImageEnhance, ImageChops
import numpy as np
A='/home/user/game/herokick/assets/'; O='/tmp/claude-0/s/784790624879/scratchpad/look/final/'; RAW=O+'work/raw/'; ART=O+'art/'; C='/tmp/claude-0/s/784790624879/scratchpad/look/C/'
os.makedirs(ART+'duo',exist_ok=True); os.makedirs(ART+'big',exist_ok=True)
def save(im,name,q=80): im.save(ART+name,quality=q,method=6); return os.path.getsize(ART+name)//1024
# 1) 새 배경 (1600 x 900)
tot=0
for k in ['night','dawn','town','desk','locker','training','tunnel']:
    im=Image.open(RAW+k+'.png').convert('RGB').resize((1600,900),Image.LANCZOS); n=save(im,f'key_{k}.webp',74); tot+=n; print(k,n,'KB')
print('keys',tot)
b=Image.open(RAW+'ball.png').convert('RGBA'); bb=b.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); b=b.crop(bb); b.thumbnail((640,640),Image.LANCZOS); print('ball',b.size,save(b,'ball.webp',82))
s=Image.open(RAW+'shirt.png').convert('RGBA'); bb=s.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); s=s.crop(bb); s.thumbnail((640,760),Image.LANCZOS); print('shirt',s.size,save(s,'shirt.webp',84))
# 2) 두 색 초상: 어둠 → 팀 색 → 밝음 의 세 점 사다리. 노랑 · 주황은 어둠을 붉은 갈색으로 보내 탁한 올리브가 되지 않게
R=json.load(open('/home/user/game/herokick/src/data/roster.json'))
RAMP={'kor':['#12040a','#8c0f22','#e2263a','#ffd9d2'],'jpn':['#0a0718','#35209a','#6d4cf0','#e4ddff'],'chn':['#1c0802','#9a4300','#f0a800','#fff0b8'],'fra':['#050a1c','#123a9c','#2b6cf2','#d8e6ff'],
 'eng':['#170510','#8f165a','#e53c94','#ffdcee'],'ita':['#0e0518','#561a86','#9a3fdc','#eedcff'],'gre':['#03141a','#07687c','#12b3cf','#d6fbff'],'egy':['#1a0702','#9a3303','#f2701a','#ffe6cc']}
hx=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
def duo(h,team):
    im=Image.open(A+f'portraits/{h}.webp').convert('RGB'); g=ImageOps.autocontrast(ImageOps.grayscale(im),cutoff=1).resize((384,384),Image.LANCZOS)
    v=np.asarray(g,float)/255; v=v**1.12; p=[0,.38,.74,1]; c=[hx(x) for x in RAMP[team]]; o=np.stack([np.interp(v,p,[q[i] for q in c]) for i in range(3)],-1)
    Image.fromarray(o.astype('uint8')).save(ART+f'duo/{h}.webp',quality=70,method=6); return os.path.getsize(ART+f'duo/{h}.webp')
t=0
for T in R['teams']:
    for h in T['lineup']: t+=duo(h,T['id'])
print('duo',t//1024)
# 3) 주장 여덟과 메뉴에 서는 영웅: 큰 조각
import shutil
for f in glob.glob(C+'art/big_*.webp'): shutil.copy(f,ART+'big/'+os.path.basename(f)[4:])
def big(h,scale=1.6):
    im=Image.open(A+f'cutins/{h}.webp').convert('RGBA'); im=im.resize((int(im.width*scale),int(im.height*scale)),Image.LANCZOS)
    rgb=im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=2.2,percent=70,threshold=2)); rgb.putalpha(im.getchannel('A')); rgb.save(ART+f'big/{h}.webp',quality=80,method=5); return os.path.getsize(ART+f'big/{h}.webp')//1024
for h in ['achilles','spartacus','xiang_yu','gwanggaeto','heracles','jeanne_darc','tomoe_gozen','boudica','leonidas','roland','seondeok','king_arthur']:
    if not os.path.exists(ART+f'big/{h}.webp'): print(h,big(h))
