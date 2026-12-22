"""작업 폴더의 5층 웹 → model/ 로 복사하고 공개판에 맞게 고침.  python -X utf8 build.py [작업 폴더]"""
import re, shutil, sys, zipfile
from pathlib import Path
SRC = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent / 'gsa-5f-web')
OUT = Path(__file__).parent / 'model'; K = OUT / 'gate-kit'; F = K / 'files'
if OUT.exists(): shutil.rmtree(OUT)
F.mkdir(parents=True)

def page(rel, *subs):
    s = (SRC / rel).read_text(encoding='utf-8')
    for a, b in subs:
        assert s.count(a) == 1, (rel, a[:60], s.count(a)); s = s.replace(a, b)
    assert not re.search(r'[A-Z]:\\+[^\s\'"<]*[가-힣\w]', s), f'{rel}: 내 컴퓨터 경로가 남음'
    (OUT / rel).write_text(s, encoding='utf-8')

fan = '<a href="./fan-editor.html" style="'
page('index.html', (fan, fan.replace('./fan-editor.html" ', '../" target="_top" ') + 'min-height:40px;padding:0 14px;border-radius:20px;background:var(--ink);color:var(--bg);display:inline-flex;align-items:center;font-size:14px;text-decoration:none">발표 자료</a>\n    ' + fan.replace('./fan-editor.html" ', '../assembly/" target="_top" ').replace('부채꼴 편집기 ↗', '조립 편집기') + '\n    ' + fan),
     ("\n      ③ 저장 경로: <code>D:\\클로드 코드\\gsa-5f-web\\p1s-kit\\</code>", ''))
page('fan-editor.html', ('<a href="./">5층 복도 뷰어</a>', '<a href="./">5층 복도 뷰어</a><a href="../" target="_top">발표 자료</a>'))
s = (SRC / 'gate-kit/index.html').read_text(encoding='utf-8')
kit = re.search(r"\$\('files'\)\.innerHTML = \[\['출력판 STL.*?\.join\(''\);", s, re.S).group(0)
cpn = re.search(r"\$\('files'\)\.innerHTML = \[\['홈 여유별 출력판'.*?\.join\(''\);", s, re.S).group(0)
page('gate-kit/index.html',
     ("const ROOT = 'D:\\\\클로드 코드\\\\gsa-5f-web\\\\gate-kit\\\\';", "const DL = a => a.map(([t, f]) => `<div class=\"path\"><a href=\"files/${f}\" download>${t}</a></div>`).join('');\nconst REAL_DL = [['실물 18 mm 합판 도면 (DXF)', 'plywood-18T-dxf.zip'], ['실물 9 mm 합판 도면 (DXF)', 'plywood-9T-dxf.zip']];"),
     (kit, "$('files').innerHTML = DL([['출력판·부품 STL (zip)', `kit-${dir}-stl.zip`], ['부품표: 조립 순서와 짝 (CSV)', `kit-${dir}-parts.csv`], ...REAL_DL]);"),
     (cpn, "$('files').innerHTML = DL([['홈 여유 0.10 mm', 'coupon-010.stl'], ['홈 여유 0.15 mm', 'coupon-015.stl'], ['홈 여유 0.25 mm', 'coupon-025.stl'], ...REAL_DL]);"),
     ('이 페이지에서는 내려받기가 막혀 있어서, 아래 폴더의 파일을 Bambu Studio로 바로 여세요.', '내려받아 Bambu Studio에서 여세요.'),
     ('<a href="../index.html">5층 게이트 페이지</a>', '<a href="../index.html">5층 게이트 페이지</a> <a href="../../pieces/">조각표</a> <a href="../../" target="_top">발표 자료</a>'))

for n in ('1-8', '1-10', '1-12'):
    (K / n).mkdir(); shutil.copy(SRC / f'gate-kit/{n}/kit.json', K / n)
    shutil.copy(SRC / f'gate-kit/{n}/게이트키트_{n}_STL.zip', F / f'kit-{n}-stl.zip'); shutil.copy(SRC / f'gate-kit/{n}/게이트키트_{n}_부품표.csv', F / f'kit-{n}-parts.csv')
(K / 'coupon_1-8').mkdir(); shutil.copy(SRC / 'gate-kit/coupon_1-8/coupon.json', K / 'coupon_1-8'); shutil.copy(SRC / 'gate-kit/summary.json', K)
for i, c in enumerate(('10', '15', '25'), 1): shutil.copy(SRC / f'gate-kit/coupon_1-8/시험편_plate_{i}_여유{c}.stl', F / f'coupon-0{c}.stl')
for t in ('18T', '9T'):
    with zipfile.ZipFile(F / f'plywood-{t}-dxf.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted((SRC / f'gate-kit/실물_{t}합판').glob('sheet_*.dxf')): z.write(f, f.name)
for n in ('school.js', 'school.json'): shutil.copy(SRC / n, OUT)
(OUT / 'p1s-kit').mkdir()
for f in (SRC / 'p1s-kit').glob('[MT]*.stl'): shutil.copy(f, OUT / 'p1s-kit')
print('model/', round(sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file()) / 1e6, 1), 'MB')
