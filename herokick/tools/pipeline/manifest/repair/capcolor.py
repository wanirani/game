"""capcolor.py <rigged.glb> <out.glb> [--k 1.05]: armpit_cut.py 뒤에 한 번 돌린다 (0 크레딧). armpit_cut 이 덧댄 덮개 면(세 꼭짓점의 UV 가 같은 삼각형)의 법선을 실제 면과 둘레 천에 맞추고,
몸통 쪽 덮개의 색을 둘레 천의 가운뎃값 × k 인 고른 텍셀로 옮긴다. 붉은 옷(R > 2.2 G)만 색을 옮기므로 다른 색 옷이면 그 조건을 고친다."""
import sys,os
from glbtex import *
src,dst=sys.argv[1:3]; k=float(sys.argv[sys.argv.index('--k')+1]) if '--k' in sys.argv else 1.05
j,b=load(src); m=j['meshes'][0]['primitives'][0]; A=m['attributes']; P=acc(j,b,A['POSITION']); U=acc(j,b,A['TEXCOORD_0']).copy(); N=acc(j,b,A['NORMAL']).copy(); I=acc(j,b,m['indices']).reshape(-1,3); T=np.asarray(image(j,b)).astype(np.float32); H,W=T.shape[:2]
at=lambda q:T[(q[...,1]*H).astype(int).clip(0,H-1),(q[...,0]*W).astype(int).clip(0,W-1)]
flat=np.ptp(U[I],axis=1).max(1)<1e-6; keys=np.unique(U[I[flat]].reshape(-1,2).round(6),axis=0); M=T.reshape(H//8,8,W//8,8,3); mean=M.mean((1,3)); dev=M.std((1,3)).max(-1)
for q in keys:
    sel=np.abs(U[I[flat]][:,0]-q).max(1)<1e-5; t=I[flat][sel].astype(int); vs=np.unique(t); c=at(q)
    g=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]]).sum(0); g/=np.linalg.norm(g)                      # 덮개가 실제로 바라보는 쪽. 저장된 법선이 비스듬하면 뒤에서 볼 때 테두리 빛이 덮개 전체에 낀다
    ok=np.setdiff1d(np.where(N@g>.25)[0],np.unique(I[flat]))
    for v in vs: w=ok[np.argsort(np.linalg.norm(P[ok]-P[v],axis=1))[:6]]; n=N[w].mean(0)*.6+g*.4; N[v]=n/np.linalg.norm(n)
    if not c[0]>2.2*c[1]: continue                                      # 소매 쪽 덮개는 그대로
    near=np.setdiff1d(np.argsort(np.linalg.norm(P-P[vs].mean(0),axis=1))[:220],vs); cs=at(U[near]); cs=cs[cs[:,0]>2.2*cs[:,1]]; want=np.median(cs,0)*k
    e=np.abs(mean-want).sum(-1)+dev*3; y,x=np.unravel_index(np.argmin(e),e.shape); nq=np.array([(x*8+4)/W,(y*8+4)/H],np.float32); print('cap',c,'->',at(nq),'want',want.round(),len(vs),'vertices'); U[vs]=nq
a=j['accessors'][A['NORMAL']]; bv=j['bufferViews'][a['bufferView']]; assert a['componentType']==5126 and bv.get('byteStride',12)==12; o=bv.get('byteOffset',0)+a.get('byteOffset',0); r=N.astype(np.float32).tobytes(); b[o:o+len(r)]=r
a=j['accessors'][A['TEXCOORD_0']]; bv=j['bufferViews'][a['bufferView']]; assert a['componentType']==5126 and bv.get('byteStride',8)==8; o=bv.get('byteOffset',0)+a.get('byteOffset',0); r=U.astype(np.float32).tobytes(); b[o:o+len(r)]=r
js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); js+=b' '*(-len(js)%4); open(dst,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+bytes(b))
