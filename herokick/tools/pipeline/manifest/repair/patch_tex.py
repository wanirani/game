"""patch_tex.py <in.glb> <out.glb> <debug.png>  boudica: refill hand-coloured texels under the belt (left hip) from the nearest cloth texels in 3D."""
import sys,json,struct,io,numpy as np,colorsys
from PIL import Image
src,dst,dbg=sys.argv[1:4]; b=open(src,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; g=json.loads(b[20:20+jl]); bo=20+jl+8; B=b[bo:bo+struct.unpack('<I',b[20+jl:24+jl])[0]]
C={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def acc(i):
    a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; n=N[a['type']]; dt=np.dtype(C[a['componentType']]); o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or dt.itemsize*n
    r=np.ndarray((a['count'],n),dt,B,o,(st,dt.itemsize)).copy(); return r
p=g['meshes'][0]['primitives'][0]; P=acc(p['attributes']['POSITION']).astype(float); UV=acc(p['attributes']['TEXCOORD_0']).astype(float); I=acc(p['indices']).reshape(-1,3).astype(int)
print('range',P.min(0),P.max(0),'images',len(g['images']),g['images'])
S=1.8/np.ptp(P[:,1]) if np.ptp(P[:,1])>np.ptp(P[:,2]) else 1; P=P*S; P[:,1]-=P[:,1].min(); print('scaled',P.min(0),P.max(0))
mi=g['materials'][p.get('material',0)]['pbrMetallicRoughness']['baseColorTexture']['index']; ii=g['textures'][mi].get('source',0); iv=g['images'][ii]['bufferView']; v=g['bufferViews'][iv]
im=Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB'); W,H=im.size; A=np.asarray(im).copy()
pos=np.full((H,W,3),np.nan)
J=acc(p['attributes']['JOINTS_0']).astype(int); WT=acc(p['attributes']['WEIGHTS_0']).astype(float); WT/=WT.sum(1,keepdims=True)
nm=[g['nodes'][j].get('name','') for j in g['skins'][0]['joints']]; arm=np.array([any(k in n for k in ('Arm','Hand','Shoulder')) for n in nm]); aw=(WT*arm[J]).sum(1); print('arm bones',[n for n,a in zip(nm,arm) if a])
sel=[t for t in I if 0.80<P[t][:,1].mean()<1.16 and abs(P[t][:,0].mean())<0.30 and aw[t].mean()<.45]
for t in sel:
    q=UV[t]*[W,H]; x0,y0=np.floor(q.min(0)).astype(int)-1; x1,y1=np.ceil(q.max(0)).astype(int)+1; xs,ys=np.meshgrid(np.arange(max(x0,0),min(x1,W-1)+1),np.arange(max(y0,0),min(y1,H-1)+1)); d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
    if abs(d)<1e-9: continue
    a=((q[1,1]-q[2,1])*(xs+.5-q[2,0])+(q[2,0]-q[1,0])*(ys+.5-q[2,1]))/d; c=((q[2,1]-q[0,1])*(xs+.5-q[2,0])+(q[0,0]-q[2,0])*(ys+.5-q[2,1]))/d; e=1-a-c; m=(a>-.08)&(c>-.08)&(e>-.08)
    pp=a[...,None]*P[t[0]]+c[...,None]*P[t[1]]+e[...,None]*P[t[2]]; pos[ys[m],xs[m]]=pp[m]
ok=~np.isnan(pos[...,0]); hsv=np.asarray(im.convert('HSV')).astype(int); h,s,val=hsv[...,0]*360/255,hsv[...,1]/255,hsv[...,2]/255
x,y,z=[np.where(ok,pos[...,k],-9) for k in range(3)]
hip=ok&(y>0.82)&(y<1.135)&(abs(x)<.27)
pale=hip&(s<.52)&(val>.62)&((h<40)|(h>325))
print('hip texels',hip.sum(),'pale',pale.sum()); ys,xs=np.where(pale)
if len(ys): 
    q=pos[ys,xs]; print('pale pos min/max/med',q.min(0),q.max(0),np.median(q,0)); print('by side',(q[:,0]>0).sum(),(q[:,0]<0).sum())
np.savez(dbg.replace('.png','.npz'),pos=pos,pale=pale)
D=A.copy(); D[pale]=[0,255,0]; Image.fromarray(D).resize((1024,1024)).save(dbg)
if dst!='-':
    az=np.degrees(np.arctan2(x,z)); box=ok&(((az>-97)&(az<-52)&(y>.84)&(y<1.105))|((az>82)&(az<116)&(y>1.0)&(y<1.133)))
    skin=((s<.60)&(val>.52)&((h<42)|(h>322)))|((s<.40)&(val>.60)); core=box&skin; print('core',core.sum())
    for _ in range(7):
        k=core.copy(); k[1:]|=core[:-1]; k[:-1]|=core[1:]; k[:,1:]|=core[:,:-1]; k[:,:-1]|=core[:,1:]; core=k
    core&=ok; good=hip&~core&~pale&(y<1.128)&~((h>14)&(h<50)); 
    for side in (-1,1):
        near=good&(np.sign(x)==side)&((az*side)>30)&((az*side)<135); G=pos[near][::3].astype(np.float32); GC=A[near][::3].astype(np.float32); sd=core&(np.sign(x)==side); ys,xs=np.where(sd); Q=pos[ys,xs].astype(np.float32); print('side',side,len(Q),len(G)); wt=np.array([1,.8,1],np.float32)
        for i in range(0,len(Q),200):
            d=((Q[i:i+200,None]-G[None])**2*wt).sum(-1); j=np.argpartition(d,24,1)[:,:24]; dd=np.take_along_axis(d,j,1); w=1/(dd+6e-6); A[ys[i:i+200],xs[i:i+200]]=(GC[j]*w[...,None]).sum(1)/w.sum(1)[:,None]
    print('filled',core.sum()); out=io.BytesIO(); mt=g['images'][ii].get('mimeType','image/png'); Image.fromarray(A).save(out,'PNG' if 'png' in mt else 'JPEG',**({} if 'png' in mt else {'quality':96,'subsampling':0})); data=out.getvalue()
    parts=[]; off=0
    for k,bv in enumerate(g['bufferViews']):
        d=data if k==iv else B[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]; bv['byteOffset']=off; bv['byteLength']=len(d); d+=b'\0'*(-len(d)%4); parts.append(d); off+=len(d)
    nb=b''.join(parts); g['buffers'][0]['byteLength']=len(nb); j=json.dumps(g,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
    open(dst,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(nb))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(nb),0x4E4942)+nb); print('wrote',dst)
