/* Đi dây thực tế trong tủ: tấm gắn và mặt sau cánh trong, vẽ theo tỉ lệ mm (bản PLC: vỏ đã mua 1200 × 600 × 350; bản rơ le: 1000 × 800 × 400).
   Danh sách nối lấy từ bản vẽ tổng thể (WIRING.LALL), ghép thành từng sợi dây đi trong máng:
   - dây phân phối (L1 L2 L3 sau QF0, dây 3, N, COM) về 1 nhóm cầu đấu có cầu nối răng lược;
   - thiết bị trên cánh trong nối tiếp nhau ngay trên cửa, chỉ 1 dây mỗi số sang tủ qua bó dây bản lề;
   - các dây còn lại nối tiếp thiết bị gần nhau, mỗi chân tối đa 2 dây;
   - cầu đấu PE bắt vào ray, ray nối thanh PE.
   Dùng chung cho bản rơ le và bản PLC (nhận ra bản PLC khi bản vẽ tổng thể có thiết bị PLC). */
(() => {
const SM = window.SIM, WG = window.WIRING, TU = window.TU;
if (!SM || !WG || !TU || !document.getElementById('rtPlate')) return;
const { mk, R: RC, TX, G } = SM.h;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const PLC = !!WG.LALL.D.PLC, ver = PLC ? 'plc' : 'rl';
const RU = TU.RULE, FIX = TU.VER[ver].fixed, HB = FIX ? FIX[0] : 1000, WB = FIX ? FIX[1] : 800;
const P = TU.calc.plate(ver, HB, WB), DR = TU.calc.door(ver, HB, WB);
const OX = RU.plateIn / 2, OY = RU.plateIn / 2;
const X = v => OX + v, Y = v => OY + v;
const r1 = v => Math.round(v * 10) / 10;
const FS = 4;                       // cỡ chữ nhãn dây (mm trên bản vẽ)

/* ---------- loại dây ---------- */
const wtype = PLC
  ? n => n === 'N' ? 'n' : (n === 'PE' || n === 'SH') ? 'pe' : (n === 'COM' || n === '0V' || n === '24M') ? 'm' : n === 'RS232' ? 'com'
    : /^AT\d[+-]$/.test(n) ? 'ai' : (n === '+24V' || n === '24P' || /^X\d/.test(n)) ? 'dc' : /^(L1|101|\d+U)$/.test(n) ? 'p1' : /^(L2|102|\d+V)$/.test(n) ? 'p2' : /^(L3|103|\d+W)$/.test(n) ? 'p3' : 'ac'
  : n => n === 'N' ? 'n' : n === 'PE' ? 'pe' : n === 'M' ? 'm' : (n === 'L+' || n[0] === 'I') ? 'dc'
    : /^(L1|101|\d+U)$/.test(n) ? 'p1' : /^(L2|102|\d+V)$/.test(n) ? 'p2' : /^(L3|103|\d+W)$/.test(n) ? 'p3' : 'ac';
const TYPE = { ac: ['1,0', 'đỏ'], n: ['1,0', 'đen'], pe: ['2,5', 'vàng–xanh lá'], p1: ['2,5', 'đỏ'], p2: ['2,5', 'vàng'], p3: ['2,5', 'xanh dương'],
  dc: PLC ? ['0,5', 'xanh dương'] : ['0,75', 'trắng'], m: PLC ? ['0,5', 'trắng'] : ['0,75', 'xám'], com: ['cáp', 'Xinje làm sẵn'], ai: ['0,5', 'xoắn đôi xanh dương / xám'] };
const STROKE = { ac: '#e03131', n: '#343a40', pe: '#2f9e44', p1: '#c92a2a', p2: '#e8a400', p3: '#1864ab', dc: '#1c7ed6', m: '#0b7285', com: '#7048e8', ai: '#ae3ec9', core: '#868e96' };
/* trạm đo AT-01 lắp sau: AD1–AD3, F10, cầu đấu TA chỉ chừa chỗ (vẽ nét đứt), không đi dây */
const LATER = PLC && !!(TU.LATER && TU.LATER.at01) && !(typeof location !== 'undefined' && /[?&]at01=1\b/.test(location.search));
const LATER_IDS = LATER ? new Set(['AD1', 'AD2', 'AD3', 'F10']) : new Set();
const typeOf = n => /^10[123]$/.test(n) ? ['p1', 'p2', 'p3'][+n[2] - 1] : wtype(n);
const sizeOf = n => /^10[123]$/.test(n) ? ['1,0', ['đỏ', 'vàng', 'xanh dương'][+n[2] - 1]] : TYPE[wtype(n)];
const AREA = { '0,5': 3.8, '0,75': 4.5, '1,0': 5.3, '2,5': 9.6, '6': 20, 'cáp': 28 };   // tiết diện ngoài cả vỏ (mm²), ước đoán theo VCm

/* ---------- máng ---------- */
const pw = P.pw, ph = P.ph, rows = P.rows, last = rows[rows.length - 1];
const vTop = Y(15), vBot = Y(last.y + last.h) + 30;
const DU = {};
DU.VL = { id: 'VL', v: 1, x0: X(0), x1: X(RU.vDuct), y0: vTop, y1: vBot, name: 'Máng đứng trái' };
DU.VR = { id: 'VR', v: 1, x0: X(pw - RU.vDuct), x1: X(pw), y0: vTop, y1: vBot, name: 'Máng đứng phải' };
P.ducts.forEach((d, k) => { DU['H' + k] = { id: 'H' + k, v: 0, k, x0: X(RU.vDuct), x1: X(pw - RU.vDuct), y0: Y(d.y), y1: Y(d.y + d.h), name: k ? 'Máng ngang ' + k : 'Máng ngang trên' }; });
const DSHORT = { VL: 'MĐT', VR: 'MĐP', H0: 'MN0', H1: 'MN1', H2: 'MN2', H3: 'MN3', H4: 'MN4', H5: 'MN5', DD: 'máng cửa', HR: 'bó cửa', OD: 'ống mềm cánh ngoài' };
const yExit = Y(260);                // bó dây sang cánh trong vào máng đứng trái
const yExitOD = Y(120);              // dây sang cánh ngoài (dừng khẩn)
const yFan = vTop + 18;              // quạt ở hông phải, gần nóc

/* ---------- thiết bị trên tấm gắn ---------- */
const DEV = {};
const tsParts = [];
rows.forEach((r, ri) => r.parts.forEach(pt => {
  if (pt.key === 'TS') { tsParts.push({ ri, r, pt }); return; }
  let lastK = null;
  pt.items.forEach(it => {
    let id = it.l;
    if (it.ua) id = 'UA' + lastK.slice(1); else lastK = id;
    const h = it.h, x = X(P.railX + it.x), y = Y(r.y + (r.h - h) / 2);
    DEV[id] = { id, key: it.ua ? 'UA' : pt.key, x, y, w: it.w, h, ri };
  });
}));
/* các chân có dây trên bản vẽ tổng thể */
const normRef0 = ref => { let [dv, t] = ref.split(':'); t = (t || '').replace(/@[tb]$/, ''); if (/^K\d+$/.test(dv) && (t === '13' || t === '14') && !PLC) dv = 'UA' + dv.slice(1); return dv + ':' + t; };
const USED = new Set();
WG.LALL.W.forEach(q => [q.a, q.b].forEach(r => USED.add(normRef0(r))));
const used = (d, list) => { const u = list.filter(t => USED.has(d.id + ':' + t)); return u.length ? u : list.slice(0, 1); };
/* chân từng loại thiết bị: [tên chân, vị trí x tính từ mép trái (mm) hoặc null để chia đều] */
const even = (list, w, m) => list.map((t, i) => [t, list.length === 1 ? w / 2 : m + i * (w - 2 * m) / (list.length - 1)]);
const PMAP = {
  QF0: d => ({ t: [['1/L1', 12.5], ['3/L2', 37.5], ['5/L3', 62.5]], b: [['2/T1', 12.5], ['4/T2', 37.5], ['6/T3', 62.5]], ty: 14, by: 14 }),
  F: d => ({ t: [['vào', 9]], b: [['ra', 9]], ty: 8, by: 8 }),
  KP: d => ({ t: [['L1', 5], ['L2', 11.25], ['L3', 17.5]], b: even(used(d, ['11', '12', '14', '21', '22', '24']), d.w, 3), ty: 9, by: 9 }),
  KF: d => ({ t: even(used(d, ['13', '14', '9', '12']), d.w, 5), b: even(used(d, ['1', '5', '4', '8']), d.w, 5), ty: 7, by: 7 }),
  TT: d => ({ t: even(used(d, ['1', '2', '3', '4']), d.w, 8), b: even(used(d, ['5', '6', '7', '8']), d.w, 8), ty: 7, by: 7 }),
  DTS: d => ({ t: [['L', 14], ['N', 30]], b: [['COM', 42], ['NO', 52], ['NC', 62]], ty: 8, by: 8 }),
  K: d => ({ t: [['A1', 2.5], ['1/L1', 9], ['43', 15.75], ['3/L2', 22.5], ['31', 29.25], ['5/L3', 36], ['13', 42.5]],
    b: even(used(d, ['A2', '44', '32', '2/T1', '95', '96', '4/T2', '97', '98', '6/T3']), d.w, 2.5), ty: 9.5, by: 8 }),
  UA: d => ({ t: [['13', d.w / 2]], b: [['14', d.w / 2]], ty: 9, by: 9 }),
  PS: d => ({ t: [['L', 10], ['N', 25]], b: [['+V', 10.5], ['-V', 24.5]], ty: 9, by: 9 }),
  /* XD-E4AD: giả định nguồn 24V ở hàng trên, 8 chân tín hiệu ở hàng dưới (đấu theo nhãn in trên module) */
  E4AD: d => ({ t: [['24V+', 12], ['24V-', 22]], b: even(['AI0', 'C0', 'AI1', 'C1', 'AI2', 'C2', 'AI3', 'C3'], d.w, 7), ty: 12, by: 12 }),
  /* thermostat KTS 011: 2 vít ở đáy */
  TH: d => ({ t: [], b: [['1', 10], ['2', d.w - 10]], ty: 9, by: 9 }),
  /* rơ le mỏng 6,2 mm: cuộn A1 A2 phía trên, tiếp điểm 11 14 phía dưới (Ước đoán theo dòng G2RV-SR) */
  RLY: d => ({ t: [['A1', 1.6], ['A2', 4.6]], b: [['11', 1.6], ['14', 4.6]], ty: 7, by: 7 }),
  FT: d => ({ t: [['vào', d.w / 2]], b: [['ra', d.w / 2]], ty: 7, by: 7 }),
  PLC: d => {
    const used = new Set();
    WG.LALL.W.forEach(q => [q.a, q.b].forEach(r => { if (r.startsWith('PLC:')) used.add(r.slice(4).replace(/@[tb]$/, '')); }));
    const xs = [...used].filter(t => /^X\d+$/.test(t)).sort((a, b) => +a.slice(1) - +b.slice(1));
    const ys = [...used].filter(t => /^Y\d+$/.test(t)).sort((a, b) => +a.slice(1) - +b.slice(1));
    const cs = [...used].filter(t => /^C\d$/.test(t)).sort();
    /* hàng ngõ ra XD3-48: 24V 0V A B COM0 Y0 COM1 Y1 COM2 Y2 COM3 Y3 COM4 Y4 Y5 COM5 Y6 Y7 COM6 Y10…Y13 (theo sổ tay Xinje) */
    const YC = y => { const v = parseInt(y.slice(1), 8); return 'C' + (v <= 3 ? v : v <= 5 ? 4 : v <= 7 ? 5 : v <= 11 ? 6 : v <= 15 ? 7 : 8); };
    const bot = [...['24V', '0V'].filter(t => used.has(t))];
    cs.forEach(c => { bot.push(c); ys.filter(y => YC(y) === c).forEach(y => bot.push(y)); });
    ys.forEach(y => { if (!bot.includes(y)) bot.push(y); });
    return { t: even(['L', 'N', 'FG', 'COM', ...xs], d.w, 7), b: even(bot, d.w, 6), ty: 13, by: 13, port: { COM1: [23, 43] } };
  }
};
const KEYMAP = { QF0: 'QF0', F: 'F', KP: 'KP', KF: 'KF', TT: 'TT', DTS: 'DTS', K: 'K', UA: 'UA', PS: 'PS', PLC: 'PLC', E4AD: 'E4AD', TH: 'TH', RLY: 'RLY', FT: 'FT' };
const PIN = {};          // 'DEV:chân' → { id, x, y, side, zone, dev, att }
function addPin(id, o) { PIN[id] = Object.assign({ id }, o); return PIN[id]; }
Object.values(DEV).forEach(d => {
  const f = PMAP[KEYMAP[d.key]];
  if (!f) return;
  const m = f(d);
  m.t.forEach(([t, dx]) => addPin(d.id + ':' + t, { dev: d.id, term: t, x: d.x + dx, y: d.y + m.ty, side: 't', zone: 'plate', ri: d.ri }));
  m.b.forEach(([t, dx]) => addPin(d.id + ':' + t, { dev: d.id, term: t, x: d.x + dx, y: d.y + d.h - m.by, side: 'b', zone: 'plate', ri: d.ri }));
  if (m.port) Object.entries(m.port).forEach(([t, [dx, dy]]) => addPin(d.id + ':' + t, { dev: d.id, term: t, x: d.x + dx, y: d.y + dy, side: 't', zone: 'plate', ri: d.ri, port: 1 }));
});

/* ---------- cánh trong (nhìn từ phía sau, đã mở) và cánh ngoài ---------- */
const DX0 = -(DR.wi + 60), DY0 = RU.innerIn;
const mx = x => DX0 + (DR.wi - x), my = y => DY0 + y;
const DD = { id: 'DD', v: 1, x0: -102, x1: -77, y0: DY0 + 70, y1: DY0 + DR.hi - 90, name: 'Máng trên cánh trong' };
const hy0 = DY0 + DR.hi * 0.36;      // đầu bó dây phía cánh
const DOOR = {};                       // thiết bị trên cánh: id → { x, y, r, kind }
const brow = [];                       // hàng bó dây trên cánh: { y, xa }
const yA = Math.min(...DR.blocks.map(b => b.y));
const topRowY = my(yA - 22);
brow.push({ id: 'DR0', y: topRowY });
[...new Set(DR.blocks.map(b => b.y))].forEach((by, i) => brow.push({ id: 'DR' + (i + 1), y: my(by + 84) }));
const rowOf = y => { let best = brow[0]; brow.forEach(r => { if (r.y >= y - 2 && (best.y < y - 2 || r.y < best.y)) best = r; }); return best; };
const dpin = (id, x, y, dev, term, row) => addPin(id, { dev, term, x, y, side: 'b', zone: 'door', row: row || rowOf(y) });
DR.lamps.forEach(l => {
  const X0 = mx(l.x), Y0 = my(l.y);
  DOOR[l.l] = { x: X0, y: Y0, r: 14, kind: 'lamp', t: l.l, side: !!DR.hmi };
  const t2 = PLC ? ['1', '2'] : ['X1', 'X2'];
  const a = dpin(l.l + ':' + t2[0], X0 - 4.5, Y0 + 6, l.l, t2[0], brow[0]), b = dpin(l.l + ':' + t2[1], X0 + 4.5, Y0 + 6, l.l, t2[1], brow[0]);
  if (DR.hmi) { a.dog = -24; b.dog = -30.5; a.hlab = b.hlab = 1; }    /* đèn pha xếp dọc cạnh màn: dây vòng ra trái rồi mới xuống */
});
if (DR.hmi) {
  const hx = mx(DR.hmi.x + DR.hmi.w), hy = my(DR.hmi.y), hw = DR.hmi.w, hh = DR.hmi.h;
  DOOR.HMI = { x: hx, y: hy, w: hw, h: hh, kind: 'hmi', t: 'HMI' };
  dpin('HMI:24V+', hx + 24, hy + hh - 24, 'HMI', '24V+', brow[0]); dpin('HMI:0V', hx + 32, hy + hh - 24, 'HMI', '0V', brow[0]);
  dpin('HMI:PLC', hx + hw - 42, hy + hh - 22, 'HMI', 'PLC', brow[0]);
  dpin('HMI:FG', hx + 40, hy + hh - 24, 'HMI', 'FG', brow[0]);
}
DR.blocks.forEach(b => {
  const n = b.m.n, X0 = mx(b.x), yL = my(b.y + 46), yS = my(b.y + 120), row = brow.find(r => r.y === my(b.y + 84));
  const t2 = PLC ? ['1', '2'] : ['X1', 'X2'];
  [['HG' + n, -22.5], ['HR' + n, 22.5]].forEach(([id, dx]) => {
    DOOR[id] = { x: X0 + dx, y: yL, r: 14, kind: 'lamp', t: id, g: id[1] === 'G' };
    dpin(id + ':' + t2[0], X0 + dx - 4.5, yL + 6, id, t2[0], row); dpin(id + ':' + t2[1], X0 + dx + 4.5, yL + 6, id, t2[1], row);
  });
  DOOR['SA' + n] = { x: X0, y: yS, r: 17, kind: 'sel', t: 'SA' + n, m: b.m };
  const st = PLC ? ['13', '14', '23', '24', '33', '34'] : ['13', '14', '23', '24'];
  st.forEach((t, i) => { const p = dpin('SA' + n + ':' + t, X0 - 12.5 + i * 25 / (st.length - 1), yS - 14, 'SA' + n, t, row); p.side = 't'; });
});
/* dừng khẩn trên cánh ngoài: vẽ ô nhỏ cạnh bản lề */
const SBX = -150, SBY = DY0 + 52;
DOOR.SB0 = { x: SBX, y: SBY, r: 20, kind: 'es', t: 'SB0' };
(PLC ? ['11', '12', '13', '14'] : ['11', '12']).forEach((t, i, a) => addPin('SB0:' + t, { dev: 'SB0', term: t, x: SBX - 9 + i * 18 / (a.length - 1), y: SBY + 18, side: 'b', zone: 'odoor' }));

/* ---------- netlist: gom thành từng nhóm cùng điện thế ---------- */
const FIELD = r => /^(LS\d|M\d+|X0IN|AT01):/.test(r);
const normRef = (ref) => {
  let [dv, t] = ref.split(':');
  t = (t || '').replace(/@[tb]$/, '');
  let m;
  if (dv === 'NB') return 'NB';
  if (dv === 'PEB') return 'PEB';
  if ((m = /^(X1|TM)_(\d+)$/.exec(dv))) return `${m[1]}:${t}${m[2]}`;
  if (dv === 'X0IN') return 'IN:' + t;
  if (/^K\d+$/.test(dv) && (t === '13' || t === '14') && !PLC) return 'UA' + dv.slice(1) + ':' + t;
  return dv + ':' + t;
};
const UF = {};
const find = a => { while (UF[a] !== a) { UF[a] = UF[UF[a]]; a = UF[a]; } return a; };
const uni = (a, b) => { UF[a] = UF[a] || a; UF[b] = UF[b] || b; UF[find(a)] = find(b); };
const NETOF = {}, CABLE = [];
WG.LALL.W.forEach(q => {
  const a = normRef(q.a), b = normRef(q.b);
  uni(a, b);
  NETOF[a] = NETOF[a] || q.net; NETOF[b] = NETOF[b] || q.net;
  if (q.cable || FIELD(q.a) || FIELD(q.b)) CABLE.push({ net: q.net, a, b, cable: q.cable || (FIELD(q.a) || FIELD(q.b) ? 'cáp' : ''), ra: q.a, rb: q.b });
});
const COMP = {};
Object.keys(UF).forEach(k => { const r = find(k); (COMP[r] = COMP[r] || []).push(k); });

/* ---------- dải cầu đấu: phân phối, phao, trạm đo (row 3) và ra motor (row 4) ----------
   bản rơ le: mọi cầu đấu phân phối chung 1 dải; bản PLC: mỗi nhóm (TB·TN, TC, TF, TA, TM) một dải riêng theo bố trí vỏ 1200 × 600 */
const STRIP = [];                     // { id, strip, no, lab, net, x, yt, yb, pe, ri, bridgeTo }
const tsGeom = (t) => ({ x0: X(P.railX + t.pt.x) + RU.endTS / 2, yt: Y(t.r.y + (t.r.h - 50) / 2) + 8, yb: Y(t.r.y + (t.r.h - 50) / 2) + 42, top: Y(t.r.y + (t.r.h - 50) / 2), ri: t.ri, n: t.pt.n + (t.pt.pe || 0), k: 0, lab: t.pt.lab });
const tsBy = re => tsParts.find(t => re.test(t.pt.lab));
const G4 = tsGeom(tsBy(/U V W/));
const GD = tsGeom(tsParts.find(t => !/U V W/.test(t.pt.lab) && !/^T[ACF] /.test(t.pt.lab)));   // TB · TN (PLC) hoặc X0 · XB · X2 (rơ le)
const GOF = PLC ? { TB: GD, TN: GD, PE: GD, TC: tsGeom(tsBy(/^TC /)), TF: tsGeom(tsBy(/^TF /)), TA: tsGeom(tsBy(/^TA /)) } : {};
const geomOf = st => GOF[st] || GD;
const G3 = GD;
/* hàng 4: U V W PE từng motor */
const MOTN = SM.MOT.map(m => m.n);
const strip4 = PLC ? 'TM' : 'X1';
MOTN.forEach((n, k) => ['U', 'V', 'W', 'PE'].forEach((ph_, j) => {
  const i = G4.k++;
  STRIP.push({ id: `${strip4}:${ph_}${n}`, strip: strip4, no: i + 1, lab: ph_ + n, net: '', x: G4.x0 + (i + 0.5) * 5.2, yt: G4.yt, yb: G4.yb, ytop: G4.top, ri: G4.ri, pe: ph_ === 'PE', row: 4 });
}));
STRIP.forEach(s => addPin(s.id, { dev: s.strip, term: s.lab, x: s.x, y: s.yt, side: 't', zone: 'plate', ri: s.ri, strip: s }));

/* ---------- ghép dây vật lý ---------- */
const WIRES = [];        // { i, net, a, b, kind: 'w'|'core'|'cab', size, col, t }
const addW = (net, a, b, o) => { const t = (o && o.t) || typeOf(net), sz = (o && o.size) || sizeOf(net)[0], col = (o && o.col) || sizeOf(net)[1]; WIRES.push(Object.assign({ i: WIRES.length, net, a, b, t, size: sz, col, kind: 'w' }, o || {})); };
const zoneOf = id => id === 'NB' || id === 'PEB' ? 'hub' : id.startsWith('IN:') ? 'in' : /^(LS\d|M\d+|AT01):/.test(id) ? 'field'
  : /^(SA|HG|HR|HL)\d+:/.test(id) || id.startsWith('HMI:') ? 'door' : id.startsWith('SB0:') ? 'odoor' : id.startsWith('FAN:') ? 'side' : 'plate';

/* khoảng cách gần đúng để xếp thứ tự nối tiếp */
const anchor = id => {
  const p = PIN[id];
  if (!p) return { x: X(pw - 20), y: yFan };                    // quạt ở hông phải
  if (p.zone === 'door' || p.zone === 'odoor') return { x: DU.VL.x0 - 200 - (p.x - DX0) * 0.2, y: yExit + p.y * 0.2 };
  return p;
};
const dist = (a, b) => {
  const A = PIN[a], B = PIN[b];
  if (A && B && A.zone === 'door' && B.zone === 'door') return Math.abs(A.x - B.x) + Math.abs(A.y - B.y);
  const p = anchor(a), q = anchor(b);
  return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
};
const chainOf = (ids, start) => {
  const rest = ids.slice(), out = [];
  let cur = start != null ? start : rest[0];
  rest.splice(rest.indexOf(cur), 1); out.push(cur);
  while (rest.length) { rest.sort((a, b) => dist(cur, a) - dist(cur, b)); cur = rest.shift(); out.push(cur); }
  return out;
};
const nearestTo = (ids, pt) => ids.reduce((b, id) => { const a = anchor(id); const d = Math.abs(a.x - pt.x) + Math.abs(a.y - pt.y); return d < b[1] ? [id, d] : b; }, [null, 1e9])[0];
const doorChain = ids => {
  if (!ids.length) return [];
  const st = ids.reduce((b, id) => (PIN[id].x > PIN[b].x + 0.1 || (Math.abs(PIN[id].x - PIN[b].x) < 0.1 && PIN[id].y < PIN[b].y)) ? id : b, ids[0]);   // gần bản lề nhất
  return chainOf(ids, st);
};

PIN.__exit = { x: DU.VL.x0, y: yExit, zone: 'plate' };
/* nhóm cầu đấu phân phối */
const HUBS = [];          // { net, strip, terms: [...], wires: [...] }
const HUBSTRIP = PLC ? { L1: 'TB', L2: 'TB', L3: 'TB', N: 'TN', '3': 'TC', COM: 'TC' } : { L1: 'X0', L2: 'X0', L3: 'X0', '3': 'XB', N: 'XB' };
const HUBORDER = PLC ? ['L1', 'L2', 'L3', 'N', '3', 'COM'] : ['L1', 'L2', 'L3', '3', 'N'];
const hubPlan = {};
const comps = Object.values(COMP).map(ids => ({ ids, net: NETOF[ids.find(i => NETOF[i])] }));
comps.forEach(c => {
  const plate = c.ids.filter(i => zoneOf(i) === 'plate' && !(PIN[i] && PIN[i].strip && PIN[i].strip.pe));
  const door = c.ids.filter(i => zoneOf(i) === 'door'), od = c.ids.filter(i => zoneOf(i) === 'odoor'), side = c.ids.filter(i => zoneOf(i) === 'side');
  const inn = c.ids.filter(i => zoneOf(i) === 'in');
  c.plate = plate; c.door = door; c.od = od; c.side = side; c.inn = inn;
  if (c.ids.includes('PEB')) { c.pe = 1; return; }
  const after = !inn.some(i => /^IN:L/.test(i));               // L1 L2 L3 trước QF0 là lõi cáp nguồn
  c.hub = after && (c.ids.includes('NB') || plate.length + side.length >= 5) && HUBSTRIP[c.net];
});
/* cấp phát cầu đấu hàng 3 theo thứ tự nhóm */
const add3 = (strip, net, lab, o) => { const G = geomOf(strip), i = G.k++; const s = Object.assign({ id: `${strip}:${lab}`, strip, lab, net, x: G.x0 + (i + 0.5) * 5.2, yt: G.yt, yb: G.yb, ytop: G.top, ri: G.ri, row: 3 }, o || {}); STRIP.push(s); return s; };
const stripNo = {};
const nextNo = st => (stripNo[st] = (stripNo[st] || 0) + 1);
const twin = net => ['1,0', '0,75', '0,5'].includes(sizeOf(net)[0]);
HUBORDER.forEach(net => {
  const c = comps.find(z => z.hub && z.net === net);
  if (!c) return;
  const st = HUBSTRIP[net];
  /* đầu dây về nhóm: thiết bị trên tấm, quạt, 1 dây cấp sang cánh trong, dây sang cánh ngoài, lõi cáp nguồn */
  let ends = [...c.plate, ...c.side];
  /* bản PLC: đầu vào F1, F4–F7 (cùng pha L1) nối tắt bằng dây ngắn, chỉ F1 về nhóm TB: chừa 1 chân cho dây nguồn thứ hai */
  const fch = PLC && net === 'L1' ? ['F1:vào', 'F4:vào', 'F5:vào', 'F6:vào', 'F7:vào'].filter(x => c.plate.includes(x)) : [];
  if (fch.length > 1) ends = ends.filter(e => !fch.slice(1).includes(e));
  const dch = doorChain(c.door);
  if (dch.length) ends.push(dch[0]);
  c.od.forEach(o => ends.push(o));
  const cap = twin(net) ? 2 : 1;
  let core = c.inn.length ? 1 : 0;
  /* bản PLC: lõi N 6 mm² của cáp nguồn không vừa cầu đấu 2,5 mm² → 1 cầu đấu 6 mm² riêng TN:0 đầu nhóm, 1 dây 2,5 mm² sang TN:1 */
  let big = null;
  if (PLC && net === 'N' && core) {
    big = add3(st, net, '0', { net, no: 0, big: 1 });
    addPin(big.id + '@t', { dev: st, term: '0', x: big.x, y: big.yt, side: 't', zone: 'plate', ri: big.ri, strip: big });
    addPin(big.id + '@b', { dev: st, term: '0', x: big.x, y: big.yb, side: 'b', zone: 'plate', ri: big.ri, strip: big });
    core = 0;
  }
  const nT = Math.max(2, Math.ceil((ends.length + (core || big ? 1 : 0) * cap) / (2 * cap)));
  /* L1 L2 L3: 1 dây 2,5 mm² không gánh nổi dòng cả tủ (17–19 A) sau CB 30A, nên mỗi pha tách 2 đoạn răng lược, mỗi đoạn 1 dây riêng từ QF0 (mỗi dây ≤ 12 A).
     Răng lược cắt sau cầu đấu thứ CUT; dây nguồn thứ hai vào chân dưới của cầu đấu cuối nhóm (chân này luôn trống) */
  const q2 = /^L[123]$/.test(net) && ends.find(e => e.startsWith('QF0:'));
  const CUT = PLC ? 3 : 4;
  const terms = [];
  for (let j = 0; j < nT; j++) { const no = nextNo(st); terms.push(add3(st, net, String(no), { net, no })); }
  terms.forEach((t, j) => { t.bridge = j < terms.length - 1 && !(q2 && j === CUT - 1); addPin(t.id + '@t', { dev: st, term: t.lab, x: t.x, y: t.yt, side: 't', zone: 'plate', ri: t.ri, strip: t }); addPin(t.id + '@b', { dev: st, term: t.lab, x: t.x, y: t.yb, side: 'b', zone: 'plate', ri: t.ri, strip: t }); });
  /* xếp đầu dây theo vị trí x để ít bắt chéo; dây từ dưới (lõi cáp nguồn) vào đầu dưới */
  ends.sort((a, b) => anchor(a).x - anchor(b).x);
  const slots = [];
  terms.forEach(t => { for (let q = 0; q < cap; q++) slots.push(t.id + '@t'); });
  terms.forEach(t => { for (let q = 0; q < cap; q++) slots.push(t.id + '@b'); });
  if (core || big) slots.splice(slots.indexOf(terms[0].id + '@b'), cap);
  ends.forEach((e, j) => { const s = slots[Math.min(j, slots.length - 1)]; addW(net, e, s); });
  if (q2) { if (ends.length >= slots.length) throw new Error('hết chân cho dây nguồn thứ hai ' + net); addW(net, q2, slots[slots.length - 1]); }
  if (core) WIRES.push({ i: WIRES.length, net, a: c.inn[0], b: terms[0].id + '@b', t: typeOf(net), size: '6', col: sizeOf(net)[1], kind: 'core' });
  if (big) { WIRES.push({ i: WIRES.length, net, a: c.inn[0], b: big.id + '@b', t: typeOf(net), size: '6', col: sizeOf(net)[1], kind: 'core' }); addW(net, big.id + '@t', terms[0].id + '@b', { size: '2,5', col: 'đen' }); }
  for (let j = 1; j < dch.length; j++) addW(net, dch[j - 1], dch[j]);
  for (let j = 1; j < fch.length; j++) addW(net, fch[j - 1], fch[j]);
  hubPlan[net] = { strip: st, terms };
  HUBS.push({ net, strip: st, terms, n: ends.length });
});
/* cầu đấu phao (X2 hoặc TF) giữ số như sơ đồ */
const fstrip = PLC ? 'TF' : 'X2';
[1, 2, 3, 4, 5, 6].forEach(n => {
  const t = add3(fstrip, '', String(n), { no: n });
  const id = `${fstrip}:${n}`;
  t.id = id;
  addPin(id, { dev: fstrip, term: String(n), x: t.x, y: t.yt, side: 't', zone: 'plate', ri: t.ri, strip: t });
  addPin(id + '@b', { dev: fstrip, term: String(n), x: t.x, y: t.yb, side: 'b', zone: 'plate', ri: t.ri, strip: t });
});
for (let j = 0; j < (PLC ? (TU.VER.plc.rows.flatMap(r => r.g).find(g => g[0] === 'TS' && /^TB/.test(g[2])) || [])[3] || 0 : 2); j++) add3('PE', 'PE', 'PE', { pe: true, no: j + 1, id: 'PE3:' + (j + 1) });
/* bản PLC: cầu đấu trạm đo TA giữ số như bản vẽ AT-01 (1 = dây 106, 2 = N, 3 = PE bắt ray, 4–13 tín hiệu, 14–15 dự phòng, SH = lưới chống nhiễu) */
if (PLC && !LATER) ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', 'SH'].forEach(n => {
  const t = add3('TA', '', n, { no: n, pe: n === '3' });
  t.id = 'TA:' + n;
  addPin(t.id, { dev: 'TA', term: n, x: t.x, y: t.yt, side: 't', zone: 'plate', ri: t.ri, strip: t });
  addPin(t.id + '@b', { dev: 'TA', term: n, x: t.x, y: t.yb, side: 'b', zone: 'plate', ri: t.ri, strip: t });
});
/* các nhóm còn lại: nối tiếp */
comps.forEach(c => {
  if (c.hub || c.pe) return;
  const net = c.net;
  if (c.inn.length && /^IN:L/.test(c.inn[0])) {         // lõi cáp nguồn L1 L2 L3 vào QF0
    c.plate.forEach(p => WIRES.push({ i: WIRES.length, net, a: c.inn[0], b: p, t: typeOf(net), size: '6', col: sizeOf(net)[1], kind: 'core' }));
    return;
  }
  const plate = [...c.plate, ...c.side];
  const dch = doorChain(c.door), od = c.od;
  if (!plate.length) { for (let j = 1; j < dch.length; j++) addW(net, dch[j - 1], dch[j]); return; }
  const hasD = dch.length || od.length;
  let start = plate[0];
  if (hasD) start = plate.reduce((b, id) => dist(id, '__exit') > dist(b, '__exit') ? id : b, plate[0]);
  const ch = chainOf(plate, start);
  for (let j = 1; j < ch.length; j++) addW(net, ch[j - 1], ch[j]);
  if (dch.length) { addW(net, ch[ch.length - 1], dch[0]); for (let j = 1; j < dch.length; j++) addW(net, dch[j - 1], dch[j]); }
  od.forEach(o => addW(net, nearestTo(plate, { x: DU.VL.x0, y: yExitOD }) || ch[ch.length - 1], o));
});
/* PE: lõi PE cáp nguồn về thanh PE; 2 ray có cầu đấu PE nối về thanh PE */
const PEBX = X(pw) - 150, PEBY = Y(ph) - 55;
const PEB = { x: PEBX, y: PEBY, w: 120, h: 14 };
const pePins = [0, 1, 2, 3, 4, 5, 6].map(k => addPin('PEB:' + (k + 1), { dev: 'PEB', term: String(k + 1), x: PEBX + 12 + k * 16, y: PEBY + 1, side: 't', zone: 'pe' }));
const railEnd = (ri, id) => addPin(id, { dev: 'ray', term: 'H' + (ri + 1), x: X(P.railX + P.L + 6), y: Y(rows[ri].y + rows[ri].h / 2), side: 'r', zone: 'rail', ri });
WIRES.push({ i: WIRES.length, net: 'PE', a: 'IN:PE', b: 'PEB:1', t: 'pe', size: '6', col: 'vàng–xanh lá', kind: 'core' });
/* mỗi ray có cầu đấu PE (kẹp vào ray) nối về thanh PE bằng 1 dây 2,5 mm² */
let pk = 2;
[...new Set(STRIP.filter(t => t.pe).map(t => t.ri))].sort((a, b) => b - a).forEach(ri => { const id = 'RAIL:' + (ri + 1); railEnd(ri, id); addW('PE', 'PEB:' + (pk++), id, { t: 'pe' }); });
/* bản PLC: PE quạt, lưới chống nhiễu cáp AT-01 (nối đất 1 đầu, phía tủ) */
if (PLC) {
  addW('PE', 'PEB:' + (pk++), 'FAN:PE', { t: 'pe' }); if (!LATER) addW('SH', 'PEB:' + (pk++), 'TA:SH', { t: 'pe', size: '1,0' });
  /* chân FG (tiếp đất chức năng) của PLC và màn: dây riêng, ngắn, về thanh PE, không nối qua 0V */
  addW('PE', 'PEB:' + (pk++), 'PLC:FG', { t: 'pe' }); addW('PE', 'PEB:' + (pk++), 'HMI:FG', { t: 'pe' });
}
/* cáp hiện trường: phao lên cầu đấu phao, motor ra từ cầu đấu hàng 4 */
CABLE.forEach(c => {
  const fA = /^(LS\d|M\d+|AT01):/.test(c.a) ? c.a : /^(LS\d|M\d+|AT01):/.test(c.b) ? c.b : null;
  if (!fA) return;
  const inner = fA === c.a ? c.b : c.a;
  if (/^LS/.test(fA)) WIRES.push({ i: WIRES.length, net: c.net, a: fA, b: inner + '@b', t: typeOf(c.net), size: '0,75', col: 'lõi cáp phao', kind: 'cab', cab: 'cáp phao 3×0,75' });
  else if (/^AT01/.test(fA)) { const w1 = /W1/.test(c.cable); WIRES.push({ i: WIRES.length, net: c.net, a: fA, b: inner + '@b', t: c.net === 'PE' ? 'pe' : typeOf(c.net), size: w1 ? '1,5' : '0,5', col: w1 ? 'lõi cáp W1' : 'cặp xoắn cáp W2', kind: 'cab', cab: w1 ? 'cáp W1 CVV 3×1,5' : 'cáp W2 6 cặp xoắn 0,5 có lưới' }); }
  else WIRES.push({ i: WIRES.length, net: c.net, a: fA, b: inner, t: c.net === 'PE' ? 'pe' : typeOf(c.net), size: '2,5', col: 'lõi cáp motor', kind: 'cab', cab: 'cáp CVV 4×2,5' });
});

