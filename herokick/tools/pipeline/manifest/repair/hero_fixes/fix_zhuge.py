# free texture repair: the painted hand shadows on both coat sides and on the belt become a straight blend between the clean cloth in front of and behind the hand
import sys; from texlib import *
m=Mesh(sys.argv[1]); x,y,z=m.pos[...,0],m.pos[...,1],m.pos[...,2]; h,s,v=m.hsv()
c=m.P[m.F].mean(1); keep=~((abs(c[:,0])>.235)&(c[:,1]>.6)&(c[:,1]<1.25)); F0=m.F; idx=np.nonzero(keep)[0]; z0,z1=(-.072,.086)
for side,yaw in ((1,90),(-1,-90)):
    m.F=F0[keep]; fb=m.visible(yaw,(-.26,.26,.78,1.2),900); m.F=F0; vis=np.zeros(len(F0)+1,bool); u=np.unique(fb); vis[idx[u[u>=0]]]=True; V=m.ok&vis[m.tri]&(np.sign(x)==side); grey=(s<.16)&(v<.76)
    for nm,y0,y1,ok,srcok in (('belt',1.0535,1.130,(abs(x)<.205)&~((s<.35)&(v<.78)),(h>30)&(h<55)&(s>.7)&(v>.45)),('skirt',.800,1.037,~grey&~((y>1.02)&(s<.22)&(v<.8)),~grey&(s>.15)&(v>.6))):
        sk=V&(y>y0)&(y<y1)&ok&(z>z0)&(z<z1); src=V&(y>y0-.02)&(y<y1+.01)&srcok&~((y<1.04) if nm=='belt' else (y>1.035)); ys,xs=np.where(sk); Q=m.pos[ys,xs]; E=[]
        for a,b in ((z0-.014,z0+.002),(z1-.002,z1+.014)):
            q=Q.copy(); q[:,2]=(a+b)/2; g=src&(z>a)&(z<b); E.append(m.nearest(q,g,(.02,1,.15),30 if nm=='skirt' else 14,1))
        t=((Q[:,2]-z0)/(z1-z0))[:,None]; t=t*t*(3-2*t); N=E[0]*(1-t)+E[1]*t; w=np.minimum(np.clip((Q[:,2]-z0)/.012,0,1),np.clip((z1-Q[:,2])/.012,0,1))[:,None]; m.T[ys,xs]=m.T[ys,xs]*(1-w)+N*w; print(side,nm,len(ys))
m.save(sys.argv[2])
