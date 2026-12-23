import sys; from texlib import *
m=Mesh(sys.argv[1]); fb=m.visible(90,(-.3,.3,1.2,1.6)); vis=np.zeros(len(m.F)+1,bool); vis[np.unique(fb)]=True; vis[-1]=False
V=m.ok&vis[m.tri]; x,y,z=m.pos[...,0],m.pos[...,1],m.pos[...,2]
h,s,v=m.hsv(); plate=V&(x>.28)&(y>1.27)&(y<1.60)&((h>20)&(h<62)|(s<.2)|(v<.25)); print('plate',plate.sum())
c=-.03; r=.052; reg=V&(y>1.322)&(y<1.515)&(abs(z-c)<r)&(x>.28); src=plate&(z>c+r-.012)&(z<.09)&(y>1.29)&(y<1.54)
ys,xs=np.where(reg); Q=m.pos[ys,xs].copy(); a=np.abs(Q[:,2]-c); Q[:,2]=c+2*r-a   # both halves mirror the clean front part of the plate
N=m.nearest(Q,src,(0.15,1,1),4); w=np.clip((r-a)/.012,0,1)[:,None]; w*=np.clip((Q[:,1]-1.322)/.008,0,1)[:,None]*np.clip((1.515-Q[:,1])/.012,0,1)[:,None]
print('patched',len(Q),'src',src.sum()); m.T[ys,xs]=m.T[ys,xs]*(1-w)+N*w
h,s,v=m.hsv(); pale=m.ok&(y>.55)&(y<.80)&(abs(x)<.11)&(z<.05)&(((s<.45)&(v>.55))|((h>35)&(h<70)&(v>.45))); fr=np.zeros_like(pale)
back=m.visible(180,(-.3,.3,.5,.9)); vb=np.zeros(len(m.F)+1,bool); vb[np.unique(back)]=True; vb[-1]=False; pale&=~vb[m.tri]; print('pale',pale.sum())
for _ in range(4):
    k=pale.copy(); k[1:]|=pale[:-1]; k[:-1]|=pale[1:]; k[:,1:]|=pale[:,:-1]; k[:,:-1]|=pale[:,1:]; pale=k&m.ok&~vb[m.tri]&(z<.05)
m.T[pale]=[52,112,106]; m.save(sys.argv[2])
