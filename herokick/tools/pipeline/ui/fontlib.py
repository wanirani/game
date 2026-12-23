# 글꼴 도구 셋(fonts · cover · glyph)이 함께 쓰는 것: fontTools 찾기, 글꼴이 가진 글자 읽기
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ASSETS, ROOT

PYLIB = os.environ.get('HK_PYLIB') or os.path.join(ROOT, 'tools', 'pipeline', '.work', 'pylib')   # pip install --target 으로 푼 곳
if os.path.isdir(PYLIB):
    sys.path.insert(0, PYLIB)
try:
    from fontTools.ttLib import TTFont
    import brotli  # noqa: F401  (woff2 를 읽고 쓸 때 쓴다)
except ImportError:
    sys.exit('fontTools 와 brotli 가 없습니다. 프로젝트 밖에서 한 번: pip install --target %s fonttools brotli  (다른 곳이면 HK_PYLIB)' % PYLIB)


def has(name):
    p = os.path.join(ASSETS, 'fonts', name + '.woff2')
    return set(map(chr, TTFont(p).getBestCmap())) if os.path.exists(p) else set()
