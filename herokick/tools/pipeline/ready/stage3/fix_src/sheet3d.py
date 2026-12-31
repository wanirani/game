# heroes30_3d.jpg: 게임용 3D 모델 30명. 쓰는 법: python3 sheet3d.py <그림 폴더: <id>_00.jpg 앞, <id>_01.jpg 비스듬한 뒤 (hero_views.mjs 가 만든다)>
import os,sys
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sheets30.py')).read().split('def des(')[0].replace('W=2400','W=2760'))
V=sys.argv[1]
def tile(t,h,w,hh,c):
    o=Image.new('RGB',(w,hh),BG); a=(w-4)//2
    for i in (0,1):
        s=Image.open(f'{V}/{h}_{i:02d}.jpg').convert('RGB'); k=s.height*a/hh; x=(s.width-k)/2; o.paste(s.crop((round(x),0,round(x+k),s.height)).resize((a,hh),Image.LANCZOS),(i*(a+4),0))
    return o
sheet('heroes30_3d.jpg','게임에 넣을 3D 영웅 30명','왼쪽은 앞모습이고 오른쪽은 비스듬한 뒷모습입니다. 모두 같은 거리에서 찍어서 키 차이가 게임과 같습니다. 금색 이름은 주장입니다.',lambda w:round(w*.74),tile,90)
