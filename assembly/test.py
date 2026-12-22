"""node test.mjs a.json && python -X utf8 test.py a.json : 조각을 실제로 끼워 보며 겹침을 잼"""
import json, sys, math
from shapely.geometry import Polygon, box
from shapely.affinity import translate
D = json.load(open(sys.argv[1], encoding='utf-8')); bad = 0
def ok(c, *m):
    global bad
    if not c: bad += 1; print('  실패', *m)
for name, d in D.items():
    w = d['w']; T = w['T']; P = w['pieces']; R = [p for p in P if p['kind'] == 'R']; V = [p for p in P if p['kind'] == 'L']
    for p in P: p['poly'] = Polygon(p['ring']); ok(p['poly'].is_valid, name, p['id'], '스스로 겹침')
    for p in P: ok(len(p['sl']) >= 2, name, p['id'], '짝이 하나')
    # 같은 겹의 조각은 안 겹치고, 두 겹의 이음 자리는 서로 떨어져 있음
    n = worst = 0; mate = 1e9
    for l in V:
        px, pz = l['p']; dx, dz = l['d']
        for r in R:
            n0 = r['x'] + (r['q'] - 1) * T                           # 세로판 두께가 차지하는 x 구간
            cut = l['poly'].intersection(box(n0, -1e4, n0 + T, 1e4)) # 그 구간에서 가로판이 있는 높이(t) 전부
            if cut.is_empty: continue
            lo, hi = cut.bounds[1], cut.bounds[3]; h0 = (l['q'] - 1) * T
            q = lambda t, s: (px + dx * t - dz * (h0 + s), pz + dz * t + dx * (h0 + s))
            near = Polygon([q(lo, 0), q(hi, 0), q(hi, T), q(lo, T)])
            if not near.intersects(r['poly'].convex_hull): continue
            slot = [s for s in r['sl'] if s['m'] == l['id'][:3]]
            n += 1; worst = max(worst, near.intersection(r['poly']).area)
            for u in range(1, 13): worst = max(worst, translate(near, dx * w['H'] * u / 10, dz * w['H'] * u / 10).intersection(r['poly']).area)   # 밖에서 밀어 넣는 길
            if slot: mate = min(mate, lo - 0, 1e9)
    ok(worst < 1e-6 * w['H'] ** 2, name, '끼울 때 겹침 mm2', worst)
    # 홈 폭이 실제로 필요한지: 가로판을 여유보다 더 옆으로 밀면 부딪혀야 함
    l = V[len(V) // 2]; r = next(r for r in R if any(s['m'] == l['id'][:3] for s in r['sl'])); s = next(s for s in r['sl'] if s['m'] == l['id'][:3]); dx, dz = l['d']; c = s['c']
    pl = Polygon([(c[0] - dx * a - dz * b, c[1] - dz * a + dx * b) for a, b in ((1, 0), (s['d'] * .9, 0), (s['d'] * .9, w['w']), (1, w['w']))]); ok(pl.intersection(r['poly']).area > 0, name, '검사기가 걸림을 못 잡음')
    # 모든 조각이 한 덩어리로 이어지는지 (같은 자리에서 만나는 두 겹 포함)
    par = {p['id']: p['id'] for p in P}
    def f(a):
        while par[a] != a: a = par[a]
        return a
    for r in R:
        for l in V:
            if any(s['m'] == l['id'][:3] for s in r['sl']) and any(s['m'] == r['id'][:3] for s in l['sl']): par[f(r['id'])] = f(l['id'])
    ok(len({f(a) for a in par}) == 1, name, '여러 덩어리')
    # 출력판·합판 배치: 판 안에 들어가고 서로 안 겹침
    from shapely.affinity import rotate
    for L, bed, hull in ((P, w['bed'], 0), (d['flats'], [240, 240], 1)):
        G = {}
        for p in L:
            q = Polygon(p['ring']) if not hull else __import__('shapely').MultiPoint(p['ring']).convex_hull
            q = translate(rotate(q, p['a'], (0, 0), use_radians=True), p['px'] - p['x0'], p['py'] - p['y0']); b = q.bounds
            ok(p['plate'] >= 0 and b[0] > -1e-6 and b[1] > -1e-6 and b[2] < bed[0] + 1e-6 and b[3] < bed[1] + 1e-6, name, p['id'], '판 밖')
            for o in G.setdefault(p['plate'], []): ok(q.distance(o) > 3.5, name, p['id'], '판에서 겹치거나 붙음', q.distance(o))
            G[p['plate']].append(q)
    # 이음새: 닫힌 덩어리인지(모서리마다 짝), 막대가 홈 바닥·벽·몸통과 안 겹치는지
    g = d['g']; dot = lambda a, b: sum(x * y for x, y in zip(a, b))
    for v in g['ns']:
        ok(v['n'][2] > -.5 and (abs(v['P'][1]) < 1 or v['n'][1] * v['P'][1] > -.3 * abs(v['P'][1])), name, '이음새', v['id'], '안쪽을 봄')
        for part in v['parts']:
            ok(part['v'] > 0, name, '이음새', v['id'], '뒤집힌 덩어리', part['v']); E = {}
            for t in part['t']:
                k = [tuple(round(c, 5) for c in q) for q in t]
                for i in range(3): E[(k[i], k[(i + 1) % 3])] = E.get((k[i], k[(i + 1) % 3]), 0) + 1
            ok(all(c == 1 and E.get((b, a)) == 1 for (a, b), c in E.items()), name, '이음새', v['id'], '열린 모서리')
    clear = 1e9
    for e in g['es']:
        A, B = g['ns'][e['a']], g['ns'][e['b']]
        a = [A['P'][i] + e['u'][i] * e['ga'] for i in range(3)]; b = [B['P'][i] - e['u'][i] * e['gb'] for i in range(3)]
        ok(abs(math.dist(a, b) - e['cut']) < 1e-6, name, e['id'], '막대 길이')
        for v, s in ((A, 1), (B, -1)):
            arm = next(x for x in v['arms'] if g['es'][x['e']]['id'] == e['id']); u = [c * s for c in e['u']]
            for r in (v['r'], v['R']):                                # 막대 축에서 홈 바닥까지 수직 거리 = 반지름 + 0.1 (축과 직각으로 잰 값)
                fl = r * arm['sl'] - g['d'] / 2 / arm['ca'] - .1; clear = min(clear, (r * arm['sl'] - fl) * arm['ca'] - g['d'] / 2)
        # 몸통 원기둥 밖에서 끝나는지
            ok(e['ga' if s == 1 else 'gb'] * arm['ca'] > v['r'], name, e['id'], '몸통과 겹침')
    ok(clear > 0, name, '홈 바닥', clear)
    # 이웃한 팔의 막대 자리가 서로 침범하지 않는지
    for v in g['ns']:
        A = [Polygon([(r * math.cos(a['th']) - y * math.sin(a['th']), r * math.sin(a['th']) + y * math.cos(a['th'])) for r, y in ((v['r'], -g['wo'] / 2), (v['R'], -g['wo'] / 2), (v['R'], g['wo'] / 2), (v['r'], g['wo'] / 2))]) for a in v['arms']]
        ok(all(A[i].intersection(A[j]).area < 1e-3 for i in range(len(A)) for j in range(i)), name, '이음새', v['id'], '팔끼리 겹침')
    print(name, '와플 맞물림', n, '최대 겹침 mm2', round(worst, 6), '| 이음새', len(g['ns']), '막대', len(g['es']))
print('실패', bad); sys.exit(bool(bad))
