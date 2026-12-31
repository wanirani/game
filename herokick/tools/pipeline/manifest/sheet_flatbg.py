# 네 면 시트의 바탕을 평평한 회색(200)으로 (0 크레딧). 바탕 명암 때문에 img_finish.py split 이 발 높이를 어긋나게 자를 때 쓴다.
#   python3 sheet_flatbg.py <시트.png> <결과.png> [허용차 12]
import sys,numpy as np
from PIL import Image,ImageFilter
src,dst=sys.argv[1:3]; tol=float(sys.argv[3]) if len(sys.argv)>3 else 12
I=Image.open(src).convert('RGB'); im=np.asarray(I).astype(np.float32); H,W,_=im.shape
sp=im.max(2)-im.min(2); L=im.mean(2); cand=(sp<16)&(L>140)&(L<240)
yy,xx=np.mgrid[0:H,0:W]; y=yy/H-.5; x=xx/W-.5; A=np.stack([np.ones_like(x),x,y,x*x,y*y,x*y],-1).astype(np.float64)
edge=np.zeros((H,W),bool); edge[:30]=1; edge[-60:]=1; edge[:,:40]=1; edge[:,-120:]=1
m=cand&edge
for it in range(5):
    i=np.flatnonzero(m.ravel())[::53]; C=np.linalg.lstsq(A.reshape(-1,6)[i],im.reshape(-1,3)[i],rcond=None)[0]
    d=np.abs(im-(A@C)).max(2); m=cand&(d<14)
near=np.asarray(Image.fromarray(((d<tol)*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)))>0
# grow from the border on a half-size mask
s=near[::2,::2]; r=np.zeros_like(s); r[0]=s[0]; r[-1]=s[-1]; r[:,0]=s[:,0]; r[:,-1]=s[:,-1]
while True:
    n=r.copy()
    for ax in (0,1):
        for rev in (0,1):
            a=n if ax==0 else n.T; q=s if ax==0 else s.T
            a2=a[::-1] if rev else a; q2=q[::-1] if rev else q
            for k in range(1,a2.shape[0]): a2[k]|=a2[k-1]&q2[k]
    if (n==r).all(): break
    r=n
full=np.kron(r,np.ones((2,2),bool))[:H,:W]&near
b=Image.fromarray((full*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.8)); w=np.asarray(b).astype(np.float32)[...,None]/255
out=im*(1-w)+200*w; Image.fromarray(out.clip(0,255).astype(np.uint8)).save(dst); print('fit',np.round(C[0],1),'near',round(float(near.mean()),3),'bg share',round(float(w.mean()),3))
