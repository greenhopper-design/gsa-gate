// 게이트 조립 편집기의 기하 계산. 좌표: x 복도 방향, y 폭(가운데 0), z 위. 실물 mm 로 형태를 만들고 축척 k 를 곱해 조각을 냄.
export const W = 2920, TOP = 2490, L = 2400, NU = 5, NS = 5;          // 학교 모델에서 잰 복도: 폭(북쪽 천 앞까지), 천장 2500, 보·문 사이 길이
const N = 200;                                            // 단면 표본 수
const { hypot, sin, cos, PI, min, max, abs, tan, atan2, sqrt, round, floor, ceil } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const lp = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
const unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
const pad = (n, w = 2) => String(n).padStart(w, '0');

/* ---------- 형태: 처음 아치 + 제어점 이동량(Catmull-Rom) ---------- */
export const zeroDisp = () => Array.from({ length: NU }, () => Array.from({ length: NS }, () => [0, 0]));
function crw(t, n) {
  const f = min(max(t, 0), 1) * (n - 1), i = min(floor(f), n - 2), u = f - i, w = Array(n).fill(0);
  const c = [-.5 * u + u * u - .5 * u ** 3, 1 - 2.5 * u * u + 1.5 * u ** 3, .5 * u + 2 * u * u - 1.5 * u ** 3, -.5 * u * u + .5 * u ** 3];
  c.forEach((v, q) => { const j = i - 1 + q; if (j < 0) { w[0] += 2 * v; w[1] -= v; } else if (j >= n) { w[n - 1] += 2 * v; w[n - 2] -= v; } else w[j] += v; });
  return w;
}
function base(u, s, D, v) {                               // v = 가운데로 갈수록 둥글어지는 정도 (0 = 앞뒤가 똑같은 아치)
  const d = D + 40 * v * sin(PI * u), R = 1300 * (v ? .6 + .8 * sin(PI * u) ** 2 : 1), zt = TOP - d, yl = -W / 2 + d, yr = -yl, r = min(R, yr - 1, zt - 1);
  const a = zt - r, b = r * PI / 2, c = yr - yl - 2 * r, q = s * (2 * a + 2 * b + c);
  if (q <= a) return [yl, q];
  if (q <= a + b) { const t = PI - (q - a) / r; return [yl + r + r * cos(t), zt - r + r * sin(t)]; }
  if (q <= a + b + c) return [yl + r + q - a - b, zt];
  if (q <= a + 2 * b + c) { const t = PI / 2 - (q - a - b - c) / r; return [yr - r + r * cos(t), zt - r + r * sin(t)]; }
  return [yr, max(0, 2 * a + 2 * b + c - q)];
}
export function mid(disp, u, s, D, v = 1) {
  const p = base(u, s, D, v), wa = crw(u, NU), wb = crw(s, NS); let y = p[0], z = p[1];
  for (let a = 0; a < NU; a++) if (wa[a]) for (let b = 0; b < NS; b++) if (wb[b]) { const w = wa[a] * wb[b]; y += w * disp[a][b][0]; z += w * disp[a][b][1]; }
  return [y, z];
}
function normals(P) {                                      // 바깥쪽 법선. 발은 바닥과 직각이 되도록 수평
  const n = P.map((_, i) => { const a = P[max(i - 1, 0)], b = P[min(i + 1, P.length - 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  n[0] = [-1, 0]; n[P.length - 1] = [1, 0]; return n;
}
function section(disp, u, H, k, D, v) {
  const M = Array.from({ length: N + 1 }, (_, i) => mid(disp, u, i / N, D, v).map(v => v * k)), n = normals(M), off = t => M.map((p, i) => [p[0] + n[i][0] * t, p[1] + n[i][1] * t]);
  return { M, n, I: off(-H / 2), O: off(H / 2) };
}
const at = (P, κ) => { const i = min(floor(κ), P.length - 2); return lp(P[i], P[i + 1], κ - i); };
function hit(P, p, d, t0) {                                // 직선 p+t·d 와 꺾은선의 교점 중 t0 에 가장 가까운 것
  let best = null;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], ex = P[i + 1][0] - a[0], ey = P[i + 1][1] - a[1], det = ex * d[1] - ey * d[0]; if (abs(det) < 1e-12) continue;
    const ax = a[0] - p[0], ay = a[1] - p[1], r = (d[0] * ay - d[1] * ax) / det * 1, t = (ex * ay - ey * ax) / det;
    if (r >= -1e-9 && r <= 1 + 1e-9 && (!best || abs(t - t0) < abs(best.t - t0))) best = { t, κ: i + r };
  }
  return best;
}
const range = (P, a, b) => { const o = [at(P, a)]; for (let i = floor(a) + 1; i < b - 1e-9; i++) if (i > a + 1e-9) o.push(P[i]); o.push(at(P, b)); return o; };
export const area = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const rot = (p, a) => [p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a)];
function box(ring) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of ring) { a = min(a, x); b = min(b, y); c = max(c, x); d = max(d, y); } return [a, b, c, d]; }
function lay(ring, bed) {                                  // 판에 들어가는 회전 중 자리를 가장 적게 쓰는 것
  let best = null;
  for (let q = 0; q < 180; q += 3) { const a = q * PI / 180, [x0, y0, x1, y1] = box(ring.map(p => rot(p, a))), w = x1 - x0, h = y1 - y0, ok = w <= bed[0] && h <= bed[1]; if (!best || (ok && !best.ok) || (ok === best.ok && w * h < best.w * best.h)) best = { a, x0, y0, w, h, ok }; }
  return best;
}
// 아래에서부터 쌓되 조각의 아래·위 윤곽을 따라 포개 놓음 (휘어진 조각끼리 겹겹이). shape(p) = 판에서 차지하는 외곽선
// shortcut: 구멍 안쪽 자리는 못 씀, 재료 활용률이 중요해지면 전용 배치(nesting) 프로그램으로
function pack(items, bed, gap, shape) {
  const C = 160, cw = bed[0] / C, plates = [], sky = [];
  for (const p of [...items].sort((a, b) => max(b.w, b.h) - max(a.w, a.h) || b.w * b.h - a.w * a.h)) {
    const vars = [0, 1, 2, 3].map(q => {
      const a = p.a + q * PI / 2, r = shape(p).map(v => rot(v, a)), [x0, y0, x1, y1] = box(r), w = x1 - x0, h = y1 - y0; if (w > bed[0] + 1e-6 || h > bed[1] + 1e-6) return null;
      const n = min(C, floor((w + gap) / cw) + 1), lo = Array(n).fill(1e9), hi = Array(n).fill(-1e9);
      r.forEach((v, i) => { const u = r[(i + 1) % r.length], ax = v[0] - x0, bx = u[0] - x0, ay = v[1] - y0, by = u[1] - y0, c0 = max(0, floor((min(ax, bx) - gap) / cw)), c1 = min(n - 1, floor((max(ax, bx) + gap) / cw));
        for (let c = c0; c <= c1; c++) { let y = [ay, by]; if (abs(bx - ax) > 1e-9) y = [c * cw - gap, (c + 1) * cw + gap].map(x => ay + (by - ay) * min(1, max(0, (x - ax) / (bx - ax)))); lo[c] = min(lo[c], ...y); hi[c] = max(hi[c], ...y); } });
      return { a, x0, y0, w, h, n, lo, hi };
    }).filter(Boolean);
    let best = null;
    for (let t = 0; t <= plates.length && !best && vars.length; t++) {
      const S = sky[t] || (sky[t] = new Float64Array(C));
      for (const v of vars) for (let c = 0; c * cw + v.w <= bed[0] + 1e-6 && c < C; c++) { let y = 0; for (let q = 0; q < v.n && c + q < C; q++) if (S[c + q] - v.lo[q] > y) y = S[c + q] - v.lo[q]; if (y + v.h <= bed[1] + 1e-6 && (!best || y + v.h < best.top - 1e-6)) best = { v, c, y, t, top: y + v.h }; }
    }
    if (!best) { p.plate = -1; p.px = p.py = 0; continue; }
    const { v, c, y, t } = best; for (let q = 0; q < v.n && c + q < C; q++) if (v.hi[q] > -1e8) sky[t][c + q] = max(sky[t][c + q], y + v.hi[q] + gap);
    Object.assign(p, { a: v.a, x0: v.x0, y0: v.y0, w: v.w, h: v.h, plate: t, px: c * cw, py: y }); (plates[t] ||= []).push(p);
  }
  return plates;
}
function outOfRoom(disp, H, D, v) { let worst = 0; for (let a = 0; a <= 12; a++) { const { O } = section(disp, a / 12, H, 1, D, v); for (const [y, z] of O) worst = max(worst, abs(y) - W / 2, z - TOP); } return worst; }

