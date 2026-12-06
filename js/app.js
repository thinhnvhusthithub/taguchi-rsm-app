/* Giao diện ứng dụng Taguchi → RSM. Phụ thuộc: js/stats.js (window.DOE) */
{
'use strict';
const D = window.DOE;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 3) => v === Infinity ? '∞' : !isFinite(v) ? '—' : (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0)) ? v.toExponential(2) : String(+v.toFixed(d));
const fp = p => !isFinite(p) ? '—' : p < 0.001 ? '< 0.001' : p.toFixed(3);
const sig = (v, n = 4) => isFinite(v) ? String(Number(v.toPrecision(n))) : '—';
const short = (name, i) => (String(name).split(/[\s(]/)[0] || 'x' + (i + 1));
const clean = s => String(s ?? '').replace(/[|\r\n#]/g, ' ').trim();
const toast = msg => { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); };
const KEY = 'taguchiRSM.v1';

/* ---------- Dữ liệu mẫu (mô phỏng, minh hoạ) ---------- */
const SAMPLE_TG = `#TAGUCHI|array=L9|resp=Ra (µm)|type=SB|kinds=CCCD
TN,ThuTu,v (m/ph),f (mm/vg),ap (mm),rε (mm),Y1,Y2,Y3
2,1,150,0.12,1.0,0.8,4.33,4.57,4.54
4,2,200,0.08,1.0,1.2,1.19,1.07,1.12
7,3,250,0.08,1.5,0.8,1.36,1.33,1.19
5,4,200,0.12,1.5,0.4,3.70,3.82,3.71
8,5,250,0.12,0.5,1.2,1.96,2.01,2.02
9,6,250,0.16,1.0,0.4,5.89,6.21,6.06
6,7,200,0.16,0.5,0.8,4.40,4.18,4.51
3,8,150,0.16,1.5,1.2,6.31,5.99,6.27
1,9,150,0.08,0.5,0.4,3.03,3.23,2.94`;
const SAMPLE_RSM = `#RSM|design=CCD|alpha=1.414|f1=v (m/ph)~250~25|f2=f (mm/vg)~0.08~0.02|fixed=ap (mm)=0.5 + rε (mm)=1.2
TN,ThuTu,Loai,x1,x2,v (m/ph),f (mm/vg),Y_Ra (µm),Y_MRR (cm3/ph)
10,1,Tâm,0.000,0.000,250,0.08,1.041,10.03
1,2,Giai thừa,-1.000,-1.000,225,0.06,0.707,6.94
11,3,Tâm,0.000,0.000,250,0.08,1.011,9.88
8,4,Trục,0.000,1.414,250,0.108,1.731,13.89
2,5,Giai thừa,1.000,-1.000,275,0.06,0.776,8.39
9,6,Tâm,0.000,0.000,250,0.08,1.032,10.04
12,7,Tâm,0.000,0.000,250,0.08,1.052,10.18
13,8,Tâm,0.000,0.000,250,0.08,1.110,9.74
7,9,Trục,0.000,-1.414,250,0.052,0.638,6.49
3,10,Giai thừa,-1.000,1.000,225,0.1,1.431,11.11
4,11,Giai thừa,1.000,1.000,275,0.1,1.908,13.96
6,12,Trục,1.414,0.000,285,0.08,1.374,11.36
5,13,Trục,-1.414,0.000,215,0.08,0.993,8.61`;

function blank() {
  return {
    sample: false, done: {},
    tg: { resp: '', type: 'SB', reps: 3, factors: [0, 1, 2].map(() => ({ name: '', kind: 'C', levels: ['', '', ''] })), seed: Date.now() % 1e6, csv: '' },
    rsm: { factors: [{ name: '', center: '', half: '' }, { name: '', center: '', half: '' }], fixed: '', design: 'rot', n0: 5, region: 'cube',
      responses: [{ name: '', goal: 'max', lo: '', hi: '', target: '' }], seed: (Date.now() + 7) % 1e6, csv: '', reduce: false, view: 0, pair: [0, 1], cview: 'D' },
    conf: {}
  };
}
function sample() {
  const s = blank();
  s.sample = true;
  s.tg.csv = SAMPLE_TG; s.tg.seed = 4;
  s.rsm = Object.assign(s.rsm, {
    factors: [{ name: 'v (m/ph)', center: '250', half: '25' }, { name: 'f (mm/vg)', center: '0.08', half: '0.02' }],
    fixed: 'ap (mm) = 0.5; rε (mm) = 1.2 (rời rạc, mức tốt nhất)', design: 'rot', n0: 5, csv: SAMPLE_RSM, seed: 9,
    responses: [{ name: 'Ra (µm)', goal: 'min', lo: '0.6', hi: '1.2', target: '' }, { name: 'MRR (cm3/ph)', goal: 'max', lo: '6', hi: '14', target: '' }]
  });
  s.conf = { 'Ra (µm)': '0.84, 0.88, 0.81', 'MRR (cm3/ph)': '8.71, 8.43, 8.80' };
  return s;
}
let S;
try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
if (!S || !S.tg || !S.rsm) S = sample();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* bỏ qua */ } };

/* ---------- Tiện ích tải/sao chép ---------- */
function download(name, text, type = 'text/csv') {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
    toast('Đã tạo tệp ' + name);
  } catch (e) { toast('Trình duyệt chặn tải tệp — hãy dùng nút Sao chép.'); }
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text.replace(/^﻿/, '')); toast('Đã sao chép vào bộ nhớ tạm'); }
  catch (e) { toast('Không sao chép được — hãy dùng nút Tải.'); }
}

