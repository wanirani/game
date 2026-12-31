# docs/img/artdir/stage3/heroes30_match.jpg 를 만든다. 위 줄은 경기 화면 세 장, 아래 줄은 가까이서 본 장면 세 장이다.
# 쓰는 법: sheetmatch.py <그림 폴더>   (경기 화면은 <폴더>/mt/, 가까운 장면은 <폴더>/act/ 와 <폴더>/act3/ 에 있어야 한다)
import sys, os
from PIL import Image, ImageDraw, ImageFont
D=sys.argv[1]; OUT=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../../docs/img/artdir/stage3/heroes30_match.jpg'))
F='/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'; f1=ImageFont.truetype(F,38); f2=ImageFont.truetype(F,25)
GOLD=(240,214,140); BG=(20,18,18); W,H,G,CAP=920,518,14,46
ROWS=[('실제 경기 화면',[
  ('mt/chn_jpn_grass_close_d_3.png','중국과 일본이 중원에서 공을 다툰다'),
  ('mt/egy_gre_ice_close_d_3.png','이집트가 얼음 구장에서 그리스를 상대한다'),
  ('mt/ita_eng_moon_close_d_3.png','부디카가 달 구장에서 공을 몰고 레오나르도가 따라간다')]),
 ('가까이서 본 장면',[
  ('act/shot_1_-35.jpg','요시쓰네가 공을 차고 제갈량과 항우가 쫓아온다'),
  ('act3/ei_2_35.jpg','레오나르도가 공을 차고 로빈 후드가 쫓아온다'),
  ('act/slide_0_-35.jpg','람세스 2세가 헤라클레스에게 태클을 건다')])]
TW=W*3+G*4; TH=20+sum(62+H+CAP+12 for _ in ROWS)+8
im=Image.new('RGB',(TW,TH),BG); d=ImageDraw.Draw(im); y=20
for title,cells in ROWS:
    d.text((G+2,y),title,font=f1,fill=GOLD); y+=62
    for i,(p,c) in enumerate(cells):
        a=Image.open(os.path.join(D,p)).convert('RGB'); s=max(W/a.width,H/a.height); a=a.resize((round(a.width*s),round(a.height*s)),Image.LANCZOS); x0=(a.width-W)//2; y0=(a.height-H)//2
        x=G+i*(W+G); im.paste(a.crop((x0,y0,x0+W,y0+H)),(x,y)); d.text((x+4,y+H+8),c,font=f2,fill=(236,232,224))
    y+=H+CAP+12
for q in range(92,60,-2):
    im.save(OUT,quality=q,optimize=True,subsampling=0)
    if os.path.getsize(OUT)<1.48e6: break
print(OUT,im.size,os.path.getsize(OUT),'q',q)
