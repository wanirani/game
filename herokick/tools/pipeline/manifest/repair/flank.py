"""flank.py <in.glb> <out.glb> --lo 1.17 --hi 1.30 --x 0.213   (0 credits)
A flank skinned to the upper arm is pulled out like a wing when the arm goes up. Below the armpit the arm-bone weight of the torso side (|x| < x) is faded out:
full at height hi, zero at height lo; the freed weight goes to the spine bones the vertex already follows. Shape, texture, arms and shoulders stay as they are."""
import argparse,json,struct,numpy as np
ap=argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--lo',type=float,default=1.17); ap.add_argument('--hi',type=float,default=1.30); ap.add_argument('--x',type=float,default=.213); A=ap.parse_args()
from glbtex import load,acc
j,bn=load(A.src); at=j['meshes'][0]['primitives'][0]['attributes']; P=acc(j,bn,at['POSITION']).astype(float); J=acc(j,bn,at['JOINTS_0']).astype(int); W=acc(j,bn,at['WEIGHTS_0']).astype(np.float64).copy(); W/=W.sum(1,keepdims=True)
nm=[j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; arm=np.array([('Arm' in n or 'Hand' in n or 'Shoulder' in n) for n in nm]); sp=nm.index('Spine01'); J2=acc(j,bn,at['JOINTS_0']).copy()
t=np.clip((P[:,1]-A.lo)/(A.hi-A.lo),0,1); t=t*t*(3-2*t); sel=(abs(P[:,0])<A.x)&(P[:,1]<A.hi)&(P[:,1]>.6); a=arm[J]; before=(W*a).sum(1); n=0
for i in np.flatnonzero(sel&(before>1e-4)):
    m=a[i]; free=(W[i][m]*(1-t[i])).sum(); W[i][m]*=t[i]; o=W[i][~m].sum()
    if o>.05: W[i][~m]*=(o+free)/o
    else:
        k=int(np.argmin(np.where(m,W[i],9))); J2[i][k]=sp; W[i][k]=free+(0 if m[k] else W[i][k])
    n+=1
W/=W.sum(1,keepdims=True)
def put(ai,V):
    q=j['accessors'][ai]; v=j['bufferViews'][q['bufferView']]; o=v.get('byteOffset',0)+q.get('byteOffset',0); assert not v.get('byteStride') or v['byteStride']==V.dtype.itemsize*4; bn[o:o+V.nbytes]=V.tobytes()
assert j['accessors'][at['WEIGHTS_0']]['componentType']==5126; put(at['WEIGHTS_0'],W.astype('<f4')); put(at['JOINTS_0'],J2)
js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); js+=b' '*(-len(js)%4)
open(A.dst,'wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(bn))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bn),b'BIN\0')+bytes(bn))
b2=(W*arm[J2]).sum(1); print('vertices changed',n,'arm weight mean before/after',round(before[sel&(before>1e-4)].mean(),3),round(b2[sel&(before>1e-4)].mean(),3))