/* ---------- 방식 1: 직각 와플 (두 겹 판) ---------- */
// 세로판은 x=일정 평면, 가로판은 x 축을 품은 평면 → 형태를 어떻게 바꿔도 늘 90° 로 만남.
function cuts(n, m) { return n === 1 ? [[], []] : [Array.from({ length: n - 1 }, (_, q) => round(m * (q + 1) / n)), Array.from({ length: n }, (_, q) => round(m * (q + .5) / n))]; }
function split(m, make, bed, n0 = 1) {                             // 두 겹의 이음 자리를 서로 어긋나게. 조각마다 짝 2개 이상 + 판에 들어감
  for (let n = n0; n <= m; n++) {
    const [A, B] = cuts(n, m); if (A.some(c => B.includes(c))) break;
    const segs = [A, B].map(C => [0, ...C, m].slice(0, -1).map((a, i) => [a, [...C, m][i]]));
    if (segs.flat().some(([a, b]) => b - a < 2)) break;
    const out = segs.map(S => S.map(([a, b]) => make(a, b))); if (out.flat().every(r => lay(r.ring, bed).ok)) return { out, ok: true };
  }
  return { out: [[make(0, m)], [make(0, m)]], ok: false };
}
// 홈 바닥 A→B 양 구석에 드릴 날(반지름 r)이 들어갈 반달 자리. CNC 는 안쪽 구석을 직각으로 못 깎아서, 없으면 끝까지 안 끼워짐
const bone = (A, B, m, r) => { if (!r) return [A, B]; const l = hypot(B[0] - A[0], B[1] - A[1]), b = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], arc = c => Array.from({ length: 9 }, (_, i) => { const t = i * PI / 8; return [0, 1].map(q => c[q] - b[q] * r * cos(t) + m[q] * r * sin(t)); }); return [...arc(lp(A, B, r / l)), ...arc(lp(B, A, r / l))]; };
export function waffle(disp, o) {
  const { k, T, c, ribs: nr, lines: nl, bed, D, gap = 4 } = o, H = o.H * k, w = 2 * T + c, g = min(.1, c / 4), issues = [], m = max(80 * k, 3 * T), Lk = L * k;
  const mean = Array.from({ length: N + 1 }, () => [0, 0]);
  for (let q = 0; q < 5; q++) section(disp, q / 4, H, k, D).I.forEach((p, i) => { mean[i][0] += p[0] / 5; mean[i][1] += p[1] / 5; });
  const mn = normals(mean), cum = [0]; for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + hypot(mean[i][0] - mean[i - 1][0], mean[i][1] - mean[i - 1][1]));
  const a0 = 130 * k + w, lines = Array.from({ length: nl }, (_, j) => { const s = lerp(a0, cum[N] - a0, j / (nl - 1)), i = max(1, cum.findIndex(v => v >= s)), f = (s - cum[i - 1]) / (cum[i] - cum[i - 1]), d = lp(mn[i - 1], mn[i], f), l = hypot(...d); return { p: lp(mean[i - 1], mean[i], f), d: [d[0] / l, d[1] / l] }; });
  const X = Array.from({ length: nr }, (_, i) => lerp(m, Lk - m, i / (nr - 1))), secs = X.map(x => section(disp, x / Lk, H, k, D));
  const J = X.map((_, i) => lines.map(({ p, d }) => { const a = hit(secs[i].I, p, d, 0), b = hit(secs[i].O, p, d, H); return a && b && b.t > a.t ? { a, b, mid: (a.t + b.t) / 2 } : null; }));
  if (J.some(r => r.some(v => !v))) return { bad: '형태가 너무 꺾여서 가로판이 세로판과 만나지 못하는 곳이 있어요. 점을 조금 되돌려 주세요.' };
  const pieces = [], R = i => 'R' + pad(i + 1), V = j => 'L' + pad(j + 1);
  let lig = 1e9, tilt = 0, kink = false, fit = true;
  secs.forEach((s, i) => {
    for (let q = 0; q < N; q++) if ((s.O[q + 1][0] - s.O[q][0]) * (s.I[q + 1][0] - s.I[q][0]) + (s.O[q + 1][1] - s.O[q][1]) * (s.I[q + 1][1] - s.I[q][1]) < 0) kink = true;
    lines.forEach((l, j) => {
      const e = J[i][j], nn = at(s.n, e.a.κ); tilt = max(tilt, Math.acos(min(1, (nn[0] * l.d[0] + nn[1] * l.d[1]) / hypot(...nn))) * 180 / PI);
      if (j) for (const f of ['mid', 'out']) { const q = lines[j - 1], tq = f === 'mid' ? J[i][j - 1].mid : J[i][j - 1].b.t, t = f === 'mid' ? e.mid : e.b.t; lig = min(lig, hypot(l.p[0] + l.d[0] * t - q.p[0] - q.d[0] * tq, l.p[1] + l.d[1] * t - q.p[1] - q.d[1] * tq) - w); }
    });
    const κcut = j => j === 0 ? 0 : j === nl ? N : (J[i][j - 1].a.κ + J[i][j - 1].b.κ + J[i][j].a.κ + J[i][j].b.κ) / 4;
    const make = (a, b) => {
      const κa = κcut(a), κb = κcut(b), ring = range(s.I, κa, κb), sl = []; let κ = κb;
      for (let j = b - 1; j >= a; j--) {
        const { p, d } = lines[j], e = [-d[1], d[0]], side = q => [p[0] + e[0] * q * w / 2, p[1] + e[1] * q * w / 2], bot = J[i][j].mid - g;
        let S = [1, -1].map(q => { const P = side(q), h = hit(s.O, P, d, J[i][j].b.t); return { h, P, bot: [P[0] + d[0] * bot, P[1] + d[1] * bot] }; }); if (!S[0].h || !S[1].h) continue;
        if (S[0].h.κ < S[1].h.κ) S = [S[1], S[0]];
        ring.push(...range(s.O, S[0].h.κ, κ).reverse(), ...bone(S[0].bot, S[1].bot, [-d[0], -d[1]], o.bit)); κ = S[1].h.κ;
        sl.push({ m: V(j), c: [p[0] + d[0] * J[i][j].b.t, p[1] + d[1] * J[i][j].b.t], d: J[i][j].b.t - bot });
      }
      ring.push(...range(s.O, κa, κ).reverse()); return { ring, sl: sl.reverse() };
    };
    const r = split(nl, make, bed, o.seg); fit &&= r.ok;
    r.out.forEach((S, q) => S.forEach((x, z) => pieces.push({ ...x, id: `${R(i)}-${'AB'[q]}${z + 1}`, kind: 'R', i, q, x: X[i] })));
  });
  const xs = [...new Set([...Array.from({ length: 49 }, (_, i) => Lk * i / 48), ...X])].sort((a, b) => a - b), sx = xs.map(x => { const i = X.indexOf(x); return i < 0 ? section(disp, x / Lk, H, k, D) : secs[i]; });
  for (let j = 0; j < nl; j++) {
    const { p, d } = lines[j], E = [[], []];
    for (let i = 0; i < xs.length; i++) { const a = hit(sx[i].I, p, d, 0), b = hit(sx[i].O, p, d, H); if (!a || !b || b.t <= a.t) return { bad: '형태가 너무 꺾여서 가로판을 만들 수 없는 곳이 있어요. 점을 조금 되돌려 주세요.' }; E[0].push([xs[i], a.t]); E[1].push([xs[i], b.t]); }
    const tx = (P, x) => { const i = min(max(1, P.findIndex(v => v[0] >= x)), P.length - 1); return lp(P[i - 1], P[i], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); }, run = (P, a, b) => [tx(P, a), ...P.filter(v => v[0] > a + 1e-6 && v[0] < b - 1e-6), tx(P, b)];
    const xc = i => i === 0 ? 0 : i === nr ? Lk : (X[i - 1] + X[i]) / 2;
    const make = (a, b) => {
      const ring = [], sl = []; let x = xc(a);
      for (let i = a; i < b; i++) { const top = J[i][j].mid + g; ring.push(...run(E[0], x, X[i] - w / 2), ...bone([X[i] - w / 2, top], [X[i] + w / 2, top], [0, 1], o.bit)); x = X[i] + w / 2; sl.push({ m: R(i), c: [X[i], J[i][j].a.t], d: top - J[i][j].a.t }); }
      ring.push(...run(E[0], x, xc(b)), ...run(E[1], xc(a), xc(b)).reverse()); return { ring, sl };
    };
    const r = split(nr, make, bed, o.segL); fit &&= r.ok;
    r.out.forEach((S, q) => S.forEach((y, z) => pieces.push({ ...y, id: `${V(j)}-${'AB'[q]}${z + 1}`, kind: 'L', i: j, q, p, d })));
  }
  for (const p of pieces) { Object.assign(p, lay(p.ring, bed)); p.area = abs(area(p.ring)); }
  const plates = o.fast ? [] : pack(pieces, bed, gap, p => p.ring), room = outOfRoom(disp, o.H, D);
  lig = min(lig, X[1] - X[0] - w);
  issues.push([fit, fit ? '모든 조각이 판 한 장에 들어가고, 조각마다 짝이 둘 이상이에요.' : '판에 안 들어가거나 짝이 하나뿐인 조각이 있어요. 세로판·가로판 수를 늘려 주세요.']);
  issues.push([lig >= 2 * T, `홈과 홈 사이 살이 가장 얇은 곳 ${lig.toFixed(1)} mm` + (lig >= 2 * T ? '' : '. 판 수를 줄이거나 덜 꺾어 주세요.')]);
  issues.push([tilt <= 40, `가로판이 곡면에서 가장 기운 곳 ${tilt.toFixed(0)}°` + (tilt <= 40 ? '' : '. 앞뒤 단면 차이를 줄여 주세요.')]);
  issues.push([!kink, kink ? '안으로 너무 급하게 꺾여 바깥선이 겹치는 곳이 있어요.' : '바깥선이 겹치는 곳 없음']);
  issues.push([room <= 1, room <= 1 ? '벽과 보에 닿지 않아요.' : `벽이나 보를 ${ceil(room)} mm 넘는 곳이 있어요.`]);
  return { pieces, plates, issues, X, lines, J, w, H, T, area: pieces.reduce((s, p) => s + p.area, 0), joints: nr * nl };
}
export const place = (p, T) => {                           // 조각 평면 좌표 (a, b, 두께 h) → 공간 좌표
  const h0 = (p.q - 1) * T;
  return p.kind === 'R' ? (a, b, h) => [p.x + h0 + h, a, b] : (a, b, h) => [a, p.p[0] + p.d[0] * b - p.d[1] * (h0 + h), p.p[1] + p.d[1] * b + p.d[0] * (h0 + h)];
};

