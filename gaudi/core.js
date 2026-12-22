// 매달린 건물: 가우디의 매단 모형을 뒤집지 않고 그대로 둔 안. 단위 m. x = 입구에서 안쪽, y = 남벽 0 ~ 북벽 3, z = 바닥에서 높이
const { cosh, sinh, sqrt, cos, sin, PI, abs, max, min, hypot, round } = Math;
export const LEN = 10.25, WID = 3, SLAB = 3.6, CEIL = 2.5, NAVE = 2.42, FREE = .3, RATIO = 7.7, KGM = .015;   // KGM: 2.4 mm 볼체인 1 m 무게(가정)
export const TOWERS = { N: [[2.2, 1.75], [2.92, 1.05], [3.69, .62], [4.5, 1.3], [5.39, .34], [6.18, 1.5], [6.85, .85], [7.58, 1.62], [8.35, .46], [9.1, 1.2], [9.78, .8]], S: [[2.21, 1.55], [3.69, .78], [5.39, .42], [6.73, 1.15], [8.2, .6], [8.98, 1.45], [9.72, .95]] };
export const DOORS = { N: [[.74, 1.66]], S: [[.39, 2.09], [2.36, 3.45], [3.95, 5.08], [5.72, 6.54], [6.92, 7.73]] };   // 학교 모델에서 잰 문·통로 자리
export const solveK = (r, c) => { const f = k => (cosh(k + c) - cosh(c)) / k; let a = 1e-6, b = 30; if (f(a) >= r) return a; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (f(m) < r) a = m; else b = m; } return (a + b) / 2; };
function tower(id, x, side, tip, c, ratio, big) {
  const d = SLAB - tip, R = d / ratio, k = solveK(ratio, c), y0 = side === 'N' ? WID - R - .03 : R + .03, n = big ? max(16, 4 * round(2 * PI * R / .05 / 4)) : 12;
  return { id, x, y: y0, side, tip, d, R, k, c, n, big, z: s => tip + d * (cosh(k * s + c) - cosh(c)) / (cosh(k + c) - cosh(c)), s: z => z <= tip ? 0 : min(1, (Math.acosh((z - tip) / d * (cosh(k + c) - cosh(c)) + cosh(c)) - c) / k), bob: n * KGM * R / k * sinh(c) };   // 추 무게: 줄이 끝에서 당기는 세로 힘의 합
}
const len = L => L.slice(1).reduce((s, p, i) => s + hypot(p[0] - L[i][0], p[1] - L[i][1], p[2] - L[i][2]), 0);
export function build({ N = TOWERS.N, S = TOWERS.S, c = 2.1, ratio = RATIO, step = .16 } = {}) {
  const big = [...N.map(([x, t], i) => tower('N' + (i + 1), x, 'N', t, c, ratio, 1)), ...S.map(([x, t], i) => tower('S' + (i + 1), x, 'S', t, c, ratio, 1))], small = [];
  for (const side of ['N', 'S']) { const T = big.filter(t => t.side === side); for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i], gap = b.x - b.R - a.x - a.R, xm = (a.x + a.R + b.x - b.R) / 2, R = (a.R + b.R) / 2;
    for (let j = 0; j < 3; j++) { const t = tower(`${side}${i}-${j + 1}`, xm, side, SLAB - .34 - .05 * ((i + j * 2) % 5), min(c, 1.9), 6.2, 0); let y; if (gap > .55) { t.x = a.x + a.R + gap * (j + 1) / 4; y = R + .03; } else { const D = max(a.R, b.R) + t.R + .015, w = sqrt(max(0, D * D - ((b.x - a.x) / 2) ** 2)); y = j ? R + .03 + w + (j - 1) * .16 : t.R + .01; } t.y = side === 'N' ? WID - y : y; small.push(t); } } }
  const all = [...big, ...small], lines = [];
  for (const t of all) {
    const m = t.big ? 26 : 10, ray = i => { const a = 2 * PI * i / t.n; return s => [t.x + t.R * s * cos(a), t.y + t.R * s * sin(a), t.z(s)]; };
    for (let i = 0; i < t.n; i++) { const f = ray(i), P = []; for (let j = 0; j <= m; j++) P.push(f(j / m)); lines.push({ k: 'chain', t, P, n: i }); }
    const q = t.big ? 11 : 3; for (let j = 1; j <= q; j++) { const s = t.s(t.tip + t.d * .93 * (j / q) ** 1.7); for (let i = 0; i < t.n; i++) { const A = ray(i)(s), B = ray(i + 1)(s), g = hypot(A[0] - B[0], A[1] - B[1]) * .3; lines.push({ k: 'tie', t, P: [0, .25, .5, .75, 1].map(u => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] - g * 4 * u * (1 - u)]) }); } }
  }
  const L = WID / 2, h = SLAB - NAVE, kn = (() => { let a = 1e-6, b = 30; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if ((cosh(m) - 1) / m < h / L) a = m; else b = m; } return a; })(), nz = y => NAVE + h * (cosh(kn * (y - L) / L) - 1) / (cosh(kn) - 1), inside = p => all.some(t => { const s = t.s(p[2]); return p[2] > t.tip && hypot(p[0] - t.x, p[1] - t.y) < t.R * s; });
  for (const dir of [0, 1, -1]) for (let x0 = FREE - WID; x0 <= LEN + WID; x0 += step) { let P = []; const end = () => { if (P.length > 2) lines.push({ k: 'net', P }); P = []; }; for (let i = 0; i <= 48; i++) { const y = WID * i / 48, x = x0 + dir * y, p = [x, y, nz(y)]; if (x < FREE || x > LEN || inside(p)) end(); else P.push(p); } end(); }   // 탑에 닿으면 거기서 탑 사슬에 묶음
  const sum = k => lines.filter(l => l.k === k).reduce((s, l) => s + len(l.P), 0), m = { chain: sum('chain'), tie: sum('tie'), net: sum('net') }, total = m.chain + m.tie + m.net, bobs = all.reduce((s, t) => s + t.bob, 0);
  return { big, small, lines, m, total, bobs, kg: total * KGM + bobs, count: lines.filter(l => l.k !== 'tie').length, len };
}
// 높이 z 이하에서 통로가 가장 좁은 곳 [폭, x]
export function passage(D, z = 1.9) { let best = [WID, 0]; for (let x = 0; x <= LEN; x += .02) { let lo = 0, hi = WID; for (const t of D.big) { const r = t.R * t.s(z), dx = abs(x - t.x); if (z <= t.tip || dx > r) continue; const w = sqrt(r * r - dx * dx); if (t.side === 'N') hi = min(hi, t.y - w); else lo = max(lo, t.y + w); } if (hi - lo < best[0]) best = [hi - lo, x]; } return best; }
// 문 앞을 가리는 탑: 문 높이 2.1 m 아래로 내려온 부분이 문 폭 안에 들어온 길이
export const blocks = D => D.big.flatMap(t => DOORS[t.side].map(([a, b]) => { const r = t.R * t.s(2.1); return [t.id, min(b, t.x + r) - max(a, t.x - r)]; })).filter(v => v[1] > .005);
// 입구 앞 back m, 눈높이 e 에서 볼 때 탑 끝이 바닥에 비치는 자리(x). 0 보다 커야 복도의 비치는 바닥 안
export const mirror = (t, back = 3, e = 1.5) => -back + (t.x + back) * e / (e + t.tip);
export const same = D => D.big.filter((t, i) => D.big.some((o, j) => j < i && abs(o.tip - t.tip) < .005)).map(t => t.id);
