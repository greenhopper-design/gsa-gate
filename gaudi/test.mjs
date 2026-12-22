// node test.mjs : 사슬 식, 힘의 균형, 통로, 문 앞 검사
import assert from 'node:assert/strict'; import * as G from './core.js';
const D = G.build(), near = (a, b, e, m) => assert.ok(Math.abs(a - b) < e, `${m}: ${a} ≠ ${b}`);
for (const t of [...D.big, ...D.small]) { near(t.z(0), t.tip, 1e-9, '탑 끝'); near(t.z(1), G.SLAB, 1e-9, '천장'); near((Math.cosh(t.k + t.c) - Math.cosh(t.c)) / t.k, t.d / t.R, 1e-6, 'k 식'); near(t.s(t.z(.4)), .4, 1e-9, '거꾸로 찾기'); assert.ok(t.d / t.R >= 5.5 && t.d / t.R <= 8, '깊이 비율'); }
{ const t = D.big[4], a = t.R / t.k, w = G.KGM, h = 1e-4;   // 줄 한 가닥: 가로 힘이 일정하고, 세로 힘의 변화 = 줄 무게
  const V = s => w * a * (t.z(s + h) - t.z(s - h)) / (2 * h * t.R), arc = (p, q) => { let L = 0; for (let i = 0; i < 4000; i++) { const u = p + (q - p) * i / 4000, v = p + (q - p) * (i + 1) / 4000; L += Math.hypot((v - u) * t.R, t.z(v) - t.z(u)); } return L; };
  near(V(.9) - V(.1), w * arc(.1, .9), 1e-6, '힘의 균형'); near(t.bob, t.n * V(1e-3 * 0 + h), 2e-3, '추 무게'); }
assert.equal(G.same(D).length, 0, '깊이가 같은 탑'); for (const s of ['N', 'S']) { const T = D.big.filter(t => t.side === s); T.slice(1).forEach((t, i) => assert.ok(t.x - t.R - T[i].x - T[i].R > -.005, `${t.id} 가 옆 탑과 겹침 ${(t.x - t.R - T[i].x - T[i].R).toFixed(3)}`)); }
const [w, x] = G.passage(D), net = Math.min(...D.lines.filter(l => l.k === 'net').flatMap(l => l.P.map(p => p[2]))); assert.ok(w > 1.5, '통로 폭 ' + w); assert.ok(net >= 2.35, '그물 높이 ' + net);
assert.ok(D.lines.every(l => l.P.every(p => p.every(Number.isFinite) && p[0] > .25 && p[0] <= G.LEN + .01 && p[1] > -.001 && p[1] < G.WID + .001)), '복도 밖');
console.log('통과', { 탑: D.big.length, 작은탑: D.small.length, 줄: D.count, 'm': Object.fromEntries(Object.entries(D.m).map(([k, v]) => [k, Math.round(v)])), 합: Math.round(D.total), 추kg: D.bobs.toFixed(1), 추범위: [Math.min(...D.big.map(t => t.bob)).toFixed(2), Math.max(...D.big.map(t => t.bob)).toFixed(2)], 전체kg: D.kg.toFixed(0), 통로: [w.toFixed(2), x.toFixed(2)], 문앞: G.blocks(D).map(b => b[0] + ' ' + b[1].toFixed(2)), 비침: D.big.filter(t => G.mirror(t) > 0).length, 점: D.lines.reduce((s, l) => s + l.P.length - 1, 0) });