/* ---------- 방식 2: P1S 이음새 + 막대 ---------- */
export function nodes(disp, o) {
  const { k, d, c, nx, rows, bed, D, gap = 4 } = o, wall = max(1.2, d * .25), wo = d + c + 2 * wall, arm = 2 * d, end = .8, Lk = L * k, mx = 80 * k, ns = [], es = [], at2 = {};
  const mean = Array.from({ length: N + 1 }, (_, i) => { let y = 0, z = 0; for (let q = 0; q < 5; q++) { const p = mid(disp, q / 4, i / N, D); y += p[0] / 5; z += p[1] / 5; } return [y, z]; }), cum = [0];
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + hypot(mean[i][0] - mean[i - 1][0], mean[i][1] - mean[i - 1][1]));
  const pt = (x, s) => { const [y, z] = mid(disp, x / Lk, s, D); return [x, y * k, z * k]; };
  for (let j = 0; j <= rows; j++) {
    const len = cum[N] * j / rows, i0 = max(1, cum.findIndex(v => v >= len - 1e-9)), s = j === rows ? 1 : (i0 - 1 + (len - cum[i0 - 1]) / (cum[i0] - cum[i0 - 1])) / N, odd = j % 2;
    for (let i = 0; i < nx + 1 - odd; i++) {
      const x = lerp(mx, Lk - mx, (i + odd / 2) / nx), h = 1e-3, P = pt(x, s), dx = add(pt(min(x + 1, Lk), s), pt(max(x - 1, 0), s), -1), ds = add(pt(x, min(s + h, 1)), pt(x, max(s - h, 0)), -1);
      let n = unit(cross(dx, ds)); const foot = j === 0 || j === rows; if (foot) n = unit([n[0], n[1], 0]);
      at2[j + ',' + i] = ns.length; ns.push({ P, n, foot, j, i, arms: [] });
    }
  }
  const link = (a, b) => { if (a === undefined || b === undefined) return; es.push({ a, b }); };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= nx; i++) { const a = at2[j + ',' + i]; if (a === undefined) continue; link(a, at2[j + ',' + (i + 1)]); if (j < rows) { if (j % 2) { link(a, at2[(j + 1) + ',' + i]); link(a, at2[(j + 1) + ',' + (i + 1)]); } else { link(a, at2[(j + 1) + ',' + (i - 1)]); link(a, at2[(j + 1) + ',' + i]); } } }
  let lift = 2 * d;
  for (let pass = 0; pass < 3; pass++) {
    for (const n of ns) { if (n.foot) n.P[2] = lift; n.arms = []; }
    es.forEach((e, q) => { e.v = add(ns[e.b].P, ns[e.a].P, -1); e.L = hypot(...e.v); e.u = unit(e.v); ns[e.a].arms.push({ e: q, u: e.u }); ns[e.b].arms.push({ e: q, u: e.u.map(v => -v) }); });
    for (const n of ns) {
      const n0 = n.n, ref = unit(add(n.arms[0].u, n0, -dot(n.arms[0].u, n0))), r2 = cross(n0, ref); n.ref = ref; n.r2 = r2;
      for (const a of n.arms) { const s = dot(a.u, n0), ca = sqrt(max(1e-9, 1 - s * s)); a.sl = s / ca; a.ca = ca; a.th = atan2(dot(a.u, r2), dot(a.u, ref)); }
      n.arms.sort((a, b) => b.th - a.th); let th = 2 * PI; n.arms.forEach((a, i) => { const b = n.arms[(i + 1) % n.arms.length]; let q = a.th - b.th; if (q <= 1e-9) q += 2 * PI; if (n.arms.length > 1) th = min(th, q); });
      n.gap = th * 180 / PI; n.r = max(wo * .75, wo / 2 / tan(min(th, PI * .9) / 2) + .3); n.R = n.r + arm;
    }
    lift = max(...ns.filter(n => n.foot).map(n => n.r));
  }
  ns.forEach((n, i) => {
    n.id = i + 1; const fl = (a, r) => r * a.sl - d / 2 / a.ca - .1;
    n.zb = min(...n.arms.map(a => min(fl(a, n.r), fl(a, n.R)))) - wall; n.zt = max(d * .5, ...n.arms.map(a => n.r * a.sl + d * .5)); n.fl = fl;
    n.vol = PI * n.r * n.r * (n.zt - n.zb) + n.arms.reduce((s, a) => { const f = fl(a, (n.r + n.R) / 2); return s + arm * (wo * (f - n.zb) + 2 * wall * .75 * d); }, 0) + (n.foot ? n.r * n.r * .43 * (n.zt - n.zb) : 0);
  });
  let shortE = 0, tiltIn = 0, tight = 0;
  es.forEach((e, q) => {
    e.id = 'S' + pad(q + 1, 3); const A = ns[e.a], B = ns[e.b], aa = A.arms.find(a => a.e === q), ab = B.arms.find(a => a.e === q); e.ga = A.r / aa.ca + end; e.gb = B.r / ab.ca + end; e.cut = e.L - e.ga - e.gb;
    if (e.cut < 2.2 * arm) shortE++;
    let m = add(A.n, B.n); m = unit(add(m, e.u, -dot(m, e.u)));                         // 막대를 넣는 방향
    for (const [n, s] of [[A, 1], [B, -1]]) { const f = unit(add(e.u.map(v => v * s), n.n, -dot(e.u, n.n) * s)), up = dot(m, n.n); if (-dot(m, f) / up * d > end) { tiltIn++; e.tilt = true; } if (.25 * d * abs(dot(m, cross(n.n, f)) / up) > c / 2) tight++; }
  });
  const flats = ns.map(n => { const w = []; for (const a of n.arms) for (const s of [-1, 1]) w.push(rot([n.R, s * wo / 2], a.th)); for (let q = 0; q < 24; q++) w.push(rot([n.r, 0], q * PI / 12)); if (n.foot) w.push(...footRing(n)); return Object.assign({ n, ring: w }, lay(w, bed)); });
  const plates = o.fast ? [] : pack(flats, bed, gap, p => hull(p.ring)), worst = min(...ns.map(n => n.gap)), room = outOfRoom(disp, 2 * (d + wall) / k, D), fit = flats.every(f => f.ok), issues = [];
  issues.push([fit, fit ? '모든 이음새가 P1S 한 판에 들어가요.' : '출력판보다 큰 이음새가 있어요. 막대를 얇게 하거나 칸을 넓혀 주세요.']);
  issues.push([worst >= 25, `막대 사이가 가장 좁은 각 ${worst.toFixed(0)}°` + (worst >= 25 ? '' : '. 이음새가 커져요. 점을 덜 몰아 주세요.')]);
  issues.push([!shortE, shortE ? `막대가 너무 짧은 곳 ${shortE}개. 칸 수를 줄여 주세요.` : '막대 길이 모두 충분']);
  issues.push([!tight, tight ? `홈에 비스듬히 들어가 뻑뻑한 끝 ${tight}곳. 끼움 여유를 늘려 주세요.` : '막대를 모두 위에서 눌러 끼울 수 있어요.' + (tiltIn ? ` (${es.filter(e => e.tilt).length}개는 한쪽부터 기울여서)` : '')]);
  issues.push([room <= 1, room <= 1 ? '벽과 보에 닿지 않아요.' : `벽이나 보를 ${ceil(room)} mm 넘는 곳이 있어요.`]);
  return { ns, es, flats, plates, issues, d, c, wall, wo, arm, vol: ns.reduce((s, n) => s + n.vol, 0), cells: cloth(ns, es, o) };
}
function hull(P) { const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), h = A => { const o = []; for (const p of A) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...h(S), ...h(S.reverse())]; }
function footRing(n) { const dn = rot([dot([0, 0, -1], n.ref), dot([0, 0, -1], n.r2)], 0), sd = [-dn[1], dn[0]], w = n.r * .8, h = n.P[2]; return [[sd[0] * w, sd[1] * w], [dn[0] * h + sd[0] * w, dn[1] * h + sd[1] * w], [dn[0] * h - sd[0] * w, dn[1] * h - sd[1] * w], [-sd[0] * w, -sd[1] * w]]; }
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function prism(ring, z0, z1) {                             // 볼록 다각형 기둥
  if (area(ring) < 0) ring = [...ring].reverse(); const t = [], n = ring.length, a = ring.map(p => [...p, z0]), b = ring.map(p => [...p, z1]);
  for (let i = 1; i < n - 1; i++) t.push([a[0], a[i + 1], a[i]], [b[0], b[i], b[i + 1]]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; t.push([a[i], a[j], b[j]], [a[i], b[j], b[i]]); } return t;
}
// 이음새 하나 = 겹쳐 있는 닫힌 덩어리들 (슬라이서가 합쳐서 뽑음). 이음새 좌표: 바깥쪽이 +z, 바닥이 평평해서 받침 없이 눕혀 출력
export function nodeParts(n, g) {
  const { d, c, wall, wo } = g, wi = d + c, parts = [prism(Array.from({ length: 48 }, (_, q) => rot([n.r, 0], q * PI / 24)), n.zb, n.zt)];
  for (const a of n.arms) {
    const r0 = sqrt(max(0, n.r ** 2 - (wo / 2) ** 2)) - .6, prof = r => { const f = n.fl(a, r), t = f + .75 * d; return [[-wo / 2, n.zb], [wo / 2, n.zb], [wo / 2, t], [wi / 2, t], [wi / 2, f], [-wi / 2, f], [-wi / 2, t], [-wo / 2, t]].map(([y, z]) => [...rot([r, y], a.th), z]); };
    const A = prof(r0), B = prof(n.R), t = [], cap = [[0, 1, 4], [0, 4, 5], [1, 2, 3], [1, 3, 4], [0, 5, 6], [0, 6, 7]];
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; t.push([A[i], A[j], B[j]], [A[i], B[j], B[i]]); } for (const [x, y, z] of cap) t.push([A[x], A[z], A[y]], [B[x], B[y], B[z]]);
    parts.push(vol(t) < 0 ? t.map(([p, q, r]) => [p, r, q]) : t);
  }
  if (n.foot) parts.push(prism(footRing(n), n.zb, n.zt));
  const S = String(n.id), h = min(n.r * 1.15, n.r * 1.6 / (S.length * .72)), dw = h * .52, sw = max(.5, h * .12), z0 = n.zt - .4, z1 = n.zt + .6, bx = (x0, y0, x1, y1) => parts.push(prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1));
  [...S].forEach((ch, i) => { const x = -(S.length * (dw + h * .16) - h * .16) / 2 + i * (dw + h * .16), y = -h / 2, m = y + h / 2; for (const s of SEG[ch]) ({ a: () => bx(x, y + h - sw, x + dw, y + h), d: () => bx(x, y, x + dw, y + sw), g: () => bx(x, m - sw / 2, x + dw, m + sw / 2), b: () => bx(x + dw - sw, m, x + dw, y + h), c: () => bx(x + dw - sw, y, x + dw, m), f: () => bx(x, m, x + sw, y + h), e: () => bx(x, y, x + sw, m) })[s](); });
  const a = n.arms[0], q = [[n.R - 1.2 * wall, -wo / 2], [n.R, -wo / 2], [n.R, -wi / 2], [n.R - 1.2 * wall, -wi / 2]].map(p => rot(p, a.th)), tp = n.fl(a, n.R) + .75 * d; parts.push(prism(q, tp - max(1, abs(a.sl) * 2 * wall + .4), tp + .8));   // 1번 막대 팔 끝의 돌기
  return parts;
}
export const vol = T => T.reduce((s, [a, b, c]) => s + dot(a, cross(b, c)) / 6, 0);
export const toWorld = n => ([x, y, z]) => [0, 1, 2].map(i => n.P[i] + n.ref[i] * x + n.r2[i] * y + n.n[i] * z);
export function sticks(es, stock, kerf = 3) { const bins = []; for (const e of [...es].sort((a, b) => b.cut - a.cut)) { const b = bins.find(v => v.left >= e.cut + kerf); if (b) { b.left -= e.cut + kerf; b.list.push(e.id); } else bins.push({ left: stock - e.cut - kerf, list: [e.id] }); } return bins; }

