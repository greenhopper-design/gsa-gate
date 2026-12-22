// node test.mjs <출력.json> : 처음 모양과 손으로 끈 모양에서 조각을 만들어 test.py 가 끼워 맞춰 봄
import { writeFileSync } from 'node:fs';
import * as C from './core.js';
let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647 - .5;
const shapes = { base: C.zeroDisp(), pushed: C.zeroDisp() };
shapes.pushed.forEach((r, a) => { r[1] = [160 - 50 * Math.abs(a - 2), -50]; r[2] = [0, -40 * Math.abs(a - 2) - 40]; r[3] = [-60 - 20 * a, 0]; });
const out = {}, BED = [240, 240], log = (n, r, t) => console.log(n.padEnd(20), r.pieces?.length ?? r.ns.length, 'joints', r.joints ?? r.es.length, 'plates', r.plates.length, 'm2', ((r.area ?? 0) / 1e6).toFixed(2), Math.round(performance.now() - t) + 'ms', r.issues.map(i => (i[0] ? '' : 'X ') + i[1]).join(' / '));
for (const [n, d] of Object.entries(shapes)) for (const [m, k, T, c, bed] of [['1-8', .125, 1.6, .25, BED], ['real', 1, 9, .6, [2400, 1200]]]) {
  let t = performance.now(); const w = C.waffle(d, { k, T: k === 1 ? 12 : 2, c, bit: k === 1 ? 3.1 : 0, H: 160, D: k === 1 ? 190 : 110, ribs: k === 1 ? 8 : 9, lines: k === 1 ? 17 : 19, seg: k === 1 ? 5 : 1, bed }); if (w.bad) { console.log(n, w.bad); process.exitCode = 1; continue; } log(n + ' ' + m + ' 와플', w, t);
  t = performance.now(); const g = C.nodes(d, { k, D: 80, d: k === 1 ? 12 : 3, c: k === 1 ? 1.2 : .5, nx: 5, rows: 16, bed: BED }); log(n + ' ' + m + ' 막', g, t);
  t = performance.now(); const b = C.stagger(d, { k, T, c, D: 170, cols: 15, rows: 11, phi: 42, wide: 1.85, slit: 16, bed }); log(n + ' ' + m + ' 어긋난판', b, t);
  const S = { b: b.pieces }; for (const [st, yaw, loose] of [['slot', 0, 0], ['curl', 30, 5]]) { t = performance.now(); const l = C.lattice(d, { k, T, c, D: 230, style: st, a: 400, wr: .45, yaw, loose, band: st === 'slot' ? 420 : 540, bed }); log(n + ' ' + m + ' ' + st, l, t); S[st] = l.pieces.map(p => ({ ...p, ring: l.one.ring, holes: l.one.holes })); S[st + '_list'] = l.list; }
  out[n + '_' + m] = { T, S, w: { T: w.T, w: w.w, H: w.H, X: w.X, lines: w.lines, bed, pieces: w.pieces }, flats: g.flats.map(f => ({ ...f, n: 0, id: 'N' + f.n.id })), g: { ...g, flats: 0, plates: 0, issues: 0, cells: g.cells.length, ns: g.ns.map(v => ({ ...v, parts: C.nodeParts(v, g).map(t => ({ v: C.vol(t), t })) })) } };
}
writeFileSync(process.argv[2], JSON.stringify(out));