/* ---------- đi đường: chân → máng → máng → chân ---------- */
const ductAbove = ri => DU['H' + ri], ductBelow = ri => DU['H' + (ri + 1)];
function attach(id) {
  if (id === '__exit') return { kind: 'V', d: DU.VL, y: yExit, x: DU.VL.x0, y0: yExit };
  if (id.startsWith('IN:')) return { kind: 'V', d: DU.VL, y: DU.VL.y1 - 4, x: X(70), y0: Y(ph) + 30, gland: 1 };
  if (/^LS\d:/.test(id)) return { kind: 'V', d: DU.VL, y: DU.VL.y1 - 4, x: X(90), y0: Y(ph) + 30, gland: 1 };
  if (/^AT01:/.test(id)) return { kind: 'V', d: DU.VR, y: DU.VR.y1 - 4, x: X(pw - 70), y0: Y(ph) + 30, gland: 1 };   /* 2 cáp tủ đo: ốc siết đáy phải → máng đứng phải */
  if (/^M\d+:/.test(id)) return { kind: 'field' };
  if (id.startsWith('FAN:')) return { kind: 'V', d: DU.VR, y: yFan, x: X(pw) + 6, y0: yFan, side: 1 };
  const p = PIN[id];
  if (!p) throw new Error('Không có chân ' + id);
  if (p.zone === 'door') return { kind: 'D', p };
  if (p.zone === 'odoor') return { kind: 'OD', p };
  if (p.zone === 'pe') return { kind: 'V', d: DU.VR, y: DU.VR.y1 - 4, x: p.x, y0: p.y - 12, pe: 1 };
  if (p.zone === 'rail') return { kind: 'V', d: DU.VR, y: p.y, x: p.x, y0: p.y };
  const d = p.side === 't' ? ductAbove(p.ri) : ductBelow(p.ri);
  if (!d) return { kind: 'field', p };
  return { kind: 'H', d, x: p.x, p };
}
/* đi trong tủ giữa 2 điểm gắn: trả về danh sách chặng [máng, từ, tới] */
function legs(A, B) {
  if (A.kind === 'H' && B.kind === 'H') {
    if (A.d === B.d) return [[A.d, A.x, B.x]];
    const cy = (A.d.y0 + B.d.y0) / 2;
    const cl = Math.abs(A.x - DU.VL.x1) + Math.abs(B.x - DU.VL.x1), cr = Math.abs(A.x - DU.VR.x0) + Math.abs(B.x - DU.VR.x0);
    const V = cl <= cr ? DU.VL : DU.VR, vx = V === DU.VL ? DU.VL.x1 : DU.VR.x0;
    return [[A.d, A.x, vx], [V, (A.d.y0 + A.d.y1) / 2, (B.d.y0 + B.d.y1) / 2], [B.d, vx, B.x]];
  }
  if (A.kind === 'H' && B.kind === 'V') {
    const vx = B.d === DU.VL ? DU.VL.x1 : DU.VR.x0;
    return [[A.d, A.x, vx], [B.d, (A.d.y0 + A.d.y1) / 2, B.y]];
  }
  if (A.kind === 'V' && B.kind === 'H') return legs(B, A).reverse().map(([d, a, b]) => [d, b, a]);
  if (A.kind === 'V' && B.kind === 'V') {
    if (A.d === B.d) return [[A.d, A.y, B.y]];
    const H = DU.H0, ym = (H.y0 + H.y1) / 2;
    return [[A.d, A.y, ym], [H, DU.VL.x1, DU.VR.x0], [B.d, ym, B.y]];
  }
  throw new Error('legs ' + A.kind + B.kind);
}
/* trên cánh trong: chân → hàng bó dây → máng cửa */
const ddx = (DD.x0 + DD.x1) / 2;
const pxd = p => p.x + (p.dog || 0);
const startD = (p, ly) => p.dog ? [{ x: p.x, y: p.y }, { x: pxd(p), y: p.y }, { x: pxd(p), y: ly }] : [{ x: p.x, y: p.y }, { x: p.x, y: ly }];
function doorLegs(p, toY) {
  const r = p.row;
  return [['row:' + r.id, pxd(p), DD.x0], [DD, r.y, toY]];
}
const DLx = Math.min(...Object.values(PIN).filter(p => p.zone === 'door').map(p => p.x)) - 14;
const DL = { id: 'DL', v: 1, x0: DLx - 5, x1: DLx + 5, y0: Math.min(...brow.map(r => r.y)), y1: Math.max(...brow.map(r => r.y)), name: 'bó dây trái trên cánh' };
const ROUTE = [];
WIRES.forEach(w => {
  const A = attach(w.a), B = attach(w.b);
  const rt = { w, A, B, plate: [], door: [], od: null, field: null };
  if (w.kind === 'core' && w.b.startsWith('PEB:')) { rt.direct = 1; ROUTE.push(rt); return; }
  const pIn = (X1, X2) => { rt.plate = legs(X1, X2); };
  const dA = A.kind === 'D', dB = B.kind === 'D', oA = A.kind === 'OD', oB = B.kind === 'OD';
  if (A.kind === 'field' || B.kind === 'field') {
    const F = A.kind === 'field' ? B : A;            // đầu trong tủ (cầu đấu hàng 4, đầu dưới)
    rt.field = F.p || PIN[(A.kind === 'field' ? w.b : w.a)];
  } else if (dA && dB) {
    const pa = A.p, pb = B.p;
    if (pa.row === pb.row) rt.door = [['row:' + pa.row.id, pxd(pa), pxd(pb)]];
    else {
      const viaR = Math.abs(pxd(pa) - DD.x0) + Math.abs(pxd(pb) - DD.x0), viaL = Math.abs(pxd(pa) - DLx) + Math.abs(pxd(pb) - DLx);
      const V = viaL < viaR ? DL : DD, vx = V === DL ? DLx : DD.x0;
      rt.door = [['row:' + pa.row.id, pxd(pa), vx], [V, pa.row.y, pb.row.y], ['row:' + pb.row.id, vx, pxd(pb)]];
    }
  } else if (dA || dB) {
    const D = dA ? A : B, O = dA ? B : A;
    rt.door = doorLegs(D.p, hy0);
    rt.plate = legs(O, attach('__exit'));
    rt.harness = 1;
    if (dA) { rt.flip = 1; }
  } else if (oA || oB) {
    const O = oA ? B : A;
    rt.plate = legs(O, { kind: 'V', d: DU.VL, y: yExitOD });
    rt.od = (oA ? A : B).p;
    if (oA) rt.flip = 1;
  } else rt.plate = legs(A, B);
  ROUTE.push(rt);
});