/* ---------- 사진 1: 당긴 천. 이음새 셋 중 하나가 별의 가운데, 이웃 이음새가 별 끝 ---------- */
function cloth(ns, es, o) {
  const cells = [], σ = o.sag ?? .42, shrink = 1 - (o.tight ?? 7) / 100;
  for (const n of ns) {
    if ((((n.i - floor(n.j / 2) - n.j) % 3) + 3) % 3 || n.arms.length < 3) continue;
    const at0 = m => add(m.P, m.n, m.zb - .5), c = at0(n), tips = n.arms.map(a => { const e = es[a.e], m = ns[e.a] === n ? ns[e.b] : ns[e.a]; return { p: at0(m), id: m.id, th: a.th }; }), m = tips.length;
    const gapA = tips.map((t, i) => { let q = t.th - tips[(i + 1) % m].th; if (q <= 1e-9) q += 2 * PI; return q; }), full = max(...gapA) < 1.9, st = full ? 0 : gapA.indexOf(max(...gapA)) + 1, T = tips.map((_, i) => tips[(st + i) % m]);
    const ang = [], len = T.map(t => hypot(...add(t.p, c, -1))); for (let i = 0; i < (full ? m : m - 1); i++) { const a = unit(add(T[i].p, c, -1)), b = unit(add(T[(i + 1) % m].p, c, -1)); ang.push(Math.acos(min(1, max(-1, dot(a, b))))); }
    const sum = ang.reduce((s, v) => s + v, 0), f = full ? 2 * PI / sum : min(1, 5.6 / sum), F = [], curve = (A, B, C, P) => Array.from({ length: 9 }, (_, q) => { const t = q / 8; return A.map((_, i) => (1 - t) ** 2 * A[i] + 2 * t * (1 - t) * P[i] + t * t * B[i]); });
    let th = 0; const flat = T.map((t, i) => { const p = [cos(th) * len[i] * shrink, sin(th) * len[i] * shrink]; if (i < ang.length) th += ang[i] * f; return p; }), ring = [], tri = [];
    for (let i = 0; i < ang.length; i++) {
      const A = T[i].p, B = T[(i + 1) % m].p, mm = A.map((v, q) => (v + B[q]) / 2), P = mm.map((v, q) => v + (c[q] - v) * σ * 1.6), C3 = curve(A, B, c, P), a = flat[i], b = flat[(i + 1) % m], P2 = [0, 1].map(q => (a[q] + b[q]) / 2 * (1 - σ * 1.6)); ring.push(...curve(a, b, 0, P2).slice(0, i === ang.length - 1 && !full ? 9 : 8));
      for (let q = 0; q < 8; q++) for (let r = 0; r < 3; r++) { const at = (v, r) => c.map((z, i) => z + (v[i] - z) * r / 3), p0 = at(C3[q], r), p1 = at(C3[q + 1], r), q0 = at(C3[q], r + 1), q1 = at(C3[q + 1], r + 1); if (r) tri.push([p0, q0, p1]); tri.push([p1, q0, q1]); }
    }
    if (!full) ring.push([0, 0]);
    cells.push({ id: 'C' + pad(cells.length + 1), c: n.id, tips: T.map((t, i) => ({ id: t.id, p: flat[i] })), ring, tri, sl: [], area: abs(area(ring)) });
  }
  return cells;
}

