# sheet.py out.jpg cols width file...
import sys
from PIL import Image
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);fs=sys.argv[4:]
ims=[Image.open(f).convert('RGB') for f in fs];h=max(int(i.height*w/i.width) for i in ims);r=(len(ims)+c-1)//c
s=Image.new('RGB',(c*w+(c-1)*6,r*h+(r-1)*6),(90,90,90))
for k,i in enumerate(ims): s.paste(i.resize((w,int(i.height*w/i.width)),Image.LANCZOS),((k%c)*(w+6),(k//c)*(h+6)))
s.save(o,quality=88)
