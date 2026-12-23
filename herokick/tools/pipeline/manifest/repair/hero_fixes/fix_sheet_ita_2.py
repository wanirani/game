from PIL import Image,ImageFilter,ImageDraw
import numpy as np
I='/home/user/game/herokick/tools/pipeline/.work/inbox/ita/'; k=2720/2200
im=Image.open('fx_leo0.png').convert('RGB'); ox,oy=int(1735*k),int(460*k); S=4
x0,y0,x1,y1=ox+180,oy+135,ox+250,oy+170; c=im.crop((x0,y0,x1,y1)).resize(((x1-x0)*S,(y1-y0)*S),Image.LANCZOS); d=ImageDraw.Draw(c)
f=lambda q:[((x/3+ox-x0)*S,(y/3+oy-y0)*S) for x,y in q]
d.polygon(f([(574,437),(716,439),(712,472),(600,470)]),fill=(84,52,34)); d.polygon(f([(582,441),(711,443),(709,461),(594,459)]),fill=(214,198,168))
for yy in (447,453): d.line(f([(586,yy),(710,yy+2)]),fill=(176,158,130),width=2)
c=c.filter(ImageFilter.GaussianBlur(1.5)).resize((x1-x0,y1-y0),Image.LANCZOS); im.paste(c,(x0,y0)); im.save('fx_leonardo_da_vinci.png')
# romulus: sash hole and button -> sash purple taken from the strip just above, shifted down
r=Image.open(I+'romulus/3d_candidates/sheet_v1.png').convert('RGB'); a=np.asarray(r).astype(np.float32)
X=lambda v:int(round(v*k)); w=X(386)-X(337); h=X(531)-X(514)
srcp=a[X(530):X(530)+h,X(345):X(345)+w]; m=np.zeros(a.shape[:2],np.float32); m[X(515):X(530),X(339):X(384)]=1
m=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5))).astype(np.float32)/255
b=a.copy(); b[X(514):X(514)+h,X(337):X(337)+w]=srcp; a=a*(1-m[...,None])+b*m[...,None]; Image.fromarray((a+.5).clip(0,255).astype(np.uint8)).save('fx_romulus.png')
o=Image.new('RGB',(1700,700)); q=im.crop([int(v*k) for v in (1735,460,1995,740)]).resize((640,690)); o.paste(q,(0,0)); q=Image.open('fx_romulus.png').crop([int(v*k) for v in (320,460,540,580)]).resize((1040,567)); o.paste(q,(650,0)); o.save('c1.png')