/* ---------- làn trong máng ---------- */
const LANES = {};          // máng → Map(route index → toạ độ làn)
const occ = {};
ROUTE.forEach((rt, i) => [...rt.plate, ...rt.door].forEach(([d, a, b]) => {
  const k = typeof d === 'string' ? d : d.id;
  (occ[k] = occ[k] || []).push({ i, lo: Math.min(a, b), hi: Math.max(a, b) });
}));
const ductBox = k => k.startsWith('row:') ? (() => { const r = brow.find(z => 'row:' + z.id === k); return { v: 0, y0: r.y - 7, y1: r.y + 7 }; })() : k === 'DD' ? DD : k === 'DL' ? DL : DU[k];
const FILL = [];
Object.entries(occ).forEach(([k, list]) => {
  list.sort((a, b) => a.lo - b.lo || b.hi - a.hi);
  const lanesEnd = [];
  const lane = {};
  list.forEach(s => {
    let j = lanesEnd.findIndex(e => e < s.lo - 0.01);
    if (j < 0) { j = lanesEnd.length; lanesEnd.push(s.hi); } else lanesEnd[j] = s.hi;
    lane[s.i] = j;
  });
  const n = lanesEnd.length, box = ductBox(k), pad = k.startsWith('row:') ? 1 : 3;
  const span = box.v ? box.x1 - box.x0 : box.y1 - box.y0;
  const st = (span - 2 * pad) / Math.max(n, 1);
  const pos = {};
  Object.entries(lane).forEach(([i, j]) => { pos[i] = (box.v ? box.x0 : box.y0) + pad + (j + 0.5) * st; });
  LANES[k] = pos;
  /* độ đầy: số dây tối đa cùng đi qua 1 điểm của máng */
  if (!k.startsWith('row:') && k !== 'DL') {
    const ev = [];
    list.forEach(s => { ev.push([s.lo, 1, s.i]); ev.push([s.hi, -1, s.i]); });
    ev.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let cur = new Set(), best = 0, bestA = 0;
    ev.forEach(([, t, i]) => { if (t > 0) cur.add(i); else cur.delete(i); if (cur.size >= best) { const a = [...cur].reduce((s, j) => s + (AREA[ROUTE[j].w.size] || 5.3), 0); if (cur.size > best || a > bestA) { best = cur.size; bestA = a; } } });
    const sec = k === 'DD' ? [25, 30] : k[0] === 'V' || k === 'H0' ? [40, 60] : [60, 60], area = sec[0] * sec[1];
    FILL.push({ k, name: (DU[k] || DD).name, n: best, area: bestA, pct: Math.round(100 * bestA / area), sec: sec.join(' × ') });
  }
});
const laneOf = (d, i) => LANES[typeof d === 'string' ? d : d.id][i];

