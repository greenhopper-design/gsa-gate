"""작업 폴더의 5층 3D → model/ 로 복사.  python -X utf8 build.py [작업 폴더]"""
import shutil, sys
from pathlib import Path
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent / 'gsa-5f-web'); OUT = Path(__file__).parent / 'model'
s = (SRC / 'index.html').read_text(encoding='utf-8')
for a, b in (("'./assembly/core.js'", "'../assembly/core.js'"), ('<a href="./assembly/index.html">조립 편집기</a>', '<a href="../assembly/" target="_top">조립 편집기</a><a href="../" target="_top">발표 자료</a>')):
    assert s.count(a) == 1, a; s = s.replace(a, b)
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir(); (OUT / 'index.html').write_text(s, encoding='utf-8')
for n in ('school.js', 'school.json'): shutil.copy(SRC / n, OUT)
