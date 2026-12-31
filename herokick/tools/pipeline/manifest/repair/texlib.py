# texlib.py : helpers for free texture repairs on a (rested) hero mesh, 1.8 m scale. visible(yaw) = triangles seen from that side
import sys
import numpy as np; from glbtex import *
class Mesh:
    def __init__(s,path):
        s.j,s.bn=load(path); s.P,s.UV,s.F,s.p=prim(s.j,s.bn); s.P=s.P.astype(float); k=1.8/np.ptp(s.P[:,1]); s.P*=k; s.P[:,1]-=s.P[:,1].min(); s.im=image(s.j,s.bn); s.T=np.asarray(s.im).astype(np.float32).copy(); s.H,s.W=s.T.shape[:2]
        s.pos,s.tri=posmap(s.P.astype(np.float32),s.UV,s.F,s.W,s.H); s.ok=s.tri>=0
    def visible(s,yaw,box,px=900):
        t=np.radians(yaw); c,n=np.cos(t),np.sin(t); X=s.P[:,0]*c-s.P[:,2]*n; Z=s.P[:,0]*n+s.P[:,2]*c; Y=s.P[:,1]; x0,x1,y0,y1=box; k=px/(x1-x0); H=int((y1-y0)*k); sx=(X-x0)*k; sy=(y1-Y)*k; zb=np.full((H,px),-9e9); fb=np.full((H,px),-1)
        for i,(a,b,d) in enumerate(s.F):
            ax,bx,dx=sx[a],sx[b],sx[d]; ay,by,dy=sy[a],sy[b],sy[d]; u0,u1=int(max(0,np.floor(min(ax,bx,dx)))),int(min(px-1,np.ceil(max(ax,bx,dx)))); v0,v1=int(max(0,np.floor(min(ay,by,dy)))),int(min(H-1,np.ceil(max(ay,by,dy))))
            if u1<u0 or v1<v0: continue
            D=(by-dy)*(ax-dx)+(dx-bx)*(ay-dy)
            if abs(D)<1e-9: continue
            yy,xx=np.mgrid[v0:v1+1,u0:u1+1]; l0=((by-dy)*(xx+.5-dx)+(dx-bx)*(yy+.5-dy))/D; l1=((dy-ay)*(xx+.5-dx)+(ax-dx)*(yy+.5-dy))/D; l2=1-l0-l1; m=(l0>=-1e-4)&(l1>=-1e-4)&(l2>=-1e-4); z=l0*Z[a]+l1*Z[b]+l2*Z[d]; m&=z>zb[v0:v1+1,u0:u1+1]; zb[v0:v1+1,u0:u1+1][m]=z[m]; fb[v0:v1+1,u0:u1+1][m]=i
        return fb
    def hsv(s):
        h=np.asarray(Image.fromarray(s.T.clip(0,255).astype(np.uint8)).convert('HSV')).astype(float); return h[...,0]*360/255,h[...,1]/255,h[...,2]/255
    def nearest(s,Q,src,scale=(1,1,1),k=6,step=1):
        # colours of the k nearest source texels (mask) for the 3D points Q
        ys,xs=np.where(src); ys,xs=ys[::step],xs[::step]; G=(s.pos[ys,xs]*np.array(scale)).astype(np.float32); C=s.T[ys,xs]; Q=(Q*np.array(scale)).astype(np.float32); out=np.zeros((len(Q),3),np.float32)
        for i in range(0,len(Q),200):
            d=((Q[i:i+200,None]-G[None])**2).sum(-1); j=np.argpartition(d,k,1)[:,:k]; w=1/(np.take_along_axis(d,j,1)+1e-7); out[i:i+200]=(C[j]*w[...,None]).sum(1)/w.sum(1)[:,None]
        return out
    def save(s,path): save(path,s.j,s.bn,Image.fromarray(s.T.clip(0,255).astype(np.uint8)))