/* toạ độ đường dây trên tấm gắn */
function platePts(rt, i) {
  const L = rt.plate;
  if (!L.length) return null;
  const pts = [];
  const endPt = (att, leg, isStart) => {
    const [d] = leg, ln = laneOf(d, i);
    if (att.kind === 'H') return [{ x: att.x, y: att.p.y }, { x: att.x, y: ln }];
    if (att.kind === 'V') return [{ x: att.x, y: att.y0 }, { x: ln, y: att.y0 }];
    return [];
  };
  const A = rt.flip ? rt.B : rt.A;
  const B = rt.harness ? { kind: 'X' } : rt.od ? { kind: 'XO' } : rt.flip ? rt.A : rt.B;
  pts.push(...endPt(A, L[0], true));
  for (let j = 0; j < L.length; j++) {
    const [d, , to] = L[j], ln = laneOf(d, i), isV = typeof d !== 'string' && d.v;
    const nx = L[j + 1];
    if (nx) {
      const ln2 = laneOf(nx[0], i);
      pts.push(isV ? { x: ln, y: ln2 } : { x: ln2, y: ln });
    }
  }
  const lastL = L[L.length - 1], lnL = laneOf(lastL[0], i), lastV = typeof lastL[0] !== 'string' && lastL[0].v;
  if (B.kind === 'X') { pts.push({ x: lnL, y: yExit }, { x: DU.VL.x0 - 6, y: yExit }); }
  else if (B.kind === 'XO') { pts.push({ x: lnL, y: yExitOD }, { x: DU.VL.x0 - 6, y: yExitOD }); }
  else if (B.kind === 'H') { pts.push({ x: B.x, y: lnL }, { x: B.x, y: B.p.y }); }
  else if (B.kind === 'V') { pts.push({ x: lnL, y: B.y0 }, { x: B.x, y: B.y0 }); }
  if (!lastV && pts.length >= 2 && B.kind === 'V') { /* đã xử lý */ }
  /* nối điểm đầu: nếu chặng đầu là máng đứng, đoạn ngang tới làn */
  return pts;
}
function doorPts(rt, i) {
  const L = rt.door;
  if (!L.length) return null;
  const pa = rt.A.kind === 'D' ? rt.A.p : rt.B.p, pts = [];
  if (rt.harness) {
    const r = pa.row, ly = laneOf('row:' + r.id, i), lx = laneOf(DD, i);
    pts.push(...startD(pa, ly), { x: lx, y: ly }, { x: lx, y: hy0 }, { x: DD.x1 + 4, y: hy0 });
    return pts;
  }
  const pb = rt.A.kind === 'D' ? rt.B.p : rt.A.p;
  if (L.length === 1) { const ly = laneOf(L[0][0], i); return [...startD(pa, ly), ...startD(pb, ly).reverse()]; }
  const ly1 = laneOf(L[0][0], i), lx = laneOf(L[1][0], i), ly2 = laneOf(L[2][0], i);
  return [...startD(pa, ly1), { x: lx, y: ly1 }, { x: lx, y: ly2 }, ...startD(pb, ly2).reverse()];
}
const plen = pts => pts ? pts.reduce((s, p, j) => j ? s + Math.abs(p.x - pts[j - 1].x) + Math.abs(p.y - pts[j - 1].y) : 0, 0) : 0;