/* ---------- 납작한 판 하나의 자리: 원점 P, 판 안의 두 축 U·V, 두께 방향 N (판은 N 방향으로 ±T/2) ---------- */
export const plateAt = (p, T) => (a, b, h) => [0, 1, 2].map(i => p.P[i] + p.U[i] * a + p.V[i] * b + p.N[i] * (h - T / 2));
function notch(ring, p, d, w, tm) {                        // 점 p 를 지나는 방향 d 의 홈: d 쪽 바깥에서 들어와 t = tm 까지
  const e = [-d[1], d[0]], n = ring.length, S = [1, -1].map(q => {
    const P = [p[0] + e[0] * q * w / 2, p[1] + e[1] * q * w / 2]; let b = null;
    for (let i = 0; i < n; i++) { const A = ring[i], B = ring[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = ex * d[1] - ey * d[0]; if (abs(det) < 1e-12) continue; const ax = A[0] - P[0], ay = A[1] - P[1], r = (d[0] * ay - d[1] * ax) / det, t = (ex * ay - ey * ax) / det; if (r >= -1e-9 && r < 1 && t > tm && (!b || t > b.t)) b = { t, κ: i + max(r, 0) }; }
    return b && { ...b, out: [P[0] + d[0] * b.t, P[1] + d[1] * b.t], bot: [P[0] + d[0] * tm, P[1] + d[1] * tm] };
  }); if (!S[0] || !S[1]) return null;
  let [a, b] = S; if (((b.κ - a.κ) % n + n) % n > n / 2 || (n < 9 && ((b.κ - a.κ) % n + n) % n > ((a.κ - b.κ) % n + n) % n)) [a, b] = [b, a];   // a → b 가 짧은 쪽
  const out = []; for (let i = floor(b.κ) + 1, m = 0; m < n; m++, i++) { const q = i % n, da = ((q - b.κ) % n + n) % n, all = ((a.κ - b.κ) % n + n) % n; if (da > 1e-9 && da < all - 1e-9) out.push(ring[q]); }
  return [...out, a.out, a.bot, b.bot, b.out];
}

/* ---------- 사진 2: 어긋난 판. 옆 줄과 엇갈린 각도(±φ)로 세우고 반 칸씩 어긋나게, 발에서 반대쪽 발까지 차례로 끼움 ---------- */
export function stagger(disp, o) {
  const { k, T, c, cols, rows, phi, bed, D, gap = 4 } = o, Lk = L * k, φ = phi * PI / 180, xh = [1, 0, 0], issues = [];
  const F = o.wide, e0 = o.slit / 200, dx = (Lk - 60 * k) / (cols - 1 + F), x0 = (Lk - dx * (cols - 1)) / 2, B = dx / cos(φ) * F, S = Array.from({ length: cols }, (_, i) => section(disp, (x0 + i * dx) / Lk, 0, k, D, 0)), Mm = S[0].M.map((_, q) => [0, 1].map(w => S.reduce((s, c) => s + c.M[q][w], 0) / cols)), nm = normals(Mm), R = [];
  const g = (i, σ, e, tk) => { const κ = min(max(σ, 0), 1) * N, m = at(S[i].M, κ), n = unit([...at(nm, κ), 0]); return [x0 + i * dx + e * cos(φ), m[0] + n[0] * e * sin(φ) * tk, m[1] + n[1] * e * sin(φ) * tk]; };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows + (i % 2); j++) {
    const a = (j - (i % 2) / 2) / rows, b = a + 1 / rows, s0 = max(0, a + e0 / rows), s1 = min(1, b - e0 / rows), sg = i % 2 ? -1 : 1, σ = (s0 + s1) / 2, κ = σ * N, m = at(S[i].M, κ), nn = unit([0, ...at(nm, κ)]);
    let t = unit([0, ...[0, 1].map(q => at(Mm, s1 * N)[q] - at(Mm, s0 * N)[q])]); const n = unit(add(nn, t, -dot(nn, t))), U = unit(add(xh.map(v => v * cos(φ)), n, sg * sin(φ))), P = [x0 + i * dx, ...m], Nn = cross(U, t);
    const q = [[-B / 2, s0], [B / 2, s0], [B / 2, s1], [-B / 2, s1]].map(([e, s]) => add(g(i, s, e, sg), P, -1)), ring = q.map(v => [dot(v, U), dot(v, t)]);
    for (const v of q) if (v[2] + P[2] < 0) { const i = q.indexOf(v); ring[i][1] -= (v[2] + P[2]) / (t[2] || 1); }
    R.push({ i, j, s: σ, P, U, V: t, N: Nn, ring, sl: [], id: `${String.fromCharCode(65 + i)}${pad(j + 1)}`, half: s1 - s0 < .8 / rows });
  }
  const inPoly = (r, p, d) => { let lo = -1e9, hi = 1e9; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], nx = -(b[1] - a[1]), ny = b[0] - a[0], f = (p[0] - a[0]) * nx + (p[1] - a[1]) * ny, v = d[0] * nx + d[1] * ny; if (abs(v) < 1e-12) { if (f < 0) return null; } else if (v > 0) lo = max(lo, -f / v); else hi = min(hi, -f / v); } return hi > lo ? [lo, hi] : null; };
  const J = [], to = (p, v) => { const q = add(v, p.P, -1); return [dot(q, p.U), dot(q, p.V)]; }, dir = (p, v) => [dot(v, p.U), dot(v, p.V)], raw = R.map(p => p.ring); let lap = 1e9, thin = 1e9, miss = 0;
  for (const A of R) for (const Z of R) {
    if (Z.i !== A.i + 1 || abs(Z.s - A.s) > .95 / rows) continue;
    const [lo, hi] = A.s < Z.s ? [A, Z] : [Z, A]; let d = cross(A.N, Z.N); const sθ = hypot(...d), cθ = abs(dot(A.N, Z.N)); if (sθ < .3) { miss++; continue; } d = unit(d); if (dot(d, lo.V) < 0) d = d.map(v => -v);
    const a1 = dot(A.N, A.P), a2 = dot(Z.N, Z.P), a3 = dot(d, lo.P), n1 = cross(Z.N, d), n2 = cross(d, A.N), n3 = cross(A.N, Z.N), dt = dot(A.N, n1), p = [0, 1, 2].map(q => (a1 * n1[q] + a2 * n2[q] + a3 * n3[q]) / dt);
    const ia = inPoly(raw[R.indexOf(lo)], to(lo, p), dir(lo, d)), ib = inPoly(raw[R.indexOf(hi)], to(hi, p), dir(hi, d)); if (!ia || !ib) { miss++; continue; }
    const t0 = max(ia[0], ib[0]), t1 = min(ia[1], ib[1]); if (t1 - t0 < 3 * T) { miss++; continue; }
    J.push({ lo, hi, p, d, m: (t0 + t1) / 2, w: T * (1 + cθ) / sθ + c }); lap = min(lap, t1 - t0);
  }
  let skew = 0; for (const q of J) for (const [P, s] of [[q.lo, 1], [q.hi, -1]]) { const p = to(P, q.p), d = dir(P, q.d).map(v => v * s), tm = q.m * s - .1, r = notch(P.ring, p, d, q.w, tm); if (!r) { miss++; continue; } P.ring = r; P.sl.push({ m: (P === q.lo ? q.hi : q.lo).id, c: [p[0] + d[0] * tm, p[1] + d[1] * tm], d: 0, w: q.w }); thin = min(thin, B / 2 - abs(p[0]) - q.w / 2); }
  for (const P of R) { const d = J.filter(q => q.hi === P).map(q => q.d); for (let a = 1; a < d.length; a++) skew = max(skew, Math.acos(min(1, dot(d[0], d[a]))) * 180 / PI); P.dn = d.length ? unit(d.reduce((s, v) => add(s, v), [0, 0, 0])) : P.V; }
  const pieces = R; for (const p of pieces) { Object.assign(p, lay(p.ring, bed)); p.area = abs(area(p.ring)); } const plates = o.fast ? [] : pack(pieces, bed, gap, p => p.ring), fit = pieces.every(p => p.ok), room = outOfRoom(disp, B * sin(φ) / k, D, 0), few = pieces.filter(p => p.sl.length < 2).length, slack = Math.atan(c / lap * 2) * 180 / PI;
  issues.push([fit, fit ? '모든 판이 재료 한 장 안에 들어가요.' : '재료보다 큰 판이 있어요. 줄이나 단 수를 늘려 주세요.'], [!miss && !few, miss || few ? `옆 판과 못 물리는 곳 ${miss + few}곳. 덜 꺾거나 단 수를 늘려 주세요.` : '모든 판이 옆 판 둘 이상과 물려요.'], [thin >= 1.5 * T, `홈 바깥에 남는 살 ${thin.toFixed(1)} mm` + (thin >= 1.5 * T ? '' : '. 줄 수를 줄이거나 두께를 얇게 해 주세요.')], [skew <= slack, skew <= slack ? '판마다 홈이 나란해서 한 번에 밀어 넣을 수 있어요.' : `한 판의 두 홈이 ${skew.toFixed(1)}° 벌어져 뻑뻑해요. 앞뒤 단면 차이를 줄이거나 끼움 여유를 늘려 주세요.`], [room <= 1, room <= 1 ? '벽과 천장에 닿지 않아요.' : `벽이나 천장을 ${ceil(room)} mm 넘는 곳이 있어요.`]);
  return { pieces, plates, issues, T, J, joints: J.length, order: [...pieces].sort((a, b) => a.s - b.s), area: pieces.reduce((s, p) => s + p.area, 0) };
}

