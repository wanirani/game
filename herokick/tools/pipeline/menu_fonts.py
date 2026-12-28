#!/usr/bin/env python3
"""화면 글꼴 네 벌을 굽는다: 게임의 글자에 든 음절만 담은 두 벌(cut-black · cut-text)과, 사람이 지은 이름에만 나오는 드문 음절 두 벌(cut-black-more · cut-text-more).

  python3 tools/pipeline/menu_fonts.py <WantedSans ttf 폴더> [--more-only] [--also 파일 …]

--also 뒤의 파일에 든 음절도 앞의 두 벌에 담는다: 아직 src 에 없는 초안의 글(docs/career/top_draft/*.js)이나, 여러 묶음의 글을 한 번에 구울 때.

원본은 npm 꾸러미 wanted-sans 1.0.3 의 fonts/ttf (SIL OFL 1.1, assets/fonts/LICENSE-wanted-sans.txt). fontTools 와 brotli 가 있어야 한다.
제목은 장평 84%, 나머지는 92% 로 좁힌다. 드문 음절은 이름 글자판이 받는 2,350자(KS X 1001)에서 앞의 두 벌에 없는 것이고,
어느 음절이 거기 들었는지를 src/ui/rarefont.js 의 RARE 에 한 비트씩 적는다 (그 음절이 이름에 있을 때만 받는다).
글을 더해 음절이 모자라면 이 도구를 다시 돌린다. 모자란 음절은 tools/check.mjs 가 아니라 이 도구가 맨 끝에 알려 준다.
"""
import base64, glob, os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')) + '/'
OUT = ROOT + 'assets/fonts/'
KINDS = [('cut-black', 'WantedSans-ExtraBlack.ttf', 'HK Cut', .84), ('cut-text', 'WantedSans-Bold.ttf', 'HK Text', .92)]
KS = [bytes([a, b]).decode('euc-kr') for a in range(0xb0, 0xc9) for b in range(0xa1, 0xff)]
# 새 선수 이름에 자주 쓰는 글자
NAMES = ('가각간갈감강개거건걸겸경계고곤공곽관광교구국군권귀규균근금기길김나낙난남내녀노누다단달담대덕도돈동두라락란람랑래려련렬령례로록료루류륜률리린림마만말매맹명모목묘무묵문미민박반방배백번범법벽변별병보복본봉부북분비빈사산삼상새색서석선설섭성세소속손솔송수숙순술숭슬승시식신실심쌍아안암애야양어억언엄업여연열염엽영예오옥온완왕외요용우욱운웅원월위유육윤율융은을음의이익인일임자잔장재전점정제조종좌주준중지직진찬창채책처천철청초총최추축춘충치칠탁탄태택토통파판팽편평포표풍피필하학한함합항해행향허헌혁현협형혜호홍화확환황회효훈휘휴흔희늘봄빛샘힘결겨울람래힙딤빵뽀쪼꼬똘짱킹팡쿵톰잭샘켄')
SIGNS = set(map(chr, range(32, 127))) | set(map(chr, range(0x3131, 0x3164))) | set('★「」『』é−×·…–—“”‘’%°')


def game_hangul():
    files = glob.glob(ROOT + 'src/**/*.js', recursive=True) + glob.glob(ROOT + 'src/**/*.json', recursive=True) + (sys.argv[sys.argv.index('--also') + 1:] if '--also' in sys.argv else [])
    s = ''.join(open(f, encoding='utf8').read() for f in files)
    s = re.sub(r'(^|[\s;{}(,])//[^\n]*', '', re.sub(r'/\*.*?\*/', '', s, flags=re.S))
    return set(re.findall('[가-힣]', s))


def bake(src, out, name, sx, chars):
    o = subset.Options()
    o.layout_features = ['tnum', 'case', 'ccmp']; o.hinting = False; o.name_IDs = ['*']; o.notdef_outline = True
    o.drop_tables += ['GPOS', 'kern', 'DSIG']
    f = TTFont(src)
    s = subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(f)
    gs = f.getGlyphSet(); order = f.getGlyphOrder(); adv = {g: f['hmtx'][g] for g in order}; new = {}
    for g in order:                       # 합성 글자를 풀어 다시 그린다 (좁힌 뒤에도 같은 자리)
        r = DecomposingRecordingPen(gs); gs[g].draw(r); p = TTGlyphPen(None); r.replay(TransformPen(p, (sx, 0, 0, 1, 0, 0))); new[g] = p.glyph()
    for g, gl in new.items():
        f['glyf'][g] = gl; gl.recalcBounds(f['glyf'])
        f['hmtx'][g] = (round(adv[g][0] * sx) if adv[g][0] else 0, getattr(gl, 'xMin', 0) or 0)
    for n in f['name'].names:
        if n.nameID in (1, 3, 4, 6, 16): n.string = name
    f.flavor = 'woff2'; f.save(out + '.new'); os.replace(out + '.new', out)       # 게임 자산은 다른 사본과 이어진 파일(하드 링크)일 수 있다: 이름을 바꿔 갈아 끼운다
    print(os.path.basename(out), len(order), 'glyphs', os.path.getsize(out) // 1024, 'KB')


def cover(name): return set(map(chr, TTFont(OUT + name + '.woff2').getBestCmap()))


def main():
    src = sys.argv[1].rstrip('/') + '/'
    han = game_hangul()
    if '--more-only' not in sys.argv:
        for file, ttf, name, sx in KINDS: bake(src + ttf, OUT + file + '.woff2', name, sx, han | set(NAMES) | SIGNS)
    base = cover('cut-black') & cover('cut-text')
    rare = [k for k in KS if k not in base]
    for file, ttf, name, sx in KINDS: bake(src + ttf, OUT + file + '-more.woff2', name + ' More', sx, set(rare))
    bits = bytearray((len(KS) + 7) // 8)
    for i, k in enumerate(KS):
        if k not in base: bits[i >> 3] |= 1 << (i & 7)
    js = ROOT + 'src/ui/rarefont.js'
    s = open(js, encoding='utf8').read()
    s = re.sub(r"const RARE = '[^']*'", "const RARE = '%s'" % base64.b64encode(bytes(bits)).decode(), s)
    open(js, 'w', encoding='utf8').write(s)
    print('드문 음절', len(rare), '/', len(KS), '· 게임의 글자에서 모자란 음절:', ''.join(sorted(han - base)) or '없음')


main()
