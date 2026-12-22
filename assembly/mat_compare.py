"""지금 자르는 도면(직각 와플, 실물 1:1)을 합판 CNC · 골판지 · P1S 로 만들 때 비용, 시간, 하중 비교.  python -X utf8 mat_compare.py mat.json
shortcut: 하중은 struct_check.py 와 같은 뼈대 어림(한 겹·반 깊이만 셈), 이음 유격·눌림·습기는 못 봄. 실물은 구조 확인을 받을 것"""
import json, math, sys
import numpy as np
import struct_check as sc
M = json.load(open(sys.argv[1], encoding='utf-8')); WAGE, SPARE = 10320, 1.1; out = {}
def load(m, E, rho, allow):
    sc.E, sc.G, sc.RHO = E, E / 15, rho * 1e-9; P, els, fix, _, w = sc.waffle(m); near = lambda x, y, z: int(np.argmin(((P - [x, y, z])**2).sum(1)))
    R = sc.frame(P, els, fix, [[], [(near(1200, -1300, 1200), 1, 500)], [(near(0, -1300, 1200), 0, 500)], [(near(1200, 0, 2300), 2, -300)]]); b, t = np.array([e[3] for e in els]), np.array([e[4] for e in els]); r = []
    for u, f, _ in R:
        My, Mz, N = [np.maximum(abs(f[:, k]), abs(f[:, k + 6])) for k in (4, 5, 0)]; r.append((round(float(abs(u[:, :3]).max()), 1), round(float((N / (b * t) + My / (t * b * b / 6) + Mz / (b * t * t / 6)).max()) / allow * 100)))
    return dict(kg=round(w / 9.81), 자중=r[0], 옆50=r[1], 복도50=r[2], 위30=r[3])
def put(k, rows, hours, machine, **x): s = sum(rows.values()) * SPARE; out[k] = dict(rows={a: round(b / 1e4, 1) for a, b in rows.items()}, 직접=round(s / 1e4), 인건비까지=round((s + hours * WAGE * SPARE) / 1e4), 손=round(hours), 기계=round(machine), **x)
BASE = {'바닥판': 50000}
m = M['ply']; out['합판'] = dict(직접=round(m['self'] / 1e4), 인건비까지=round(m['all'] / 1e4), 손=round(m['asm']), 기계=9, 판=m['plates'], 조각=m['n'], **load(m, 9000, 680, 15))
# 골판지: 7 mm 이중골 두 장을 붙여 14 mm. 원창비닐포장 1580x1100 더블 50장 20만, 10장 4.2만. 918 g/m2, 6.7 mm, 48 ECT = 8.4 kN/m → 눌림 1.25 MPa, 2.5 로 나눔. E 433 MPa(약한 방향)
m = M['card']; sh = m['plates'] * 2; board = sh // 50 * 200000 + math.ceil(sh % 50 / 10) * 42000
h = dict(본뜨기=sh * 20 / 60, 칼질=m['cut'] * 2 * 2 / 60, 홈=m['slots'] * 2 * .5 / 60, 붙이기=m['n'] * 5 / 60, 조립=m['asm'])   # 가정: 한 장 본뜨기 20분, 두 번 그어 1 m 2분, 홈 하나 30초 더, 한 조각 붙이기 5분
put('골판지', {'이중골 판': board, '풀·칼날': 50000, '배송': 17000, **BASE}, sum(h.values()), 0, 판=sh, 조각=m['n'], 품={k: round(v) for k, v in h.items()}, **load(m, 433, 918 / 6.7, 8.4 / 6.7 / 2.5))
# P1S: Bambu Studio 2.5 로 230x160x12 조각(홈 하나)을 실제로 슬라이스한 값 (0.2 mm, 벽 3줄, 속 20%)
A1, G1, H1 = .034832, 174.61, 9532 / 3600; m = M['pla']; q = m['area'] / 1e6 / A1; n = sum(math.ceil(l / 230) for l in m['len']); kg = q * G1 / 1000; hr = q * H1
EFF = .21                                      # 껍질 1.6 mm + 벽 + 속 20% 가 같은 단면 통짜 대비 내는 몫(어림). PLA Basic 2750 / 39 MPa
put('P1S', {'필라멘트': math.ceil(kg * 1.05) * 18000, '전기': hr * .11 * 160, '접착제': 30000, **BASE}, n * 13 / 60 + m['asm'], hr, 판=n, 조각=n, 일=round(hr / 24), **load(m, 2750 * EFF, kg / (m['area'] * m['T']) * 1e9, 39 * EFF / 2.5))
assert abs(out['합판']['옆50'][0] - 13.2) < .3 and out['합판']['복도50'][1] == 53, out['합판']
if __name__ == '__main__':
    for k, v in out.items(): print(k, v)