/* ---------- 사진 3·4: 똑같은 부품 한 종류의 집합 ---------- */
// 세 방향 막대 격자. X(축 e1, 폭 e2) · Y(축 e2, 폭 e3) · Z(축 e3, 폭 e1). 한 판의 끝 홈이 다음 판의 허리 홈에 90° 로 물림 → 조각마다 이음 4곳, 어디서나 같은 부품.
export function part(style, a, wd, T, c) {                 // a = 격자 간격(길이), wd = 폭. 허리 홈 깊이 0.3, 끝 홈 깊이 0.2
  const h = a / 2 - .15, w = T + c; let ring, holes = [];
  if (style === 'curl') {
    const H = a / 2, P = [[0, .5], [.17, .47], [.40, .24], [.60, .21], [.78, .40], [.95, .66], [1.13, .76], [1.09, .58], [1.0, .38], [h / H, .20], [h / H, 0], [h / H, -.13], [.93, -.2], [.76, -.2], [.56, -.24], [.36, -.31], [.16, -.48]].map(([x, y]) => [x * H, y * wd]), A = [...P, ...P.map(([x, y]) => [-x, -y])].reverse(), n = A.length; ring = [];
    const sharp = p => abs(abs(p[0]) - h) < 1e-9; for (let i = 0; i < n; i++) { const [p, q, r, s] = [-1, 0, 1, 2].map(v => A[(i + v + n) % n]); if (sharp(q) && sharp(r)) { ring.push(q); continue; } for (let t = 0; t < 1; t += .2) ring.push([0, 1].map(v => { const C = .5 * (2 * q[v] + (r[v] - p[v]) * t + (2 * p[v] - 5 * q[v] + 4 * r[v] - s[v]) * t * t + (3 * q[v] - p[v] - 3 * r[v] + s[v]) * t ** 3); return v === 0 && abs(C) > h && abs(lerp(q[1], r[1], t)) < .3 * wd ? Math.sign(C) * h : C; })); }
  } else {
    const y = wd / 2, r = wd * .07; ring = [[-h + r, -y], [h - r, -y], [h, -y + r], [h, y - r], [h - r, y], [-h + r, y], [-h, y - r], [-h, -y + r]];
    const x0 = max(wd * .12, 3 * T) , x1 = h - .2 * wd - max(wd * .12, 3 * T), b = wd * .11; if (x1 - x0 > 3 * T) for (const s of [1, -1]) { const q = [[s * x0, -b], [s * x1, -b], [s * x1, b], [s * x0, b]]; holes.push(s > 0 ? q : q.reverse()); }
  }
  for (const s of [1, -1]) { ring = notch(ring, [0, 0], [s, 0], w, h - .2 * wd - .1); ring = notch(ring, [0, 0], [0, s], w, .2 * wd - .1); }
  if (area(ring) < 0) ring.reverse(); return { ring, holes, ext: max(...ring.map(p => abs(p[0]))), wmax: max(...ring.map(p => abs(p[1]))) };
}
const LAT = { X: [[0, 0, 0], [1, 1, 1]], Y: [[0, 1, 0], [1, 0, 1]], Z: [[0, 1, 1], [1, 0, 0]] }, AX = { X: 0, Y: 1, Z: 2 }, NEXT = { X: 'Z', Y: 'X', Z: 'Y' }, PREV = { Z: 'X', X: 'Y', Y: 'Z' };
export function lattice(disp, o) {
  const { k, T, c, style, bed, D, gap = 4 } = o, a = o.a * k, wd = a * o.wr, pt = part(style, a, wd, T, c), ψ = o.yaw * PI / 180, E = [[sin(ψ), -cos(ψ), 0], [cos(ψ), sin(ψ), 0], [0, 0, 1]], O = [L * k / 2, 0, pt.ext - a / 2 + .15], band = o.band * k / 2, issues = [];
  const nu = 24, S = Array.from({ length: nu + 1 }, (_, i) => section(disp, i / nu, 0, k, D).M.filter((_, q) => q % 4 === 0)), dist = (x, y, z) => { const M = S[min(nu, max(0, round(x / (L * k) * nu)))]; let b = 1e9; for (let i = 0; i < M.length - 1; i++) { const ax = M[i][0], ay = M[i][1], ex = M[i + 1][0] - ax, ey = M[i + 1][1] - ay, t = min(1, max(0, ((y - ax) * ex + (z - ay) * ey) / (ex * ex + ey * ey || 1))); b = min(b, hypot(y - ax - t * ex, z - ay - t * ey)); } return b; };
  const map = new Map(), key = (f, p) => f + p.join(','), n = ceil(1.2 * max(L, W, TOP) * k / a), rnd = p => { let h = (p[0] * 73856093 ^ p[1] * 19349663 ^ p[2] * 83492791) >>> 0; h = Math.imul(h ^ h >>> 15, 2246822519) >>> 0; h = Math.imul(h ^ h >>> 13, 3266489917) >>> 0; return ((h ^ h >>> 16) >>> 0) / 2 ** 32; };
  for (const f of 'XYZ') { const U = E[AX[f]], V = E[(AX[f] + 1) % 3], Nn = E[(AX[f] + 2) % 3];
    for (const b of LAT[f]) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let l = 0; l <= n; l++) {
      const q = [2 * i + b[0], 2 * j + b[1], 2 * l + b[2]], P = add(add(add(O, E[0], q[0] * a / 2), E[1], q[1] * a / 2), E[2], q[2] * a / 2); if (P[0] < 0 || P[0] > L * k || abs(P[1]) > W * k / 2 || P[2] < 0 || P[2] > TOP * k) continue;
      let bad = false; for (const sx of [1, -1]) for (const sy of [1, -1]) { const e = add(add(P, U, sx * pt.ext), V, sy * pt.wmax); if (e[0] < 0 || e[0] > L * k || abs(e[1]) > W * k / 2 - 4 * k || e[2] < -.2 || e[2] > TOP * k) bad = true; } if (bad) continue;
      const r = dist(...P) / band; if (r > 1 || rnd(q) < (o.loose || 0) / 100 * (.35 + 1.3 * r)) continue; map.set(key(f, q), { f, q, P, U, V, N: Nn });
    } }
  const step = (q, i, s) => q.map((v, w) => w === i ? v + s : v), nb = p => { const x = AX[p.f], out = []; for (const s of [1, -1]) { out.push([key(NEXT[p.f], step(p.q, x, s)), 'end', s], [key(PREV[p.f], step(p.q, (x + 1) % 3, s)), 'mid', s]); } return out.filter(v => map.has(v[0])); };
  const before = map.size; for (let ch = true; ch;) { ch = false; for (const [q, p] of map) if (nb(p).length < 2) { map.delete(q); ch = true; } }
  const seen = new Set(), comps = []; for (const q of map.keys()) if (!seen.has(q)) { const st = [q], C = []; seen.add(q); while (st.length) { const v = st.pop(); C.push(v); for (const [m] of nb(map.get(v))) if (!seen.has(m)) { seen.add(m); st.push(m); } } comps.push(C); } comps.sort((a, b) => b.length - a.length);
  for (const C of comps.slice(1)) for (const q of C) map.delete(q);
  const pieces = [...map.values()].sort((a, b) => a.q[1] - b.q[1] || a.q[2] - b.q[2] || a.q[0] - b.q[0]); pieces.forEach((p, i) => { p.id = String(i + 1); p.nb = nb(p); }); const joints = pieces.reduce((s, p) => s + p.nb.length, 0) / 2, feet = pieces.filter(p => p.f === 'Z' && p.P[2] - pt.ext < .5), fl = feet.filter(p => p.P[1] < 0).length, fr = feet.length - fl;
  const one = { ...pt, id: '1', sl: [], n: pieces.length }; Object.assign(one, lay(one.ring, bed)); one.area = abs(area(one.ring)) - one.holes.reduce((s, h) => s + abs(area(h)), 0); let per = 0, list = [];
  if (one.ok && !o.fast) { const guess = min(pieces.length || 1, ceil(bed[0] * bed[1] / (one.w * one.h)) * 2 + 2), t = Array.from({ length: min(guess, 400) }, () => ({ ...one })), pl = pack(t, bed, gap, p => p.ring); list = pl[0] || []; per = list.length; }
  const thin = min(.2 * wd, (wd * .4 - 0) / 2, style === 'curl' ? .13 * wd - (T + c) / 2 : wd);
  issues.push([one.ok, one.ok ? '부품이 재료 한 장에 들어가요.' : '부품이 재료보다 커요. 부품 길이를 줄여 주세요.'], [fl > 0 && fr > 0, fl && fr ? `한 덩어리로 이어지고 양쪽 발이 바닥에 닿아요 (${fl}곳 · ${fr}곳).` : '한쪽 발이 바닥에 안 닿거나 끊겨 있어요. 두께를 늘리거나 부품 길이를 바꿔 보세요.'], [true, `부품마다 두 곳 이상 물려요 (평균 ${(2 * joints / (pieces.length || 1)).toFixed(1)}곳).`], [thin >= 1.2 * T, `가장 얇은 살 ${thin.toFixed(1)} mm` + (thin >= 1.2 * T ? '' : '. 부품을 키우거나 얇은 판을 쓰세요.')], [true, '벽·천장을 넘는 부품은 자동으로 빠져요.']);
  return { pieces, one, per, list, T, issues, joints, dropped: before - map.size, area: one.area * pieces.length, plates: { length: per ? ceil(pieces.length / per) : 0 } };
}

