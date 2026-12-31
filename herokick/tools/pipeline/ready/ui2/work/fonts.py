# 화면 글자 → 부분 집합, 장평을 좁혀 구운 두 벌 (제목 84%, 본문 92%)
import sys,re,glob,io
sys.path.insert(0,'/tmp/claude-0/s/784790624879/scratchpad/look/C/work/pylib')
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
HK='/home/user/game/herokick/'; C='/tmp/claude-0/s/784790624879/scratchpad/look/C/'; F='/tmp/claude-0/s/784790624879/scratchpad/look/final/'
src=[HK+'src/ui/text.js',HK+'src/data/roster.json',HK+'src/data/pitches.js',HK+'src/data/balls.js']+glob.glob(HK+'src/data/text_*.js')+glob.glob(HK+'src/data/career/*.js')+glob.glob(F+'data.js')+glob.glob(F+'src/*.js')+glob.glob(HK+'src/ui/**/*.js',recursive=True)+glob.glob(HK+'src/**/*.js',recursive=True)
import re as _r
txt=_r.sub(r'(^|[\s;{}(,])//[^\n]*','',_r.sub(r'/\*.*?\*/','',''.join(open(f,encoding='utf8').read() for f in dict.fromkeys(src)),flags=_r.S))
NAMES='가각간갈감강개거건걸겸경계고곤공곽관광교구국군권귀규균근금기길김나낙난남내녀노누다단달담대덕도돈동두라락란람랑래려련렬령례로록료루류륜률리린림마만말매맹명모목묘무묵문미민박반방배백번범법벽변별병보복본봉부북분비빈사산삼상새색서석선설섭성세소속손솔송수숙순술숭슬승시식신실심쌍아안암애야양어억언엄업여연열염엽영예오옥온완왕외요용우욱운웅원월위유육윤율융은을음의이익인일임자잔장재전점정제조종좌주준중지직진찬창채책처천철청초총최추축춘충치칠탁탄태택토통파판팽편평포표풍피필하학한함합항해행향허헌혁현협형혜호홍화확환황회효훈휘휴흔희늘봄빛샘힘결겨울람래힙딤빵뽀쪼꼬똘짱킹팡쿵톰잭샘켄' # 새 선수 이름에 자주 쓰는 글자
han0=set(re.findall('[가-힣]',txt)); han=han0|set(NAMES); print('이름 글자로 더한 것',''.join(sorted(han-han0))); asc=set(map(chr,range(32,127)))|set(map(chr,range(0x3131,0x3164)))|set('★「」『』é−×·…–—“”‘’%°')
print('hangul in game texts',len(han))
def bake(inp,out,name,sx,chars,track=0):
    o=subset.Options(); o.layout_features=['tnum','case','ccmp']; o.hinting=False; o.name_IDs=['*']; o.notdef_outline=True; o.drop_tables+=['GPOS','kern','DSIG']
    f=TTFont(inp); s=subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(f)
    gs=f.getGlyphSet(); new={}
    adv={g:f['hmtx'][g] for g in f.getGlyphOrder()}
    # 합성 글자를 풀어 다시 그린다 (좁힌 뒤에도 같은 자리)
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    for g in f.getGlyphOrder():
        r=DecomposingRecordingPen(gs); gs[g].draw(r); p=TTGlyphPen(None); r.replay(TransformPen(p,(sx,0,0,1,0,0))); new[g]=p.glyph()
    for g,gl in new.items():
        f['glyf'][g]=gl
        gl.recalcBounds(f['glyf'])
        w=round(adv[g][0]*sx+track) if adv[g][0] else 0
        f['hmtx'][g]=(w,getattr(gl,'xMin',0) or 0)
    for n in f['name'].names:
        if n.nameID in(1,3,4,6,16): n.string=name
    f.flavor='woff2'; f.save(out)
    import os; print(name,len(f.getGlyphOrder()),'glyphs',os.path.getsize(out)//1024,'KB', 'upm',f['head'].unitsPerEm, f['hhea'].ascent,f['hhea'].descent)
W=C+'fonts_src/x/wanted-sans-1.0.3/package/fonts/ttf/'
import os; os.makedirs(F+'fonts',exist_ok=True)
bake(W+'WantedSans-ExtraBlack.ttf',F+'fonts/cut-black.woff2','HK Cut',.84,han|asc)
bake(W+'WantedSans-Bold.ttf',F+'fonts/cut-text.woff2','HK Text',.92,han|asc)
