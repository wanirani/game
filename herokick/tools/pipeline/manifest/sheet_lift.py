# 네 면 시트에서 어두운 재질(가죽 · 강철 · 사슬 · 머리)만 3D 앞에서 밝힌다 (0 크레딧, 색상 · 채도 유지). 3D 텍스처가 검게 뭉개지는 것을 막는다.
#   python3 sheet_lift.py <heroId> <시트.png> <결과.png>   새 영웅은 sheet_lift_ops.json 의 ops 에 줄을 더한다: (이름, 색상 시작, 끝, 채도 최소, 최대, 명도 상한, 배수, x0, x1, y0, y1)
import sys,os,json,numpy as np
from PIL import Image,ImageFilter
# op: (name, hue lo, hi, smin, smax, vmax, gain, x0,x1,y0,y1)
OPS={
'charlemagne':[('gloves front',345,40,.25,1,.62,1.75,0,.36,.38,.56),('leather',345,36,.25,1,.62,1.5,.36,1,.38,1),('boots front+belt',345,36,.25,1,.62,1.5,0,.36,.56,1),('belt front',345,36,.25,1,.62,1.35,.10,.25,.44,.52),('fur',0,60,.03,.30,.5,1.3,0,1,.22,.34)],
'roland':[('steel+mail',0,360,0,.20,.62,1.7,0,1,.02,.605),('leather',345,40,.35,1,.52,1.75,0,1,.36,1),('trousers',170,260,.03,.6,.62,1.45,0,1,.605,.77)],
'jeanne_darc':[('steel A',0,360,0,.20,.66,1.6,0,.808,.17,1),('steel B top',0,360,0,.20,.66,1.6,.808,1,.17,.385),('steel B hand',0,360,0,.20,.66,1.6,.853,1,.385,.575),('steel B legs',0,360,0,.20,.66,1.6,.808,1,.575,1),('hair',345,40,.2,1,.62,1.35,0,1,.02,.18),('blue',205,235,.5,1,.62,1.2,0,1,.17,.8),('straps',345,50,.2,1,.5,1.5,0,1,.3,1)],
'dartagnan':[('leather',345,40,.25,1,.62,1.3,0,1,.38,1),('belt',345,40,.25,1,.4,1.5,0,1,.38,.48),('hair+hat',345,60,.05,1,.55,1.3,0,1,.02,.22),('breeches',0,360,0,.2,.6,1.3,0,1,.52,.76)],
}
def hsv(im):
    mx=im.max(2); mn=im.min(2); d=mx-mn; s=np.where(mx>0,d/np.maximum(mx,1e-6),0); dd=np.maximum(d,1e-6); r,g,b=im[...,0],im[...,1],im[...,2]
    h=np.where(mx==r,(60*((g-b)/dd))%360,np.where(mx==g,60*((b-r)/dd)+120,60*((r-g)/dd)+240)); return np.where(d<1e-6,0,h),s,mx
EXTRA=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sheet_lift_ops.json'))); OPS.update(EXTRA['ops']); KEEP=EXTRA['keep']
h,SRC,DST=sys.argv[1:4]
if h in OPS:
    im=np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)/255; src=im.copy(); H,W,_=im.shape
    yy,xx=np.mgrid[0:H,0:W]; yy=yy/H; xx=xx/W; K=np.ones((H,W),np.float32)
    hh,s,v=hsv(im)
    for n,lo,hi,s0,s1,vm,g,x0,x1,y0,y1 in OPS[h]:
        inh=((hh>=lo)&(hh<=hi)) if lo<=hi else ((hh>=lo)|(hh<=hi))
        if lo==0 and hi==360: inh=np.ones_like(inh)
        sel=inh&(s>=s0)&(s<=s1)&(v<=vm)&(xx>=x0)&(xx<=x1)&(yy>=y0)&(yy<=y1)
        w=np.asarray(Image.fromarray((sel*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32)/255
        k=1+(g-1)*(1-np.clip(v/vm,0,1)**2.2); K=np.maximum(K,1+(k-1)*w)
        nv=np.clip(v*k,0,1); print(h,n,'share',round(float(sel.mean()),4),'V med',round(float(np.median(v[sel])),3),'->',round(float(np.median(nv[sel])),3),'<.2',round(float((v[sel]<.2).mean()),3),'->',round(float((nv[sel]<.2).mean()),3))
    for x0,x1,y0,y1 in KEEP.get(h,[]):
        m=np.asarray(Image.fromarray((((xx>=x0)&(xx<=x1)&(yy>=y0)&(yy<=y1))*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))).astype(np.float32)/255; K=1+(K-1)*(1-m)
    out=np.clip(im*K[...,None],0,1); Image.fromarray((out*255+.5).astype(np.uint8)).save(DST)
else: sys.exit('OPS 에 없는 영웅: '+h)
