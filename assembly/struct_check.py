"""실물 1:1 하중 어림. node 로 뽑은 조각(JSON)을 3D 뼈대로 바꿔 자중과 사람이 민 힘을 계산.  python -X utf8 struct_check.py real.json
가정: 자작합판 E 9000 MPa, 680 kg/m3, 허용 휨 15 MPa(특성값 약 40을 넉넉히 나눔). 이음은 유격 없이 다 붙은 것으로 봄 → 실제 처짐은 더 큼.
shortcut: 선형 뼈대 계산이라 홈 모서리 응력과 유격은 못 봄, 사람이 지나는 실물은 구조 검토를 받을 것"""
import json, sys
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl
E, G, RHO, FA = 9000., 600., 680e-9, 15.
def frame(P, els, fix, loads):   # els: (i, j, z축, b(z), t(y), 단위길이 무게 N/mm)
    n = len(P); I, J, V, F, info = [], [], [], np.zeros(6 * n), []
    for i, j, z, b, t, w in els:
        x = P[j] - P[i]; L = np.linalg.norm(x); x = x / L; z = z - x * (z @ x); z /= np.linalg.norm(z); R = np.array([x, np.cross(z, x), z])
        A, Iy, Iz, Jt = b * t, t * b**3 / 12, b * t**3 / 12, max(b, t) * min(b, t)**3 / 3; k = np.zeros((12, 12))
        for (a, c), v in {(0, 6): E * A / L, (3, 9): G * Jt / L}.items(): k[a, a] = k[c, c] = v; k[a, c] = k[c, a] = -v
        for (d, r, s), Q in {(1, 5, 1): Iz, (2, 4, -1): Iy}.items():
            e = E * Q; q = [d, r, d + 6, r + 6]; k[np.ix_(q, q)] = e / L**3 * np.array([[12, 6*L*s, -12, 6*L*s], [6*L*s, 4*L*L, -6*L*s, 2*L*L], [-12, -6*L*s, 12, -6*L*s], [6*L*s, 2*L*L, -6*L*s, 4*L*L]])
        T = np.kron(np.eye(4), R); K = T.T @ k @ T; q = np.r_[6*i:6*i+6, 6*j:6*j+6]; I.append(np.repeat(q, 12)); J.append(np.tile(q, 12)); V.append(K.ravel()); F[6*i+2] -= w * L / 2; F[6*j+2] -= w * L / 2; info.append((q, k @ T, b, t))
    K = sp.csr_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), (6 * n, 6 * n)); free = np.setdiff1d(np.arange(6 * n), [6 * i + d for i in fix for d in (0, 1, 2)]); out = []
    lu = sl.splu(K[free][:, free].tocsc())
    for f in loads: g = F.copy(); [g.__setitem__(6 * i + d, g[6 * i + d] + v) for i, d, v in f]; u = np.zeros(6 * n); u[free] = lu.solve(g[free]); out.append((u.reshape(-1, 6), np.array([k @ u[q] for q, k, *_ in info]), (K @ u - F).reshape(-1, 6)))
    return out
def cantilever():   # 자체 검사: 외팔보 처짐 = PL^3/3EI
    P = np.array([[x, 0, 0.] for x in np.linspace(0, 1000, 11)]); els = [(i, i + 1, np.array([0, 0, 1.]), 100, 10, 0) for i in range(10)]; fix = [0]
    P = np.vstack([P, [0, 100, 0], [0, 0, 100]]); els += [(0, 11, np.array([0, 0, 1.]), 1e3, 1e3, 0), (0, 12, np.array([1., 0, 0]), 1e3, 1e3, 0)]; u = frame(P, els, [0, 11, 12], [[(10, 2, -10)]])[0][0]; want = 10 * 1e9 / 3 / E / (10 * 100**3 / 12); assert abs(-u[10, 2] / want - 1) < .02, (u[10, 2], want)
def lattice(m):
    p = m['pieces']; T, wd = m['T'], m['wd']; P = [np.array(q['P']) for q in p]; els = []; tie = []; w = m['area'] / len(p) * 0 + m['area'] * T * RHO * 9.81
    for i, q in enumerate(p):
        for j, t, s in q['nb']:
            if t != 'end' or j < 0: continue
            c = len(P); d = np.array(q['U']) * s; P.append(P[i] + d * 163.8); els += [(i, c, np.array(q['V']), wd * .8, T, 0), (c, j, np.array(p[j]['U']), wd * .8, T, 0)]; tie.append((len(els) - 2, i, j))
    L = sum(np.linalg.norm(P[b] - P[a]) for a, b, *_ in els); els = [(*e[:5], w / L) for e in els]; P = np.array(P); n = len(p); z = P[:n, 2]; return P, els, [i for i in range(n) if z[i] < z.min() + 60], tie, w
