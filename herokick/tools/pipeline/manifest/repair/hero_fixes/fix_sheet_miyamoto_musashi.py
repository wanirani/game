# free local repair of the captain's sheet: back cord tails out, sleeve drapes shortened to elbow height, armpits opened
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
im=Image.open(sys.argv[1]).convert('RGB'); a=np.asarray(im).astype(np.float32); H,W,_=a.shape; rng=np.random.default_rng(3)
def poly(pts,blur=.8):
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).polygon(pts,fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(blur))).astype(np.float32)/255
def bgfill(m,src):            # background from a clean patch nearby, tiled by mirror
    x0,y0,x1,y1=src; p=a[y0:y1,x0:x1]; yy,xx=np.nonzero(m>0); h,w=p.shape[:2]
    fx=(xx-xx.min())%(2*w); fy=(yy-yy.min())%(2*h); fx=np.where(fx>=w,2*w-1-fx,fx); fy=np.where(fy>=h,2*h-1-fy,fy)
    k=m[yy,xx][:,None]; a[yy,xx]=a[yy,xx]*(1-k)+p[fy,fx]*k
def rowfill(box,grow=5):      # cream cord -> interpolate from the cloth on both sides, row by row
    x0,y0,x1,y1=box; r=a[y0:y1,x0:x1]; c=(r[...,0]>r[...,2]+6)&(r[...,0]>r[...,1]-6)&(r[...,1]>r[...,2]-2)
    m=np.asarray(Image.fromarray((c*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(2*grow+1)))>0
    o=r.copy()
    for y in range(m.shape[0]):
        xs=np.nonzero(m[y])[0]
        if not len(xs): continue
        for g in np.split(xs,np.nonzero(np.diff(xs)>1)[0]+1):
            l,q=g[0],g[-1]; L=r[y,max(l-6,0):l] if l>1 else None; R=r[y,q+1:q+7] if q<m.shape[1]-2 else None
            L=np.median(L,0) if L is not None else np.median(R,0); R=np.median(R,0) if R is not None else L
            t=((g-l+.5)/len(g))[:,None]; o[y,g]=L*(1-t)+R*t
    om=Image.fromarray(o.clip(0,255).astype(np.uint8)); s=np.asarray(om.filter(ImageFilter.GaussianBlur(3))).astype(np.float32)+rng.normal(0,2.2,o.shape[:2])[...,None]
    k=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)[...,None]/255
    a[y0:y1,x0:x1]=o*(1-k)+s*k
# 1) back view tails
rowfill((1572,476,1640,850)); rowfill((1776,476,1842,850))
# 2) side views: loose tassels and tails outside the body -> background, on the jacket -> cloth
BG1=(1260,430,1330,560); BG2=(2090,430,2150,560)
for p in ([(1207,372),(1216,372),(1240,430),(1240,446),(1217,446),(1206,405)],[(1206,462),(1236,528),(1232,545),(1206,545)],[(1186,585),(1203,560),(1210,560),(1212,680),(1186,680)],[(1202,822),(1222,815),(1224,858),(1203,858)]): bgfill(poly(p),BG1)
for p in ([(2194,372),(2202,372),(2203,405),(2196,446),(2170,446),(2170,430)],[(2203,462),(2204,545),(2182,540),(2178,528)],[(2205,565),(2212,585),(2228,602),(2228,695),(2202,695)],[(2188,816),(2212,822),(2210,858),(2186,858)]): bgfill(poly(p),BG2)
rowfill((1184,730,1216,818),4); rowfill((2190,690,2226,818),4)
# 3) drapes: cut at elbow height with a dark hem, open gap to the armpit
G=(60,430,120,470) if False else (30,420,100,470)
def drape(low,gap,hem,src):
    bgfill(poly(low),src); bgfill(poly(gap),src)
    m=Image.new('L',(W,H),0); ImageDraw.Draw(m).line(hem,fill=255,width=4); k=np.asarray(m.filter(ImageFilter.GaussianBlur(.8))).astype(np.float32)[...,None]/255; a[:]=a*(1-k)+np.array([24,34,54],np.float32)*k
S1=(30,340,120,420); S2=(730,340,830,420); S3=(1290,560,1340,640); S4=(2030,340,2090,420)
drape([(220,548),(243,551),(289,572),(293,600),(285,670),(215,670)],[(296,466),(300,466),(302,545),(292,560),(289,574),(291,540)],[(246,551),(289,571)],S1)
drape([(645,548),(619,553),(573,574),(568,590),(590,670),(650,670)],[(562,466),(566,466),(570,540),(573,576),(563,560),(559,545)],[(616,553),(573,573)],S2)
drape([(1478,548),(1501,551),(1559,573),(1558,600),(1535,672),(1478,672)],[(1563,474),(1567,474),(1571,555),(1566,575),(1558,575),(1561,540)],[(1504,551),(1558,572)],S1)
drape([(1928,548),(1904,551),(1850,573),(1850,600),(1870,672),(1928,672)],[(1838,474),(1842,474),(1847,540),(1851,575),(1842,575),(1837,555)],[(1901,551),(1851,572)],S2)
Image.fromarray(a.clip(0,255).astype(np.uint8)).save(sys.argv[2])
