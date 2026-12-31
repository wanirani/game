import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D='/home/user/game/herokick/tools/pipeline/.work/inbox/jpn/minamoto_yoshitsune/'
im=Image.open(D+'pictures_candidates/full_before_close.png').convert('RGBA'); a=np.array(im).astype(np.float32); H,W=a.shape[:2]
S=8
def poly(box,pts):
    x0,y0,x1,y1=box; m=Image.new('L',((x1-x0)*S,(y1-y0)*S),0)
    ImageDraw.Draw(m).polygon([((x-x0)*S,(y-y0)*S) for x,y in pts],fill=255)
    m=m.resize((x1-x0,y1-y0),Image.BOX); o=np.zeros((H,W),np.float32); o[y0:y1,x0:x1]=np.array(m)/255.; return o
def line(box,pts,w):
    x0,y0,x1,y1=box; m=Image.new('L',((x1-x0)*S,(y1-y0)*S),0)
    d=ImageDraw.Draw(m); d.line([((x-x0)*S,(y-y0)*S) for x,y in pts],fill=255,width=int(w*S),joint='curve')
    m=m.resize((x1-x0,y1-y0),Image.BOX); o=np.zeros((H,W),np.float32); o[y0:y1,x0:x1]=np.array(m)/255.; return o
def erase(m): a[...,3]*=1-m
def ink(m,c,al=1.):
    k=(m*al)[...,None]; A=a[...,3:4]/255; oa=k+A*(1-k)
    a[...,:3]=np.where(oa>0,(np.array(c,np.float32)*k+a[...,:3]*A*(1-k))/np.maximum(oa,1e-6),a[...,:3]); a[...,3:4]=oa*255
B=(420,1000,500,1080)
# extra fingertip on the little finger
nub=[(466.4,1036.6),(468.2,1034.4),(470.6,1031.4),(473,1028.6),(490,1026),(492,1046),(470,1054),(467.4,1054),(466.4,1047),(465.9,1041)]
erase(poly(B,nub))
ink(line(B,[(471.6,1029.4),(469,1032.6),(466.6,1035.6),(465.6,1039),(465.7,1044),(466,1049),(466.4,1054)],1.5),(88,56,48),.92)
# pale scrap between ring and little finger
erase(poly(B,[(441.2,1025.6),(445.2,1025.6),(446,1030),(445,1040),(441,1040),(440.8,1034)]))
# wedge behind the front shin
B2=(920,1840,1000,1960)
w=[(960.6,1853),(957.9,1866),(956.8,1873),(956.4,1878.5),(954.2,1886),(951.8,1896),(949.9,1905),(948.3,1915),(946.9,1925),(945.3,1935),(945.4,1940),(945.2,1946.2),(949,1948.4),(951.6,1951.2),(956,1950),(1000,1940),(1000,1850),(966,1846)]
erase(poly(B2,w))
ink(line(B2,[(960.2,1852),(957.4,1866),(956.4,1873),(956,1878.5),(953.7,1886),(951.3,1896),(949.4,1905),(947.8,1915),(946.4,1925),(944.8,1935),(944.8,1940),(944.6,1947)],1.7),(38,36,26),.85)
ink(line(B2,[(944.2,1946.6),(948.6,1948.8),(952.6,1952.2)],2.4),(24,16,12),.95)
# loose speck far right
x0=int(1700); a[540:680,x0:,3]=0
# transparent pixels keep neighbour colour (no fringe)
Image.fromarray(np.clip(a,0,255).round().astype(np.uint8),'RGBA').save(D+'full.png')
