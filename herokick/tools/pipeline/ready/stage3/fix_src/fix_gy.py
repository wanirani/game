import numpy as np
from PIL import Image, ImageFilter
D='/home/user/game/herokick/tools/pipeline/.work/inbox/chn/guan_yu/'
im=Image.open(D+'pictures_candidates/full_before_close.png').convert('RGBA'); a=np.array(im).astype(np.float32); H,W=a.shape[:2]
ys=[0,1420,1500,1540,1580,1620,1660,1700,1740,1800,1860,1920,1960,2000,2080,2150,H]
fs=[0,0,.08,.17,.22,.27,.30,.32,.38,.49,.54,.54,.45,.36,.32,.32,.32]
y,x=np.mgrid[0:H,0:W].astype(np.float32)
f=np.interp(np.arange(H),ys,fs).astype(np.float32)[:,None]*np.ones((1,W),np.float32)
bx=np.interp(np.arange(H),[0,1300,1560,1700,H],[940,935,885,850,850])[:,None]
f*=np.clip((x-bx)/24+.5,0,1)
rgb=a[...,:3]; teal=np.clip((rgb[...,1]-rgb[...,0]-6)/14,0,1)
keep=Image.fromarray((255*(1-teal)).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.5))
f*=np.array(keep).astype(np.float32)/255
F=np.array([130,123,121],np.float32)
g=f[...,None]; df=(rgb-g*F)/(1-g)
out=np.where(rgb<F,df,rgb)
L=out.mean(2,keepdims=True)
cool=np.clip((out[...,2:3]-out[...,0:1])/14,0,1)*np.clip(g/.3,0,1)*.7
tint=np.array([1.0,.985,1.0],np.float32)
out=out*(1-cool)+L*tint*cool
a[...,:3]=np.clip(out,8,255)
Image.fromarray(a.round().astype(np.uint8),'RGBA').save(D+'full.png')
