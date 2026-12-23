from PIL import Image, ImageDraw, ImageFont
D='/tmp/claude-0/s/784790624879/scratchpad/look/'; F=D+'C/fonts_src/x/wanted-sans-1.0.3/package/fonts/ttf/'
W=1800; M=36; G=20; INK=(11,12,16)
f=lambda n,s: ImageFont.truetype(F+n,s)
big=f('WantedSans-ExtraBlack.ttf',52); cap=f('WantedSans-ExtraBlack.ttf',30); sm=f('WantedSans-Bold.ttf',25)
def pic(p,w,crop=None):
    i=Image.open(p).convert('RGB')
    if crop: i=i.crop(crop)
    h=round(w*609/1000); r=w/h; iw,ih=i.size
    if iw/ih>r: n=round(ih*r); i=i.crop(((iw-n)//2,0,(iw-n)//2+n,ih))
    else: n=round(iw/r); i=i.crop((0,(ih-n)//2,iw,(ih-n)//2+n))
    return i.resize((w,h),Image.LANCZOS)
c2=(W-2*M-G)//2; h2=round(c2*.609); c3=(W-2*M-2*G)//3; h3=round(c3*.609); CH=54
H=M+72+34+20+2*(CH+h2+26)+18+2*(h3+CH+14)+M-10
s=Image.new('RGB',(W,H),INK); d=ImageDraw.Draw(s); y=M-4
d.text((M,y),'새 메뉴 디자인',font=big,fill='white'); y+=72
d.text((M,y),'아직 게임에 넣기 전의 디자인입니다.',font=sm,fill=(182,187,200)); y+=54
gm=(0,273,2448,1764)
for name,a,b in [('메인 메뉴','owner/menu.jpg','final/01_main.jpg'),('팀 고르기','owner/team_select.jpg','final/04_team_foe.jpg')]:
    for k,(t,p,cr) in enumerate([('지금',a,gm),('바뀐 모습',b,None)]):
        x=M+k*(c2+G)
        if k: d.rectangle((x,y+4,x+7,y+38),fill=(214,24,44))
        q=x+(18 if k else 0); d.text((q,y),name,font=cap,fill='white' if k else (182,187,200)); d.text((q+d.textlength(name,font=cap)+14,y+4),t,font=sm,fill='white' if k else (142,148,163))
        s.paste(pic(D+p,c2,cr),(x,y+CH-6))
    y+=CH+h2+26
y+=12
for i,(t,p) in enumerate([('경기 직전 대결','07_vs'),('경기 결과','13_result_win'),('드림팀','16_dream'),('도전 모드 운동장','23_career_hub'),('입단 계약서','28_contract'),('경기 화면과 새 관중석','10_hud_gauge_notice')]):
    x=M+(i%3)*(c3+G); yy=y+(i//3)*(h3+CH+14); s.paste(pic(D+'final/'+p+'.jpg',c3),(x,yy)); d.text((x,yy+h3+9),t,font=cap,fill='white')
for q in range(88,60,-3):
    s.save(D+'final/owner_menus.jpg',quality=q,optimize=True,progressive=True)
    import os
    n=os.path.getsize(D+'final/owner_menus.jpg')
    if n<960000: break
print(s.size,q,n)
