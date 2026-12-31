# recolor.py <hero> <in rigged.glb> <out.glb> : free local re-colour of a rigged texture. Works on hue/sat/value with soft masks limited by 3D position and by the bone a face belongs to.
import sys
from texlib import *
from PIL import ImageFilter
hero,src,dst=sys.argv[1:4]
m=Mesh(src); H,S,V=m.hsv(); ok0=m.ok.copy()
for _ in range(4):   # carry position and face over the island edge, otherwise thin lines of the old colour stay on the seams
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        k=(m.tri<0)&(np.roll(m.tri,(dy,dx),(0,1))>=0); m.pos[k]=np.roll(m.pos,(dy,dx),(0,1))[k]; m.tri[k]=np.roll(m.tri,(dy,dx),(0,1))[k]
ok=m.tri>=0; x,y,z=[np.nan_to_num(m.pos[...,i],nan=-9) for i in range(3)]
T=m.T/255.; mx=T.max(-1); mn=T.min(-1); V=mx; S=np.where(mx>0,(mx-mn)/np.maximum(mx,1e-6),0)
sm=lambda a,lo,hi: np.clip((a-lo)/(hi-lo),0,1)**2*(3-2*np.clip((a-lo)/(hi-lo),0,1))
band=lambda a,l0,l1,h1,h0: sm(a,l0,l1)*(1-sm(a,h1,h0))
# bone group per triangle
names=[m.j['nodes'][n].get('name') for n in m.j['skins'][0]['joints']]; J=acc(m.j,m.bn,m.p['attributes']['JOINTS_0']).astype(int); W=acc(m.j,m.bn,m.p['attributes']['WEIGHTS_0']).astype(float); W/=W.sum(1,keepdims=True)+1e-9
def group(keys):
    sel=np.array([any(k in n for k in keys) for n in names]); w=(W*sel[J]).sum(1); fw=w[m.F].mean(1); return np.where(ok,fw[np.maximum(m.tri,0)],0)
gHead=group(['Head','head','neck']); gArm=group(['Hand','ForeArm','LeftArm','RightArm']); gHand=group(['Hand']); gLeg=group(['UpLeg','Leg','Hips']); gFoot=group(['Foot','Toe'])
def curve(v,pts): xs,ys=zip(*pts); return np.interp(v,xs,ys)
def blur(w,r=1.2): return np.asarray(Image.fromarray((w*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float)/255
def hsv2rgb(h,s,v):
    h=(h%360)/60; i=np.floor(h).astype(int)%6; f=h-np.floor(h); p=v*(1-s); q=v*(1-s*f); t=v*(1-s*(1-f)); c=[(v,t,p),(q,v,p),(p,v,t),(p,q,v),(t,p,v),(v,p,q)]; o=np.zeros(h.shape+(3,))
    for k in range(6): o[i==k]=np.stack(c[k],-1)[i==k]
    return o
def apply(w,hue=None,sat=None,val=None):
    # w mask; hue target (deg, or None = keep), sat function, val function
    global T,V,S,H
    h=H if hue is None else np.full_like(H,hue); s=S if sat is None else np.clip(sat(S),0,1); v=V if val is None else np.clip(val(V),0,1); n=hsv2rgb(h,s,v); T=T*(1-w[...,None])+n*w[...,None]
    mx=T.max(-1); mn=T.min(-1); d=np.maximum(mx-mn,1e-6); V=mx; S=np.where(mx>0,(mx-mn)/np.maximum(mx,1e-6),0); r,g,b=T[...,0],T[...,1],T[...,2]
    H=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'recolor_ops',f'ops_{hero}.py')).read())
# padding around each island: refill the uncovered texels from the nearest covered ones, so that filtering never brings the old colour back
A=np.where(ok[...,None],T,0.); C=ok.astype(float)
for _ in range(24):
    if C.all(): break
    P=np.zeros_like(A); N=np.zeros_like(C)
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)): c=np.roll(C,(dy,dx),(0,1)); P+=np.roll(A,(dy,dx),(0,1))*c[...,None]; N+=c
    k=(C==0)&(N>0); A[k]=P[k]/N[k][:,None]; C[k]=1
T=np.where((C>0)[...,None],A,T)
v=T.max(-1); print('dark<.20: %.2f%%'%(100*(v[ok0]<.2).mean())); m.T=(T*255).round().clip(0,255).astype(np.float32); m.save(dst); Image.fromarray(m.T.astype(np.uint8)).save(os.path.splitext(dst)[0]+'_tex.png')
