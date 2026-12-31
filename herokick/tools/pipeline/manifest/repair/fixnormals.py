# usage: fixnormals.py in.glb out.glb  : only vertices whose normal opposes the area-weighted mean normal of the faces around the same point (dot < 0) get that mean normal; nothing else changes
import sys,json,struct
import numpy as np; from glbtex import load,acc,prim
src,dst=sys.argv[1:3]; j,bn=load(src); P,UV,F,p=prim(j,bn); ai=p['attributes']['NORMAL']; N=acc(j,bn,ai).copy(); A=j['accessors'][ai]; V=j['bufferViews'][A['bufferView']]; assert A['componentType']==5126 and V.get('byteStride',12)==12
g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
_,key=np.unique(np.round(P,5),axis=0,return_inverse=True); key=key.ravel(); acc_=np.zeros((key.max()+1,3))
for k in range(3): np.add.at(acc_,key[F[:,k]],g)
m=acc_[key]; L=np.linalg.norm(m,axis=1); tot=np.zeros(key.max()+1)
for k in range(3): np.add.at(tot,key[F[:,k]],np.linalg.norm(g,axis=1))
flat=L/(tot[key]+1e-12); m/=L[:,None]+1e-12; d=(N*m).sum(1); bad=(d<0)&(flat>.35)
N[bad]=m[bad]; off=V.get('byteOffset',0)+A.get('byteOffset',0); bn[off:off+N.nbytes]=N.astype('<f4').tobytes()
js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); js+=b' '*(-len(js)%4)
open(dst,'wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(bn))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bn),b'BIN\0')+bytes(bn))
print(src.split('/')[-2],'vertices',len(P),'fixed',int(bad.sum()))
