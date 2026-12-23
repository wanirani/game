# fix_egy.py <hero> : free repairs on the received sheet (sheet_raw.png) -> fix_<hero>.png . Coordinates are in a 2400-wide picture.
import sys,os,shutil,numpy as np
from PIL import Image,ImageFilter,ImageDraw
h=sys.argv[1]; I=f'/home/user/game/herokick/tools/pipeline/.work/inbox/egy/{h}/'
if not os.path.exists(I+'sheet_raw.png'): shutil.copy2(I+'sheet.png',I+'sheet_raw.png')
im=Image.open(I+'sheet_raw.png').convert('RGB'); W,H=im.size; s=W/2400; A=np.asarray(im).astype(np.float32)/255
def hsv(a):
    mx=a.max(2); mn=a.min(2); d=mx-mn; sa=np.where(mx>0,d/np.maximum(mx,1e-6),0); dd=np.maximum(d,1e-6); r,g,b=a[...,0],a[...,1],a[...,2]
    hh=np.where(mx==r,(60*((g-b)/dd))%360,np.where(mx==g,60*((b-r)/dd)+120,60*((r-g)/dd)+240)); return np.where(d<1e-6,0,hh),sa,mx
def rgb(hh,sa,v):
    hh=np.asarray(hh)/60%6; i=np.floor(hh).astype(int); f=hh-i; p=v*(1-sa); q=v*(1-sa*f); t=v*(1-sa*(1-f))
    return np.stack([np.choose(i,[v,q,p,p,t,v]),np.choose(i,[t,v,v,q,p,p]),np.choose(i,[p,p,t,v,v,q])],-1)
def soft(m,r): return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)/255
def box(x0,y0,x1,y1): return slice(int(y0*s),int(y1*s)),slice(int(x0*s),int(x1*s))
def warp(x0,x1,y0,y1,ytf,ybf,w):
    # rows [y0,yt]<-[y0,yb], [yt,y1]<-[yb,y1]; w(x)=0..1 strength
    global A
    out=A.copy()
    for X in range(int(x0*s),int(x1*s)):
        x=X/s; yb=ybf(x); yt=ytf(x); k=w(x); yt=yb+(yt-yb)*k
        if k<=0: continue
        Y=np.arange(int(y0*s),int(y1*s)); y=Y/s; src=np.where(y<yt,y0+(y-y0)*(yb-y0)/(yt-y0),yb+(y-yt)*(y1-yb)/(y1-yt))*s
        a=np.clip(np.floor(src).astype(int),0,H-2); f=(src-a)[:,None]; out[Y,X]=A[a,X]*(1-f)+A[a+1,X]*f
    A=out
ss=lambda t:(lambda u:u*u*(3-2*u))(min(1,max(0,t)))
if h=='khufu':
    # full leather gloves: the bare finger tips take the glove colour
    for b in [(18,585,108,712),(692,585,778,712),(970,632,1082,782),(1214,590,1306,708),(1862,590,1952,708),(2088,632,2202,782)]:
        q=box(*b); a=A[q]; hh,sa,v=hsv(a); m=((hh<22)|(hh>345))&(sa>.3)&(sa<.76)&(v>.12)&(v<.86); w=soft(m,1.0)[...,None]
        n=rgb(np.full_like(hh,27.),np.clip(sa*1.02,.45,.72),np.clip(v*1.12,0,1)); A[q]=a*(1-w)+n*w; print('glove',b,round(float(m.mean()),3))
    # (4) looked to the LEFT like (2): mirror it so that nose and toes point to the RIGHT
    q=box(2010,60,2300,1300); A[q]=A[q][:,::-1]
if h=='tutankhamun':
    # grey boots in views 2-4 -> the tan of the front view
    q=box(860,1128,2160,1345); a=A[q]; hh,sa,v=hsv(a); m=(sa<.40)&(sa>.1)&(v<.62)&(v>.16)&((hh<60)|(hh>330)); w=soft(m,1.0)[...,None]
    n=rgb(np.full_like(hh,29.),np.clip(.52+(sa-.3)*.4,.44,.62),np.clip(v*1.58,0,.80)); A[q]=a*(1-w)+n*w; print('boots',round(float(m.mean()),3))
if h=='cleopatra':
    # stray bright streak under the eye of view (2)
    for Y in range(int(163.5*s),int(180.5*s)):
        x0,x1=int(976.5*s),int(986*s); L=A[Y-1:Y+2,x0-2:x0+1].mean((0,1)); R=A[Y-1:Y+2,x1:x1+3].mean((0,1)); t=np.linspace(0,1,x1-x0)[:,None]; k=ss((Y/s-163.5)/3)*ss((180.5-Y/s)/3); A[Y,x0:x1]=A[Y,x0:x1]*(1-k)+(L*(1-t)+R*t)*k
if h=='ramesses_ii':
    # front view: the cloth tip that hangs between the legs goes, plain background instead
    M=Image.new('L',(W,H),0); ImageDraw.Draw(M).polygon([(x*s,y*s) for x,y in [(466.3,853.6),(490.6,853.6),(495,912),(485,920.5),(482,920.5),(460.6,913)]],fill=255); w=np.asarray(M.filter(ImageFilter.GaussianBlur(.8))).astype(np.float32)[...,None]/255
    bg=np.median(A[box(466,935,494,1000)],(0,1)); A=A*(1-w)+bg*w
    # back view: hem level at mid-thigh (was a deep point)
    yb=lambda x: 861+64*(1-abs(x-1492)/172) if abs(x-1492)<172 else 861
    warp(1310,1680,735,985,lambda x: 861+9*(1-min(1,abs(x-1492)/172)),yb,lambda x: ss((x-1310)/18)*ss((1680-x)/18))
    # side views: rear corner of the hip cloth as high as the back view
    warp(930,1135,785,975,lambda x:868,lambda x:899,lambda x: ss((x-945)/110))
    warp(1885,2090,785,975,lambda x:868,lambda x:897,lambda x: ss((2075-x)/110))
    # closed leather shoes as in the front view: no toes
    base=np.array([.30,.185,.15]); 
    for pts,flip in [([(899,1280),(912,1273),(934,1267),(944,1262),(950,1264),(957,1281),(961,1299),(899,1296)],0),([(919,1247),(930,1241),(948,1238),(951,1255),(920,1254)],0),([(2126,1280),(2112,1273),(2090,1266),(2079,1262),(2073,1264),(2066,1281),(2063,1299),(2126,1296)],0),([(2112,1247),(2100,1241),(2083,1238),(2080,1255),(2111,1254)],0)]:
        M=Image.new('L',(W,H),0); ImageDraw.Draw(M).polygon([(x*s,y*s) for x,y in pts],fill=255); fg=Image.fromarray(((hsv(A)[1]>.22)*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)); m=np.asarray(Image.fromarray(np.minimum(np.asarray(M),np.asarray(fg))).filter(ImageFilter.GaussianBlur(1.0))).astype(np.float32)[...,None]/255
        ys=np.array([p[1] for p in pts]); y0,y1=ys.min()*s,ys.max()*s; g=np.clip((np.arange(H)-y0)/(y1-y0),0,1); sh=(1.22-.42*g)[:,None,None]; A=A*(1-m)+np.clip(base*sh,0,1)*m
Image.fromarray((np.clip(A,0,1)*255+.5).astype(np.uint8)).save(f'/tmp/claude-0/s/784790624879/scratchpad/heroes3/3d_egy/fix_{h}.png'); print(h,'ok')
