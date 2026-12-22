# 뒤 옷판이 다리에 달라붙을 때 골반 쪽 가중치를 늘린다 (0 크레딧). python3 skirt_weights.py <rigged.glb> <결과.glb> <옷단 높이> <허리띠 높이> <골반 몫>   잔 다르크: 0.775 1.10 0.55
# coat/skirt panel: follow the hips more than the thighs, in place edit of JOINTS_0 / WEIGHTS_0 only.
import json,struct,sys
import numpy as np
src,dst,hem,belt,hipshare=sys.argv[1],sys.argv[2],*map(float,sys.argv[3:6])
b=bytearray(open(src,'rb').read()); L=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+L]); base=20+L+8
def view(i,dt,n):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]
    assert not v.get('byteStride') or v['byteStride']==np.dtype(dt).itemsize*n
    return np.frombuffer(b,dtype=dt,count=a['count']*n,offset=base+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
at=j['meshes'][0]['primitives'][0]['attributes']
P=view(at['POSITION'],np.float32,3); J=view(at['JOINTS_0'],np.uint8,4); W=view(at['WEIGHTS_0'],np.float32,4)
names=[j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; ix={n:i for i,n in enumerate(names)}
dense=np.zeros((len(P),len(names)));
for k in range(4): np.add.at(dense,(np.arange(len(P)),J[:,k]),W[:,k])
x,y,z=P.T
arm=dense[:,[i for n,i in ix.items() if 'Arm' in n or 'Hand' in n or 'Shoulder' in n]].sum(1)
cz=np.median(z[(y>hem)&(y<belt)&(abs(x)<.2)])
r=np.hypot(x,(z-cz)*1.15); th=np.arctan2(z-cz,x)
cand=(y>hem-.004)&(y<belt+.03)&(abs(x)<.29)&(arm<.2)
# outer shell: within 2.6 cm of the largest radius in the same direction and height
rmax=np.zeros(len(P)); idx=np.where(cand)[0]
for i in idx:
    d=np.abs((th[idx]-th[i]+np.pi)%(2*np.pi)-np.pi)<.16
    m=d&(np.abs(y[idx]-y[i])<.03); rmax[i]=r[idx][m].max()
skirt=cand&(r>rmax-.026)
t=np.clip((belt+.03-y)/.10,0,1); t=t*t*(3-2*t)     # 0 at the belt, 1 below it
s=np.clip((x/.16)*.5+.5,0,1); s=s*s*(3-2*s)       # soft change from right to left leg
new=np.zeros_like(dense); new[:,ix['Hips']]=hipshare; new[:,ix['LeftUpLeg']]=(1-hipshare)*s; new[:,ix['RightUpLeg']]=(1-hipshare)*(1-s)
k=np.clip((cz-z+.01)/.07,0,1); k=k*k*(3-2*k)          # back panel only, fades out at the sides
f=(t*k*skirt)[:,None]; out=dense*(1-f)+new*f
o=np.argsort(-out,1)[:,:4]; w=np.take_along_axis(out,o,1); w/=w.sum(1,keepdims=True)
ch=skirt&(t*k>0)
J.flags.writeable or None
J2,W2=np.array(J),np.array(W); J2[ch]=o[ch]; W2[ch]=w[ch]
for i,arr in ((at['JOINTS_0'],J2),(at['WEIGHTS_0'],W2)):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; off=base+v.get('byteOffset',0)+a.get('byteOffset',0); raw=arr.tobytes(); b[off:off+len(raw)]=raw
open(dst,'wb').write(b); print('skirt verts',int(skirt.sum()),'changed',int(ch.sum()),'of',len(P))
