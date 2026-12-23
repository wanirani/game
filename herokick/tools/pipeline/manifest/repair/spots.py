"""spots.py <leonardo|spartacus> <in.glb> <out.glb> <debug.png>   (0 credits, texture only)
Paint spots that the 3D step projected from an arm or from the sheet: each texel gets its 3D position, the spot is selected by place and colour, grown by a few texels,
and refilled from the 24 nearest clean texels of the same material (inverse distance in 3D)."""
import sys,numpy as np; from PIL import Image
from unwrap import body; from glbtex import posmap,save
who,src,dst,dbg=sys.argv[1:5]; j,bn,P,UV,F,im,aw=body(src); W,H=im.size; w=aw[F].mean(1); A=np.asarray(im).copy(); hs=np.asarray(im.convert('HSV')).astype(float); hue=hs[...,0]*360/255; s=hs[...,1]/255; v=hs[...,2]/255; R,G,B=[A[...,k].astype(float)+1 for k in range(3)]
def part(m): p,_=posmap(P,UV,F[m],W,H); return p,~np.isnan(p[...,0])
def dil(m,n):
    for _ in range(n):
        k=m.copy(); k[1:]|=m[:-1]; k[:-1]|=m[1:]; k[:,1:]|=m[:,:-1]; k[:,:-1]|=m[:,1:]; m=k
    return m
D=A.copy(); T=np.zeros((H,W),bool)
def fill(name,pos,ok,core,good,grow,reach=.12,top=9.):
    core=dil(core,grow)&ok&(np.nan_to_num(pos[...,1])<top); good=good&ok&~dil(core,2); ys,xs=np.where(core)
    if not len(ys): print(name,'nothing'); return
    Q=pos[ys,xs].astype(np.float32); lo,hi=Q.min(0)-reach,Q.max(0)+reach; g=good&(pos>lo).all(-1)&(pos<hi).all(-1); C=pos[g].astype(np.float32); K=A[g].astype(np.float32); st=max(1,len(C)//25000); C=C[::st]; K=K[::st]
    for i in range(0,len(Q),200):
        d=((Q[i:i+200,None]-C[None])**2).sum(-1); q=np.argpartition(d,24,1)[:,:24]; dd=np.take_along_axis(d,q,1); wt=1/(dd+8e-6); A[ys[i:i+200],xs[i:i+200]]=(K[q]*wt[...,None]).sum(1)/wt.sum(1)[:,None]
    T[core]=True; D[core]=[0,255,0]; print(name,'filled',len(ys),'from',len(C))
if who=='leonardo':
    pos,ok=part(w<.5); x,y,z=[np.where(ok,pos[...,k],-9) for k in range(3)]; az=np.degrees(np.arctan2(x,z)); red=((hue<14)|(hue>352))&(s>.60)&(v<.66)&(B/R<.36)
    fill('right hip hand',pos,ok,ok&(az>-97)&(az<-62)&(y>.775)&(y<np.where(az<-69,.938,.922))&(np.hypot(x,z)>.10)&((s<.62)|(v>.68))&~((hue>250)&(hue<330)),red&(y>.775)&(y<.99),7,.12,.9405)
    fill('left hip shadow',pos,ok,ok&(az>50)&(az<96)&(np.hypot(x,z)>.10)&(y>.775)&(y<.97)&(B/R>.36)&((hue>300)|(hue<14)|(hue>230)),red&(y>.775)&(y<1.0)&(B/R<.33),6)
    fill('left waist fleck',pos,ok,ok&(az>98)&(az<126)&(y>1.112)&(y<1.18)&(v>.60),red&(y>1.105)&(y<1.24),6)
    fill('right waist shadow',pos,ok,ok&(az>-140)&(az<-95)&(y>1.10)&(y<1.20)&(B/R>.40),red&(y>1.105)&(y<1.26)&(B/R<.33),5)
else:
    pos,ok=part(w<.5); x,y,z=[np.where(ok,pos[...,k],-9) for k in range(3)]; bz=(hue>8)&(hue<34)&(s>.50)&(v>.36)
    fill('shin scuffs',pos,ok,ok&(y>.165)&(y<.345)&(abs(x)>.115)&(abs(x)<.30)&(z>-.05)&(s<.46)&(v>.25),bz&(y>.14)&(y<.42)&(z>-.02),5,.05)
    pos,ok=part(w>=.5); x,y,z=[np.where(ok,pos[...,k],-9) for k in range(3)]
    fill('bracer smear',pos,ok,ok&(x<-.32)&(x>-.58)&(y>1.0)&(y<1.23)&(hue>230)&(hue<352)&(s>.10)&(v>.10),bz&(x<-.30)&(y>1.0)&(y<1.25),5,.06)
# island padding: texels that no triangle covers keep the old paint and bleed in through filtering -> carry the new colour outwards
free=np.isnan(posmap(P,UV,F,W,H)[0][...,0]); done=T.copy(); n0=0
for _ in range(10):
    acc=np.zeros((H,W,3)); cnt=np.zeros((H,W))
    for dy,dx in ((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)):
        acc+=np.roll(A[...,:3]*done[...,None],(dy,dx),(0,1)); cnt+=np.roll(done,(dy,dx),(0,1))
    m=free&~done&(cnt>0); A[m,:3]=acc[m]/cnt[m][:,None]; done|=m; n0+=int(m.sum())
print('padding',n0); D[done&~T]=[0,0,255]
Image.fromarray(D).resize((1024,1024)).save(dbg); save(dst,j,bn,Image.fromarray(A),96)
