# 바탕을 평평하게 한 시트(sheet_flatbg.py 의 결과)의 네 사람을 90 px 씩 띄운다 (0 크레딧). split 이 equalSplit 을 낼 때 쓴다.
#   python3 sheet_respace.py <시트.png> <결과.png>
import sys,numpy as np
from PIL import Image
im=np.asarray(Image.open(sys.argv[1]).convert('RGB')).copy(); H,W,_=im.shape
fg=(np.abs(im.astype(int)-200).max(2)>3); s=fg[:H//2*2,:W//2*2].reshape(H//2,2,W//2,2).any((1,3))
# union-find over row runs
par=[]; 
def f(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
runs=[]; prev=[]
for r in range(s.shape[0]):
    d=np.diff(np.concatenate([[0],s[r].astype(int),[0]])); st=np.flatnonzero(d==1); en=np.flatnonzero(d==-1); cur=[]
    for a,b in zip(st,en):
        i=len(par); par.append(i); cur.append((a,b,i)); runs.append((r,a,b,i))
        for (c,e,j) in prev:
            if c<=b and e>=a: par[f(i)]=f(j)
    prev=cur
area={}; box={}
for r,a,b,i in runs:
    k=f(i); area[k]=area.get(k,0)+b-a; q=box.get(k,[9e9,0,9e9,0]); box[k]=[min(q[0],a),max(q[1],b),min(q[2],r),max(q[3],r)]
big=sorted(sorted(area,key=area.get,reverse=True)[:4],key=lambda k:(box[k][0]+box[k][1])/2); print([ (area[k],box[k]) for k in big],'small',sum(v for k,v in area.items() if k not in big))
lab=np.full(s.shape,-1,np.int8)
for r,a,b,i in runs:
    k=f(i)
    if k in big: lab[r,a:b]=big.index(k)
    elif area[k]>30:
        c=(a+b)/2; lab[r,a:b]=min(range(4),key=lambda n:max(box[big[n]][0]-c,c-box[big[n]][1],0))
L=np.kron(lab,np.ones((2,2),np.int8)); gap=90; ws=[(box[k][1]-box[k][0])*2 for k in big]; T=sum(ws)+gap*5
out=np.full((H,T,3),200,np.uint8); x=gap
for n,k in enumerate(big):
    x0=box[k][0]*2; w=ws[n]; m=L[:,x0:x0+w]==n; reg=out[:m.shape[0],x:x+w]; reg[m]=im[:m.shape[0],x0:x0+w][m]; x+=w+gap
Image.fromarray(out).save(sys.argv[2]); print(out.shape)