/* ---------- tên đầu dây ---------- */
const nice = id => {
  if (id === '__exit') return 'bó dây cửa';
  if (id.startsWith('IN:')) return 'cáp nguồn ' + id.slice(3);
  if (id.startsWith('PEB:')) return 'thanh PE';
  if (id.startsWith('RAIL:')) return 'ray H' + id.slice(5);
  const p = PIN[id];
  if (p && p.strip) { const s = p.strip; return s.row === 3 && HUBSTRIP[s.net] ? `${s.strip}:${s.lab}` : `${s.strip}:${s.lab}`; }
  return id.replace(/@[tb]$/, '');
};
const where = id => {
  const z = zoneOf(id);
  if (z === 'door') return 'cánh trong';
  if (z === 'odoor') return 'cánh ngoài';
  if (z === 'field') return 'hiện trường';
  if (id.startsWith('IN:')) return 'cáp nguồn';
  if (id.startsWith('FAN:')) return 'quạt hông phải';
  if (id.startsWith('PEB:')) return 'đáy tủ';
  if (id.startsWith('RAIL:')) return 'ray';
  const p = PIN[id];
  return p ? 'H' + (p.ri + 1) : '';
};
const viaTxt = rt => {
  const segs = [];
  const add = s => { if (segs[segs.length - 1] !== s) segs.push(s); };
  const pl = rt.plate.map(([d]) => DSHORT[typeof d === 'string' ? d : d.id]);
  const dr = rt.door.filter(([d]) => typeof d !== 'string').length ? ['máng cửa'] : [];
  if (rt.harness) { (rt.flip ? [] : pl).forEach(add); if (!rt.flip) { add('bó cửa'); dr.forEach(add); } else { dr.forEach(add); add('bó cửa'); pl.slice().reverse().forEach(add); } }
  else if (rt.od) { pl.forEach(add); add('ống mềm cánh ngoài'); }
  else if (rt.door.length) { add('trên cánh'); dr.forEach(add); }
  else if (rt.field) add(rt.w.cab && /phao/.test(rt.w.cab) ? 'ốc siết đáy → MĐT → MN' + (P.ducts.length - 1) : rt.w.cab && /W[12]/.test(rt.w.cab) ? 'ốc siết đáy → MĐP → MN' + (rt.field.ri + 1) : 'ốc siết đáy');
  else pl.forEach(add);
  return segs.join(' → ');
};

