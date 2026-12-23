# 화면 글꼴을 다시 굽는다 (글을 더해 음절이 모자랄 때). 굽는 일은 ../menu_fonts.py 가 한다: 여기서는 원본과 fontTools 의 자리만 찾아 준다.
#   fonts.py [WantedSans ttf 폴더] [--more-only]
import os, runpy, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT
import fontlib  # noqa: F401

SRC = os.environ.get('HK_WANTED') or os.path.join(ROOT, 'tools', 'pipeline', '.work', 'fonts_src', 'wanted-sans-1.0.3', 'package', 'fonts', 'ttf')
args = [a for a in sys.argv[1:] if not a.startswith('--')]
src = args[0] if args else SRC
if not os.path.exists(os.path.join(src, 'WantedSans-ExtraBlack.ttf')):
    sys.exit('원본 글꼴이 없습니다: %s  (받는 법은 README.md)' % src)
tool = os.path.join(ROOT, 'tools', 'pipeline', 'menu_fonts.py')
sys.argv = [tool, src] + [a for a in sys.argv[1:] if a.startswith('--')]
runpy.run_path(tool, run_name='__main__')