/* ---------- 파일 ---------- */
export function extrude(ring, T, tri, holes = []) { // 외곽은 반시계, 구멍은 시계 방향
  if (area(ring) < 0) ring = [...ring].reverse(); holes = holes.map(h => area(h) > 0 ? [...h].reverse() : h); const all = [ring, ...holes].flat(), t = [], P = (i, z) => [all[i][0], all[i][1], z]; let o = 0;
  for (let [a, b, c] of tri(ring, holes)) { if ((all[b][0] - all[a][0]) * (all[c][1] - all[a][1]) - (all[b][1] - all[a][1]) * (all[c][0] - all[a][0]) < 0) [b, c] = [c, b]; t.push([P(a, 0), P(c, 0), P(b, 0)], [P(a, T), P(b, T), P(c, T)]); }
  for (const r of [ring, ...holes]) { const n = r.length; for (let i = 0; i < n; i++) { const a = o + i, b = o + (i + 1) % n; t.push([P(a, 0), P(b, 0), P(b, T)], [P(a, 0), P(b, T), P(a, T)]); } o += n; } return t;
}
// 실물 비용 (원). 단가는 여기서만 바꿈. 9T·18T 는 카페 글, 12T 는 우드모아 표시가, CNC 는 숨고 사례의 두 배, 시급은 2026 최저임금
export const PRICE = { ply: [[9, 47000], [12, 60500], [18, 74500]], cnc: 40000, feed: 3, sheetMin: 15, wage: 10320, pieceMin: 6, jointMin: 3, setupH: 5, misc: [['나사·본드', 30000], ['바닥판·미끄럼 방지', 50000], ['운반', 100000]], spare: .1 };
export function cost(r) {
  const T = r.T, P = PRICE.ply, i = T <= P[1][0] ? 1 : 2, ply = P[i - 1][1] + (T - P[i - 1][0]) / (P[i][0] - P[i - 1][0]) * (P[i][1] - P[i - 1][1]), len = R => R.reduce((s, p, i) => { const q = R[(i + 1) % R.length]; return s + hypot(q[0] - p[0], q[1] - p[1]); }, 0), ln = p => len(p.ring) + (p.holes || []).reduce((s, h) => s + len(h), 0);
  const n = r.plates.length, N = r.pieces.length, m = (r.one ? ln(r.one) * N : r.pieces.reduce((s, p) => s + ln(p), 0)) / 1000, cncH = m * ceil(T / 6) / PRICE.feed / 60 + n * PRICE.sheetMin / 60, workH = (N * PRICE.pieceMin + r.joints * PRICE.jointMin) / 60 + PRICE.setupH;
  const rows = [['합판', n * ply], ['CNC 가공', cncH * PRICE.cnc], ...PRICE.misc], self = rows.reduce((s, v) => s + v[1], 0) * (1 + PRICE.spare), work = workH * PRICE.wage * (1 + PRICE.spare); return { n, N, m, ply, cncH, workH, kg: r.area * T * 6.8e-7, rows, self, work, all: self + work };
}
// 지나갈 자리: 단면 점 [y, z] 들에서 가운데 90 cm 의 머리 높이와 높이 1.8 m 아래 통로 폭
export const clear = P => { const q = P.filter(p => p[1] < 1800); return { head: min(...P.filter(p => abs(p[0]) < 450).map(p => p[1])), wide: min(...q.filter(p => p[0] > 0).map(p => p[0])) - max(...q.filter(p => p[0] < 0).map(p => p[0])) }; };
// 1:1 끼움 시험편: 같은 두께의 자투리 두 장을 겹쳐 폭이 다른 홈 5개에 꽂아 봄
export function coupon(T, H, r) { const c = [0, .3, .6, .9, 1.2], g = 6 * T, w0 = c.length * (2 * T + g) + g, ring = [[0, 0], [w0, 0], [w0, H]]; let x = w0; for (const v of [...c].reverse()) { x -= g; const w = 2 * T + v; ring.push([x, H], ...bone([x, H / 2], [x - w, H / 2], [0, -1], r), [x - w, H]); x = x - w - (2 * T - w) * 0; } ring.push([0, H]);
  const at = (ring, id, py) => { const X = ring.map(p => p[0]), Y = ring.map(p => p[1]); return { ring, id, a: 0, x0: 0, y0: 0, px: 10, py, w: max(...X), h: max(...Y) }; }, bar = [[0, 0], [w0, 0], [w0, H / 2], [0, H / 2]]; return [at(ring, 'SLOT ' + c.map(v => '+' + v).join(' '), 10), at(bar, 'TAB 1', H + 20), at(bar, 'TAB 2', 1.5 * H + 30)]; }