/* ---------- vẽ ---------- */
const svP = $('rtPlate'), svD = $('rtDoor'), cap = $('rtCap');
const ALLW = [];            // mọi nét dây (cả 2 hình) theo chỉ số dây
const wcls = w => 'rw ' + w.t + (w.kind === 'core' ? ' core' : '') + (w.kind === 'cab' ? ' cab' : '');
const poly = pts => 'M' + pts.map(p => `${r1(p.x)} ${r1(p.y)}`).join(' L');
function pinLabel(g, p, txt, dir) {
  const up = dir === 'u', x = p.x + 1.3, y = up ? p.y - 3 : p.y + 3;
  return TX(g, x, y, txt, { class: 'rtl', transform: `rotate(${up ? -90 : 90} ${x} ${y})`, 'dominant-baseline': 'middle' });
}
function info(i) {
  const rt = ROUTE[i], w = rt.w, L = rt.len;
  const sz = w.kind === 'cab' ? w.cab : w.kind === 'core' ? 'lõi cáp nguồn ' + w.size + ' mm²' : w.t === 'com' ? 'cáp Xinje làm sẵn' : `VCm ${w.size} mm² ${w.col}`;
  return `Dây ${w.net} · ${sz} · ${nice(w.a)} (${where(w.a)}) → ${nice(w.b)} (${where(w.b)}) · đi: ${viaTxt(rt) || 'nối thẳng'}${L ? ' · dài cắt khoảng ' + L + ' mm' : ''}`;
}
function hl(set, txt) {
  [svP, svD].forEach(s => s.classList.toggle('focus', !!set));
  ALLW.forEach(o => o.el.classList.toggle('hl', !!set && set.has(o.i)));
  cap.textContent = txt || 'Bấm vào một dây hoặc một chân để xem dây đó đi đâu.';
}

