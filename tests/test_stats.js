// Kiểm thử lõi tính toán: node tests/test_stats.js
const D = require('../js/stats.js');
const fs = require('fs'), path = require('path');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a.toFixed ? a.toFixed(5) : a} ≈ ${b}`);

// Phân phối
near(D.fP(3.97, 5, 7), 0.05, 0.002, 'F(5,7) 3.97 → p 0.05');
near(D.tInv(0.05, 10), 2.228, 0.001, 't(0.025,10)');
near(D.fInv(0.05, 1, 2), 18.51, 0.01, 'F(0.05;1,2)');

// Trực giao của mọi mảng
for (const [n, A] of Object.entries(D.ARRAYS)) {
  let good = true; const c = A.rows[0].length;
  for (let i = 0; i < c; i++) for (let j = i + 1; j < c; j++) {
    const m = new Map(); A.rows.forEach(r => { const k = r[i] + ',' + r[j]; m.set(k, (m.get(k) || 0) + 1); });
    const v = [...m.values()]; if (m.size !== A.lv[i] * A.lv[j] || v.some(x => x !== v[0])) good = false;
  }
  ok(good, `${n}: ${A.rows.length} hàng × ${c} cột trực giao`);
}
ok(D.chooseArray([3, 3, 3, 3]).name === 'L9', 'chọn L9 cho 4×3 mức');
ok(D.chooseArray([2, 3, 3, 3, 3, 3]).name === 'L18', 'chọn L18 cho 1×2 + 5×3');
ok(D.chooseArray([2, 2, 2, 2, 2]).name === 'L8', 'chọn L8 cho 5×2');

// Eigen
const e = D.eigSym([[2, 1], [1, 3]]);
near(Math.min(...e.values), (5 - Math.sqrt(5)) / 2, 1e-9, 'eigen nhỏ');

// Taguchi trên dữ liệu mẫu
const tg = D.parseCSV(fs.readFileSync(path.join(__dirname, '../data/mau_taguchi_L9_tien.csv'), 'utf8'));
const fc = [2, 3, 4, 5];
const levels = fc.map(c => [...new Set(tg.rows.map(r => r[c]))].sort((a, b) => a - b));
const runs = tg.rows.map(r => ({ lv: fc.map((c, i) => levels[i].indexOf(r[c])), ys: [6, 7, 8].map(c => +r[c]) }));
const res = D.analyzeTaguchi(fc.map((c, i) => ({ name: tg.header[c], levels: levels[i], kind: 'CCCD'[i] })), runs, 'SB');
console.log(res.factors.map(f => `${f.name}: Δ=${f.delta.toFixed(2)} %=${f.pct.toFixed(1)} best=${f.levels[f.best]} pooled=${f.pooled} p=${f.p}`).join('\n'));
const s1 = -10 * Math.log10((3.03 ** 2 + 3.23 ** 2 + 2.94 ** 2) / 3);
near(res.sn[tg.rows.findIndex(r => r[0] === '1')], s1, 1e-9, 'S/N thí nghiệm 1');
near(res.factors.filter(f => !f.pooled).reduce((s, f) => s + f.pct, 0) + res.pctErr, 100, 1e-6, 'tổng % đóng góp = 100');
const pr = D.proposeRSM(res);
console.log(JSON.stringify(pr));

// RSM trên dữ liệu mẫu
const rs = D.parseCSV(fs.readFileSync(path.join(__dirname, '../data/mau_rsm_CCD_tien.csv'), 'utf8'));
const c = [250, 0.08], h = [25, 0.02];
const X = rs.rows.map(r => [(+r[5] - c[0]) / h[0], (+r[6] - c[1]) / h[1]]);
const y = rs.rows.map(r => +r[7]);
const fit = D.fitRSM(X, y, ['v', 'f']);
console.log('beta', fit.full.map(v => v.toFixed(4)).join(' '), 'R2', fit.R2.toFixed(4), 'R2adj', fit.R2adj.toFixed(4), 'R2pred', fit.R2pred.toFixed(4), 'LOF p', fit.lof.p.toFixed(3));
console.log('canon', fit.canon.kind, fit.canon.values.map(v => v.toFixed(4)), fit.canon.xs);
// Kiểm tra chéo với numpy (ghi trong tests/ref_rsm.json)
const ref = JSON.parse(fs.readFileSync(path.join(__dirname, 'ref_rsm.json'), 'utf8'));
ref.beta.forEach((b, i) => near(fit.full[i], b, 1e-6, 'β' + i + ' so với numpy'));
near(fit.R2, ref.R2, 1e-9, 'R² so với numpy');
// Phương trình đơn vị thực cho cùng dự đoán
const br = D.toReal(2, D.terms(2), fit.full, c, h);
const Xr = [262, 0.07], xc = [(262 - 250) / 25, (0.07 - 0.08) / 0.02];
const yr = D.terms(2).reduce((s, t, i) => s + br[i] * t.p.reduce((a, j) => a * Xr[j], 1), 0);
near(yr, fit.predict(xc), 1e-9, 'phương trình thực = mã hoá');
const best = D.maximize(x => -fit.predict(x), 2, 1);
console.log('min Ra trong [-1,1]²:', best.x.map(v => v.toFixed(3)), (-best.v).toFixed(4));
process.exit(fail ? 1 : 0);