def stagger(m):
    p, T = m['pieces'], m['T']; P = [np.array(q['P']) for q in p]; w = m['area'] * T * RHO * 9.81; els = []; tie = []; n = len(p)
    for a, b, x, d in m['J']: c = len(P); P.append(np.array(x)); els += [(a, c, np.array(p[a]['V']), m['h'], T, 0), (c, b, np.array(p[b]['V']), m['h'], T, 0)]; tie.append((len(els) - 2, a, b))
    P = np.array(P); z = P[:n, 2]; L = sum(np.linalg.norm(P[b] - P[a]) for a, b, *_ in els); return P, [(*e[:5], w / L) for e in els], [i for i in range(n) if p[i]['z0'] < 40], tie, w
def cloth(m):   # 막대 뼈대: 둥근 막대를 같은 단면계수의 네모로. 천 무게는 뺌
    P = np.array(m['P']); d = m['d']; q = d * (3 * np.pi / 16) ** (1 / 3); els = [(a, b, np.array([.3, .5, .81]), q, q, d * d * .785 * 600e-9 * 9.81) for a, b in m['E']]
    return P, els, m['feet'], [], m['vol'] * 1.24e-6 * 9.81 + sum(np.linalg.norm(P[b] - P[a]) * e[5] for (a, b), e in zip(m['E'], els))
def waffle(m):
    X, H, T = m['X'], m['H'], m['T']; w = m['area'] * T * RHO * 9.81; ln = m['lines']; P = [np.array([x, l['p'][0] + l['d'][0] * H / 2, l['p'][1] + l['d'][1] * H / 2]) for x in X for l in ln]; nl = len(ln); D = [np.array([0, *l['d']]) for l in ln]; els = []
    for i in range(len(X)):
        for j in range(nl):
            a = i * nl + j
            if j + 1 < nl: els.append((a, a + 1, D[j] + D[j + 1], H / 2, T, 0))      # 홈에서 남은 반 깊이, 이음 자리의 한 겹만
            if i + 1 < len(X): els.append((a, a + nl, D[j], H / 2, T, 0))
    L = sum(np.linalg.norm(P[b] - P[a]) for a, b, *_ in els); return np.array(P), [(*e[:5], w / L) for e in els], [i * nl + j for i in range(len(X)) for j in (0, nl - 1)], [], w
if __name__ == '__main__':
    cantilever(); print('자체 검사 통과')
    for name, m in json.load(open(sys.argv[1], encoding='utf-8')).items():
        P, els, fix, tie, w = next(f for k, f in dict(waffle=waffle, stagger=stagger, cloth=cloth, slot=lattice, curl=lattice).items() if name.startswith(k))(m); n = len(m['pieces']) if tie else len(P); c = P[:n]
        near = lambda x, y, z: int(np.argmin(((c - [x, y, z])**2).sum(1)))
        side, end, top = near(1200, -1300, 1200), near(0, -1300, 1200), near(1200, 0, 2300)
        R = frame(P, els, fix, [[], [(side, 1, 500)], [(end, 0, 500)], [(top, 2, -300)]]); print(f'\n{name}: 무게 {w / 9.81:.0f} kg, 발 {len(fix)}곳, 판 {m["plates"]}장')
        for lab, (u, f, r) in zip(('자중만', '옆에서 50 kg 밀기', '복도 방향 50 kg 밀기', '꼭대기에 30 kg'), R):
            b, t = np.array([e[3] for e in els]), np.array([e[4] for e in els]); My, Mz, N = [np.maximum(abs(f[:, k]), abs(f[:, k + 6])) for k in (4, 5, 0)]; net = .5 if tie else 1
            s = N / (b * t * net) + My / (t * (b * net)**2 / 6) + Mz / (b * net * t * t / 6); ax = np.array([f[e, 6] for e, *_ in tie]) if tie else np.zeros(1)   # +면 이음이 벌어지는 쪽
            up = r[fix, 2]; print(f'  {lab:14s} 움직임 {abs(u[:, :3]).max():6.1f} mm | 휨 {np.sort(s)[-1]:5.1f} MPa (한도 {FA:.0f}, 넘는 곳 {(s > FA).sum()}) | 이음 벌어지는 힘 최대 {max(0, ax.max()) / 9.81:5.1f} kg, 5 kg 넘는 이음 {(ax > 49).sum()}/{len(ax)} | 발 들림 최대 {max(0, -up.min()) / 9.81:.1f} kg')