function drawPlate() {
  const s = svP;
  s.innerHTML = '';
  const W = WB, H = HB + 20;
  s.setAttribute('viewBox', `-86 -18 ${W + 92} ${H + 30}`);
  RC(s, -86, -18, W + 92, H + 30, { class: 'rt-bg' });
  TX(s, 0, -6, `Tấm gắn thiết bị · đi dây trong máng · ${PLC ? 'bản PLC' : 'bản rơ le'} · vỏ ${HB} × ${WB} · đơn vị mm`, { class: 'rt-h' });
  RC(s, 0, 0, W, HB, { class: 'rt-body', rx: 6 });
  RC(s, X(0), Y(0), pw, ph, { class: 'rt-plate', rx: 3 });
  const gD = G(s), gR = G(s), gDev = G(s), gW = G(s), gP = G(s), gL = G(s);
  /* máng */
  Object.values(DU).forEach(d => {
    RC(gD, d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0, { class: 'rt-duct', rx: 1.5 });
  });
  /* ray */
  rows.forEach((r, ri) => {
    RC(gR, X(P.railX - 6), Y(r.y + r.h / 2) - 17.5, P.L + 12, 35, { class: 'rt-rail' });
    TX(gR, X(P.railX - 4), Y(r.y + r.h / 2) + 2, 'H' + (ri + 1), { class: 'rt-rn' });
  });
  /* thiết bị */
  Object.values(DEV).forEach(d => {
    if (LATER_IDS.has(d.id)) {
      RC(gDev, d.x, d.y, d.w, d.h, { class: 'rt-dev later', rx: 2 });
      TX(gDev, d.x + d.w / 2, d.y + d.h / 2 - 4, d.id, { class: 'rt-tag later', 'text-anchor': 'middle' });
      if (d.w > 20) TX(gDev, d.x + d.w / 2, d.y + d.h / 2 + 12, 'lắp sau', { class: 'rt-tag2 later', 'text-anchor': 'middle' });
      return;
    }
    RC(gDev, d.x, d.y, d.w, d.h, { class: 'rt-dev ' + d.key, rx: 2 });
    if (d.key === 'K') RC(gDev, d.x, d.y + 73.5, d.w, d.h - 73.5, { class: 'rt-ol', rx: 2 });
    const lab = d.key === 'UA' ? 'UA' : d.id;
    TX(gDev, d.x + d.w / 2, d.y + d.h / 2 + (d.key === 'K' ? -18 : 2), lab, { class: 'rt-tag', 'text-anchor': 'middle' });
    if (d.key === 'K') TX(gDev, d.x + d.w / 2, d.y + d.h / 2 + 22, 'OL' + d.id.slice(1), { class: 'rt-tag2', 'text-anchor': 'middle' });
  });
  /* chỗ chừa cầu đấu TA (trạm đo lắp sau) */
  if (LATER && GOF.TA) {
    const g = GOF.TA, w = g.n * 5.2;
    RC(gDev, g.x0, g.top, w, 50, { class: 'rt-dev later', rx: 2 });
    TX(gDev, g.x0 + w / 2, g.top + 22, 'TA · chừa chỗ', { class: 'rt-tag later', 'text-anchor': 'middle' });
    TX(gDev, g.x0 + w / 2, g.top + 36, 'trạm đo lắp sau', { class: 'rt-tag2 later', 'text-anchor': 'middle' });
  }
  /* dải cầu đấu */
  const byStrip = {};
  STRIP.forEach(t => {
    RC(gDev, t.x - 2.6, t.ytop, 5.2, 50, { class: 'rt-ts' + (t.pe ? ' pe' : '') + (t.big ? ' big' : '') });
    TX(gDev, t.x, t.ytop + 25, t.strip === 'PE' ? 'PE' : t.row === 4 ? t.lab : t.strip + ':' + t.lab, { class: 'rt-tn', transform: `rotate(-90 ${t.x} ${t.ytop + 25})`, 'text-anchor': 'middle', 'dominant-baseline': 'middle' });
    if (t.bridge) RC(gDev, t.x, t.ytop + 18, 5.2, 2.4, { class: 'rt-br' });
    (byStrip[t.strip] = byStrip[t.strip] || []).push(t);
  });

  /* thanh PE */
  RC(gDev, PEB.x, PEB.y - 6, PEB.w, PEB.h, { class: 'rt-peb', rx: 2 });
  TX(gDev, PEB.x + PEB.w / 2, PEB.y + 20, 'Thanh PE', { class: 'rt-tag2', 'text-anchor': 'middle' });
  /* ốc siết cáp */
  TX(gDev, 2, Y(ph) + 40, 'cáp nguồn vào 5×6 mm² (ốc siết M25) → MĐT', { class: 'rt-tag2' });
  /* dây */
  ROUTE.forEach((rt, i) => {
    const w = rt.w;
    let pts = null;
    if (rt.direct) {
      const b = PIN[w.b];
      pts = [{ x: X(70), y: Y(ph) + 30 }, { x: b.x, y: Y(ph) + 30 }, { x: b.x, y: b.y + 6 }];
    } else if (rt.field) {
      const p = rt.field;
      if (w.cab && /phao/.test(w.cab)) {
        pts = platePts({ plate: legs({ kind: 'V', d: DU.VL, y: DU.VL.y1 - 4, x: X(90), y0: Y(ph) + 18 }, attach(w.b)), A: { kind: 'V', d: DU.VL, x: X(90), y0: Y(ph) + 18 }, B: attach(w.b) }, i);
      } else pts = [{ x: p.x, y: p.y + 34 }, { x: p.x, y: Y(ph) + 14 }];
    } else pts = platePts(rt, i);
    rt.pts = pts;
    if (!pts) return;
    const el = mk('path', { d: poly(pts), class: wcls(w), stroke: STROKE[w.t] || '#888' }, gW);
    const hit = mk('path', { d: poly(pts), class: 'rt-hit' }, gW);
    ALLW.push({ el, i });
    hit.addEventListener('click', e => { e.stopPropagation(); hl(new Set([i]), info(i)); });
  });
  /* chân + nhãn */
  const ends = {};
  ROUTE.forEach((rt, i) => [rt.w.a, rt.w.b].forEach((id, k) => {
    const p = PIN[id];
    if (!p || p.zone === 'door' || p.zone === 'odoor') return;
    (ends[id] = ends[id] || []).push({ i, other: k ? rt.w.a : rt.w.b });
  }));
  Object.entries(ends).forEach(([id, list]) => {
    const p = PIN[id];
    mk('circle', { cx: p.x, cy: p.y, r: 1.6, class: 'rt-pin' }, gP);
    const w = ROUTE[list[0].i].w;
    const sz = w.kind === 'cab' ? '' : w.t === 'com' ? ' cáp' : ' ' + w.size;
    const dst = list.map(z => nice(z.other)).join(',');
    let txt = `${w.net}${sz}`;
    if (p.zone !== 'pe' && p.zone !== 'rail') txt += ' →' + (list.length > 1 ? list.length + ' dây' : dst);
    if (w.kind === 'cab') txt = `${w.net} →${list.length > 1 ? list.length + ' dây' : nice(list[0].other)}`;
    if (p.zone === 'rail') { TX(gL, p.x - 3, p.y + 9, 'PE', { class: 'rtl' }); return; }
    if (p.port) { TX(gL, p.x + 4, p.y + 1.5, 'RS232 · cáp Xinje làm sẵn → màn', { class: 'rtl' }); return; }
    if (p.zone === 'pe') { pinLabel(gL, p, txt, 'u'); return; }
    const t = pinLabel(gL, p, txt, p.side === 't' ? 'u' : 'd');
    t.addEventListener('click', e => { e.stopPropagation(); hl(new Set(list.map(z => z.i)), `${nice(id)} · ${list.length} dây: ` + list.map(z => info(z.i)).join(' | ')); });
  });
  /* cáp ra motor: ghi dưới hàng 4 */
  MOTN.forEach((n, k) => {
    const u = STRIP.find(t => t.id === `${strip4}:U${n}`);
    TX(gL, u.x + 7.8, Y(ph) + 18, 'M' + n, { class: 'rt-tag2', 'text-anchor': 'middle' });
  });
  TX(gL, X(P.railX + (PLC ? 150 : 260)), Y(ph) + 40, PLC ? 'Cáp motor CVV 4×2,5 thẳng xuống ốc siết đáy · cáp phao lên MĐT · 2 cáp AT-01 lên MĐP' : 'Cáp motor CVV 4×1,5 đi thẳng xuống ốc siết đáy · cáp phao 3×0,75 lên MĐT', { class: 'rt-tag2' });
  /* tên máng (trên cùng, có viền nền) */
  Object.values(DU).forEach(d => TX(gL, d.v ? (d.x0 + d.x1) / 2 : d.x1 - 3, d.v ? d.y0 + 6 : d.y0 + 5, DSHORT[d.id], { class: 'rt-dn', 'text-anchor': d.v ? 'middle' : 'end' }));
  /* bó dây sang cửa */
  mk('path', { d: `M${DU.VL.x0} ${yExit} L${-30} ${yExit}`, class: 'rt-harn' }, gL);
  TX(gL, -32, yExit + 1.5, 'bó dây sang cánh trong', { class: 'rt-tag2', 'text-anchor': 'end' });
  mk('path', { d: `M${DU.VL.x0} ${yExitOD} L${-30} ${yExitOD}`, class: 'rt-harn od' }, gL);
  TX(gL, -32, yExitOD + 1.5, 'sang cánh ngoài (SB0)', { class: 'rt-tag2', 'text-anchor': 'end' });
  TX(gL, X(pw) - 2, yFan - 8, 'quạt hông phải', { class: 'rt-tag2', 'text-anchor': 'end' });
  s.addEventListener('click', () => hl(null));
}

