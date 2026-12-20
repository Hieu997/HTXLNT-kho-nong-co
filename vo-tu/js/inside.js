/* Bản vẽ chi tiết bên trong tủ khi mở cả 2 cánh: bên trái là mặt sau cánh trong,
   bên phải là tấm gắn thiết bị trong thân tủ. Đúng tỉ lệ, đơn vị mm. */
(function (G) {
  const { DEV, RULE: R, MOT } = G.TU;
  const C = () => G.TU.calc;
  const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = v => Math.round(v * 10) / 10;
  const A = o => Object.entries(o || {}).map(([k, v]) => `${k}="${E(v)}"`).join(' ');
  const rect = (x, y, w, h, o) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" ${A(o)}/>`;
  const ln = (x1, y1, x2, y2, o) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" ${A(o)}/>`;
  const cir = (x, y, r, o) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${A(o)}/>`;
  const tx = (x, y, s, o) => `<text x="${n(x)}" y="${n(y)}" ${A(o)}>${E(s)}</text>`;
  const path = (d, o) => `<path d="${d}" ${A(o)}/>`;

  /* màu dây theo bảng đấu nối: pha đỏ / vàng / xanh dương, N đen, điều khiển 220V đỏ, 24V xanh dương nhạt, COM 0V trắng */
const COL = { L1: '#d9480f', L2: '#f2b705', L3: '#1864ab', N: '#212529', C: '#e03131', DC: '#4dabf7', V0: '#f1f3f5' };
  const wire = (x, y1, y2, c) => c === 'PE'
    ? ln(x, y1, x, y2, { class: 'wpe' }) + ln(x, y1, x, y2, { class: 'wpe2' })
    : ln(x, y1, x, y2, { class: 'wr', stroke: COL[c] || c });
  const screw = (x, y, r) => cir(x, y, r || 3.2, { class: 'scr' }) + ln(x - (r || 3.2) * 0.7, y, x + (r || 3.2) * 0.7, y, { class: 'scrl' });
  const tag = (x, y, s) => { const w = s.length * 6.2 + 8; return rect(x - w / 2, y - 10, w, 13, { class: 'tagb', rx: 1.5 }) + tx(x, y, s, { class: 'tagt' }); };

  /* ---------- thiết bị: (x, y) góc trên trái; trả về hình + đầu dây trên/dưới ---------- */
  const DR = {
    QF0(x, y, w, h, l) {
      const xs = [12.5, 37.5, 62.5];
      let s = rect(x, y, w, h, { class: 'b-blk', rx: 4 }) + rect(x + 4, y + 4, w - 8, 20, { class: 'b-blk2', rx: 2 }) + rect(x + 4, y + h - 24, w - 8, 20, { class: 'b-blk2', rx: 2 });
      xs.forEach(d => { s += screw(x + d, y + 14, 4.5) + screw(x + d, y + h - 14, 4.5); });
      s += rect(x + 10, y + 32, w - 20, h - 64, { class: 'b-face', rx: 3 }) + rect(x + w / 2 - 10, y + 42, 20, 34, { class: 'b-slot', rx: 2 }) + rect(x + w / 2 - 8, y + 44, 16, 15, { class: 'b-tog', rx: 2 });
      s += tx(x + w / 2, y + 90, '3P 30A', { class: 't-w' }) + tag(x + w / 2, y + 104, l);
      return { s, top: xs.map((d, i) => [x + d, ['L1', 'L2', 'L3'][i]]), bot: xs.map((d, i) => [x + d, ['L1', 'L2', 'L3'][i]]), ty: y + 14, by: y + h - 14 };
    },
    F(x, y, w, h, l, i) {
      let s = rect(x + 0.5, y, w - 1, h, { class: 'b-lg', rx: 2 }) + rect(x + 2.5, y + 18, w - 5, 44, { class: 'b-cap', rx: 2 }) + rect(x + 6, y + 30, w - 12, 10, { class: 'b-win', rx: 1 });
      s += screw(x + w / 2, y + 8, 3) + screw(x + w / 2, y + h - 8, 3);
      s += tx(x + w / 2, y + 56, l, { class: 't-w' });
      return { s, top: [[x + w / 2, ['L1', 'L2', 'L3', 'L1', 'L1'][i]]], bot: [[x + w / 2, 'C']], ty: y + 8, by: y + h - 8 };
    },
    KP(x, y, w, h, l) {
      let s = rect(x + 0.5, y, w - 1, h, { class: 'b-g', rx: 2 }) + rect(x + 3, y + 22, w - 6, h - 44, { class: 'b-face2', rx: 2 });
      [5, 11.25, 17.5].forEach(d => { s += screw(x + d, y + 9, 2.6) + screw(x + d, y + h - 9, 2.6); });
      s += cir(x + w / 2, y + 34, 2.6, { class: 'led-g' }) + cir(x + w / 2, y + 44, 2.6, { class: 'led-y' }) + cir(x + w / 2, y + 58, 5, { class: 'pot' });
      s += tx(x + w / 2, y + 78, l, { class: 't-s' });
      return { s, top: [[x + 5, 'L1'], [x + 11.25, 'L2'], [x + 17.5, 'L3']], bot: [[x + 7, 'C'], [x + 15.5, 'C']], ty: y + 9, by: y + h - 9 };
    },
    KF(x, y, w, h, l) {
      let s = rect(x + 0.5, y, w - 1, h, { class: 'b-dk', rx: 2 });
      [8, 22].forEach(d => { s += screw(x + d, y + 7, 2.6) + screw(x + d, y + h - 7, 2.6); });
      s += rect(x + 3.5, y + 15, w - 7, h - 30, { class: 'b-clear', rx: 2 }) + rect(x + 8, y + 22, w - 16, 16, { class: 'b-coil', rx: 1 }) + cir(x + w / 2, y + 48, 2, { class: 'led-r' });
      s += tx(x + w / 2, y + 60, l, { class: 't-s' });
      return { s, top: [[x + 8, 'C'], [x + 22, 'N']], bot: [[x + 8, 'C'], [x + 22, 'C']], ty: y + 7, by: y + h - 7 };
    },
    TT(x, y, w, h, l) {
      let s = rect(x + 1, y, w - 2, h, { class: 'b-dk', rx: 2 });
      [10, 20, 30, 40].forEach(d => { s += screw(x + d, y + 7, 2.4) + screw(x + d, y + h - 7, 2.4); });
      s += rect(x + 1, y + 16, 48, 48, { class: 'b-lg', rx: 3 }) + cir(x + 14, y + 44, 9, { class: 'dial' }) + cir(x + 36, y + 44, 9, { class: 'dial' });
      s += ln(x + 14, y + 44, x + 18, y + 37, { class: 'ptr' }) + ln(x + 36, y + 44, x + 31, y + 37, { class: 'ptr' }) + cir(x + 14, y + 24, 1.8, { class: 'led-g' }) + cir(x + 36, y + 24, 1.8, { class: 'led-r' });
      s += tx(x + w / 2, y + 61, l, { class: 't-s' });
      return { s, top: [[x + 10, 'C'], [x + 20, 'N'], [x + 30, 'C']], bot: [[x + 20, 'C'], [x + 30, 'C'], [x + 40, 'C']], ty: y + 7, by: y + h - 7 };
    },
    DTS(x, y, w, h, l) {
      let s = rect(x + 1, y, w - 2, h, { class: 'b-wh', rx: 3 }) + rect(x + 8, y + 18, w - 16, 26, { class: 'lcd', rx: 2 }) + tx(x + w / 2, y + 36, '12:00', { class: 't-lcd' });
      [0, 1, 2, 3].forEach(k => { s += rect(x + 10 + k * 14, y + 52, 10, 7, { class: 'btn', rx: 1.5 }); });
      [14, 30].forEach(d => { s += screw(x + d, y + 8, 2.6); }); [42, 58].forEach(d => { s += screw(x + d, y + h - 8, 2.6); });
      s += tx(x + w / 2, y + 74, l, { class: 't-s' });
      return { s, top: [[x + 14, 'C'], [x + 30, 'N']], bot: [[x + 42, 'C'], [x + 58, 'C']], ty: y + 8, by: y + h - 8 };
    },
    PLC(x, y, w, h, l) {
      let s = rect(x, y, w, h, { class: 'b-blk', rx: 4 }) + rect(x + 3, y + 3, w - 6, 20, { class: 'b-blk2', rx: 2 }) + rect(x + 3, y + h - 23, w - 6, 20, { class: 'b-blk2', rx: 2 });
      const top = [], bot = [];
      for (let k = 0; k < 26; k++) { const xx = x + 9 + k * (w - 18) / 25; s += cir(xx, y + 13, 1.9, { class: 'scr' }); top.push([xx, k < 2 ? 'C' : k === 2 ? 'N' : 'DC']); }
      for (let k = 0; k < 20; k++) { const xx = x + 9 + k * (w - 18) / 19; s += cir(xx, y + h - 13, 1.9, { class: 'scr' }); bot.push([xx, 'C']); }
      s += rect(x + 8, y + 30, 30, 26, { class: 'b-port', rx: 2 }) + tx(x + 23, y + 66, 'COM', { class: 't-w2' });
      for (let k = 0; k < 28; k++) s += cir(x + 50 + (k % 14) * 7.6, y + 33 + Math.floor(k / 14) * 7, 1.7, { class: k % 3 ? 'led-off' : 'led-y' });
      for (let k = 0; k < 20; k++) s += cir(x + 50 + (k % 10) * 7.6, y + 52 + Math.floor(k / 10) * 7, 1.7, { class: k % 4 ? 'led-off' : 'led-g' });
      [['PWR', 'led-g'], ['RUN', 'led-g'], ['ERR', 'led-off']].forEach(([t, c], k) => { s += cir(x + 140, y + 32 + k * 9, 2, { class: c }) + tx(x + 146, y + 34.5 + k * 9, t, { class: 't-w3' }); });
      s += tx(x + 98, y + 75, 'XD3-48R-E', { class: 't-w' });
      return { s, top, bot, ty: y + 13, by: y + h - 13 };
    },
    PS(x, y, w, h, l) {
      let s = rect(x + 1, y, w - 2, h, { class: 'b-g', rx: 3 }) + rect(x + 4, y + 22, w - 8, h - 44, { class: 'b-face2', rx: 2 });
      [10, 25].forEach(d => { s += screw(x + d, y + 9, 2.8); }); [7, 14, 21, 28].forEach(d => { s += screw(x + d, y + h - 9, 2.2); });
      s += cir(x + w / 2, y + 34, 2.4, { class: 'led-g' }) + cir(x + w / 2, y + 48, 3.6, { class: 'pot' }) + tx(x + w / 2, y + 64, l, { class: 't-s' });
      return { s, top: [[x + 10, 'C'], [x + 25, 'N']], bot: [[x + 7, 'DC'], [x + 14, 'DC'], [x + 21, 'V0'], [x + 28, 'V0']], ty: y + 9, by: y + h - 9 };
    },
    K(x, y, w, h, l, i, ver) {
      const xs = [9, 22.5, 36];
      let s = rect(x + 0.5, y, w - 1, 73.5, { class: 'b-lg', rx: 3 }) + rect(x + 2, y + 2, w - 4, 15, { class: 'b-sh', rx: 2 });
      xs.forEach(d => { s += screw(x + d, y + 9.5, 3.4); });
      s += rect(x + 12, y + 24, w - 24, 26, { class: 'b-win', rx: 2 }) + rect(x + 17, y + 30, w - 34, 6, { class: 'b-ind', rx: 1 });
      s += tx(x + w / 2, y + 62, l, { class: 't-k' });
      const oy = y + 73.5;
      s += rect(x + 0.5, oy, w - 1, h - 73.5, { class: 'b-ol', rx: 3 }) + cir(x + 15, oy + 22, 8, { class: 'dial-b' }) + ln(x + 15, oy + 22, x + 19, oy + 16, { class: 'ptr-w' });
      s += cir(x + 33, oy + 18, 4.6, { class: 'rst' }) + rect(x + 29, oy + 30, 9, 5, { class: 'btn', rx: 1 });
      xs.forEach(d => { s += screw(x + d, y + h - 8, 3.2); });
      s += screw(x + w - 4, oy + 42, 2);
      return { s, top: xs.map((d, k) => [x + d, ['L1', 'L2', 'L3'][k]]).concat([[x + 3, 'C'], [x + w - 3, ver === 'plc' ? 'DC' : 'C']]), bot: xs.map((d, k) => [x + d, ['L1', 'L2', 'L3'][k]]).concat([[x + w - 3, 'C']]), ty: y + 9.5, by: y + h - 8 };
    },
    E4AD(x, y, w, h, l) {
      let s = rect(x + 0.5, y, w - 1, h, { class: 'b-blk', rx: 3 }) + rect(x + 3, y + 3, w - 6, 18, { class: 'b-blk2', rx: 2 }) + rect(x + 3, y + h - 21, w - 6, 18, { class: 'b-blk2', rx: 2 });
      /* giả định: 24V+ 24V− ở hàng trên (về chân 24V của PLC), 8 chân tín hiệu ở hàng dưới (sang cầu đấu TA ngay hàng dưới) */
      const top = [], bot = [];
      [0, 1].forEach(k => { const xx = x + 12 + k * 10; s += cir(xx, y + 12, 1.8, { class: 'scr' }); top.push([xx, k ? 'V0' : 'DC']); });
      for (let k = 0; k < 8; k++) { const xx = x + 7 + k * (w - 14) / 7; s += cir(xx, y + h - 12, 1.8, { class: 'scr' }); bot.push([xx, '#ae3ec9']); }
      s += cir(x + 10, y + 34, 1.8, { class: 'led-g' }) + tx(x + w / 2, y + 58, 'XD-E4AD', { class: 't-w' }) + tag(x + w / 2, y + 76, l);
      return { s, top, bot, ty: y + 12, by: y + h - 12 };
    },
    TH(x, y, w, h, l) {
      let s = rect(x + 0.5, y, w - 1, h, { class: 'b-g', rx: 3 }) + cir(x + w / 2, y + 24, 10, { class: 'dial-b' }) + ln(x + w / 2, y + 24, x + w / 2 + 5, y + 16, { class: 'ptr-w' });
      s += screw(x + 10, y + h - 9, 2.6) + screw(x + w - 10, y + h - 9, 2.6) + tx(x + w / 2, y + 45, '35°C', { class: 't-s' });
      return { s, top: [], bot: [[x + 10, 'C'], [x + w - 10, 'C']], ty: y + 9, by: y + h - 9 };
    },
    /* rơ le mỏng 6,2 mm (G2RV): cuộn A1 A2 trên, tiếp điểm 11 14 dưới */
    RLY(x, y, w, h, l) {
      let s = rect(x + 0.3, y, w - 0.6, h, { class: 'b-blk', rx: 1.5 }) + rect(x + 1, y + 18, w - 2, h - 36, { class: 'b-blk2', rx: 1 });
      s += cir(x + w / 2, y + 26, 1.3, { class: 'led-g' }) + tx(x + w / 2, y + h / 2 + 4, l, { class: 't-w', 'font-size': 5, transform: `rotate(-90 ${x + w / 2} ${y + h / 2})` });
      return { s, top: [[x + 1.6, 'DC'], [x + 4.6, 'V0']], bot: [[x + 1.6, 'C'], [x + 4.6, 'DC']], ty: y + 7, by: y + h - 7 };
    },
    /* cầu đấu cầu chì 5 × 20 nắp lật */
    FT(x, y, w, h, l) {
      let s = rect(x + 0.3, y, w - 0.6, h, { class: 'b-g', rx: 1.5 }) + rect(x + 1.2, y + 20, w - 2.4, h - 40, { class: 'b-blk2', rx: 1 });
      s += screw(x + w / 2, y + 7, 2.2) + screw(x + w / 2, y + h - 7, 2.2) + tx(x + w / 2, y + h / 2 + 3, l, { class: 't-w', 'font-size': 5, transform: `rotate(-90 ${x + w / 2} ${y + h / 2})` });
      return { s, top: [[x + w / 2, 'C']], bot: [[x + w / 2, 'C']], ty: y + 7, by: y + h - 7 };
    },
    UA(x, y, w, h) {
      const s = rect(x + 0.5, y + 2, w - 1, h - 4, { class: 'b-lg', rx: 2 }) + screw(x + w / 2, y + 9, 2.4) + screw(x + w / 2, y + h - 9, 2.4);
      return { s, top: [[x + w / 2, 'C']], bot: [[x + w / 2, 'C']], ty: y + 9, by: y + h - 9 };
    }
  };

  /* màu dây từng cầu đấu */
  function tsColors(ver, ri, part) {
    const lab = part.lab;
    if (lab.indexOf('U V W') >= 0) {           // cầu đấu ra motor: U V W PE từng motor
      const out = [];
      for (let k = 0; k < part.n / 3; k++) out.push('L1', 'L2', 'L3', 'PE');
      return out;
    }
    const rep = (pat) => { const out = []; pat.forEach(([c, k]) => { for (let j = 0; j < k; j++) out.push(c); }); for (let j = 0; j < (part.pe || 0); j++) out.push('PE'); return out; };
    if (/^TA/.test(lab)) return ['C', 'N', 'PE', ...Array(10).fill('#ae3ec9'), '#adb5bd', '#adb5bd', '#868e96'];   /* 1 = 106, 2 = N, 3 = PE, 4–13 tín hiệu, 14–15 dự phòng, SH */
    if (/^TF/.test(lab)) return rep([['FL', 6]]);
    if (/^TC/.test(lab)) return rep([['C', 5], ['V0', 5]]);
    if (/^TB/.test(lab)) return rep([['L1', 7], ['L2', 7], ['L3', 7], ['N', 6], ['#adb5bd', 1]]);
    const pat = ver === 'plc' ? [['L1', 1], ['L2', 1], ['L3', 1], ['C', 14], ['N', 10], ['DC', 12], ['FL', 6]] : [['L1', 1], ['L2', 1], ['L3', 1], ['C', 20], ['N', 12], ['FL', 6]];
    return rep(pat);
  }

  /* ---------- toàn cảnh ---------- */
  function view(ver, H, W) {
    const p = C().plate(ver, H, W), d = C().door(ver, H, W);
    const ox = R.plateIn / 2, oy = R.plateIn / 2;         // góc tấm gắn trong toạ độ thân
    const X = px => ox + px, Y = py => oy + py;
    const DX0 = -(d.wi + 60), DY0 = R.innerIn;
    const items = [];
    let s = '<defs>' +
      '<linearGradient id="gPl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe2db"/><stop offset="1" stop-color="#c5c9c1"/></linearGradient>' +
      '<linearGradient id="gRail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f3f5"/><stop offset=".5" stop-color="#aeb6bd"/><stop offset="1" stop-color="#e3e7ea"/></linearGradient>' +
      '<linearGradient id="gDuct" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9cfd4"/><stop offset="1" stop-color="#a9b0b6"/></linearGradient>' +
      '<linearGradient id="gDuctV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9cfd4"/><stop offset="1" stop-color="#a9b0b6"/></linearGradient>' +
      '<linearGradient id="gBlk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#454b51"/><stop offset="1" stop-color="#22262a"/></linearGradient>' +
      '<linearGradient id="gLg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d3d8dc"/></linearGradient>' +
      '<linearGradient id="gFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f7f4" stop-opacity="0"/><stop offset="1" stop-color="#f7f7f4"/></linearGradient>' +
      '<filter id="sh" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="2.5" dy="3.5" stdDeviation="2.2" flood-opacity=".35"/></filter>' +
      '</defs>';

    /* thân tủ, hốc, tấm gắn */
    s += rect(0, 0, W, H, { class: 'frame', rx: 6 }) + rect(18, 18, W - 36, H - 36, { class: 'cav', rx: 3 });
    s += rect(X(0), Y(0), p.pw, p.ph, { fill: 'url(#gPl)', class: 'plate2', filter: 'url(#sh)' });
    [[16, 16], [p.pw - 16, 16], [16, p.ph - 16], [p.pw - 16, p.ph - 16]].forEach(([a, b]) => { s += cir(X(a), Y(b), 4, { class: 'bolt' }); });
    s += tx(W / 2, -16, 'Thân tủ: tấm gắn thiết bị ' + p.pw + ' × ' + p.ph, { class: 'vt2' });
    items.push({ k: 'plate', box: [X(0), Y(0), p.pw, p.ph], low: 1 });

    /* máng răng lược */
    const last = p.rows[p.rows.length - 1], vy2 = last.y + last.h + 15;
    const duct = (x, y, w, h, vert) => {
      let g = rect(x, y, w, h, { fill: vert ? 'url(#gDuctV)' : 'url(#gDuct)', class: 'duct2', rx: 2 });
      if (vert) { for (let yy = y + 6; yy < y + h - 8; yy += 12) g += rect(x, yy, 5, 6, { class: 'slot' }) + rect(x + w - 5, yy, 5, 6, { class: 'slot' }); g += rect(x + w / 2 - 6, y, 12, h, { class: 'lid' }); }
      else { for (let xx = x + 6; xx < x + w - 8; xx += 12) g += rect(xx, y, 6, 5, { class: 'slot' }) + rect(xx, y + h - 5, 6, 5, { class: 'slot' }); g += rect(x, y + h / 2 - 6, w, 12, { class: 'lid' }); }
      return g;
    };
    let ducts = duct(X(0), Y(15), R.vDuct, vy2 - 15, 1) + duct(X(p.pw - R.vDuct), Y(15), R.vDuct, vy2 - 15, 1);
    p.ducts.forEach(dd => { ducts += duct(X(R.vDuct), Y(dd.y), p.pw - 2 * R.vDuct, dd.h, 0); });
    items.push({ k: 'duct', box: [X(R.vDuct), Y(p.ducts[1].y), p.pw - 2 * R.vDuct, p.ducts[1].h] });

    /* ray, thiết bị, dây */
    let rails = '', devs = '', wires = '', fieldTop = [], atTop = [];
    /* trạm đo AT-01 lắp sau: AD1–AD3, F10, cầu đấu TA chỉ chừa chỗ (nét đứt), không dây */
    const LATER = ver === 'plc' && !!(G.TU.LATER && G.TU.LATER.at01), LIDS = ['AD1', 'AD2', 'AD3', 'F10'];
    const later = (x, y, w, h, l1, l2) => rect(x, y, w, h, { class: 'later', rx: 2 }) + (w > 20 ? tx(x + w / 2, y + h / 2 - 2, l1, { class: 't-m' }) + tx(x + w / 2, y + h / 2 + 12, l2, { class: 't-s' }) : '');
    const IN = G.TU.MOT;
    p.rows.forEach((r, ri) => {
      const ym = Y(r.y + r.h / 2), up = Y(p.ducts[ri].y + p.ducts[ri].h), dn = p.ducts[ri + 1] ? Y(p.ducts[ri + 1].y) : null;
      let rr = rect(X(p.railX) - 5, ym - 17.5, p.L + 10, 35, { fill: 'url(#gRail)', class: 'rail2' });
      for (let xx = X(p.railX) + 6; xx < X(p.railX) + p.L - 10; xx += 25) rr += rect(xx, ym - 2.6, 15, 5.2, { class: 'rslot', rx: 2.6 });
      rails += rr;
      devs += `<g filter="url(#sh)">`;
      r.parts.forEach(pt => {
        const x0 = X(p.railX + pt.x);
        if (pt.key === 'TS' && LATER && /^TA/.test(pt.lab)) {
          devs += `<g class="dv" data-k="TSa">${later(x0, ym - 29, pt.w, 58, 'TA · chừa chỗ', 'lắp sau')}${rect(x0, ym - 29, pt.w, 58, { class: 'hit' })}</g>`;
          items.push({ k: 'TSa', box: [x0, ym - 29, pt.w, 58] });
        } else if (pt.key === 'TS') {
          const cols = tsColors(ver, ri, pt), y0 = ym - 25, x1 = x0 + R.endTS / 2;
          let g = rect(x0, y0 - 4, 8, 58, { class: 'endst', rx: 1.5 }) + rect(x0 + 8, y0, 2.5, 50, { class: 'endpl' });
          cols.forEach((c, k) => {
            const bx = x1 + k * DEV.TB.w, cx = bx + DEV.TB.w / 2, pe = c === 'PE';
            g += rect(bx, y0, DEV.TB.w, 50, { class: pe ? 'tbpe' : 'tb2' }) + (pe ? rect(bx + 1.6, y0, 2, 50, { class: 'tbpey' }) : '') + cir(cx, y0 + 7, 1.8, { class: 'scr' }) + cir(cx, y0 + 43, 1.8, { class: 'scr' });
            wires += wire(cx, up, y0 + 7, c === 'FL' ? 'DC' : c);
            if (c === 'FL' || pt.lab.indexOf('U V W') >= 0) fieldTop.push({ x: cx, y: y0 + 43, c, row: ri, k });
            if (/^TA/.test(pt.lab) && k < 13) atTop.push({ x: cx, y: y0 + 43, c, k });
          });
          const xe = x1 + cols.length * DEV.TB.w;
          g += rect(x1, y0 + 19, cols.length * DEV.TB.w, 10, { class: 'mark' }) + tx((x1 + xe) / 2, y0 + 27, pt.lab, { class: 't-m' });
          g += rect(xe, y0, 2.5, 50, { class: 'endpl' }) + rect(xe + 2.5, y0 - 4, 8, 58, { class: 'endst', rx: 1.5 });
          const k = pt.lab.indexOf('U V W') >= 0 ? 'TSm' : /^TA/.test(pt.lab) ? 'TSa' : 'TSc';
          devs += `<g class="dv" data-k="${k}">${g}${rect(x0, y0 - 4, pt.w, 58, { class: 'hit' })}</g>`;
          items.push({ k, box: [x0, y0 - 4, pt.w, 58] });
        } else {
          devs += rect(x0 + 1, ym - 12, 8, 24, { class: 'endst', rx: 1.5 }) + rect(x0 + pt.w - 9, ym - 12, 8, 24, { class: 'endst', rx: 1.5 });
          pt.items.forEach((it, ii) => {
            const fx = X(p.railX + it.x), fy = ym - it.h / 2, key = it.ua ? 'UA' : pt.key;
            if (LATER && LIDS.includes(it.l)) {
              devs += `<g class="dv" data-k="${it.l}">${later(fx, fy, it.w, it.h, it.l, 'lắp sau')}${rect(fx, fy, it.w, it.h, { class: 'hit' })}</g>`;
              items.push({ k: it.l, box: [fx, fy, it.w, it.h] });
              return;
            }
            const o = DR[key](fx, fy, it.w, it.h, it.l, ii, ver);
            const kk = it.ua ? 'UA' : it.l;
            devs += `<g class="dv" data-k="${kk}">${o.s}${rect(fx, fy, it.w, it.h, { class: 'hit' })}</g>`;
            items.push({ k: kk, box: [fx, fy, it.w, it.h] });
            o.top.forEach(([wx, c]) => { wires += wire(wx, up, o.ty, c); });
            if (dn) o.bot.forEach(([wx, c]) => { wires += wire(wx, o.by, dn, c); });
          });
        }
      });
      devs += '</g>';
      s += tx(W + 14, ym + 5, 'H' + (ri + 1), { class: 'rowl2' });
    });
    s += rails + wires + ducts + devs;

    /* đáy: ốc siết cáp, cáp đi lên */
    const gy = H - 22, x0g = W / 2 - 230;
    let cab = '', gl = '';
    const gland = (x, yb, r, cls) => path(`M${n(x - r)} ${n(yb)} a${r} ${r * 0.8} 0 0 1 ${2 * r} 0 z`, { class: cls || 'gland2' }) + rect(x - r - 2, yb, 2 * r + 4, 7, { class: 'nut' });
    /* 11 cáp motor (hàng sau) */
    const mt = fieldTop.filter(f => f.c !== 'FL');
    for (let k = 0; k < 11; k++) {
      const gx = x0g + k * 46, cores = mt.slice(k * 4, k * 4 + 4);
      if (cores.length < 4) continue;
      const cx = (cores[0].x + cores[3].x) / 2, jy = cores[0].y + 52;
      cab += path(`M${n(gx)} ${n(H + 40)} L${n(gx)} ${n(gy - 10)} C${n(gx)} ${n(gy - 70)} ${n(cx)} ${n(jy + 70)} ${n(cx)} ${n(jy)}`, { class: 'cbl' });
      cores.forEach((c, j) => { cab += path(`M${n(cx - 4.5 + j * 3)} ${n(jy)} L${n(c.x)} ${n(c.y + 14)} L${n(c.x)} ${n(c.y)}`, { class: c.c === 'PE' ? 'core cpe' : 'core', stroke: COL[c.c] || '#2b8a3e' }); });
      gl += gland(gx, gy - 6, 12);
    }
    items.push({ k: 'cblM', box: [x0g - 12, gy - 60, 11 * 46, 60] });
    /* hàng trước: nguồn, 3 phao, PE, 3 dự phòng */
    const fx = k => x0g + 23 + k * 58;
    /* cáp nguồn: lên máng đứng trái */
    const vdX = X(R.vDuct / 2), vdBot = Y(vy2);
    cab += path(`M${n(fx(0))} ${n(H + 40)} L${n(fx(0))} ${n(gy - 4)} C${n(fx(0))} ${n(gy - 90)} ${n(vdX)} ${n(vdBot + 90)} ${n(vdX)} ${n(vdBot)}`, { class: 'cblP' });
    items.push({ k: 'cblP', box: [vdX - 10, vdBot, fx(0) - vdX + 20, gy - vdBot] });
    /* 3 cáp phao: vào máng giữa H3 và H4, lõi chui trong máng lên cầu đấu phao */
    const fl = fieldTop.filter(f => f.c === 'FL'), dIdx = p.rows.length - 1, dTop = Y(p.ducts[dIdx].y), dBot = dTop + p.ducts[dIdx].h;
    [1, 2, 3].forEach((k, j) => {
      const ex = X(p.railX) + mt.length * 0 + 330 + j * 22;
      cab += path(`M${n(fx(k))} ${n(H + 40)} L${n(fx(k))} ${n(gy - 4)} C${n(fx(k))} ${n(gy - 80)} ${n(ex)} ${n(dBot + 120)} ${n(ex)} ${n(dBot)}`, { class: 'cblF' });
      const pair = fl.slice(j * 2, j * 2 + 2);
      pair.forEach((c, q) => { cab += path(`M${n(c.x)} ${n(dTop)} L${n(c.x)} ${n(c.y)}`, { class: 'core', stroke: q ? COL.N : COL.L1 }); });
    });
    if (fl.length) items.push({ k: 'cblF', box: [fx(1) - 10, dBot, X(p.railX) + 400 - fx(1), gy - dBot] });
    /* dây đất từ cọc nối đất về thanh PE */
    const pbx = W - 25 - 150, pby = H - 80;
    cab += path(`M${n(fx(4))} ${n(H + 40)} L${n(fx(4))} ${n(gy - 4)} C${n(fx(4))} ${n(pby + 10)} ${n(pbx)} ${n(pby + 30)} ${n(pbx + 20)} ${n(pby + 6)}`, { class: 'wpeT' }) +
      path(`M${n(fx(4))} ${n(H + 40)} L${n(fx(4))} ${n(gy - 4)} C${n(fx(4))} ${n(pby + 10)} ${n(pbx)} ${n(pby + 30)} ${n(pbx + 20)} ${n(pby + 6)}`, { class: 'wpeT2' });
    let pb = rect(pbx, pby - 6, 120, 14, { class: 'cu', rx: 2 });
    for (let k = 0; k < 7; k++) pb += screw(pbx + 12 + k * 16, pby + 1, 3);
    pb += path(`M${n(pbx + 108)} ${n(pby - 6)} C${n(pbx + 108)} ${n(pby - 60)} ${n(X(p.pw - 20))} ${n(pby - 40)} ${n(X(p.pw - 20))} ${n(Y(vy2))}`, { class: 'wpeT' }) +
      path(`M${n(pbx + 108)} ${n(pby - 6)} C${n(pbx + 108)} ${n(pby - 60)} ${n(X(p.pw - 20))} ${n(pby - 40)} ${n(X(p.pw - 20))} ${n(Y(vy2))}`, { class: 'wpeT2' });
    items.push({ k: 'PEbar', box: [pbx, pby - 6, 120, 14] });
    [1, 2, 3, 4].forEach(k => { gl += gland(fx(k), gy, k === 4 ? 9 : 9); });
    gl += gland(fx(0), gy, 14);
    /* 2 cáp tủ đo AT-01 (nguồn, tín hiệu chống nhiễu): đi máng đứng phải, xa dây động lực, lên cầu đấu TA */
    if (atTop.length) {
      const vrX = X(p.pw - R.vDuct / 2);
      [[5, atTop.slice(0, 3), 'cblF'], [6, atTop.slice(3), 'cblS']].forEach(([k, cores, cl], j) => {
        const ex = vrX - 6 + j * 12, ty = cores[0].y + 30;
        cab += path(`M${n(fx(k))} ${n(H + 40)} L${n(fx(k))} ${n(gy - 4)} C${n(fx(k))} ${n(gy - 80)} ${n(ex)} ${n(vdBot + 90)} ${n(ex)} ${n(vdBot)} L${n(ex)} ${n(ty)}`, { class: cl });
        cores.forEach(c => { cab += path(`M${n(ex)} ${n(ty)} L${n(c.x)} ${n(ty)} L${n(c.x)} ${n(c.y)}`, { class: c.c === 'PE' ? 'core cpe' : 'core', stroke: COL[c.c] || c.c }); });
        gl += gland(fx(k), gy, 11);
      });
      items.push({ k: 'cblA', box: [fx(5) - 12, Y(p.rows[2].y), vrX - fx(5) + 24, gy - Y(p.rows[2].y)] });
    } else [5, 6].forEach(k => { gl += gland(fx(k), gy, 11, 'gland2 cap'); });
    gl += gland(fx(7), gy, 11, 'gland2 cap');
    items.push({ k: 'gland', box: [x0g - 12, gy - 20, 470, 30] });
    s += cab + `<g class="dv" data-k="PEbar">${pb}${rect(pbx, pby - 6, 120, 14, { class: 'hit' })}</g>` + gl;
    s += rect(-10, H, W + 20, 48, { fill: 'url(#gFade)' });
    s += rect(0, H - 18, W, 18, { class: 'botp' });

    /* ---------- mặt sau cánh trong (đã mở, nhìn từ phía sau) ---------- */
    const mx = x => DX0 + (d.wi - x), my = y => DY0 + y;
    let dr = rect(DX0, DY0, d.wi, d.hi, { class: 'idoorR', rx: 4, filter: 'url(#sh)' }) + rect(DX0 + 14, DY0 + 14, d.wi - 28, d.hi - 28, { class: 'idoorF', rx: 3 });
    dr += tx(DX0 + d.wi / 2, -16, 'Mặt sau cánh trong (mở ra, nhìn từ phía sau)', { class: 'vt2' });
    /* bản lề */
    [0.15, 0.5, 0.85].forEach(f => { const yy = DY0 + d.hi * f; dr += rect(-66, yy - 30, 14, 60, { class: 'hingeR', rx: 2 }) + rect(-52, yy - 4, 52, 8, { class: 'hingeA' }) + rect(0, yy - 30, 12, 60, { class: 'hingeR', rx: 2 }); });
    /* máng trên cửa (gần bản lề) */
    const ddx = -102, dd0 = DY0 + 70, dd1 = DY0 + d.hi - 90;
    let dwires = '', ddev = '';
    const bundle = (y, xa) => path(`M${n(xa)} ${n(y)} L${n(ddx)} ${n(y)}`, { class: 'bund' }) + (() => { let t = ''; for (let xx = xa + 30; xx < ddx - 10; xx += 70) t += rect(xx, y - 6, 4, 12, { class: 'tie' }); return t; })();
    /* đèn pha */
    d.lamps.forEach((l, i) => {
      const X0 = mx(l.x), Y0 = my(l.y);
      ddev += `<g class="dv" data-k="rLamp">${cir(X0, Y0, 14, { class: 'rl-body' })}${rect(X0 - 10, Y0 - 12, 20, 24, { class: 'rl-led', rx: 2 })}${screw(X0 - 4.5, Y0 - 5, 2.2)}${screw(X0 + 4.5, Y0 - 5, 2.2)}${rect(X0 - 14, Y0 - 14, 28, 28, { class: 'hit' })}</g>`;
      dwires += path(`M${n(X0)} ${n(Y0 + 8)} C${n(X0)} ${n(Y0 + 30)} ${n(ddx - 30)} ${n(Y0 + 10)} ${n(ddx)} ${n(Y0 + 14)}`, { class: 'wr', stroke: COL.C });
      items.push({ k: 'rLamp', box: [X0 - 14, Y0 - 14, 28, 28] });
    });
    /* màn hình */
    if (d.hmi) {
      const hx = mx(d.hmi.x + d.hmi.w), hy = my(d.hmi.y), hw = d.hmi.w, hh = d.hmi.h;
      let g = rect(hx, hy, hw, hh, { class: 'hmiR', rx: 4 }) + rect(hx + 10, hy + 10, hw - 20, hh - 20, { class: 'hmiR2', rx: 3 });
      for (let k = 0; k < 9; k++) g += rect(hx + 30 + k * 16, hy + 26, 8, 60, { class: 'rib', rx: 2 });
      g += rect(hx + hw - 70, hy + hh - 44, 56, 18, { class: 'b-port', rx: 2 }) + tx(hx + hw - 42, hy + hh - 16, 'COM', { class: 't-w2' });
      g += rect(hx + 16, hy + hh - 42, 24, 14, { class: 'grnTB', rx: 1.5 }) + tx(hx + 28, hy + hh - 16, '24V', { class: 't-w2' });
      g += tag(hx + hw / 2, hy + 108, 'TG765');
      [[4, 20], [hw - 12, 20], [4, hh - 40], [hw - 12, hh - 40]].forEach(([a, b]) => { g += rect(hx + a - 3, hy + b, 14, 14, { class: 'clamp' }); });
      ddev += `<g class="dv" data-k="HMI">${g}${rect(hx, hy, hw, hh, { class: 'hit' })}</g>`;
      items.push({ k: 'HMI', box: [hx, hy, hw, hh] });
      dwires += path(`M${n(hx + 28)} ${n(hy + hh - 28)} C${n(hx + 28)} ${n(hy + hh + 10)} ${n(ddx - 40)} ${n(hy + hh)} ${n(ddx)} ${n(hy + hh - 10)}`, { class: 'wr', stroke: COL.DC });
      dwires += path(`M${n(hx + hw - 42)} ${n(hy + hh - 30)} C${n(hx + hw - 42)} ${n(hy + hh + 20)} ${n(ddx - 20)} ${n(hy + hh + 6)} ${n(ddx)} ${n(hy + hh)}`, { class: 'comc' });
    }
    /* khối motor */
    const rowsY = [...new Set(d.blocks.map(b => b.y))];
    rowsY.forEach(by => {
      const bl = d.blocks.filter(b => b.y === by), yb = my(by + 84);
      const xa = Math.min(...bl.map(b => mx(b.x))) - 40;
      dwires += bundle(yb, xa);
    });
    d.blocks.forEach(b => {
      const X0 = mx(b.x), yL = my(b.y + 46), yS = my(b.y + 120), yb = my(b.y + 84);
      [-22.5, 22.5].forEach((dx, j) => {
        const lx = X0 + dx;
        ddev += `<g class="dv" data-k="rLamp">${cir(lx, yL, 14, { class: 'rl-body' })}${rect(lx - 10, yL - 12, 20, 24, { class: j ? 'rl-led' : 'rl-led g', rx: 2 })}${screw(lx - 4.5, yL - 5, 2.2)}${screw(lx + 4.5, yL - 5, 2.2)}${rect(lx - 14, yL - 14, 28, 28, { class: 'hit' })}</g>`;
        dwires += path(`M${n(lx - 4.5)} ${n(yL + 6)} L${n(lx - 4.5)} ${n(yb)}`, { class: 'wr', stroke: COL.C }) + path(`M${n(lx + 4.5)} ${n(yL + 6)} L${n(lx + 4.5)} ${n(yb)}`, { class: 'wr', stroke: COL.N });
      });
      let g = cir(X0, yS, 17, { class: 'rs-col' }) + rect(X0 - 18, yS - 16, 16, 32, { class: 'rs-blk', rx: 2 }) + rect(X0 + 2, yS - 16, 16, 32, { class: 'rs-blk', rx: 2 });
      [[-10, -10], [-10, 10], [10, -10], [10, 10]].forEach(([a, c]) => { g += screw(X0 + a, yS + c, 2.2); });
      g += rect(X0 - 18, yS - 3, 36, 6, { class: 'rs-band' });
      ddev += `<g class="dv" data-k="rSel">${g}${rect(X0 - 18, yS - 17, 36, 34, { class: 'hit' })}</g>`;
      [-10, -4, 4, 10].forEach((a, j) => { dwires += path(`M${n(X0 + a)} ${n(yS - 14)} L${n(X0 + a)} ${n(yb)}`, { class: 'wr', stroke: j === 3 && ver === 'plc' ? COL.DC : COL.C }); });
      ddev += tx(X0, my(b.y + 12), b.m.n, { class: 't-m2' });
    });
    dr += dwires + rect(ddx, dd0, 25, dd1 - dd0, { fill: 'url(#gDuctV)', class: 'duct2', rx: 2 });
    for (let yy = dd0 + 6; yy < dd1 - 8; yy += 12) dr += rect(ddx, yy, 4, 6, { class: 'slot' });
    dr += `<g filter="url(#sh)">${ddev}</g>`;
    items.push({ k: 'dduct', box: [ddx, dd0, 25, dd1 - dd0] });
    /* bó dây sang thân tủ (ống ruột gà xoắn) */
    const hy0 = DY0 + d.hi * 0.36, hy1 = Y(260);
    const hp = `M${n(ddx + 25)} ${n(hy0)} C${n(-20)} ${n(hy0)} ${n(-30)} ${n(hy1)} ${n(X(R.vDuct / 2) - 8)} ${n(hy1)}`;
    dr += `<g class="dv" data-k="harn">${path(hp, { class: 'harn' })}${path(hp, { class: 'harn2' })}${path(hp, { class: 'hit hitp' })}</g>`;
    items.push({ k: 'harn', box: [ddx, hy0 - 10, X(R.vDuct) - ddx, hy1 - hy0 + 20] });
    /* dây đồng bện nối đất cánh */
    const sy = DY0 + d.hi - 40;
    dr += `<g class="dv" data-k="strap">${path(`M${n(-110)} ${n(sy)} C${n(-60)} ${n(sy + 30)} ${n(-20)} ${n(sy + 20)} ${n(10)} ${n(sy - 10)}`, { class: 'strap' })}${path(`M${n(-110)} ${n(sy)} C${n(-60)} ${n(sy + 30)} ${n(-20)} ${n(sy + 20)} ${n(10)} ${n(sy - 10)}`, { class: 'hit hitp' })}</g>`;
    s = dr + s;

    const vb = [DX0 - 20, -40, -DX0 + W + 80, H + 100];
    return { svg: `<svg viewBox="${vb.map(n).join(' ')}" class="dw inside" role="img" aria-label="Bên trong tủ khi mở 2 cánh: mặt sau cánh trong và tấm gắn thiết bị">${s}</svg>`, items };
  }

  /* thông tin khi bấm vào thiết bị */
  function info(ver, H, W) {
    const p = C().plate(ver, H, W), plc = ver === 'plc';
    const I = {
      plate: ['Tấm gắn thiết bị', `${p.pw} × ${p.ph} mm, tôn mạ kẽm 2,5 mm`, 'Bắt trên 4 bát cách vách sau 20 mm. Toàn bộ thiết bị gắn trên ray DIN 35, dây đi trong máng răng lược.'],
      duct: ['Máng răng lược', 'Đứng 40 × 60 hai bên, ngang 60 × 60 giữa các hàng', 'Dây ra vào qua khe răng lược, đậy nắp sau khi đấu. Chừa trống khoảng 30 % máng để sau này thêm dây.'],
      QF0: ['QF0 · CB tổng 3 pha 30A', 'LS ABN53c · 75 × 130 × 60 mm', 'Cáp nguồn 4 × 6 mm² vào từ đáy, đi trong máng đứng bên trái lên, đấu thẳng vào 3 đầu trên. Đầu dưới ra cầu đấu chung L1 L2 L3.'],
      F1: ['F1 · cầu chì 2A', 'Đế 10 × 38, rộng 18 mm', 'Pha L1 cho đèn HL1 và cho KP đo pha.'],
      F2: ['F2 · cầu chì 2A', 'Đế 10 × 38', 'Pha L2 cho đèn HL2 và KP.'],
      F3: ['F3 · cầu chì 2A', 'Đế 10 × 38', 'Pha L3 cho đèn HL3 và KP.'],
      F4: ['F4 · cầu chì 6A', 'Đế 10 × 38', 'Mạch điều khiển 220V: dây 1 → KP 11-14 → dừng khẩn SB0 → dây 3 nuôi các contactor.'],
      F7: ['F7 · cầu chì 2A', 'Đế 10 × 38, loại gG', 'Dây 107: cầu chì riêng cho quạt qua thermostat TH1. Quạt hoặc dây quạt chập chỉ đứt F7, PLC và màn vẫn chạy.'],
      F5: ['F5 · cầu chì 2A', 'Đế 10 × 38, loại gG', plc ? 'Cấp PLC và nguồn 24V của màn. Lấy trước dừng khẩn nên nhấn dừng khẩn PLC và màn vẫn chạy, vẫn báo lỗi.' : 'Cấp 2 timer tuần và quạt. Lấy trước dừng khẩn nên đồng hồ timer không mất giờ.'],
      F6: ['F6 · cầu chì 2A', 'Đế 10 × 38', 'Dây 106: nguồn 220V sang tủ đo AT-01 qua cầu đấu TA:1. Lấy trước dừng khẩn nên nhấn dừng khẩn đầu dò vẫn đo.'],
      TH1: ['TH1 · thermostat làm mát', 'KTS 011 · 33 × 60 × 43 mm, tiếp điểm thường hở', 'Dây 107 từ F7 vào; nối tiếp dây L của quạt: tủ nóng tới 35 °C thì đóng cho quạt chạy, nguội khoảng 28 °C thì mở. Vặn núm đặt 35 °C.'],
      AD1: ['AD1 · module analog XD-E4AD · LẮP SAU (đợt này chừa chỗ)', '63 × 108 × 89,9 mm · 4 kênh', 'Kênh 0–3: pH, nhiệt độ, clo dư, độ màu từ tủ đo AT-01 (TA:4–11). Nguồn 24V lấy từ chân 24V của PLC; cáp mở rộng cắm từ PLC sang.'],
      AD2: ['AD2 · module analog XD-E4AD · LẮP SAU', '63 × 108 × 89,9 mm', 'Kênh 0: TSS (TA:12–13). Kênh 1–3 dự phòng. Nguồn 24V nối tiếp từ AD1.'],
      AD3: ['AD3 · module analog XD-E4AD · LẮP SAU', '63 × 108 × 89,9 mm', '4 kênh dự phòng (ORP, mức điều hòa, COD, amoni theo bản vẽ AT-01). Nguồn 24V nối tiếp từ AD2.'],
      KP: ['KP · rơ le bảo vệ pha', 'RM22TR33 · rộng 22,5 mm', 'Mất pha hoặc sai thứ tự pha: tiếp điểm 11-14 mở, cắt toàn bộ mạch điều khiển 220V.' + (plc ? ' Tiếp điểm 21-24 báo pha tốt về PLC.' : '')],
      KF1: ['KF1 · rơ le phao hố gom', 'MY2N 220VAC + đế PYF08A', 'Phao LS1 đóng thì KF1 hút, cho bơm hố gom chạy khi công tắc ở Tự động.'],
      KF2: ['KF2 · rơ le phao bể điều hòa', 'MY2N 220VAC + đế PYF08A', 'Phao LS2 đóng thì KF2 hút, cấp điện cho timer đôi TT1 luân phiên 2 bơm điều hòa.'],
      KF3: ['KF3 · rơ le phao bể khử trùng', 'MY2N 220VAC + đế PYF08A', 'Phao LS3 đóng thì KF3 hút, 2 bơm cột lọc chạy song song.'],
      ...(plc ? {
        F8: ['F8 · cầu chì T2A (chậm)', 'Cầu đấu cầu chì 5 × 20, kẹp cuối dải TC', 'Dây 3 → dây 3Y chỉ cấp cho 7 chân chung ngõ ra COM0–COM6 của PLC. Tiếp điểm rơ le trong PLC chịu 3 A: dây phía sau ngõ ra chập thì F8 đứt trước, PLC không cháy tiếp điểm. Tay (SA 23-24) và đèn vẫn lấy dây 3 qua F4.'],
        F9: ['F9 · cầu chì F0,5A (nhanh)', 'Cầu đấu cầu chì 5 × 20, kẹp cuối dải TC', 'Dây 24L: 24V của nguồn PS1 ra 3 phao. Cáp phao bị dập, chạm nước hoặc chạm cáp bơm thì F9 đứt, PLC không bị ảnh hưởng vì phao không nối vào PLC.'],
        F10: ['F10 · cầu chì F0,5A (nhanh) · LẮP SAU cùng trạm đo', 'Cầu đấu cầu chì 5 × 20, kẹp cuối dải TA', 'Dây 24P (chân 24V của PLC) → F10 → dây 24A cấp nguồn 3 module XD-E4AD. Chập dây 24V module thì F10 đứt, nguồn 24V trong PLC không phải gánh.'],
        KF1: ['KF1 · rơ le cách ly phao LS1', 'Omron G2RV-SR500-AP DC24 · rộng 6,2 mm, tiếp điểm mạ vàng', 'Cuộn A1-A2: phao LS1 (24V của PS1 qua F9). Tiếp điểm khô 11-14: COM của PLC → X0. Cáp phao ra bể không chạm PLC.'],
        KF2: ['KF2 · rơ le cách ly phao LS2', 'Omron G2RV-SR500-AP DC24 · rộng 6,2 mm, tiếp điểm mạ vàng', 'Cuộn: phao LS2. Tiếp điểm 11-14 → X1 (bơm điều hòa A/B).'],
        KF3: ['KF3 · rơ le cách ly phao LS3', 'Omron G2RV-SR500-AP DC24 · rộng 6,2 mm, tiếp điểm mạ vàng', 'Cuộn: phao LS3. Tiếp điểm 11-14 → X32 (2 bơm cột lọc).']
      } : {}),
      TT1: ['TT1 · timer đôi', 'H3CR-F8 + đế P2CF-08', 'Luân phiên bơm điều hòa A và B theo thời gian ON/OFF cài trên 2 núm.'],
      TT2: ['TT2 · timer đôi', 'H3CR-F8 + đế P2CF-08', 'Luân phiên máy thổi khí 1 và 2.'],
      DTS1: ['DTS1 · timer tuần', 'DTS-100 (kích thước ước đoán)', 'Lịch chạy bơm bùn.'],
      DTS2: ['DTS2 · timer tuần', 'DTS-100 (kích thước ước đoán)', 'Lịch chạy motor khuấy hóa chất.'],
      PLC: ['PLC Xinje XD3-48R-E', 'Dài 177,2 mm · 28 vào, 20 ra rơ le', 'Hàng ốc trên: L, N, FG (dây vàng–xanh về thanh PE), ngõ vào X và 2 chân COM (dây trắng, 0V nội của PLC). Ngõ vào chỉ nhận tiếp điểm khô nối về COM, không bao giờ đưa 220V hay 24V ngoài vào. Hàng dưới: 24V, 0V nguồn cảm biến (qua F10 ra 3 module), các chân COM0–COM6 (cùng nhận dây 3Y sau F8) và ngõ ra Y (dây đỏ 220V) tới công tắc từng motor. Cổng RS232 (COM1) nối màn TG765, chỉ cắm khi đã tắt nguồn.'],
      PS1: ['PS1 · nguồn 24VDC', 'HDR-30-24 · 35 × 90 mm', plc ? 'Nguồn 24V riêng: màn TG765 và mạch phao (qua F9 → 3 phao → cuộn KF1–KF3). Tách khỏi nguồn 24V trong PLC nên sự cố cáp phao không lan vào PLC.' : 'Nguồn riêng cho màn TG765.'],
      TSa: ['Cầu đấu trạm đo TA · LẮP SAU (đợt này chừa chỗ)', '16 cái 2,5 mm² (cái số 3 là PE kẹp ray)', '1 = dây 106, 2 = N, 3 = PE, 4–13 = 5 tín hiệu 4–20 mA, 14–15 dự phòng, SH = lưới chống nhiễu nối thanh PE. Hai cáp AT-01 vào từ đáy bên phải, đi máng đứng phải.'],
      cblA: ['2 cáp tủ đo AT-01 (lắp sau)', 'W1 CVV 3 × 1,5 mm² · W2 6 cặp xoắn 0,5 mm² có lưới · ốc siết M20', 'Đi riêng máng đứng phải, không bó chung dây động lực. Lưới chống nhiễu chỉ nối đất ở đầu tủ PLC.'],
      UA: ['UA-1 · tiếp điểm phụ gắn hông K2, K3', 'Rộng khoảng 9,5 mm', 'Bơm điều hòa A hoặc B chạy thì 53-54 đóng, cấp điện cho 2 bơm định lượng chạy theo.'],
      TSc: [plc ? 'Cầu đấu TB · TN, TC, TF' : 'Cầu đấu X0 · XB · X2', '2,5 mm², bước 5,2 mm', plc ? 'TB · TN (hàng dưới cùng): L1 L2 L3 sau QF0 và N, nối bằng thanh nối răng lược; 1 cầu đấu 6 mm² nhận lõi N cáp nguồn, 1 cầu đấu PE, 1 dự phòng. TC (hàng 4): dây 3 (5 cái) và COM (5 cái). TF (hàng 4): 6 cầu đấu phao.' : 'Cầu đấu chung L1 L2 L3, dây 3, N (nối bằng thanh nối), 6 cầu đấu phao X2 ở cuối dải và 2 cầu đấu PE.'],
      TSm: [plc ? 'Cầu đấu ra motor TM' : 'Cầu đấu ra motor X1', '11 nhóm U V W PE, bước 5,2 mm', 'Dây trên từ rơ le nhiệt xuống; cáp motor từ đáy đi thẳng lên, tuốt vỏ cách cầu đấu khoảng 5 cm.'],
      cblM: ['11 cáp motor', plc ? 'CVV 4 × 2,5 mm², ốc siết M20' : '4 × 1,5–2,5 mm², ốc siết M20', 'Vào ở hàng lỗ phía sau của đáy tủ, ngay dưới cầu đấu motor.' + (plc ? ' Dùng 2,5 mm² vì không có CB riêng từng motor: chỉ CB tổng 30A bảo vệ ngắn mạch.' : '')],
      cblP: ['Cáp nguồn vào', '4 × 6 mm², ốc siết M25', 'Đi trong máng đứng bên trái lên tới CB tổng QF0.'],
      cblF: ['3 cáp phao', '2 lõi, ốc siết M16', 'Chui vào máng ngang, lõi lên 6 cầu đấu phao ở cuối dải cầu đấu điều khiển.'],
      PEbar: ['Thanh tiếp địa PE', 'Thanh đồng 120 × 14 mm', 'Dây đất từ cọc nối đất vào đây; nối sang dải cầu đấu PE, tấm gắn, thân tủ và 2 cánh.'],
      gland: ['Ốc siết cáp', 'Nhựa IP68: 1 × M25, 14 × M20, 4 × M16', plc ? 'Hàng sau cho 11 cáp motor; hàng trước cho nguồn, 3 phao, tiếp địa, 2 cáp tủ đo AT-01. 1 lỗ dự phòng bịt nắp.' : 'Hàng sau cho cáp motor; hàng trước cho nguồn, phao, tiếp địa. 3 lỗ dự phòng bịt nắp.'],
      rLamp: ['Đèn báo Φ22 (mặt sau)', 'Đuôi sâu khoảng 50 mm sau cánh', 'Mỗi đèn 2 dây: đỏ (220V) và xanh dương (N). Đèn pha HL1–HL3 lấy sau F1–F3.'],
      rSel: ['Công tắc Tự động – 0 – Tay (mặt sau)', '2 khối tiếp điểm, sâu khoảng 70 mm', plc ? 'Khối 13-14: Tay, đấu cứng không qua PLC. Khối 33-34: Tự động, nhận lệnh từ ngõ ra Y; 1 dây xanh đậm báo vị trí Tự động về PLC.' : 'Khối 13-14 nhận lệnh Tự động từ rơ le phao, timer; khối 23-24 cho chạy Tay.'],
      HMI: ['Màn Xinje TG765 (mặt sau)', '200,4 × 146,9 × 48,5 mm, lỗ khoét 192 × 138,5', '2 dây 24V từ PS1, cáp COM sang PLC. Kẹp 4 vấu giữ màn, siết vừa tay để gioăng kín nước.'],
      dduct: ['Máng dây trên cánh trong', 'Rộng 25 mm', 'Gom dây các đèn, công tắc' + (plc ? ', màn' : '') + ' về phía bản lề.'],
      harn: ['Bó dây sang cánh', 'Bọc ống ruột gà xoắn', 'Đi qua phía bản lề, chừa vòng dư để mở cánh hết cỡ không kéo căng dây.'],
      strap: ['Dây nối đất cánh', 'Dây đồng bện 6 mm²', 'Cánh trong có điện 220V nên phải nối đất riêng, không trông vào bản lề.']
    };
    MOT.forEach(m => {
      I['K' + m.n] = ['K' + m.n + ' · ' + m.name, 'Contactor MC-9b (45 × 73,5 × 87,4) + rơ le nhiệt MT-32 (45 × 75 × 90)',
        'Trên: 3 pha từ cầu đấu chung, dây cuộn hút A1 (đỏ)' + (plc ? ', tiếp điểm phụ 13-14 báo về PLC (xanh đậm)' : '') + '. Dưới: U V W ra cầu đấu motor. Núm xanh dương trên rơ le nhiệt chỉnh dòng theo nhãn motor.'];
    });
    return I;
  }

  G.TU.inside = { view, info, COL };
})(window);
