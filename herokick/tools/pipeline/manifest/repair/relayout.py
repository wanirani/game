# relayout.py <시트.png> <결과.png>: 붙어 선 네 면을 채우기로 떼어 간격을 벌린다. seeds(각 면의 몸 안 한 점)와 뒷모습을 오른쪽 반으로 거울상 만드는 부분은 헤라클레스 값이므로 영웅마다 고친다
import sys
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
a=Image.open(sys.argv[1]).convert('RGB'); r=np.asarray(a).astype(int); H,W=r.shape[:2]
bg=np.median(np.concatenate([r[:40].reshape(-1,3),r[-40:].reshape(-1,3)]),0); print('bg',bg)
m=(np.abs(r-bg).max(2)>16)
im=Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MedianFilter(5))
seeds=[(545,700),(1185,560),(1741,700),(2420,560)]; figs=[]
for i,s in enumerate(seeds):
    t=im.copy(); ImageDraw.floodfill(t,s,128); c=np.asarray(t)==128
    # fill holes: background reachable from the corner stays background
    inv=Image.fromarray(np.where(c,255,0).astype('uint8')); b=Image.new('L',(W+2,H+2),0); b.paste(inv,(1,1)); ImageDraw.floodfill(b,(0,0),77)
    c2=(np.asarray(b)[1:-1,1:-1]!=77)
    holes=c2&~c; print(i,c.sum(),'holes',holes.sum(),np.where(c2.any(0))[0][[0,-1]],np.where(c2.any(1))[0][[0,-1]])
    al=Image.fromarray((c*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8))
    xs=np.where(c.any(0))[0]; figs.append((a.crop((xs[0]-8,0,xs[-1]+9,H)),al.crop((xs[0]-8,0,xs[-1]+9,H)),xs[0]-8,c))
# back: mirror the right half
im2,al2,x0,c=figs[2]
ys=np.where(c.any(1))[0]; h=ys[-1]-ys[0]; ax=[]
for f in (.03,.06,.09,.55,.57,.59):
    x=np.where(c[int(ys[0]+f*h)])[0]; ax.append((x[0]+x[-1])/2)
axis=round(float(np.median(ax))); print('axis',ax,axis)
right=im2.crop((axis-x0,0,im2.width,H)); ra=al2.crop((axis-x0,0,im2.width,H))
w=right.width; nb=Image.new('RGB',(2*w,H)); na=Image.new('L',(2*w,H))
nb.paste(right,(w,0)); na.paste(ra,(w,0)); nb.paste(right.transpose(0),(0,0)); na.paste(ra.transpose(0),(0,0))
figs[2]=(nb,na,0,None)
gap=110; tot=sum(f[0].width for f in figs)+gap*5; o=Image.new('RGB',(tot,H),tuple(int(v) for v in bg)); x=gap
for f in figs: o.paste(f[0],(x,0),f[1]); x+=f[0].width+gap
o.save(sys.argv[2]); print(o.size)