function drawDoor() {
  const s = svD;
  s.innerHTML = '';
  /* chỉ vẽ tới hết phần có thiết bị; phần dưới cánh để trống */
  const yMax = Math.max(...Object.values(PIN).filter(p => p.zone === 'door').map(p => p.y), ...brow.map(r => r.y), hy0) + 70;
  const x0 = DX0 - 8, w = -DX0 + 16, h = Math.min(DR.hi + DY0 + 40, yMax);
  s.setAttribute('viewBox', `${x0} -18 ${w} ${h + 18}`);
  RC(s, x0, -18, w, h + 18, { class: 'rt-bg' });
  if (h < DR.hi + DY0) TX(s, DX0 + DR.wi / 2, h - 6, 'Phần dưới cánh trong không có thiết bị (không vẽ)', { class: 'rt-tag2', 'text-anchor': 'middle' });
  TX(s, DX0, -6, 'Mặt sau cánh trong (mở ra, nhìn từ phía sau) · bản lề bên phải hình · đơn vị mm', { class: 'rt-h' });
  RC(s, DX0, DY0, DR.wi, DR.hi, { class: 'rt-door', rx: 4 });
  const gD = G(s), gDev = G(s), gW = G(s), gL = G(s);
  RC(gD, DD.x0, DD.y0, DD.x1 - DD.x0, DD.y1 - DD.y0, { class: 'rt-duct', rx: 1.5 });
  TX(gD, ddx, DD.y0 - 4, 'máng cửa', { class: 'rt-dn', 'text-anchor': 'middle' });
  if (occ.DL) RC(gD, DL.x0, DL.y0 - 7, DL.x1 - DL.x0, DL.y1 - DL.y0 + 14, { class: 'rt-bund', rx: 5 });
  brow.forEach(r => {
    const xs = Object.values(PIN).filter(p => p.zone === 'door' && p.row === r).map(p => p.x);
    if (!xs.length) return;
    RC(gD, Math.min(...xs) - 6, r.y - 7, DD.x0 - Math.min(...xs) + 6, 14, { class: 'rt-bund', rx: 7 });
  });
  Object.values(DOOR).forEach(d => {
    if (d.kind === 'hmi') { RC(gDev, d.x, d.y, d.w, d.h, { class: 'rt-hmi', rx: 4 }); TX(gDev, d.x + d.w / 2, d.y + d.h / 2, 'Màn TG765 (mặt sau)', { class: 'rt-tag', 'text-anchor': 'middle' }); return; }
    if (d.kind === 'es') {
      RC(gDev, d.x - 34, d.y - 34, 68, 60, { class: 'rt-od', rx: 4 });
      TX(gDev, d.x, d.y - 38, 'cánh ngoài', { class: 'rt-tag2', 'text-anchor': 'middle' });
    }
    mk('circle', { cx: d.x, cy: d.y, r: d.r, class: 'rt-dd ' + d.kind + (d.g ? ' g' : '') }, gDev);
    if (d.side) TX(gDev, d.x + d.r + 3, d.y + 2, d.t, { class: 'rt-tag' });
    else TX(gDev, d.x, d.kind === 'sel' ? d.y + d.r + 7 : d.y - d.r - 3, d.t, { class: 'rt-tag', 'text-anchor': 'middle' });
  });
  /* bó dây sang tủ */
  mk('path', { d: `M${DD.x1} ${hy0} C${-30} ${hy0} ${-20} ${hy0 + 40} ${0} ${hy0 + 40}`, class: 'rt-harn' }, gDev);
  TX(gDev, -4, hy0 - 6, 'bó dây sang tủ (ống ruột gà)', { class: 'rt-tag2', 'text-anchor': 'end' });
  ROUTE.forEach((rt, i) => {
    let pts = doorPts(rt, i);
    if (!pts && rt.od) { const p = rt.od; pts = [{ x: p.x, y: p.y }, { x: p.x, y: p.y + 10 }, { x: -20, y: p.y + 10 }]; }
    rt.dpts = pts;
    if (!pts) return;
    const el = mk('path', { d: poly(pts), class: wcls(rt.w), stroke: STROKE[rt.w.t] || '#888' }, gW);
    const hit = mk('path', { d: poly(pts), class: 'rt-hit' }, gW);
    ALLW.push({ el, i });
    hit.addEventListener('click', e => { e.stopPropagation(); hl(new Set([i]), info(i)); });
  });
  const ends = {};
  ROUTE.forEach((rt, i) => [rt.w.a, rt.w.b].forEach((id, k) => {
    const p = PIN[id];
    if (!p || (p.zone !== 'door' && p.zone !== 'odoor')) return;
    (ends[id] = ends[id] || []).push({ i, other: k ? rt.w.a : rt.w.b });
  }));
  Object.entries(ends).forEach(([id, list]) => {
    const p = PIN[id];
    mk('circle', { cx: p.x, cy: p.y, r: 1.6, class: 'rt-pin' }, gL);
    const w = ROUTE[list[0].i].w;
    const txt = `${w.net} ${w.t === 'com' ? 'cáp' : w.size} →${list.length > 1 ? list.length + ' dây' : nice(list[0].other)}`;
    const t = p.hlab ? TX(gL, pxd(p) - 1.5, p.y - (p.dog < -27 ? -4.5 : 1.5), txt, { class: 'rtl', 'text-anchor': 'end' }) : pinLabel(gL, p, txt, p.side === 't' ? 'u' : 'd');
    t.addEventListener('click', e => { e.stopPropagation(); hl(new Set(list.map(z => z.i)), `${nice(id)} · ${list.length} dây: ` + list.map(z => info(z.i)).join(' | ')); });
  });
  s.addEventListener('click', () => hl(null));
}

/* ---------- bảng ---------- */
const sortNet = (a, b) => String(a).localeCompare(String(b), 'vi', { numeric: true });
function tables() {
  ROUTE.forEach(rt => {
    const L = plen(rt.pts) + plen(rt.dpts) + (rt.harness ? 420 : 0) + (rt.od ? 380 : 0);
    rt.len = rt.w.kind === 'cab' ? null : Math.ceil((L + 150) / 50) * 50;
  });
  const rowsW = ROUTE.filter(rt => rt.w.kind !== 'cab').map((rt, k) => ({
    net: rt.w.net, size: rt.w.kind === 'core' ? `lõi cáp ${rt.w.size} mm²` : rt.w.t === 'com' ? 'cáp Xinje làm sẵn' : `${rt.w.size} mm² ${rt.w.col}`,
    a: nice(rt.w.a), wa: where(rt.w.a), b: nice(rt.w.b), wb: where(rt.w.b), via: viaTxt(rt) || 'nối thẳng', len: rt.len, i: ROUTE.indexOf(rt)
  })).sort((p, q) => sortNet(p.net, q.net));
  $('rtT').innerHTML = rowsW.map((r, k) => `<tr data-i="${r.i}"><td>${k + 1}</td><td><b>${esc(r.net)}</b></td><td>${esc(r.size)}</td><td>${esc(r.a)} <span class="mute">${esc(r.wa)}</span></td><td>${esc(r.b)} <span class="mute">${esc(r.wb)}</span></td><td>${esc(r.via)}</td><td class="num">${r.len || ''}</td></tr>`).join('');
  $('rtT').onclick = e => { const tr = e.target.closest('tr[data-i]'); if (!tr) return; const i = +tr.dataset.i; hl(new Set([i]), info(i)); $('rtFig').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  /* tổng chiều dài theo loại dây */
  const sum = {};
  ROUTE.forEach(rt => { if (rt.w.kind === 'w' && rt.w.t !== 'com') { const k = `${rt.w.size} mm² ${rt.w.col}`; sum[k] = (sum[k] || 0) + rt.len; } });
  $('rtSum').innerHTML = Object.entries(sum).sort().map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${(v / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</td></tr>`).join('');
  /* cầu đấu hàng 3 */
  const tsRows = STRIP.filter(t => t.row === 3).map(t => {
    const top = ROUTE.filter(rt => [rt.w.a, rt.w.b].some(id => id === t.id + '@t' || (id === t.id && !id.includes('@')))).map(rt => nice(rt.w.a === t.id + '@t' || rt.w.a === t.id ? rt.w.b : rt.w.a));
    const bot = ROUTE.filter(rt => [rt.w.a, rt.w.b].includes(t.id + '@b')).map(rt => nice(rt.w.a === t.id + '@b' ? rt.w.b : rt.w.a));
    const net = t.net || (WIRES.find(w => w.a === t.id || w.b === t.id || w.a === t.id + '@b' || w.b === t.id + '@b') || {}).net || '';
    return `<tr><td><b>${esc(t.strip === 'PE' ? 'PE' : t.strip + ':' + t.lab)}</b></td><td>${esc(t.pe ? 'PE (bắt ray)' : net)}</td><td>${t.bridge ? 'có, sang cầu đấu kế' : ''}</td><td>${esc(top.join(', ') || '–')}</td><td>${esc(bot.join(', ') || '–')}</td></tr>`;
  });
  $('rtTS').innerHTML = tsRows.join('');
  $('rtFill').innerHTML = FILL.sort((a, b) => b.pct - a.pct).map(f => `<tr><td>${esc(f.name)}</td><td>${f.sec}</td><td class="num">${f.n}</td><td class="num">${Math.round(f.area)}</td><td class="num ${f.pct > 50 ? 'bad' : ''}">${f.pct} %</td></tr>`).join('');
  const n3 = STRIP.filter(t => t.row === 3).length;
  const per = PLC ? ['TB', 'TN', 'PE', 'TC', 'TF', 'TA'].map(st => { const n = STRIP.filter(t => t.strip === st).length; return n ? `${st} ${n}` : ''; }).filter(Boolean).join(', ') : '';
  $('rtCount').textContent = PLC
    ? `${rowsW.length} sợi dây trong tủ; cầu đấu phân phối, phao, trạm đo dùng ${n3} cái (${per}), cầu đấu ra motor TM dùng ${STRIP.filter(t => t.row === 4).length} cái.`
    : `${rowsW.length} sợi dây trong tủ; dải cầu đấu hàng 3 dùng ${n3} cái (${STRIP.filter(t => t.row === 3 && t.pe).length} PE), hàng 4 dùng ${STRIP.filter(t => t.row === 4).length} cái.`;
  window.ROUTING = { rows: rowsW, fill: FILL, strip3: STRIP.filter(t => t.row === 3).map(t => ({ id: t.id, strip: t.strip, lab: t.lab, net: t.net, bridge: !!t.bridge, pe: !!t.pe })), sum, hubs: HUBS.map(h => ({ net: h.net, strip: h.strip, n: h.n, terms: h.terms.map(t => t.lab) })),
    geo: PLC ? Object.fromEntries(Object.entries(GOF).map(([k, g]) => [k, { used: g.k, room: g.n, lab: g.lab }])) : null, tm: { used: G4.k, room: G4.n } };
  WIRING.sync(rowsW);
}

let zoom = 2;
function applyZoom() {
  [svP, svD].forEach(sv => { const w = +sv.getAttribute('viewBox').split(' ')[2]; sv.style.width = zoom === 'fit' ? '100%' : Math.round(w * zoom) + 'px'; });
  document.querySelectorAll('#rtZoom button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.z === String(zoom))));
}
$('rtZoom').addEventListener('click', e => { const b = e.target.closest('button[data-z]'); if (!b) return; zoom = b.dataset.z === 'fit' ? 'fit' : +b.dataset.z; applyZoom(); });
drawPlate(); drawDoor(); tables(); hl(null); applyZoom();
})();
