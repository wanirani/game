# fix_sheet.py <hero> <src.png> <dst.png>  free local repair of a four-view sheet before the lift (no credits)
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
h,S,D=sys.argv[1:4]; a=np.asarray(Image.open(S).convert('RGB')).astype(np.float32); H,W,_=a.shape; rng=np.random.default_rng(5)
L=lambda m:Image.fromarray((m*255).astype(np.uint8)); A=lambda i:np.asarray(i).astype(np.float32)/255
def poly(pts,blur=.8):
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).polygon(pts,fill=255); return A(m.filter(ImageFilter.GaussianBlur(blur)))
def blend(m,col): a[:]=a*(1-m[...,None])+col*m[...,None]
def bgfield():      # smooth background colour everywhere, measured on real background pixels only
    s=a.max(2)-a.min(2); v=a.mean(2); b=((s<9)&(v>172)).astype(np.float32); b=A(L(b).filter(ImageFilter.MinFilter(9)))
    q=8; w=np.asarray(Image.fromarray(b).resize((W//q,H//q),Image.BOX)); o=[]
    for c in range(3):
        n=np.asarray(Image.fromarray(a[...,c]*b).resize((W//q,H//q),Image.BOX))
        nn,ww=n.copy(),w.copy()
        for r in (3,8,20,50):
            bn=box(n,r); bw=box(w,r); z=ww<.3; nn=np.where(z,bn,nn); ww=np.where(z,bw,ww)
        o.append(np.asarray(Image.fromarray((nn/np.maximum(ww,1e-4)).astype(np.float32)).resize((W,H),Image.BICUBIC)))
    return np.stack(o,2)+rng.normal(0,1.6,(H,W))[...,None]
def box(n,r):
    for ax in(0,1):
        p=np.pad(n,[(r+1,r) if i==ax else (0,0) for i in(0,1)],'edge').cumsum(ax,dtype=np.float64); k=2*r+1
        n=((p[k:]-p[:-k]) if ax==0 else (p[:,k:]-p[:,:-k]))/k
    return n.astype(np.float32)
BG=bgfield()
def wisps(box,r=5):  # opening of the silhouette inside the box: what is thinner than 2r+1 px goes back to background
    x0,y0,x1,y1=box; c=a[y0:y1,x0:x1]; d=np.abs(c-BG[y0:y1,x0:x1]).max(2)>16
    f=L(d).filter(ImageFilter.MedianFilter(3)); o=f
    for _ in range(r): o=o.filter(ImageFilter.MinFilter(3)) if _%2 else o.filter(ImageFilter.MinFilter(3))
    for _ in range(r+1): o=o.filter(ImageFilter.MaxFilter(3))
    thin=(np.asarray(f)>0)&(np.asarray(o)==0); m=A(L(thin).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.9)))*(1-A(L(np.asarray(o)>0).filter(ImageFilter.GaussianBlur(.7))))
    M=np.zeros((H,W),np.float32); M[y0:y1,x0:x1]=np.clip(m*1.4,0,1); blend(M,BG); print(h,'wisps',box,int(thin.sum()),'px')
def hue():
    mx,mn=a.max(2),a.min(2); d=np.maximum(mx-mn,1e-3); r,g,b=a[...,0],a[...,1],a[...,2]
    return np.where(mx==r,(60*((g-b)/d))%360,np.where(mx==g,60*((b-r)/d)+120,60*((r-g)/d)+240)),(mx-mn)/np.maximum(mx,1),mx/255
def hem(x0,x1,y0,y1,skip=(),target=970,ya=((0,870),),y_b=1150,band=75):   # level the hem: squeeze the plain cloth above it, stretch the trousers below it
    hh,s,v=hue(); t=(hh>150)&(hh<195)&(s>.28)&(v>.12); xs=np.arange(x0,x1); hm=np.full(len(xs),np.nan)
    for i,x in enumerate(xs):
        if any(p<=x<=q for p,q in skip): continue
        ys=np.nonzero(t[y0:y1,x])[0]
        if len(ys)>12: hm[i]=y0+ys.max()+3
    g=~np.isnan(hm); hm=np.interp(xs,xs[g],hm[g]); k=np.ones(31)/31; hm=np.convolve(np.pad(hm,15,'edge'),k,'valid'); print(h,'hem',x0,x1,'from',hm.min().round(),hm.max().round(),'to',target)
    yy=np.arange(H).astype(np.float32); src=a.copy()
    for i,x in enumerate(xs):
        q=hm[i]; y_a=np.interp(x,[p[0] for p in ya],[p[1] for p in ya]); m=np.interp(yy,[0,y_a,target-band,target,y_b,H],[0,y_a,q-band,q,y_b,H]); f=np.floor(m).astype(int).clip(0,H-2); w=(m-f)[:,None]; a[:,x]=src[f,x]*(1-w)+src[f+1,x]*w
def split(apex,foot,half,fill,trim,tw,edge=(28,30,34)):   # painted back split with a trim on both sides
    (x,y),(xf,yf)=apex,foot
    if trim is not None: blend(poly([(x-tw*.8,y-10),(x+tw*.8,y-10),(xf+half+tw,yf-3),(xf-half-tw,yf-3)]),np.array(trim,np.float32)+rng.normal(0,2,(H,W))[...,None])
    if trim is not None:
        for s in(-1,1): line([(x+s*tw*.8,y-8),(xf+s*(half+tw),yf-3)],edge,2)
    p=poly([(x,y),(x+1,y),(xf+half,yf+2),(xf-half,yf+2)]); g=np.linspace(0,1,H)[:,None]; blend(p,np.array(fill,np.float32)+rng.normal(0,2,(H,W))[...,None])
    for s in(-1,1): line([(x,y-2),(xf+s*half,yf)],edge,3)
def line(p,col,w):
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).line(p,fill=255,width=w); blend(A(m.filter(ImageFilter.GaussianBlur(.7))),np.array(col,np.float32))
if h=='guan_yu':
    blend(poly([(550,122),(556,120),(612,172),(608,196),(580,196),(564,160)],1.2),BG)                    # long cap ribbon, front
    for p in ([(565,92),(600,84),(600,112),(562,104)],[(420,86),(468,92),(468,106),(420,112)]): blend(poly(p,1.0),BG)   # side ribbons as short as in the back view
    blend(poly([(1213,118),(1213,128),(1218,146),(1226,170),(1256,170),(1256,112)],1.0),BG); blend(poly([(2305,112),(2306,128),(2299,148),(2291,170),(2258,170),(2258,108)],1.0),BG); blend(poly([(489,1050),(525,1050),(525,1088),(489,1088)],1.0),BG)
    for b in ((405,60,470,330),(545,60,640,250),(1040,110,1130,370),(1200,160,1290,260),(1625,110,1690,262),(1790,110,1850,262),(2240,160,2320,250),(2390,110,2500,370)): wisps(b)
    hh,s,v=hue(); m=(hh>150)&(hh<195)&(s>.2)&(v>.1); z=np.zeros_like(m); z[950:1085,478:532]=m[950:1085,478:532]                # long back panel seen between the legs
    blend(A(L(z).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(1))),BG)
    hem(270,745,930,1060,skip=[(436,570)],ya=((0,800),)); hem(1010,1325,930,1070,ya=((1040,800),(1092,868),(1205,868),(1250,770))); hem(1505,1975,930,1070,ya=((0,790),)); hem(2170,2510,930,1070,ya=((2330,770),(2370,868),(2482,868),(2492,800)))
    split((1737,790),(1737,970),20,(52,49,50),None,0)
    for s in(-1,1): line([(1737+s*12,782),(1737+s*32,966)],(38,92,86),2)
elif h=='zhuge_liang':
    for b in ((480,150,520,300),(600,150,650,300),(1080,130,1130,350),(1205,170,1260,285),(1650,170,1690,280),(1772,170,1810,280),(2225,170,2270,285),(2340,130,2400,350)): wisps(b)
    split((1732,725),(1732,886),13,(112,111,113),(122,124,128),15)
elif h=='qin_shi_huang':
    for b in ((425,150,462,300),(545,150,590,300),(1105,150,1170,350),(1225,170,1290,262),(1770,165,1800,272),(1885,165,1915,272),(2400,170,2450,262),(2510,130,2590,350)): wisps(b)
elif h=='xiang_yu':
    for b in ((405,170,440,320),(525,170,570,320),(1050,160,1110,345),(1150,170,1225,285),(1625,170,1660,290),(1745,196,1775,284),(2200,170,2270,285),(2310,160,2380,345)): wisps(b)
Image.fromarray(a.clip(0,255).astype(np.uint8)).save(D)
