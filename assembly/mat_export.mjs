// node mat_export.mjs mat.json : 직각 와플을 합판·골판지·PLA 두께와 판 크기로 다시 계산해 mat_compare.py 로 넘김
import { writeFileSync } from 'node:fs'; import * as C from './core.js';
const b = { k: 1, D: 190, H: 160, c: .6, ribs: 8, lines: 17, seg: 5, gap: 10 }, o = {};
for (const [n, x] of [['ply', { T: 12, bit: 3.1, bed: [2400, 1200] }], ['card', { T: 14, bed: [1560, 1080] }], ['pla', { T: 12, bed: [2400, 1200] }]]) { const r = C.waffle(C.zeroDisp(), { ...b, ...x }), c = C.cost(r); o[n] = { T: r.T, H: r.H, X: r.X, lines: r.lines, area: r.area, plates: r.plates.length, joints: r.joints, n: r.pieces.length, cut: c.m, asm: c.workH, self: c.self, all: c.all, slots: r.pieces.reduce((s, p) => s + p.sl.length, 0), len: r.pieces.map(p => p.area / r.H) }; }
writeFileSync(process.argv[2], JSON.stringify(o));
