from PIL import Image,ImageFilter,ImageDraw
import numpy as np
I='/home/user/game/herokick/tools/pipeline/.work/inbox/ita/'; k=2720/2200; X=lambda v:int(round(v*k))
im=Image.open(I+'julius_caesar/3d_candidates/sheet_v1.png').convert('RGB'); a=np.asarray(im).astype(np.float32)/255; H,W,_=a.shape
yy,xx=np.mgrid[0:H,0:W]; xx=xx/k; yy=yy/k
def hsv(a):
    mx=a.max(2); mn=a.min(2); d=mx-mn; dd=np.maximum(d,1e-6); r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.where(mx==r,(60*((g-b)/dd))%360,np.where(mx==g,60*((b-r)/dd)+120,60*((r-g)/dd)+240)); return h,np.where(mx>0,d/np.maximum(mx,1e-6),0),mx
def bl(m,r): return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)[...,None]/255
def poly(p):
    m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon([(x*k,y*k) for x,y in p],fill=255); return np.asarray(m)>0
def dil(m,n): return np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2*n+1)))>0
bg=a[X(20):X(30),X(100):X(300)].reshape(-1,3).mean(0)
h,s,v=hsv(a); purple=(h>250)&(h<315)&(s>.25)
bgmask=(np.abs(a-bg).max(2)<.07)
# 1) back view: bronze seen through the mantle -> purple with the same shading
q=poly([(1325,262),(1412,300),(1500,262),(1480,330),(1470,462),(1412,466),(1340,452),(1335,330)])
inside=(xx>1318)&(xx<1505)&(yy>255)&(yy<466)
hem=poly([(1262,240),(1570,240),(1566,440),(1420,463),(1266,438)])
br=inside&hem&~(purple&(s>.42))
br=np.asarray(Image.fromarray((br*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)))>0
w=bl(dil(br,2),2.0)
L=(a*[.3,.55,.15]).sum(2); base=np.array([.36,.17,.50]); sh=np.clip(.62+1.25*(L-.16),.62,1.45)
new=np.clip(base[None,None]*sh[...,None],0,1); a=a*(1-w)+new*w
reg=bl((inside&hem&(yy>300)),3.0); mx=a.max(2); hh=287/60.; S=.60; V=mx; import colorsys; t=np.array(colorsys.hsv_to_rgb(287/360,S,1.0)); a=a*(1-reg)+(V[...,None]*t[None,None])*reg
# 2) front view: mantle pieces between arm and body, below the sleeves -> background
fr=((((xx>275)&(xx<352))|((xx>566)&(xx<648)))&(yy>396)&(yy<556)); fp=(xx>555)&(xx<650)&(yy>396)&(yy<556)&purple
m=fr&(purple|((v<.33)&(xx<338)&(yy>430))|((v<.33)&(xx>585)&(yy>430)))
# 3) back view: mantle as wide as the body below the sleeves
m2=(((xx>1255)&(xx<1297))|((xx>1534)&(xx<1575)))&(yy>402)&(yy<470)&(purple|(v<.33))&(yy>402+np.minimum(np.abs(xx-1262),np.abs(xx-1569))*.9)
# 4) right view: far arm stretched forward
m3=poly([(1961,392),(2150,470),(2150,620),(2030,620),(1961,500)])
rem=(xx>1953)&(xx<1975)&(yy>388)&(yy<512)&((h<28)|(h>345))&(v>.42)
al=dil(rem,2)&(xx>1954)&(xx<1980)&(yy>380)&(yy<520)|dil(fp,2)&(xx>555)&(xx<650)|dil(m|m2,3)&(fr|((yy>400)&(yy<472)&(((xx>1252)&(xx<1298))|((xx>1533)&(xx<1578)))))|m3
np.save('al.npy',al)
w=bl(al,1.2); 
noise=a[X(20):X(20)+64,X(100):X(100)+64]; tile=np.tile(noise,(H//64+1,W//64+1,1))[:H,:W]
a=a*(1-w)+tile*w; Image.fromarray((a.clip(0,1)*255+.5).astype(np.uint8)).save('fx_julius_caesar.png')
o=Image.open('fx_julius_caesar.png'); o.crop((X(60),X(170),X(2180),X(640))).resize((1900,int(1900*470/2120))).save('c2.png'); o.crop((X(1130),X(170),X(1700),X(520))).resize((1300,int(1300*350/570))).save('c3.png'); o.crop((X(230),X(330),X(690),X(600))).resize((1300,int(1300*270/460))).save('c4.png')