/* ---------- Biểu đồ dùng chung ---------- */
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function niceTicks(lo, hi, n = 5) {
  const span = hi - lo || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * span; v += step) out.push(+v.toFixed(10));
  return out;
}
const observers = [];
function figure(el, draw) {
  el.innerHTML = '<svg></svg>';
  const s = el.firstChild;
  const run = () => { if (s.clientWidth > 0) s.innerHTML = draw(s.clientWidth, s.clientHeight); };
  const ro = new ResizeObserver(run); ro.observe(s); observers.push(ro); run();
}
function axisY(lo, hi, y, W, m) {
  return niceTicks(lo, hi).map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end">${fmt(t, 3)}</text>`).join('');
}
function mainEffects(el, res, key, ylab) {
  figure(el, (W, H) => {
    const F = res.factors, n = F.length, m = { l: 54, r: 10, t: 14, b: 48 };
    const all = F.flatMap(f => f[key]); let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.12 || 1; lo -= pad; hi += pad;
    const pw = (W - m.l - m.r) / n, y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
    const g = key === 'mSN' ? res.gSN : res.gMu;
    let s = axisY(lo, hi, y, W, m);
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(g)}" y2="${y(g)}" stroke="var(--mute)" stroke-dasharray="4 4"/>`;
    s += `<text x="12" y="${(H - m.b + m.t) / 2}" transform="rotate(-90 12 ${(H - m.b + m.t) / 2})" text-anchor="middle">${esc(ylab)}</text>`;
    F.forEach((f, i) => {
      const x0 = m.l + i * pw, L = f.levels.length;
      const xs = f[key].map((_, j) => x0 + pw * (0.18 + 0.64 * (L > 1 ? j / (L - 1) : 0.5)));
      if (i) s += `<line x1="${x0}" x2="${x0}" y1="${m.t}" y2="${H - m.b}" stroke="var(--line)"/>`;
      s += `<polyline fill="none" stroke="var(--acc2)" stroke-width="2.5" points="${xs.map((x, j) => x + ',' + y(f[key][j])).join(' ')}"/>`;
      s += f[key].map((v, j) => `<circle cx="${xs[j]}" cy="${y(v)}" r="${j === f.best ? 6 : 4}" fill="${j === f.best ? 'var(--acc)' : 'var(--acc2)'}"/>`).join('');
      if (pw > 64) s += f.levels.map((lv, j) => `<text x="${xs[j]}" y="${H - m.b + 16}" text-anchor="middle">${esc(String(lv).slice(0, 6))}</text>`).join('');
      const nm = short(f.name, i);
      s += `<text x="${x0 + pw / 2}" y="${H - 10}" text-anchor="middle" style="font-weight:600;fill:var(--ink)">${esc(pw > 90 ? String(f.name).slice(0, Math.floor(pw / 8)) : nm)}</text>`;
    });
    return s;
  });
}
function scatter(el, xs, ys, o) {
  figure(el, (W, H) => {
    const m = { l: 54, r: 12, t: 12, b: 42 };
    let xlo = Math.min(...xs), xhi = Math.max(...xs), ylo = Math.min(...ys), yhi = Math.max(...ys);
    if (o.diag) { xlo = ylo = Math.min(xlo, ylo); xhi = yhi = Math.max(xhi, yhi); }
    if (o.zero) { const a = Math.max(Math.abs(ylo), Math.abs(yhi), o.band || 0) * 1.15 || 1; ylo = -a; yhi = a; }
    const px = (xhi - xlo) * 0.06 || 1, py = (yhi - ylo) * 0.06 || 1; xlo -= px; xhi += px; if (!o.zero) { ylo -= py; yhi += py; }
    const X = v => m.l + (v - xlo) / (xhi - xlo) * (W - m.l - m.r), Y = v => m.t + (yhi - v) / (yhi - ylo) * (H - m.t - m.b);
    let s = axisY(ylo, yhi, Y, W, m);
    s += niceTicks(xlo, xhi, W < 520 ? 3 : 6).map(t => `<text x="${X(t)}" y="${H - m.b + 16}" text-anchor="middle">${fmt(t, 3)}</text>`).join('');
    if (o.diag) s += `<line x1="${X(xlo)}" y1="${Y(xlo)}" x2="${X(xhi)}" y2="${Y(xhi)}" stroke="var(--mute)" stroke-dasharray="5 4"/>`;
    if (o.zero) {
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)"/>`;
      if (o.band) [o.band, -o.band].forEach(b => { s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(b)}" y2="${Y(b)}" stroke="var(--acc)" stroke-dasharray="4 4"/>`; });
    }
    s += xs.map((x, i) => `<circle cx="${X(x)}" cy="${Y(ys[i])}" r="5" fill="var(--acc2)" fill-opacity=".8"/>`).join('');
    s += `<text x="${(W + m.l) / 2}" y="${H - 6}" text-anchor="middle">${esc(o.xl)}</text>`;
    s += `<text x="12" y="${(H - m.b) / 2}" transform="rotate(-90 12 ${(H - m.b) / 2})" text-anchor="middle">${esc(o.yl)}</text>`;
    return s;
  });
}
const RAMP = ['#eef3ff', '#b9cdfa', '#6f93e8', '#2f57b8', '#0b1f4b'];
function rampAt(t) {
  t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1); const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i;
  const h = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)); const a = h(RAMP[i]), b = h(RAMP[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',')})`;
}
function contour(el, cfg) {
  el.innerHTML = '<canvas></canvas>';
  const cv = el.firstChild;
  const draw = () => {
    const W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
    const dpr = window.devicePixelRatio || 1; cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr); c.clearRect(0, 0, W, H);
    const m = { l: 58, r: 12, t: 10, b: 46 }, E = cfg.ext, G = 70;
    const pw = W - m.l - m.r, ph = H - m.t - m.b;
    const X = v => m.l + (v + E) / (2 * E) * pw, Y = v => m.t + (E - v) / (2 * E) * ph;
    const z = []; let lo = Infinity, hi = -Infinity;
    for (let a = 0; a <= G; a++) { z.push([]); for (let b = 0; b <= G; b++) {
      const x = cfg.base.slice(); x[cfg.i] = -E + 2 * E * a / G; x[cfg.j] = -E + 2 * E * b / G;
      const v = cfg.fn(x); z[a].push(v); if (v < lo) lo = v; if (v > hi) hi = v; } }
    const cw = pw / G, chh = ph / G;
    for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
      const v = (z[a][b] + z[a + 1][b] + z[a][b + 1] + z[a + 1][b + 1]) / 4;
      c.fillStyle = rampAt((v - lo) / (hi - lo || 1)); c.fillRect(m.l + a * cw, m.t + ph - (b + 1) * chh, cw + 0.6, chh + 0.6);
    }
    const levels = niceTicks(lo, hi, 8).filter(v => v > lo && v < hi);
    c.lineWidth = 1.2; c.font = '12px "Red Hat Text", sans-serif';
    for (const L of levels) {
      const t = (L - lo) / (hi - lo || 1); c.strokeStyle = t > 0.55 ? 'rgba(255,255,255,.75)' : 'rgba(11,31,75,.6)';
      const segs = [];
      for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
        const v0 = z[a][b], v1 = z[a + 1][b], v2 = z[a + 1][b + 1], v3 = z[a][b + 1];
        const P = (x0, y0, x1, y1, w0, w1) => { const r = (L - w0) / (w1 - w0); return [x0 + (x1 - x0) * r, y0 + (y1 - y0) * r]; };
        const pts = [];
        if ((v0 > L) !== (v1 > L)) pts.push(P(a, b, a + 1, b, v0, v1));
        if ((v1 > L) !== (v2 > L)) pts.push(P(a + 1, b, a + 1, b + 1, v1, v2));
        if ((v2 > L) !== (v3 > L)) pts.push(P(a + 1, b + 1, a, b + 1, v2, v3));
        if ((v3 > L) !== (v0 > L)) pts.push(P(a, b + 1, a, b, v3, v0));
        for (let k = 0; k + 1 < pts.length; k += 2) segs.push([pts[k], pts[k + 1]]);
      }
      c.beginPath();
      for (const [p, q] of segs) { c.moveTo(m.l + p[0] * cw, m.t + ph - p[1] * chh); c.lineTo(m.l + q[0] * cw, m.t + ph - q[1] * chh); }
      c.stroke();
      if (segs.length && pw > 260) {
        const s = segs[Math.floor(segs.length / 2)][0], lx = m.l + s[0] * cw, ly = m.t + ph - s[1] * chh;
        c.fillStyle = t > 0.55 ? '#fff' : '#0b1f4b'; c.fillText(fmt(L, 3), lx + 3, ly - 3);
      }
    }
    // điểm thiết kế, điểm dừng, tối ưu
    (cfg.pts || []).forEach(p => { c.beginPath(); c.arc(X(p[cfg.i]), Y(p[cfg.j]), 4, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#0b1f4b'; c.lineWidth = 1.5; c.stroke(); });
    if (cfg.xs && Math.abs(cfg.xs[cfg.i]) <= E && Math.abs(cfg.xs[cfg.j]) <= E) {
      const x = X(cfg.xs[cfg.i]), y = Y(cfg.xs[cfg.j]); c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6); c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); c.stroke();
    }
    if (cfg.opt) { c.beginPath(); c.arc(X(cfg.opt[cfg.i]), Y(cfg.opt[cfg.j]), 7, 0, 7); c.fillStyle = '#e0115f'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); }
    // trục (giá trị thực)
    c.fillStyle = css('--mute') || '#53607a'; c.font = '13px "Red Hat Text", sans-serif'; c.textAlign = 'center';
    const tk = niceTicks(-E, E, W < 520 ? 3 : 5);
    tk.forEach(t => { c.fillText(sig(cfg.real(cfg.i, t), 3), X(t), H - m.b + 18); });
    c.fillText(cfg.names[cfg.i], m.l + pw / 2, H - 8);
    c.textAlign = 'right'; tk.forEach(t => c.fillText(sig(cfg.real(cfg.j, t), 3), m.l - 6, Y(t) + 4));
    c.save(); c.translate(14, m.t + ph / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText(cfg.names[cfg.j], 0, 0); c.restore();
    c.strokeStyle = css('--line') || '#ccc'; c.lineWidth = 1; c.strokeRect(m.l, m.t, pw, ph);
    if (cfg.bar) cfg.bar.innerHTML = `<div class="cbar" style="background:linear-gradient(90deg,${RAMP.join(',')})"></div><div class="cbarlab"><span>${fmt(lo, 3)}</span><span>${esc(cfg.title)}</span><span>${fmt(hi, 3)}</span></div>`;
  };
  const ro = new ResizeObserver(draw); ro.observe(cv); observers.push(ro); draw();
}

/* ================= HƯỚNG DẪN ================= */
const GUIDE = [
  ['Giai đoạn 0 · Chuẩn bị (trước khi chạy máy)', [
    ['Viết mục tiêu trong một câu, có số đo', 'Ví dụ: “Giảm Ra khi tiện thép C45 xuống ≤ 1,2 µm mà năng suất bóc tách không giảm”.', 'Mục tiêu phải có đại lượng, đơn vị và ngưỡng chấp nhận.'],
    ['Chọn đáp ứng và loại chất lượng', 'Nhỏ hơn tốt hơn: Ra, mòn dao, lực cắt. Lớn hơn tốt hơn: độ bền, MRR, tuổi bền. Danh nghĩa: kích thước, độ cứng mục tiêu.', 'Mỗi đáp ứng cần phương pháp đo, thiết bị và vị trí đo ghi rõ.'],
    ['Kiểm tra hệ thống đo trước', 'Đo lặp một mẫu 10 lần hoặc làm Gage R&R (2 người × 10 mẫu × 2–3 lần).', '%GRR < 10%: tốt; 10–30%: tạm chấp nhận; > 30%: cải thiện phép đo trước khi làm thí nghiệm.'],
    ['Liệt kê yếu tố bằng sơ đồ xương cá', 'Máy – Vật liệu – Phương pháp – Con người – Đo lường – Môi trường. Chia ba nhóm: yếu tố điều khiển, yếu tố giữ cố định (ghi giá trị), yếu tố nhiễu (ghi lại).', 'Không bỏ sót yếu tố cố định trong báo cáo: người khác cần chúng để lặp lại.'],
    ['Chọn mức cho từng yếu tố', 'Yếu tố liên tục: 3 mức để thấy độ cong. Yếu tố rời rạc: 2–3 lựa chọn có sẵn. Dải rộng nhất mà máy, dao và vật liệu cho phép an toàn.', 'Khoảng cách mức phải đủ lớn để hiệu ứng vượt rõ sai số đo.'],
    ['Đánh dấu yếu tố rời rạc', 'Loại dao, bán kính mũi dao tiêu chuẩn, dung dịch trơn nguội… chỉ xử lý ở Taguchi, rồi cố định tại mức tốt nhất.', 'RSM chỉ dùng yếu tố liên tục vì cần nội suy giữa các mức.'],
    ['Chạy thử 2–3 tổ hợp cực trị', 'Thử tổ hợp “nặng nhất” và “nhẹ nhất” để chắc máy chạy được và đo được.', 'Nếu tổ hợp cực trị gây hỏng, thu hẹp dải mức ngay bây giờ.']
  ]],
  ['Giai đoạn 1 · Taguchi sàng lọc', [
    ['Khai báo trong tab Giai đoạn 1', 'Nhập đáp ứng, số lần lặp (≥ 2; danh nghĩa ≥ 3) và các yếu tố. Ứng dụng tự chọn mảng trực giao L4, L8, L9, L16, L18 hoặc L27.', 'Yếu tố 2 mức trong mảng 3 mức được xử lý bằng mức giả (dummy level).'],
    ['Tải CSV mẫu và in phiếu', 'Các dòng đã sắp theo thứ tự chạy ngẫu nhiên (cột ThuTu). Chạy từ trên xuống, không chạy theo số TN.', 'Ngẫu nhiên hoá chống lại xu hướng theo thời gian: mòn dao, nhiệt độ máy, mẻ phôi.'],
    ['Lặp lại đúng nghĩa', 'Mỗi lần lặp là cài đặt lại toàn bộ thí nghiệm. Đo 3 điểm trên cùng một mẫu là đo lặp, hãy lấy trung bình thành một giá trị Y.', 'Lặp đúng nghĩa cho sai số thực của quá trình, làm S/N có ý nghĩa.'],
    ['Ghi sổ thí nghiệm khi chạy', 'Ghi Y ngay sau khi đo, cùng ngày giờ, dao, mẻ phôi, bất thường.', 'Khi kết quả lạ, sổ ghi chép là cách duy nhất để tìm nguyên nhân.'],
    ['Nhập CSV và đọc kết quả', 'Xem đồ thị ảnh hưởng chính S/N, bảng đáp ứng, ANOVA. Yếu tố có p < 0,10 hoặc đóng góp ≥ 10% là quan trọng.', 'Đóng góp của sai số > 15–20% gợi ý thiếu yếu tố hoặc có tương tác.'],
    ['Chạy xác nhận Taguchi', 'Chạy 3 lần tại tổ hợp tối ưu. S/N đo nằm trong khoảng tin cậy dự đoán thì mô hình cộng tính đáng tin.', 'Nếu không nằm trong khoảng: có tương tác mạnh, càng cần RSM.']
  ]],
  ['Giai đoạn 2 · RSM tinh chỉnh', [
    ['Nhận đề xuất từ Taguchi', 'Ứng dụng chọn 2–4 yếu tố liên tục quan trọng nhất, đặt tâm tại mức tối ưu, bước h bằng nửa khoảng mức cũ; các yếu tố khác cố định.', 'Kiểm tra điểm trục ±α còn trong giới hạn máy; sửa tâm và bước nếu cần.'],
    ['Chọn thiết kế', 'CCD xoay khi vượt miền được (α = 1,414 với 2 yếu tố). CCD tâm mặt (α = 1) khi không được vượt giới hạn. Box–Behnken (3–5 yếu tố) khi tránh các góc cực trị.', 'Điểm tâm 3–6: ước lượng sai số thuần và kiểm định thiếu khớp.'],
    ['Tải CSV mẫu RSM, làm tròn theo máy', 'Đặt giá trị thực theo bước chỉnh của máy và ghi lại giá trị đã dùng vào cột giá trị thực.', 'Ứng dụng tự mã hoá lại từ giá trị thực, nên làm tròn không làm sai mô hình.'],
    ['Chạy ngẫu nhiên, đo, nhập CSV', 'Có thể đo nhiều đáp ứng: mỗi cột Y_… là một đáp ứng.', 'Đừng chạy hết điểm tâm liền nhau: chúng phải rải trong suốt quá trình.'],
    ['Kiểm tra chất lượng mô hình', 'p mô hình < 0,05; thiếu khớp p > 0,05; R² dự đoán gần R² hiệu chỉnh (chênh < 0,2); phần dư không có quy luật theo thứ tự chạy.', 'Không đạt: thử rút gọn mô hình, tìm điểm bất thường, hoặc biến đổi đáp ứng (log).'],
    ['Đọc phân tích chính tắc', 'Điểm dừng: cực đại, cực tiểu hay yên ngựa, có nằm trong miền không.', 'Nằm ngoài miền: dùng tối ưu có ràng buộc (ứng dụng làm sẵn) và cân nhắc dời miền ở vòng sau.'],
    ['Đặt mục tiêu cho từng đáp ứng', 'Nhỏ nhất, lớn nhất hoặc đích, với giới hạn chấp nhận. Ứng dụng tối ưu hàm mong muốn D = (d₁·d₂·…)^(1/m).', 'Giới hạn nên lấy từ yêu cầu kỹ thuật (bản vẽ, tiêu chuẩn), không chỉ từ dữ liệu.']
  ]],
  ['Giai đoạn 3 · Xác nhận và báo cáo', [
    ['Chạy 3 thí nghiệm xác nhận', 'Dùng giá trị thực đã làm tròn ở tab Kết quả cuối; nhập kết quả đo vào đó.', 'Chạy ở ngày khác hoặc mẻ phôi khác nếu có thể: kiểm tra tính lặp lại.'],
    ['Kết luận theo khoảng dự đoán 95%', 'Trung bình xác nhận nằm trong khoảng → mô hình hợp lệ. Báo cáo: mảng, ANOVA, phương trình (đơn vị thực), đường mức, điểm tối ưu, xác nhận, % cải thiện.', 'Nằm ngoài khoảng: tìm yếu tố nhiễu bị bỏ sót, rồi làm lại vòng RSM.'],
    ['Lưu trữ đầy đủ', 'CSV thô, sổ thí nghiệm, ảnh mẫu, báo cáo xuất từ ứng dụng.', 'Đủ để một người khác lặp lại thí nghiệm của bạn.']
  ]]
];
function renderGuide() {
  let n = 0;
  $('guideList').innerHTML = GUIDE.map(([title, tasks]) => `<div class="phase"><h3>${esc(title)}</h3>${tasks.map(([b, p, tip]) => {
    n++; const id = 'g' + n;
    return `<div class="task"><input type="checkbox" id="${id}" data-g="${id}" ${S.done[id] ? 'checked' : ''}><label for="${id}" style="color:inherit;font-size:inherit;margin:0"><b>${n}. ${esc(b)}</b><p>${esc(p)}</p><p class="tip">${esc(tip)}</p></label></div>`;
  }).join('')}</div>`).join('');
  const steps = [['Chuẩn bị', 'mục tiêu, đo lường, yếu tố & mức'], ['Taguchi', 'mảng trực giao → S/N, ANOVA → sàng lọc'], ['RSM', 'CCD/BBD → mô hình bậc hai → tối ưu'], ['Xác nhận', '3 lần chạy trong khoảng dự đoán 95%']];
  $('flow').innerHTML = steps.map(([a, b], i) => `<div style="display:grid;grid-template-columns:34px minmax(0,1fr);gap:10px;align-items:start;margin-bottom:${i < 3 ? 6 : 0}px">
    <span class="num" style="text-align:center;font:700 15px 'Red Hat Display',sans-serif;background:${i === 3 ? 'var(--acc)' : 'var(--band)'};color:#fff;border-radius:8px;padding:4px 0">${i}</span>
    <div><b>${a}</b><div class="small mute">${b}</div>${i < 3 ? '<div class="mute" aria-hidden="true">↓</div>' : ''}</div></div>`).join('') +
    '<p class="small mute" style="margin-top:12px">Nếu tối ưu RSM nằm ở biên miền: dời tâm theo hướng cải thiện và lặp lại Giai đoạn 2.</p>';
}

/* ================= TAGUCHI ================= */
function tgDesign() {
  const F = S.tg.factors, levels = F.map(f => f.levels.length);
  if (F.length < 2) return { error: 'Cần ít nhất 2 yếu tố.' };
  const ch = D.chooseArray(levels);
  if (ch.error) return ch;
  const b = D.buildTaguchi(levels, ch.name);
  if (b.error) return b;
  const ord = D.shuffle(b.rows.length, D.rng(S.tg.seed)); // ord[k] = chỉ số TN chạy thứ k
  let runOf = Array(b.rows.length); ord.forEach((ti, k) => { runOf[ti] = k + 1; });
  if (S.tg.runOf && S.tg.runOf.length === b.rows.length) runOf = S.tg.runOf.slice();
  return Object.assign(b, { dummy: ch.dummy, runOf });
}
function renderTgSetup() {
  $('tgResp').value = S.tg.resp; $('tgType').value = S.tg.type; $('tgReps').value = S.tg.reps;
  $('tgFactors').innerHTML = S.tg.factors.map((f, i) => `<tr>
    <td><input data-tf="${i}" data-k="name" value="${esc(f.name)}" placeholder="vd. v (m/ph)" aria-label="Tên yếu tố ${i + 1}"></td>
    <td><select data-tf="${i}" data-k="kind" aria-label="Kiểu"><option value="C"${f.kind === 'C' ? ' selected' : ''}>Liên tục</option><option value="D"${f.kind === 'D' ? ' selected' : ''}>Rời rạc</option></select></td>
    <td><select data-tf="${i}" data-k="nlev" aria-label="Số mức"><option${f.levels.length === 2 ? ' selected' : ''}>2</option><option${f.levels.length === 3 ? ' selected' : ''}>3</option></select></td>
    <td><div class="lv">${f.levels.map((v, j) => `<input data-tf="${i}" data-k="lv" data-j="${j}" value="${esc(v)}" aria-label="Mức ${j + 1}" inputmode="decimal">`).join('')}</div></td>
    <td><button data-tdel="${i}" aria-label="Xoá yếu tố">✕</button></td></tr>`).join('');
  renderTgDesign();
}
function renderTgDesign() {
  const d = tgDesign();
  if (d.error) { $('tgArray').innerHTML = `<span class="err">${esc(d.error)}</span>`; $('tgDesign').innerHTML = ''; return; }
  const n = d.rows.length, r = Math.max(1, +S.tg.reps || 1);
  $('tgArray').innerHTML = `Mảng <b>${d.array}</b> · ${n} thí nghiệm × ${r} lần lặp = <b>${n * r}</b> lần đo · cột ${d.cols.join(', ')}${d.dummy ? ' · có mức giả cho yếu tố 2 mức' : ''}`;
  const F = S.tg.factors, ord = d.rows.map((_, i) => i).sort((a, b) => d.runOf[a] - d.runOf[b]);
  $('tgDesign').innerHTML = `<table><thead><tr><th class="n">Thứ tự chạy</th><th class="n">TN</th>${F.map(f => `<th class="n">${esc(f.name || '?')}</th>`).join('')}${Array.from({ length: r }, (_, j) => `<th class="n">Y${j + 1}</th>`).join('')}</tr></thead><tbody>
    ${ord.map(i => `<tr><td class="n"><b>${d.runOf[i]}</b></td><td class="n">${i + 1}</td>${d.rows[i].map((l, f) => `<td class="n">${esc(F[f].levels[l])}</td>`).join('')}${'<td></td>'.repeat(r)}</tr>`).join('')}</tbody></table>`;
}
function tgTemplate() {
  const d = tgDesign(); if (d.error) { toast(d.error); return null; }
  const F = S.tg.factors, r = Math.max(1, +S.tg.reps || 1);
  const ord = d.rows.map((_, i) => i).sort((a, b) => d.runOf[a] - d.runOf[b]);
  const meta = `#TAGUCHI|array=${d.array}|resp=${clean(S.tg.resp)}|type=${S.tg.type}|kinds=${F.map(f => f.kind).join('')}`;
  return D.toCSV(['TN', 'ThuTu', ...F.map(f => clean(f.name)), ...Array.from({ length: r }, (_, j) => 'Y' + (j + 1))],
    ord.map(i => [i + 1, d.runOf[i], ...d.rows[i].map((l, f) => F[f].levels[l]), ...Array(r).fill('')]), meta);
}
function readTaguchi(text) {
  const P = D.parseCSV(text), H = P.header;
  const yIdx = H.map((h, i) => /^Y\s*\d+$/i.test(h) ? i : -1).filter(i => i >= 0);
  if (!yIdx.length) throw new Error('Không tìm thấy cột Y1, Y2… trong tiêu đề.');
  const tnI = H.findIndex(h => /^TN$/i.test(h)), ordI = H.findIndex(h => /^Thu ?Tu$/i.test(h));
  const fIdx = H.map((h, i) => i).filter(i => !yIdx.includes(i) && i !== tnI && i !== ordI);
  if (fIdx.length < 2) throw new Error('Cần ít nhất 2 cột yếu tố.');
  const rows = P.rows.filter(r => r.some(c => c !== ''));
  const missing = rows.filter(r => !yIdx.some(i => isFinite(D.num(r[i])))).map((r, k) => tnI >= 0 ? r[tnI] : k + 1);
  if (missing.length) throw new Error('Chưa có số đo ở thí nghiệm TN = ' + missing.join(', ') + '.');
  const norm = v => isFinite(D.num(v)) ? String(D.num(v)) : String(v).trim();
  const kinds = (P.meta.kinds || '').split('');
  const factors = fIdx.map((ci, k) => {
    const vals = [...new Set(rows.map(r => norm(r[ci])))];
    const numeric = vals.every(v => isFinite(Number(v)));
    if (numeric) vals.sort((a, b) => a - b);
    if (vals.length < 2) throw new Error('Yếu tố "' + H[ci] + '" chỉ có một mức.');
    const old = S.tg.factors.find(f => f.name === H[ci]);
    return { name: H[ci], levels: vals, kind: kinds[k] === 'D' || kinds[k] === 'C' ? kinds[k] : old ? old.kind : (numeric ? 'C' : 'D') };
  });
  const runs = rows.map(r => ({ lv: fIdx.map((ci, k) => factors[k].levels.indexOf(norm(r[ci]))), ys: yIdx.map(i => D.num(r[i])).filter(isFinite),
    tn: tnI >= 0 ? +r[tnI] : NaN, ord: ordI >= 0 ? +r[ordI] : NaN }));
  runs.sort((a, b) => (a.tn || 0) - (b.tn || 0));
  return { factors, runs, type: ['SB', 'LB', 'NB'].includes(P.meta.type) ? P.meta.type : S.tg.type, resp: P.meta.resp || S.tg.resp, reps: yIdx.length };
}
let TG = null; // kết quả phân tích Taguchi hiện tại
function analyzeTg() {
  TG = null;
  if (!S.tg.csv) { $('tgRes').innerHTML = '<header><span class="num">1.4</span><h2>Kết quả Taguchi</h2></header><p class="mute">Chưa có dữ liệu. Nhập tệp CSV ở bước 1.3 để xem kết quả.</p>'; return; }
  try {
    const data = readTaguchi(S.tg.csv);
    const res = D.analyzeTaguchi(data.factors, data.runs, data.type);
    TG = { data, res, prop: D.proposeRSM(res) };
    // bảng CSV là nguồn chuẩn: đồng bộ phần khai báo và thứ tự chạy
    S.tg.factors = data.factors.map(f => ({ name: f.name, kind: f.kind, levels: f.levels.slice() }));
    S.tg.type = data.type; S.tg.resp = data.resp; S.tg.reps = data.reps;
    const ro = data.runs.map(r => r.ord), n = ro.length;
    S.tg.runOf = data.runs.every((r, i) => r.tn === i + 1) && new Set(ro).size === n && ro.every(v => v >= 1 && v <= n) ? ro : null;
    renderTgSetup();
    $('tgMsg').innerHTML = `<span class="okt">Đã đọc ${data.runs.length} thí nghiệm × ${data.reps} lần lặp.</span>`;
  } catch (e) { $('tgMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; $('tgRes').innerHTML = ''; return; }
  renderTgRes();
}
function renderTgRes() {
  const { data, res, prop } = TG, F = res.factors;
  const optTxt = F.map(f => `<span class="chip">${esc(f.name)} = <b>${esc(f.levels[f.best])}</b></span>`).join('');
  const best = res.sn.indexOf(Math.max(...res.sn));
  const anovaRows = F.map(f => `<tr${f.pooled ? ' class="mute"' : ''}><td>${esc(f.name)}${f.pooled ? ' (gộp vào sai số)' : ''}</td><td class="n">${f.df}</td><td class="n">${fmt(f.SS, 3)}</td><td class="n">${fmt(f.MS, 3)}</td><td class="n">${f.pooled ? '' : fmt(f.F, 2)}</td><td class="n">${f.pooled ? '' : fp(f.p)}</td><td class="n">${fmt(f.pct, 1)}%</td></tr>`).join('');
  const respTable = (key, title, d) => `<h3>${title}</h3><div class="scroll"><table><thead><tr><th>Mức</th>${F.map(f => `<th class="n">${esc(short(f.name))}</th>`).join('')}</tr></thead><tbody>
    ${[0, 1, 2].filter(l => F.some(f => f.levels.length > l)).map(l => `<tr><td>${l + 1}</td>${F.map(f => `<td class="n"${l === f.best ? ' style="color:var(--acc);font-weight:700"' : ''}>${f.levels.length > l ? fmt(f[key][l], d) : ''}</td>`).join('')}</tr>`).join('')}
    <tr><td>Delta</td>${F.map(f => `<td class="n">${fmt(key === 'mSN' ? f.delta : f.deltaMu, d)}</td>`).join('')}</tr>
    <tr><td>Hạng</td>${F.map(f => `<td class="n"><b>${key === 'mSN' ? f.rank : f.rankMu}</b></td>`).join('')}</tr></tbody></table></div>`;
  $('tgRes').innerHTML = `<header><span class="num">1.4</span><h2>Kết quả Taguchi: ${esc(F.filter(f => f.significant).sort((a, b) => b.pct - a.pct).map(f => short(f.name)).join(', ') || 'không có yếu tố nổi trội')} chi phối ${esc(data.resp || 'đáp ứng')}</h2></header>
    <p class="mute small">S/N “${D.SN_NAMES[res.type]}” · ${res.N} thí nghiệm · S/N càng lớn càng tốt.</p>
    <div class="kpis">
      <div class="kpi hot"><span>S/N dự đoán tại tối ưu</span><b>${fmt(res.predSN, 2)} dB</b><span>${isFinite(res.ci) ? '± ' + fmt(res.ci, 2) + ' dB (95%)' : 'không đủ bậc tự do sai số'}</span></div>
      <div class="kpi"><span>${esc(data.resp || 'Đáp ứng')} dự đoán</span><b>${sig(res.predMu, 3)}</b><span>trung bình toàn bộ: ${sig(res.gMu, 3)}</span></div>
      <div class="kpi"><span>Cải thiện so với S/N trung bình</span><b>${fmt(res.predSN - res.gSN, 2)} dB</b><span>tốt nhất đã chạy: TN ${data.runs[best].tn || best + 1}, ${fmt(res.sn[best], 2)} dB</span></div>
      <div class="kpi"><span>Đóng góp của sai số</span><b>${fmt(res.pctErr, 1)}%</b><span>${res.pctErr > 20 ? 'cao: nghi có tương tác/yếu tố bị bỏ sót' : 'chấp nhận được'}</span></div>
    </div>
    <p><b>Tổ hợp tối ưu:</b> ${optTxt}</p>
    <div class="grid2">
      <div><h3>Ảnh hưởng chính lên S/N (dB)</h3><div class="fig" id="meSN"></div><div class="legend"><span><i style="background:var(--acc)"></i>mức tốt nhất</span><span>– – trung bình chung</span></div></div>
      <div><h3>Ảnh hưởng chính lên giá trị trung bình</h3><div class="fig" id="meMu"></div></div>
    </div>
    <div class="grid2"><div>${respTable('mSN', 'Bảng đáp ứng S/N (dB)', 2)}</div><div>${respTable('mMu', 'Bảng đáp ứng giá trị trung bình', 3)}</div></div>
    <div class="grid2">
      <div><h3>ANOVA trên S/N</h3><div class="scroll"><table><thead><tr><th>Nguồn</th><th class="n">df</th><th class="n">SS</th><th class="n">MS</th><th class="n">F</th><th class="n">p</th><th class="n">Đóng góp</th></tr></thead><tbody>${anovaRows}
        <tr><td>Sai số${F.some(f => f.pooled) ? ' (đã gộp)' : ''}</td><td class="n">${res.dfe}</td><td class="n">${fmt(res.SSe, 3)}</td><td class="n">${fmt(res.MSe, 3)}</td><td></td><td></td><td class="n">${fmt(res.pctErr, 1)}%</td></tr>
        <tr><td><b>Tổng</b></td><td class="n">${res.N - 1}</td><td class="n">${fmt(res.SST, 3)}</td><td></td><td></td><td></td><td class="n">100%</td></tr></tbody></table></div>
        <p class="small mute">Khi bậc tự do sai số không đủ, yếu tố có SS nhỏ nhất được gộp vào sai số (pooling) theo Taguchi.</p></div>
      <div><h3>Phần trăm đóng góp</h3><div class="bars">${[...F].sort((a, b) => b.pct - a.pct).map(f => `<div class="b"><span>${esc(f.name)}</span><div class="track"><div class="fill${prop.sel.some(s => s.name === f.name) ? ' in' : ''}" style="width:${Math.max(1, f.pct)}%"></div></div><span class="n" style="text-align:right">${fmt(f.pct, 1)}%</span></div>`).join('')}
        <div class="b"><span>Sai số</span><div class="track"><div class="fill" style="width:${Math.max(1, res.pctErr)}%;background:var(--mute)"></div></div><span style="text-align:right">${fmt(res.pctErr, 1)}%</span></div></div>
        <div class="legend"><span><i style="background:var(--acc)"></i>chuyển sang RSM</span></div></div>
    </div>
    <h3>Quyết định sàng lọc</h3>
    <p>${prop.sel.map(s => `<span class="chip in">${esc(s.name)} → RSM, tâm ${sig(s.center)} ± ${sig(s.half)}</span>`).join('')}${prop.fixed.map(f => `<span class="chip">${esc(f.name)} cố định = ${esc(f.value)}</span>`).join('')}</p>
    ${prop.notes.map(n => `<p class="small" style="color:var(--warn)">${esc(n)}</p>`).join('')}
    <p class="small mute">Khoảng tin cậy cho trung bình 3 lần chạy xác nhận: S/N = ${fmt(res.predSN, 2)} ± ${fmt(res.ciConf, 2)} dB.</p>
    <div class="row no-print"><button class="hot" id="tgToRsm">Dùng đề xuất này cho Giai đoạn 2 →</button></div>
    <details><summary>Số liệu từng thí nghiệm</summary><div class="scroll"><table><thead><tr><th class="n">TN</th>${F.map(f => `<th class="n">${esc(short(f.name))}</th>`).join('')}<th class="n">Trung bình</th><th class="n">Độ lệch chuẩn</th><th class="n">S/N (dB)</th></tr></thead><tbody>
      ${data.runs.map((r, i) => `<tr${i === best ? ' class="best"' : ''}><td class="n">${r.tn || i + 1}</td>${r.lv.map((l, f) => `<td class="n">${esc(F[f].levels[l])}</td>`).join('')}<td class="n">${fmt(res.mu[i], 3)}</td><td class="n">${fmt(res.sd[i], 3)}</td><td class="n">${fmt(res.sn[i], 2)}</td></tr>`).join('')}</tbody></table></div></details>`;
  mainEffects($('meSN'), res, 'mSN', 'S/N (dB)');
  mainEffects($('meMu'), res, 'mMu', data.resp || 'Trung bình');
  $('tgToRsm').onclick = () => {
    S.rsm.factors = prop.sel.map(s => ({ name: s.name, center: sig(s.center), half: sig(s.half) }));
    S.rsm.fixed = prop.fixed.map(f => f.name + ' = ' + f.value).join('; ');
    if (!S.rsm.responses.some(r => r.name)) S.rsm.responses = [{ name: data.resp || 'Đáp ứng', goal: res.type === 'SB' ? 'min' : res.type === 'LB' ? 'max' : 'target', lo: '', hi: '', target: '' }];
    if (prop.sel.length > 2 && S.rsm.design === 'rot') S.rsm.n0 = 6;
    S.rsm.csv = ''; save(); renderRsmSetup(); analyzeRsm(); location.hash = 'rsm'; scrollTo(0, 0);
  };
}

/* ================= RSM ================= */
function rsmDesign() {
  const F = S.rsm.factors, k = F.length;
  if (k < 2 || k > 5) return { error: 'RSM cần 2–5 yếu tố liên tục.' };
  if (F.some(f => !isFinite(D.num(f.center)) || !(D.num(f.half) > 0))) return { error: 'Nhập tâm và bước h > 0 cho mọi yếu tố.' };
  const n0 = Math.max(1, Math.min(12, +S.rsm.n0 || 5));
  let d;
  if (S.rsm.design === 'bbd') { if (k < 3) return { error: 'Box–Behnken cần 3–5 yếu tố.' }; d = D.bbd(k, n0); }
  else d = D.ccd(k, S.rsm.design === 'face' ? 'face' : 'rot', n0);
  const ord = D.shuffle(d.pts.length, D.rng(S.rsm.seed)); d.runOf = Array(d.pts.length); ord.forEach((pi, i) => { d.runOf[pi] = i + 1; });
  if (S.rsm.runOf && S.rsm.runOf.length === d.pts.length) d.runOf = S.rsm.runOf.slice();
  d.c = F.map(f => D.num(f.center)); d.h = F.map(f => D.num(f.half));
  d.real = (j, x) => d.c[j] + d.h[j] * x;
  return d;
}
function renderRsmSetup() {
  const R = S.rsm;
  $('rsmFrom').textContent = TG ? 'Đã điền sẵn từ kết quả sàng lọc Taguchi; bạn có thể sửa.' : 'Nhập trực tiếp nếu bạn bỏ qua Giai đoạn 1.';
  const d0 = rsmDesign(), a = d0.error ? (R.design === 'face' || R.design === 'bbd' ? 1 : Math.pow(R.factors.length === 5 ? 16 : 2 ** R.factors.length, 0.25)) : d0.alpha;
  $('rsmFactors').innerHTML = R.factors.map((f, i) => {
    const c = D.num(f.center), h = D.num(f.half);
    return `<tr><td><input data-rf="${i}" data-k="name" value="${esc(f.name)}" placeholder="vd. f (mm/vg)" aria-label="Tên yếu tố RSM ${i + 1}"></td>
    <td><input data-rf="${i}" data-k="center" value="${esc(f.center)}" inputmode="decimal" aria-label="Tâm" style="text-align:right"></td>
    <td><input data-rf="${i}" data-k="half" value="${esc(f.half)}" inputmode="decimal" aria-label="Bước" style="text-align:right"></td>
    <td class="n" data-range="${i}">${isFinite(c) && h > 0 ? sig(c - a * h) + ' … ' + sig(c + a * h) : ''}</td>
    <td><button data-rdel="${i}" aria-label="Xoá">✕</button></td></tr>`;
  }).join('');
  $('rsmDesign').value = R.design; $('rsmN0').value = R.n0; $('rsmFixed').value = R.fixed; $('rsmReduce').checked = !!R.reduce;
  $('rsmResp').innerHTML = R.responses.map((r, i) => `<tr><td><input data-rr="${i}" data-k="name" value="${esc(r.name)}" placeholder="vd. Ra (µm)" aria-label="Tên đáp ứng"></td>
    <td><select data-rr="${i}" data-k="goal" aria-label="Mục tiêu"><option value="min"${r.goal === 'min' ? ' selected' : ''}>Nhỏ nhất</option><option value="max"${r.goal === 'max' ? ' selected' : ''}>Lớn nhất</option><option value="target"${r.goal === 'target' ? ' selected' : ''}>Đích</option></select></td>
    ${['lo', 'hi', 'target'].map(k => `<td><input data-rr="${i}" data-k="${k}" value="${esc(r[k])}" inputmode="decimal" style="text-align:right" aria-label="${k}"${k === 'target' && r.goal !== 'target' ? ' disabled' : ''}></td>`).join('')}
    <td><button data-rrdel="${i}" aria-label="Xoá">✕</button></td></tr>`).join('');
  renderRsmDesign();
}
function renderRsmDesign() {
  const d = rsmDesign();
  if (d.error) { $('rsmInfo').innerHTML = `<span class="err">${esc(d.error)}</span>`; $('rsmDesignTbl').innerHTML = ''; return; }
  const F = S.rsm.factors, k = F.length, cnt = t => d.pts.filter(p => p.type === t).length;
  $('rsmInfo').innerHTML = `<b>${d.name === 'BBD' ? 'Box–Behnken' : 'CCD'}</b> ${k} yếu tố · <b>${d.pts.length}</b> thí nghiệm (${d.name === 'BBD' ? cnt('Cạnh') + ' điểm cạnh' : cnt('Giai thừa') + ' giai thừa, ' + cnt('Trục') + ' trục'}, ${cnt('Tâm')} tâm) · α = ${fmt(d.alpha, 3)} · mô hình bậc hai có ${D.terms(k).length} hệ số.`;
  const ord = d.pts.map((_, i) => i).sort((a, b) => d.runOf[a] - d.runOf[b]);
  $('rsmDesignTbl').innerHTML = `<table><thead><tr><th class="n">Thứ tự chạy</th><th class="n">TN</th><th>Loại</th>${F.map((f, j) => `<th class="n">x${j + 1}</th>`).join('')}${F.map(f => `<th class="n">${esc(f.name || '?')}</th>`).join('')}</tr></thead><tbody>
    ${ord.map(i => `<tr><td class="n"><b>${d.runOf[i]}</b></td><td class="n">${i + 1}</td><td>${d.pts[i].type}</td>${d.pts[i].x.map(v => `<td class="n">${fmt(v, 3)}</td>`).join('')}${d.pts[i].x.map((v, j) => `<td class="n">${sig(d.real(j, v))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  F.forEach((f, i) => { const el = document.querySelector(`[data-range="${i}"]`); if (el) el.textContent = sig(d.real(i, -d.alpha)) + ' … ' + sig(d.real(i, d.alpha)); });
}
function rsmTemplate() {
  const d = rsmDesign(); if (d.error) { toast(d.error); return null; }
  const F = S.rsm.factors, resp = S.rsm.responses.filter(r => r.name);
  if (!resp.length) { toast('Hãy đặt tên ít nhất một đáp ứng.'); return null; }
  const ord = d.pts.map((_, i) => i).sort((a, b) => d.runOf[a] - d.runOf[b]);
  const meta = `#RSM|design=${d.name}|alpha=${fmt(d.alpha, 4)}|${F.map((f, j) => `f${j + 1}=${clean(f.name)}~${d.c[j]}~${d.h[j]}`).join('|')}|fixed=${clean(S.rsm.fixed).replace(/[;,]/g, ' +')}`;
  return D.toCSV(['TN', 'ThuTu', 'Loai', ...F.map((_, j) => 'x' + (j + 1)), ...F.map(f => clean(f.name)), ...resp.map(r => 'Y_' + clean(r.name))],
    ord.map(i => [i + 1, d.runOf[i], d.pts[i].type, ...d.pts[i].x.map(v => fmt(v, 4)), ...d.pts[i].x.map((v, j) => sig(d.real(j, v))), ...resp.map(() => '')]), meta);
}
function readRsm(text) {
  const P = D.parseCSV(text), H = P.header;
  const yI = H.map((h, i) => /^Y_/i.test(h) ? i : -1).filter(i => i >= 0);
  if (!yI.length) throw new Error('Không tìm thấy cột đáp ứng (tiêu đề bắt đầu bằng Y_).');
  const xI = H.map((h, i) => /^x\d+$/i.test(h) ? i : -1).filter(i => i >= 0);
  const skip = new Set([...yI, ...xI, ...H.map((h, i) => /^(TN|Thu ?Tu|Loai)$/i.test(h) ? i : -1).filter(i => i >= 0)]);
  const rI = H.map((h, i) => i).filter(i => !skip.has(i));
  const k = rI.length || xI.length;
  if (k < 2) throw new Error('Cần ít nhất 2 cột yếu tố.');
  const rows = P.rows.filter(r => r.some(c => c !== ''));
  const names = rI.length ? rI.map(i => H[i]) : xI.map(i => H[i]);
  const c = [], h = [];
  names.forEach((nm, j) => {
    const m = Object.entries(P.meta).find(([key, v]) => /^f\d+$/.test(key) && v.split('~')[0].trim() === nm.trim());
    const old = S.rsm.factors.find(f => f.name === nm);
    if (m) { const p = m[1].split('~'); c[j] = D.num(p[1]); h[j] = D.num(p[2]); }
    else if (old && isFinite(D.num(old.center)) && D.num(old.half) > 0) { c[j] = D.num(old.center); h[j] = D.num(old.half); }
    else if (xI[j] !== undefined && rI.length) { // hồi quy giá trị thực theo mã
      const xs = rows.map(r => D.num(r[xI[j]])), rs = rows.map(r => D.num(r[rI[j]]));
      const mx = D.mean(xs), mr = D.mean(rs), b = xs.reduce((s, x, i) => s + (x - mx) * (rs[i] - mr), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
      c[j] = mr - b * mx; h[j] = b;
    } else { c[j] = 0; h[j] = 1; }
  });
  const X = rows.map((r, n) => names.map((_, j) => {
    const real = rI.length ? D.num(r[rI[j]]) : NaN;
    const v = isFinite(real) ? (real - c[j]) / h[j] : D.num(r[xI[j]]);
    if (!isFinite(v)) throw new Error('Thiếu giá trị yếu tố ở dòng ' + (n + 1) + '.');
    return v;
  }));
  const ordI = H.findIndex(x => /^Thu ?Tu$/i.test(x));
  const order = rows.map((r, n) => ordI >= 0 && isFinite(+r[ordI]) ? +r[ordI] : n + 1);
  const tnI = H.findIndex(x => /^TN$/i.test(x)), N = rows.length;
  let runOf = null;
  if (tnI >= 0) { const t = rows.map(r => +r[tnI]); if (new Set(t).size === N && t.every(v => v >= 1 && v <= N) && new Set(order).size === N) { runOf = Array(N); t.forEach((v, i) => { runOf[v - 1] = order[i]; }); } }
  const resp = yI.map(i => ({ name: H[i].replace(/^Y_/i, ''), y: rows.map(r => D.num(r[i])) }));
  const alpha = Math.max(1, ...X.map(x => Math.max(...x.map(Math.abs))));
  return { names, c, h, X, resp, order, runOf, alpha: +P.meta.alpha || alpha, design: P.meta.design || '', ext: alpha };
}
let RS = null;
function respGoal(name, y) {
  let g = S.rsm.responses.find(r => r.name === name);
  if (!g) { g = { name, goal: 'max', lo: '', hi: '', target: '' }; S.rsm.responses.push(g); }
  const fin = y.filter(isFinite), lo = isFinite(D.num(g.lo)) ? D.num(g.lo) : Math.min(...fin), hi = isFinite(D.num(g.hi)) ? D.num(g.hi) : Math.max(...fin);
  return { goal: g.goal, lo, hi, target: isFinite(D.num(g.target)) ? D.num(g.target) : (lo + hi) / 2 };
}
function analyzeRsm() {
  RS = null;
  if (!S.rsm.csv) { $('rsmRes').innerHTML = '<div class="step"><header><span class="num">2.4</span><h2>Mô hình và tối ưu</h2></header><p class="mute">Chưa có dữ liệu RSM. Tải CSV mẫu ở bước 2.2, đi đo, rồi nhập ở bước 2.3.</p></div>'; renderFinal(); renderFunnel(); return; }
  try {
    const d = readRsm(S.rsm.csv);
    // đồng bộ yếu tố với tệp
    S.rsm.factors = d.names.map((n, j) => ({ name: n, center: sig(d.c[j], 6), half: sig(d.h[j], 6) }));
    S.rsm.runOf = d.runOf;
    renderRsmDesign();
    const sn = d.names.map(short); const uniq = new Set(sn).size === sn.length;
    const names = uniq ? sn : d.names.map((_, j) => 'x' + (j + 1));
    const fits = d.resp.map(r => {
      const keep = r.y.map((v, i) => isFinite(v) ? i : -1).filter(i => i >= 0);
      if (keep.length < D.terms(d.names.length).length + 1) throw new Error(`Đáp ứng "${r.name}" chỉ có ${keep.length} số đo — chưa đủ để khớp mô hình bậc hai.`);
      const X = keep.map(i => d.X[i]), y = keep.map(i => r.y[i]);
      const fit = D.fitRSM(X, y, names, { reduce: S.rsm.reduce });
      return { name: r.name, X, y, order: keep.map(i => d.order[i]), fit, goal: respGoal(r.name, r.y) };
    });
    const R = S.rsm.region === 'alpha' ? d.alpha : 1, k = d.names.length;
    const obj = x => {
      if (fits.length === 1) { const f = fits[0], v = f.fit.predict(x); return f.goal.goal === 'max' ? v : f.goal.goal === 'min' ? -v : -Math.abs(v - f.goal.target); }
      const ds = fits.map(f => D.desir(f.fit.predict(x), f.goal));
      return Math.pow(ds.reduce((a, b) => a * b, 1), 1 / ds.length) + 1e-3 * D.mean(ds);
    };
    const best = D.maximize(obj, k, R);
    const Dval = x => Math.pow(fits.map(f => D.desir(f.fit.predict(x), f.goal)).reduce((a, b) => a * b, 1), 1 / fits.length);
    // làm tròn theo bước chỉnh của máy
    const realOpt = best.x.map((v, j) => d.c[j] + d.h[j] * v);
    const step = d.h.map(h => 10 ** Math.floor(Math.log10(Math.abs(h))) / 10);
    const realRound = realOpt.map((v, j) => Math.round(v / step[j]) * step[j]);
    const xr = realRound.map((v, j) => (v - d.c[j]) / d.h[j]);
    RS = { d, fits, names, best, xr, realOpt, realRound, step, R, Dval };
    $('rsmMsg').innerHTML = `<span class="okt">Đã đọc ${d.X.length} thí nghiệm, ${d.names.length} yếu tố, ${fits.length} đáp ứng.</span>`;
    if (S.rsm.view >= fits.length) S.rsm.view = 0;
  } catch (e) { $('rsmMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; $('rsmRes').innerHTML = ''; renderFinal(); renderFunnel(); return; }
  renderRsmRes(); renderFinal(); renderFunnel();
}
function eqText(terms, b, names, digits = 4) {
  return D.terms(names.length, names).map((t, i) => [t, b[i]]).filter(([, v], i) => i === 0 || Math.abs(v) > 0)
    .map(([t, v], i) => i === 0 ? sig(v, digits) : (v < 0 ? ' − ' : ' + ') + sig(Math.abs(v), digits) + '·' + t.name).join('');
}
function renderRsmRes() {
  const { d, fits, names, best, R } = RS, k = names.length, F = fits[S.rsm.view] || fits[0], f = F.fit;
  const legend = d.names.map((n, j) => `${names[j]} = (${n.replace(/\s*\(.*\)/, '')} − ${sig(d.c[j])}) / ${sig(d.h[j])}`).join('; ');
  const realB = D.toReal(k, D.terms(k), f.full, d.c, d.h);
  const cv = f.canon, xsIn = cv.xs && cv.xs.every(v => Math.abs(v) <= d.alpha + 1e-9);
  const pass = [f.pF < 0.05, !(f.lof.p < 0.05), f.R2adj - f.R2pred < 0.2];
  const tcrit = f.dfE > 0 ? D.tInv(0.05, f.dfE) : NaN;
  const optLine = fits.map(g => { const v = g.fit.predict(best.x); return `<span class="chip">${esc(g.name)} ≈ <b>${sig(v, 4)}</b></span>`; }).join('');
  const cOpts = (fits.length > 1 ? [['D', 'Độ mong muốn D']] : []).concat(fits.map((g, i) => [String(i), g.name]));
  if (!cOpts.some(o => o[0] === String(S.rsm.cview))) S.rsm.cview = cOpts[0][0];
  const pair = S.rsm.pair.map(v => Math.min(v, k - 1)); if (pair[0] === pair[1]) pair[1] = (pair[0] + 1) % k;
  $('rsmRes').innerHTML = `<div class="step">
    <header><span class="num">2.4</span><h2>Mô hình bậc hai cho từng đáp ứng</h2></header>
    <div class="row no-print" role="tablist">${fits.map((g, i) => `<button role="tab" data-view="${i}" class="${i === S.rsm.view ? 'pri' : ''}" aria-selected="${i === S.rsm.view}">${esc(g.name)}</button>`).join('')}</div>
    <div class="kpis">
      <div class="kpi"><span>R²</span><b>${fmt(f.R2, 4)}</b><span>R² hiệu chỉnh ${fmt(f.R2adj, 4)}</span></div>
      <div class="kpi${pass[2] ? '' : ' hot'}"><span>R² dự đoán (PRESS)</span><b>${fmt(f.R2pred, 4)}</b><span>${pass[2] ? 'gần R² hiệu chỉnh: tốt' : 'chênh > 0,2: cẩn thận'}</span></div>
      <div class="kpi"><span>Mô hình: F, p</span><b>${fmt(f.F, 1)}</b><span>p ${fp(f.pF)} ${pass[0] ? '· có ý nghĩa' : '· KHÔNG có ý nghĩa'}</span></div>
      <div class="kpi${pass[1] ? '' : ' hot'}"><span>Thiếu khớp: p</span><b>${fp(f.lof.p)}</b><span>${isFinite(f.lof.p) ? (pass[1] ? 'không đáng kể: tốt' : 'đáng kể: mô hình thiếu') : 'cần điểm tâm lặp lại'}</span></div>
    </div>
    <h3>Phương trình mã hoá</h3><div class="eq">${esc(F.name)} = ${esc(eqText(null, f.full, names))}</div><p class="small mute">${esc(legend)}</p>
    <h3>Phương trình theo đơn vị thực</h3><div class="eq">${esc(F.name)} = ${esc(eqText(null, realB, d.names.map((n, j) => short(n, j)), 5))}</div>
    ${f.removed.length ? `<p class="small">Đã loại khỏi mô hình: ${esc(f.removed.join(', '))}.</p>` : ''}
    <div class="grid2">
      <div><h3>ANOVA</h3><div class="scroll"><table><thead><tr><th>Nguồn</th><th class="n">SS</th><th class="n">df</th><th class="n">MS</th><th class="n">F</th><th class="n">p</th></tr></thead><tbody>
        <tr><td><b>Mô hình</b></td><td class="n">${fmt(f.SSR, 4)}</td><td class="n">${f.dfR}</td><td class="n">${fmt(f.SSR / f.dfR, 4)}</td><td class="n">${fmt(f.F, 2)}</td><td class="n">${fp(f.pF)}</td></tr>
        ${f.groups.map(g => `<tr><td>&nbsp;&nbsp;${g.name}</td><td class="n">${fmt(g.SS, 4)}</td><td class="n">${g.df}</td><td class="n">${fmt(g.SS / g.df, 4)}</td><td class="n">${fmt(g.F, 2)}</td><td class="n">${fp(g.p)}</td></tr>`).join('')}
        <tr><td>Phần dư</td><td class="n">${fmt(f.SSE, 4)}</td><td class="n">${f.dfE}</td><td class="n">${fmt(f.MSE, 4)}</td><td></td><td></td></tr>
        <tr><td>&nbsp;&nbsp;Thiếu khớp</td><td class="n">${fmt(f.lof.SSLOF, 4)}</td><td class="n">${f.lof.dfLOF}</td><td class="n">${fmt(f.lof.SSLOF / f.lof.dfLOF, 4)}</td><td class="n">${fmt(f.lof.F, 2)}</td><td class="n">${fp(f.lof.p)}</td></tr>
        <tr><td>&nbsp;&nbsp;Sai số thuần</td><td class="n">${fmt(f.lof.SSPE, 4)}</td><td class="n">${f.lof.dfPE}</td><td class="n">${fmt(f.lof.SSPE / f.lof.dfPE, 4)}</td><td></td><td></td></tr>
        <tr><td><b>Tổng</b></td><td class="n">${fmt(f.SST, 4)}</td><td class="n">${f.n - 1}</td><td></td><td></td><td></td></tr></tbody></table></div></div>
      <div><h3>Hệ số (đơn vị mã hoá)</h3><div class="scroll"><table><thead><tr><th>Số hạng</th><th class="n">Hệ số</th><th class="n">SE</th><th class="n">t</th><th class="n">p</th></tr></thead><tbody>
        ${f.terms.map((t, i) => `<tr${i > 0 && f.p[i] < 0.05 ? '' : ' class="mute"'}><td>${esc(t.name)}</td><td class="n">${sig(f.beta[i], 4)}</td><td class="n">${sig(f.se[i], 3)}</td><td class="n">${fmt(f.t[i], 2)}</td><td class="n">${fp(f.p[i])}</td></tr>`).join('')}</tbody></table></div>
        <p class="small mute">Số hạng in mờ có p ≥ 0,05. t tới hạn (α = 0,05) = ${fmt(tcrit, 3)}.</p></div>
    </div>
    <h3>Phân tích chính tắc</h3>
    <p>Bề mặt dạng <b>${esc(cv.kind)}</b>; trị riêng: ${cv.values.map(v => fmt(v, 4)).join(', ')}.
    ${cv.xs ? `Điểm dừng (mã): (${cv.xs.map(v => fmt(v, 3)).join(', ')}) = (${cv.xs.map((v, j) => esc(short(d.names[j], j)) + ' ' + sig(d.c[j] + d.h[j] * v, 4)).join(', ')}), ŷ = ${sig(f.predict(cv.xs), 4)} — <b>${xsIn ? 'nằm trong miền thí nghiệm' : 'nằm NGOÀI miền thí nghiệm: dùng tối ưu có ràng buộc bên dưới, cân nhắc dời miền ở vòng sau'}</b>.` : 'Không có điểm dừng duy nhất.'}</p>
    <div class="grid2">
      <div><h3>Dự đoán so với thực đo</h3><div class="fig" id="pva"></div></div>
      <div><h3>Phần dư theo thứ tự chạy</h3><div class="fig" id="rvo"></div><p class="small mute">Đường đỏ: ±2·√MSE. Điểm vượt ra là nghi ngờ bất thường.</p></div>
    </div></div>
    <div class="step">
      <header><span class="num">2.5</span><h2>Tối ưu và đồ thị đường mức</h2></header>
      <div class="row no-print">
        <div><label for="cView">Bề mặt hiển thị</label><select id="cView">${cOpts.map(([v, t]) => `<option value="${v}"${String(S.rsm.cview) === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        ${k > 2 ? `<div><label for="pairI">Trục ngang</label><select id="pairI">${d.names.map((n, j) => `<option value="${j}"${pair[0] === j ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div><label for="pairJ">Trục đứng</label><select id="pairJ">${d.names.map((n, j) => `<option value="${j}"${pair[1] === j ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>` : ''}
        <div><label for="region">Miền tìm tối ưu</label><select id="region"><option value="cube"${S.rsm.region !== 'alpha' ? ' selected' : ''}>Trong khối ±1 (an toàn)</option><option value="alpha"${S.rsm.region === 'alpha' ? ' selected' : ''}>Đến ±α = ${fmt(d.alpha, 3)}</option></select></div>
      </div>
      <div class="grid2">
        <div><div class="fig tall" id="cont"></div><div id="cbar"></div><div class="legend"><span><i style="background:#e0115f"></i>tối ưu</span><span><i style="background:#fff;border:1.5px solid #0b1f4b"></i>điểm thí nghiệm</span><span>× điểm dừng</span>${k > 2 ? '<span>Yếu tố khác giữ tại giá trị tối ưu</span>' : ''}</div></div>
        <div>
          <div class="kpis" style="margin-top:0"><div class="kpi hot"><span>${fits.length > 1 ? 'Độ mong muốn chung D' : 'Giá trị tối ưu dự đoán'}</span><b>${fits.length > 1 ? fmt(RS.Dval(best.x), 3) : sig(fits[0].fit.predict(best.x), 4)}</b><span>miền ${R === 1 ? '±1' : '±' + fmt(R, 3)}</span></div></div>
          <p>${optLine}</p>
          <div class="scroll"><table><thead><tr><th>Yếu tố</th><th class="n">Mã</th><th class="n">Giá trị tối ưu</th><th class="n">Làm tròn để chạy</th></tr></thead><tbody>
            ${d.names.map((n, j) => `<tr><td>${esc(n)}</td><td class="n">${fmt(best.x[j], 3)}</td><td class="n">${sig(RS.realOpt[j], 5)}</td><td class="n"><b>${sig(RS.realRound[j], 6)}</b></td></tr>`).join('')}</tbody></table></div>
          ${fits.length > 1 ? `<div class="scroll"><table><thead><tr><th>Đáp ứng</th><th>Mục tiêu</th><th class="n">ŷ</th><th class="n">d</th></tr></thead><tbody>${fits.map(g => { const v = g.fit.predict(best.x); return `<tr><td>${esc(g.name)}</td><td>${{ min: 'Nhỏ nhất', max: 'Lớn nhất', target: 'Đích ' + sig(g.goal.target) }[g.goal.goal]} (${sig(g.goal.lo)} … ${sig(g.goal.hi)})</td><td class="n">${sig(v, 4)}</td><td class="n">${fmt(D.desir(v, g.goal), 3)}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
          <p class="small mute">Đổi mục tiêu và giới hạn ở bước 2.1; kết quả cập nhật ngay. Xem dự đoán khoảng 95% và nhập kết quả xác nhận ở tab Kết quả cuối.</p>
          <div class="row no-print"><a class="btn hot" href="#ket-qua" style="color:#fff;background:var(--acc);border-color:var(--acc)">Sang Kết quả cuối →</a></div>
        </div>
      </div>
    </div>`;
  scatter($('pva'), F.y, f.yhat, { diag: true, xl: 'Thực đo', yl: 'Dự đoán' });
  scatter($('rvo'), F.order, f.resid, { zero: true, band: 2 * Math.sqrt(f.MSE), xl: 'Thứ tự chạy', yl: 'Phần dư' });
  const cvw = S.rsm.cview, g = cvw === 'D' ? null : fits[+cvw];
  contour($('cont'), { fn: g ? g.fit.predict : RS.Dval, i: pair[0], j: pair[1], base: best.x, ext: Math.max(1, d.ext), pts: d.X, opt: best.x,
    xs: g ? g.fit.canon.xs : null, names: d.names, real: d.real || ((j, x) => d.c[j] + d.h[j] * x), bar: $('cbar'), title: g ? g.name : 'D' });
  document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => { S.rsm.view = +b.dataset.view; save(); renderRsmRes(); }; });
  $('cView').onchange = e => { S.rsm.cview = e.target.value; save(); renderRsmRes(); };
  $('region').onchange = e => { S.rsm.region = e.target.value; save(); analyzeRsm(); };
  if (k > 2) { $('pairI').onchange = e => { S.rsm.pair[0] = +e.target.value; save(); renderRsmRes(); }; $('pairJ').onchange = e => { S.rsm.pair[1] = +e.target.value; save(); renderRsmRes(); }; }
}

/* ================= KẾT QUẢ CUỐI ================= */
function confStats() {
  return RS.fits.map(g => {
    const vals = String(S.conf[g.name] || '').split(/[\s;,]+/).map(v => D.num(v)).filter(isFinite);
    const r = Math.max(1, vals.length || 3), f = g.fit, x = RS.xr;
    const yhat = f.predict(x), se = f.seFit(x), t = f.dfE > 0 ? D.tInv(0.05, f.dfE) : NaN;
    const half = t * Math.sqrt(f.MSE / r + se * se);
    const m = vals.length ? D.mean(vals) : NaN;
    return { g, vals, r, yhat, half, m, inside: vals.length ? Math.abs(m - yhat) <= half : null, err: vals.length ? 100 * (m - yhat) / yhat : NaN };
  });
}
function reportMd() {
  const L = [];
  L.push('# Báo cáo tối ưu hoá Taguchi → RSM', '');
  if (TG) {
    const { data, res, prop } = TG;
    L.push('## Giai đoạn 1 · Taguchi sàng lọc', `- Đáp ứng: ${data.resp} (S/N ${D.SN_NAMES[res.type]}), ${res.N} thí nghiệm × ${data.reps} lần lặp.`);
    res.factors.forEach(f => L.push(`- ${f.name}: đóng góp ${fmt(f.pct, 1)}%, ${f.pooled ? 'gộp vào sai số' : 'p = ' + fp(f.p)}, mức tốt nhất ${f.levels[f.best]}.`));
    L.push(`- S/N dự đoán tại tối ưu: ${fmt(res.predSN, 2)} ± ${fmt(res.ci, 2)} dB.`, `- Chuyển sang RSM: ${prop.sel.map(s => s.name).join(', ')}; cố định: ${prop.fixed.map(f => f.name + ' = ' + f.value).join(', ')}.`, '');
  }
  if (RS) {
    const { d, fits, names } = RS;
    L.push('## Giai đoạn 2 · RSM tinh chỉnh', `- Thiết kế: ${d.design || 'RSM'} ${d.names.length} yếu tố, ${d.X.length} thí nghiệm, α = ${fmt(d.alpha, 3)}. Cố định: ${S.rsm.fixed || '—'}.`);
    fits.forEach(g => {
      const f = g.fit;
      L.push(`- ${g.name}: R² = ${fmt(f.R2, 4)}, R²hc = ${fmt(f.R2adj, 4)}, R²dđ = ${fmt(f.R2pred, 4)}, p mô hình ${fp(f.pF)}, p thiếu khớp ${fp(f.lof.p)}.`);
      L.push(`  - Phương trình thực: ${g.name} = ${eqText(null, D.toReal(d.names.length, D.terms(d.names.length), f.full, d.c, d.h), d.names.map((n, j) => short(n, j)), 5)}`);
    });
    L.push('', '## Điểm vận hành tối ưu');
    d.names.forEach((n, j) => L.push(`- ${n} = ${sig(RS.realRound[j], 6)}`));
    if (S.rsm.fixed) L.push(`- Cố định: ${S.rsm.fixed}`);
    L.push('', '## Dự đoán và xác nhận');
    confStats().forEach(c => L.push(`- ${c.g.name}: dự đoán ${sig(c.yhat, 4)} (khoảng 95% cho TB ${c.r} lần: ${sig(c.yhat - c.half, 4)} … ${sig(c.yhat + c.half, 4)})` +
      (c.vals.length ? `; xác nhận TB = ${sig(c.m, 4)} → ${c.inside ? 'ĐẠT' : 'KHÔNG ĐẠT'} (sai lệch ${fmt(c.err, 1)}%)` : '; chưa có số liệu xác nhận')));
  }
  return L.join('\n') + '\n';
}
function renderFinal() {
  const el = $('final');
  if (!RS) { el.innerHTML = '<div class="step"><h2>Kết quả cuối</h2><p class="mute">Hoàn thành Giai đoạn 2 (nhập dữ liệu RSM) để có điểm tối ưu, dự đoán và phần xác nhận.</p></div>'; return; }
  const { d, fits } = RS, C = confStats();
  const head = d.names.map((n, j) => `${short(n, j)} = ${sig(RS.realRound[j], 6)}`).join(', ');
  const tgResp = TG ? TG.data.resp : null, tgC = C.find(c => c.g.name === tgResp);
  el.innerHTML = `<div class="step">
    <h2 style="font-size:clamp(26px,3.4vw,38px)">Chạy tại ${esc(head)}</h2>
    <p>${C.map(c => `${esc(c.g.name)} dự đoán <b>${sig(c.yhat, 4)}</b>`).join(' · ')}${S.rsm.fixed ? ` · cố định ${esc(S.rsm.fixed)}` : ''}.</p>
    <div class="kpis">
      ${d.names.map((n, j) => `<div class="kpi hot"><span>${esc(n)}</span><b>${sig(RS.realRound[j], 6)}</b><span>tối ưu chưa làm tròn ${sig(RS.realOpt[j], 5)}</span></div>`).join('')}
      ${TG ? `<div class="kpi"><span>Sàng lọc Taguchi</span><b>${TG.res.factors.length} → ${d.names.length}</b><span>yếu tố đưa vào RSM</span></div>` : ''}
      <div class="kpi"><span>Tổng số lần chạy</span><b>${(TG ? TG.res.N * TG.data.reps : 0) + d.X.length}</b><span>${TG ? TG.res.N + '×' + TG.data.reps + ' Taguchi + ' : ''}${d.X.length} RSM</span></div>
    </div>
    <h3>Xác nhận tại điểm tối ưu (giá trị đã làm tròn)</h3>
    <p class="small mute">Chạy 3 lần, nhập kết quả cách nhau bởi dấu phẩy hoặc khoảng trắng. Kết luận: trung bình nằm trong khoảng dự đoán 95% thì mô hình hợp lệ.${S.sample ? ' Số liệu xác nhận đang điền là mẫu minh hoạ.' : ''}</p>
    <div class="scroll"><table><thead><tr><th>Đáp ứng</th><th class="n">Dự đoán</th><th class="n">Khoảng 95% (TB)</th><th style="min-width:12em">Kết quả xác nhận</th><th class="n">TB đo</th><th class="n">Sai lệch</th><th>Kết luận</th></tr></thead><tbody>
      ${C.map((c, i) => `<tr><td>${esc(c.g.name)}</td><td class="n">${sig(c.yhat, 4)}</td><td class="n">${sig(c.yhat - c.half, 4)} … ${sig(c.yhat + c.half, 4)}</td>
        <td><input data-conf="${i}" value="${esc(S.conf[c.g.name] || '')}" placeholder="vd. 0.85, 0.82, 0.88" inputmode="decimal" aria-label="Kết quả xác nhận ${esc(c.g.name)}"></td>
        <td class="n" data-cm="${i}">${c.vals.length ? sig(c.m, 4) : ''}</td><td class="n" data-ce="${i}">${c.vals.length ? fmt(c.err, 1) + '%' : ''}</td>
        <td data-cv="${i}">${c.inside === null ? '<span class="chip">chờ số liệu</span>' : c.inside ? '<span class="chip ok">Đạt</span>' : '<span class="chip bad">Không đạt</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${tgC && TG && tgC.vals.length ? `<p>So với dự đoán của Taguchi cho ${esc(tgResp)} (${sig(TG.res.predMu, 3)}), kết quả xác nhận sau RSM là <b>${sig(tgC.m, 3)}</b> (${fmt(100 * (tgC.m - TG.res.predMu) / TG.res.predMu, 1)}%), trong khi vẫn đạt mục tiêu của các đáp ứng khác.</p>` : ''}
    <h3>Tóm tắt toàn bộ</h3>
    <div class="grid2">
      <div><b>Giai đoạn 1 · Taguchi</b>${TG ? `<p class="small">${TG.res.N} thí nghiệm, S/N ${D.SN_NAMES[TG.res.type].toLowerCase()}. Đóng góp: ${TG.res.factors.map(f => esc(short(f.name)) + ' ' + fmt(f.pct, 1) + '%').join(', ')}. Tối ưu: ${TG.res.factors.map(f => esc(short(f.name)) + ' = ' + esc(f.levels[f.best])).join(', ')}.</p>` : '<p class="small mute">Đã bỏ qua.</p>'}</div>
      <div><b>Giai đoạn 2 · RSM</b><p class="small">${esc(d.design || 'RSM')} ${d.names.length} yếu tố, ${d.X.length} thí nghiệm. ${fits.map(g => esc(g.name) + ': R² ' + fmt(g.fit.R2, 3) + ', R²dđ ' + fmt(g.fit.R2pred, 3) + ', thiếu khớp p ' + fp(g.fit.lof.p)).join('; ')}.</p></div>
    </div>
    <h3>Báo cáo</h3>
    <textarea id="report" readonly style="min-height:220px"></textarea>
    <div class="row no-print"><button class="pri" id="repCopy">Sao chép báo cáo</button><button id="repDl">Tải báo cáo (.md)</button><button id="repPrint">In trang kết quả</button><button id="resDl">Tải bảng dự đoán (.csv)</button></div>
  </div>`;
  $('report').value = reportMd();
  $('repCopy').onclick = () => copy(reportMd());
  $('repDl').onclick = () => download('bao_cao_taguchi_rsm.md', reportMd(), 'text/markdown');
  $('repPrint').onclick = () => { try { window.print(); } catch (e) { toast('Không in được trong khung này.'); } };
  $('resDl').onclick = () => download('du_doan_toi_uu.csv', D.toCSV(['Dap ung', 'Du doan', 'PI95 duoi', 'PI95 tren', 'TB xac nhan', 'Ket luan'],
    confStats().map(c => [c.g.name, sig(c.yhat, 5), sig(c.yhat - c.half, 5), sig(c.yhat + c.half, 5), c.vals.length ? sig(c.m, 5) : '', c.inside === null ? '' : c.inside ? 'Dat' : 'Khong dat'])));
}

/* ---------- Phễu ở đầu trang ---------- */
function renderFunnel() {
  const el = $('funnel');
  const cols = [
    { t: TG ? `Taguchi ${TG.res.N} TN` : 'Taguchi', items: TG ? TG.res.factors.map(f => [short(f.name), TG.prop.sel.some(s => s.name === f.name)]) : S.tg.factors.map(f => [short(f.name || '?'), false]) },
    { t: RS ? `RSM ${RS.d.X.length} TN` : 'RSM', items: (RS ? RS.d.names : S.rsm.factors.map(f => f.name)).map(n => [short(n || '?'), true]) },
    { t: 'Tối ưu', items: RS ? RS.d.names.map((n, j) => [short(n, j) + ' ' + sig(RS.realRound[j], 4), true]) : [['—', false]] }
  ];
  figure(el, (W, H) => {
    const narrow = W < 420, gap = narrow ? 18 : 34, cw = (W - 2 * gap) / 3, hs = [H - 8, H * 0.66, H * 0.42];
    let s = '';
    cols.forEach((c, i) => {
      const x = i * (cw + gap), h = hs[i], y = (H - h) / 2;
      if (i < 2) { const x2 = x + cw, x3 = x2 + gap, h2 = hs[i + 1], y2 = (H - h2) / 2; s += `<path d="M${x2} ${y} L${x3} ${y2} L${x3} ${y2 + h2} L${x2} ${y + h} Z" fill="#16306a"/>`; }
      s += `<rect x="${x}" y="${y}" width="${cw}" height="${h}" rx="10" fill="${i === 2 ? '#e0115f' : i === 1 ? '#1f3f8a' : '#132a5e'}"/>`;
      s += `<text x="${x + 10}" y="${y + 20}" style="fill:#fff;font-weight:700">${esc(c.t)}</text>`;
      const lh = 18, maxN = Math.max(1, Math.floor((h - 34) / lh));
      c.items.slice(0, maxN).forEach(([nm, on], k) => {
        s += `<text x="${x + 10}" y="${y + 40 + k * lh}" style="fill:${i === 0 && on ? '#ff8fb8' : i === 0 ? '#9fb2dd' : '#fff'};${on && i === 0 ? 'font-weight:700' : ''}">${esc(String(nm).slice(0, Math.max(3, Math.floor((cw - 16) / 7.5))))}</text>`;
      });
      if (c.items.length > maxN) s += `<text x="${x + cw - 10}" y="${y + h - 8}" text-anchor="end" style="fill:#9fb2dd">+${c.items.length - maxN}</text>`;
    });
    return s;
  });
}

/* ---------- Điều hướng ---------- */
const VIEWS = ['huong-dan', 'taguchi', 'rsm', 'ket-qua'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'taguchi';
  VIEWS.forEach(n => $('v-' + n).classList.toggle('on', n === v));
  document.querySelectorAll('nav.tabs a').forEach(a => { if (a.getAttribute('href') === '#' + v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  window.dispatchEvent(new Event('resize'));
}

/* ---------- Sự kiện ---------- */
function loadFile(file, cb) { const r = new FileReader(); r.onload = () => cb(String(r.result)); r.onerror = () => toast('Không đọc được tệp.'); r.readAsText(file, 'utf-8'); }
function bindDrop(zone, input, cb) {
  input.onchange = () => { if (input.files[0]) loadFile(input.files[0], cb); input.value = ''; };
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) loadFile(f, cb); });
}
function setTgCsv(text) {
  try { const d = readTaguchi(text); S.tg.factors = d.factors.map(f => ({ name: f.name, kind: f.kind, levels: f.levels })); S.tg.type = d.type; S.tg.resp = d.resp; S.tg.reps = d.reps; }
  catch (e) { $('tgMsg').innerHTML = `<span class="err">${esc(e.message)}</span>`; return; }
  S.tg.csv = text; S.sample = false; $('sampleNote').hidden = true; save(); renderTgSetup(); analyzeTg(); renderFunnel(); toast('Đã phân tích dữ liệu Taguchi');
}
function setRsmCsv(text) {
  S.rsm.csv = text; S.sample = false; $('sampleNote').hidden = true; analyzeRsm(); save(); renderRsmSetup();
  if (RS) toast('Đã khớp mô hình RSM');
}
function refreshAll() {
  observers.splice(0).forEach(o => o.disconnect());
  $('sampleNote').hidden = !S.sample;
  renderGuide(); renderTgSetup(); analyzeTg(); renderRsmSetup(); analyzeRsm(); renderFunnel(); route();
}

$('guideList').addEventListener('change', e => { const g = e.target.dataset.g; if (g) { S.done[g] = e.target.checked; save(); } });
$('tgResp').oninput = e => { S.tg.resp = e.target.value; save(); };
$('tgType').onchange = e => { S.tg.type = e.target.value; save(); if (S.tg.csv) analyzeTg(); };
$('tgReps').oninput = e => { S.tg.reps = Math.max(1, Math.min(10, +e.target.value || 1)); save(); renderTgDesign(); };
$('tgFactors').addEventListener('input', e => {
  const t = e.target, i = +t.dataset.tf; if (isNaN(i)) return;
  const f = S.tg.factors[i], k = t.dataset.k;
  if (k === 'name') f.name = t.value; else if (k === 'kind') f.kind = t.value; else if (k === 'lv') f.levels[+t.dataset.j] = t.value;
  else if (k === 'nlev') { const n = +t.value; f.levels = f.levels.slice(0, n); while (f.levels.length < n) f.levels.push(''); save(); renderTgSetup(); renderFunnel(); return; }
  save(); renderTgDesign();
});
$('tgFactors').addEventListener('change', e => { if (e.target.dataset.k === 'kind' || e.target.dataset.k === 'name') renderFunnel(); });
$('tgFactors').addEventListener('click', e => { const i = e.target.dataset.tdel; if (i !== undefined) { S.tg.factors.splice(+i, 1); save(); renderTgSetup(); renderFunnel(); } });
$('tgAdd').onclick = () => { S.tg.runOf = null; S.tg.factors.push({ name: '', kind: 'C', levels: ['', '', ''] }); save(); renderTgSetup(); };
$('tgShuffle').onclick = () => { S.tg.runOf = null; S.tg.seed = Math.floor(Math.random() * 1e6); save(); renderTgDesign(); toast('Đã tạo thứ tự chạy ngẫu nhiên mới'); };
$('tgDl').onclick = () => { const c = tgTemplate(); if (c) download('taguchi_mau.csv', c); };
$('tgCopy').onclick = () => { const c = tgTemplate(); if (c) copy(c); };
bindDrop($('tgDrop'), $('tgFile'), setTgCsv);
$('tgPasteGo').onclick = () => setTgCsv($('tgPaste').value);

$('rsmFactors').addEventListener('input', e => {
  const t = e.target, i = +t.dataset.rf; if (isNaN(i)) return;
  S.rsm.factors[i][t.dataset.k] = t.value; save(); renderRsmDesign();
});
$('rsmFactors').addEventListener('click', e => { const i = e.target.dataset.rdel; if (i !== undefined) { S.rsm.factors.splice(+i, 1); save(); renderRsmSetup(); renderFunnel(); } });
$('rsmAdd').onclick = () => { S.rsm.factors.push({ name: '', center: '', half: '' }); save(); renderRsmSetup(); };
$('rsmDesign').onchange = e => { S.rsm.runOf = null; S.rsm.design = e.target.value; save(); renderRsmSetup(); };
$('rsmN0').oninput = e => { S.rsm.runOf = null; S.rsm.n0 = Math.max(1, Math.min(12, +e.target.value || 1)); save(); renderRsmDesign(); };
$('rsmFixed').oninput = e => { S.rsm.fixed = e.target.value; save(); };
$('rsmFixed').onchange = () => { if (RS) renderFinal(); };
$('rsmReduce').onchange = e => { S.rsm.reduce = e.target.checked; save(); analyzeRsm(); };
$('rsmResp').addEventListener('change', e => {
  const t = e.target, i = +t.dataset.rr; if (isNaN(i)) return;
  S.rsm.responses[i][t.dataset.k] = t.value; save();
  if (t.dataset.k === 'goal') renderRsmSetup();
  if (S.rsm.csv) analyzeRsm();
});
$('rsmResp').addEventListener('click', e => { const i = e.target.dataset.rrdel; if (i !== undefined && S.rsm.responses.length > 1) { S.rsm.responses.splice(+i, 1); save(); renderRsmSetup(); if (S.rsm.csv) analyzeRsm(); } });
$('rsmAddResp').onclick = () => { S.rsm.responses.push({ name: '', goal: 'max', lo: '', hi: '', target: '' }); save(); renderRsmSetup(); };
$('rsmShuffle').onclick = () => { S.rsm.runOf = null; S.rsm.seed = Math.floor(Math.random() * 1e6); save(); renderRsmDesign(); toast('Đã tạo thứ tự chạy ngẫu nhiên mới'); };
$('rsmDl').onclick = () => { const c = rsmTemplate(); if (c) download('rsm_mau.csv', c); };
$('rsmCopy').onclick = () => { const c = rsmTemplate(); if (c) copy(c); };
bindDrop($('rsmDrop'), $('rsmFile'), setRsmCsv);
$('rsmPasteGo').onclick = () => setRsmCsv($('rsmPaste').value);

$('final').addEventListener('input', e => {
  const i = e.target.dataset.conf; if (i === undefined || !RS) return;
  S.conf[RS.fits[+i].name] = e.target.value; save();
  const c = confStats()[+i];
  document.querySelector(`[data-cm="${i}"]`).textContent = c.vals.length ? sig(c.m, 4) : '';
  document.querySelector(`[data-ce="${i}"]`).textContent = c.vals.length ? fmt(c.err, 1) + '%' : '';
  document.querySelector(`[data-cv="${i}"]`).innerHTML = c.inside === null ? '<span class="chip">chờ số liệu</span>' : c.inside ? '<span class="chip ok">Đạt</span>' : '<span class="chip bad">Không đạt</span>';
  $('report').value = reportMd();
});
$('final').addEventListener('change', e => { if (e.target.dataset.conf !== undefined) renderFinal(); });
$('btnNew').onclick = () => { S = blank(); TG = RS = null; save(); refreshAll(); location.hash = 'huong-dan'; toast('Dự án mới: bắt đầu từ Hướng dẫn'); };
$('btnSample').onclick = () => { S = sample(); save(); refreshAll(); toast('Đã nạp dữ liệu mẫu'); };
window.addEventListener('hashchange', route);

refreshAll();
}
