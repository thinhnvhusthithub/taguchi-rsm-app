/* Lõi tính toán Taguchi + RSM — thuần JavaScript, không phụ thuộc thư viện.
   Dùng được trong trình duyệt (window.DOE) và trong Node (module.exports). */
(function (root) {
  'use strict';
  const D = {};

  /* ---------- Hàm đặc biệt & phân phối ---------- */
  function lgamma(x) {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < 6; j++) ser += c[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }
  function betacf(a, b, x) {
    const FPMIN = 1e-300, qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d; let h = d;
    for (let m = 1; m <= 400; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < 3e-15) break;
    }
    return h;
  }
  /** Hàm beta không đầy đủ chuẩn hoá I_x(a,b) */
  function ibeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function bisectDec(fn, lo, hi) { // fn giảm dần, tìm nghiệm
    for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (fn(m) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /** p-value phía phải của phân phối F */
  D.fP = (F, d1, d2) => (d1 > 0 && d2 > 0 && F >= 0) ? ibeta(d2 / (d2 + d1 * F), d2 / 2, d1 / 2) : NaN;
  /** p-value hai phía của phân phối t */
  D.tP2 = (t, df) => df > 0 ? ibeta(df / (df + t * t), df / 2, 0.5) : NaN;
  D.fInv = (alpha, d1, d2) => bisectDec(F => D.fP(F, d1, d2) - alpha, 0, 1e6);
  D.tInv = (alpha2, df) => bisectDec(t => D.tP2(t, df) - alpha2, 0, 1e4);

  /* ---------- Đại số tuyến tính ---------- */
  D.inv = function (A) {
    const n = A.length;
    const M = A.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
    const scale = Math.max(1e-300, ...A.map(r => Math.max(...r.map(Math.abs))));
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-11 * scale) return null;
      [M[c], M[p]] = [M[p], M[c]];
      const piv = M[c][c];
      for (let j = 0; j < 2 * n; j++) M[c][j] /= piv;
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = M[r][c];
        if (f) for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j];
      }
    }
    return M.map(r => r.slice(n));
  };
  const matVec = (A, v) => A.map(r => r.reduce((s, a, j) => s + a * v[j], 0));
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

  /** Trị riêng/vector riêng của ma trận đối xứng (Jacobi) */
  D.eigSym = function (A) {
    const n = A.length, a = A.map(r => r.slice());
    const V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
    for (let sweep = 0; sweep < 100; sweep++) {
      let off = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] ** 2;
      if (off < 1e-22) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-15) continue;
        const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
        for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
      }
    }
    return { values: a.map((r, i) => r[i]), vectors: V };
  };

  /* ---------- Tiện ích ---------- */
  D.mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  D.sd = a => { if (a.length < 2) return NaN; const m = D.mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
  D.rng = function (seed) { let s = (seed >>> 0) % 2147483647 || 12345; return () => (s = s * 16807 % 2147483647) / 2147483647; };
  D.shuffle = function (n, rnd) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  /* ---------- Mảng trực giao Taguchi ---------- */
  function twoLevel(k) {
    const n = 1 << k, rows = [];
    for (let r = 0; r < n; r++) {
      let rr = 0;
      for (let b = 0; b < k; b++) if ((r >> b) & 1) rr |= 1 << (k - 1 - b);
      const row = [];
      for (let j = 1; j < n; j++) { let x = j & rr, par = 0; while (x) { par ^= x & 1; x >>= 1; } row.push(par + 1); }
      rows.push(row);
    }
    return rows;
  }
  function l27() {
    const V = [[1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 2, 0], [0, 0, 1], [1, 0, 1], [1, 0, 2],
      [0, 1, 1], [1, 1, 1], [1, 2, 2], [0, 1, 2], [1, 2, 1], [1, 1, 2]];
    const rows = [];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++)
      rows.push(V.map(v => ((v[0] * a + v[1] * b + v[2] * c) % 3) + 1));
    return rows;
  }
  const rest = (pref, n) => pref.concat(Array.from({ length: n }, (_, i) => i).filter(i => !pref.includes(i)));
  D.ARRAYS = {
    L4: { rows: twoLevel(2), lv: [2, 2, 2], order: [0, 1, 2] },
    L8: { rows: twoLevel(3), lv: Array(7).fill(2), order: rest([0, 1, 3, 6], 7) },
    L16: { rows: twoLevel(4), lv: Array(15).fill(2), order: rest([0, 1, 3, 7, 14], 15) },
    L9: {
      rows: [[1, 1, 1, 1], [1, 2, 2, 2], [1, 3, 3, 3], [2, 1, 2, 3], [2, 2, 3, 1], [2, 3, 1, 2], [3, 1, 3, 2], [3, 2, 1, 3], [3, 3, 2, 1]],
      lv: [3, 3, 3, 3], order: [0, 1, 2, 3]
    },
    L18: {
      rows: [[1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 2, 2, 2, 2, 2, 2], [1, 1, 3, 3, 3, 3, 3, 3], [1, 2, 1, 1, 2, 2, 3, 3],
        [1, 2, 2, 2, 3, 3, 1, 1], [1, 2, 3, 3, 1, 1, 2, 2], [1, 3, 1, 2, 1, 3, 2, 3], [1, 3, 2, 3, 2, 1, 3, 1],
        [1, 3, 3, 1, 3, 2, 1, 2], [2, 1, 1, 3, 3, 2, 2, 1], [2, 1, 2, 1, 1, 3, 3, 2], [2, 1, 3, 2, 2, 1, 1, 3],
        [2, 2, 1, 2, 3, 1, 3, 2], [2, 2, 2, 3, 1, 2, 1, 3], [2, 2, 3, 1, 2, 3, 2, 1], [2, 3, 1, 3, 2, 3, 1, 2],
        [2, 3, 2, 1, 3, 1, 2, 3], [2, 3, 3, 2, 1, 2, 3, 1]],
      lv: [2, 3, 3, 3, 3, 3, 3, 3], order: [0, 1, 2, 3, 4, 5, 6, 7]
    },
    L27: { rows: l27(), lv: Array(13).fill(3), order: rest([0, 1, 4, 8], 13) }
  };

  /** Chọn mảng nhỏ nhất phù hợp. levels: mảng số mức (2 hoặc 3) của từng yếu tố */
  D.chooseArray = function (levels) {
    const n2 = levels.filter(l => l === 2).length, n3 = levels.filter(l => l === 3).length, k = levels.length;
    if (n2 + n3 !== k) return { error: 'Ứng dụng hỗ trợ yếu tố 2 hoặc 3 mức.' };
    if (n3 === 0) { if (k <= 3) return { name: 'L4' }; if (k <= 7) return { name: 'L8' }; if (k <= 15) return { name: 'L16' }; }
    else {
      if (n2 === 0 && k <= 4) return { name: 'L9' };
      if (n2 === 1 && n3 <= 7 && k > 4) return { name: 'L18' };
      if (k <= 4) return { name: 'L9', dummy: n2 > 0 };
      if (k <= 13) return { name: 'L27', dummy: n2 > 0 };
    }
    return { error: 'Quá nhiều yếu tố cho các mảng có sẵn (tối đa 15 yếu tố 2 mức hoặc 13 yếu tố 3 mức).' };
  };

  /** Gán yếu tố vào cột, trả về ma trận mức (chỉ số 0-based) cho từng thí nghiệm */
  D.buildTaguchi = function (levels, arrayName) {
    const A = D.ARRAYS[arrayName];
    const twoFirst = arrayName === 'L18';
    const cols = []; const used = new Set();
    const idx = levels.map((l, i) => i);
    if (twoFirst) idx.sort((a, b) => levels[a] - levels[b]);
    const assign = new Array(levels.length);
    for (const f of idx) {
      const c = A.order.find(c => !used.has(c) && (A.lv[c] === levels[f] || (A.lv[c] === 3 && levels[f] === 2)));
      if (c === undefined) return { error: 'Không gán được yếu tố vào mảng ' + arrayName };
      used.add(c); assign[f] = c;
    }
    const rows = A.rows.map(r => levels.map((l, f) => {
      const v = r[assign[f]] - 1;
      return (l === 2 && A.lv[assign[f]] === 3) ? (v === 2 ? 0 : v) : v; // mức giả (dummy level)
    }));
    for (const c of assign) cols.push(c + 1);
    return { rows, cols, array: arrayName };
  };

  /* ---------- Phân tích Taguchi ---------- */
  D.SN_NAMES = { SB: 'Nhỏ hơn tốt hơn', LB: 'Lớn hơn tốt hơn', NB: 'Danh nghĩa tốt nhất' };
  D.sn = function (ys, type) {
    const n = ys.length;
    if (type === 'SB') return -10 * Math.log10(ys.reduce((s, y) => s + y * y, 0) / n);
    if (type === 'LB') return -10 * Math.log10(ys.reduce((s, y) => s + 1 / (y * y), 0) / n);
    const m = D.mean(ys), s = D.sd(ys);
    return (n < 2 || !(s > 0)) ? NaN : 10 * Math.log10(m * m / (s * s));
  };

  /**
   * factors: [{name, levels:[nhãn], kind:'C'|'D'}]
   * runs: [{lv:[chỉ số mức], ys:[...]}], type: 'SB'|'LB'|'NB'
   */
  D.analyzeTaguchi = function (factors, runs, type, opt = {}) {
    const N = runs.length;
    const sn = runs.map(r => D.sn(r.ys, type));
    if (sn.some(v => !isFinite(v))) throw new Error(type === 'NB'
      ? 'S/N danh nghĩa cần ≥ 2 lần lặp và độ lệch chuẩn > 0 ở mọi thí nghiệm.'
      : 'Có giá trị đo không hợp lệ (bằng 0 hoặc trống).');
    const mu = runs.map(r => D.mean(r.ys)), sdv = runs.map(r => D.sd(r.ys));
    const gSN = D.mean(sn), gMu = D.mean(mu);
    const SST = sn.reduce((s, v) => s + (v - gSN) ** 2, 0);
    const F = factors.map((f, fi) => {
      const L = f.levels.length;
      const cnt = Array(L).fill(0), sSN = Array(L).fill(0), sMu = Array(L).fill(0);
      runs.forEach((r, i) => { cnt[r.lv[fi]]++; sSN[r.lv[fi]] += sn[i]; sMu[r.lv[fi]] += mu[i]; });
      const mSN = sSN.map((s, l) => s / cnt[l]), mMu = sMu.map((s, l) => s / cnt[l]);
      const SS = mSN.reduce((s, m, l) => s + cnt[l] * (m - gSN) ** 2, 0);
      const best = mSN.indexOf(Math.max(...mSN));
      return { name: f.name, kind: f.kind, levels: f.levels, cnt, mSN, mMu, delta: Math.max(...mSN) - Math.min(...mSN),
        deltaMu: Math.max(...mMu) - Math.min(...mMu), SS, df: L - 1, best, pooled: false };
    });
    [...F].sort((a, b) => b.delta - a.delta).forEach((f, i) => { f.rank = i + 1; });
    [...F].sort((a, b) => b.deltaMu - a.deltaMu).forEach((f, i) => { f.rankMu = i + 1; });
    // Sai số từ cột trống; gộp (pooling) khi bậc tự do sai số < 2
    let SSe = Math.max(0, SST - F.reduce((s, f) => s + f.SS, 0));
    let dfe = N - 1 - F.reduce((s, f) => s + f.df, 0);
    const pool = f => { f.pooled = true; SSe += f.SS; dfe += f.df; };
    const live = () => F.filter(f => !f.pooled);
    while (dfe < 2 && live().length > 1) pool(live().sort((a, b) => a.SS - b.SS)[0]);
    let changed = true;
    while (changed && dfe > 0 && live().length > 1) {
      changed = false;
      const MSe = SSe / dfe;
      const weak = live().filter(f => f.SS / f.df < MSe).sort((a, b) => a.SS - b.SS)[0];
      if (weak) { pool(weak); changed = true; }
    }
    const MSe = dfe > 0 ? SSe / dfe : NaN;
    F.forEach(f => {
      f.MS = f.SS / f.df;
      f.pct = SST > 0 ? 100 * f.SS / SST : 0;
      if (!f.pooled && dfe > 0) {
        f.F = MSe > 0 ? f.MS / MSe : Infinity;
        f.p = D.fP(f.F, f.df, dfe);
      }
    });
    // Dự đoán ở mức tối ưu (mô hình cộng tính)
    const use = live();
    const predSN = gSN + use.reduce((s, f) => s + (f.mSN[f.best] - gSN), 0);
    const predMu = gMu + use.reduce((s, f) => s + (f.mMu[f.best] - gMu), 0);
    const neff = N / (1 + use.reduce((s, f) => s + f.df, 0));
    const r = opt.confirmRuns || 3;
    let ci = NaN, ciConf = NaN;
    if (dfe > 0 && MSe >= 0) {
      const Fc = D.fInv(0.05, 1, dfe);
      ci = Math.sqrt(Fc * MSe / neff);
      ciConf = Math.sqrt(Fc * MSe * (1 / neff + 1 / r));
    }
    // Sàng lọc: yếu tố quan trọng
    F.forEach(f => { f.significant = !f.pooled && ((f.p !== undefined && f.p < 0.10) || f.pct >= 10); });
    return { N, sn, mu, sd: sdv, gSN, gMu, SST, SSe, dfe, MSe, factors: F, predSN, predMu, neff, ci, ciConf, type,
      pctErr: SST > 0 ? 100 * Math.max(0, SST - F.filter(f => !f.pooled).reduce((s, f) => s + f.SS, 0)) / SST : 0 };
  };

  /** Đề xuất yếu tố & miền RSM từ kết quả Taguchi */
  D.proposeRSM = function (res) {
    const numeric = f => f.levels.every(v => isFinite(parseFloat(v)));
    const cont = res.factors.filter(f => f.kind !== 'D' && numeric(f));
    let pick = cont.filter(f => f.significant).sort((a, b) => b.pct - a.pct).slice(0, 4);
    const notes = [];
    if (pick.length < 2) {
      const extra = cont.filter(f => !pick.includes(f)).sort((a, b) => b.pct - a.pct);
      while (pick.length < 2 && extra.length) {
        const e = extra.shift(); pick.push(e);
        notes.push('Bổ sung "' + e.name + '" để đủ 2 yếu tố cho RSM (ảnh hưởng của nó nhỏ, cân nhắc thay bằng yếu tố khác).');
      }
    }
    const sel = pick.map(f => {
      const vals = f.levels.map(Number); const order = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]);
      const sorted = order.map(i => vals[i]); const pos = order.indexOf(f.best);
      const step = (sorted[sorted.length - 1] - sorted[0]) / (sorted.length - 1);
      let h = step / 2; const center = vals[f.best];
      const edge = pos === 0 || pos === sorted.length - 1;
      if (sorted[0] > 0 && center - 1.6 * h <= 0) h = center / 1.6;
      if (edge) notes.push('Mức tối ưu của "' + f.name + '" nằm ở biên miền Taguchi: miền RSM đặt tâm tại đó và vượt ra ngoài khoảng cũ — hãy kiểm tra giới hạn máy/vật liệu.');
      return { name: f.name, center, half: h, edge };
    });
    const fixed = res.factors.filter(f => !pick.includes(f)).map(f => ({ name: f.name, value: f.levels[f.best], pooled: f.pooled }));
    return { sel, fixed, notes };
  };

  /* ---------- Thiết kế RSM ---------- */
  D.ccd = function (k, alphaType, n0, alphaCustom) {
    const pts = [];
    const nF = k === 5 ? 16 : 1 << k;
    for (let r = 0; r < nF; r++) {
      const x = [];
      const kk = k === 5 ? 4 : k;
      for (let j = 0; j < kk; j++) x.push(((r >> j) & 1) ? 1 : -1);
      if (k === 5) x.push(x[0] * x[1] * x[2] * x[3]);
      pts.push({ x, type: 'Giai thừa' });
    }
    const a = alphaType === 'face' ? 1 : alphaType === 'custom' ? alphaCustom : Math.pow(nF, 0.25);
    for (let j = 0; j < k; j++) for (const s of [-1, 1]) {
      const x = Array(k).fill(0); x[j] = s * a; pts.push({ x, type: 'Trục' });
    }
    for (let i = 0; i < n0; i++) pts.push({ x: Array(k).fill(0), type: 'Tâm' });
    return { pts, alpha: a, name: 'CCD' };
  };
  D.bbd = function (k, n0) {
    const pts = [];
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const x = Array(k).fill(0); x[i] = a; x[j] = b; pts.push({ x, type: 'Cạnh' });
    }
    for (let i = 0; i < n0; i++) pts.push({ x: Array(k).fill(0), type: 'Tâm' });
    return { pts, alpha: 1, name: 'BBD' };
  };

  /* ---------- Hồi quy bậc hai ---------- */
  D.terms = function (k, names) {
    const nm = names || Array.from({ length: k }, (_, i) => 'x' + (i + 1));
    const t = [{ p: [], name: 'Hằng số' }];
    for (let i = 0; i < k; i++) t.push({ p: [i], name: nm[i] });
    for (let i = 0; i < k; i++) t.push({ p: [i, i], name: nm[i] + '²' });
    for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) t.push({ p: [i, j], name: nm[i] + '·' + nm[j] });
    return t;
  };
  const rowOf = (terms, x) => terms.map(t => t.p.reduce((a, i) => a * x[i], 1));

  function ols(terms, X, y) {
    const M = X.map(x => rowOf(terms, x));
    const n = y.length, p = terms.length;
    const XtX = Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => M.reduce((s, r) => s + r[i] * r[j], 0)));
    const XtXi = D.inv(XtX);
    if (!XtXi) return null;
    const Xty = Array.from({ length: p }, (_, i) => M.reduce((s, r, k) => s + r[i] * y[k], 0));
    const beta = matVec(XtXi, Xty);
    const yhat = M.map(r => dot(r, beta));
    const resid = y.map((v, i) => v - yhat[i]);
    const ybar = D.mean(y);
    const SST = y.reduce((s, v) => s + (v - ybar) ** 2, 0);
    const SSE = resid.reduce((s, e) => s + e * e, 0);
    const dfE = n - p, dfR = p - 1;
    const MSE = dfE > 0 ? SSE / dfE : NaN;
    const h = M.map(r => dot(r, matVec(XtXi, r)));
    const PRESS = resid.reduce((s, e, i) => s + (h[i] < 1 - 1e-10 ? (e / (1 - h[i])) ** 2 : Infinity), 0);
    const se = XtXi.map((r, i) => Math.sqrt(Math.max(0, MSE * r[i])));
    const t = beta.map((b, i) => se[i] > 0 ? b / se[i] : (b === 0 ? 0 : Infinity));
    const pv = t.map(v => dfE > 0 ? D.tP2(Math.abs(v), dfE) : NaN);
    const SSR = SST - SSE;
    const Fm = dfE > 0 && dfR > 0 ? (MSE > 0 ? (SSR / dfR) / MSE : Infinity) : NaN;
    return { terms, beta, se, t, p: pv, yhat, resid, h, SST, SSE, SSR, dfE, dfR, MSE, n, XtXi,
      R2: SST > 0 ? 1 - SSE / SST : NaN, R2adj: SST > 0 && dfE > 0 ? 1 - (SSE / dfE) / (SST / (n - 1)) : NaN,
      R2pred: SST > 0 ? 1 - PRESS / SST : NaN, PRESS, F: Fm, pF: D.fP(Fm, dfR, dfE) };
  }

  /** Thiếu khớp (lack-of-fit) dựa trên các điểm lặp lại */
  function lackOfFit(X, y, fit) {
    const g = new Map();
    X.forEach((x, i) => { const key = x.map(v => v.toFixed(4)).join('|'); (g.get(key) || g.set(key, []).get(key)).push(y[i]); });
    let SSPE = 0, dfPE = 0;
    for (const ys of g.values()) { const m = D.mean(ys); SSPE += ys.reduce((s, v) => s + (v - m) ** 2, 0); dfPE += ys.length - 1; }
    const SSLOF = Math.max(0, fit.SSE - SSPE), dfLOF = fit.dfE - dfPE;
    const F = dfLOF > 0 && dfPE > 0 ? (SSPE > 0 ? (SSLOF / dfLOF) / (SSPE / dfPE) : Infinity) : NaN;
    return { SSPE, dfPE, SSLOF, dfLOF, F, p: D.fP(F, dfLOF, dfPE) };
  }

  /**
   * Khớp mô hình bậc hai. X: điểm mã hoá, y: đáp ứng.
   * opt.reduce: loại dần số hạng p > alpha nhưng giữ tính phân cấp.
   */
  D.fitRSM = function (X, y, names, opt = {}) {
    const k = X[0].length;
    let terms = D.terms(k, names);
    let fit = ols(terms, X, y);
    if (!fit) throw new Error('Ma trận thiết kế suy biến — kiểm tra số thí nghiệm và các cột mã hoá.');
    const removed = [];
    if (opt.reduce) {
      const alpha = opt.alpha || 0.10;
      for (;;) {
        const isParent = (t) => t.p.length === 1 && terms.some(u => u.p.length === 2 && u.p.includes(t.p[0]));
        let worst = -1, wp = alpha;
        terms.forEach((t, i) => { if (i > 0 && !isParent(t) && fit.p[i] > wp) { wp = fit.p[i]; worst = i; } });
        if (worst < 0) break;
        removed.push(terms[worst].name);
        const nt = terms.filter((_, i) => i !== worst);
        const nf = ols(nt, X, y);
        if (!nf) break;
        terms = nt; fit = nf;
      }
    }
    fit.removed = removed; fit.k = k;
    fit.lof = lackOfFit(X, y, fit);
    // Hệ số đầy đủ (0 cho số hạng bị loại)
    const full = D.terms(k);
    const key = t => t.p.join(',');
    const bmap = new Map(terms.map((t, i) => [key(t), fit.beta[i]]));
    fit.full = full.map(t => bmap.get(key(t)) || 0);
    fit.predict = x => full.reduce((s, t, i) => s + fit.full[i] * t.p.reduce((a, j) => a * x[j], 1), 0);
    fit.seFit = x => { const r = rowOf(terms, x); return Math.sqrt(Math.max(0, fit.MSE * dot(r, matVec(fit.XtXi, r)))); };
    fit.canon = canonical(k, full, fit.full);
    // Nhóm số hạng: tuyến tính, bình phương, tương tác (SS loại bỏ có điều kiện)
    fit.groups = [['Tuyến tính', 1], ['Bình phương', 2], ['Tương tác', 3]].map(([nm, g]) => {
      const sel = terms.map((t, i) => i).filter(i => i > 0 && (g === 1 ? terms[i].p.length === 1 : g === 2 ? terms[i].p.length === 2 && terms[i].p[0] === terms[i].p[1] : terms[i].p.length === 2 && terms[i].p[0] !== terms[i].p[1]));
      if (!sel.length) return null;
      const sub = ols(terms.filter((_, i) => !sel.includes(i)), X, y);
      const SS = sub ? sub.SSE - fit.SSE : NaN;
      const F = fit.MSE > 0 ? (SS / sel.length) / fit.MSE : Infinity;
      return { name: nm, SS, df: sel.length, F, p: D.fP(F, sel.length, fit.dfE) };
    }).filter(Boolean);
    return fit;
  };

  function canonical(k, full, b) {
    const lin = Array(k).fill(0), B = Array.from({ length: k }, () => Array(k).fill(0));
    full.forEach((t, i) => {
      if (t.p.length === 1) lin[t.p[0]] = b[i];
      else if (t.p.length === 2) {
        if (t.p[0] === t.p[1]) B[t.p[0]][t.p[0]] = b[i];
        else { B[t.p[0]][t.p[1]] = b[i] / 2; B[t.p[1]][t.p[0]] = b[i] / 2; }
      }
    });
    const ev = D.eigSym(B);
    const scale = Math.max(1e-12, ...ev.values.map(Math.abs));
    const Bi = D.inv(B);
    const xs = Bi ? matVec(Bi, lin).map(v => -v / 2) : null;
    const small = ev.values.filter(v => Math.abs(v) < 0.05 * scale).length;
    let kind;
    if (ev.values.every(v => Math.abs(v) < 1e-12)) kind = 'Mặt phẳng (không có độ cong)';
    else if (small) kind = 'Gờ (ridge) — có trị riêng gần 0';
    else if (ev.values.every(v => v < 0)) kind = 'Cực đại';
    else if (ev.values.every(v => v > 0)) kind = 'Cực tiểu';
    else kind = 'Điểm yên ngựa';
    return { lin, B, values: ev.values, vectors: ev.vectors, xs, kind };
  }

  /** Đổi phương trình mã hoá sang đơn vị thực: x = (X - c)/h */
  D.toReal = function (k, full, b, c, h) {
    const T = D.terms(k), out = new Map();
    const add = (key, v) => out.set(key, (out.get(key) || 0) + v);
    const a = h.map(v => 1 / v), d = c.map((v, i) => -v / h[i]);
    T.forEach((t, i) => {
      const bi = b[i];
      if (!bi) return;
      if (t.p.length === 0) add('', bi);
      else if (t.p.length === 1) { const j = t.p[0]; add(String(j), bi * a[j]); add('', bi * d[j]); }
      else {
        const [p, q] = t.p;
        add(p === q ? p + ',' + p : p + ',' + q, bi * a[p] * a[q]);
        add(String(p), bi * a[p] * d[q]); add(String(q), bi * a[q] * d[p]); add('', bi * d[p] * d[q]);
      }
    });
    return T.map(t => out.get(t.p.join(',')) || 0);
  };

  /* ---------- Tối ưu ---------- */
  D.desir = function (y, g) {
    const { goal, lo, hi, target } = g;
    if (goal === 'max') return y <= lo ? 0 : y >= hi ? 1 : (y - lo) / (hi - lo);
    if (goal === 'min') return y <= lo ? 1 : y >= hi ? 0 : (hi - y) / (hi - lo);
    if (y < lo || y > hi) return 0;
    return y <= target ? (target === lo ? 1 : (y - lo) / (target - lo)) : (hi === target ? 1 : (hi - y) / (hi - target));
  };
  /** Cực đại hoá fn trên hộp [-R, R]^k: lưới/ngẫu nhiên + tìm kiếm mẫu */
  D.maximize = function (fn, k, R, seed = 11) {
    const rnd = D.rng(seed), cand = [];
    const g = k <= 2 ? 21 : k === 3 ? 11 : k === 4 ? 7 : 0;
    if (g) {
      const tot = g ** k;
      for (let n = 0; n < tot; n++) { let m = n; const x = []; for (let j = 0; j < k; j++) { x.push(-R + 2 * R * (m % g) / (g - 1)); m = Math.floor(m / g); } cand.push(x); }
    } else for (let n = 0; n < 4000; n++) cand.push(Array.from({ length: k }, () => -R + 2 * R * rnd()));
    cand.forEach(x => { x.v = fn(x); });
    cand.sort((a, b) => b.v - a.v);
    let best = null;
    for (const s of cand.slice(0, 6)) {
      let x = s.slice(), v = s.v, step = R / 4;
      while (step > 1e-6) {
        let moved = false;
        for (let j = 0; j < k; j++) for (const dir of [-1, 1]) {
          const y = x.slice(); y[j] = Math.max(-R, Math.min(R, y[j] + dir * step));
          const w = fn(y);
          if (w > v + 1e-12) { x = y; v = w; moved = true; }
        }
        if (!moved) step /= 2;
      }
      if (!best || v > best.v) best = { x, v };
    }
    return best;
  };

  /* ---------- CSV ---------- */
  D.parseCSV = function (text) {
    text = text.replace(/^﻿/, '');
    const lines = text.split(/\r?\n/);
    const meta = {}; const body = [];
    for (const ln of lines) {
      const s = ln.replace(/^"+|"+$/g, '').trim();
      if (/^#/.test(s)) {
        const parts = s.replace(/[,;\t]+$/, '').slice(1).split('|');
        meta._kind = parts[0].trim();
        parts.slice(1).forEach(p => { const i = p.indexOf('='); if (i > 0) meta[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
      } else if (s.length && s.replace(/[,;\t\s]/g, '').length) body.push(ln);
    }
    if (!body.length) throw new Error('Tệp CSV trống.');
    const cnt = ch => (body[0].match(new RegExp(ch === '\t' ? '\\t' : ch, 'g')) || []).length;
    const delim = [';', '\t', ','].sort((a, b) => cnt(b) - cnt(a))[0];
    const decComma = delim !== ',';
    const split = ln => {
      const out = []; let cur = '', q = false;
      for (let i = 0; i < ln.length; i++) {
        const c = ln[i];
        if (q) { if (c === '"') { if (ln[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
        else if (c === '"') q = true;
        else if (c === delim) { out.push(cur.trim()); cur = ''; }
        else cur += c;
      }
      out.push(cur.trim()); return out;
    };
    const header = split(body[0]);
    const rows = body.slice(1).map(split).map(r => r.map(c => decComma ? c.replace(/^(-?\d+),(\d+)$/, '$1.$2') : c));
    return { header, rows, meta, delim };
  };
  D.toCSV = function (header, rows, metaLine) {
    const esc = v => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '﻿' + (metaLine ? metaLine + '\n' : '') + [header, ...rows].map(r => r.map(esc).join(',')).join('\n') + '\n';
  };
  D.num = v => { const s = String(v ?? '').trim().replace(',', '.'); return s === '' ? NaN : Number(s); };

  root.DOE = D;
  if (typeof module !== 'undefined' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
