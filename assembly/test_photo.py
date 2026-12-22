"""python -X utf8 test_photo.py a.json : 사진 2(어긋난 판)·3(홈 판)·4(곡선 조각)을 끼운 자리와 끼우는 길에서 판끼리 파고드는지 점으로 잼"""
import json, sys, numpy as np, shapely
from shapely.geometry import Polygon
from scipy.spatial import cKDTree
D = json.load(open(sys.argv[1], encoding='utf-8')); bad = 0
def ok(c, *m):
    global bad
    if not c: bad += 1; print('  실패', *m)
def prep(p, T):
    g = Polygon(p['ring'], p.get('holes') or []); shapely.prepare(g); x0, y0, x1, y1 = g.bounds; h = T * .45
    X, Y = np.meshgrid(np.arange(x0 + h / 2, x1, h), np.arange(y0 + h / 2, y1, h)); X, Y = X.ravel(), Y.ravel(); i = shapely.contains_xy(g, X, Y); X, Y = X[i], Y[i]
    P, U, V, N = (np.array(p[k], float) for k in 'PUVN'); F = P + X[:, None] * U + Y[:, None] * V
    return dict(id=p['id'], g=g, P=P, U=U, V=V, N=N, pts=np.concatenate([F + N * T * z for z in (-.48, 0, .48)]), r=max(np.hypot(X, Y).max(), 1), valid=g.is_valid, area=g.area)
def inside(a, b, T, sh=0):                       # a 의 점 중 b 안에 있는 개수 (b 는 살짝 줄여 닿는 것은 봐줌)
    q = a['pts'] + sh - b['P']; k = np.abs(q @ b['N']) < T * .48; q = q[k]
    return int(shapely.contains_xy(b['g'], q @ b['U'], q @ b['V']).sum()) if len(q) else 0
for name, d in D.items():
    T = d['T']
    for st in ('b', 'slot', 'curl'):
        S = d['S'][st]; A = [prep(p, T) for p in S]; ok(all(a['valid'] for a in A), name, st, '스스로 겹치는 외곽선'); C = np.array([a['P'] for a in A]); R = max(a['r'] for a in A); lap = R if st == 'b' else 2.2 * np.linalg.norm(C[0] - C[1:], axis=1).min()
        worst = path = n = 0
        if st == 'b':
            for i, j in cKDTree(C).query_pairs(2 * R):
                a, b = (A[i], A[j]) if S[i]['s'] < S[j]['s'] else (A[j], A[i]); hi = S[j] if S[i]['s'] < S[j]['s'] else S[i]; m = max(inside(a, b, T), inside(b, a, T)); worst = max(worst, m); n += 1
                if S[i]['s'] != S[j]['s'] and np.linalg.norm(a['P'] - b['P']) < 1.5 * R: path = max(path, *(inside(b, a, T, np.array(hi['dn']) * lap * t) for t in (.1, .25, .45, .7, 1)))
            deg = {p['id']: 0 for p in S}
            for p in S: deg[p['id']] = len(p['sl'])
            ok(min(deg.values()) >= 2, name, st, '홈이 하나뿐인 판')
        else:
            seen = {}; E = {}
            for p in S: E[p['f']] = p
            e1, e2, e3 = (np.array(E[f]['U']) for f in 'XYZ'); size = R
            for i, j in cKDTree(C).query_pairs(3.2 * R):
                if (S[i]['q'][1], S[i]['q'][2], S[i]['q'][0]) > (S[j]['q'][1], S[j]['q'][2], S[j]['q'][0]): i, j = j, i
                dq = tuple(np.subtract(S[j]['q'], S[i]['q'])); k = (S[i]['f'], S[j]['f'], dq)
                if k in seen: continue
                seen[k] = 1; a, b = A[i], A[j]; n += 1; worst = max(worst, inside(a, b, T), inside(b, a, T)); mv = e2 if dq[1] else e3 if dq[2] else e1; ok((dq[1] or dq[2] or dq[0]) > 0, '순서')
                path = max(path, *(inside(b, a, T, mv * size * t) for t in (.05, .15, .3, .5, .8, 1.2, 1.7, 2.3)))
            ok(all(len(p['nb']) >= 2 for p in S), name, st, '짝이 하나')
        ok(worst == 0, name, st, '끼운 자리에서 파고듦', worst); ok(path == 0, name, st, '끼우는 길에서 부딪힘', path)
        # 검사기 점검: 홈을 메우면 반드시 파고들어야 함
        p = dict(S[len(S) // 2]); p['ring'] = list(Polygon(p['ring']).convex_hull.exterior.coords)[:-1]; f = prep(p, T); ok(max(inside(a, f, T) for a in A if a['id'] != p['id'] and np.linalg.norm(a['P'] - f['P']) < 2 * R) > 0, name, st, '검사기가 걸림을 못 잡음')
        print(name, st, len(S), '개 · 본 짝', n, '· 파고든 점', worst, '· 끼우는 길', path)
print('실패', bad); sys.exit(bool(bad))
