/* Sơ đồ đấu dây thực tế, sơ đồ chân từng thiết bị, bảng đấu nối từng sợi dây */
(() => {
const SM = window.SIM;
const { mk, R, TX, G, LN } = SM.h;
const MOT = SM.MOT;
const $ = id => document.getElementById(id);
const S = () => SM.S;
const byId = id => MOT.find(m => m.id === id);
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/* ---------- điện trên từng dây ---------- */
const COND = { P1: '10', P2A: '24', P2B: '34', P3: '40', B1: '50', B2: '60', D1: '70', D2: '70', MX: '90', P4A: '200', P4B: '200' };
const IL = { P2A: 'P2B', P2B: 'P2A', B1: 'B2', B2: 'B1' };
const SHORT = { P2A: 'bơm ĐH A', P2B: 'bơm ĐH B', B1: 'máy thổi 1', B2: 'máy thổi 2', P4A: 'bơm lọc A', P4B: 'bơm lọc B' };
let NET = {};
function calcNets() {
  const s = S(), c = SM.ctrl(), K = s.K, ok = SM.phOK();
  const ph = [s.cb, s.cb, s.cb && !s.lossL3];
  const N = {
    L1: ph[0], L2: ph[1], L3: ph[2], 101: ph[0], 102: ph[1], 103: ph[2], 1: s.cb, 105: s.cb, 2: ok, 3: c,
    4: c && s.ls1, 5: c && s.ls2, 6: c && s.ls3, 10: s.kf1, 20: s.kf2, 24: s.kf2 && !s.o1, 34: s.kf2 && s.o1,
    200: s.kf3,
    40: c && s.dts, 90: c && s.dts2, 50: c && !s.o2, 60: c && s.o2, 70: c && (K.P2A || K.P2B),
  };
  MOT.forEach(m => {
    const p = m.wp, id = m.id, cond = N[COND[id]];
    const n1 = c && ((s.sel[id] === 'auto' && cond) || s.sel[id] === 'tay');
    N[p + '1'] = n1; N[p + '2'] = n1 && !(IL[id] && K[IL[id]]); N[p + '3'] = K[id];
    ['U', 'V', 'W'].forEach((q, i) => { N[p + q] = K[id] && ph[i]; });
    N[p + '9'] = c && s.ol[id];
  });
  NET = N;
}
const live = n => !!NET[n];
const wtype = n => n == null ? 'ac' : n === 'N' ? 'n' : n === 'PE' ? 'pe' : n === 'M' ? 'm'
  : (n === 'L+' || n[0] === 'I') ? 'dc' : /^(L1|101|\d+U)$/.test(n) ? 'p1' : /^(L2|102|\d+V)$/.test(n) ? 'p2'
  : /^(L3|103|\d+W)$/.test(n) ? 'p3' : 'ac';
const wt = n => /^10[123]$/.test(String(n)) ? 'VCm 1,0 mm² ' + ['đỏ', 'vàng', 'xanh dương'][+String(n)[2] - 1] : WTXT[wtype(n)];
const WTXT = {
  ac: 'VCm 1,0 mm² đỏ', n: 'VCm 1,0 mm² đen', pe: 'VCm 2,5 mm² vàng–xanh lá', dc: 'VCm 0,75 mm² trắng',
  m: 'VCm 0,75 mm² xám', p1: 'VCm 2,5 mm² đỏ', p2: 'VCm 2,5 mm² vàng', p3: 'VCm 2,5 mm² xanh dương'
};

/* cỡ dây ghi trên bản vẽ tổng thể: lấy từ loại dây; cáp ra hiện trường ghi riêng cạnh cáp */
const wsz = q => { if (q.cable) return null; const m = /([\d,]+) mm²/.exec(wt(q.net) || ''); return m ? m[1] : null; };
const CABTXT = { 'cáp motor 4 lõi': 'cáp CVV 4×1,5 mm²', 'cáp phao': 'cáp phao 3×0,75 mm²', 'cáp truyền thông Xinje': 'cáp Xinje làm sẵn (cổng PLC)' };
const SZLEG = ['Chữ xám nhỏ sau số dây là cỡ dây mm², dây VCm ruột mềm.', '2,5: L1 đỏ, L2 vàng, L3 xanh dương, PE vàng–xanh lá · 1,0: 220V đỏ, N đen, 101–103', 'Cáp ra hiện trường ghi cạnh cáp: motor CVV 4×1,5 · phao 3×0,75 (nối dài)'];

/* ---------- thiết bị ---------- */
let REAL = null;                       /* 'K2:1/L1' → [{ net, to, size }] */
const tm = (n, s, dx, o) => Object.assign({ n, s, dx }, o || {});
const K_ = id => () => S().K[id];
function fKOL(m, ua) {
  const n = m.n, K = K_(m.id), OLs = () => S().ol[m.id], ol = { own: 'OL' + n };
  const T = [tm('1/L1', 't', 20), tm('3/L2', 't', 46), tm('5/L3', 't', 72), tm('43', 't', 200),
    tm('2/T1', 'b', 20, ol), tm('4/T2', 'b', 46, ol), tm('6/T3', 'b', 72, ol), tm('95', 'b', 100, ol), tm('96', 'b', 124, ol),
    tm('97', 'b', 148, ol), tm('98', 'b', 172, ol), tm('44', 'b', 200), tm('31', 'b', 224), tm('32', 'b', 248), tm('A1', 'b', 272), tm('A2', 'b', 296)];
  const inner = [
    { a: '1/L1', b: '2/T1', k: 'main', f: K }, { a: '3/L2', b: '4/T2', k: 'main', f: K }, { a: '5/L3', b: '6/T3', k: 'main', f: K },
    { a: '43', b: '44', k: 'no', f: K }, { a: '31', b: '32', k: 'nc', f: () => !K() }, { a: 'A1', b: 'A2', k: 'coil', f: K },
    { a: '95', b: '96', k: 'nc', f: () => !OLs() }, { a: '97', b: '98', k: 'no', f: OLs }
  ];
  if (ua) {
    T.push(tm('13', 't', 324), tm('21', 't', 348), tm('14', 'b', 324), tm('22', 'b', 348));
    inner.push({ a: '13', b: '14', k: 'no', f: K }, { a: '21', b: '22', k: 'nc', f: () => !K() });
  }
  return { id: 'K' + n, kind: 'kol', tag: 'K' + n, sub: 'MC-9b', w: ua ? 364 : 316, h: 130, T, inner, m, ua };
}
function fRelay(id, f) {
  return { id, kind: 'relay', tag: id, sub: 'MY2N 220VAC', w: 150, h: 130, f,
    T: [tm('9', 't', 70), tm('12', 't', 120), tm('13', 'b', 15), tm('14', 'b', 37), tm('1', 'b', 59), tm('5', 'b', 81), tm('4', 'b', 103), tm('8', 'b', 125)],
    inner: [{ a: '14', b: '13', k: 'coil', f }, { a: '9', b: '1', k: 'nc', f: () => !f() }, { a: '9', b: '5', k: 'no', f, lv: 1 },
      { a: '12', b: '4', k: 'nc', f: () => !f() }, { a: '12', b: '8', k: 'no', f, lv: 1 }] };
}
function fTimer(id, o, t, set) {
  const pw = () => SM.ctrl();
  return { id, kind: 'tmr', tag: id, sub: 'H3CR-F8', w: 150, h: 130, o, t, set,
    T: [tm('2', 't', 15), tm('1', 't', 48), tm('7', 'b', 15), tm('3', 'b', 37), tm('4', 'b', 59), tm('5', 'b', 81), tm('6', 'b', 103), tm('8', 'b', 132)],
    inner: [{ a: '2', b: '7', k: 'tmr', f: pw }, { a: '1', b: '3', k: 'no', f: o, lv: 1 }, { a: '1', b: '4', k: 'nc', f: () => !o() },
      { a: '8', b: '5', k: 'nc', f: () => !o(), lv: 1 }, { a: '8', b: '6', k: 'no', f: o }] };
}
function fDTS(id, f, sub) {
  id = id || 'DTS1'; f = f || (() => S().dts);
  return { id, kind: 'dts', tag: id, sub: sub || 'bơm bùn', on: f, w: 150, h: 130,
    T: [tm('L', 't', 18), tm('N', 't', 42), tm('COM', 't', 110), tm('NO', 'b', 96), tm('NC', 'b', 124)],
    inner: [{ a: 'L', b: 'N', k: 'box', f: () => S().cb }, { a: 'COM', b: 'NO', k: 'no', f }, { a: 'COM', b: 'NC', k: 'nc', f: () => !f(), lv: 1 }] };
}
function fSel(m) {
  const n = m.n, sel = () => S().sel[m.id];
  return { id: 'SA' + n, kind: 'sel', tag: 'SA' + n, sub: '3 vị trí', w: 96, h: 130, m,
    T: [tm('23', 't', 70), tm('13', 'b', 20), tm('14', 'b', 45), tm('24', 'b', 70)],
    inner: [{ a: '23', b: '24', k: 'no', f: () => sel() === 'tay' }, { a: '13', b: '14', k: 'no', f: () => sel() === 'auto' }] };
}
function fLamp(id, sub, col, f, side) {
  side = side || 'b';
  return { id, kind: 'lamp', tag: id, sub, col, f, w: 60, h: 130,
    T: [tm('X1', side, 18), tm('X2', side, 42)], inner: [{ a: 'X1', b: 'X2', k: 'lamp', f, col }] };
}
function fIK(pid) {
  const p = byId(pid), K = K_(pid);
  return { id: 'IK', kind: 'box1', tag: 'K' + p.n, lines: ['tiếp điểm', 'phụ của', 'contactor', SHORT[pid]], w: 66, h: 130,
    T: [tm('31', 'b', 20, { own: 'K' + p.n }), tm('32', 'b', 46, { own: 'K' + p.n })], inner: [{ a: '31', b: '32', k: 'nc', f: () => !K() }] };
}
function fUA(pid) {
  const p = byId(pid), K = K_(pid);
  return { id: 'UA' + p.n, kind: 'box1', tag: 'K' + p.n, lines: ['khối UA-1', 'gắn trên', 'contactor', SHORT[pid]], w: 90, h: 130,
    T: [tm('13', 't', 72, { own: 'K' + p.n }), tm('14', 'b', 72, { own: 'K' + p.n })], inner: [{ a: '13', b: '14', k: 'no', f: K }] };
}
const fStrip = (id, tag, h, T) => ({ id, kind: 'strip', tag, w: 100, h, T });
function fTB(id, tag, names, pins) {
  const T = [];
  names.forEach((nm, i) => T.push(tm(nm, 't', pins ? pins[i] : null, { pin: pins ? pins[i] : null })));
  names.forEach((nm, i) => T.push(tm(nm, 'b', pins ? pins[i] : null, { pin: pins ? pins[i] : null })));
  return { id, kind: 'tb', tag, w: 100, h: 60, T, inner: names.map(nm => ({ a: nm + '@t', b: nm + '@b', k: 'link' })) };
}
function fMotor(m) {
  return { id: 'M' + m.n, kind: 'motor', tag: 'M' + m.n, sub: m.name, w: 150, h: 80, m,
    T: ['U', 'V', 'W', 'PE'].map(n => tm(n, 't', 0)) };
}
function fFloat(id, f) {
  return { id, kind: 'float', tag: 'Phao ' + id, sub: 'Phao cáp nghiêng 3 dây', f, w: 130, h: 80,
    T: [tm('COM', 't', 0), tm('NO', 't', 0), tm('NC', 't', 0)],
    inner: [{ a: 'COM', b: 'NO', k: 'no', f }, { a: 'COM', b: 'NC', k: 'nc', f: () => !f(), lv: 1 }] };
}
const fOff = (id, l1, l2) => ({ id, kind: 'off', l1, l2, w: 90, h: 50, minW: 90, T: [tm('x', 't', 45, { pin: 45, lab: '' })] });
function fCB() {
  const f = () => S().cb;
  return { id: 'QF0', kind: 'cb', tag: 'QF0', sub: 'MCCB 3P 30A', w: 150, h: 80,
    T: [tm('1/L1', 't', 20), tm('3/L2', 't', 46), tm('5/L3', 't', 72), tm('2/T1', 'b', 20), tm('4/T2', 'b', 46), tm('6/T3', 'b', 72)],
    inner: [{ a: '1/L1', b: '2/T1', k: 'cb', f }, { a: '3/L2', b: '4/T2', k: 'cb', f }, { a: '5/L3', b: '6/T3', k: 'cb', f }] };
}
const fFuse = (id, sub) => ({ id, kind: 'fuse', tag: id, sub, w: 40, h: 70, T: [tm('vào', 't', 20), tm('ra', 'b', 20)],
  inner: [{ a: 'vào', b: 'ra', k: 'fuse' }] });
function fKP() {
  const f = () => SM.phOK();
  return { id: 'KP', kind: 'kp', tag: 'KP', sub: 'RM22TR33', w: 216, h: 130,
    T: [tm('L1', 't', 20), tm('L2', 't', 44), tm('L3', 't', 68), tm('11', 't', 128), tm('12', 'b', 104), tm('14', 'b', 128), tm('22', 'b', 156), tm('21', 'b', 176), tm('24', 'b', 196)],
    inner: [{ a: '11', b: '14', k: 'no', f }, { a: '11', b: '12', k: 'nc', f: () => !f() }, { a: '21', b: '22', k: 'nc', f: () => !f() }, { a: '21', b: '24', k: 'no', f }] };
}
function fSB() {
  const f = () => S().estop;
  return { id: 'SB0', kind: 'sb', tag: 'SB0', sub: 'dừng khẩn', w: 124, h: 130,
    T: [tm('11', 'b', 18), tm('12', 'b', 42), tm('13', 'b', 78), tm('14', 'b', 102)],
    inner: [{ a: '11', b: '12', k: 'nc', f: () => !f() }, { a: '13', b: '14', k: 'no', f }] };
}
const fFan = () => ({ id: 'FAN', kind: 'fan', tag: 'Quạt', sub: '220V', w: 70, h: 130,
  T: [tm('L', 't', 18), tm('N', 't', 42)], inner: [{ a: 'L', b: 'N', k: 'fan', f: () => S().cb }] });
const fBus = () => ({ id: 'BUS', kind: 'bus', tag: 'Cầu đấu X0 (pha)', w: 300, h: 84, T: [tm('L1', 't', 20), tm('L2', 't', 46), tm('L3', 't', 72)] });
const fPE = () => ({ id: 'PEB', kind: 'pebar', tag: 'Thanh PE', w: 200, h: 80, T: [tm('PE', 't', 30)] });

/* ---------- bố trí từng trang ---------- */
const Y0 = 40, Y1 = 150, Y2 = 540;
function layoutMotor(m) {
  const n = m.n, p = m.wp, id = m.id, D = {}, W = [], add = d => (D[d.id] = d), w = (net, a, b, o) => W.push(Object.assign({ net, a, b }, o || {}));
  const ua = id === 'P2A' || id === 'P2B';
  const K = 'K' + n, SA = 'SA' + n;
  Object.assign(add(fKOL(m, ua)), { x: 50, y: Y1 });
  Object.assign(add(fSel(m)), { x: 892, y: Y1 });
  Object.assign(add(fLamp('HG' + n, 'đèn chạy', 'g', K_(m.id))), { x: 1004, y: Y1 });
  Object.assign(add(fLamp('HR' + n, 'đèn lỗi 220V', 'r', () => SM.ctrl() && S().ol[m.id])), { x: 1080, y: Y1 });
  const offs = [];
  const off = (l1, l2) => { const d = fOff('OF' + (offs.length + 1), l1, l2); offs.push(d); add(d); return d.id + ':x'; };
  ['1/L1', '3/L2', '5/L3'].forEach((t, i) => w(['L1', 'L2', 'L3'][i], 'X0', `${K}:${t}`));
  [['2/T1', 'U'], ['4/T2', 'V'], ['6/T3', 'W']].forEach(([t, q]) => { w(p + q, `${K}:${t}`, 'X1:' + q); w(p + q, `X1:${q}@b`, `M${n}:${q}`, { direct: 1 }); });
  w('PE', 'XB:PE', 'X1:PE'); w('PE', 'X1:PE@b', `M${n}:PE`, { direct: 1 });
  w('3', 'XB:3', `${K}:97`); w(p + '9', `${K}:98`, `HR${n}:X1`); w('N', `HR${n}:X2`, 'XB:N');
  w(p + '3', `${K}:96`, `${K}:A1`); w(p + '3', `${K}:96`, `HG${n}:X1`);
  w('N', `${K}:A2`, 'XB:N'); w('N', `HG${n}:X2`, 'XB:N');
  w('3', 'X0', `${SA}:23`); w(p + '1', `${SA}:14`, `${SA}:24`);
  let x2 = null, flt = null;
  if (IL[id]) {
    const o = byId(IL[id]), pn = o.n, pp = o.wp;
    Object.assign(add(fIK(IL[id])), { x: 812, y: Y1 });
    w(p + '1', `${SA}:24`, 'IK:31'); w(p + '2', 'IK:32', `${K}:95`);
    w(pp + '1', `${K}:31`, off(`dây ${pp}1`, `↔ SA${pn}:24`)); w(pp + '2', `${K}:32`, off(`dây ${pp}2`, `→ OL${pn}:95`));
  } else w(p + '1', `${SA}:24`, `${K}:95`);
  if (id === 'P4A' || id === 'P4B') {
    Object.assign(add(fRelay('KF3', () => S().kf3)), { x: 452, y: Y1 });
    x2 = add(fTB('X2', 'X2 · phao', ['5', '6'])); flt = add(fFloat('LS3', () => S().ls3));
    w('3', 'X0', 'KF3:9'); w('3', 'XB:3', 'X2:5');
    w('3', 'X2:5@b', 'LS3:COM', { direct: 1, cable: 'cáp phao' }); w('6', 'LS3:NO', 'X2:6@b', { direct: 1, cable: 'cáp phao' });
    w('6', 'X2:6', 'KF3:14'); w('N', 'KF3:13', 'XB:N');
    if (id === 'P4A') { w('200', 'KF3:5', 'SA10:13'); w('200', 'KF3:5', off('dây 200', '→ SA11:13')); }
    else { w('200', 'KF3:5', 'SA11:13'); w('200', 'KF3:5', off('dây 200', '→ SA10:13')); }
  }
  if (id === 'P1' || ua) {
    const kf = id === 'P1' ? 'KF1' : 'KF2', ls = id === 'P1' ? 'LS1' : 'LS2';
    const [a, b] = id === 'P1' ? ['1', '2'] : ['3', '4'], wn = id === 'P1' ? '4' : '5';
    const fl = id === 'P1' ? () => S().ls1 : () => S().ls2, kfOn = id === 'P1' ? () => S().kf1 : () => S().kf2;
    Object.assign(add(fRelay(kf, kfOn)), { x: 446, y: Y1 });
    x2 = add(fTB('X2', 'X2 · phao', [a, b])); flt = add(fFloat(ls, fl));
    w('3', 'X0', kf + ':9'); w('3', 'XB:3', 'X2:' + a);
    w('3', `X2:${a}@b`, ls + ':COM', { direct: 1, cable: 'cáp phao' }); w(wn, ls + ':NO', `X2:${b}@b`, { direct: 1, cable: 'cáp phao' });
    w(wn, 'X2:' + b, kf + ':14'); w('N', kf + ':13', 'XB:N');
    if (id === 'P1') w('10', 'KF1:5', 'SA1:13');
    else {
      w('20', 'KF2:5', 'TT1:8');
      Object.assign(add(fTimer('TT1', () => S().o1, () => S().tt1, () => S().set1)), { x: 620, y: Y1 });
      w('3', 'X0', 'TT1:2'); w('N', 'TT1:7', 'XB:N');
      if (id === 'P2A') { w('24', 'TT1:5', 'SA2:13'); w('34', 'TT1:6', off('dây 34', '→ SA3:13')); }
      else { w('34', 'TT1:6', 'SA3:13'); w('24', 'TT1:5', off('dây 24', '→ SA2:13')); }
      w('3', 'X0', `${K}:13`); w('70', `${K}:14`, off('dây 70', '→ SA7, SA8:13'));
    }
  }
  if (id === 'P3') {
    Object.assign(add(fDTS()), { x: 520, y: Y1 });
    w('105', 'X0', 'DTS1:L'); w('N', 'X0', 'DTS1:N'); w('3', 'X0', 'DTS1:COM'); w('40', 'DTS1:NO', 'SA4:13');
  }
  if (id === 'MX') {
    Object.assign(add(fDTS('DTS2', () => S().dts2, 'khuấy hóa chất')), { x: 520, y: Y1 });
    w('105', 'X0', 'DTS2:L'); w('N', 'X0', 'DTS2:N'); w('3', 'X0', 'DTS2:COM'); w('90', 'DTS2:NO', `SA${n}:13`);
  }
  if (id === 'B1' || id === 'B2') {
    Object.assign(add(fTimer('TT2', () => S().o2, () => S().tt2, () => S().set2)), { x: 520, y: Y1 });
    w('3', 'X0', 'TT2:2'); w('3', 'XB:3', 'TT2:8'); w('N', 'TT2:7', 'XB:N');
    if (id === 'B1') { w('50', 'TT2:5', 'SA5:13'); w('60', 'TT2:6', off('dây 60', '→ SA6:13')); }
    else { w('60', 'TT2:6', 'SA6:13'); w('50', 'TT2:5', off('dây 50', '→ SA5:13')); }
  }
  if (id === 'D1' || id === 'D2') {
    Object.assign(add(fUA('P2A')), { x: 500, y: Y1 }); Object.assign(add(fUA('P2B')), { x: 620, y: Y1 });
    w('3', 'X0', 'UA2:13'); w('3', 'X0', 'UA3:13'); w('70', 'UA2:14', SA + ':13'); w('70', 'UA3:14', SA + ':13');
  }
  /* hàng dưới */
  const X1 = add(fTB('X1', 'X1 · ra motor', ['U', 'V', 'W', 'PE'], [20, 46, 72, null]));
  X1.T.forEach(t => { t.ref = t.n + n; });
  const xbNets = ['PE', '3', 'N'].filter(k => W.some(q => q.a === 'XB:' + k || q.b === 'XB:' + k));
  const XB = add(fStrip('XB', 'PE · dây 3 · N', 46, xbNets.map(k => tm(k, 't', null, { net: k }))));
  const row2 = [X1, XB];
  if (x2) row2.push(x2);
  row2.push(...offs);
  const L = { D, W, key: id, title: `Sơ đồ đấu dây · ${m.name} (M${n})`, rows: [Y1], H: 800,
    CH: [{ y0: Y0 + 46, y1: Y1 }, { y0: Y1 + 130, y1: Y2 }] };
  const avoid = Object.values(D).filter(d => d.y === Y1).flatMap(d => d.T.filter(t => t.s === 'b').map(t => d.x + t.dx));
  placeRow(row2, 50, Y2, avoid);
  const mot = add(fMotor(m)); mot.x = X1.x - 14; mot.y = 640;
  ['U', 'V', 'W', 'PE'].forEach(p => { mot.T.find(t => t.n === p).dx = X1.T.find(t => t.n === p).dx + 14; });
  if (x2) {
    flt.x = x2.x - 10; flt.y = 640;
    const [a, b] = [x2.T[0], x2.T[1]];
    flt.T[0].dx = a.dx + 10; flt.T[1].dx = b.dx + 10; flt.T[2].dx = b.dx + 34;
  }
  finish(L, 'X0', 'Nguồn chung: pha từ cầu đấu X0, dây 3 và N từ cầu đấu XB, dây 105 từ F5 · chữ ở chân là điểm đấu thật');
  return L;
}
function layoutChung() {
  const D = {}, W = [], add = d => (D[d.id] = d), w = (net, a, b, o) => W.push(Object.assign({ net, a, b }, o || {}));
  const Y1c = 150, Y2c = 330, Y3c = 520, Y4c = 770;
  Object.assign(add(fCB()), { x: 60, y: Y1c });
  Object.assign(add(fPE()), { x: 960, y: Y1c });
  Object.assign(add(fBus()), { x: 60, y: Y2c });
  ['F1', 'F2', 'F3', 'F4', 'F5'].forEach((f, i) => Object.assign(add(fFuse(f, ['2A', '2A', '2A', '6A', '2A'][i])), { x: 400 + i * 48, y: Y2c }));
  const NB = add({ id: 'NB', kind: 'strip', tag: 'Thanh N', w: 200, h: 70, T: [tm('N', 't', 20, { net: 'N' }), tm('N', 'b', 100, { net: 'N' })] });
  Object.assign(NB, { x: 660, y: Y2c });
  [['HL1', 'L1', 'r', 0], ['HL2', 'L2', 'y', 1], ['HL3', 'L3', 'b', 2]].forEach(([id, ph, c, i]) => {
    Object.assign(add(fLamp(id, 'đèn pha ' + ph, c, () => live(ph), 't')), { x: 60 + i * 66, y: Y3c });
  });
  Object.assign(add(fKP()), { x: 270, y: Y3c });
  Object.assign(add(fSB()), { x: 500, y: Y3c });
  Object.assign(add(fDTS()), { x: 660, y: Y3c });
  Object.assign(add(fDTS('DTS2', () => S().dts2, 'khuấy hóa chất')), { x: 830, y: Y3c });
  Object.assign(add(fFan()), { x: 1000, y: Y3c });
  ['L1', 'L2', 'L3'].forEach((p, i) => {
    const t = ['1/L1', '3/L2', '5/L3'][i], b = ['2/T1', '4/T2', '6/T3'][i];
    w(p, 'X0IN', 'QF0:' + t); w(p, 'QF0:' + b, 'BUS:' + p);
  });
  w('N', 'X0IN', 'NB:N@t'); w('PE', 'X0IN', 'PEB:PE');
  w('L1', 'BUS:L1', 'F1:vào'); w('L2', 'BUS:L2', 'F2:vào'); w('L3', 'BUS:L3', 'F3:vào'); w('L1', 'BUS:L1', 'F4:vào'); w('L1', 'BUS:L1', 'F5:vào');
  ['1', '2', '3'].forEach(i => { w('10' + i, `F${i}:ra`, `HL${i}:X1`); w('10' + i, `F${i}:ra`, 'KP:L' + i); w('N', 'NB:N@b', `HL${i}:X2`); });
  w('1', 'F4:ra', 'KP:11');
  ['DTS1', 'DTS2', 'FAN'].forEach(d => { w('105', 'F5:ra', d + ':L'); w('N', 'NB:N@b', d + ':N'); });
  w('2', 'KP:14', 'SB0:11'); w('3', 'SB0:12', 'X0:3');
  const X0 = add(fStrip('X0', 'Cầu đấu XB: dây 3 ở chân 1–7 → các trang motor', 46, ['3'].map(k => tm(k, 't', null, { net: k }))));
  const avoid = Object.values(D).filter(d => d.y === Y3c).flatMap(d => d.T.filter(t => t.s === 'b').map(t => d.x + t.dx));
  placeRow([X0], 60, Y4c, avoid);
  X0.w = Math.max(X0.w, 560);
  const L = { D, W, key: 'chung', title: 'Sơ đồ đấu dây · Nguồn chung', H: 880,
    CH: [{ y0: 86, y1: Y1c }, { y0: Y1c + 80, y1: Y2c }, { y0: Y2c + 70, y1: Y3c }, { y0: Y3c + 130, y1: Y4c }] };
  finish(L, 'X0IN', 'Cáp nguồn vào 3 pha + N + PE');
  return L;
}
function placeRow(devs, x0, y, avoid) {
  let x = x0;
  for (const d of devs) {
    d.x = x; d.y = y;
    let cur = x + 18;
    const placed = {};
    for (const t of d.T) {
      if (t.pin != null) { t.dx = t.pin; placed[t.n] = t.dx; cur = Math.max(cur, x + t.pin + 24); continue; }
      if (placed[t.n] != null) { t.dx = placed[t.n]; continue; }
      let px = cur;
      while (avoid.some(a => Math.abs(a - px) < 10)) px += 2;
      t.dx = px - x; placed[t.n] = t.dx; cur = px + 26;
    }
    d.w = Math.max(d.minW || 0, cur - x - 6, d.kind === 'plc' ? 110 : 60);
    x += d.w + 16;
  }
  return x;
}
/* thanh cái trên cùng: mỗi dây một chân nằm thẳng trên chân thiết bị */
function finish(L, topId, topTag) {
  const top = { id: topId, kind: 'strip', tag: topTag, x: 40, y: Y0, h: 46, T: [] };
  L.D[topId] = top;
  let k = 0;
  L.W.forEach(q => {
    for (const end of ['a', 'b']) {
      if (q[end] !== topId) continue;
      const other = resolve(L, q[end === 'a' ? 'b' : 'a']);
      const name = q.net + '#' + (k++);
      top.T.push(tm(name, 'b', other.x - top.x, { net: q.net, lab: q.net }));
      q[end] = topId + ':' + name;
    }
  });
  const right = Math.max(...Object.values(L.D).filter(d => d !== top).map(d => d.x + d.w));
  L.Wd = Math.max(1200, right + 40);
  top.w = L.Wd - 80;
}
function term(d, name) {
  let side = null;
  if (name.includes('@')) [name, side] = name.split('@');
  return d.T.find(t => t.n === name && (!side || t.s === side));
}
function resolve(L, ref) {
  const [di, tn] = ref.split(':');
  const d = L.D[di];
  if (!d) throw new Error('Không có thiết bị ' + ref);
  const t = term(d, tn);
  if (!t) throw new Error('Không có chân ' + ref);
  return { d, t, x: d.x + t.dx, y: t.s === 't' ? d.y : d.y + d.h, s: t.s };
}
const tkey = (d, t) => `${d.id}:${t.n}@${t.s}`;
const endTxt = (r) => r.t.real ? r.t.real : r.d.kind === 'off' ? r.d.l2.replace(/^[→↔]\s*/, '') + ' (trang khác)' : r.d.kind === 'strip' ? `${r.d.id}:${r.t.lab || r.t.n}` : `${r.t.own || r.d.id}:${r.t.ref || r.t.lab || r.t.n}`;

/* ---------- vẽ ---------- */
let TGT = [];
const VIEWS = { tab: { upd: [], wires: [] }, all: { upd: [], wires: [] } };
const cls = (net, on) => 'wr ' + wtype(net) + (on ? ' on' : '');
function drawDevice(g, d, netOf, stat) {
  const gg = G(g, 'wdev');
  const { x, y, w, h } = d;
  const tx = (s, xx, yy, c, a) => TX(gg, xx, yy, s, Object.assign({ class: c }, a || {}));
  const upd = f => { if (!stat) TGT.push(f); };
  switch (d.kind) {
    case 'kol': {
      R(gg, x, y, w, 74, { class: 'wd w-k', rx: 4 });
      const olB = R(gg, x, y + 76, 186, h - 76, { class: 'wd w-ol', rx: 4 });
      R(gg, x + 190, y + 76, (d.ua ? 316 : w) - 190, h - 76, { class: 'wd w-k', rx: 4 });
      if (d.ua) { R(gg, x + 312, y, w - 312, h, { class: 'wd w-ua', rx: 4 }); tx('UA-1', x + w - 26, y + 66, 'wsub halo', { 'text-anchor': 'middle' }); }
      tx(d.tag, x + 96, y + 24, 'wtag'); tx('contactor ' + d.sub, x + 96, y + 38, 'wsub');
      tx('OL' + d.m.n + ' · MT-32', x + 96, y + 92, 'wsub halo');
      upd(() => olB.setAttribute('class', 'wd w-ol' + (S().ol[d.m.id] ? ' w-trip' : '')));
      break;
    }
    case 'relay': {
      R(gg, x, y, w, h, { class: 'wd w-relay', rx: 6 });
      tx(d.tag, x + 8, y + 20, 'wtag'); tx(d.sub, x + 8, y + 34, 'wsub'); tx('đế PYF08A', x + 8, y + 46, 'wsub');
      const ld = mk('circle', { cx: x + 100, cy: y + 26, r: 5, class: 'wled' }, gg);
      upd(() => ld.setAttribute('class', 'wled' + (d.f() ? ' on y' : '')));
      break;
    }
    case 'tmr': {
      R(gg, x, y, w, h, { class: 'wd w-tmr', rx: 6 });
      tx(d.tag, x + 62, y + 18, 'wtag'); tx(d.sub, x + 62, y + 31, 'wsub', { style: 'font-size:9px' });
      tx('đế PF083A', x + 62, y + 43, 'wsub', { style: 'font-size:9px' });
      mk('circle', { cx: x + 120, cy: y + 40, r: 14, class: 'wdial' }, gg);
      const hand = LN(gg, x + 120, y + 40, x + 120, y + 28, 'whand');
      const l1 = mk('circle', { cx: x + 108, cy: y + 66, r: 4, class: 'wled' }, gg), l2 = mk('circle', { cx: x + 132, cy: y + 66, r: 4, class: 'wled' }, gg);
      upd(() => {
        const on = SM.ctrl(), o = d.o(), set = d.set() * 60, fr = on ? (d.t() % set) / set : 0, a = -Math.PI / 2 + fr * 2 * Math.PI;
        hand.setAttribute('x2', x + 120 + 11 * Math.cos(a)); hand.setAttribute('y2', y + 40 + 11 * Math.sin(a));
        l1.setAttribute('class', 'wled' + (on && !o ? ' on' : '')); l2.setAttribute('class', 'wled' + (on && o ? ' on y' : ''));
      });
      break;
    }
    case 'dts': {
      R(gg, x, y, w, h, { class: 'wd w-tmr', rx: 6 });
      const bot = d.T.every(t => t.s === 'b'), ly = bot ? 56 : 58;
      tx(d.tag, x + 56, y + 18, 'wtag'); tx('DTS-100', x + 8, y + 38, 'wsub'); tx(d.sub, x + 8, y + 50, 'wsub');
      R(gg, x + 8, y + ly, 74, 28, { class: 'wlcd', rx: 3 });
      const t1 = tx('', x + 45, y + ly + 20, 'wlcdt', { 'text-anchor': 'middle' });
      const t2 = tx('', x + 8, y + (bot ? 97 : 104), 'wsub');
      upd(() => { const s = S(); t1.textContent = s.cb ? SM.h.hm(SM.tod()) : ''; t2.textContent = s.cb ? (d.on() ? 'ngõ ra: ON' : 'ngõ ra: OFF') : ''; });
      break;
    }
    case 'sel': {
      R(gg, x, y, w, h, { class: 'wd w-dr', rx: 6 });
      const allTop = d.T.every(t => t.s === 't'), ky = allTop ? y + 62 : y + 60;
      tx(d.tag, x + 8, allTop ? y + h - 22 : y + 18, 'wtag'); tx(d.sub, x + 8, allTop ? y + h - 9 : y + 31, 'wsub');
      mk('circle', { cx: x + 30, cy: ky, r: 16, class: 'wknob' }, gg);
      const p = LN(gg, x + 30, ky, x + 30, ky - 14, 'wkp');
      const t = tx('', x + (allTop ? 60 : 30), allTop ? ky + 4 : y + 92, 'wsub', { 'text-anchor': allTop ? 'start' : 'middle' });
      upd(() => {
        const v = S().sel[d.m.id], a = { auto: -45, off: 0, tay: 45 }[v] * Math.PI / 180;
        p.setAttribute('x2', x + 30 + 14 * Math.sin(a)); p.setAttribute('y2', ky - 14 * Math.cos(a));
        t.textContent = { auto: 'Tự động', off: 'Dừng', tay: 'Tay' }[v];
      });
      break;
    }
    case 'lamp': {
      R(gg, x, y, w, h, { class: 'wd w-dr', rx: 6 });
      const top = d.T[0].s === 't';
      tx(d.tag, x + 6, top ? y + h - 8 : y + 16, 'wtag');
      const cy = top ? y + 68 : y + 48;
      const lens = mk('circle', { cx: x + w / 2, cy, r: 15, class: 'wlens ' + d.col }, gg);
      tx(d.sub, x + w / 2, cy + 28, 'wsub', { 'text-anchor': 'middle', style: 'font-size:8.5px' });
      upd(() => lens.setAttribute('class', 'wlens ' + d.col + (d.f() ? ' on' : '')));
      break;
    }
    case 'box1': {
      R(gg, x, y, w, h, { class: 'wd w-k', rx: 5 });
      tx(d.tag, x + 6, y + 16, 'wtag');
      d.lines.forEach((s, i) => tx(s, x + 6, y + 30 + i * 11, 'wsub', { style: 'font-size:8.5px' }));
      break;
    }
    case 'strip': {
      R(gg, x, y, w, h, { class: 'wd w-strip', rx: 3 });
      const bottom = d.T.some(t => t.s === 'b') && !d.T.some(t => t.s === 't');
      tx(d.tag, x + 8, bottom ? y + 14 : y + h - 6, 'wsub');
      const groups = {};
      d.T.forEach(t => { (groups[t.net] = groups[t.net] || []).push(t); });
      Object.keys(groups).forEach((net, li) => {
        const ts = groups[net];
        const ly = d.T.some(t => t.s === 't') && d.T.some(t => t.s === 'b') ? y + h / 2 : bottom ? y + 22 + li * 4 : y + h - 22 - li * 4;
        const xs = ts.map(t => x + t.dx);
        const parts = [];
        if (xs.length > 1) parts.push(`M${Math.min(...xs)} ${ly} L${Math.max(...xs)} ${ly}`);
        ts.forEach(t => parts.push(`M${x + t.dx} ${t.s === 't' ? y : y + h} L${x + t.dx} ${ly}`));
        const el = mk('path', { d: parts.join(' '), class: cls(net, false) }, gg);
        if (!stat) TGT.push(() => el.setAttribute('class', cls(net, live(net))));
      });
      break;
    }
    case 'tb': {
      R(gg, x, y, w, h, { class: 'wd w-strip', rx: 3 });
      tx(d.tag, x + w / 2, y + h / 2 + 4, 'wsub halo', { 'text-anchor': 'middle' });
      break;
    }
    case 'motor': {
      const c = mk('circle', { cx: x + 75, cy: y + 52, r: 26, class: 'wmot' }, gg);
      R(gg, x, y, w, 14, { class: 'wd w-strip', rx: 3 });
      tx('M', x + 75, y + 52, 'wtag', { 'text-anchor': 'middle' }); tx('3~', x + 75, y + 65, 'wsub', { 'text-anchor': 'middle' });
      tx(d.sub, x + 108, y + 46, 'wtag'); tx('hộp cực motor', x + 108, y + 60, 'wsub');
      upd(() => c.setAttribute('class', 'wmot' + (S().K[d.m.id] ? ' on' : '')));
      break;
    }
    case 'float': {
      R(gg, x, y, w, 14, { class: 'wd w-strip', rx: 3 });
      tx(d.tag, x + 6, y + 70, 'wtag'); tx(d.sub, x + 6, y + 82, 'wsub');
      const b = mk('ellipse', { cx: x + 100, cy: y + 50, rx: 12, ry: 8, class: 'wfloat' }, gg);
      upd(() => { const on = d.f(); b.setAttribute('cy', on ? y + 34 : y + 62); b.setAttribute('class', 'wfloat' + (on ? ' on' : '')); });
      break;
    }
    case 'floatB': {
      R(gg, x, y + h - 14, w, 14, { class: 'wd w-strip', rx: 3 });
      tx(d.tag, x + 2, y + 12, 'wtag'); tx('phao cáp · ngoài tủ', x + 2, y + 24, 'wsub', { style: 'font-size:8.5px' });
      const b = mk('ellipse', { cx: x + 66, cy: y + 36, rx: 10, ry: 7, class: 'wfloat' }, gg);
      upd(() => { const on = d.f(); b.setAttribute('cy', on ? y + 32 : y + 44); b.setAttribute('class', 'wfloat' + (on ? ' on' : '')); });
      break;
    }
    case 'off': {
      mk('path', { d: `M${x} ${y} L${x + w} ${y} L${x + w} ${y + h - 12} L${x + w / 2} ${y + h} L${x} ${y + h - 12} Z`, class: 'wd w-off' }, gg);
      tx(d.l1, x + w / 2, y + 22, 'wtag', { 'text-anchor': 'middle', style: 'font-size:11px' });
      tx(d.l2, x + w / 2, y + 35, 'wsub', { 'text-anchor': 'middle' });
      break;
    }
    case 'cb': {
      R(gg, x, y, w, h, { class: 'wd w-cbx', rx: 5 });
      tx(d.tag, x + 98, y + 24, 'wtag wtl-l'); tx('MCCB 3P', x + 98, y + 38, 'wsub wtl-l'); tx('30A', x + 98, y + 50, 'wsub wtl-l');
      break;
    }
    case 'fuse': {
      R(gg, x, y, w, h, { class: 'wd w-strip', rx: 3 });
      tx(d.tag, x + 3, y + 30, 'wtag', { style: 'font-size:11px' });
      tx(d.sub, x + 3, y + 52, 'wsub');
      break;
    }
    case 'bus': {
      R(gg, x, y, w, h, { class: 'wd w-strip', rx: 3 });
      ['L1', 'L2', 'L3'].forEach((p, i) => {
        const ly = y + 42 + i * 14, tt = d.T[i];
        const el = mk('path', { d: `M${x + 10} ${ly} L${x + w - 10} ${ly} M${x + tt.dx} ${y} L${x + tt.dx} ${ly}`, class: cls(p, false) + ' bar' }, gg);
        if (!stat) TGT.push(() => el.setAttribute('class', cls(p, live(p)) + ' bar'));
      });
      tx(d.tag, x + 96, y + 15, 'wtag'); tx('L1 1–8 · L2 9–15 · L3 16–22 · 2 dây/pha', x + 96, y + 28, 'wsub');
      break;
    }
    case 'pebar': {
      R(gg, x, y, w, h, { class: 'wd w-strip', rx: 3 });
      LN(gg, x + 10, y + 30, x + w - 10, y + 30, 'wr pe bar');
      LN(gg, x + 30, y, x + 30, y + 30, 'wr pe');
      [70, 120, 170].forEach((dx, i) => {
        LN(gg, x + dx, y + 30, x + dx, y + 52, 'wr pe');
        LN(gg, x + dx - 8, y + 52, x + dx + 8, y + 52, 'wsym'); LN(gg, x + dx - 5, y + 56, x + dx + 5, y + 56, 'wsym');
        tx(['vỏ tủ', 'cửa tủ', 'ray H3, H4'][i], x + dx, y + 70, 'wsub', { 'text-anchor': 'middle', style: 'font-size:9px' });
      });
      tx(d.tag, x + 52, y + 20, 'wtag');
      break;
    }
    case 'kp': {
      R(gg, x, y, w, h, { class: 'wd w-relay', rx: 6 });
      tx(d.tag, x + 8, y + 50, 'wtag'); tx(d.sub, x + 8, y + 64, 'wsub'); tx('bảo vệ pha', x + 8, y + 76, 'wsub');
      const a = mk('circle', { cx: x + 30, cy: y + 94, r: 4.5, class: 'wled' }, gg), b = mk('circle', { cx: x + 50, cy: y + 94, r: 4.5, class: 'wled' }, gg);
      upd(() => { a.setAttribute('class', 'wled' + (S().cb ? ' on' : '')); b.setAttribute('class', 'wled' + (SM.phOK() ? ' on y' : '')); });
      break;
    }
    case 'sb': {
      R(gg, x, y, w, h, { class: 'wd w-dr', rx: 6 });
      tx(d.tag, x + 8, y + 18, 'wtag'); tx(d.sub, x + 8, y + 31, 'wsub');
      const c = mk('circle', { cx: x + 88, cy: y + 42, r: 18, class: 'wmush' }, gg);
      upd(() => c.setAttribute('class', 'wmush' + (S().estop ? ' on' : '')));
      break;
    }
    case 'fan': {
      R(gg, x, y, w, h, { class: 'wd w-relay', rx: 6 });
      tx(d.tag, x + 8, y + 56, 'wtag'); tx(d.sub, x + 8, y + 70, 'wsub');
      break;
    }
  }
  /* đường bên trong */
  (d.inner || []).forEach(el => drawInner(gg, d, el, netOf, stat));
  /* chân */
  d.T.forEach(t => {
    const px = d.x + t.dx, py = t.s === 't' ? d.y : d.y + d.h;
    mk('circle', { cx: px, cy: py, r: 4, class: 'wt' }, gg);
    const lab = t.lab != null ? t.lab : t.n;
    if (lab && d.kind !== 'strip') TX(gg, px + 3, t.s === 't' ? py + 14 : py - 7, lab, { class: 'wtl halo' });
    else if (lab) TX(gg, px + 3, t.s === 't' ? py + 13 : py - 6, lab, { class: 'wtl halo' });
  });
  return gg;
}
function innerPts(d, el) {
  const A = resolveIn(d, el.a), B = resolveIn(d, el.b);
  let pts, seg;
  if (A.s !== B.s) {
    if (Math.abs(A.x - B.x) < 0.5) { pts = [A, B]; seg = 0; }
    else { const my = d.y + 44 + (el.lv || 0) * 16; pts = [A, { x: A.x, y: my }, { x: B.x, y: my }, B]; seg = 2; }
  } else {
    const my = A.s === 'b' ? d.y + d.h - 22 - (el.lv || 0) * 14 : d.y + 22 + (el.lv || 0) * 14;
    pts = [A, { x: A.x, y: my }, { x: B.x, y: my }, B]; seg = 1;
  }
  return { A, B, pts, seg };
}
function resolveIn(d, name) {
  const t = term(d, name);
  return { t, x: d.x + t.dx, y: t.s === 't' ? d.y : d.y + d.h, s: t.s };
}
const poly = ps => 'M' + ps.map(p => `${p.x} ${p.y}`).join(' L');
function drawInner(g, d, el, netOf, stat) {
  const { A, B, pts, seg } = innerPts(d, el);
  const nA = netOf(d, A.t), nB = netOf(d, B.t);
  const netA = nA != null ? nA : nB, netB = nB != null ? nB : nA;
  if (el.k === 'link') {
    const p = mk('path', { d: poly(pts), class: cls(netA, false) + ' inn' }, g);
    if (!stat) TGT.push(() => p.setAttribute('class', cls(netA, live(netA)) + ' inn'));
    return;
  }
  let P = pts[seg], Q = pts[seg + 1];
  let c = { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 };
  if (el.k === 'main') c = { x: P.x, y: d.y + 40 };
  const len = Math.hypot(Q.x - P.x, Q.y - P.y) || 1, dv = { x: (Q.x - P.x) / len, y: (Q.y - P.y) / len };
  const gap = ['coil', 'lamp', 'tmr', 'box', 'fan'].includes(el.k) ? 8 : 7;
  const p0 = { x: c.x - dv.x * gap, y: c.y - dv.y * gap }, p1 = { x: c.x + dv.x * gap, y: c.y + dv.y * gap };
  const h1 = mk('path', { d: poly([...pts.slice(0, seg + 1), p0]), class: 'inn' }, g);
  const h2 = mk('path', { d: poly([p1, ...pts.slice(seg + 1)]), class: 'inn' }, g);
  const pr = { x: -dv.y, y: dv.x };
  let up = () => {};
  const contact = ['no', 'nc', 'main', 'cb'].includes(el.k);
  if (contact) {
    LN(g, p1.x - pr.x * 5, p1.y - pr.y * 5, p1.x + pr.x * 5, p1.y + pr.y * 5, 'wsym thin');
    if (el.k === 'nc') LN(g, p1.x, p1.y, p1.x + pr.x * 7, p1.y + pr.y * 7, 'wsym thin');
    const bl = LN(g, p0.x, p0.y, p1.x, p1.y, 'wblade');
    if (el.k === 'main') {
      R(g, A.x - 5, d.y + 96, 10, 18, { class: 'wheat' });
      mk('path', { d: `M${A.x} ${d.y + 98} l3 3 l-6 4 l6 4 l-3 3`, class: 'wsym thin' }, g);
    }
    if (el.k === 'cb') R(g, c.x + 3, c.y - 3, 6, 6, { class: 'wsymf' });
    up = (closed, cA, cB) => {
      bl.setAttribute('x2', closed ? p1.x : p1.x + pr.x * 9 + dv.x * -2); bl.setAttribute('y2', closed ? p1.y : p1.y + pr.y * 9 + dv.y * -2);
      bl.setAttribute('class', 'wblade ' + cB);
    };
  } else if (el.k === 'coil' || el.k === 'tmr' || el.k === 'box') {
    const vert = Math.abs(dv.y) > 0.5, ww = vert ? 10 : 16, hh = vert ? 16 : 10;
    const r = R(g, c.x - ww / 2, c.y - hh / 2, ww, hh, { class: 'wcoil' });
    up = (on) => r.setAttribute('class', 'wcoil' + (on ? ' on' : '') + (el.k === 'box' ? ' box' : ''));
  } else if (el.k === 'lamp' || el.k === 'fan') {
    const ci = mk('circle', { cx: c.x, cy: c.y, r: 7, class: 'wlamp ' + (el.col || 'y') }, g);
    if (el.k === 'lamp') { LN(g, c.x - 5, c.y - 5, c.x + 5, c.y + 5, 'wsym thin'); LN(g, c.x + 5, c.y - 5, c.x - 5, c.y + 5, 'wsym thin'); }
    else TX(g, c.x, c.y + 3.5, 'M', { class: 'wsub', 'text-anchor': 'middle', style: 'font-size:9px' });
    up = (on) => ci.setAttribute('class', 'wlamp ' + (el.col || 'y') + (on ? ' on' : ''));
  } else if (el.k === 'fuse') {
    R(g, c.x - 4, c.y - 9, 8, 18, { class: 'wcoil' });
    LN(g, c.x, c.y - 9, c.x, c.y + 9, 'wsym thin');
  }
  const run = () => {
    const st = stat ? (el.k === 'nc' || el.k === 'fuse') : (el.f ? !!el.f() : true);
    const la = stat ? false : live(netA);
    const cA = cls(netA, la);
    let cB;
    if (contact || el.k === 'fuse') cB = cls(netA, la && st);
    else cB = cls(netB, stat ? false : live(netB));
    h1.setAttribute('class', cA + ' inn'); h2.setAttribute('class', cB + ' inn');
    up(st, cA, cB);
  };
  run();
  if (!stat) TGT.push(run);
}

/* ---------- đi dây giữa các chân ---------- */
function routeAll(L) {
  const R_ = L.W.map(q => ({ q, A: resolve(L, q.a), B: resolve(L, q.b) }));
  const chOf = (p) => L.CH.findIndex(c => (p.s === 't' ? c.y1 === p.y : c.y0 === p.y));
  const groups = {};
  R_.forEach(r => {
    r.straight = r.q.direct || Math.abs(r.A.x - r.B.x) < 0.5;
    if (r.straight) return;
    r.ch = chOf(r.A);
    const cb = chOf(r.B);
    if (r.ch < 0 || r.ch !== cb) { r.bad = true; return; }
    const k = r.ch + '|' + r.q.net;
    (groups[k] = groups[k] || { ch: r.ch, net: r.q.net, list: [] }).list.push(r);
  });
  const byCh = {};
  Object.values(groups).forEach(gr => {
    const ends = gr.list.flatMap(r => [r.A, r.B]);
    gr.topShare = ends.filter(p => p.s === 'b').length / ends.length;
    gr.xs = ends.map(p => p.x);
    (byCh[gr.ch] = byCh[gr.ch] || []).push(gr);
  });
  Object.entries(byCh).forEach(([ci, list]) => {
    const c = L.CH[ci];
    list.sort((a, b) => b.topShare - a.topShare || (Math.max(...a.xs) - Math.min(...a.xs)) - (Math.max(...b.xs) - Math.min(...b.xs)));
    const pad = 30, room = c.y1 - c.y0 - 2 * pad, step = list.length > 1 ? Math.min(9, room / (list.length - 1)) : 0;
    list.forEach((gr, i) => { gr.y = list.length > 1 ? c.y0 + pad + i * step : (c.y0 + c.y1) / 2; });
  });
  R_.forEach(r => {
    if (r.straight) { r.pts = [r.A, r.B]; return; }
    if (r.bad) { const my = (r.A.y + r.B.y) / 2; r.pts = [r.A, { x: r.A.x, y: my }, { x: r.B.x, y: my }, r.B]; return; }
    const ty = groups[r.ch + '|' + r.q.net].y;
    r.pts = [r.A, { x: r.A.x, y: ty }, { x: r.B.x, y: ty }, r.B];
  });
  L.groups = groups;
  return R_;
}
function netMap(L, routes) {
  const M = {};
  routes.forEach(r => { M[tkey(r.A.d, r.A.t)] = r.q.net; M[tkey(r.B.d, r.B.t)] = r.q.net; });
  Object.values(L.D).forEach(d => d.T.forEach(t => { if (t.net && !M[tkey(d, t)]) M[tkey(d, t)] = t.net; }));
  return (d, t) => M[tkey(d, t)];
}
const LAYOUTS = {};
function getLayout(k) {
  if (!LAYOUTS[k]) { const L = k === 'chung' ? layoutChung() : layoutMotor(byId(k)); L.routes = routeAll(L); L.netOf = netMap(L, L.routes); LAYOUTS[k] = L; relabel(L); }
  return LAYOUTS[k];
}
const TABS = [{ k: 'chung', name: 'Nguồn chung' }, ...MOT.map(m => ({ k: m.id, name: m.name }))];
let cur = 'chung';
const svg = $('dWire'), cap = $('wCap');
function drawLayout(sv, L, V, capEl, opts) {
  opts = opts || {};
  TGT = V.upd;
  sv.innerHTML = '';
  sv.setAttribute('viewBox', `0 0 ${L.Wd} ${L.H}`);
  R(sv, 0, 0, L.Wd, L.H, { fill: '#fbfbf8' });
  R(sv, 8, 8, L.Wd - 16, L.H - 16, { class: 'frame' });
  const gDev = G(sv), gW = G(sv), gTop = G(sv);
  const devG = {};
  Object.values(L.D).forEach(d => { devG[d.id] = drawDevice(gDev, d, L.netOf, false); });
  L.routes.forEach(r => {
    const net = r.q.net, d = poly(r.pts);
    const el = mk('path', { d, class: cls(net, false) + (r.q.direct ? ' cab' : '') }, gW);
    const hit = mk('path', { d, class: 'whit' }, gW);
    const info = `Dây ${net}: ${endTxt(r.A)} → ${endTxt(r.B)} · ${r.q.cable || (r.q.direct ? 'cáp ra motor' : wt(net))}`;
    const o = { el, net, direct: r.q.direct, r };
    const show = () => { sv.classList.remove('focus'); V.wires.forEach(z => z.el.classList.remove('hl')); el.classList.add('hl'); capEl.textContent = info; };
    hit.addEventListener('pointerenter', () => { if (!sv.classList.contains('focus')) show(); }); hit.addEventListener('click', e => { e.stopPropagation(); show(); });
    V.wires.push(o);
  });
  Object.values(L.groups).forEach(gr => {
    const xs = [...new Set(gr.xs.map(v => Math.round(v)))].sort((a, b) => a - b);
    xs.slice(1, -1).forEach(x => mk('circle', { cx: x, cy: gr.y, r: 3.2, class: 'wdot' }, gW));
  });
  (L.extraDots || []).forEach(p => mk('circle', { cx: p.x, cy: p.y, r: 3.2, class: 'wdot' }, gW));
  const seen = new Set();
  L.routes.forEach(r => {
    /* bản vẽ tổng thể: dây thẳng ngắn chỉ ghi 1 nhãn ở giữa, để nhãn 2 đầu không đè nhau */
    if (opts.sizes && r.pts.length === 2 && Math.abs(r.A.x - r.B.x) < 0.5 && Math.abs(r.A.y - r.B.y) < 100) {
      const kA = tkey(r.A.d, r.A.t) + '|' + r.q.net, kB = tkey(r.B.d, r.B.t) + '|' + r.q.net;
      if (seen.has(kA) && seen.has(kB)) return;
      seen.add(kA); seen.add(kB);
      const x = r.A.x + 4, my = (r.A.y + r.B.y) / 2;
      const lab = TX(gTop, x, my, r.q.net, { class: 'wn halo', transform: `rotate(-90 ${x} ${my})`, 'text-anchor': 'middle', 'dominant-baseline': 'middle' });
      const z = wsz(r.q); if (z) mk('tspan', { class: 'wsz', dx: 3 }, lab, z);
      return;
    }
    [r.A, r.B].forEach(p => {
    const key = tkey(p.d, p.t) + '|' + r.q.net;
    if (seen.has(key)) return; seen.add(key);
    const t = p.s === 't' ? `rotate(-90 ${p.x + 4} ${p.y - 7})` : `rotate(90 ${p.x + 4} ${p.y + 7})`;
    const lab = TX(gTop, p.x + 4, p.s === 't' ? p.y - 7 : p.y + 7, r.q.net, { class: 'wn halo', transform: t, 'dominant-baseline': 'middle' });
    const z = opts.sizes && wsz(r.q);
    if (z) mk('tspan', { class: 'wsz', dx: 3 }, lab, z);
    });
  });
  if (opts.sizes) {
    /* cáp ra hiện trường: 1 nhãn mỗi cáp, motor ghi bên phải cáp, phao ghi trên phao */
    const cab = {};
    L.routes.forEach(r => {
      if (!r.q.cable || !CABTXT[r.q.cable]) return;
      const fd = [r.A, r.B].find(p => /^(motor|float|floatB|hmi)$/.test(p.d.kind)) || r.B;
      const k = r.q.cable + '|' + fd.d.id;
      const c = cab[k] = cab[k] || { t: CABTXT[r.q.cable], d: fd.d, xs: [], ys: [] };
      r.pts.forEach(q => { c.xs.push(q.x); c.ys.push(q.y); });
    });
    Object.values(cab).forEach(c => {
      if (c.d.kind === 'motor') TX(gTop, Math.max(...c.xs) + 14, (Math.min(...c.ys) + Math.max(...c.ys)) / 2 + 3, c.t, { class: 'wcab halo' });
      else TX(gTop, c.d.x + c.d.w / 2, c.d.y - 7, c.t.replace(/^cáp phao /, 'cáp ').replace(' mm²', ''), { class: 'wcab halo', 'text-anchor': 'middle' });
    });
    const lw = 560, lx = L.Wd - 400 - 10 - lw;
    R(sv, lx, L.H - 66, lw, 58, { class: 'frame', fill: '#fff' });
    SZLEG.forEach((s2, i) => TX(sv, lx + 10, L.H - 47 + i * 16, s2, { class: i ? 'tb-s sm' : 'tb-s' }));
  }
  R(sv, L.Wd - 400, L.H - 52, 392, 44, { class: 'frame', fill: '#fff' });
  TX(sv, L.Wd - 390, L.H - 31, L.title, { class: 'tb-t' });
  TX(sv, L.Wd - 390, L.H - 15, 'Vẽ theo mạch · từng sợi thật: xem bảng đi dây', { class: 'tb-s' });
  if (opts.devClick) {
    Object.entries(devG).forEach(([id, g]) => {
      g.style.cursor = 'pointer';
      g.addEventListener('click', e => { e.stopPropagation(); opts.devClick(id); });
    });
    sv.addEventListener('click', () => opts.devClick(null));
  }
  update();
  return devG;
}
function drawTab(k) {
  cur = k;
  VIEWS.tab = { upd: [], wires: [] };
  const L = getLayout(k);
  svg.style.minWidth = Math.round(L.Wd * 0.85) + 'px';
  drawLayout(svg, L, VIEWS.tab, cap);
  document.querySelectorAll('#wTabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === k)));
  cap.textContent = 'Chọn một dây để xem chi tiết.';
}
function update() {
  calcNets();
  Object.values(VIEWS).forEach(V => {
    V.wires.forEach(o => {
      const hl = o.el.classList.contains('hl');
      o.el.setAttribute('class', cls(o.net, live(o.net)) + (o.direct ? ' cab' : '') + (hl ? ' hl' : ''));
    });
    V.upd.forEach(f => f());
  });
}
const tabs = $('wTabs');
tabs.innerHTML = TABS.map(t => `<button type="button" role="tab" data-k="${t.k}" aria-selected="false">${t.name}</button>`).join('');
tabs.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (b) drawTab(b.dataset.k); });

/* ---------- bản vẽ tổng thể: toàn bộ tủ trên một trang ---------- */
const bottomize = (d, order, w) => {
  d.T = order.map(([n, dx]) => tm(n, 'b', dx));
  (d.inner || []).forEach(e => { e.lv = 0; });
  if (w) d.w = w;
  return d;
};
function fFloatB(id, f) {
  return { id, kind: 'floatB', tag: 'Phao ' + id, f, w: 80, h: 80,
    T: [tm('COM', 'b', 16), tm('NO', 'b', 42), tm('NC', 'b', 64)],
    inner: [{ a: 'COM', b: 'NO', k: 'no', f }, { a: 'COM', b: 'NC', k: 'nc', f: () => !f(), lv: 1 }] };
}
function fSelT(m) {
  const d = fSel(m);
  d.T = [tm('13', 't', 14), tm('14', 't', 36), tm('24', 't', 58), tm('23', 't', 80)];
  return d;
}
function layoutAll() {
  const D = {}, W = [], rows = [];
  const row = () => { rows.push({ devs: [] }); return rows.length - 1; };
  const put = (ri, d, x) => { d.row = ri; d.x = x; rows[ri].devs.push(d); D[d.id] = d; return d; };
  const w = (net, a, b, o) => W.push(Object.assign({ net, a, b }, o || {}));
  const ls1 = () => S().ls1, ls2 = () => S().ls2, ls3 = () => S().ls3;
  /* hàng 0: cáp vào, phao */
  const r0 = row();
  put(r0, { id: 'X0IN', kind: 'strip', tag: 'Cáp nguồn vào 3 pha + N + PE', w: 360, h: 46,
    T: [tm('L1', 'b', 40, { net: 'L1' }), tm('L2', 'b', 66, { net: 'L2' }), tm('L3', 'b', 92, { net: 'L3' }), tm('N', 'b', 210, { net: 'N' }), tm('PE', 'b', 330, { net: 'PE' })] }, 40);
  put(r0, fFloatB('LS1', ls1), 904); put(r0, fFloatB('LS2', ls2), 1004); put(r0, fFloatB('LS3', ls3), 1104);
  /* hàng 1: CB tổng, thanh N, thanh PE, cầu đấu phao */
  const r1 = row();
  put(r1, fCB(), 60);
  put(r1, { id: 'NB', kind: 'strip', tag: 'Thanh N', w: 100, h: 80, T: [tm('N', 't', 20, { net: 'N' }), tm('N', 'b', 70, { net: 'N' })] }, 230);
  put(r1, { id: 'PEB', kind: 'strip', tag: 'Thanh PE', w: 100, h: 80, T: [tm('PE', 't', 20, { net: 'PE' }), tm('PE', 'b', 70, { net: 'PE' })] }, 350);
  const x2 = fTB('X2', 'X2 · cầu đấu phao', ['1', '2', '3', '4', '5', '6'], [20, 46, 120, 146, 220, 246]); x2.w = 270; put(r1, x2, 900);
  /* hàng 2: cầu chì, bảo vệ pha, dừng khẩn, đèn pha, quạt, DTS */
  const r2 = row();
  ['F1', 'F2', 'F3', 'F4', 'F5'].forEach((f, i) => put(r2, fFuse(f, ['2A', '2A', '2A', '6A', '2A'][i]), 60 + i * 48));
  put(r2, bottomize(fKP(), [['L1', 14], ['L2', 36], ['L3', 58], ['12', 84], ['11', 106], ['14', 128], ['22', 154], ['21', 176], ['24', 198]], 212), 320);
  put(r2, fSB(), 548);
  [['HL1', 'L1', 'r'], ['HL2', 'L2', 'y'], ['HL3', 'L3', 'b']].forEach(([id, ph, c], i) => put(r2, fLamp(id, 'đèn pha ' + ph, c, () => live(ph)), 688 + i * 66));
  put(r2, bottomize(fFan(), [['L', 16], ['N', 40]], 64), 900);
  const DB = [['L', 14], ['N', 36], ['NC', 66], ['COM', 94], ['NO', 124]];
  put(r2, bottomize(fDTS(), DB, 140), 980);
  put(r2, bottomize(fDTS('DTS2', () => S().dts2, 'khuấy hóa chất'), DB, 140), 1136);
  /* hàng 3: rơ le phao, timer */
  const r3 = row();
  const RB = [['13', 14], ['14', 36], ['1', 62], ['9', 84], ['5', 106], ['4', 132], ['12', 154], ['8', 176]];
  const TB = [['2', 14], ['7', 36], ['4', 62], ['1', 84], ['3', 106], ['5', 132], ['8', 154], ['6', 176]];
  put(r3, bottomize(fRelay('KF1', () => S().kf1), RB, 192), 60);
  put(r3, bottomize(fRelay('KF2', () => S().kf2), RB, 192), 268);
  put(r3, bottomize(fTimer('TT1', () => S().o1, () => S().tt1, () => S().set1), TB, 192), 476);
  put(r3, bottomize(fTimer('TT2', () => S().o2, () => S().tt2, () => S().set2), TB, 192), 684);
  put(r3, bottomize(fRelay('KF3', () => S().kf3), RB, 192), 892);
  /* 4 dải motor, mỗi dải 3 motor */
  const bands = [];
  for (let i = 0; i < MOT.length; i += 3) bands.push(MOT.slice(i, i + 3));
  bands.forEach(list => {
    const rK = row(), rD = row(), rX = row(), rM = row();
    list.forEach((m, i) => {
      const x0 = 60 + i * 430, n = m.n;
      put(rK, fKOL(m, m.id === 'P2A' || m.id === 'P2B'), x0);
      put(rD, fSelT(m), x0 + 112);
      put(rD, fLamp('HG' + n, 'đèn chạy', 'g', K_(m.id), 't'), x0 + 218);
      put(rD, fLamp('HR' + n, 'đèn lỗi 220V', 'r', () => SM.ctrl() && S().ol[m.id], 't'), x0 + 288);
      const x1 = fTB('X1_' + n, 'X1 · M' + n, ['U', 'V', 'W', 'PE'], [20, 46, 72, 98]); x1.w = 116;
      x1.T.forEach(t => { t.own = 'X1'; t.ref = t.n + n; });
      put(rX, x1, x0);
      const mo = fMotor(m); mo.T.forEach((t, k) => { t.dx = [20, 46, 72, 98][k] + 14; });
      put(rM, mo, x0 - 14);
    });
  });
  /* dây */
  ['L1', 'L2', 'L3'].forEach((p, i) => w(p, 'X0IN:' + p, 'QF0:' + ['1/L1', '3/L2', '5/L3'][i]));
  w('N', 'X0IN:N', 'NB:N@t'); w('PE', 'X0IN:PE', 'PEB:PE@t');
  w('3', 'LS1:COM', 'X2:1@t', { cable: 'cáp phao' }); w('4', 'LS1:NO', 'X2:2@t', { cable: 'cáp phao' });
  w('3', 'LS2:COM', 'X2:3@t', { cable: 'cáp phao' }); w('5', 'LS2:NO', 'X2:4@t', { cable: 'cáp phao' });
  w('3', 'LS3:COM', 'X2:5@t', { cable: 'cáp phao' }); w('6', 'LS3:NO', 'X2:6@t', { cable: 'cáp phao' });
  const QO = { L1: 'QF0:2/T1', L2: 'QF0:4/T2', L3: 'QF0:6/T3' };
  w('L1', QO.L1, 'F1:vào'); w('L2', QO.L2, 'F2:vào'); w('L3', QO.L3, 'F3:vào'); w('L1', QO.L1, 'F4:vào'); w('L1', QO.L1, 'F5:vào');
  ['1', '2', '3'].forEach(i => { w('10' + i, `F${i}:ra`, `HL${i}:X1`); w('10' + i, `F${i}:ra`, 'KP:L' + i); w('N', 'NB:N@b', `HL${i}:X2`); });
  w('1', 'F4:ra', 'KP:11'); w('2', 'KP:14', 'SB0:11');
  ['FAN', 'DTS1', 'DTS2'].forEach(d => { w('105', 'F5:ra', d + ':L'); w('N', 'NB:N@b', d + ':N'); });
  const T3 = ['X2:1@b', 'X2:3@b', 'X2:5@b', 'KF1:9', 'KF2:9', 'KF3:9', 'TT1:2', 'TT2:2', 'TT2:8', 'DTS1:COM', 'DTS2:COM', 'K2:13', 'K3:13', ...MOT.flatMap(m => [`SA${m.n}:23`, `K${m.n}:97`])];
  T3.forEach(t => w('3', 'SB0:12', t));
  ['KF1:13', 'KF2:13', 'KF3:13', 'TT1:7', 'TT2:7', ...MOT.flatMap(m => [`K${m.n}:A2`, `HG${m.n}:X2`, `HR${m.n}:X2`])].forEach(t => w('N', 'NB:N@b', t));
  w('4', 'X2:2@b', 'KF1:14'); w('5', 'X2:4@b', 'KF2:14'); w('6', 'X2:6@b', 'KF3:14');
  w('200', 'KF3:5', 'SA10:13'); w('200', 'SA10:13', 'SA11:13');
  w('10', 'KF1:5', 'SA1:13'); w('20', 'KF2:5', 'TT1:8'); w('24', 'TT1:5', 'SA2:13'); w('34', 'TT1:6', 'SA3:13');
  w('40', 'DTS1:NO', 'SA4:13'); w('90', 'DTS2:NO', 'SA9:13'); w('50', 'TT2:5', 'SA5:13'); w('60', 'TT2:6', 'SA6:13');
  w('70', 'K2:14', 'SA7:13'); w('70', 'K3:14', 'SA7:13'); w('70', 'SA7:13', 'SA8:13');
  MOT.forEach(m => {
    const n = m.n, wp = m.wp, K = 'K' + n;
    ['L1', 'L2', 'L3'].forEach((p, i) => w(p, QO[p], `${K}:${['1/L1', '3/L2', '5/L3'][i]}`));
    [['2/T1', 'U'], ['4/T2', 'V'], ['6/T3', 'W']].forEach(([t, p]) => {
      w(wp + p, `${K}:${t}`, `X1_${n}:${p}@t`, { direct: 1 }); w(wp + p, `X1_${n}:${p}@b`, `M${n}:${p}`, { direct: 1, cable: 'cáp motor 4 lõi' });
    });
    w('PE', 'PEB:PE@b', `X1_${n}:PE@t`); w('PE', `X1_${n}:PE@b`, `M${n}:PE`, { direct: 1, cable: 'cáp motor 4 lõi' });
    w(wp + '9', `${K}:98`, `HR${n}:X1`);
    w(wp + '3', `${K}:96`, `${K}:A1`); w(wp + '3', `${K}:96`, `HG${n}:X1`);
    w(wp + '1', `SA${n}:14`, `SA${n}:24`);
    if (IL[m.id]) { const p = byId(IL[m.id]).n; w(wp + '1', `SA${n}:24`, `K${p}:31`); w(wp + '2', `K${p}:32`, `${K}:95`); }
    else w(wp + '1', `SA${n}:24`, `${K}:95`);
  });
  const L = { D, W, rows, key: 'all', title: 'Bản vẽ tổng thể · đấu dây toàn tủ' };
  routeRows(L);
  return L;
}
function ref2(L, ref) {
  const [di, tn] = ref.split(':');
  const d = L.D[di];
  if (!d) throw new Error('Không có thiết bị ' + ref);
  const t = term(d, tn);
  if (!t) throw new Error('Không có chân ' + ref);
  return { d, t };
}
function routeRows(L) {
  const rows = L.rows;
  rows.forEach(r => {
    r.h = Math.max(...r.devs.map(d => d.h));
    r.devs.forEach(d => {
      const hasT = d.T.some(t => t.s === 't'), hasB = d.T.some(t => t.s === 'b');
      if (hasT && hasB) d.h = r.h;
      d.align = hasB && !hasT ? 'b' : 't';
    });
  });
  const chOf = p => p.t.s === 't' ? p.d.row - 1 : p.d.row;
  const X = p => p.d.x + p.t.dx;
  const tnet = {};
  L.W.forEach(q => [q.a, q.b].forEach(rf => { const p = ref2(L, rf); tnet[tkey(p.d, p.t)] = q.net; }));
  const rowTerms = rows.map(r => r.devs.flatMap(d => d.T.map(t => ({ x: d.x + t.dx, net: tnet[tkey(d, t)] }))));
  const R_ = L.W.map(q => { const A = ref2(L, q.a), B = ref2(L, q.b); return { q, A, B, ca: chOf(A), cb: chOf(B), xa: X(A), xb: X(B) }; });
  const risers = [];
  const blocked = (x, net, c0, c1) => {
    for (let k = c0 + 1; k <= c1; k++) for (const d of rows[k].devs) if (x > d.x - 9 && x < d.x + d.w + 9) return true;
    for (let k = Math.max(0, c0); k <= Math.min(rows.length - 1, c1 + 1); k++) for (const t of rowTerms[k]) if (t.net !== net && Math.abs(t.x - x) < 8) return true;
    for (const z of risers) if (z.net !== net && Math.abs(z.x - x) < 8 && z.c0 <= c1 && z.c1 >= c0) return true;
    return false;
  };
  const cross = R_.filter(r => !r.q.direct && r.ca !== r.cb);
  cross.sort((p, q) => Math.abs(q.cb - q.ca) - Math.abs(p.cb - p.ca));
  cross.forEach(r => {
    const c0 = Math.min(r.ca, r.cb), c1 = Math.max(r.ca, r.cb), net = r.q.net, start = Math.round((r.xa + r.xb) / 2);
    let lx = null;
    const same = risers.filter(z => z.net === net).map(z => z.x).sort((p, q) => Math.abs(p - start) - Math.abs(q - start));
    for (const x of same) if (!blocked(x, net, c0, c1)) { lx = x; break; }
    for (let o = 0; lx == null && o < 5000; o += 3) for (const x of [start + o, start - o]) if (x > 18 && !blocked(x, net, c0, c1)) { lx = x; break; }
    r.lx = lx; r.c0 = c0; r.c1 = c1;
    risers.push({ x: lx, net, c0, c1 });
  });
  const groups = {};
  const gadd = (ch, net, x, pull) => { const k = ch + '|' + net; const g = groups[k] = groups[k] || { ch, net, xs: [], pull: [] }; g.xs.push(x); g.pull.push(pull); };
  const pullOf = p => p.t.s === 'b' ? -1 : 1;
  R_.forEach(r => {
    r.straight = r.q.direct || (r.ca === r.cb && Math.abs(r.xa - r.xb) < 0.5);
    if (r.straight) return;
    if (r.ca === r.cb) { gadd(r.ca, r.q.net, r.xa, pullOf(r.A)); gadd(r.ca, r.q.net, r.xb, pullOf(r.B)); return; }
    gadd(r.ca, r.q.net, r.xa, pullOf(r.A)); gadd(r.ca, r.q.net, r.lx, r.cb > r.ca ? 1 : -1);
    gadd(r.cb, r.q.net, r.xb, pullOf(r.B)); gadd(r.cb, r.q.net, r.lx, r.ca > r.cb ? 1 : -1);
  });
  const PAD = 44, STEP = 7;   /* chừa chỗ cho nhãn 'số dây + cỡ dây' ở đầu chân */
  const byCh = {};
  Object.values(groups).forEach(g => { (byCh[g.ch] = byCh[g.ch] || []).push(g); g.mp = g.pull.reduce((a, b) => a + b, 0) / g.pull.length; });
  const chH = rows.slice(0, -1).map((_, k) => { const n = (byCh[k] || []).length; return n ? Math.max(56, 2 * PAD + (n - 1) * STEP) : 44; });
  let y = 40;
  const CH = [];
  rows.forEach((r, k) => {
    r.y = y; y += r.h;
    r.devs.forEach(d => { d.y = d.align === 'b' ? r.y + r.h - d.h : r.y; });
    if (k < rows.length - 1) { CH.push({ y0: y, y1: y + chH[k] }); y += chH[k]; }
  });
  L.H = y + 80; L.CH = CH;
  Object.entries(byCh).forEach(([k, list]) => {
    list.sort((a, b) => a.mp - b.mp || (Math.max(...a.xs) - Math.min(...a.xs)) - (Math.max(...b.xs) - Math.min(...b.xs)));
    list.forEach((g, i) => { g.y = CH[k].y0 + PAD + i * STEP; });
  });
  const P = p => ({ d: p.d, t: p.t, x: X(p), y: p.t.s === 't' ? p.d.y : p.d.y + p.d.h, s: p.t.s });
  L.extraDots = [];
  L.routes = R_.map(r => {
    const A = P(r.A), B = P(r.B);
    let pts;
    if (r.straight) pts = [A, B];
    else if (r.ca === r.cb) { const ty = groups[r.ca + '|' + r.q.net].y; pts = [A, { x: A.x, y: ty }, { x: B.x, y: ty }, B]; }
    else {
      const ta = groups[r.ca + '|' + r.q.net].y, tb = groups[r.cb + '|' + r.q.net].y;
      pts = [A, { x: A.x, y: ta }, { x: r.lx, y: ta }, { x: r.lx, y: tb }, { x: B.x, y: tb }, B];
      for (let k = r.c0 + 1; k < r.c1; k++) {
        const g = groups[k + '|' + r.q.net];
        if (g && r.lx > Math.min(...g.xs) && r.lx < Math.max(...g.xs)) L.extraDots.push({ x: r.lx, y: g.y });
      }
    }
    return { q: r.q, A, B, pts };
  });
  L.groups = groups;
  const right = Math.max(...Object.values(L.D).map(d => d.x + d.w), ...risers.map(z => z.x));
  L.Wd = Math.max(1200, right + 60);
  L.netOf = netMap(L, L.routes);
}
const LALL = layoutAll();
const svgAll = $('dAll'), capAll = $('aCap');
const FN = {
  relay: { 13: 'Cuộn hút', 14: 'Cuộn hút', 9: 'Chung cực 1', 5: 'Thường mở cực 1', 1: 'Thường đóng cực 1', 12: 'Chung cực 2', 8: 'Thường mở cực 2', 4: 'Thường đóng cực 2' },
  tmr: { 2: 'Nguồn 220V', 7: 'Nguồn 220V', 1: 'Chung cực 1', 3: 'Thường mở cực 1', 4: 'Thường đóng cực 1', 8: 'Chung cực 2', 5: 'Thường đóng cực 2 (đóng ở khoảng OFF)', 6: 'Thường mở cực 2 (đóng ở khoảng ON)' },
  dts: { L: 'Nguồn L', N: 'Nguồn N', COM: 'Chung tiếp điểm ra', NO: 'Thường mở, đóng theo lịch', NC: 'Thường đóng' },
  kp: { L1: 'Đo pha L1', L2: 'Đo pha L2', L3: 'Đo pha L3', 11: 'Chung cực 1', 14: 'Thường mở, đóng khi pha tốt', 12: 'Thường đóng', 21: 'Chung cực 2', 24: 'Thường mở, đóng khi pha tốt', 22: 'Thường đóng' },
  floatB: { COM: 'Dây chung', NO: 'Đóng khi phao nổi lên', NC: 'Đóng khi phao chìm' },
  tb: { 1: 'Phao LS1 · dây chung', 2: 'Phao LS1 · dây đóng khi nổi', 3: 'Phao LS2 · dây chung', 4: 'Phao LS2 · dây đóng khi nổi', 5: 'Phao LS3 · dây chung', 6: 'Phao LS3 · dây đóng khi nổi' },
  sb: { 11: 'Thường đóng, mở khi nhấn', 12: 'Thường đóng, mở khi nhấn', 13: 'Thường mở, đóng khi nhấn', 14: 'Thường mở, đóng khi nhấn' }
};
const GL = { 3: 'dây 3 chung, nguồn điều khiển sau dừng khẩn', N: 'thanh N', PE: 'thanh PE', L1: 'pha L1 sau QF0', L2: 'pha L2 sau QF0', L3: 'pha L3 sau QF0' };
const GSRC = { 3: 'SB0:12', N: 'NB:N', PE: 'PEB:PE', L1: 'QF0:2/T1', L2: 'QF0:4/T2', L3: 'QF0:6/T3' };
function termsOf(L, id) {
  const d = L.D[id];
  return d.T.map(t => {
    const re = REAL && !(d.kind === 'tb' && t.s === 't') && REAL[pinId({ d, t })];
    if (re) return { t, to: re.map(z => ({ net: z.net, to: NAMEQ(z.to), type: /lõi|cáp/.test(z.size) ? z.size : 'VCm ' + z.size })) };
    const ws = L.routes.filter(r => (r.A.d === d && r.A.t === t) || (r.B.d === d && r.B.t === t));
    const to = ws.map(r => {
      const o = r.A.d === d && r.A.t === t ? r.B : r.A, net = r.q.net, src = GSRC[net];
      const txt = src && src === endTxt(o) ? `${GL[net]} (gốc ${src})` : endTxt(o);
      return { net, to: txt, type: r.q.cable || wt(net) };
    });
    return { t, to };
  });
}
const tLab = (d, t) => (t.lab || t.n) + (d.kind === 'tb' ? (t.s === 't' ? ' (phía phao)' : ' (phía trong tủ)') : '');
let devGAll = {};
function focusDev(id) {
  const V = VIEWS.all;
  V.wires.forEach(o => o.el.classList.remove('hl'));
  Object.values(devGAll).forEach(g => g.classList.remove('sel'));
  if (!id) { svgAll.classList.remove('focus'); capAll.innerHTML = 'Chạm vào một thiết bị để xem từng dây của nó đi đâu, hoặc chạm vào một dây.'; return; }
  const d = LALL.D[id];
  svgAll.classList.add('focus');
  devGAll[id].classList.add('sel');
  V.wires.forEach(o => { if (o.r.A.d === d || o.r.B.d === d) o.el.classList.add('hl'); });
  const rowsTxt = termsOf(LALL, id).filter(x => x.to.length).map(x => `<li><b>${esc(tLab(d, x.t))}</b> · dây ${esc(x.to.map(z => z.net).filter((v, i, a) => a.indexOf(v) === i).join(', '))} → ${esc(x.to.map(z => z.to).join(', '))}</li>`).join('');
  capAll.innerHTML = `<b>${esc(d.tag || id)}</b>${d.sub ? ' · ' + esc(d.sub) : ''}<ul>${rowsTxt || '<li>Không có dây</li>'}</ul>`;
}
function drawAll() {
  VIEWS.all = { upd: [], wires: [] };
  devGAll = drawLayout(svgAll, LALL, VIEWS.all, capAll, { devClick: focusDev, sizes: true });
  focusDev(null);
}
let zoom = 'fit';
function applyZoom() {
  svgAll.style.width = zoom === 'fit' ? '100%' : Math.round(LALL.Wd * zoom) + 'px';
  svgAll.style.minWidth = zoom === 'fit' ? '0' : '';
  document.querySelectorAll('#ovZoom button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.z === String(zoom))));
}
$('ovZoom').addEventListener('click', e => { const b = e.target.closest('button[data-z]'); if (!b) return; zoom = b.dataset.z === 'fit' ? 'fit' : +b.dataset.z; applyZoom(); });

/* ---------- dây phao, dây rơ le: từng chân đi đâu ---------- */
const PATHS = {
  LS1: 'Dây 3 (sau dừng khẩn) vào X2:1, đi ra dây chung của phao LS1. Nước dâng, phao nổi, tiếp điểm đóng: điện về X2:2 theo dây 4, vào KF1 chân 14, qua cuộn hút, ra chân 13 về N. KF1 hút thì 9-5 đóng: dây 3 sang dây 10, vào SA1 chân 13 (vị trí Tự động), ra chân 14 thành dây 11, qua OL1 95-96, ra dây 13 vào K1 A1: bơm hố gom chạy. Đèn xanh HG1 trên cửa tủ sáng theo K1.',
  LS2: 'Dây 3 vào X2:3, đi ra dây chung của phao LS2. Phao nổi: điện về X2:4 theo dây 5, vào KF2 chân 14, qua cuộn, ra chân 13 về N. KF2 hút thì 9-5 đóng: dây 3 sang dây 20, vào TT1 chân 8. TT1 đang ở khoảng OFF: 8-5 đóng, ra dây 24 vào SA2:13, qua K3 31-32 (khóa chéo), OL2 95-96, vào K2 A1: bơm A chạy. Khoảng ON: 8-6 đóng, ra dây 34 vào SA3:13, qua K2 31-32, OL3, vào K3 A1: bơm B chạy. K2 hoặc K3 hút thì tiếp điểm UA-1 13-14 cấp dây 70 cho SA7, SA8: 2 bơm định lượng chạy theo.',
  LS3: 'Phao trong bể khử trùng. Dây 3 vào X2:5, đi ra dây chung của phao LS3. Nước dâng, phao nổi: điện về X2:6 theo dây 6, vào KF3 chân 14, qua cuộn, ra chân 13 về N. KF3 hút thì 9-5 đóng: dây 3 sang dây 200, vào chân 13 của cả SA10 và SA11. SA10 ở Tự động: ra dây 201, qua OL10 95-96, dây 203 vào K10 A1: bơm cột lọc A chạy. SA11 ở Tự động: dây 211, OL11, dây 213 vào K11: bơm cột lọc B chạy cùng lúc. Không có khóa chéo, bơm này quá tải thì bơm kia vẫn chạy. Nước xuống thấp, phao chìm, KF3 nhả: cả 2 bơm dừng.',
  X2: 'Phía trên là cáp phao đi ra bể, phía dưới là dây trong tủ. Mỗi phao dùng 2 dây: dây chung và dây đóng khi phao nổi. Dây thứ ba của phao (đóng khi phao chìm) bọc cách điện, để trống. 1-2 phao hố gom, 3-4 phao bể điều hòa, 5-6 phao bể khử trùng.',
  KF3: 'Cuộn hút 13-14 nhận điện qua phao LS3 (dây 6). Cực 1 (9-5) cấp dây 200 cho chân 13 của SA10 và SA11: 2 bơm cột lọc chạy song song. Cực 2 (12-8) để trống, dùng dự phòng.',
  KF1: 'Cuộn hút 13-14 nhận điện qua phao LS1. Cực 1 (9-5) đóng mạch tự động của bơm hố gom. Cực 2 (12-8) để trống, dùng dự phòng.',
  KF2: 'Cuộn hút 13-14 nhận điện qua phao LS2. Cực 1 (9-5) cấp dây 20 cho chân 8 của TT1. Cực 2 (12-8) để trống, dùng dự phòng.',
  TT1: 'Luôn có điện ở chân 2-7 nên luôn đếm giờ. Chân 8 chỉ có điện khi phao bể điều hòa bật (dây 20 từ KF2). 8-5 cấp cho bơm A, 8-6 cấp cho bơm B. Cực 1 (1-3, 1-4) để trống.',
  TT2: 'Luôn có điện ở chân 2-7. Chân 8 nhận thẳng dây 3, nên 2 máy thổi khí luôn có một máy chạy. 8-5 ra dây 50 cho máy 1, 8-6 ra dây 60 cho máy 2. Cực 1 để trống.',
  DTS1: 'Nguồn lấy sau F5 (dây 105) nên đồng hồ vẫn chạy khi nhấn dừng khẩn. COM nhận dây 3; đến giờ thì NO đóng, ra dây 40 vào SA4:13, qua OL4, vào K4 A1: bơm bùn chạy.',
  DTS2: 'Một DTS-100 riêng cho motor khuấy bồn hóa chất, cài lịch khuấy riêng. Nguồn cũng lấy sau F5 (dây 105). COM nhận dây 3; đến giờ NO đóng, ra dây 90 vào SA9:13, qua OL9 95-96, vào K9 A1: motor khuấy chạy. Hết giờ NO mở, motor dừng.',
  KP: 'Đo 3 pha qua F1–F3 (dây 101–103). F4 cấp dây 1 vào chân 11; pha tốt thì 11-14 đóng, ra dây 2 sang SB0 11-12, thành dây 3 nuôi toàn bộ mạch điều khiển. Cực 2 (21-22-24) để trống. Đèn LED trên KP cho biết pha có tốt không.'
};
const FR = [['LS1', 'Phao hố gom', 'phao cáp nghiêng 3 dây'], ['LS2', 'Phao bể điều hòa', 'phao cáp nghiêng 3 dây'], ['LS3', 'Phao bể khử trùng', 'phao cáp nghiêng 3 dây'], ['X2', 'Cầu đấu phao', 'cầu đấu gắn ray 2,5 mm²'],
  ['KF1', 'Rơ le phao hố gom', 'Omron MY2N 220VAC + đế PYF08A'], ['KF2', 'Rơ le phao bể điều hòa', 'Omron MY2N 220VAC + đế PYF08A'], ['KF3', 'Rơ le phao bể khử trùng', 'Omron MY2N 220VAC + đế PYF08A'],
  ['TT1', 'Timer luân phiên bơm điều hòa', 'Omron H3CR-F8 + đế PF083A'], ['TT2', 'Timer luân phiên máy thổi khí', 'Omron H3CR-F8 + đế PF083A'],
  ['DTS1', 'Timer bơm bùn', 'DTS-100 · số chân in trên máy có thể khác (Ước đoán)'], ['DTS2', 'Timer motor khuấy hóa chất', 'DTS-100 · số chân in trên máy có thể khác (Ước đoán)'], ['KP', 'Rơ le bảo vệ pha', 'Schneider RM22TR33']];
const frBox = $('frList');
function drawCards() {
frBox.innerHTML = '';
FR.forEach(([id, name, model]) => {
  const d = LALL.D[id];
  const card = document.createElement('article');
  card.className = 'frcard';
  const fn = FN[d.kind] || {};
  const list = termsOf(LALL, id);
  const body = list.map(({ t, to }) => {
    const f = fn[t.n] || '';
    if (!to.length) return `<tr class="unused"><td><b>${esc(tLab(d, t))}</b></td><td>${esc(f)}</td><td>–</td><td>${d.kind === 'floatB' ? 'Bọc cách điện, để trống' : 'Để trống'}</td></tr>`;
    const nets = to.map(z => z.net).filter((v, i, a) => a.indexOf(v) === i).join(', ');
    return `<tr><td><b>${esc(tLab(d, t))}</b></td><td>${esc(f)}</td><td><b>${esc(nets)}</b><br><span class="mute">${esc(to[0].type)}</span></td><td>${to.map(z => esc(z.to)).join('<br>')}</td></tr>`;
  }).join('');
  card.innerHTML = `<div class="frhead"><div><h3>${esc(id)} · ${esc(name)}</h3><p class="mute">${esc(model)}</p></div><button type="button" class="frbtn" data-id="${id}">Xem trên bản vẽ</button></div>
    <p class="frpath">${esc(PATHS[id] || '')}</p>
    <div class="scroll plain"><table class="ptab"><thead><tr><th>Chân</th><th>Chức năng</th><th>Dây</th><th>Nối tới</th></tr></thead><tbody>${body}</tbody></table></div>`;
  frBox.appendChild(card);
});
}
drawCards();
frBox.addEventListener('click', e => {
  const b = e.target.closest('.frbtn'); if (!b) return;
  zoom = 1; applyZoom();
  focusDev(b.dataset.id);
  const g = devGAll[b.dataset.id], wrap = $('ovWrap');
  $('overall').scrollIntoView({ behavior: 'smooth', block: 'start' });
  const d = LALL.D[b.dataset.id];
  setTimeout(() => { wrap.scrollLeft = Math.max(0, d.x - 200); }, 300);
});

/* ---------- bảng đấu nối ---------- */
const ALL = new Map();
TABS.forEach(tb => {
  const L = getLayout(tb.k);
  L.routes.forEach(r => {
    if ((r.A.d.id === r.B.d.id && r.A.d.kind === 'tb') || r.A.d.kind === 'off' || r.B.d.kind === 'off') return;
    const a = endTxt(r.A), b = endTxt(r.B);
    const key = [a, b].sort().join('|') + '|' + r.q.net;
    const type = r.q.cable || (r.q.direct ? 'cáp motor 4 lõi' : wt(r.q.net));
    if (!ALL.has(key)) ALL.set(key, { net: r.q.net, a, b, type, tabs: [] });
    const o = ALL.get(key);
    if (!o.tabs.includes(tb.name)) o.tabs.push(tb.name);
  });
});
const rows = [...ALL.values()];
const ord = n => { const v = parseFloat(String(n).replace(/[^\d.]/g, '')); return /^\d/.test(n) ? v : /^I/.test(n) ? 1000 + v : 2000; };
rows.sort((p, q) => ord(p.net) - ord(q.net) || String(p.net).localeCompare(String(q.net)) || p.a.localeCompare(q.a));
const sel = $('wlFilter');
sel.innerHTML = '<option value="">Tất cả</option>' + TABS.map(t => `<option value="${t.name}">${t.name}</option>`).join('');
function fillList() {
  const f = sel.value;
  const list = rows.filter(r => !f || r.tabs.includes(f));
  $('wlT').innerHTML = list.map(r => `<tr><td><b>${esc(r.net)}</b></td><td>${esc(r.a)}</td><td>${esc(r.b)}</td><td>${esc(r.type)}</td><td>${esc(r.tabs.join(', '))}</td></tr>`).join('');
  $('wlCount').textContent = `${list.filter(r => !r.ngoai).length} sợi trong tủ, ${list.filter(r => r.ngoai).length} lõi cáp ra ngoài`;
}
sel.addEventListener('change', fillList);
fillList();

/* ---------- một nguồn duy nhất cho mọi bảng: danh sách từng sợi của phần đi dây trong máng (ROUTING.rows) ----------
   Chân cầu đấu ghi theo số thật (TB:4, TC:7…), không ghi theo tên dây, để khỏi lẫn dây 3 với chân số 3. */
const NAMEQ = q => String(q).replace(/^K(\d+):(9[5-8]|2\/T1|4\/T2|6\/T3)$/, 'OL$1:$2').replace(/^PLC:COM1$/, 'PLC:RS232').replace(/^PLC:C(\d)$/, 'PLC:COM$1');
const pinId = p => `${p.t.own || p.d.id}:${p.t.ref || p.t.n}`.replace(/^OL(\d+:)/, 'K$1').replace(/^K(\d+):(1[34]|2[12])$/, (q, n, c) => REAL && REAL[`UA${n}:${c}`] ? `UA${n}:${c}` : q);
const SRC = q => /^(TB|TC|TN|TF|TM|X0|XB|X1|X2):/.test(q) || q === 'F8:ra';
const FLT = { LS1: ['P1'], LS2: ['P2A', 'P2B'], LS3: ['P4A', 'P4B'], KF1: ['P1'], KF2: ['P2A', 'P2B'], KF3: ['P4A', 'P4B'], TT1: ['P2A', 'P2B'], TT2: ['B1', 'B2'], DTS1: ['P3'], DTS2: ['MX'], X0: ['P1'], X1: ['P2A', 'P2B'], X32: ['P4A', 'P4B'] };
/* từ chân p đi theo cùng số dây tới cầu đấu gần nhất: trả về điểm đấu kế tiếp */
function nextPoint(id, net) {
  const start = (REAL[id] || []).filter(z => z.net === net);
  const seen = new Set([id]);
  let q = start.map(z => ({ first: z.to, at: z.to }));
  while (q.length) {
    const hit = q.find(z => SRC(z.at)); if (hit) return hit.first;
    const nx = [];
    q.forEach(z => { if (seen.has(z.at)) return; seen.add(z.at); (REAL[z.at] || []).forEach(o => { if (o.net === net && !seen.has(o.to)) nx.push({ first: z.first, at: o.to }); }); });
    q = nx;
  }
  return start.length ? start[0].to : null;
}
function relabel(L) {
  if (!REAL || L.key === 'all') return;
  Object.values(L.D).forEach(d => {
    if (d.kind !== 'strip' || d.id === 'X0IN' || L.key === 'at01') return;
    d.T.forEach(t => {
      if (!t.net) return;
      const o = L.routes.filter(r => (r.A.d === d && r.A.t === t) || (r.B.d === d && r.B.t === t)).map(r => nextPoint(pinId(r.A.d === d && r.A.t === t ? r.B : r.A), t.net)).filter(Boolean);
      const uni = [...new Set(o)], st = uni.filter(SRC);
      const pick = st.length ? st : uni;
      t.real = pick.length ? NAMEQ(pick[0]) : t.net === 'PE' ? 'thanh PE' : null;
      if (t.real) t.lab = t.real.replace(/^(TB|X0):/, '$1.').replace(/^(TC|TN|XB):/, '$1 ').replace(/^PLC:/, 'PLC ').replace(/^thanh PE$/, 'PE');
    });
  });
}
function sync(list) {
  REAL = {};
  list.forEach(r => [[r.a, r.b], [r.b, r.a]].forEach(([p, q]) => { (REAL[p] = REAL[p] || []).push({ net: r.net, to: q, size: r.size }); }));
  const ty = s => /lõi|cáp/.test(s) ? s : 'VCm ' + s, nm = id => byId(id).name;
  const who = q => { const m = /^(?:K|OL|SA|HG|HR|M)(\d+):/.exec(q) || /^(?:TM|X1):[UVWPE]+(\d+)$/.exec(q); if (m) return [MOT[m[1] - 1].name];
    const f = /^(LS\d|KF\d|TT\d|DTS\d)/.exec(q) || /^PLC:(X\d+)$/.exec(q); if (f && FLT[f[1]]) return FLT[f[1]].map(nm);
    const t = /^(?:TF|X2):(\d)$/.exec(q); return t ? FLT['LS' + Math.ceil(t[1] / 2)].map(nm) : []; };
  const old = rows.filter(r => r.type === 'cáp motor 4 lõi' || r.type === 'cáp phao' || (r.tabs.every(t => /AT-01/.test(t)) && !/^(TB|X0):/.test(r.a) && !/^(TB|X0):/.test(r.b)));
  const real = list.map(r => { const t = [...new Set([...who(r.a), ...who(r.b)])]; return { net: String(r.net), a: NAMEQ(r.a), b: NAMEQ(r.b), type: ty(r.size), tabs: t.length ? t : [TABS[0].name] }; });
  rows.length = 0; rows.push(...real, ...old.map(r => Object.assign(r, { ngoai: 1 })));
  rows.sort((p, q) => ord(p.net) - ord(q.net) || String(p.net).localeCompare(String(q.net)) || p.a.localeCompare(q.a, 'vi', { numeric: true }));
  Object.values(LAYOUTS).forEach(relabel);
  fillList(); drawCards(); drawTab(cur);
}

/* ---------- sơ đồ chân từng thiết bị ---------- */
const m2 = byId('P2A');
const CARDS = [
  { t: 'CB tổng QF0', s: 'LS ABN53c 3P 30A · bảo vệ ngắn mạch duy nhất của tủ', dev: () => fCB(), rows: [
    ['1/L1 3/L2 5/L3', 'Đầu vào', 'Cáp nguồn L1 L2 L3'], ['2/T1 4/T2 6/T3', 'Đầu ra', `Mỗi pha 2 dây 2,5 mm² → cầu đấu X0 → K1…K${MOT.length}, F1…F5`]] },
  { t: 'Cầu chì F1–F5', s: 'Ống 10×38 mm + đế', dev: () => fFuse('F4', '6A'), rows: [
    ['vào', 'Đầu trên', 'F1, F4, F5: L1 · F2: L2 · F3: L3'], ['ra', 'Đầu dưới', 'F1–F3 (2A): dây 101–103 → đèn pha, KP · F4 (6A): dây 1 → KP 11 · F5 (2A): dây 105 → DTS1, DTS2, quạt']] },
  { t: 'Rơ le bảo vệ pha KP', s: 'Schneider RM22TR33 · tự lấy nguồn từ 3 pha', dev: () => fKP(), rows: [
    ['L1 L2 L3', 'Đo pha', 'Dây 101, 102, 103 (sau F1–F3)'], ['11-14', 'Thường mở, đóng khi pha tốt', 'Dây 1 (F4) → dây 2 (SB0 11)'],
    ['11-12', 'Thường đóng', 'Để trống'], ['21-24', 'Thường mở, đóng khi pha tốt', 'Để trống (dự phòng)'], ['21-22', 'Thường đóng', 'Để trống']] },
  { t: 'Nút dừng khẩn SB0', s: 'Nấm đỏ phi 22, 1NC + 1NO', dev: () => fSB(), rows: [
    ['11-12', 'Thường đóng, mở khi nhấn', 'Dây 2 → dây 3 (nguồn mạch điều khiển)'], ['13-14', 'Thường mở, đóng khi nhấn', 'Để trống (có thể mua loại chỉ 1NC)']] },
  { t: `Contactor K1–K${MOT.length} + rơ le nhiệt OL1–OL${MOT.length}`, s: 'LS MC-9b (cuộn 220V, 1NO+1NC) + MT-32 cắm thẳng dưới contactor', dev: () => fKOL(m2, true), rows: [
    ['1/L1 3/L2 5/L3', 'Tiếp điểm chính vào', 'Cầu đấu X0, mỗi contactor 3 sợi riêng'], ['2/T1 4/T2 6/T3 (OL)', 'Ra motor', 'X1 U V W'],
    ['A1', 'Cuộn hút', 'Dây n3 từ OL 96 (n = số motor 1–9; motor 10, 11 dùng 20x, 21x: dây 203, 213)'], ['A2', 'Cuộn hút', 'N'],
    ['43-44', 'Phụ thường mở', 'Để trống (dự phòng)'], ['31-32', 'Phụ thường đóng', 'Khóa chéo: K2↔K3, K5↔K6; motor khác (kể cả 2 bơm cột lọc chạy song song) để trống'],
    ['95-96 (OL)', 'Thường đóng, mở khi quá tải', 'Nối tiếp trước cuộn: dây n1/n2 → n3'], ['97-98 (OL)', 'Thường mở, đóng khi quá tải', '97 ← dây 3 · 98 → dây n9 → đèn đỏ HR'],
    ['13-14 (UA-1)', 'Phụ thường mở, chỉ K2, K3', 'Dây 3 → dây 70 cho 2 bơm định lượng'], ['21-22 (UA-1)', 'Phụ thường đóng', 'Để trống'], ['Số chân phụ', 'Theo catalog LS', 'MC-9b in 43-44 (NO), 31-32 (NC); khối UA-1 gắn hông trái in 13-14, 21-22. Đối chiếu số in trên thiết bị thật']] },
  { t: 'Rơ le trung gian KF1, KF2, KF3', s: 'Omron MY2N 220VAC + đế PYF08A', dev: () => fRelay('KF2', () => false), rows: [
    ['13-14', 'Cuộn hút 220VAC', '14 ← dây sau phao (4, 5 hoặc 6), 13 → N'], ['9', 'Chung cực 1', 'Dây 3'],
    ['5', 'Thường mở cực 1', 'KF1 → dây 10 (SA1 13) · KF2 → dây 20 (TT1 chân 8) · KF3 → dây 200 (SA10, SA11 chân 13)'], ['1', 'Thường đóng cực 1', 'Để trống'],
    ['12', 'Chung cực 2', 'Để trống (dự phòng)'], ['8', 'Thường mở cực 2', 'Để trống'], ['4', 'Thường đóng cực 2', 'Để trống']] },
  { t: 'Timer đôi TT1, TT2', s: 'Omron H3CR-F8 + đế PF083A · chế độ nhấp nháy, bắt đầu bằng OFF', dev: () => fTimer('TT1', () => false, () => 0, () => 20), rows: [
    ['2-7', 'Nguồn 220VAC', '2 ← dây 3, 7 → N'], ['8', 'Chung cực 2', 'TT1 ← dây 20 · TT2 ← dây 3'],
    ['5', 'Thường đóng cực 2 (đóng ở khoảng OFF)', 'TT1 → dây 24 (bơm A) · TT2 → dây 50 (máy 1)'], ['6', 'Thường mở cực 2 (đóng ở khoảng ON)', 'TT1 → dây 34 (bơm B) · TT2 → dây 60 (máy 2)'],
    ['1', 'Chung cực 1', 'Để trống (dự phòng)'], ['3', 'Thường mở cực 1 (Có khả năng cao)', 'Để trống'], ['4', 'Thường đóng cực 1', 'Để trống']] },
  { t: 'Timer hẹn giờ DTS-100 (DTS1, DTS2)', s: 'DTS1 lịch bơm bùn · DTS2 lịch khuấy hóa chất · số chân in trên máy có thể khác (Ước đoán)', dev: () => fDTS(), rows: [
    ['L, N', 'Nguồn 220VAC', 'Dây 105 (F5), N · lấy trước dừng khẩn để đồng hồ không mất giờ'], ['COM', 'Chung tiếp điểm ra', 'Dây 3'],
    ['NO', 'Thường mở, đóng theo lịch', 'DTS1: dây 40 → SA4 13 · DTS2: dây 90 → SA9 13'], ['NC', 'Thường đóng', 'Để trống']] },
  { t: `Công tắc 3 vị trí SA1–SA${MOT.length}`, s: 'Loại giữ, phi 22, 2 khối thường mở', dev: () => fSel(m2), rows: [
    ['13-14', 'Đóng ở Tự động', '13 ← điều kiện tự động (dây 10, 24, 34, 40, 50, 60, 70, 90, 200) · 14 → dây n1'],
    ['23-24', 'Đóng ở Tay', '23 ← dây 3 · 24 → dây n1 (cầu nối với 14)'], ['Vị trí 0', 'Cả hai mở', 'Motor dừng']] },
  { t: 'Đèn báo phi 22', s: 'Tất cả 220VAC · HG xanh · HR đỏ · HL1–HL3 báo pha', dev: () => fLamp('HG2', 'đèn chạy', 'g', () => false), rows: [
    ['X1', 'Đầu vào', 'HG: dây n3 (cùng A1) · HR: dây n9 (sau OL 98) · HL: dây 101–103'], ['X2', 'Đầu về', 'N']] },
  { t: 'Phao điện LS1, LS2, LS3', s: 'Phao cáp nghiêng có quả đối trọng, 3 dây (thường đen = chung, nâu = đóng khi phao nổi, xanh = đóng khi phao chìm; Ước đoán). Đo trước khi đấu: kẹp đồng hồ vào 2 dây, nâng phao lên, cặp nào thông là chung + đóng khi nổi. Dùng cặp này, dây còn lại bọc cách điện. Khoảng bật–tắt chỉnh bằng đoạn cáp từ đối trọng tới phao.', dev: () => fFloat('LS2', () => false), rows: [
    ['COM', 'Dây chung', 'X2:1 (LS1), X2:3 (LS2), X2:5 (LS3) ← dây 3'], ['NO', 'Đóng khi phao nổi lên', 'X2:2 (LS1, dây 4), X2:4 (LS2, dây 5), X2:6 (LS3, dây 6)'], ['NC', 'Đóng khi phao chìm', 'Bọc cách điện, để trống']] },
  { t: 'Cầu đấu X0, XB, X1, X2', s: 'Cầu đấu gắn ray 2,5 mm² + thanh nối', dev: () => fTB('X1', 'X1 · ra motor', ['U', 'V', 'W', 'PE'], [20, 46, 72, 100]), rows: [
    ['X0', 'Cầu đấu pha', 'L1 chân 1–8, L2 chân 9–15, L3 chân 16–22 (mỗi pha 2 đoạn răng lược)'], ['XB', 'Cầu đấu điều khiển', 'Dây 3 (220V) chân 1–7 · N chân 8–13, chân 8 nhận lõi N 6 mm² của cáp nguồn. X0 3 là pha L1, không phải dây 3'], ['X1', 'Ra motor', 'U V W PE cho từng motor (U1…U11, …)'], ['X2', 'Ra phao', '1-2 phao LS1 · 3-4 phao LS2 · 5-6 phao LS3']] },
  { t: 'Quạt hút tủ (có lọc, chụp mưa)', s: '150 × 150 mm, 220VAC, lưu lượng ghi ≥ 120 m³/h · đặt hông trên, cửa gió lọc ở hông dưới · nên nối thermostat 35 °C nối tiếp dây L (105 → thermostat → quạt)', dev: () => fFan(), rows: [['L, N', 'Nguồn', 'Dây 105 (F5), N · qua thermostat nếu có']] }
];
const grid = $('pinGrid');
CARDS.forEach(c => {
  const card = document.createElement('article');
  card.className = 'pcard';
  card.innerHTML = `<h3>${esc(c.t)}</h3><p class="mute">${esc(c.s)}</p>`;
  const d = c.dev();
  d.x = 20; d.y = 24;
  d.T.forEach((t, i) => { if (t.dx == null) t.dx = t.pin != null ? t.pin : 20 + i * 28; });
  if (d.kind === 'motor' || d.kind === 'float') d.T.forEach((t, i) => { t.dx = 20 + i * 24; });
  if (d.kind === 'plc') d.w = Math.max(...d.T.map(t => t.dx)) + 24;
  const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const W2 = d.w + 40, H2 = d.h + 50 + (d.kind === 'fuse' ? 20 : 0);
  sv.setAttribute('viewBox', `0 0 ${W2} ${H2}`); sv.setAttribute('role', 'img'); sv.setAttribute('aria-label', 'Sơ đồ chân ' + c.t);
  sv.style.maxWidth = Math.min(W2 * 1.5, 560) + 'px';
  drawDevice(sv, d, () => null, true);
  d.T.forEach(t => {
    const px = d.x + t.dx, py = t.s === 't' ? d.y : d.y + d.h;
    LN(sv, px, py, px, t.s === 't' ? py - 14 : py + 14, 'wr ac');
  });
  card.appendChild(sv);
  const tb = document.createElement('table');
  tb.className = 'ptab';
  tb.innerHTML = '<thead><tr><th>Chân</th><th>Chức năng</th><th>Trong tủ này nối tới</th></tr></thead><tbody>' +
    c.rows.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('') + '</tbody>';
  card.appendChild(tb);
  grid.appendChild(card);
});

drawTab('chung');
drawAll(); applyZoom();
let acc = 0;
SM.hooks.push(() => { if (++acc % 2 === 0) update(); });
window.WIRING = { sync, getLayout, drawTab, rows, LALL, focusDev, endTxt, TABS, WTXT };
})();
