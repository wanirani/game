from PIL import Image,ImageDraw,ImageFont
import json,os
R='/home/user/game/herokick/'; A=R+'tools/pipeline/ready/stage3/assets/'; I=R+'tools/pipeline/.work/inbox/'; O=R+'docs/img/artdir/stage3/'
F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',n)
r=json.load(open(R+'src/data/roster.json')); hs={h['id']:h for h in r['heroes']}
GOLD=(240,214,140); BG=(20,18,18); W=2400; LW=150
teams=[next(t for t in r['teams'] if t['id']==i) for i in('jpn','chn','eng','ita','gre','egy')]
rgb=lambda s:tuple(int(s[i:i+2],16) for i in(1,3,5))
def fit(d,t,w,n):
    while d.textlength(t,font=F(n))>w: n-=1
    return F(n)
def sheet(out,title,sub,th,tile,q):
    g=12; cw=(W-LW-20)//5; tw=cw-g; cap=44; rh=th(tw)+cap+16; H=118+6*rh+6
    im=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(im)
    d.text((24,14),title,font=F(44),fill=GOLD); d.text((24,74),sub,font=fit(d,sub,W-48,24),fill=(214,208,198))
    for k,t in enumerate(teams):
        y=118+k*rh; c=rgb(t['colors']['primary'])
        d.rectangle((0,y,LW-8,y+rh-14),fill=(34,30,30)); d.rectangle((0,y,14,y+rh-14),fill=c)
        nm=t['name'].replace('(','\n(').split('\n'); yy=y+(rh-14)//2-26*len(nm)
        for j,s in enumerate(nm): d.text((26,yy+j*46),s,font=fit(d,s,LW-40,38 if j==0 else 26),fill=(255,255,255))
        for i,h in enumerate(t['lineup']):
            x=LW+i*cw; im.paste(tile(t,h,tw,th(tw),c),(x,y)); H1=hs[h]; cp=h==t['captain']
            s=f"{H1['name']}  {H1['role']}"+('  주장' if cp else '')
            d.text((x+4,y+th(tw)+6),s,font=fit(d,s,tw-8,30),fill=GOLD if cp else (255,255,255))
    for qq in range(q,60,-3):
        im.save(O+out,quality=qq,optimize=True,progressive=True)
        if os.path.getsize(O+out)<=1_480_000: break
    print(out,im.size,os.path.getsize(O+out),'q',qq)
def des(t,h,w,hh,c):
    return Image.open(I+f"{t['id']}/{h}/design.png").convert('RGB').resize((w,hh),Image.LANCZOS)
def por(t,h,w,hh,c):
    p=A+f'portraits/{h}.webp'
    if not os.path.exists(p): assert h==t['captain']; p=R+f'assets/portraits/{h}.webp'
    return over(p,w,hh,None)
def over(p,w,hh,c):
    s=Image.open(p).convert('RGBA').resize((w,hh),Image.LANCZOS); b=Image.new('RGBA',(w,hh),(40,35,35,255))
    if c: ImageDraw.Draw(b).polygon([(0,int(hh*.62)),(w,int(hh*.28)),(w,int(hh*.86)),(0,hh)],fill=tuple(int(v*.6) for v in c)+(255,))
    b.alpha_composite(s); return b.convert('RGB')
def cut(t,h,w,hh,c): return over(A+f'cutins/{h}.webp',w,hh,c)
sheet('heroes30_designs.jpg','영웅 30명 정면 디자인 (3D의 바탕 그림)','줄마다 한 나라입니다. 금색 이름은 이미 승인된 주장입니다. GK 골키퍼, DF 수비수, MF 미드필더, FW 공격수.',lambda w:round(w*4/3),des,88)
sheet('heroes30_portraits.jpg','영웅 30명 얼굴 그림','선수 고르기 화면과 경기 중 선수 카드에 쓰는 그림입니다. 금색 이름의 주장 여섯 명은 이미 게임에 들어 있는 그림입니다.',lambda w:w,por,88)
sheet('heroes30_cutins.jpg','영웅 30명 필살기 컷인','필살기를 쓸 때 화면을 가로지르는 그림입니다. 원본은 배경이 투명하며, 여기서는 어두운 바탕과 팀 색 띠 위에 얹었습니다.',lambda w:round(w*9/16),cut,90)
