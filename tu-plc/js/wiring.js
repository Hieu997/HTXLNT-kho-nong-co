/* Sơ đồ đấu dây thực tế, sơ đồ chân từng thiết bị, bảng đấu nối từng sợi dây · bản PLC Xinje */
(() => {
const SM = window.SIM;
const { mk, R, TX, G, LN } = SM.h;
const MOT = SM.MOT;
const $ = id => document.getElementById(id);
const S = () => SM.S;
const byId = id => MOT.find(m => m.id === id);
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/* ---------- điện trên từng dây ---------- */
const IL = { P2A: 'P2B', P2B: 'P2A', B1: 'B2', B2: 'B1' };
const SHORT = { P2A: 'bơm ĐH A', P2B: 'bơm ĐH B', B1: 'máy thổi 1', B2: 'máy thổi 2', P4A: 'bơm lọc A', P4B: 'bơm lọc B' };
/* chân chung ngõ ra rơ le XD3-48R-E (theo sổ tay Xinje, Có khả năng cao): Y0, Y1, Y2, Y3 mỗi cái 1 COM riêng; Y4–Y5 COM4; Y6–Y7 COM5;
   Y10–Y13 COM6; Y14–Y17 COM7; Y20–Y23 COM8. Mã chân trong bản vẽ là C0…C8, nhãn in là COM0…COM8 (khác cổng RS232 COM1). */
const YCOM = y => { const v = parseInt(String(y).slice(1), 8); return v <= 3 ? v : v <= 5 ? 4 : v <= 7 ? 5 : v <= 11 ? 6 : v <= 15 ? 7 : 8; };
const CG = m => 'C' + YCOM(m.y);
const CLAB = c => 'COM' + c.slice(1);
const CYS = c => MOT.filter(m => CG(m) === c).map(m => m.y);
let NET = {};
function calcNets() {
  const s = S(), c = SM.ctrl(), K = s.K, ok = SM.phOK(), cb = s.cb;
  const ph = [cb, cb, cb && !s.lossL3];
  const po = SM.plcOn();
  const N = { L1: ph[0], L2: ph[1], L3: ph[2], 101: ph[0], 102: ph[1], 103: ph[2], 1: cb, 105: po, 2: ok, 3: c, '+24V': po, RS232: po && s.comm };
  SM.IN.forEach(i => { N[i.w] = po && !!s.X[i.a]; });
  /* F6 → tủ đo AT-01; thermostat TH1 → quạt; 24V của PLC → 3 module analog; 5 tín hiệu 4–20 mA có dòng khi tủ đo có điện */
  const f6 = SM.f6On();
  Object.assign(N, { 106: f6, 107: cb, '105A': SM.fanOn(), '24P': po });
  for (let k = 1; k <= 5; k++) { N['AT' + k + '+'] = f6; N['AT' + k + '-'] = f6; }
  MOT.forEach(m => {
    const n = m.wp, id = m.id;
    N[n + '0'] = c && po && s.Y[id];
    const n1 = c && ((s.sel[id] === 'auto' && po && s.Y[id]) || s.sel[id] === 'tay');
    N[n + '1'] = n1; N[n + '2'] = n1 && !(IL[id] && K[IL[id]]); N[n + '3'] = K[id];
    ['U', 'V', 'W'].forEach((p, i) => { N[n + p] = K[id] && ph[i]; });
    N[n + '9'] = c && s.ol[id];
  });
  NET = N;
}
const live = n => !!NET[n];
/* trạm đo AT-01 lắp sau (TU.LATER.at01): bản vẽ tổng thể và đi dây không có AD1–AD3, TA, F10, cáp tủ đo; ?at01=1 xem bản đầy đủ khi lắp */
const AT01_LATER = !!(window.TU && TU.LATER && TU.LATER.at01) && !(typeof location !== 'undefined' && /[?&]at01=1\b/.test(location.search));
const wtype = n => n == null ? 'ac' : n === 'N' ? 'n' : (n === 'PE' || n === 'SH') ? 'pe' : (n === 'COM' || n === '0V' || n === '24M') ? 'm' : n === 'RS232' ? 'com'
  : /^AT\d[+-]$/.test(n) ? 'ai' : (n === '+24V' || n === '24P' || n === '24A' || /^X\d/.test(n)) ? 'dc' : /^(L1|101|\d+U)$/.test(n) ? 'p1' : /^(L2|102|\d+V)$/.test(n) ? 'p2'
  : /^(L3|103|\d+W)$/.test(n) ? 'p3' : 'ac';
const wt = n => /^10[123]$/.test(String(n)) ? 'VCm 1,0 mm² ' + ['đỏ', 'vàng', 'xanh dương'][+String(n)[2] - 1] : WTXT[wtype(n)];
const WTXT = {
  ac: 'VCm 1,0 mm² đỏ', n: 'VCm 1,0 mm² đen', pe: 'VCm 2,5 mm² vàng–xanh lá', dc: 'VCm 0,5 mm² xanh dương',
  m: 'VCm 0,5 mm² trắng', com: 'cáp truyền thông PLC – màn Xinje', ai: 'VCm 0,5 mm² xoắn đôi (+ xanh dương, − xám)', p1: 'VCm 2,5 mm² đỏ', p2: 'VCm 2,5 mm² vàng', p3: 'VCm 2,5 mm² xanh dương'
};

/* cỡ dây ghi trên bản vẽ tổng thể: lấy từ loại dây; cáp ra hiện trường ghi riêng cạnh cáp */
const wsz = q => { if (q.cable) return null; const m = /([\d,]+) mm²/.exec(wt(q.net) || ''); return m ? m[1] : null; };
const CABTXT = { 'cáp motor 4 lõi': 'cáp CVV 4×2,5 mm²', 'cáp phao': 'cáp phao 3×0,75 mm²', 'cáp truyền thông Xinje': 'cáp Xinje làm sẵn (cổng PLC)',
  'cáp W1 AT-01': 'W1 · cáp CVV 3×1,5 mm² (nguồn tủ đo)', 'cáp W2 AT-01': 'W2 · cáp 6 cặp xoắn 0,5 mm² có lưới chống nhiễu' };
const SZLEG = ['Chữ xám nhỏ sau số dây là cỡ dây mm², dây VCm ruột mềm.', '2,5: L1 đỏ, L2 vàng, L3 xanh dương, PE vàng–xanh lá · 1,0: 220V đỏ, N đen, 101–103, 105, 106', '0,5: 24V xanh dương, COM, 0V trắng, AT± xoắn đôi · cáp motor CVV 4×2,5 · cáp phao 3×0,75'];

/* ---------- thiết bị ---------- */
let REAL = null;                       /* 'K2:1/L1' → [{ net, to, size }] */
const tm = (n, s, dx, o) => Object.assign({ n, s, dx }, o || {});
const K_ = id => () => S().K[id];
function fKOL(m) {
  const n = m.n, K = K_(m.id), OLs = () => S().ol[m.id], ol = { own: 'OL' + n };
  const T = [tm('1/L1', 't', 20), tm('3/L2', 't', 46), tm('5/L3', 't', 72), tm('43', 't', 200), tm('44', 't', 228),
    tm('2/T1', 'b', 20, ol), tm('4/T2', 'b', 46, ol), tm('6/T3', 'b', 72, ol), tm('95', 'b', 100, ol), tm('96', 'b', 124, ol),
    tm('97', 'b', 148, ol), tm('98', 'b', 172, ol), tm('31', 'b', 224), tm('32', 'b', 248), tm('A1', 'b', 272), tm('A2', 'b', 296)];
  const inner = [
    { a: '1/L1', b: '2/T1', k: 'main', f: K }, { a: '3/L2', b: '4/T2', k: 'main', f: K }, { a: '5/L3', b: '6/T3', k: 'main', f: K },
    { a: '43', b: '44', k: 'no', f: K }, { a: '31', b: '32', k: 'nc', f: () => !K() }, { a: 'A1', b: 'A2', k: 'coil', f: K },
    { a: '95', b: '96', k: 'nc', f: () => !OLs() }, { a: '97', b: '98', k: 'no', f: OLs }
  ];
  return { id: 'K' + n, kind: 'kol', tag: 'K' + n, sub: 'MC-9b', w: 316, h: 130, T, inner, m, rc: 1 };
}
/* công tắc 3 vị trí, 3 khối tiếp điểm: 13-14 Tự động (24V về PLC), 23-24 Tay (220V), 33-34 Tự động (220V sau ngõ ra PLC) */
function fSel(m, allTop) {
  const n = m.n, sel = () => S().sel[m.id], au = () => sel() === 'auto';
  const T = allTop
    ? [tm('13', 't', 14), tm('14', 't', 38), tm('23', 't', 66), tm('24', 't', 90), tm('33', 't', 118), tm('34', 't', 142)]
    : [tm('13', 't', 16), tm('23', 't', 64), tm('33', 't', 112), tm('14', 'b', 16), tm('24', 'b', 64), tm('34', 'b', 112)];
  return { id: 'SA' + n, kind: 'sel3', tag: 'SA' + n, sub: '3 vị trí · 3 khối', w: allTop ? 160 : 176, h: 130, m, T,
    inner: [{ a: '13', b: '14', k: 'no', f: au }, { a: '23', b: '24', k: 'no', f: () => sel() === 'tay' }, { a: '33', b: '34', k: 'no', f: au }] };
}
function fLamp(id, sub, col, f, side) {
  side = side || 'b';
  return { id, kind: 'lamp', tag: id, sub, col, f, w: 60, h: 130,
    T: [tm('1', side, 18), tm('2', side, 42)], inner: [{ a: '1', b: '2', k: 'lamp', f, col }] };
}
function fIK(pid) {
  const p = byId(pid), K = K_(pid);
  return { id: 'IK', kind: 'box1', tag: 'K' + p.n, lines: ['tiếp điểm', 'phụ của', 'contactor', SHORT[pid]], w: 66, h: 130,
    T: [tm('31', 'b', 20, { own: 'K' + p.n }), tm('32', 'b', 46, { own: 'K' + p.n })], inner: [{ a: '31', b: '32', k: 'nc', f: () => !K() }] };
}
/* một phần PLC: chỉ các chân dùng cho motor đang xem */
function fPLCm(m, extra) {
  const Y = () => SM.plcOn() && S().Y[m.id], c = CG(m);
  const T = [tm('COM', 't', 20), tm(c, 't', 60, { lab: CLAB(c) }), tm(m.y, 't', 92), tm(m.xf, 't', 140), tm(m.xa, 'b', 140)];
  (extra || []).forEach((a, i) => T.push(tm(a, 'b', 20 + i * 30)));
  return { id: 'PLC', kind: 'plc', tag: 'PLC', sub: 'XD3-48R-E · các chân dùng cho motor này', w: 176, h: 130, T,
    leds: T.filter(t => /^[XY]\d/.test(t.n)).map(t => t.n), inner: [{ a: c, b: m.y, k: 'no', f: Y }] };
}
function fPS() {
  return { id: 'PS1', kind: 'ps', tag: 'PS1', sub: 'HDR-30-24', w: 110, h: 130,
    T: [tm('L', 't', 20), tm('N', 't', 46), tm('+V', 'b', 20, { lab: '+V' }), tm('-V', 'b', 64, { lab: '-V' })],
    inner: [{ a: 'L', b: 'N', k: 'box', f: () => SM.plcOn() }] };
}
function fHMI(top) {
  const s = top ? 't' : 'b';
  return { id: 'HMI', kind: 'hmi', tag: 'Màn TG765', sub: 'trên cửa tủ', w: 150, h: 130,
    T: [tm('24V+', s, 20), tm('0V', s, 46), tm('FG', s, 72), tm('PLC', s, 118, { lab: 'cổng PLC' })] };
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
const fFan = () => ({ id: 'FAN', kind: 'fan', tag: 'Quạt', sub: '220V · có PE', w: 90, h: 130,
  T: [tm('L', 't', 18), tm('N', 't', 42), tm('PE', 't', 68)], inner: [{ a: 'L', b: 'N', k: 'fan', f: () => SM.fanOn() }] });
/* thermostat làm mát KTS 011: tiếp điểm thường hở, tủ nóng tới 35 °C thì đóng */
const fTH = () => ({ id: 'TH1', kind: 'th', tag: 'TH1', sub: 'KTS 011', w: 84, h: 130,
  T: [tm('1', 't', 20), tm('2', 't', 52)], inner: [{ a: '1', b: '2', k: 'no', f: () => SM.thermo() }] });
/* module analog XD-E4AD: chân tín hiệu + nguồn 24V, vẽ cùng một phía */
const E4P = ['AI0', 'C0', 'AI1', 'C1', 'AI2', 'C2', 'AI3', 'C3', '24V+', '24V-'];
function fE4AD(id, side, use) {
  /* side 'mix': nguồn 24V ở trên, 8 chân tín hiệu ở dưới (bản vẽ tổng thể) */
  const sd = i => side === 'mix' ? (i >= 8 ? 't' : 'b') : (side || 'b');
  return { id, kind: 'e4ad', tag: id, sub: 'XD-E4AD · ' + use, w: 236, h: 110,
    T: E4P.map((n, i) => tm(n, sd(i), side === 'mix' && i >= 8 ? 150 + (i - 8) * 30 : 16 + i * 21 + (i >= 8 ? 10 + (i - 8) * 9 : 0), { lab: n === '24V-' ? '24V−' : n })) };
}
/* cầu đấu trạm đo TA: trên là dây trong tủ, dưới là 2 cáp ra tủ đo AT-01 */
const TAN = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', 'SH'];
const fTA = () => { const d = fTB('TA', 'TA · cầu đấu trạm đo AT-01 (16 cái)', TAN, TAN.map((_, i) => 20 + i * 26)); d.w = 16 * 26 + 14; return d; };
/* tủ đo AT-01 ngoài hiện trường: chân đấu cáp W1, W2 */
const ATP = [['XT1', '106'], ['XT2', 'N'], ['PE', 'PE'], ['XT11', 'AT1+'], ['XT12', 'AT1-'], ['XT13', 'AT2+'], ['XT14', 'AT2-'], ['XT15', 'AT3+'], ['XT16', 'AT3-'],
  ['XT17', 'AT4+'], ['XT18', 'AT4-'], ['XT19', 'AT5+'], ['XT20', 'AT5-']];
const fAT01 = () => ({ id: 'AT01', kind: 'at01', tag: 'Tủ đo AT-01', sub: 'pH · nhiệt độ · clo dư · màu · TSS', w: 16 * 26 + 14, h: 90,
  T: ATP.map(([n], i) => tm(n, 't', 20 + i * 26)) });
const fBus = () => ({ id: 'BUS', kind: 'bus', tag: 'Cầu đấu TB (pha)', w: 300, h: 84, T: [tm('L1', 't', 20), tm('L2', 't', 46), tm('L3', 't', 72)] });
const fPE = () => ({ id: 'PEB', kind: 'pebar', tag: 'Thanh PE', w: 200, h: 80, T: [tm('PE', 't', 30)] });

/* ---------- bố trí từng trang ---------- */
const Y0 = 40, Y1 = 150, Y2 = 540;
function layoutMotor(m) {
  const n = m.n, p = m.wp, id = m.id, D = {}, W = [], add = d => (D[d.id] = d), w = (net, a, b, o) => W.push(Object.assign({ net, a, b }, o || {}));
  const K = 'K' + n, SA = 'SA' + n;
  const FL = { P1: ['LS1', 'X0', '1', '2', 'ls1'], P2A: ['LS2', 'X1', '3', '4', 'ls2'], P2B: ['LS2', 'X1', '3', '4', 'ls2'], P4A: ['LS3', 'X32', '5', '6', 'ls3'], P4B: ['LS3', 'X32', '5', '6', 'ls3'] }[id];
  const flt = FL ? FL[0] : null, fx = FL ? FL[1] : null;
  Object.assign(add(fKOL(m)), { x: 50, y: Y1 });
  const plc = add(fPLCm(m, flt ? ['COM', fx] : []));
  Object.assign(plc, { x: 480, y: Y1 });
  Object.assign(add(fSel(m)), { x: 690, y: Y1 });
  Object.assign(add(fLamp('HG' + n, 'đèn chạy', 'g', K_(m.id))), { x: 900, y: Y1 });
  Object.assign(add(fLamp('HR' + n, 'đèn lỗi 220V', 'r', () => SM.ctrl() && S().ol[m.id])), { x: 976, y: Y1 });
  const offs = [];
  const off = (l1, l2) => { const d = fOff('OF' + (offs.length + 1), l1, l2); offs.push(d); add(d); return d.id + ':x'; };
  ['1/L1', '3/L2', '5/L3'].forEach((t, i) => w(['L1', 'L2', 'L3'][i], 'TB', `${K}:${t}`));
  [['2/T1', 'U'], ['4/T2', 'V'], ['6/T3', 'W']].forEach(([t, q]) => { w(p + q, `${K}:${t}`, 'TM:' + q); w(p + q, `TM:${q}@b`, `M${n}:${q}`, { direct: 1 }); });
  w('PE', 'TN:PE', 'TM:PE'); w('PE', 'TM:PE@b', `M${n}:PE`, { direct: 1 });
  w('3', 'TN:3', `${K}:97`); w(p + '9', `${K}:98`, `HR${n}:1`); w('N', `HR${n}:2`, 'TN:N');
  w(p + '3', `${K}:96`, `${K}:A1`); w(p + '3', `${K}:96`, `HG${n}:1`);
  w('N', `${K}:A2`, 'TN:N'); w('N', `HG${n}:2`, 'TN:N');
  /* 220V: dây 3 → chung ngõ ra PLC → Y → SA 33-34; dây 3 → SA 23-24 (Tay) */
  w('3Y', 'TB', `PLC:${CG(m)}`); w(p + '0', `PLC:${m.y}`, `${SA}:33`);
  w('3', 'TB', `${SA}:23`); w(p + '1', `${SA}:34`, `${SA}:24`);
  /* 24V: COM → SA 13-14 → X Tự động; COM → K 43-44 → X phản hồi */
  w('COM', 'TB', 'PLC:COM@t'); w('COM', 'TB', `${SA}:13`); w('COM', 'TB', `${K}:43`);
  w(m.xa, `${SA}:14`, `PLC:${m.xa}`); w(m.xf, `${K}:44`, `PLC:${m.xf}`);
  if (IL[id]) {
    const o = byId(IL[id]), pn = o.n, pp = o.wp;
    Object.assign(add(fIK(IL[id])), { x: 392, y: Y1 });
    w(p + '1', `${SA}:24`, 'IK:31'); w(p + '2', 'IK:32', `${K}:95`);
    w(pp + '1', `${K}:31`, off(`dây ${pp}1`, `↔ SA${pn}:24`)); w(pp + '2', `${K}:32`, off(`dây ${pp}2`, `→ OL${pn}:95`));
  } else w(p + '1', `${SA}:24`, `${K}:95`);
  let tf = null, fl = null;
  if (flt) {
    const [a, b] = [FL[2], FL[3]];
    const f = () => S()[FL[4]];
    /* phao nối thẳng ngõ vào PLC: COM (0V của PLC) → TF → dây chung phao; phao nổi → TF → X */
    tf = add(fTB('TF', 'TF · phao', [a, b])); fl = add(fFloat(flt, f));
    w('COM', 'PLC:COM@b', 'TF:' + a); w(fx, 'TF:' + b, 'PLC:' + fx);
    w('COM', `TF:${a}@b`, flt + ':COM', { direct: 1, cable: 'cáp phao' }); w(fx, flt + ':NO', `TF:${b}@b`, { direct: 1, cable: 'cáp phao' });
  }
  /* hàng dưới */
  const TM = add(fTB('TM', 'TM · ra motor', ['U', 'V', 'W', 'PE'], [20, 46, 72, null]));
  TM.T.forEach(t => { t.ref = t.n + n; });
  const tnNets = ['PE', '3', 'N'].filter(k => W.some(q => q.a === 'TN:' + k || q.b === 'TN:' + k));
  const TN = add(fStrip('TN', 'PE · dây 3 · N', 46, tnNets.map(k => tm(k, 't', null, { net: k }))));
  const row2 = [TM, TN];
  if (tf) row2.push(tf);
  row2.push(...offs);
  const L = { D, W, key: id, title: `Sơ đồ đấu dây · ${m.name} (M${n})`, rows: [Y1], H: 800,
    CH: [{ y0: Y0 + 46, y1: Y1 }, { y0: Y1 + 130, y1: Y2 }] };
  const avoid = Object.values(D).filter(d => d.y === Y1).flatMap(d => d.T.filter(t => t.s === 'b').map(t => d.x + t.dx));
  placeRow(row2, 50, Y2, avoid);
  const mot = add(fMotor(m)); mot.x = TM.x - 14; mot.y = 640;
  ['U', 'V', 'W', 'PE'].forEach(p => { mot.T.find(t => t.n === p).dx = TM.T.find(t => t.n === p).dx + 14; });
  if (tf) {
    fl.x = tf.x - 10; fl.y = 640;
    const [a, b] = [tf.T[0], tf.T[1]];
    fl.T[0].dx = a.dx + 10; fl.T[1].dx = b.dx + 10; fl.T[2].dx = b.dx + 34;
  }
  finish(L, 'TB', 'Nguồn chung: pha từ cầu đấu TB, dây 3 (220V) và COM (24V) từ cầu đấu TC, dây 3Y từ F8 · chữ ở chân là điểm đấu thật');
  return L;
}
function layoutChung() {
  const D = {}, W = [], add = d => (D[d.id] = d), w = (net, a, b, o) => W.push(Object.assign({ net, a, b }, o || {}));
  const Y1c = 150, Y2c = 330, Y3c = 520, Y4c = 770;
  Object.assign(add(fCB()), { x: 60, y: Y1c });
  Object.assign(add(fPE()), { x: 960, y: Y1c });
  Object.assign(add(fBus()), { x: 60, y: Y2c });
  ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].forEach((f, i) => Object.assign(add(fFuse(f, ['2A', '2A', '2A', '6A', '4A', '2A', '2A'][i])), { x: 400 + i * 48, y: Y2c }));
  const NB = add({ id: 'NB', kind: 'strip', tag: 'Thanh N', w: 200, h: 70, T: [tm('N', 't', 20, { net: 'N' }), tm('N', 'b', 100, { net: 'N' })] });
  Object.assign(NB, { x: 770, y: Y2c });
  [['HL1', 'L1', 'r', 0], ['HL2', 'L2', 'y', 1], ['HL3', 'L3', 'b', 2]].forEach(([id, ph, c, i]) => {
    Object.assign(add(fLamp(id, 'đèn pha ' + ph, c, () => live(ph), 't')), { x: 60 + i * 66, y: Y3c });
  });
  Object.assign(add(fKP()), { x: 270, y: Y3c });
  Object.assign(add(fSB()), { x: 500, y: Y3c });
  const plc = add({ id: 'PLC', kind: 'plc', tag: 'PLC', sub: 'XD3-48R-E · nguồn, X2, X3, cổng màn', w: 160, h: 130,
    T: [tm('L', 't', 20), tm('N', 't', 46), tm('FG', 't', 72), tm('COM', 'b', 20), tm('X2', 'b', 50), tm('X3', 'b', 80), tm('COM1', 'b', 130, { lab: 'RS232' })], leds: ['X2', 'X3'] });
  Object.assign(plc, { x: 648, y: Y3c });
  Object.assign(add(fPS()), { x: 816, y: Y3c });
  Object.assign(add(fHMI()), { x: 942, y: Y3c });
  Object.assign(add(fTH()), { x: 1108, y: Y3c });
  Object.assign(add(fFan()), { x: 1208, y: Y3c });
  const o106 = add(fOff('O106', 'dây 106', AT01_LATER ? 'để trống · trạm đo lắp sau' : '→ TA:1 (trang AT-01)')); Object.assign(o106, { x: 1314, y: Y3c });
  const ope = add(fOff('OPE', 'PE quạt, FG PLC, FG màn', '→ thanh PE')); Object.assign(ope, { x: 1420, y: Y3c });
  ['L1', 'L2', 'L3'].forEach((p, i) => {
    const t = ['1/L1', '3/L2', '5/L3'][i], b = ['2/T1', '4/T2', '6/T3'][i];
    w(p, 'X0IN', 'QF0:' + t); w(p, 'QF0:' + b, 'BUS:' + p);
  });
  w('N', 'X0IN', 'NB:N@t'); w('PE', 'X0IN', 'PEB:PE');
  w('L1', 'BUS:L1', 'F1:vào'); w('L2', 'BUS:L2', 'F2:vào'); w('L3', 'BUS:L3', 'F3:vào'); w('L1', 'BUS:L1', 'F4:vào'); w('L1', 'BUS:L1', 'F5:vào'); w('L1', 'BUS:L1', 'F6:vào'); w('L1', 'BUS:L1', 'F7:vào');
  ['1', '2', '3'].forEach(i => { w('10' + i, `F${i}:ra`, `HL${i}:1`); w('10' + i, `F${i}:ra`, 'KP:L' + i); w('N', 'NB:N@b', `HL${i}:2`); });
  w('1', 'F4:ra', 'KP:11');
  ['PLC', 'PS1'].forEach(d => { w('105', 'F5:ra', d + ':L'); w('N', 'NB:N@b', d + ':N'); });
  /* quạt: cầu chì riêng F7 → dây 107 → thermostat TH1 → dây 105A → quạt; N, PE riêng (quạt chập không làm tắt PLC) */
  w('107', 'F7:ra', 'TH1:1'); w('105A', 'TH1:2', 'FAN:L'); w('N', 'NB:N@b', 'FAN:N'); w('PE', 'FAN:PE', 'OPE:x');
  w('106', 'F6:ra', 'O106:x');
  w('2', 'KP:14', 'SB0:11'); w('3', 'SB0:12', 'TC:3');
  w('COM', 'PLC:COM', 'KP:21'); w('X2', 'KP:24', 'PLC:X2');
  w('COM', 'PLC:COM', 'SB0:13'); w('X3', 'SB0:14', 'PLC:X3');
  w('COM', 'PLC:COM', 'TC:COM');
  w('+24V', 'PS1:+V', 'HMI:24V+'); w('0V', 'PS1:-V', 'HMI:0V');
  w('PE', 'PLC:FG', 'OPE:x'); w('PE', 'HMI:FG', 'OPE:x');
  w('RS232', 'PLC:COM1', 'HMI:PLC', { cable: 'cáp truyền thông Xinje' });
  /* F8: dây 3 → 3Y chỉ cấp cho chung ngõ ra PLC (COM0–COM6), cầu chì nhỏ hơn dòng tiếp điểm 3 A */
  const F8 = add(fFuse('F8', 'T2A'));
  w('3', 'TC:3', 'F8:vào'); w('3Y', 'F8:ra', 'TC:3Y');
  const TC = add(fStrip('TC', 'Cầu đấu TC: dây 3 ở chân 1–4, COM ở chân 5–9 · dây 3Y đi thẳng từ F8 sang PLC COM6', 46, ['3', '3Y', 'COM'].map((k, i) => tm(k, 't', null, { net: k, pin: [20, 90, 170][i] }))));
  const avoid = Object.values(D).filter(d => d.y === Y3c).flatMap(d => d.T.filter(t => t.s === 'b').map(t => d.x + t.dx));
  placeRow([TC], 60, Y4c, avoid);
  TC.w = Math.max(TC.w, 760);
  Object.assign(F8, { x: TC.x + TC.w + 60, y: Y4c - 10 });
  const L = { D, W, key: 'chung', title: 'Sơ đồ đấu dây · Nguồn chung, PLC, màn, quạt', H: 880,
    CH: [{ y0: 86, y1: Y1c }, { y0: Y1c + 80, y1: Y2c }, { y0: Y2c + 70, y1: Y3c }, { y0: Y3c + 130, y1: Y4c }] };
  finish(L, 'X0IN', 'Cáp nguồn vào 3 pha + N + PE');
  return L;
}
/* trang trạm đo AT-01: F6, cầu đấu TA, 3 module analog, nguồn 24V từ PLC, cáp ra tủ đo */
function layoutAT01() {
  const D = {}, W = [], add = d => (D[d.id] = d), w = (net, a, b, o) => W.push(Object.assign({ net, a, b }, o || {}));
  const Y1a = 150, Y2a = 470, Y3a = 640;
  Object.assign(add(fFuse('F6', '2A')), { x: 60, y: Y1a, h: 110 });
  const plc = add({ id: 'PLC', kind: 'plc', tag: 'PLC', sub: 'XD3-48R-E · chân 24V ra (nguồn cảm biến)', w: 150, h: 110,
    T: [tm('24V', 'b', 30), tm('0V', 'b', 60)] });
  Object.assign(plc, { x: 130, y: Y1a });
  [['AD1', 'pH, nhiệt độ, clo dư, màu'], ['AD2', 'TSS · 3 kênh dự phòng'], ['AD3', '4 kênh dự phòng']].forEach(([id, u], i) => Object.assign(add(fE4AD(id, 'b', u)), { x: 287 + i * 256, y: Y1a }));
  const TA = add(fTA()); Object.assign(TA, { x: 186, y: Y2a });
  const at = add(fAT01()); Object.assign(at, { x: 186, y: Y3a });
  const offs = [['ON', 'N', '← TN 4'], ['OPE', 'PE', '→ ray H3'], ['OSH', 'lưới chống nhiễu', '→ thanh PE']].map(([id, a, b], i) => { const d = add(fOff(id, a, b)); Object.assign(d, { x: 640 + i * 110, y: Y2a }); return d; });
  w('L1', 'TB', 'F6:vào');
  w('106', 'F6:ra', 'TA:1@t'); w('N', 'TA:2@t', 'ON:x'); w('PE', 'TA:3@t', 'OPE:x'); w('SH', 'TA:SH@t', 'OSH:x');
  const sig = [['AD1', 'AI0'], ['AD1', 'C0'], ['AD1', 'AI1'], ['AD1', 'C1'], ['AD1', 'AI2'], ['AD1', 'C2'], ['AD1', 'AI3'], ['AD1', 'C3'], ['AD2', 'AI0'], ['AD2', 'C0']];
  sig.forEach(([ad, t], i) => w('AT' + (Math.floor(i / 2) + 1) + (i % 2 ? '-' : '+'), `TA:${i + 4}@t`, `${ad}:${t}`));
  w('24P', 'PLC:24V', 'F10:vào'); w('24A', 'F10:ra', 'AD3:24V+'); w('24A', 'AD1:24V+', 'AD2:24V+'); w('24A', 'AD2:24V+', 'AD3:24V+');
  w('24M', 'PLC:0V', 'AD1:24V-'); w('24M', 'AD1:24V-', 'AD2:24V-'); w('24M', 'AD2:24V-', 'AD3:24V-');
  ATP.forEach(([pin, net], i) => w(net, `TA:${TAN[i]}@b`, `AT01:${pin}`, { direct: 1, cable: i < 3 ? 'cáp W1 AT-01' : 'cáp W2 AT-01' }));
  Object.assign(add({ id: 'F10', kind: 'strip', tag: 'F10 · F0,5A', w: 84, h: 110, T: [tm('ra', 'b', 24, { net: '24A' }), tm('vào', 'b', 58, { net: '24P' })] }), { x: 1066, y: Y1a });
  const L = { D, W, key: 'at01', title: AT01_LATER ? 'Sơ đồ đấu dây · Trạm đo AT-01 · LẮP SAU, chưa đấu' : 'Sơ đồ đấu dây · Trạm đo AT-01 (F6, TA, 3 × XD-E4AD)', H: 820,
    CH: [{ y0: Y0 + 46, y1: Y1a }, { y0: Y1a + 110, y1: Y2a }] };
  finish(L, 'TB', 'Từ F5 vào · pha L1, nối tắt F4 → F5 → F6 → F7');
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
      if (d.rc) {        /* bộ RC chống xung gắn song song cuộn A1–A2 */
        const ax = x + (d.T.find(t => t.n === 'A1') || {}).dx, bx = x + (d.T.find(t => t.n === 'A2') || {}).dx;
        if (ax && bx) { R(gg, ax + 4, y + 82, bx - ax - 8, 12, { class: 'wd w-rc', rx: 2 }); tx('RC', (ax + bx) / 2, y + 91, 'wsub', { 'text-anchor': 'middle', style: 'font-size:8px' }); }
      }
      upd(() => olB.setAttribute('class', 'wd w-ol' + (S().ol[d.m.id] ? ' w-trip' : '')));
      break;
    }
    case 'rly': {
      R(gg, x, y, w, h, { class: 'wd w-relay', rx: 4 });
      tx(d.tag, x + w / 2, y + 44, 'wtag', { 'text-anchor': 'middle' }); tx('G2RV 24VDC', x + w / 2, y + 58, 'wsub', { 'text-anchor': 'middle' });
      const ld = mk('circle', { cx: x + w - 12, cy: y + 70, r: 4, class: 'wled' }, gg);
      upd(() => ld.setAttribute('class', 'wled' + (d.inner[0].f() ? ' on y' : '')));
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
    case 'sel3': {
      R(gg, x, y, w, h, { class: 'wd w-dr', rx: 6 });
      const allTop = d.T.every(t => t.s === 't');
      const kx = allTop ? x + 34 : x + w - 26, ky = allTop ? y + 74 : y + 46;
      mk('circle', { cx: kx, cy: ky, r: 15, class: 'wknob' }, gg);
      const p = LN(gg, kx, ky, kx, ky - 13, 'wkp');
      const t = tx('', allTop ? kx + 24 : kx, allTop ? ky + 4 : ky + 30, 'wsub', { 'text-anchor': allTop ? 'start' : 'middle' });
      if (allTop) { tx(d.tag, x + 8, y + h - 20, 'wtag'); tx('3 khối: 13-14, 23-24, 33-34', x + 8, y + h - 8, 'wsub', { style: 'font-size:9px' }); }
      else { tx(d.tag, x + w - 48, y + 96, 'wtag'); tx('3 khối', x + w - 48, y + 108, 'wsub'); }
      upd(() => {
        const v = S().sel[d.m.id], a = { auto: -45, off: 0, tay: 45 }[v] * Math.PI / 180;
        p.setAttribute('x2', kx + 13 * Math.sin(a)); p.setAttribute('y2', ky - 13 * Math.cos(a));
        t.textContent = { auto: 'Tự động', off: 'Dừng', tay: 'Tay' }[v];
      });
      break;
    }
    case 'plc': {
      R(gg, x, y, w, h, { class: 'wd w-plc', rx: 6 });
      R(gg, x, y + h / 2 - 16, Math.min(w, d.full ? 300 : w), 32, { class: 'wplcf', rx: 2 });
      tx(d.full ? 'PLC XINJE XD3-48R-E' : 'PLC XD3-48R-E', x + 8, y + h / 2 - 2, 'wtag wplct');
      tx(d.full ? '28 vào (X0–X33) · 20 ra rơ le (Y0–Y23)' : 'chỉ vẽ chân dùng ở trang này', x + 8, y + h / 2 + 11, 'wsub wplcs', { style: 'font-size:9px' });
      const pw = mk('circle', { cx: x + w - 14, cy: y + h / 2, r: 4.5, class: 'wled' }, gg);
      upd(() => pw.setAttribute('class', 'wled' + (SM.plcOn() ? ' on' : '')));
      (d.leds || []).forEach(a => {
        const t = d.T.find(q => q.n === a); if (!t) return;
        const lx = x + t.dx + 7, ly = t.s === 't' ? y + 32 : y + h - 32;
        const l = mk('rect', { x: lx - 3, y: ly - 4, width: 6, height: 8, rx: 1, class: 'wled' }, gg);
        const on = a[0] === 'X' ? () => SM.plcOn() && !!S().X[a] : () => { const m = MOT.find(q => q.y === a); return !!(m && SM.plcOn() && S().Y[m.id]); };
        upd(() => l.setAttribute('class', 'wled' + (on() ? ' on y' : '')));
      });
      break;
    }
    case 'ps': {
      R(gg, x, y, w, h, { class: 'wd w-relay', rx: 6 });
      const top = d.T.some(t => t.s === 't');
      tx(d.tag, x + 8, y + (top ? 52 : 22), 'wtag'); tx('nguồn 24VDC', x + 8, y + (top ? 66 : 36), 'wsub'); tx(d.sub, x + 8, y + (top ? 78 : 48), 'wsub');
      const l = mk('circle', { cx: x + w - 18, cy: y + (top ? 56 : 26), r: 4.5, class: 'wled' }, gg);
      upd(() => l.setAttribute('class', 'wled' + (SM.plcOn() ? ' on' : '')));
      break;
    }
    case 'hmi': {
      R(gg, x, y, w, h, { class: 'wd w-dr', rx: 8 });
      const top = d.T[0].s === 't';
      const scr = R(gg, x + 12, y + (top ? 30 : 12), w - 24, 62, { class: 'whmi', rx: 3 });
      tx(d.tag, x + 18, y + (top ? 50 : 32), 'wtag', { fill: '#fff', style: 'fill:#e9ecef' });
      tx('7 inch · 24VDC', x + 18, y + (top ? 64 : 46), 'wsub', { style: 'fill:#ced4da' });
      tx(d.sub, x + 18, y + (top ? 78 : 60), 'wsub', { style: 'fill:#ced4da' });
      upd(() => scr.setAttribute('class', 'whmi' + (SM.plcOn() ? ' on' : '')));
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
      tx(d.tag, x + 96, y + 15, 'wtag'); tx('L1 1–7 · L2 8–14 · L3 15–21 · 2 dây/pha', x + 96, y + 28, 'wsub');
      break;
    }
    case 'pebar': {
      R(gg, x, y, w, h, { class: 'wd w-strip', rx: 3 });
      LN(gg, x + 10, y + 30, x + w - 10, y + 30, 'wr pe bar');
      LN(gg, x + 30, y, x + 30, y + 30, 'wr pe');
      [70, 120, 170].forEach((dx, i) => {
        LN(gg, x + dx, y + 30, x + dx, y + 52, 'wr pe');
        LN(gg, x + dx - 8, y + 52, x + dx + 8, y + 52, 'wsym'); LN(gg, x + dx - 5, y + 56, x + dx + 5, y + 56, 'wsym');
        tx(['vỏ tủ', 'cửa tủ', 'ray H5'][i], x + dx, y + 70, 'wsub', { 'text-anchor': 'middle', style: 'font-size:9px' });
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
    case 'th': {
      R(gg, x, y, w, h, { class: 'wd w-relay', rx: 6 });
      const bt = d.T[0].s === 'b', y0 = bt ? y + 18 : y + h - 34;
      tx(d.tag, x + 8, y0, 'wtag'); tx(d.sub, x + 8, y0 + 14, 'wsub'); tx('đóng ≥ ' + SM.TH_ON + ' °C', x + 8, y0 + 27, 'wsub', { style: 'font-size:9px' });
      const lb = tx('', x + 8, bt ? y + 62 : y + 74, 'wsub', { style: 'font-size:9px' });
      upd(() => { lb.textContent = 'tủ ' + S().tTu + ' °C'; });
      break;
    }
    case 'e4ad': {
      R(gg, x, y, w, h, { class: 'wd w-plc', rx: 6 });
      const top = d.T[0].s === 't';
      R(gg, x, y + (top ? 40 : 30), w, 30, { class: 'wplcf', rx: 2 });
      tx(d.tag + ' · XD-E4AD', x + 8, y + (top ? 60 : 50), 'wtag wplct');
      tx(d.sub.replace(/^XD-E4AD · /, ''), x + 8, y + (top ? 84 : 22), 'wsub');
      const pw = mk('circle', { cx: x + w - 14, cy: y + (top ? 55 : 45), r: 4.5, class: 'wled' }, gg);
      upd(() => pw.setAttribute('class', 'wled' + (SM.plcOn() ? ' on' : '')));
      break;
    }
    case 'at01': {
      R(gg, x, y, w, h, { class: 'wd w-dr', rx: 6 });
      R(gg, x, y, w, 14, { class: 'wd w-strip', rx: 3 });
      tx(d.tag, x + 8, y + 40, 'wtag'); tx(d.sub, x + 8, y + 56, 'wsub'); tx('4 bộ đo · 5 tín hiệu 4–20 mA chủ động · tủ đo lấy 220V qua F6 (xem bản vẽ AT-01)', x + 8, y + 72, 'wsub', { style: 'font-size:9px' });
      const ld = mk('circle', { cx: x + w - 16, cy: y + 40, r: 5, class: 'wled' }, gg);
      upd(() => ld.setAttribute('class', 'wled' + (SM.f6On() ? ' on' : '')));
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
  if (!LAYOUTS[k]) { const L = k === 'chung' ? layoutChung() : k === 'at01' ? layoutAT01() : layoutMotor(byId(k)); L.routes = routeAll(L); L.netOf = netMap(L, L.routes); LAYOUTS[k] = L; relabel(L); }
  return LAYOUTS[k];
}
const TABS = [{ k: 'chung', name: 'Nguồn chung, PLC' }, { k: 'at01', name: AT01_LATER ? 'Trạm đo AT-01 (lắp sau)' : 'Trạm đo AT-01' }, ...MOT.map(m => ({ k: m.id, name: m.name }))];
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
  Object.values(L.D).forEach(d => { devG[d.id] = drawDevice(gDev, d, L.netOf, false); devG[d.id].setAttribute('data-dev', d.id); });
  L.routes.forEach((r, ri) => {
    const net = r.q.net, d = poly(r.pts);
    const el = mk('path', { d, class: cls(net, false) + (r.q.direct ? ' cab' : ''), 'data-ri': ri }, gW);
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
  L.routes.forEach((r, ri) => {
    /* bản vẽ tổng thể: dây thẳng ngắn chỉ ghi 1 nhãn ở giữa, để nhãn 2 đầu không đè nhau */
    if (opts.sizes && r.pts.length === 2 && Math.abs(r.A.x - r.B.x) < 0.5 && Math.abs(r.A.y - r.B.y) < 100) {
      const kA = tkey(r.A.d, r.A.t) + '|' + r.q.net, kB = tkey(r.B.d, r.B.t) + '|' + r.q.net;
      if (seen.has(kA) && seen.has(kB)) return;
      seen.add(kA); seen.add(kB);
      const x = r.A.x + 4, my = (r.A.y + r.B.y) / 2;
      const lab = TX(gTop, x, my, r.q.net, { class: 'wn halo', transform: `rotate(-90 ${x} ${my})`, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'data-ri': ri });
      const z = wsz(r.q); if (z) mk('tspan', { class: 'wsz', dx: 3 }, lab, z);
      return;
    }
    [r.A, r.B].forEach(p => {
    const key = tkey(p.d, p.t) + '|' + r.q.net;
    if (seen.has(key)) return; seen.add(key);
    const t = p.s === 't' ? `rotate(-90 ${p.x + 4} ${p.y - 7})` : `rotate(90 ${p.x + 4} ${p.y + 7})`;
    const lab = TX(gTop, p.x + 4, p.s === 't' ? p.y - 7 : p.y + 7, r.q.net, { class: 'wn halo', transform: t, 'dominant-baseline': 'middle', 'data-ri': ri });
    const z = opts.sizes && wsz(r.q);
    if (z) mk('tspan', { class: 'wsz', dx: 3 }, lab, z);
    });
  });
  if (opts.sizes) {
    /* cáp ra hiện trường: 1 nhãn mỗi cáp, motor ghi bên phải cáp, phao ghi trên phao */
    const cab = {};
    L.routes.forEach((r, ri) => {
      if (!r.q.cable || !CABTXT[r.q.cable]) return;
      const fd = [r.A, r.B].find(p => /^(motor|float|floatB|hmi|at01)$/.test(p.d.kind)) || r.B;
      const k = r.q.cable + '|' + fd.d.id;
      const c = cab[k] = cab[k] || { t: CABTXT[r.q.cable], d: fd.d, xs: [], ys: [], ri: [] };
      c.ri.push(ri);
      r.pts.forEach(q => { c.xs.push(q.x); c.ys.push(q.y); });
    });
    Object.values(cab).forEach(c => {
      if (c.d.kind === 'motor') TX(gTop, Math.max(...c.xs) + 14, (Math.min(...c.ys) + Math.max(...c.ys)) / 2 + 3, c.t, { class: 'wcab halo', 'data-ri': c.ri.join(' ') });
      else TX(gTop, c.d.x + c.d.w / 2, c.d.y - 7, c.t.replace(/^cáp phao /, 'cáp ').replace(' mm²', ''), { class: 'wcab halo', 'text-anchor': 'middle', 'data-ri': c.ri.join(' ') });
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
function fPLCfull() {
  const T = [tm('L', 't', 20), tm('N', 't', 44), tm('FG', 't', 68), tm('COM1', 't', 100, { lab: 'RS232' }), tm('COM', 't', 130), tm('X0', 't', 160), tm('X1', 't', 186), tm('X2', 't', 212), tm('X3', 't', 238),
    tm('COM', 'b', 20)];
  [...new Set(MOT.map(CG))].sort().forEach((c, i) => T.push(tm(c, 't', 280 + i * 26, { lab: CLAB(c) })));
  T.push(tm('X32', 't', 470));
  T.push(tm('24V', 'b', 916, { lab: '24V' }), tm('0V', 'b', 942, { lab: '0V' }));   /* nguồn cảm biến 24V (hàng ngõ ra của PLC) → 3 module XD-E4AD */
  MOT.forEach((m, i) => T.push(tm(m.xa, 'b', 50 + i * 26)));
  MOT.forEach((m, i) => T.push(tm(m.xf, 'b', 340 + i * 26)));
  MOT.forEach((m, i) => T.push(tm(m.y, 'b', 630 + i * 26)));
  return { id: 'PLC', kind: 'plc', tag: 'PLC', sub: 'XINJE XD3-48R-E · 28 vào NPN 24V (X0–X33) · 20 ra rơ le (Y0–Y23)', w: 970, h: 130, T,
    leds: T.filter(t => /^[XY]\d/.test(t.n)).map(t => t.n), full: 1 };
}
function layoutAll() {
  /* ?noat=1: bản chưa lắp trạm đo AT-01 (không module XD-E4AD, không cầu đấu TA, không F10; F6 để trống) */
  const NOAT = AT01_LATER;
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
  put(r1, fFuse('F8', 'T2A'), 520);
  const tf = fTB('TF', 'TF · cầu đấu phao (24V)', ['1', '2', '3', '4', '5', '6'], [20, 46, 120, 146, 220, 246]); tf.w = 270; put(r1, tf, 900);
  /* hàng 2: cầu chì, bảo vệ pha, dừng khẩn, đèn pha, quạt, nguồn 24V, màn hình */
  const r2 = row();
  ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].forEach((f, i) => put(r2, fFuse(f, NOAT && f === 'F6' ? 'dự phòng' : ['2A', '2A', '2A', '6A', '4A', '2A', '2A'][i]), 60 + i * 48));
  put(r2, bottomize(fKP(), [['L1', 14], ['L2', 36], ['L3', 58], ['12', 84], ['11', 106], ['14', 128], ['22', 154], ['21', 176], ['24', 198]], 212), 418);
  put(r2, fSB(), 646);
  [['HL1', 'L1', 'r'], ['HL2', 'L2', 'y'], ['HL3', 'L3', 'b']].forEach(([id, ph, c], i) => put(r2, fLamp(id, 'đèn pha ' + ph, c, () => live(ph)), 786 + i * 66));
  put(r2, bottomize(fTH(), [['1', 18], ['2', 46]], 70), 998);
  put(r2, bottomize(fFan(), [['L', 16], ['N', 40], ['PE', 64]], 84), 1084);
  put(r2, bottomize(fPS(), [['L', 16], ['N', 40], ['+V', 70], ['-V', 94]], 110), 1184);
  put(r2, fHMI(), 1310);
  /* hàng 3: PLC + 3 module analog */
  const r3 = row();
  put(r3, fPLCfull(), 60);

  /* 3 dải motor, mỗi dải 3 motor */
  const bands = [];
  for (let i = 0; i < MOT.length; i += 3) bands.push(MOT.slice(i, i + 3));
  bands.forEach((list, bi) => {
    const rK = row(), rD = row(), rX = row(), rM = row();

    list.forEach((m, i) => {
      const x0 = 60 + i * 430, n = m.n;
      put(rK, fKOL(m), x0);
      put(rD, fSel(m, true), x0 + 60);
      put(rD, fLamp('HG' + n, 'đèn chạy', 'g', K_(m.id), 't'), x0 + 236);
      put(rD, fLamp('HR' + n, 'đèn lỗi 220V', 'r', () => SM.ctrl() && S().ol[m.id], 't'), x0 + 306);
      const x1 = fTB('TM_' + n, 'TM · M' + n, ['U', 'V', 'W', 'PE'], [20, 46, 72, 98]); x1.w = 116;
      x1.T.forEach(t => { t.own = 'TM'; t.ref = t.n + n; });
      put(rX, x1, x0);
      const mo = fMotor(m); mo.T.forEach((t, k) => { t.dx = [20, 46, 72, 98][k] + 14; });
      put(rM, mo, x0 - 14);
    });
  });
  /* dải cuối: 3 module analog, cầu đấu trạm đo TA, tủ đo AT-01 */
  if (!NOAT) {
  const rA = row(), rT = row(), rF = row();
  [['AD1', 'pH, nhiệt, clo, màu'], ['AD2', 'TSS + 3 dự phòng'], ['AD3', '4 kênh dự phòng']].forEach(([id, u], i) => put(rA, fE4AD(id, 'mix', u), 60 + i * 260));
  put(rA, fFuse('F10', 'F0,5A'), 860);
  put(rT, fTA(), 60); put(rF, fAT01(), 60);
  }
  /* dây */
  ['L1', 'L2', 'L3'].forEach((p, i) => w(p, 'X0IN:' + p, 'QF0:' + ['1/L1', '3/L2', '5/L3'][i]));
  w('N', 'X0IN:N', 'NB:N@t'); w('PE', 'X0IN:PE', 'PEB:PE@t');
  w('COM', 'LS1:COM', 'TF:1@t', { cable: 'cáp phao' }); w('X0', 'LS1:NO', 'TF:2@t', { cable: 'cáp phao' });
  w('COM', 'LS2:COM', 'TF:3@t', { cable: 'cáp phao' }); w('X1', 'LS2:NO', 'TF:4@t', { cable: 'cáp phao' });
  w('COM', 'LS3:COM', 'TF:5@t', { cable: 'cáp phao' }); w('X32', 'LS3:NO', 'TF:6@t', { cable: 'cáp phao' });
  const QO = { L1: 'QF0:2/T1', L2: 'QF0:4/T2', L3: 'QF0:6/T3' };
  w('L1', QO.L1, 'F1:vào'); w('L2', QO.L2, 'F2:vào'); w('L3', QO.L3, 'F3:vào'); w('L1', QO.L1, 'F4:vào'); w('L1', QO.L1, 'F5:vào'); w('L1', QO.L1, 'F6:vào'); w('L1', QO.L1, 'F7:vào');
  ['1', '2', '3'].forEach(i => { w('10' + i, `F${i}:ra`, `HL${i}:1`); w('10' + i, `F${i}:ra`, 'KP:L' + i); w('N', 'NB:N@b', `HL${i}:2`); });
  w('1', 'F4:ra', 'KP:11'); w('2', 'KP:14', 'SB0:11');
  ['PS1', 'PLC'].forEach(d => { w('105', 'F5:ra', d + ':L'); w('N', 'NB:N@b', d + ':N'); });
  w('107', 'F7:ra', 'TH1:1'); w('105A', 'TH1:2', 'FAN:L'); w('N', 'NB:N@b', 'FAN:N'); w('PE', 'PEB:PE@b', 'FAN:PE');
  w('+24V', 'PS1:+V', 'HMI:24V+'); w('0V', 'PS1:-V', 'HMI:0V');
  /* chân tiếp đất FG của PLC và màn về thanh PE */
  w('PE', 'PEB:PE@b', 'PLC:FG'); w('PE', 'PEB:PE@b', 'HMI:FG');
  /* trạm đo AT-01 */
  if (!NOAT) {
  w('106', 'F6:ra', 'TA:1@t'); w('N', 'NB:N@b', 'TA:2@t'); w('PE', 'PEB:PE@b', 'TA:3@t'); w('SH', 'TA:SH@t', 'PEB:PE@b');
  [['AD1', 'AI0'], ['AD1', 'C0'], ['AD1', 'AI1'], ['AD1', 'C1'], ['AD1', 'AI2'], ['AD1', 'C2'], ['AD1', 'AI3'], ['AD1', 'C3'], ['AD2', 'AI0'], ['AD2', 'C0']]
    .forEach(([ad, t], i) => w('AT' + (Math.floor(i / 2) + 1) + (i % 2 ? '-' : '+'), `TA:${i + 4}@t`, `${ad}:${t}`));
  w('24P', 'PLC:24V', 'F10:vào'); w('24A', 'F10:ra', 'AD3:24V+'); w('24A', 'AD1:24V+', 'AD2:24V+'); w('24A', 'AD2:24V+', 'AD3:24V+');
  w('24M', 'PLC:0V', 'AD1:24V-'); w('24M', 'AD1:24V-', 'AD2:24V-'); w('24M', 'AD2:24V-', 'AD3:24V-');
  ATP.forEach(([pin, net], i) => w(net, `TA:${TAN[i]}@b`, `AT01:${pin}`, { direct: 1, cable: i < 3 ? 'cáp W1 AT-01' : 'cáp W2 AT-01' }));
  }
  w('RS232', 'PLC:COM1', 'HMI:PLC', { cable: 'cáp truyền thông Xinje' });
  ['F8:vào', ...MOT.flatMap(m => [`SA${m.n}:23`, `K${m.n}:97`])].forEach(t => w('3', 'SB0:12', t));
  [...new Set(MOT.map(CG))].sort().forEach(c => w('3Y', 'F8:ra', 'PLC:' + c));
  MOT.flatMap(m => [`K${m.n}:A2`, `HG${m.n}:2`, `HR${m.n}:2`]).forEach(t => w('N', 'NB:N@b', t));
  ['TF:1@b', 'TF:3@b', 'TF:5@b', 'KP:21', 'SB0:13'].forEach(t => w('COM', 'PLC:COM@t', t));
  w('X0', 'TF:2@b', 'PLC:X0'); w('X1', 'TF:4@b', 'PLC:X1'); w('X32', 'TF:6@b', 'PLC:X32'); w('X2', 'KP:24', 'PLC:X2'); w('X3', 'SB0:14', 'PLC:X3');
  MOT.forEach(m => {
    const n = m.n, wp = m.wp, K = 'K' + n;
    ['L1', 'L2', 'L3'].forEach((p, i) => w(p, QO[p], `${K}:${['1/L1', '3/L2', '5/L3'][i]}`));
    [['2/T1', 'U'], ['4/T2', 'V'], ['6/T3', 'W']].forEach(([t, p]) => {
      w(wp + p, `${K}:${t}`, `TM_${n}:${p}@t`, { direct: 1 }); w(wp + p, `TM_${n}:${p}@b`, `M${n}:${p}`, { direct: 1, cable: 'cáp motor 4 lõi' });
    });
    w('PE', 'PEB:PE@b', `TM_${n}:PE@t`); w('PE', `TM_${n}:PE@b`, `M${n}:PE`, { direct: 1, cable: 'cáp motor 4 lõi' });
    w(wp + '9', `${K}:98`, `HR${n}:1`);
    w(wp + '3', `${K}:96`, `${K}:A1`); w(wp + '3', `${K}:96`, `HG${n}:1`);
    w('COM', 'PLC:COM@b', `SA${n}:13`); w('COM', 'PLC:COM@b', `${K}:43`);
    w(m.xa, `SA${n}:14`, `PLC:${m.xa}`); w(m.xf, `${K}:44`, `PLC:${m.xf}`);
    w(wp + '0', `PLC:${m.y}`, `SA${n}:33`);
    w(wp + '1', `SA${n}:34`, `SA${n}:24`);
    if (IL[m.id]) { const p = byId(IL[m.id]).n; w(wp + '1', `SA${n}:24`, `K${p}:31`); w(wp + '2', `K${p}:32`, `${K}:95`); }
    else w(wp + '1', `SA${n}:24`, `${K}:95`);
  });
  const L = { D, W, rows, key: 'all', title: NOAT ? 'Bản vẽ tổng thể · đấu dây toàn tủ (chưa lắp trạm đo AT-01)' : 'Bản vẽ tổng thể · đấu dây toàn tủ' };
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
const plcFn = (() => {
  const o = { L: 'Nguồn 220V', N: 'Nguồn N', COM: 'Chung ngõ vào (0V)', COM1: 'Cổng truyền thông RS232 (in chữ COM1) · nối màn hình', '24V': 'Nguồn cảm biến +24V (hàng ngõ ra, tối đa 400 mA)', '0V': 'Nguồn cảm biến 0V' };
  [...new Set(MOT.map(CG))].forEach(c => { o[c] = CLAB(c) + ' · chung ngõ ra ' + CYS(c).join(', ') + ' · nhận dây 3Y (sau F8 T2A)'; });
  SM.IN.forEach(i => { o[i.a] = 'Vào · ' + i.txt; });
  SM.OUT.forEach(q => { o[q.a] = 'Ra rơ le · cho ' + q.dev.split(' · ')[0] + ' hút'; });
  return o;
})();
const FN = {
  kp: { L1: 'Đo pha L1', L2: 'Đo pha L2', L3: 'Đo pha L3', 11: 'Chung cực 1', 14: 'Thường mở, đóng khi pha tốt', 12: 'Thường đóng', 21: 'Chung cực 2', 24: 'Thường mở, đóng khi pha tốt', 22: 'Thường đóng' },
  floatB: { COM: 'Dây chung', NO: 'Đóng khi phao nổi lên', NC: 'Đóng khi phao chìm' },
  tb: { 1: 'Phao LS1 · dây chung', 2: 'Phao LS1 · dây đóng khi nổi', 3: 'Phao LS2 · dây chung', 4: 'Phao LS2 · dây đóng khi nổi', 5: 'Phao LS3 · dây chung', 6: 'Phao LS3 · dây đóng khi nổi' },
  sb: { 11: 'Thường đóng, mở khi nhấn', 12: 'Thường đóng, mở khi nhấn', 13: 'Thường mở, đóng khi nhấn', 14: 'Thường mở, đóng khi nhấn' },
  plc: plcFn,
  ps: { L: 'Vào 220V', N: 'Vào N', '+V': 'Ra +24V', '-V': 'Ra 0V' },
  hmi: { '24V+': 'Nguồn +24V', '0V': 'Nguồn 0V', FG: 'Tiếp đất, dây vàng–xanh về thanh PE', PLC: 'Cổng nối PLC' },
  th: { 1: 'Vào: dây 107 sau F7', 2: 'Ra quạt: dây 105A (đóng khi tủ ≥ 35 °C)' },
  fan: { L: 'Nguồn 220V qua thermostat', N: 'N', PE: 'Nối đất vỏ quạt' },
  e4ad: { AI0: 'Kênh 0 · vào dòng 4–20 mA (+)', C0: 'Kênh 0 · chung (−)', AI1: 'Kênh 1 · (+)', C1: 'Kênh 1 · (−)', AI2: 'Kênh 2 · (+)', C2: 'Kênh 2 · (−)', AI3: 'Kênh 3 · (+)', C3: 'Kênh 3 · (−)', '24V+': 'Nguồn module +24V', '24V-': 'Nguồn module 0V' },
  at01: { XT1: 'Nguồn 220V vào tủ đo', XT2: 'N', PE: 'PE tủ đo', XT11: 'pH (+)', XT12: 'pH (−)', XT13: 'Nhiệt độ (+)', XT14: 'Nhiệt độ (−)', XT15: 'Clo dư (+)', XT16: 'Clo dư (−)', XT17: 'Độ màu (+)', XT18: 'Độ màu (−)', XT19: 'TSS (+)', XT20: 'TSS (−)' },
  TA: { 1: 'Dây 106 · nguồn tủ đo', 2: 'N tủ đo', 3: 'PE (cầu đấu PE kẹp ray)', 4: 'AT1+ pH', 5: 'AT1− pH', 6: 'AT2+ nhiệt độ', 7: 'AT2− nhiệt độ', 8: 'AT3+ clo dư', 9: 'AT3− clo dư', 10: 'AT4+ độ màu', 11: 'AT4− độ màu', 12: 'AT5+ TSS', 13: 'AT5− TSS', 14: 'Dự phòng (cặp 6 cáp W2)', 15: 'Dự phòng (cặp 6 cáp W2)', SH: 'Lưới chống nhiễu cáp W2 → thanh PE' }
};
const GL = { 3: 'dây 3 chung, nguồn điều khiển sau dừng khẩn', N: 'thanh N', PE: 'thanh PE', L1: 'pha L1 sau QF0', L2: 'pha L2 sau QF0', L3: 'pha L3 sau QF0', COM: 'COM chung ngõ vào PLC (0V)' };
const GSRC = { 3: 'SB0:12', N: 'NB:N', PE: 'PEB:PE', L1: 'QF0:2/T1', L2: 'QF0:4/T2', L3: 'QF0:6/T3', COM: 'PLC:COM' };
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
const tLab = (d, t) => (t.lab || t.n) + (d.id === 'TA' ? (t.s === 't' ? ' (phía trong tủ)' : ' (phía tủ đo)') : d.kind === 'tb' ? (t.s === 't' ? ' (phía phao)' : ' (phía trong tủ)') : '');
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

/* ---------- dây phao, dây tín hiệu, PLC: từng chân đi đâu ---------- */
const PATHS = {
  LS1: 'Chân COM của PLC (0V) ra TF:1, theo cáp phao tới dây chung của phao LS1. Nước dâng, phao nổi, tiếp điểm đóng: dây về TF:2 thành dây X0, vào chân X0 của PLC, đèn X0 sáng. Cáp phao nối thẳng ngõ vào PLC: đi ống riêng, cách cáp bơm, chỗ nối cáp trong hộp kín trên miệng bể. PLC thấy X0 và SA1 đang ở Tự động (X4) thì đóng ngõ ra Y0: dây 3Y (sau F8) từ chân chung COM0 qua Y0 ra dây 10, vào SA1 khối 33-34, ra dây 11, qua OL1 95-96, dây 13 vào K1 A1: bơm hố gom chạy. K1 hút thì tiếp điểm phụ 43-44 nối COM vào X15 để PLC biết K1 đã hút thật.',
  LS2: 'COM ra TF:3 tới dây chung phao LS2. Phao nổi: dây về TF:4 thành dây X1 vào PLC. PLC chọn bơm theo phiên (bit M20, đổi sau mỗi HD0 phút chạy): phiên A đóng Y1 → dây 20 → SA2 33-34 → K3 31-32 (khóa chéo) → OL2 → K2: bơm A chạy. Phiên B đóng Y2 → dây 30 → SA3 → K2 31-32 → OL3 → K3. Bơm tới phiên mà lỗi hoặc không ở Tự động thì PLC cho bơm kia chạy thay. K2 hoặc K3 hút (X16, X17) thì PLC cho 2 bơm định lượng chạy.',
  LS3: 'Phao trong bể khử trùng. COM ra TF:5 tới dây chung phao LS3. Nước dâng, phao nổi: dây về TF:6 thành dây X32 vào PLC. PLC đóng cả Y11 và Y12 (bơm nào đang Tự động, không lỗi): Y11 → dây 200 → SA10 33-34 → dây 201 → OL10 → dây 203 → K10; Y12 → dây 210 → SA11 → OL11 → K11. 2 bơm cột lọc chạy song song, không khóa chéo; bơm này lỗi thì bơm kia vẫn chạy. Nước xuống thấp, phao chìm, X32 tắt: cả 2 bơm dừng. Phao nổi liền quá HD3 phút thì màn cảnh báo (M53).',
  TF: 'Phía dưới là cáp phao đi ra bể, phía trên là dây trong tủ về PLC: chân lẻ (1, 3, 5) nhận COM của PLC, chân chẵn (2, 4, 6) về X0, X1, X32. Tín hiệu phao là 24V lấy từ PLC, không phải 220V như bản rơ le. Dây thứ ba của phao (đóng khi phao chìm) bọc cách điện, để trống. 1-2 phao hố gom, 3-4 phao bể điều hòa, 5-6 phao bể khử trùng.',
  KP: 'Đo 3 pha qua F1–F3 (dây 101–103). 11-14 đóng khi pha tốt: F4 cấp dây 1 vào 11, ra 14 thành dây 2 sang SB0, cắt cứng toàn bộ mạch 220V khi mất pha. 21-24 cũng đóng khi pha tốt: nối COM vào X2 để PLC biết pha tốt; mất pha thì X2 tắt, màn hình báo lỗi.',
  SB0: '11-12 thường đóng: dây 2 qua thành dây 3, nhấn là cắt cứng mọi contactor, không chờ PLC. 13-14 thường mở, đóng khi nhấn: nối COM vào X3 để PLC biết đang dừng khẩn và hiện trên màn.',
  PLC: 'Nguồn 220V lấy sau F5 (dây 105), trước dừng khẩn, nên nhấn dừng khẩn PLC vẫn chạy và màn vẫn báo lỗi. Ngõ ra: XD3-48R-E có nhiều chân COM ở hàng ngõ ra (Y0, Y1, Y2, Y3 mỗi cái 1 COM riêng, Y4–Y5 chung COM4, Y6–Y7 chung COM5, Y10–Y13 chung COM6): mọi chân COM của các Y đang dùng đều nhận dây 3Y (sau cầu chì F8 T2A, nhỏ hơn 3 A của tiếp điểm), đấu theo nhãn in trên PLC. Ngõ vào: COM là chung 0V, mỗi tiếp điểm khô nối giữa COM và một chân X (kiểu NPN, dùng nguồn 24V trong PLC). Y đóng thì dây 3Y ra dây n0 tới khối 33-34 của công tắc motor đó. Chân FG nối thanh PE. Cổng COM1 nối màn hình. Chân 24V, 0V nguồn cảm biến để trống đợt này (dành cho 3 module analog khi lắp trạm đo AT-01). Còn trống X33 và Y13–Y23 để dự phòng.',
  PS1: 'Nguồn 24VDC riêng cho màn hình. Đầu vào L, N lấy dây 105 sau F5 và thanh N. +V, -V ra 2 chân nguồn của màn TG765.',
  HMI: 'Màn hình gắn trên cửa tủ. Nguồn 24VDC từ PS1, chân FG nối thanh PE. Cổng PLC của màn nối cổng COM1 của PLC bằng cáp truyền thông Xinje. Trên màn: xem trạng thái, cài thời gian luân phiên, lịch bơm bùn, lịch khuấy, xem giờ chạy và bấm Reset lỗi.',
  TH1: 'Thermostat làm mát KTS 011, tiếp điểm thường hở, gắn ray ở hàng trên. Dây 107 từ cầu chì riêng F7 vào chân 1; tủ nóng tới 35 °C thì đóng, chân 2 ra dây 105A sang quạt. Nguội khoảng 28 °C mới mở lại nên quạt không bật tắt liên tục.',
  FAN: 'Quạt hút ở hông trên bên phải, cửa gió có lọc ở hông dưới. Chỉ chạy khi TH1 đóng. Có cầu chì riêng F7 nên quạt hoặc dây quạt chập không làm tắt PLC. Vỏ quạt kim loại nối PE về thanh PE.',
  AD1: 'LẮP SAU (đợt này chưa lắp, chừa chỗ trên ray H2). Module analog thứ nhất, cắm cáp mở rộng vào PLC. 4 kênh dòng 4–20 mA: pH, nhiệt độ, clo dư, độ màu từ cầu đấu TA:4–11. Nguồn 24V lấy từ chân 24V của PLC qua cầu chì F10 0,5A, 0V từ chân 0V của PLC (Xinje khuyên dùng nguồn này để chống nhiễu).',
  TA: 'LẮP SAU cùng trạm đo (đợt này chưa lắp, chừa chỗ cuối hàng H3). Ranh giới giữa tủ PLC và tủ đo AT-01. Phía dưới: cáp W1 (nguồn 220V, N, PE) và cáp W2 (5 cặp tín hiệu + 1 cặp dự phòng, có lưới). Phía trên: dây 106 từ F6, N từ nhóm TN, dây tín hiệu sang AD1, AD2. Lưới W2 nối đất ở TA:SH, đầu phía tủ đo cắt bỏ.',
  AT01: 'LẮP SAU. Tủ đo đặt ở điểm cuối đầu ra. Lấy 220V qua F6 (dây 106), trước dừng khẩn nên nhấn dừng khẩn vẫn đo. 4 bộ đo xuất 5 tín hiệu 4–20 mA chủ động (tự cấp dòng), đi về TA. Chi tiết trong tủ đo xem bản vẽ AT-01.'
};
const FR = [['LS1', 'Phao hố gom', 'phao cáp nghiêng 3 dây'], ['LS2', 'Phao bể điều hòa', 'phao cáp nghiêng 3 dây'], ['LS3', 'Phao bể khử trùng', 'phao cáp nghiêng 3 dây'], ['TF', 'Cầu đấu phao', 'cầu đấu gắn ray 2,5 mm²'],
  ['KP', 'Rơ le bảo vệ pha', 'Schneider RM22TR33'], ['SB0', 'Nút dừng khẩn', 'Nấm đỏ phi 22, 1NC + 1NO'],
  ['PLC', 'PLC Xinje XD3-48R-E', '28 vào NPN 24V · 20 ra rơ le · nguồn 220V · nhóm chân chung ngõ ra theo nhãn trên PLC (Ước đoán)'],
  ['PS1', 'Nguồn 24V', 'Mean Well HDR-30-24 (24V 1,5A)'], ['HMI', 'Màn hình Xinje TG765', '7 inch · 24VDC'],
  ['TH1', 'Thermostat quạt', 'KTS 011 · thường hở · đặt 35 °C'], ['FAN', 'Quạt hút tủ', '220V · ≥ 210 m³/h · có lọc'],
  ['AD1', 'Module analog 1 (lắp sau)', 'Xinje XD-E4AD · 4 kênh 4–20 mA'], ['TA', 'Cầu đấu trạm đo (lắp sau)', '16 cầu đấu 2,5 mm² (cái số 3 là PE)'], ['AT01', 'Tủ đo AT-01 (lắp sau)', '4 bộ đo · 5 tín hiệu 4–20 mA · nguồn 220V qua F6']];
const frBox = $('frList');
function drawCards() {
frBox.innerHTML = '';
FR.filter(([id]) => LALL.D[id]).forEach(([id, name, model]) => {
  const d = LALL.D[id];
  const card = document.createElement('article');
  card.className = 'frcard';
  const fn = FN[id] || FN[d.kind] || {};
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
const ord = n => { const v = parseFloat(String(n).replace(/[^\d.]/g, '')); return /^\d/.test(n) ? v : /^X/.test(n) ? 1000 + parseInt(String(n).slice(1), 8) : 2000; };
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
    ['1/L1 3/L2 5/L3', 'Đầu vào', 'Cáp nguồn L1 L2 L3'], ['2/T1 4/T2 6/T3', 'Đầu ra', `Cầu đấu TB L1 L2 L3 → K1…K${MOT.length}, F1…F7`]] },
  { t: 'Cầu chì F1–F7 (đế 10×38), F8 và F10 (cầu đấu cầu chì 5×20)', s: 'F1–F7: ống 10×38 mm loại gG + đế, hàng H1 · F8: kẹp cuối dải TC (hàng H4) · F10: cuối dải TA (lắp sau cùng trạm đo)', dev: () => fFuse('F4', '6A'), rows: [
    ['vào', 'Đầu trên', 'F1, F4, F5, F6, F7: L1 (nối tắt F1 → F4 → F5 → F6 → F7) · F2: L2 · F3: L3 · F8: dây 3 · F10: chân 24V của PLC'],
    ['ra', 'Đầu dưới', 'F1–F3 (2A): dây 101–103 → đèn pha, KP · F4 (6A): dây 1 → KP 11 · F5 (4A): dây 105 → PLC, nguồn 24V PS1 · F6 (2A): dây 106 → trạm đo AT-01, đợt này để trống · F7 (2A): dây 107 → thermostat TH1 → quạt · F8 (T2A): dây 3Y → COM0–COM6 của PLC · F10 (F0,5A, lắp sau): dây 24A → 3 module analog']] },
  { t: 'PLC Xinje XD3-48R-E', s: 'Nguồn 220V · 28 vào NPN 24V · 20 ra rơ le · hình dưới chỉ vẽ các chân của bơm điều hòa A', dev: () => fPLCm(m2), rows: [
    ['L, N', 'Nguồn 220VAC', 'Dây 105 (F5), N · lấy trước dừng khẩn'], ['COM', 'Chung ngõ vào (0V)', 'Tới chân 13 của các công tắc, chân 43 của contactor, KP 21, SB0 13, TF 1, 3, 5 (dây chung phao). Không nối 0V của PS1, PE, N'],
    ['FG', 'Tiếp đất', 'Dây vàng–xanh 2,5 mm² về thanh PE'],
    ['X0, X1, X32', 'Phao LS1, LS2, LS3', 'TF:2, TF:4, TF:6'], ['X2', 'Pha tốt', 'KP 24'], ['X3', 'Đang dừng khẩn', 'SB0 14'],
    ['X4–X14, X26, X27', 'Công tắc SA1–SA9, SA10, SA11 ở Tự động', 'Chân 14 của từng công tắc (bỏ X8, X9 vì đánh số bát phân)'], ['X15–X25, X30, X31', 'Contactor K1–K9, K10, K11 đã hút', 'Chân 44 của từng contactor'],
    ['COM0–COM6 (hàng ngõ ra)', 'Chung ngõ ra rơ le', 'Dây 3Y (sau F8 T2A) vào cả 7 chân · COM0: Y0 · COM1: Y1 · COM2: Y2 · COM3: Y3 · COM4: Y4–Y5 · COM5: Y6–Y7 · COM6: Y10–Y12 (theo sổ tay Xinje, đối chiếu nhãn trên PLC)'], ['Y0–Y12', 'Ngõ ra rơ le', 'Dây n0 (10, 20 … 90, 200, 210) → chân 33 của công tắc SA1–SA11'],
    ['Cổng RS232 (COM1)', 'Truyền thông', 'Cáp truyền thông tới màn TG765'], ['A, B (hàng ngõ ra)', 'Cổng RS485', 'Để trống. Nằm giữa 0V và COM0: tìm chân theo nhãn in, đừng đếm vị trí trên hình'], ['24V, 0V (hàng ngõ ra)', 'Nguồn cảm biến 24V ra', 'Đợt này để trống. Khi lắp trạm đo: 24V → F10 → AD1 → AD2 → AD3 chân 24V+, 0V → 24V− (mỗi module khoảng 13–17 mA)'], ['X33, Y13–Y23', 'Dự phòng', 'Để trống']] },
  { t: 'Nguồn 24V PS1', s: 'Mean Well HDR-30-24 · gắn ray · chỉ nuôi màn hình', dev: () => fPS(), rows: [
    ['L, N', 'Vào 220VAC', 'Dây 105 (F5), N'], ['+V, -V', 'Ra 24VDC', 'Màn TG765 chân 24V+, 0V']] },
  { t: 'Màn hình Xinje TG765', s: 'TouchWin 7 inch · nguồn 24VDC · lập trình bằng phần mềm TouchWin', dev: () => fHMI(true), rows: [
    ['24V+, 0V', 'Nguồn', 'PS1 +V, -V'], ['FG', 'Tiếp đất', 'Dây vàng–xanh về thanh PE'], ['Cổng PLC', 'Truyền thông', 'Cổng COM1 của PLC (cáp Xinje), chỉ cắm khi đã tắt F5']] },
  { t: 'Rơ le bảo vệ pha KP', s: 'Schneider RM22TR33 · tự lấy nguồn từ 3 pha', dev: () => fKP(), rows: [
    ['L1 L2 L3', 'Đo pha', 'Dây 101, 102, 103 (sau F1–F3)'], ['11-14', 'Thường mở, đóng khi pha tốt', 'Dây 1 (F4) → dây 2 (SB0 11)'],
    ['11-12', 'Thường đóng', 'Để trống'], ['21-24', 'Thường mở, đóng khi pha tốt', '21 ← COM, 24 → X2 của PLC'], ['21-22', 'Thường đóng', 'Để trống']] },
  { t: 'Nút dừng khẩn SB0', s: 'Nấm đỏ phi 22, 1NC + 1NO', dev: () => fSB(), rows: [
    ['11-12', 'Thường đóng, mở khi nhấn', 'Dây 2 → dây 3 (nguồn 220V điều khiển)'], ['13-14', 'Thường mở, đóng khi nhấn', '13 ← COM, 14 → X3 của PLC']] },
  { t: `Contactor K1–K${MOT.length} + rơ le nhiệt OL1–OL${MOT.length}`, s: 'LS MC-9b (cuộn 220V, 1NO+1NC) + MT-32 cắm thẳng dưới contactor', dev: () => fKOL(m2), rows: [
    ['1/L1 3/L2 5/L3', 'Tiếp điểm chính vào', 'Cầu đấu TB, mỗi contactor 3 sợi riêng'], ['2/T1 4/T2 6/T3 (OL)', 'Ra motor', 'TM U V W'],
    ['A1', 'Cuộn hút', 'Dây n3 từ OL 96 (n = số motor)'], ['A2', 'Cuộn hút', 'N'], ['A1–A2 (RC)', 'Bộ RC chống xung 220VAC', 'Gắn song song cuộn: giảm hồ quang ở tiếp điểm rơ le PLC và công tắc, giảm nhiễu'],
    ['43-44', 'Phụ thường mở', '43 ← COM, 44 → X15…X25, X30, X31: báo PLC contactor đã hút'], ['31-32', 'Phụ thường đóng', 'Khóa chéo: K2↔K3, K5↔K6; motor khác (kể cả 2 bơm cột lọc chạy song song) để trống'],
    ['95-96 (OL)', 'Thường đóng, mở khi quá tải', 'Nối tiếp trước cuộn: dây n1/n2 → n3 · nút reset MT-32 để chế độ tay (H) để motor không tự chạy lại'], ['97-98 (OL)', 'Thường mở, đóng khi quá tải', '97 ← dây 3 · 98 → dây n9 → đèn đỏ HR'], ['Số chân phụ', 'Theo catalog LS', 'MC-9b in 43-44 (NO), 31-32 (NC); số 13-14, 21-22 chỉ có trên khối UA-1 gắn thêm. Đối chiếu số in trên contactor thật'], ['Chú ý', '43-44 là 24V, các chân còn lại 220V', 'Dán nhãn xanh khối 43-44, đi dây xanh dương 0,5 mm², không lẫn với dây đỏ 220V']] },
  { t: `Công tắc 3 vị trí SA1–SA${MOT.length}`, s: 'Schneider XB5AD33 (3 vị trí giữ, có sẵn 2 khối NO) + 1 khối ZBE101 gắn tầng sau, cùng vị trí với khối Tự động · đo thông mạch từng khối trước khi đấu', dev: () => fSel(m2), rows: [
    ['13-14', 'Đóng ở Tự động · 24V', '13 ← COM, 14 → X4…X14, X26, X27 của PLC · dán nhãn xanh: đấu nhầm 220V vào đây là hỏng ngõ vào PLC'],
    ['33-34', 'Đóng ở Tự động · 220V', '33 ← dây n0 từ ngõ ra Y · 34 → dây n1'],
    ['23-24', 'Đóng ở Tay · 220V', '23 ← dây 3 · 24 → dây n1 (cầu nối với 34)'], ['Vị trí 0', 'Cả ba mở', 'Motor dừng, PLC có lệnh cũng không chạy'],
    ['Lắp khối', 'Khối Tự động: 2 khối chồng 2 tầng ở cùng một vị trí trên đế · khối Tay: vị trí bên kia', 'Số 13-14 và 33-34 là số mình đặt; dán nhãn số dây theo bản vẽ']] },
  { t: 'Đèn báo phi 22', s: 'Tất cả 220VAC · HG xanh · HR đỏ · HL1–HL3 báo pha', dev: () => fLamp('HG2', 'đèn chạy', 'g', () => false), rows: [
    ['1', 'Đầu vào', 'HG: dây n3 (cùng A1) · HR: dây n9 (sau OL 98) · HL: dây 101–103'], ['2', 'Đầu về', 'N']] },
  { t: 'Phao điện LS1, LS2, LS3', s: 'Phao cáp nghiêng có quả đối trọng, 3 dây (thường đen = chung, nâu = đóng khi phao nổi, xanh = đóng khi phao chìm; Ước đoán). Đo trước khi đấu: kẹp đồng hồ vào 2 dây, nâng phao lên, cặp nào thông là chung + đóng khi nổi. Dùng cặp này, dây còn lại bọc cách điện. Khoảng bật–tắt chỉnh bằng đoạn cáp từ đối trọng tới phao.', dev: () => fFloat('LS2', () => false), rows: [
    ['COM', 'Dây chung', 'TF:1 (LS1), TF:3 (LS2), TF:5 (LS3) ← COM của PLC'], ['NO', 'Đóng khi phao nổi lên', 'TF:2 → X0 (LS1), TF:4 → X1 (LS2), TF:6 → X32 (LS3)'], ['NC', 'Đóng khi phao chìm', 'Bọc cách điện, để trống']] },
  { t: 'Cầu đấu TB, TN, TC, TM, TF', s: 'Cầu đấu gắn ray 2,5 mm² + thanh nối · đặt tên T… để khỏi lẫn với chân X của PLC', dev: () => fTB('TM', 'TM · ra motor', ['U', 'V', 'W', 'PE'], [20, 46, 72, 100]), rows: [
    ['TB', 'Cầu đấu pha', 'L1 chân 1–7, L2 chân 8–14, L3 chân 15–21 (mỗi pha 2 đoạn răng lược: 3 và 4 chân)'], ['TC', 'Cầu đấu điều khiển', 'Dây 3 (220V) chân 1–4 · COM (24V) chân 5–9 · cuối dải kẹp cầu chì F8. TB 3 là pha L1, không phải dây 3'], ['TN', 'Cầu đấu N', 'Chân 0 nhận lõi N 6 mm² của cáp nguồn, chân 1–5 chia N · PE nối về thanh PE'], ['TM', 'Ra motor', 'U V W PE cho từng motor (U1…U11, …)'], ['TF', 'Ra phao', '1-2 phao LS1 · 3-4 phao LS2 · 5-6 phao LS3'],
    ['TA (lắp sau)', 'Ra tủ đo AT-01', 'Đợt này chưa lắp, chừa chỗ cuối hàng H3 · 1 dây 106 · 2 N · 3 PE · 4–13 tín hiệu AT1±…AT5± · 14–15 dự phòng · SH lưới']] },
  { t: 'Thermostat TH1', s: 'KTS 011 (tiếp điểm thường hở, đóng khi nóng) · gắn ray · đặt 35 °C', dev: () => fTH(), rows: [
    ['1', 'Vào', 'Dây 107 sau F7'], ['2', 'Ra', 'Dây 105A → quạt chân L']] },
  { t: 'Module analog XD-E4AD (AD1, AD2, AD3) · lắp sau', s: 'Đợt này chưa lắp, chừa chỗ hàng H2 · Xinje · 4 kênh dòng/áp · 63 × 108 × 89,9 mm · cắm cáp mở rộng nối tiếp từ PLC · vị trí chân theo nhãn in trên module', dev: () => fE4AD('AD1', 't', 'pH, nhiệt, clo, màu'), rows: [
    ['AI0–AI3 / C0–C3', 'Vào dòng 4–20 mA (+ / −)', 'AD1: TA:4–11 (pH, nhiệt độ, clo dư, màu) · AD2 kênh 0: TA:12–13 (TSS) · còn lại dự phòng'],
    ['24V+, 24V−', 'Nguồn module', 'Chân 24V của PLC qua F10 0,5A, chân 0V của PLC, nối tiếp AD1 → AD2 → AD3 · cáp mở rộng chỉ cắm khi tắt nguồn']] },
  { t: 'Quạt hút tủ (có lọc, chụp mưa)', s: '220VAC, lưu lượng ghi ≥ 210 m³/h (tính cho vỏ 1200 × 600 × 350, có lọc) · đặt hông trên, cửa gió lọc ở hông dưới · chạy qua thermostat TH1', dev: () => fFan(), rows: [['L', 'Nguồn', 'Dây 105A từ TH1:2'], ['N', 'Về', 'Thanh N (nhóm TN)'], ['PE', 'Nối đất vỏ', 'Thanh PE']] }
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
  if (d.kind === 'plc') d.w = Math.max(d.w, Math.max(...d.T.map(t => t.dx)) + 24);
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
