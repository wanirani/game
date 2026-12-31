# slices.py rigged.glb out.png : horizontal slices of the rest mesh at several heights (rest pose, bind) coloured by arm weight
import sys,json,struct,numpy as np
from PIL import Image,ImageDraw
b=open(sys.argv[1],'rb').read(); L=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+L]); base=20+L+8
CT={5126:np.float32,5121:np.uint8,5123:np.uint16,5125:np.uint32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n=NC[a['type']]; dt=CT[a['componentType']]
    return np.frombuffer(b,dt,a['count']*n,base+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
p=j['meshes'][0]['primitives'][0]; P=acc(p['attributes']['POSITION']); F=acc(p['indices']).reshape(-1,3).astype(int); J=acc(p['attributes']['JOINTS_0']); W=acc(p['attributes']['WEIGHTS_0']).astype(float)
if W.max()>1.5: W=W/255
names=[j['nodes'][k]['name'] for k in j['skins'][0]['joints']]
arm=np.array(['Arm' in n or 'Hand' in n for n in names]); aw=(arm[J]*W).sum(1)
ys=[float(y) for y in sys.argv[3].split(',')] if len(sys.argv)>3 else list(np.arange(1.40,.98,-.03)); S=340; cols=7; rows=(len(ys)+cols-1)//cols
o=Image.new('RGB',(cols*S,rows*S),'white'); d=ImageDraw.Draw(o)
for k,y in enumerate(ys):
    ox,oy=(k%cols)*S,(k//cols)*S; d.text((ox+4,oy+4),f'y={y:.3f}',fill='black'); Y=P[:,1][F]; m=(Y.min(1)<y)&(Y.max(1)>=y)
    for f in F[m]:
        pts=[]
        for a,c in ((0,1),(1,2),(2,0)):
            ya,yc=P[f[a],1],P[f[c],1]
            if (ya<y)!=(yc<y):
                t=(y-ya)/(yc-ya); q=P[f[a]]*(1-t)+P[f[c]]*t; pts.append((q[0],q[2],aw[f[a]]*(1-t)+aw[f[c]]*t))
        if len(pts)==2:
            w=(pts[0][2]+pts[1][2])/2; col=(int(255*w),40,int(255*(1-w)))
            d.line([(ox+S/2+pts[0][0]*S/1.3,oy+S/2+pts[0][1]*S/1.3),(ox+S/2+pts[1][0]*S/1.3,oy+S/2+pts[1][1]*S/1.3)],fill=col,width=2)
o.save(sys.argv[2]); print(P.min(0),P.max(0))