export const onPlate = p => ([x, y]) => { const [a, b] = rot([x, y], p.a); return [a - p.x0 + p.px, b - p.y0 + p.py]; };
export function stl(T) { const b = new ArrayBuffer(84 + T.length * 50), v = new DataView(b); v.setUint32(80, T.length, true); T.forEach((t, i) => { const [a, p, q] = t, n = unit(cross(add(p, a, -1), add(q, a, -1))); [...n, ...a, ...p, ...q].forEach((f, j) => v.setFloat32(84 + i * 50 + j * 4, f, true)); }); return new Uint8Array(b); }
export function dxf(list) { let s = '0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n';   /* 단위 mm */ const v = (c, x) => `${c}\n${x}\n`; for (const p of list) { const f = onPlate(p), n = (q) => q.toFixed(3); for (const r of [p.ring, ...(p.holes || [])]) { s += v(0, 'POLYLINE') + v(8, 'CUT') + v(66, 1) + v(70, 1); for (const q of r) { const [x, y] = f(q); s += v(0, 'VERTEX') + v(8, 'CUT') + v(10, n(x)) + v(20, n(y)); } s += v(0, 'SEQEND') + v(8, 'CUT'); } s += v(0, 'TEXT') + v(8, 'NO_CUT_TEXT') + v(10, n(p.px + p.w / 2)) + v(20, n(p.py + p.h / 2)) + v(40, 14) + v(1, p.id); } return s + '0\nENDSEC\n0\nEOF\n'; }
const CRC = Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
export function zip(files) {                               // 압축 없이 묶기만
  const te = new TextEncoder(), out = [], dir = []; let off = 0, dl = 0;
  for (const [name, data] of files) {
    const nm = te.encode(name), b = typeof data === 'string' ? te.encode(data) : data; let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ c >>> 8; c = (c ^ 0xffffffff) >>> 0;
    const h = (sig, len, f) => { const v = new DataView(new ArrayBuffer(len)); v.setUint32(0, sig, true); f(v); return new Uint8Array(v.buffer); }, com = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, nm.length, true); };
    out.push(h(0x04034b50, 30, v => com(v, 4)), nm, b); dir.push(h(0x02014b50, 46, v => { v.setUint16(4, 20, true); com(v, 6); v.setUint32(42, off, true); }), nm); off += 30 + nm.length + b.length; dl += 46 + nm.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, dl, true); e.setUint32(16, off, true);
  return new Blob([...out, ...dir, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
