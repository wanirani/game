# small GLB helpers: read arrays, rasterise 3D position into UV space, swap the texture (raw file never touched)
import json,struct,io,numpy as np
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); o=20+n; m=struct.unpack('<I',b[o:o+4])[0]; return j,bytearray(b[o+8:o+8+m])
def acc(j,bn,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; t=CT[a['componentType']]; c=NC[a['type']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0); sz=np.dtype(t).itemsize*c
    if st and st!=sz:
        r=np.frombuffer(bytes(bn),np.uint8); idx=off+np.arange(a['count'])[:,None]*st+np.arange(sz); v=r[idx].copy().view(t).reshape(a['count'],c)
    else: v=np.frombuffer(bytes(bn[off:off+sz*a['count']]),t).reshape(a['count'],c)
    if a.get('normalized'): v=v.astype(np.float32)/np.iinfo(t).max
    return v
def image(j,bn,k=0):
    bv=j['bufferViews'][j['images'][k]['bufferView']]; o=bv.get('byteOffset',0); return Image.open(io.BytesIO(bytes(bn[o:o+bv['byteLength']]))).convert('RGB')
def prim(j,bn):
    p=j['meshes'][0]['primitives'][0]; return acc(j,bn,p['attributes']['POSITION']).astype(np.float32),acc(j,bn,p['attributes']['TEXCOORD_0']).astype(np.float32),acc(j,bn,p['indices']).reshape(-1,3).astype(int),p
def posmap(P,UV,F,W,H,pad=2,extra=None):
    out=np.full((H,W,3),np.nan,np.float32); tri=np.full((H,W),-1,np.int32)
    uv=UV*np.array([W,H],np.float32)-.5
    for fi,(a,b,c) in enumerate(F):
        A,B,C=uv[a],uv[b],uv[c]; x0=max(0,int(np.floor(min(A[0],B[0],C[0])))-1); x1=min(W-1,int(np.ceil(max(A[0],B[0],C[0])))+1); y0=max(0,int(np.floor(min(A[1],B[1],C[1])))-1); y1=min(H-1,int(np.ceil(max(A[1],B[1],C[1])))+1)
        d=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1])
        if abs(d)<1e-9 or x1<x0 or y1<y0: continue
        yy,xx=np.mgrid[y0:y1+1,x0:x1+1]; l0=((B[1]-C[1])*(xx-C[0])+(C[0]-B[0])*(yy-C[1]))/d; l1=((C[1]-A[1])*(xx-C[0])+(A[0]-C[0])*(yy-C[1]))/d; l2=1-l0-l1
        e=.75/max(1e-6,np.sqrt(abs(d))); m=(l0>=-e)&(l1>=-e)&(l2>=-e); m&=(tri[y0:y1+1,x0:x1+1]<0)|((l0>=0)&(l1>=0)&(l2>=0))
        if not m.any(): continue
        q=l0[m][:,None]*P[a]+l1[m][:,None]*P[b]+l2[m][:,None]*P[c]; out[y0:y1+1,x0:x1+1][m]=q; tri[y0:y1+1,x0:x1+1][m]=fi
    return out,tri
def save(p,j,bn,img,quality=95,k=0):
    # append the new picture as a new bufferView
    mt=j['images'][k].get('mimeType','image/jpeg'); f=io.BytesIO(); img.save(f,'PNG' if 'png' in mt else 'JPEG',**({} if 'png' in mt else {'quality':quality,'subsampling':0})); d=f.getvalue()
    bn=bytearray(bn)
    while len(bn)%4: bn.append(0)
    j['bufferViews'].append({'buffer':0,'byteOffset':len(bn),'byteLength':len(d)}); j['images'][k]['bufferView']=len(j['bufferViews'])-1; bn+=d
    while len(bn)%4: bn.append(0)
    j['buffers'][0]['byteLength']=len(bn); js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode()
    while len(js)%4: js+=b' '
    open(p,'wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(bn))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bn),b'BIN\0')+bytes(bn))
