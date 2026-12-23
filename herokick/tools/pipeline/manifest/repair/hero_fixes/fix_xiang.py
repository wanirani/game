import sys; from texlib import *
m=Mesh(sys.argv[1]); x,y,z=m.pos[...,0],m.pos[...,1],m.pos[...,2]; h,s,v=m.hsv()
vis=np.zeros(len(m.F)+1,bool)
for a in (90,-90,60,-60,120,-120):
    b=(-.3,.3,.5,.8); vis[np.unique(m.visible(a,b,600))]=True
vis[-1]=False; V=m.ok&vis[m.tri]
yel=V&(h>24)&(h<62)&(s>.45)&(v>.3)&(y<.69)
# the hem is the outermost yellow; the drips sit on the trousers = nearer to the leg axis
lx=np.where(x>0,.165,-.165)  # rough leg axis
for y0,y1 in ((.62,.64),(.64,.655),(.655,.67),(.67,.69)):
    k=yel&(y>=y0)&(y<y1); print(y0,k.sum(), np.percentile(np.abs(x[k]),[5,50,95]).round(3) if k.any() else '')
ys,xs=np.where(yel); Q=m.pos[ys,xs]; np.save('xy.npy',np.c_[Q,m.T[ys,xs]])
drip=V&(np.abs(z)<.095)&(np.abs(x)>.12)&(y<.676-.021*(z/.1)**2)&(y>.62)&(h>8)&(h<62)&(s>.35)
for _ in range(3):
    k=drip.copy(); k[1:]|=drip[:-1]; k[:-1]|=drip[1:]; k[:,1:]|=drip[:,:-1]; k[:,:-1]|=drip[:,1:]; drip=k&V&(y<.677-.021*(z/.1)**2)&(np.abs(z)<.1)
red=m.ok&(y<.65)&(y>.58)&((h<8)|(h>345))&(s>.5); ys,xs=np.where(drip); print('drip',len(ys),'red',red.sum()); m.T[ys,xs]=m.nearest(m.pos[ys,xs],red,(1,.6,1),12,3); m.save(sys.argv[2])
