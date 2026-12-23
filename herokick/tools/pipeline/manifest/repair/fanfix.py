# lower the ivory and the tint panels of the fan so that they stay under the bloom threshold in the match light (vertex colours only, geometry untouched)
import sys
from glbtex import *
src,dst,kb,kt=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4])
j,b=load(src)
for p in j['meshes'][0]['primitives']:
    i=p['attributes']['COLOR_0']; a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; c=acc(j,b,i).copy(); st=bv.get('byteStride',0); assert st in (0,12), st
    k=np.ones(len(c),np.float32)
    if p['material']==0: k=np.where(c.min(1)>.35,kb,1.)
    if p['material']==2: k[:]=kt
    c=(c*k[:,None]).astype(np.float32); o=bv.get('byteOffset',0)+a.get('byteOffset',0); b[o:o+c.nbytes]=c.tobytes()
    if 'max' in a: a['max']=[float(v) for v in c.max(0)]; a['min']=[float(v) for v in c.min(0)]
    print(p['material'],'changed',int((k<1).sum()),'of',len(k),'max now',c.max().round(3))
js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4); open(dst,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(b))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(b),b'BIN\0')+bytes(b))
