import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D='/home/user/game/herokick/tools/pipeline/.work/inbox/egy/ramesses_ii/'
src=np.array(Image.open(D+'pictures_candidates/cutin_before_close.png').convert('RGBA')).astype(np.float32)
X0,Y0,X1,Y1=1180,440,1400,820; S=4; w,h=X1-X0,Y1-Y0
loc=src[Y0:Y1,X0:X1].copy()
def up(p): return [((x-X0)*S,(y-Y0)*S) for x,y in p]
def down(m,blur=.0):
    if blur: m=m.filter(ImageFilter.GaussianBlur(blur*S))
    return np.array(m.resize((w,h),Image.BOX)).astype(np.float32)/255
def polym(p,blur=.35):
    m=Image.new('L',(w*S,h*S),0); ImageDraw.Draw(m).polygon(up(p),fill=255); return down(m,blur)
def stroke(p,wd,blur=.45):
    m=Image.new('L',(w*S,h*S),0); d=ImageDraw.Draw(m)
    for (x,y),r in zip(p,wd): d.ellipse([(x-X0-r/2)*S,(y-Y0-r/2)*S,(x-X0+r/2)*S,(y-Y0+r/2)*S],fill=255)
    return down(m,blur)
def smooth(pts,n=400):
    # Catmull-Rom
    P=np.array([pts[0]]+list(pts)+[pts[-1]],float); out=[]
    k=len(pts)-1
    for i in range(k):
        a,b,c,d=P[i],P[i+1],P[i+2],P[i+3]
        t=np.linspace(0,1,max(2,n//k),endpoint=(i==k-1))[:,None]
        out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t**2+(-a+3*b-3*c+d)*t**3))
    return np.concatenate(out)
def over(rgb,al):
    al=al[...,None]; A=loc[...,3:4]/255; o=al+A*(1-al)
    loc[...,:3]=np.where(o>1e-4,(rgb*al+loc[...,:3]*A*(1-al))/np.maximum(o,1e-4),loc[...,:3]); loc[...,3:4]=o*255
C=lambda *c: np.array(c,np.float32)
# contour of the little finger (outer edge of the ink line), clockwise from the web to the palm edge
left=[(1263,690),(1258,668),(1251,640),(1245,608),(1241,574),(1236,544),(1236,522)]
tip=[(1242,506),(1253,497),(1268,496),(1282,505)]
right=[(1292,522),(1300,548),(1305,572),(1309,600),(1317,630),(1322,656),(1326,688),(1331,718),(1339,744),(1350,767)]
con=smooth(left+tip+right,1600)
cum=np.r_[0,np.cumsum(np.hypot(*np.diff(con,axis=0).T))]; u=cum/cum[-1]
# normals pointing inside
T=np.gradient(con,axis=0); T/=np.hypot(*T.T)[:,None]; Nn=np.stack([-T[:,1],T[:,0]],1)   # clockwise on screen: inside = right-hand side
# 1) flame tail that would show in the gap
gap=polym([(1236,610),(1262,610),(1266,660),(1236,652)],1.2); loc[...,3]*=1-gap*(loc[...,0]>0)*np.where(np.arange(w)[None,:]+X0>1238+ (np.arange(h)[:,None]+Y0-636)*.75,1,0)
# 2) body: skin sampled from the ring finger
body=list(map(tuple,con))+[(1352,772),(1330,772),(1306,764),(1284,742),(1268,716)]
m=polym(body)
yy,xx=np.mgrid[0:h,0:w].astype(np.float32); yy+=Y0; xx+=X0
ry=np.array([460,480,500,520,540,560,580,600,620,640,660,680,700,720,740]); rl=np.array([1092,1091,1092,1097,1105,1116,1127,1138,1150,1161,1173,1185,1197,1210,1222]); rr=np.array([1112,1122,1133,1146,1158,1170,1184,1199,1209,1223,1235,1248,1262,1276,1288])
py=np.array([496,520,540,572,606,640,668,690,716,742,772]); pl=np.array([1246,1240,1240,1244,1248,1253,1259,1263,1268,1284,1300]); pr=np.array([1284,1290,1296,1303,1309,1317,1322,1326,1331,1338,1350])
sy=np.interp(yy,[496,772],[472,738]); t=np.clip((xx-np.interp(yy,py,pl))/(np.interp(yy,py,pr)-np.interp(yy,py,pl)),0.02,.98)
sx=np.interp(sy,ry,rl)*(1-t)+np.interp(sy,ry,rr)*t
xi=np.floor(sx).astype(int); yi=np.floor(sy).astype(int); fx=(sx-xi)[...,None]; fy=(sy-yi)[...,None]
R=src[...,:3]; skin=(R[yi,xi]*(1-fx)+R[yi,xi+1]*fx)*(1-fy)+(R[yi+1,xi]*(1-fx)+R[yi+1,xi+1]*fx)*fy
shade=1-.16*np.clip(1-t/.35,0,1); skin=skin*shade[...,None]
# feather into the palm at the lower left
line=(yy-(690+(xx-1263)*0.86))           # old palm edge: positive = inside the palm
fe=np.clip(1-(line-22)/20,0,1); over(skin,m*fe)
# 3) warm bounce next to the rim, rim light, ink
def seg(a,b,off,wf,rgb,al,blur=.5):
    k=(u>=a)&(u<=b); p=con[k]+Nn[k]*off; v=(u[k]-a)/(b-a); over(rgb,stroke(p,[wf(z) for z in v],blur)*al)
ul=float(u[np.argmin(np.hypot(con[:,0]-1244,con[:,1]-572))]); uw=float(u[np.argmin(np.hypot(con[:,0]-1259,con[:,1]-668))])
taper=lambda z: np.clip(min(z/.25,1),.05,1)
seg(ul,.985,12,lambda z:9*taper(z),C(172,74,46),.55,1.6)
seg(ul,1,7.2,lambda z:8.6*taper(z),C(255,236,208),1,.7)
seg(uw-.03,1,2.0,lambda z:4.4+.7*np.sin(z*23)*np.sin(z*7),C(74,14,8),1,.5)
# crease from the web into the palm
cr=smooth([(1259,668),(1263,688),(1270,706),(1281,722)],120); n=len(cr)
over(C(80,20,12),stroke(cr,list(np.linspace(5.4,1.0,n)),.9)*np.clip(1-(yy-690)/40,.25,.95))
bc=smooth([(1282,724),(1294,731),(1306,731),(1316,726)],120); over(C(112,42,26),stroke(bc,list(5*np.sin(np.linspace(.05,3.09,len(bc)))+.3),2.2)*.42)
out=src.copy(); out[Y0:Y1,X0:X1]=loc
Image.fromarray(np.clip(out,0,255).round().astype(np.uint8),'RGBA').save(D+'cutin.png')
