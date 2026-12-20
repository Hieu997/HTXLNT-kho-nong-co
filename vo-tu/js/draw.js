/* Bản vẽ SVG theo đúng tỉ lệ (đơn vị mm). Mỗi hàm trả về chuỗi SVG. */
(function (G) {
  const { DEV, RULE: R } = G.TU;
  const C = () => G.TU.calc;
  const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = v => Math.round(v * 10) / 10;
  const vn = v => String(n(v)).replace('.', ',');
  const at = o => Object.entries(o || {}).map(([k, v]) => `${k}="${E(v)}"`).join(' ');
  const rect = (x, y, w, h, c, o) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="${c}" ${at(o)}/>`;
  const ln = (x1, y1, x2, y2, c, o) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" class="${c}" ${at(o)}/>`;
  const cir = (x, y, r, c, o) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" class="${c}" ${at(o)}/>`;
  const tx = (x, y, s, c, o) => `<text x="${n(x)}" y="${n(y)}" class="${c}" ${at(o)}>${E(s)}</text>`;
  const pg = (pts, c, o) => `<polygon points="${pts.map(p => n(p[0]) + ',' + n(p[1])).join(' ')}" class="${c}" ${at(o)}/>`;

  /* đường kích thước ngang / đứng */
  function dimH(x1, x2, y, lab, fs, up = true) {
    const t = fs * 0.35;
    return `<g class="dim">${ln(x1, y, x2, y, 'dl')}${ln(x1 - t, y + t, x1 + t, y - t, 'dl')}${ln(x2 - t, y + t, x2 + t, y - t, 'dl')}` +
      tx((x1 + x2) / 2, up ? y - fs * 0.35 : y + fs * 1.05, lab, 'dt', { 'font-size': fs, 'text-anchor': 'middle' }) + '</g>';
  }
  function dimV(y1, y2, x, lab, fs, left = true) {
    const t = fs * 0.35, cy = (y1 + y2) / 2, xx = left ? x - fs * 0.35 : x + fs * 1.05;
    return `<g class="dim">${ln(x, y1, x, y2, 'dl')}${ln(x - t, y1 + t, x + t, y1 - t, 'dl')}${ln(x - t, y2 + t, x + t, y2 - t, 'dl')}` +
      tx(xx, cy, lab, 'dt', { 'font-size': fs, 'text-anchor': 'middle', transform: `rotate(-90 ${n(xx)} ${n(cy)})` }) + '</g>';
  }
  const ext = (x1, y1, x2, y2) => ln(x1, y1, x2, y2, 'ex');

  const SHORT = { P1: 'Hố gom', P2A: 'Điều hòa A', P2B: 'Điều hòa B', P3: 'Bơm bùn', B1: 'Thổi khí 1', B2: 'Thổi khí 2', D1: 'Định lượng 1', D2: 'Định lượng 2', MX: 'Khuấy HC', P4A: 'Cột lọc A', P4B: 'Cột lọc B' };

  /* ---------- cánh trong (toạ độ: góc trên trái cánh trong, y xuống) ---------- */
  function lamp(x, y, col, o) { return cir(x, y, 15, 'bez') + cir(x, y, 10.5, 'lens', { fill: col }) + (o || ''); }
  function sel(x, y) {
    return cir(x, y, 15, 'bez') + `<rect x="${n(x - 4.5)}" y="${n(y - 13)}" width="9" height="26" rx="3" class="knob" transform="rotate(-40 ${n(x)} ${n(y)})"/>`;
  }
  function innerDoor(ver, H, W, o) {
    const d = C().door(ver, H, W), fs = o.fs, lab = o.labels;
    let s = rect(0, 0, d.wi, d.hi, 'idoor', { rx: 4 });
    [0.15, 0.5, 0.85].forEach(f => { s += rect(-6, d.hi * f - 30, 10, 60, 'hinge', { rx: 2 }); });
    s += rect(d.wi - 34, d.hi / 2 - 18, 22, 36, 'hinge', { rx: 4 }) + cir(d.wi - 23, d.hi / 2, 6, 'keyh');
    s += rect(d.wi / 2 - 230, d.name.y, 460, 34, 'np', { rx: 3 });
    if (lab) s += tx(d.wi / 2, d.name.y + 24, 'TỦ ĐIỀU KHIỂN TRẠM XỬ LÝ NƯỚC THẢI', 'npt', { 'font-size': fs * 0.82, 'text-anchor': 'middle' });
    if (d.hmi) {
      const h = d.hmi;
      s += rect(h.x, h.y, h.w, h.h, 'hmib', { rx: 5 }) + rect(h.x + 14, h.y + 12, h.w - 28, h.h - 30, 'hmis', { rx: 2 });
      /* sơ đồ bể thu nhỏ trên màn */
      const sx = h.x + 22, sy = h.y + 40, sw = (h.w - 44) / 7;
      for (let i = 0; i < 7; i++) s += rect(sx + i * sw + 2, sy + (i === 6 ? 10 : 20), sw - 6, i === 6 ? 50 : 40, 'tank');
      s += rect(h.x + 14, h.y + 12, h.w - 28, 16, 'hmibar');
      if (lab) s += tx(h.x + h.w / 2, h.y + h.h - 6, 'TG765', 'hmil', { 'font-size': fs * 0.7, 'text-anchor': 'middle' });
    }
    const pc = ['#ff4b4b', '#ffd43b', '#4dabf7'];
    d.lamps.forEach((l, i) => {
      s += lamp(l.x, l.y, pc[i]);
      if (lab) s += tx(l.x + (d.hmi ? -24 : 0), l.y + (d.hmi ? 5 : 32), 'L' + (i + 1), 'dlab', { 'font-size': fs * 0.85, 'text-anchor': d.hmi ? 'end' : 'middle' });
    });
    (d.spare || []).forEach(p => { s += cir(p.x, p.y, 11, 'spare'); });
    if (d.spare && lab) s += tx(d.spare[0].x, d.spare[1].y + 34, 'dự phòng', 'dlab', { 'font-size': fs * 0.75, 'text-anchor': 'middle' });
    d.blocks.forEach(b => {
      s += rect(b.x - 47, b.y, 94, 22, 'bnp', { rx: 2 });
      if (lab) s += tx(b.x, b.y + 16, SHORT[b.m.id], 'bnt', { 'font-size': fs * 0.66, 'text-anchor': 'middle' });
      s += lamp(b.x - 22.5, b.y + 46, '#40c057') + lamp(b.x + 22.5, b.y + 46, '#fa5252');
      if (lab) s += tx(b.x - 22.5, b.y + 79, 'Chạy', 'dlab', { 'font-size': fs * 0.7, 'text-anchor': 'middle' }) + tx(b.x + 22.5, b.y + 79, 'Lỗi', 'dlab', { 'font-size': fs * 0.7, 'text-anchor': 'middle' });
      if (lab) s += tx(b.x, b.y + 100, 'TĐ  0  Tay', 'dlab', { 'font-size': fs * 0.62, 'text-anchor': 'middle' });
      s += sel(b.x, b.y + 120);
    });
    return { s, d };
  }

  /* ---------- 1. phối cảnh tủ, cánh ngoài mở ---------- */
  function hero(ver, H, W, D) {
    const cx = 0.4664, cy = 0.2915, P = (x, y, z) => [x + z * cx, -y - z * cy];
    const pl = R.plinth, top = pl + H, fs = 46;
    let s = '';
    /* bóng đổ */
    s += pg([P(-30, 0, -30), P(W + 60, 0, -30), P(W + 60, 0, D + 60), P(-30, 0, D + 60)], 'shadow');
    /* đế */
    s += pg([P(W, 0, 0), P(W, pl, 0), P(W, pl, D), P(W, 0, D)], 'plS');
    s += pg([P(0, 0, 0), P(W, 0, 0), P(W, pl, 0), P(0, pl, 0)], 'plF');
    s += pg([P(40, 30, 0), P(W - 40, 30, 0), P(W - 40, pl - 30, 0), P(40, pl - 30, 0)], 'plV');
    /* thân: mặt hông, mặt nóc, khung trước có lỗ */
    s += pg([P(W, pl, 0), P(W, top, 0), P(W, top, D), P(W, pl, D)], 'bS');
    s += pg([P(0, top, 0), P(W, top, 0), P(W, top, D), P(0, top, D)], 'bT');
    const fr = 30, o = [P(0, pl, 0), P(W, pl, 0), P(W, top, 0), P(0, top, 0)], i = [P(fr, pl + fr, 0), P(W - fr, pl + fr, 0), P(W - fr, top - fr, 0), P(fr, top - fr, 0)];
    s += `<path class="bF" fill-rule="evenodd" d="M${o.map(p => n(p[0]) + ' ' + n(p[1])).join('L')}Z M${i.map(p => n(p[0]) + ' ' + n(p[1])).join('L')}Z"/>`;
    /* cửa gió dưới và quạt trên ở hông phải */
    const vent = (y1, y2, z1, z2, cls) => {
      let v = pg([P(W, y1, z1), P(W, y2, z1), P(W, y2, z2), P(W, y1, z2)], cls);
      for (let y = y1 + 18; y < y2 - 6; y += 18) v += `<line x1="${n(P(W, y, z1 + 8)[0])}" y1="${n(P(W, y, z1 + 8)[1])}" x2="${n(P(W, y, z2 - 8)[0])}" y2="${n(P(W, y, z2 - 8)[1])}" class="slat"/>`;
      return v;
    };
    s += vent(pl + 110, pl + 250, 80, D - 80, 'vent') + vent(top - 230, top - 90, 80, D - 80, 'vent fanv');
    /* hốc trong: vách trái, đáy */
    const rz = 85;
    s += pg([P(fr, pl + fr, 0), P(fr, top - fr, 0), P(fr, top - fr, rz), P(fr, pl + fr, rz)], 'cavL');
    s += pg([P(fr, pl + fr, 0), P(W - fr, pl + fr, 0), P(W - fr, pl + fr, rz), P(fr, pl + fr, rz)], 'cavB');
    /* cánh trong */
    const id = innerDoor(ver, H, W, { fs, labels: false });
    const t0 = P(R.innerIn, top - R.innerIn, rz);
    s += `<clipPath id="ap"><polygon points="${i.map(p => n(p[0]) + ',' + n(p[1])).join(' ')}"/></clipPath>`;
    s += `<g clip-path="url(#ap)"><g transform="translate(${n(t0[0])} ${n(t0[1])})">${id.s}</g></g>`;
    /* mái 2 lớp */
    const ro = R.roofOver, ry = top + R.roofGap, rt = ry + R.roof;
    [[20, 20], [W - 20, 20]].forEach(([x, z]) => { s += pg([P(x - 12, top, z), P(x + 12, top, z), P(x + 12, ry, z), P(x - 12, ry, z)], 'spc'); });
    s += pg([P(W + ro, ry, -ro), P(W + ro, rt, -ro), P(W + ro, rt + 25, D + ro), P(W + ro, ry, D + ro)], 'rS');
    s += pg([P(-ro, rt, -ro), P(W + ro, rt, -ro), P(W + ro, rt + 25, D + ro), P(-ro, rt + 25, D + ro)], 'rT');
    s += pg([P(-ro, ry, -ro), P(W + ro, ry, -ro), P(W + ro, rt, -ro), P(-ro, rt, -ro)], 'rF');
    /* cánh ngoài mở 112° */
    const th = 112 * Math.PI / 180, eu = [Math.cos(th), -Math.sin(th)], et = [Math.sin(th), Math.cos(th)], hz = -25, T = 25;
    const Dp = (u, t, y) => P(u * eu[0] + t * et[0], y, hz + u * eu[1] + t * et[1]);
    s += pg([Dp(0, 0, top), Dp(W, 0, top), Dp(W, T, top), Dp(0, T, top)], 'dE');
    s += pg([Dp(W, 0, pl), Dp(W, 0, top), Dp(W, T, top), Dp(W, T, pl)], 'dE2');
    s += pg([Dp(0, T, pl), Dp(W, T, pl), Dp(W, T, top), Dp(0, T, top)], 'dI');
    const a = eu[0] + eu[1] * cx, b = -eu[1] * cy, X0 = T * et[0] + (hz + T * et[1]) * cx, Y0 = -top - (hz + T * et[1]) * cy;
    let dd = rect(22, 22, W - 44, H - 44, 'gask', { rx: 10 });
    dd += rect(W / 2 - 130, H * 0.42, 260, 330, 'pocket', { rx: 6 }) + tx(0, 0, 'Túi bản vẽ', 'dlab', { 'font-size': fs * 0.8, 'text-anchor': 'middle', transform: `translate(${W / 2} ${H * 0.42 + 60}) scale(-1 1)` });
    dd += rect(W - 62, 60, 14, H - 120, 'rod') + rect(W - 92, H / 2 - 50, 60, 100, 'hinge', { rx: 6 });
    dd += rect(W - 150, 120, 80, 90, 'esb', { rx: 6 }) + tx(0, 0, 'SB0', 'dlab', { 'font-size': fs * 0.8, 'text-anchor': 'middle', transform: `translate(${W - 110} 250) scale(-1 1)` });
    dd += ln(30, H - 40, -10, H - 20, 'earth');
    s += `<g transform="matrix(${n(a * 1000) / 1000} ${n(b * 1000) / 1000} 0 1 ${n(X0)} ${n(Y0)})">${dd}</g>`;
    /* kích thước */
    const gy = -110;
    s += ext(P(0, 0, 0)[0], P(0, 0, 0)[1], P(0, gy, 0)[0], P(0, gy, 0)[1]) + ext(P(W, 0, 0)[0], P(W, 0, 0)[1], P(W, gy, 0)[0], P(W, gy, 0)[1]);
    s += dimH(P(0, gy, 0)[0], P(W, gy, 0)[0], P(0, gy, 0)[1], 'Rộng ' + W, fs, false);
    const a1 = P(W + 30, gy, 0), a2 = P(W + 30, gy, D);
    s += `<g class="dim">${ln(a1[0], a1[1], a2[0], a2[1], 'dl')}${ln(a1[0] - 13, a1[1] + 13, a1[0] + 13, a1[1] - 13, 'dl')}${ln(a2[0] - 13, a2[1] + 13, a2[0] + 13, a2[1] - 13, 'dl')}` +
      tx((a1[0] + a2[0]) / 2 + 30, (a1[1] + a2[1]) / 2 + fs * 1.1, 'Sâu ' + D, 'dt', { 'font-size': fs, 'text-anchor': 'start' }) + '</g>';
    const hx = W + ro + 70, h1 = P(hx, pl, D + ro), h2 = P(hx, top, D + ro);
    s += dimV(h2[1], h1[1], h1[0], 'Cao ' + H, fs, false);
    const p1 = P(hx, 0, D + ro);
    s += dimV(h1[1], p1[1], p1[0], 'Đế ' + pl, fs * 0.8, false);
    /* chú thích */
    const call = (pt, dx, dy, t, anchor) => {
      const x2 = pt[0] + dx, y2 = pt[1] + dy;
      return `<g class="call">${ln(pt[0], pt[1], x2, y2, 'cl')}${cir(pt[0], pt[1], 6, 'cd')}${tx(x2 + (anchor === 'end' ? -8 : 8), y2 + fs * 0.35, t, 'ct', { 'font-size': fs * 0.85, 'text-anchor': anchor || 'start' })}</g>`;
    };
    s += call(P(W * 0.75, rt + 10, -ro), 110, -80, 'Mái che 2 lớp');
    s += call(P(W, top - 160, D / 2), 150, -20, 'Quạt hút');
    s += call(P(W, pl + 180, D / 2), 150, 30, 'Cửa gió có lọc');
    s += call(Dp(W * 0.5, T, pl + H * 0.8), -60, -300, 'Cánh ngoài có khóa', 'end');
    s += call(P(R.innerIn + 120, top - 330, rz), -300, -40, 'Cánh trong', 'end');
    const vb = [-W * 0.82 - 560, -(rt + 25 + (D + ro) * cy) - 170, W * 1.82 + 560 + (D + ro) * cx + 560, rt + 25 + (D + ro) * cy + 170 + 230];
    return `<svg viewBox="${vb.map(n).join(' ')}" class="dw hero" role="img" aria-label="Phối cảnh tủ điện ngoài trời 2 lớp cánh, cánh ngoài đang mở">${s}</svg>`;
  }

  /* ---------- 2. mặt trước (cánh ngoài đóng) và mặt hông ---------- */
  function outside(ver, H, W, D) {
    const pl = R.plinth, ro = R.roofOver, ry = pl + H + R.roofGap, rt = ry + R.roof, fs = 30;
    const Y = y => -y;            // y từ nền lên
    let s = ln(-ro - 300, 0, W + ro + 300 + 300 + D + 2 * ro + 300, 0, 'gnd');
    /* mặt trước */
    s += rect(0, Y(pl), W, pl, 'plF') + rect(40, Y(pl - 30), W - 80, pl - 60, 'plV');
    s += rect(0, Y(pl + H), W, H, 'bF');
    s += rect(-ro, Y(rt), W + 2 * ro, R.roof, 'rF') + rect(20, Y(ry), 24, R.roofGap, 'spc') + rect(W - 44, Y(ry), 24, R.roofGap, 'spc');
    s += rect(14, Y(pl + H - 14), W - 28, H - 28, 'odoor', { rx: 6 });
    [0.15, 0.5, 0.85].forEach(f => { s += rect(-8, Y(pl + H * (1 - f)) - 35, 12, 70, 'hinge', { rx: 2 }); });
    /* tay nắm khóa */
    const hy = pl + H * 0.5;
    s += rect(W - 70, Y(hy + 90), 36, 180, 'handle', { rx: 8 }) + cir(W - 52, Y(hy + 55), 8, 'keyh');
    /* dừng khẩn trên cánh ngoài */
    const ex = W - 140, ey = pl + H - 170;
    s += cir(ex, Y(ey), 52, 'esg') + cir(ex, Y(ey), 38, 'esr') + cir(ex, Y(ey), 24, 'esr2');
    s += rect(ex - 70, Y(ey - 70), 140, 40, 'np', { rx: 3 }) + tx(ex, Y(ey - 70) + 28, 'DỪNG KHẨN', 'npt', { 'font-size': fs * 0.75, 'text-anchor': 'middle' });
    /* nhãn tên, biển cảnh báo */
    s += rect(60, Y(pl + H - 60), W - 300, 56, 'np', { rx: 3 }) + tx(60 + (W - 300) / 2, Y(pl + H - 60) + 37, 'TỦ ĐIỀU KHIỂN TRẠM XLNT', 'npt', { 'font-size': fs * 0.95, 'text-anchor': 'middle' });
    const wx = 150, wy = pl + H - 200;
    s += pg([[wx, Y(wy + 70)], [wx + 70, Y(wy - 50)], [wx - 70, Y(wy - 50)]], 'warn') + tx(wx, Y(wy - 30), '!', 'warnt', { 'font-size': 70, 'text-anchor': 'middle' });
    s += tx(wx, Y(wy - 50) + 40, 'Nguy hiểm điện', 'dlab', { 'font-size': fs * 0.7, 'text-anchor': 'middle' });
    /* kích thước mặt trước */
    s += dimH(0, W, 70, 'Rộng ' + W, fs, false);
    s += dimV(Y(pl + H), Y(pl), -ro - 60, 'Cao thân ' + H, fs);
    s += dimV(Y(pl), 0, -ro - 60, 'Đế ' + pl, fs * 0.85);
    s += dimV(Y(rt), Y(pl + H), -ro - 60, String(R.roofGap + R.roof), fs * 0.75);
    s += dimV(Y(rt), 0, -ro - 170, 'Tổng cao ' + (pl + H + R.roofGap + R.roof), fs);
    s += ext(-ro, Y(rt), -ro - 190, Y(rt)) + ext(0, 0, -ro - 190, 0) + ext(0, Y(pl), -ro - 80, Y(pl)) + ext(0, Y(pl + H), -ro - 80, Y(pl + H));
    s += tx(W / 2, Y(rt) - 30, 'Mặt trước · cánh ngoài đóng', 'vt', { 'font-size': fs * 1.1, 'text-anchor': 'middle' });
    s += dimV(Y(ey), 0, W + 70, 'Tâm nút ' + ey, fs * 0.85, false) + ext(ex + 52, Y(ey), W + 90, Y(ey));
    /* mặt hông phải */
    const ox = W + ro + 380;
    s += `<g transform="translate(${ox} 0)">`;
    s += rect(0, Y(pl), D, pl, 'plF') + rect(0, Y(pl + H), D, H, 'bS');
    s += rect(-ro, Y(rt), D + 2 * ro, R.roof, 'rF') + rect(20, Y(ry), 24, R.roofGap, 'spc') + rect(D - 44, Y(ry), 24, R.roofGap, 'spc');
    s += rect(-25, Y(pl + H), 25, H, 'odoorS');
    const lv = (y1, y2, lab) => {
      let v = rect(70, Y(y2), D - 140, y2 - y1, 'vent', { rx: 6 });
      for (let y = y1 + 20; y < y2 - 8; y += 20) v += ln(84, Y(y), D - 84, Y(y), 'slat');
      v += rect(60, Y(y2) - 18, D - 120, 22, 'hood', { rx: 4 });
      return v + tx(D / 2, Y(y1) + fs * 1.1, lab, 'dlab', { 'font-size': fs * 0.75, 'text-anchor': 'middle' });
    };
    s += lv(pl + H - 230, pl + H - 90, 'Quạt hút ra');
    s += lv(pl + 110, pl + 250, 'Gió vào qua lọc');
    s += `<path d="M ${D / 2} ${Y(pl + 280)} C ${D / 2 + 90} ${Y(pl + 500)}, ${D / 2 - 90} ${Y(pl + H - 450)}, ${D / 2} ${Y(pl + H - 270)}" class="air"/>`;
    s += pg([[D / 2 - 14, Y(pl + H - 290)], [D / 2 + 14, Y(pl + H - 290)], [D / 2, Y(pl + H - 262)]], 'airh');
    s += dimH(-25, D, 70, 'Sâu ' + D, fs, false) + tx(-25, Y(pl + 40), 'cửa', 'dlab', { 'font-size': fs * 0.7, 'text-anchor': 'end' });
    s += dimH(-ro, D + ro, Y(rt) - 20, 'Mái ' + (D + 2 * ro), fs * 0.8, true);
    s += tx(D / 2, Y(rt) - 80, 'Mặt hông phải', 'vt', { 'font-size': fs * 1.1, 'text-anchor': 'middle' });
    s += '</g>';
    const vb = [-ro - 260, -(rt + 130), W + ro + 380 + D + ro + 300 + ro + 260, rt + 130 + 140];
    return `<svg viewBox="${vb.map(n).join(' ')}" class="dw" role="img" aria-label="Mặt trước và mặt hông tủ, có kích thước">${s}</svg>`;
  }

  /* ---------- 3. cánh trong chi tiết + thước cao độ ---------- */
  function inner(ver, H, W) {
    const fs = 22;
    const { s, d } = innerDoor(ver, H, W, { fs, labels: true });
    const top = R.plinth + H - R.innerIn;       // cao độ mép trên cánh trong
    let g = s;
    /* kích thước */
    g += dimH(0, d.wi, -24, 'Cánh trong ' + d.wi, fs, true);
    g += dimV(0, d.hi, -40, 'Cao ' + d.hi, fs, true);
    const b0 = d.blocks[0], b1 = d.blocks[1];
    g += dimH(b0.x, b1.x, b0.y - 10, 'bước ' + d.P, fs * 0.85, true);
    /* thước cao độ so với nền, bên phải */
    const rx = d.wi + 70, yOf = gh => top - gh;   // cao độ → toạ độ y cánh trong
    g += ln(rx, 0, rx, d.hi + 20, 'ruler');
    for (let gh = Math.ceil((top - d.hi - 20) / 100) * 100; gh <= top; gh += 100) {
      g += ln(rx - 8, yOf(gh), rx + 8, yOf(gh), 'ruler') + tx(rx + 14, yOf(gh) + 5, (gh / 1000).toFixed(1).replace('.', ',') + ' m', 'rt', { 'font-size': fs * 0.8 });
    }
    const band = (gh, lab, cls) => ln(-20, yOf(gh), rx + 60, yOf(gh), cls) + tx(rx + 70, yOf(gh) + 5, lab, 'rt ' + cls, { 'font-size': fs * 0.8 });
    if (yOf(600) < d.hi + 20) g += band(600, 'tối thiểu 0,6 m', 'lim');
    g += ln(d.blocks[10].x + 20, d.lowCtl, rx, d.lowCtl, 'lead') + tx(rx + 70, d.lowCtl + 6, 'Công tắc thấp nhất ' + Math.round(d.gLow), 'rt ok', { 'font-size': fs * 0.8 });
    if (d.hmi) { const hc = d.hmi.y + d.hmi.h / 2; g += ln(d.hmi.x + d.hmi.w + 40, hc, rx, hc, 'lead') + tx(rx + 70, hc + 6, 'Tâm màn ' + Math.round(d.gHmi), 'rt ok', { 'font-size': fs * 0.8 }); }
    g += tx(d.wi / 2, d.hi + 50, 'Cánh trong nhìn từ trước · ' + (ver === 'plc' ? 'bản PLC' : 'bản rơ le') + ' · đế ' + R.plinth, 'vt', { 'font-size': fs * 1.1, 'text-anchor': 'middle' });
    return `<svg viewBox="${[-80, -66, d.wi + 470, d.hi + 140].join(' ')}" class="dw" role="img" aria-label="Bố trí thiết bị trên cánh trong, có thước cao độ">${g}</svg>`;
  }

  /* ---------- 4. tấm gắn thiết bị ---------- */
  function plateView(ver, H, W) {
    const p = C().plate(ver, H, W), fs = 15;
    let s = '<defs><pattern id="tbp" width="5.2" height="10" patternUnits="userSpaceOnUse"><rect width="5.2" height="10" fill="#9aa5b1"/><rect width="4.2" height="10" fill="#dde3ea"/></pattern>' +
      '<pattern id="pep" width="5.2" height="10" patternUnits="userSpaceOnUse"><rect width="5.2" height="10" fill="#2b8a3e"/><rect width="4.2" height="10" fill="#d8f5a2"/></pattern>' +
      '<pattern id="hat" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" stroke="#b9bdb5" stroke-width="3"/></pattern></defs>';
    s += rect(0, 0, p.pw, p.ph, 'plate');
    const last = p.rows[p.rows.length - 1], vy2 = last.y + last.h + 15;
    s += rect(0, 15, R.vDuct, vy2 - 15, 'duct') + rect(p.pw - R.vDuct, 15, R.vDuct, vy2 - 15, 'duct');
    p.ducts.forEach(d => { s += rect(R.vDuct, d.y, p.pw - 2 * R.vDuct, d.h, 'duct'); });
    const zy = p.ph - (R.tbBase - R.plateIn / 2);
    s += rect(0, zy, p.pw, p.ph - zy, 'zone') + ln(0, zy, p.pw, zy, 'lim');
    s += tx(p.pw / 2, zy + 60, 'Vùng cáp vào từ đáy · mép dưới cầu đấu cao hơn đáy tủ ≥ ' + R.tbBase, 'zt', { 'font-size': fs, 'text-anchor': 'middle' });
    s += tx(p.pw / 2, zy + 82, 'còn trống ' + Math.round(p.lim - p.sh) + ' mm tới vạch này', 'zt', { 'font-size': fs * 0.9, 'text-anchor': 'middle' });
    const X = p.railX;
    /* trạm đo AT-01 lắp sau: chỉ chừa chỗ, vẽ nét đứt */
    const LATER = !!(G.TU.LATER && G.TU.LATER.at01) && p.rows.some(r => r.parts.some(pt => pt.key === 'E4AD')), LIDS = ['AD1', 'AD2', 'AD3', 'F10'];
    p.rows.forEach((r, ri) => {
      const ym = r.y + r.h / 2;
      s += rect(X - 5, ym - 17.5, p.L + 10, 35, 'rail');
      r.parts.forEach(pt => {
        if (pt.key === 'TS' && LATER && /^TA/.test(pt.lab)) {
          s += rect(X + pt.x, ym - pt.h / 2, pt.w, pt.h, 'later', { rx: 3 }) + tx(X + pt.x + pt.w / 2, ym + 3, 'TA · lắp sau', 'dvt', { 'font-size': fs * 0.85, 'text-anchor': 'middle' });
        } else if (pt.key === 'TS') {
          const x0 = X + pt.x, y0 = ym - pt.h / 2, wt = pt.n * DEV.TB.w, wp = pt.pe * DEV.TB.w;
          s += rect(x0, y0 - 2, R.endTS / 2, pt.h + 4, 'endc');
          s += rect(x0 + R.endTS / 2, y0, wt, pt.h, 'tb', { fill: 'url(#tbp)' }) + rect(x0 + R.endTS / 2 + wt, y0, wp, pt.h, 'tb', { fill: 'url(#pep)' });
          s += rect(x0 + R.endTS / 2 + wt + wp, y0 - 2, R.endTS / 2, pt.h + 4, 'endc');
          { /* nhãn dài hơn dải cầu đấu thì rút gọn: chỉ giữ mã (TA, TF, TC…) và số cái, chữ nhỏ lại */
            const full = pt.lab + ' · ' + pt.n + (pt.pe ? ' + ' + pt.pe + ' PE' : ''), room = wt + wp;
            const lab = full.length * fs * 0.55 <= room ? full : pt.lab.split(' · ')[0] + ' · ' + (pt.n + (pt.pe || 0));
            const f2 = Math.min(fs, room / (lab.length * 0.55));
            s += tx(x0 + R.endTS / 2 + room / 2, ym + 5, lab, 'tbt', { 'font-size': f2, 'text-anchor': 'middle' });
          }
        } else {
          s += rect(X + pt.x, ym - 8, 6, 16, 'endc') + rect(X + pt.x + pt.w - 6, ym - 8, 6, 16, 'endc');
          pt.items.forEach(it => {
            const x0 = X + it.x, y0 = ym - it.h / 2;
            if (LATER && LIDS.includes(it.l)) {
              s += rect(x0 + 0.5, y0, it.w - 1, it.h, 'later', { rx: 3 });
              if (it.w >= 40) s += tx(x0 + it.w / 2, ym - 2, it.l, 'dvt', { 'font-size': fs * 0.95, 'text-anchor': 'middle' }) + tx(x0 + it.w / 2, ym + 14, 'lắp sau', 'dvt2', { 'font-size': fs * 0.75, 'text-anchor': 'middle' });
              return;
            }
            if (pt.key === 'K' && !it.ua) {
              s += rect(x0 + 0.5, y0, it.w - 1, 73.5, 'dk', { rx: 3 }) + rect(x0 + 0.5, y0 + 73.5, it.w - 1, it.h - 73.5, 'dol', { rx: 3 });
              s += tx(x0 + it.w / 2, y0 + 30, it.l, 'dvt', { 'font-size': fs, 'text-anchor': 'middle' }) + tx(x0 + it.w / 2, y0 + 106, 'OL', 'dvt2', { 'font-size': fs * 0.8, 'text-anchor': 'middle' });
            } else {
              const cls = { QF0: 'dcb', PLC: 'dplc', K: 'dk' }[pt.key] || 'dw2';
              s += rect(x0 + 0.5, y0, it.w - 1, it.h, cls, { rx: 3 });
              if (it.w >= 40) s += tx(x0 + it.w / 2, ym + 5, pt.key === 'PLC' ? 'PLC XD3-48R-E' : it.l, cls === 'dw2' ? 'dvt' : 'dvt3', { 'font-size': pt.key === 'PLC' ? fs : fs * 0.95, 'text-anchor': 'middle' });
              else s += tx(x0 + it.w / 2 + 4, ym, it.l, it.ua ? 'dvt2' : 'dvt', { 'font-size': fs * (it.ua ? 0.7 : 0.85), 'text-anchor': 'middle', transform: `rotate(-90 ${n(x0 + it.w / 2 + 4)} ${n(ym)})` });
            }
          });
        }
      });
      const pct = Math.round(r.w / p.L * 100);
      s += tx(-14, ym + 5, 'H' + (ri + 1), 'rowl', { 'font-size': fs * 1.3, 'text-anchor': 'end' });
      s += tx(p.pw + 14, ym - 2, pct + ' %', 'pct ' + (pct / 100 > R.fillMax ? 'bad' : ''), { 'font-size': fs * 1.6 });
      s += tx(p.pw + 14, ym + 18, vn(r.w) + ' / ' + p.L, 'pcts', { 'font-size': fs * 0.85 });
    });
    s += dimH(0, p.pw, -14, 'Tấm gắn ' + p.pw, fs, true);
    s += dimV(0, p.ph, -50, 'Tấm gắn ' + p.ph, fs, true);
    s += dimH(X, X + p.L, p.ph + 26, 'Chiều dài ray dùng được ' + p.L, fs, false);
    return { svg: `<svg viewBox="-84 -44 ${p.pw + 200} ${p.ph + 90}" class="dw" role="img" aria-label="Bố trí tấm gắn thiết bị, các hàng ray và máng điện">${s}</svg>`, p };
  }

  /* ---------- 5. mặt cắt chiều sâu ---------- */
  function section(ver, H, W, D) {
    const fs = 30, pl = R.plinth, top = pl + H, ry = top + R.roofGap, rt = ry + R.roof, ro = R.roofOver;
    const Y = y => -y, dp = C().depth(ver, false), p = C().plate(ver, H, W), d = C().door(ver, H, W);
    const zDoorIn = R.outer + DEV.SA.front + R.frontGap;            // mặt trước cánh trong
    const zPlate = D - R.plateBack;                                  // mặt trước tấm gắn
    let s = ln(-200, 0, D + 260, 0, 'gnd');
    s += rect(0, Y(pl), D, pl, 'plF') + rect(0, Y(top), D, H, 'cut');
    s += rect(-ro, Y(rt), D + 2 * ro, R.roof, 'rF') + rect(20, Y(ry), 24, R.roofGap, 'spc') + rect(D - 44, Y(ry), 24, R.roofGap, 'spc');
    s += rect(0, Y(top), R.outer, H, 'odoorS');
    const iTop = top - R.innerIn, iBot = pl + R.innerIn;
    s += rect(zDoorIn, Y(iTop), R.innerT, iTop - iBot, 'idS');
    s += rect(zPlate, Y(top - R.plateIn / 2), 3, H - R.plateIn, 'plS2') + rect(zPlate + 3, Y(top - R.plateIn / 2), R.plateBack - 3, 30, 'brk') + rect(zPlate + 3, Y(pl + R.plateIn / 2 + 30), R.plateBack - 3, 30, 'brk');
    /* thiết bị trên tấm */
    const plateTopG = top - R.plateIn / 2;
    p.ducts.forEach(dd => { s += rect(zPlate - R.hDuct, Y(plateTopG - dd.y), R.hDuct, dd.h, 'duct'); });
    p.rows.forEach(r => {
      const keys = r.parts.map(x => x.key), dmax = Math.max(...keys.map(k => k === 'TS' ? DEV.TB.d : DEV[k].d)) + R.rail;
      s += rect(zPlate - dmax, Y(plateTopG - r.y), dmax, r.h, 'devS', { rx: 3 });
      s += tx(zPlate - dmax - 10, Y(plateTopG - r.y - r.h / 2) + 9, 'H' + (p.rows.indexOf(r) + 1), 'rowl', { 'font-size': fs * 0.8, 'text-anchor': 'end' });
    });
    /* thiết bị cửa trong */
    const gOf = yy => iTop - yy;
    [d.blocks[0], d.blocks[6]].forEach(b => {
      [[b.y + 46, DEV.LP], [b.y + 120, DEV.SA]].forEach(([yy, dv]) => {
        const g = gOf(yy);
        s += rect(zDoorIn - dv.front, Y(g + 15), dv.front, 30, 'knobS', { rx: 4 }) + rect(zDoorIn + R.innerT, Y(g + 14), dv.back, 28, 'devS2', { rx: 3 });
      });
    });
    if (d.hmi) { const g1 = gOf(d.hmi.y), g2 = gOf(d.hmi.y + d.hmi.h); s += rect(zDoorIn - 6.5, Y(g1), 6.5, g1 - g2, 'hmibS') + rect(zDoorIn + R.innerT, Y(g1 - 5), DEV.HMI.d, g1 - g2 - 10, 'devS2'); }
    /* luồng gió */
    s += `<path d="M ${D - 40} ${Y(pl + 120)} C ${zPlate - 200} ${Y(pl + 300)}, ${zDoorIn + 150} ${Y(top - 400)}, ${D - 40} ${Y(top - 150)}" class="air"/>`;
    /* chuỗi kích thước */
    const z = [0, R.outer, zDoorIn, zDoorIn + R.innerT + Math.max(DEV.SA.back, d.hmi ? DEV.HMI.d : 0), zPlate - (dp.parts[6][1]), zPlate, D];
    const labs = [String(R.outer), String(DEV.SA.front + R.frontGap), String(R.innerT + DEV.SA.back), 'khe ' + vn(z[4] - z[3]), vn(dp.parts[6][1]), String(R.plateBack)];
    const cyy = 90;
    for (let k = 0; k < 6; k++) {
      s += ln(z[k], cyy, z[k + 1], cyy, 'dl') + ln(z[k] - 8, cyy + 8, z[k] + 8, cyy - 8, 'dl') + ext(z[k], 10, z[k], cyy + 12);
      s += tx((z[k] + z[k + 1]) / 2, cyy + (k % 2 ? 62 : 34), labs[k], 'dt', { 'font-size': fs * 0.85, 'text-anchor': 'middle' });
    }
    s += ln(D - 8, cyy + 8, D + 8, cyy - 8, 'dl') + ext(D, 10, D, cyy + 12);
    s += dimH(0, D, cyy + 110, 'Sâu ' + D + ' · cần ít nhất ' + vn(dp.sum), fs, false);
    s += tx(R.outer + 8, Y(top - 40), 'cánh ngoài', 'dlab', { 'font-size': fs * 0.7, transform: `rotate(-90 ${R.outer + 8} ${Y(top - 40)})`, 'text-anchor': 'end' });
    s += tx(zDoorIn - 8, Y(iTop - 20), 'cánh trong', 'dlab', { 'font-size': fs * 0.7, transform: `rotate(-90 ${zDoorIn - 8} ${Y(iTop - 20)})`, 'text-anchor': 'end' });
    s += tx(zPlate + 12, Y(top - 60), 'tấm gắn', 'dlab', { 'font-size': fs * 0.7, transform: `rotate(-90 ${zPlate + 12} ${Y(top - 60)})`, 'text-anchor': 'end' });
    s += tx(D / 2, Y(rt) - 30, 'Mặt cắt dọc · cửa bên trái', 'vt', { 'font-size': fs * 1.05, 'text-anchor': 'middle' });
    return `<svg viewBox="${[-120, -(rt + 80), D + 260, rt + 80 + 270].join(' ')}" class="dw" role="img" aria-label="Mặt cắt chiều sâu tủ">${s}</svg>`;
  }

  /* ---------- 6. đáy tủ, lỗ ốc siết cáp ---------- */
  function bottom(ver, W, D) {
    const fs = 20, gl = G.TU.DUCT.glands;
    let s = rect(0, 0, W, D, 'bF') + rect(40, 50, W - 80, D - 100, 'gland') + ln(W / 2, 50, W / 2, D - 50, 'seam');
    s += rect(0, D, W, 25, 'odoorS') + tx(W / 2, D + 60, 'phía cửa', 'dlab', { 'font-size': fs, 'text-anchor': 'middle' });
    const dia = { M25: 25.5, M20: 20.5, M16: 16.5 };
    /* hàng sau: 11 cáp motor (gần hàng cầu đấu motor) */
    const pitch = 46, x0 = W / 2 - pitch * 5;
    for (let k = 0; k < 11; k++) { const x = x0 + k * pitch; s += cir(x, 110, dia.M20 / 2, 'hole') + tx(x, 150, 'M' + (k + 1), 'hl', { 'font-size': fs * 0.6, 'text-anchor': 'middle' }); }
    s += tx(W / 2, 80, '11 × M20 · cáp motor', 'dlab halo', { 'font-size': fs * 0.8, 'text-anchor': 'middle' });
    const plc = ver === 'plc';
    const r2 = [['M25', 'Nguồn'], ['M16', 'LS1'], ['M16', 'LS2'], ['M16', 'LS3'], ['M16', 'PE'], ...(plc ? [['M20', 'W1'], ['M20', 'W2'], ['M20', 'dp']] : [['M20', 'dp'], ['M20', 'dp'], ['M20', 'dp']])];
    r2.forEach(([m, l], k) => { const x = x0 + 23 + k * 58; s += cir(x, 235, dia[m] / 2, l === 'dp' ? 'hole sp' : 'hole') + tx(x, 278, l, 'hl', { 'font-size': fs * 0.6, 'text-anchor': 'middle' }); });
    s += tx(W / 2, 205, plc ? 'nguồn M25 · 3 phao + tiếp địa M16 · W1, W2 tủ đo AT-01 + 1 dự phòng M20' : 'nguồn M25 · 3 phao + tiếp địa M16 · 3 lỗ dự phòng M20', 'dlab halo', { 'font-size': fs * 0.8, 'text-anchor': 'middle' });
    s += dimH(0, W, -20, 'Rộng ' + W, fs, true) + dimV(0, D, -24, 'Sâu ' + D, fs, true);
    s += tx(W / 2, D + 100, 'Nhìn từ dưới lên · 2 tấm đáy tháo rời được, khoét lỗ tại chỗ', 'vt', { 'font-size': fs * 0.95, 'text-anchor': 'middle' });
    return `<svg viewBox="${[-80, -70, W + 160, D + 200].join(' ')}" class="dw" role="img" aria-label="Đáy tủ và vị trí ốc siết cáp">${s}</svg>`;
  }

  G.TU.draw = { hero, outside, inner, plateView, section, bottom, vn };
})(window);
