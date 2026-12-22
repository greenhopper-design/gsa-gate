"""조각 전부를 한 장에 늘어놓은 그림 → img/pieces.svg (발표용)"""
import json
from pathlib import Path
R = Path(__file__).parent; D = json.loads((R / 'cut/1-8.json').read_text(encoding='utf-8')); COL = dict(G='#3c7a5d', P='#2f3b45', B='#3b69b8', R='#c8524a', L='#8a5fb5')
W, out, y = 2150, [], 0
for fams in ('G', 'P', 'B', 'R', 'L'):
    x = h = 0
    for p in sorted((q for q in D['pieces'] if q['f'] == fams), key=lambda q: (-q['h'], q['id'])):
        if x + p['w'] > W: y += h + 9; x = h = 0
        h = max(h, p['h']); r = p['b']
        out.append((p, x, y)); x += p['w'] + 12
    y += h + 16
s = ''.join(f'<path d="M' + 'L'.join(f'{p["b"][i] + x:.1f} {p["h"] - p["b"][i + 1] + y0:.1f}' for i in range(0, len(p['b']), 2)) + f'Z" fill="{COL[p["f"]]}"/>' for p, x, y0 in out)
(R.parent / 'img/pieces.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {y - 16:.0f}" width="{W}" height="{y - 16:.0f}">{s}</svg>', encoding='utf-8'); print(len(out), W, round(y - 16))
