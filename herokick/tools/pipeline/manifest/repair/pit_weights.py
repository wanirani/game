# pit_weights.py in.glb out.glb [--xmax .25 --full 1.27 --none 1.345 --keep 0.0]
# torso side inside the arm hole (normal points outwards, |x| < xmax, below the arm pit) follows the spine, not the upper arm / shoulder. Only weights change; 0 credits.
import sys,json,struct,argparse
import numpy as np; from glbtex import load,acc,prim
ap=argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('dst'); ap.add_argument('--xmax',type=float,default=.25); ap.add_argument('--full',type=float,default=1.27); ap.add_argument('--none',type=float,default=1.345); ap.add_argument('--smooth',type=int,default=3); a=ap.parse_args()
j,bn=load(a.src); P,UV,F,p=prim(j,bn); at=p['attributes']; J=acc(j,bn,at['JOINTS_0']).astype(int); W=acc(j,bn,at['WEIGHTS_0']).astype(float); nm=[j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; ix={n:i for i,n in enumerate(nm)}
D=np.zeros((len(P),len(nm)))
for k in range(4): np.add.at(D,(np.arange(len(P)),J[:,k]),W[:,k])
_,w=np.unique(np.round(P,5),axis=0,return_inverse=True); w=w.ravel(); n=w.max()+1; Q=np.zeros((n,3)); Q[w]=P; Dw=np.zeros((n,len(nm))); Dw[w]=D
g=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); N=np.zeros((n,3)); 
for k in range(3): np.add.at(N,w[F[:,k]],g)
N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
ss=lambda x,lo,hi:(lambda t:t*t*(3-2*t))(np.clip((x-lo)/(hi-lo),0,1))
s=np.sign(Q[:,0]); f=ss(s*N[:,0],-.15,.35)*(1-ss(Q[:,1],a.full,a.none))*(1-ss(np.abs(Q[:,0]),a.xmax-.02,a.xmax+.01))*ss(np.abs(Q[:,0]),.08,.12)*ss(Q[:,1],.95,1.02)
E=np.unique(np.sort(np.concatenate([w[F[:,[0,1]]],w[F[:,[1,2]]],w[F[:,[2,0]]]]),1),axis=0); E=E[E[:,0]!=E[:,1]]
for _ in range(a.smooth):   # soften the edge of the mask over the mesh
    acc_=f.copy(); cnt=np.ones(n); np.add.at(acc_,E[:,0],f[E[:,1]]); np.add.at(acc_,E[:,1],f[E[:,0]]); np.add.at(cnt,E[:,0],1); np.add.at(cnt,E[:,1],1); f=.5*f+.5*acc_/cnt
new=Dw.copy(); mv=np.zeros(n)
for side in('Left','Right'):
    for b,q in((side+'Arm',1),(side+'ForeArm',1),(side+'Shoulder',.6)):
        d=new[:,ix[b]]*f*q; new[:,ix[b]]-=d; mv+=d
h=np.clip((Q[:,1]-1.02)/(1.25-1.02),0,1); new[:,ix['Spine02']]+=mv*h; new[:,ix['Spine01']]+=mv*(1-h)
o=np.argsort(-new,1)[:,:4]; v=np.take_along_axis(new,o,1); v/=v.sum(1,keepdims=True)
def put(i,x):
    A=j['accessors'][i]; V=j['bufferViews'][A['bufferView']]; t={5121:np.uint8,5123:np.uint16,5126:np.float32}[A['componentType']]; assert V.get('byteStride') in(None,np.dtype(t).itemsize*4)
    if A.get('normalized'): x=np.round(x*np.iinfo(t).max)
    d=x.astype(t).tobytes(); off=V.get('byteOffset',0)+A.get('byteOffset',0); bn[off:off+len(d)]=d
ch=(np.abs(new-Dw).max(1)>1e-3); keep=~ch[w]; J2=np.where(keep[:,None],J,o[w]); W2=np.where(keep[:,None],W,v[w]); put(at['JOINTS_0'],J2); put(at['WEIGHTS_0'],W2)
js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); js+=b' '*(-len(js)%4)
open(a.dst,'wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(bn))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bn),b'BIN\0')+bytes(bn)); print('changed points',int(ch.sum()),'/',n,'max moved %.2f'%mv.max())
