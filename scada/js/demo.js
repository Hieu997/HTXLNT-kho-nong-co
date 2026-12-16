/* =====================================================================
   Dữ liệu demo: giả lập 35 ngày số liệu 5 phút/lần + số liệu sống mỗi 5 giây.
   Có cài sẵn vài sự cố để thấy cảnh báo: DO thấp, TSS vượt khi rửa lọc,
   màu vượt 1 buổi chiều, clo dư thấp, pH tụt.
   Xả theo phao LS3 bể khử trùng: nước dâng 1,2 m³ thì bơm cột lọc chạy, rút cạn thì dừng;
   số đo đầu ra chỉ hợp lệ khi bơm đã chạy ≥ 3 phút (giống D431 trong PLC).
   Khi chạy thật (nguồn Firebase) file này không được dùng.
   ===================================================================== */
window.DEMO = (() => {
  const STEP = 5 * 60 * 1000, DAYS = 35;
  /* bộ số ngẫu nhiên có hạt giống: mỗi lần mở trang ra cùng 1 bộ dữ liệu */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const R = rng(20261216);
  const g = () => (R() + R() + R() - 1.5) / 1.5;          /* gần phân phối chuẩn, -1…1 */
  const hourOf = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
  const day0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

  /* tải ô nhiễm theo giờ sản xuất: cao 8h–17h, thấp ban đêm */
  const load = h => Math.max(0, Math.sin((h - 6) / 12 * Math.PI)) * (h >= 6 && h <= 18 ? 1 : 0.15);

  /* sự cố cài sẵn: [ngày lùi, giờ bắt đầu, số giờ, hàm tác động] */
  const EV = [
    { d: 6, h: 1, len: 5, f: (v, p) => { v.do = 0.5 + 0.3 * p; } },                       /* máy thổi khí trục trặc */
    { d: 6, h: 4, len: 9, f: (v, p) => { v.nh4 += 9 * Math.sin(p * Math.PI); } },          /* amoni tăng theo sau */
    { d: 3, h: 13, len: 3.5, f: (v, p) => { v.cod += 55 * Math.sin(p * Math.PI); v.tss += 62 * Math.sin(p * Math.PI); } },
    { d: 8, h: 13.5, len: 2.5, f: (v, p) => { v.color += 95 * Math.sin(p * Math.PI); } },        /* xưởng xả nước có màu */
    { d: 10, h: 9, len: 1.5, f: (v, p) => { v.tss += 70 * Math.sin(p * Math.PI); } },      /* rửa ngược cột lọc */
    { d: 1, h: 15, len: 2, f: (v, p) => { v.cl = 0.12 + 0.1 * p; } },                      /* hết hóa chất khử trùng */
    { d: 18, h: 10, len: 2, f: (v, p) => { v.ph_out -= 1.6 * Math.sin(p * Math.PI); v.ph_eq -= 2.6 * Math.sin(p * Math.PI); } }
  ];

  /* trạng thái trôi chậm */
  const st = { ph: 7.25, pheq: 7.7, temp: 28, orp: -140, cl: 0.85, lv: 2.0, col: 38, hold: null, tk: 0.6, run: false, rs: 0, step: -1 };
  const QP = 4.5;   /* lưu lượng 1 bơm cột lọc khi chạy, m³/h */
  /* mức sản xuất từng ngày: dao động 80–115%, Chủ nhật chỉ khoảng 55% */
  const dayF = t => { const d = new Date(t), n = Math.floor(new Date(t).setHours(0, 0, 0, 0) / 864e5); const r = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1; return d.getDay() === 0 ? 0.5 + 0.1 * r : 0.8 + 0.35 * r; };
  function point(t) {
    const h = hourOf(t), F = dayF(t), L = load(h) * F, dd = Math.floor((day0() - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
    st.ph += (7.25 - st.ph) * 0.02 + g() * 0.02;
    st.pheq += (7.7 - st.pheq) * 0.03 + g() * 0.05;
    st.orp += (-140 - st.orp) * 0.04 + g() * 6;
    st.cl += (0.85 - st.cl) * 0.05 + g() * 0.03;
    const qin = Math.max(0.3, 0.9 + 3.2 * L + g() * 0.2);                 /* nước vào, m³/h: khoảng 45–55 m³/ngày */
    /* bể khử trùng + phao LS3: chỉ tính lại khi sang bước 5 phút mới */
    const sNo = Math.floor(t / STEP);
    if (sNo !== st.step) {
      st.step = sNo;
      st.tk += qin * 5 / 60 - (st.run ? QP * 5 / 60 : 0);
      if (st.run) st.rs++;
      if (st.run && st.tk <= 0.3) { st.run = false; st.rs = 0; }
      else if (!st.run && st.tk >= 1.5) { st.run = true; st.rs = 0; }
      st.tk = Math.max(0, st.tk);
    }
    const run = st.run, xa = run && st.rs >= 1 ? 1 : 0;
    const q = run ? QP + g() * 0.15 : 0;
    st.col += (38 - st.col) * 0.03 + g() * 0.8;
    st.lv += (qin > 1.6 ? -0.006 : 0.01) * (1 + g() * 0.3);
    st.lv = Math.min(3.3, Math.max(0.8, st.lv));
    const v = {
      ph_out: st.ph + L * 0.15,
      temp_out: 26.5 + 2.2 * Math.sin((h - 9) / 24 * 2 * Math.PI) + g() * 0.2 + (dd % 7) * 0.15,
      cod: 38 + 24 * L + g() * 4,
      tss: 18 + 12 * L + g() * 3,
      nh4: 1.8 + 1.6 * L + g() * 0.25,
      q_out: q,
      cl: st.cl - 0.25 * L,
      color: st.col + 18 * L + g() * 1.5,
      do: 2.6 - 0.9 * L + g() * 0.15,
      ph_eq: st.pheq + 0.3 * L,
      orp: st.orp + 25 * L,
      lv_eq: st.lv
    };
    for (const e of EV) {
      const s = day0() - e.d * 864e5 + e.h * 36e5, p = (t - s) / (e.len * 36e5);
      if (p >= 0 && p <= 1) e.f(v, p);
    }
    v.do = Math.max(0.2, v.do); v.cl = Math.max(0.05, v.cl); v.nh4 = Math.max(0.2, v.nh4); v.cod = Math.max(5, v.cod); v.tss = Math.max(2, v.tss); v.color = Math.max(3, v.color);
    /* không xả: nước đứng trong thùng đo, clo dư tự giảm, cặn lắng (số đo vẫn gửi lên nhưng không đánh giá) */
    const OUTK = ['ph_out', 'temp_out', 'cl', 'color', 'tss', 'cod', 'nh4'];
    if (!run && st.hold) { OUTK.forEach(id => { v[id] = st.hold[id]; }); st.hold.cl = Math.max(0.03, st.hold.cl * 0.93); st.hold.tss = Math.max(2, st.hold.tss * 0.95); }
    else st.hold = Object.fromEntries(OUTK.map(id => [id, v[id]]));
    return { v, xa };
  }

  /* lịch sử: mảng {t, v} cách nhau 5 phút, đến mốc 5 phút gần nhất */
  function history() {
    const end = Math.floor(Date.now() / STEP) * STEP, start = day0() - (DAYS - 1) * 864e5;
    const out = [];
    for (let t = start; t <= end; t += STEP) { const p = point(t); out.push({ t, v: p.v, xa: p.xa }); }
    return out;
  }
  /* số liệu sống: dao động nhỏ quanh điểm 5 phút hiện tại */
  function live(t) {
    return point(t);
  }
  return { history, live, STEP };
})();
