# 시트 무료 수리: 스파르타쿠스 종아리 맨살 띠 -> 가죽, 레오나르도 오른쪽 옆모습(손이 앞으로 나감) -> 왼쪽 옆모습 뒤집기 + 수첩, 로물루스 허리띠 구멍·단추 지우기
from PIL import Image,ImageFilter,ImageDraw
import numpy as np, colorsys, sys
I='/home/user/game/herokick/tools/pipeline/.work/inbox/ita/'; k=2720/2200
def load(h): return Image.open(I+h+'/3d_candidates/sheet_v1.png').convert('RGB')
def hsv(a):
    mx=a.max(2); mn=a.min(2); d=mx-mn; dd=np.maximum(d,1e-6); r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.where(mx==r,(60*((g-b)/dd))%360,np.where(mx==g,60*((b-r)/dd)+120,60*((r-g)/dd)+240)); return h,np.where(mx>0,d/np.maximum(mx,1e-6),0),mx
def blur(m,r): return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
def spartacus():
    im=np.asarray(load('spartacus')).astype(np.float32)/255; h,s,v=hsv(im); H,W=v.shape; m=np.zeros((H,W),bool)
    for x0,x1,y0,y1 in ((350,392,965,1035),(488,532,965,1035),(1005,1075,970,1035),(1290,1402,970,1035),(1490,1604,970,1035),(1792,1862,970,1035)):
        b=np.zeros_like(m); b[int(y0*k):int(y1*k),int(x0*k):int(x1*k)]=1; m|=b
    sel=m&((h<=19.5)|(h>=350))&(s>=.44)&(v>=.30)
    w=blur(sel,2.0)[...,None]
    t=np.array(colorsys.hsv_to_rgb(23/360,.46,1.0)); new=t[None,None]*(v*.90)[...,None]
    out=im*(1-w)+new*w; print('spartacus sel',sel.mean()); Image.fromarray((out*255+.5).astype(np.uint8)).save('fx_spartacus.png')
def leonardo():
    im=load('leonardo_da_vinci'); a=np.asarray(im).copy(); X=lambda v:int(round(v*k))
    y0,y1=X(70),X(1190); L=im.crop((X(795),y0,X(1050),y1)).transpose(Image.FLIP_LEFT_RIGHT)
    bg=np.asarray(im)[X(20):X(60),X(1700):X(2150)].reshape(-1,3).mean(0)
    d=ImageDraw.Draw(im); 
    src=im.copy(); d.rectangle((X(1690),y0,X(2140),y1),fill=tuple(int(c) for c in bg))
    ox=X(1735); im.paste(L,(ox,y0)); im.save('fx_leo0.png')
    return src
{'spartacus':spartacus,'leonardo':leonardo}[sys.argv[1]]()
