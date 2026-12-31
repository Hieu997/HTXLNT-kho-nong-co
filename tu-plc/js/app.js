/* trạm đo AT-01 lắp sau (TU.LATER.at01, tu-data.js) */
const LATER_AT = !!(window.TU && TU.LATER && TU.LATER.at01);
{
const NS = 'http://www.w3.org/2000/svg';
const $ = id => document.getElementById(id);
const mk = (t, a, p, x) => {
  const e = document.createElementNS(NS, t);
  if (a) for (const k in a) e.setAttribute(k, a[k]);
  if (x != null) e.textContent = x;
  if (p) p.appendChild(e);
  return e;
};
const R = (p, x, y, w, h, a) => mk('rect', Object.assign({ x, y, width: w, height: h }, a || {}), p);
const TX = (p, x, y, s, a) => mk('text', Object.assign({ x, y }, a || {}), p, s);
const G = (p, cls) => mk('g', cls ? { class: cls } : {}, p);
const LN = (p, x1, y1, x2, y2, cls) => mk('line', { x1, y1, x2, y2, class: cls }, p);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const p2 = n => String(n).padStart(2, '0');
const hms = s => { s = ((Math.floor(s) % 86400) + 86400) % 86400; return p2(Math.floor(s / 3600)) + ':' + p2(Math.floor(s % 3600 / 60)) + ':' + p2(s % 60); };
const hm = s => hms(s).slice(0, 5);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- motor và địa chỉ PLC (Xinje đánh số bát phân: X0–X7, X10–X17 …) ---------- */
const oct = (p, n) => p + n.toString(8);
const MOT = [
  { id: 'P1', name: 'Bơm hố gom', sh: 'P1', kw: '0,75 kW', how: 'Phao LS1 (X0)' },
  { id: 'P2A', name: 'Bơm điều hòa A', sh: '2A', kw: '0,75 kW', how: 'Phao LS2, luân phiên với B' },
  { id: 'P2B', name: 'Bơm điều hòa B', sh: '2B', kw: '0,75 kW', how: 'Phao LS2, luân phiên với A' },
  { id: 'P3', name: 'Bơm bùn', sh: 'P3', kw: '0,75 kW', how: 'Lịch trên màn hình' },
  { id: 'B1', name: 'Máy thổi khí 1', sh: 'B1', kw: '2,2 kW', how: 'Luân phiên với máy 2' },
  { id: 'B2', name: 'Máy thổi khí 2', sh: 'B2', kw: '2,2 kW', how: 'Luân phiên với máy 1' },
  { id: 'D1', name: 'Định lượng 1', sh: 'D1', kw: '0,37 kW', how: 'Hóa chất 1 vào bể anoxic, chạy theo bơm điều hòa' },
  { id: 'D2', name: 'Định lượng 2', sh: 'D2', kw: '0,37 kW', how: 'Hóa chất 2 vào bể khử trùng, chạy theo bơm điều hòa' },
  { id: 'MX', name: 'Khuấy hóa chất', sh: 'MX', kw: '0,37 kW', how: 'Lịch khuấy trên màn hình' },
  { id: 'P4A', name: 'Bơm cột lọc A', sh: '4A', kw: '0,75 kW', how: 'Phao LS3, chạy song song với B', wp: '20', xa: 'X26', xf: 'X30' },
  { id: 'P4B', name: 'Bơm cột lọc B', sh: '4B', kw: '0,75 kW', how: 'Phao LS3, chạy song song với A', wp: '21', xa: 'X27', xf: 'X31' }
];
/* wp: đầu số dây (n0, n1, n2, n3, n9, nU …); motor 10, 11 dùng 20x, 21x để khỏi trùng dây 101–103 của đèn pha.
   tf, mf: timer, bit lỗi không hút · tw, mw: timer, bit lỗi contactor dính */
MOT.forEach((m, i) => { m.n = i + 1; m.wp = m.wp || String(m.n); m.xa = m.xa || oct('X', 4 + i); m.xf = m.xf || oct('X', 13 + i); m.y = oct('Y', i);
  m.mf = 'M' + m.n; m.tf = 'T' + (10 + m.n); m.mw = 'M' + (60 + m.n); m.tw = 'T' + (30 + m.n); });
const byId = id => MOT.find(m => m.id === id);
/* ngõ vào dùng */
const IN = [
  { a: 'X0', dev: 'Phao LS1 (hố gom)', via: 'TF:1-2', w: 'X0', f: () => S.ls1, txt: 'Nước hố gom cao' },
  { a: 'X1', dev: 'Phao LS2 (bể điều hòa)', via: 'TF:3-4', w: 'X1', f: () => S.ls2, txt: 'Nước bể điều hòa cao' },
  { a: 'X2', dev: 'Rơ le bảo vệ pha KP', via: '21-24', w: 'X2', f: () => phOK(), txt: 'Pha tốt' },
  { a: 'X3', dev: 'Nút dừng khẩn SB0', via: '13-14', w: 'X3', f: () => S.estop, txt: 'Đang nhấn dừng khẩn' },
  { a: 'X32', dev: 'Phao LS3 (bể khử trùng)', via: 'TF:5-6', w: 'X32', f: () => S.ls3, txt: 'Nước bể khử trùng cao' },
  ...MOT.map(m => ({ a: m.xa, dev: `Công tắc SA${m.n} · ${m.name}`, via: '13-14', w: m.xa, f: () => S.sel[m.id] === 'auto', txt: 'Ở vị trí Tự động', m, g: 'a' })),
  ...MOT.map(m => ({ a: m.xf, dev: `Contactor K${m.n} · ${m.name}`, via: '43-44', w: m.xf, f: () => S.K[m.id], txt: 'Contactor đã hút', m, g: 'k' }))
];
const addrN = a => parseInt(a.slice(1), 8);
const OUT = MOT.map(m => ({ a: m.y, dev: `K${m.n} · ${m.name}`, w: m.wp + '0', m }));
const XALL = Array.from({ length: 28 }, (_, i) => oct('X', i));
const YALL = Array.from({ length: 20 }, (_, i) => oct('Y', i));
const now0 = new Date();
const tod0 = now0.getHours() * 3600 + now0.getMinutes() * 60 + now0.getSeconds();

/* lịch bơm bùn 20 lần: lần 1 08:00 và lần 2 16:00 đang bật, lần 3–20 tắt (mặc định 0:00 … 17:00) */
const P3DEF = Array.from({ length: 20 }, (_, i) => ({ on: i < 2, h: i < 2 ? [8, 16][i] : i - 2, m: 0, d: 20 }));
const P3H = P3DEF.map(x => x.h);
const initPlc = () => ({
  F: {}, ft: {}, W: {}, wt: {}, R: {}, M20: false, M21: false, t0: 0, t1: 0, c2: 0, c3: 0, M52: false, M53: false, M54: false, M55: false, M56: false, M57: false, M58: false, M59: false, hr: {}, starts: {}, prevFb: {}, log: [], seen: {},
  set: { alt1: 20, alt2: 120, p1max: 60, p4max: 60, dhmax: 240, nghi: 1440,
    p3: P3DEF.map(x => ({ ...x })), clk: null,
    mx: { h: 6, m: 0, every: 3, n: 6, d: 15 } }
});
const init = () => {
  const o = { t: 0, clk: 0, speed: 60, cb: true, lossL3: false, seqBad: false, estop: false, qin: 3,
    hg: 62, dh: 74, sb: 35, kt: 70, ls1: false, ls2: true, ls3: false, f5ok: true, f6ok: true, tTu: 32, comm: true, stuck1: false, stuck3: false,
    sel: {}, ol: {}, coil: {}, weld: {}, K: {}, Y: {}, X: {}, plc: initPlc() };
  MOT.forEach(m => { o.ol[m.id] = false; o.coil[m.id] = false; o.weld[m.id] = false; o.K[m.id] = false; o.Y[m.id] = false; o.sel[m.id] = 'auto';
    o.plc.F[m.id] = false; o.plc.ft[m.id] = 0; o.plc.W[m.id] = false; o.plc.wt[m.id] = 0; o.plc.hr[m.id] = [310, 296, 288, 41, 1520, 1498, 212, 209, 96, 150, 147][m.n - 1]; o.plc.starts[m.id] = 0; });
  return o;
};
let S = init();
const tod = () => (((tod0 + S.t + S.clk) % 86400) + 86400) % 86400;
/* đồng hồ PLC (mô phỏng): TRD đọc ra [năm, tháng, ngày, giờ, phút, giây, thứ], TWR ghi vào */
const day0 = new Date(now0.getFullYear(), now0.getMonth(), now0.getDate()).getTime();
const clockArr = () => { const d = new Date(day0 + (tod0 + S.t + S.clk) * 1000); return [d.getFullYear() % 100, d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getDay()]; };
const CLKLIM = [[0, 99], [1, 12], [1, 31], [0, 23], [0, 59], [0, 59], [0, 6]];
const clkBad = v => !Array.isArray(v) || v.some((x, i) => !(Number.isInteger(x) && x >= CLKLIM[i][0] && x <= CLKLIM[i][1]));
function clockGet() {
  if (!Array.isArray(S.plc.set.clk)) S.plc.set.clk = clockArr();
  if (vReady() && plcOn()) vPress('M103');
}
function clockSet() {
  if (!vReady() || !plcOn()) return false;
  vPress('M102'); return !V.bit('M105');                          /* M105 bật: ô nhập sai, không ghi */
}
const phOK = () => S.cb && !S.lossL3 && !S.seqBad;
const ctrl = () => phOK() && !S.estop;
const plcOn = () => S.cb && S.f5ok;
/* thermostat TH1 (KTS 011, tiếp điểm thường hở): nóng tới 35 °C thì đóng, cấp 220V cho quạt; nguội khoảng 28 °C mới mở lại (độ trễ ~7 K) */
const TH_ON = 35, TH_OFF = 28;
let thClosed = false;
const thermo = () => { if (S.tTu >= TH_ON) thClosed = true; else if (S.tTu <= TH_OFF) thClosed = false; return thClosed; };
const fanOn = () => S.cb && thermo();       // quạt có cầu chì riêng F7 (dây 107)
const SM_thermo = () => thermo();
const f6On = () => S.cb && S.f6ok;          // dây 106: nguồn 220V sang tủ đo AT-01

/* ---------- lịch chạy cài trên màn hình ---------- */
const schP3 = () => S.plc.set.p3.filter(s => s.on).map(s => { const a = s.h * 3600 + s.m * 60; return [a, a + s.d * 60]; });
const schMX = () => {
  const c = S.plc.set.mx, out = [];
  for (let i = 0; i < c.n; i++) { const a = (c.h + i * c.every) * 3600 + c.m * 60; if (i * c.every < 24) out.push([a % 86400, a % 86400 + c.d * 60]); }
  return out;
};

/* ---------- nhật ký sự kiện của trang mô phỏng ---------- */
const logEv = (key, msg, on) => {
  const P = S.plc;
  if (on && !P.seen[key]) { P.seen[key] = true; P.log.unshift({ t: tod(), msg, kind: 'on' }); }
  if (!on && P.seen[key]) { P.seen[key] = false; P.log.unshift({ t: tod(), msg: msg + ' · đã hết', kind: 'off' }); }
  if (P.log.length > 40) P.log.length = 40;
};
function logAll() {
  const P = S.plc, X = S.X;
  MOT.forEach(m => {
    logEv('F' + m.id, `${m.name}: có lệnh chạy nhưng K${m.n} không hút (kiểm tra OL${m.n}, cuộn K${m.n})`, P.F[m.id]);
    logEv('W' + m.id, `${m.name}: không có lệnh mà K${m.n} vẫn hút (contactor dính hoặc ngõ ra ${m.y} dính)`, P.W[m.id]);
  });
  logEv('M57', 'Nhiều motor cùng không hút: kiểm tra cầu chì F8, F4 (M57)', P.M57);
  logEv('PH', 'Mất pha hoặc sai thứ tự pha (M50)', P.M50);
  logEv('ES', 'Đang nhấn dừng khẩn SB0 (X3)', X.X3);
  logEv('M54', 'Đã nhả dừng khẩn, chờ bấm Reset để chạy lại (M54)', P.M54 && !X.X3);
  logEv('M52', `Bơm hố gom chạy liên tục quá ${P.set.p1max} phút (kiểm tra phao LS1, bơm)`, P.M52);
  logEv('M53', `Bể khử trùng ở mức cao liên tục quá ${P.set.p4max} phút (kiểm tra bơm cột lọc, cột lọc tắc, phao LS3)`, P.M53);
  logEv('M55', `Bể điều hòa ở mức cao liên tục quá ${P.set.dhmax} phút (kiểm tra 2 bơm điều hòa, phao LS2)`, P.M55);
  logEv('M56', 'Có bơm quá 24 giờ chưa chạy (kiểm tra phao)', P.M56);
  logEv('M58', 'PLC hết pin hoặc đồng hồ sai (M58)', P.M58);
  logEv('M59', 'Máy thổi khí ngừng quá 30 phút (kiểm tra công tắc SA5, SA6)', P.M59);
}

/* ---------- PLC ảo: chạy đúng danh sách lệnh trong chuong-trinh-XD3-48R-E.txt ----------
   Ánh xạ: ngõ vào X từ thiết bị trên trang → PLC ảo; Y → lệnh contactor;
   ô cài đặt trên màn (S.plc.set) ↔ HD, HM; nút màn: Reset M100, Lấy giờ M103, Ghi giờ M102 (ô giờ D60–D66). */
let V = null, vSync = null;
const SETMAP = () => {
  const st = S.plc.set, L = [
    ['HD0', () => st.alt1, v => { st.alt1 = v; }], ['HD1', () => st.alt2, v => { st.alt2 = v; }],
    ['HD2', () => st.p1max, v => { st.p1max = v; }], ['HD3', () => st.p4max, v => { st.p4max = v; }],
    ['HD4', () => st.dhmax, v => { st.dhmax = v; }], ['HD5', () => st.nghi, v => { st.nghi = v; }],
    ['HD20', () => st.mx.h, v => { st.mx.h = v; }], ['HD21', () => st.mx.m, v => { st.mx.m = v; }],
    ['HD22', () => st.mx.every, v => { st.mx.every = v; }], ['HD23', () => st.mx.n, v => { st.mx.n = v; }], ['HD24', () => st.mx.d, v => { st.mx.d = v; }]
  ];
  st.p3.forEach((x, i) => {
    L.push(['HM' + (20 + i), () => (x.on ? 1 : 0), v => { x.on = !!v; }]);
    L.push(['HD' + (200 + 3 * i), () => x.h, v => { x.h = v; }], ['HD' + (201 + 3 * i), () => x.m, v => { x.m = v; }], ['HD' + (202 + 3 * i), () => x.d, v => { x.d = v; }]);
  });
  if (Array.isArray(st.clk)) st.clk.forEach((_, i) => L.push(['D' + (60 + i), () => st.clk[i], v => { st.clk[i] = v; }]));
  return L;
};
function clkWrite(v) {
  const target = new Date(2000 + v[0], v[1] - 1, v[2], v[3], v[4], v[5]).getTime();
  S.clk = Math.round((target - day0) / 1000 - tod0 - S.t);
  const p = x => String(x).padStart(2, '0');
  S.plc.log.unshift({ t: tod(), msg: `Chỉnh giờ PLC (TWR D60): ${p(v[3])}:${p(v[4])}:${p(v[5])} ngày ${p(v[2])}/${p(v[1])}/${p(v[0])}`, kind: 'rst' });
}
function vNew() {
  if (!window.VPLC || !window.PROGRAM) return null;
  V = VPLC.create(PROGRAM.text, { clock: clockArr, clockWrite: clkWrite });
  /* giờ chạy, số lần chạy đã có (HD giữ khi mất điện): lấy theo số mẫu của mô phỏng */
  MOT.forEach((m, i) => { V.put('HD' + (100 + 2 * i), Math.floor(S.plc.hr[m.id])); V.put('HD' + (130 + i), S.plc.starts[m.id]); });
  vSync = null;
  return V;
}
const vReady = () => V || vNew();
/* đưa ô cài đặt đã sửa trên màn vào PLC ảo (chỉ ô nào đổi so với lần đọc trước) */
function vPush() {
  const L = SETMAP();
  L.forEach(([a, g]) => { const v = g(); if (!vSync || vSync[a] !== v) V.put(a, v); });
}
function vPull() {
  const L = SETMAP(); vSync = {};
  L.forEach(([a, , s]) => { const v = V.get(a).val; s(a.startsWith('HM') ? !!v : v); vSync[a] = v; });
}
function vMap() {
  const P = S.plc, b = a => !!V.bit(a), w = a => V.word(a);
  MOT.forEach((m, i) => {
    S.Y[m.id] = b(m.y);
    P.F[m.id] = b(m.mf); P.W[m.id] = b(m.mw);
    P.ft[m.id] = V.word(m.tf) / 10; P.wt[m.id] = V.word(m.tw) / 10;
    P.hr[m.id] = w('HD' + (100 + 2 * i)) + w('HD' + (101 + 2 * i)) / 60; P.starts[m.id] = w('HD' + (130 + i));
  });
  P.M0 = b('M0'); P.M20 = b('M20'); P.M21 = b('M21'); P.M30 = b('M30'); P.M31 = b('M31');
  ['M50', 'M52', 'M53', 'M54', 'M55', 'M56', 'M57', 'M58', 'M59'].forEach(a => { P[a] = b(a); });
  P.R = { P2A: b('M40'), P2B: b('M41'), B1: b('M42'), B2: b('M43') };
  P.t0 = w('HD30') * 60; P.t1 = w('HD31') * 60; P.c2 = w('C2') * 60; P.c3 = w('C3') * 60;
}
function ilScan(dt) {
  const P = S.plc, X = S.X;
  if (!plcOn()) {
    if (V.scans) V.powerOff();
    Object.keys(X).forEach(k => { X[k] = false; });
    MOT.forEach(m => { S.Y[m.id] = false; P.F[m.id] = false; P.ft[m.id] = 0; P.W[m.id] = false; P.wt[m.id] = 0; });
    ['M0', 'M30', 'M31', 'M50', 'M52', 'M53', 'M54', 'M55', 'M56', 'M57', 'M58', 'M59'].forEach(a => { P[a] = false; }); P.c2 = 0; P.c3 = 0; P.seen = {};
    return;
  }
  IN.forEach(i => { X[i.a] = !!i.f(); V.put(i.a, X[i.a]); });
  vPush();
  V.scan(dt * 1000);
  vPull(); vMap(); logAll();
}
/* bấm nút trên màn: bật bit 1 vòng quét rồi nhả (như nút nhấn nhả của TouchWin) */
function vPress(bit) { if (!plcOn()) return; V.put(bit, 1); vPush(); V.scan(0); V.put(bit, 0); V.scan(0); vPull(); vMap(); }
function resetFaults() {
  if (!plcOn() || !S.comm) return;
  vReady(); vPress('M100'); S.plc.log.unshift({ t: tod(), msg: 'Bấm Reset trên màn hình (M100 → xung M101)', kind: 'rst' });
}
/* ---------- phần cứng: tiếp điểm, contactor ---------- */
function step(dt) {
  S.t += dt;
  if (S.stuck1 || S.hg >= 80) S.ls1 = true; else if (S.hg <= 25) S.ls1 = false;
  if (S.dh >= 70) S.ls2 = true; else if (S.dh <= 30) S.ls2 = false;
  if (S.stuck3 || S.kt >= 80) S.ls3 = true; else if (S.kt <= 25) S.ls3 = false;
  if (vReady()) ilScan(dt);
  const c = ctrl(), K = S.K;
  const want = id => S.weld[id] || (c && !S.ol[id] && !S.coil[id] && ((S.sel[id] === 'auto' && S.Y[id] && plcOn()) || S.sel[id] === 'tay'));
  K.P1 = want('P1'); K.P3 = want('P3'); K.MX = want('MX'); K.D1 = want('D1'); K.D2 = want('D2'); K.P4A = want('P4A'); K.P4B = want('P4B');
  for (let i = 0; i < 2; i++) {
    K.P2A = want('P2A') && (S.weld.P2A || !K.P2B); K.P2B = want('P2B') && (S.weld.P2B || !K.P2A);
    K.B1 = want('B1') && (S.weld.B1 || !K.B2); K.B2 = want('B2') && (S.weld.B2 || !K.B1);
  }
  const h = dt / 3600;
  S.hg = clamp(S.hg + (S.qin - (K.P1 ? 8 : 0)) * h / 2 * 100, 0, 100);
  S.dh = clamp(S.dh + ((K.P1 ? 8 : 0) - (K.P2A || K.P2B ? 6 : 0)) * h / 15 * 100, 0, 100);
  S.sb = clamp(S.sb + (K.P3 ? 3 : 0) * h / 8 * 100 - 1.2 * h, 0, 100);
  /* bể khử trùng 3 m³: nước qua bể anoxic, bể aerotank, bể lắng chảy tràn sang khi bơm điều hòa chạy; mỗi bơm cột lọc 6 m³/h, 2 bơm chạy song song */
  S.kt = clamp(S.kt + ((K.P2A || K.P2B ? 6 : 0) - (K.P4A ? 6 : 0) - (K.P4B ? 6 : 0)) * h / 3 * 100, 0, 100);
}
function run(sec) { let r = sec; while (r > 0) { const d = Math.min(1, r); step(d); r -= d; } }

/* ---------- cửa tủ ---------- */
const dm = $('doorMotors');
dm.innerHTML = MOT.map(m => `<div class="mc">
  <div class="np">${m.name}</div>
  <div class="lamps"><span class="lamp g" id="lg-${m.id}" title="HG${m.n} – đèn chạy"></span><span class="lamp r" id="lr-${m.id}" title="HR${m.n} – đèn lỗi 220V"></span></div>
  <div class="sel3"><i class="knob" id="kn-${m.id}" data-p="auto" aria-hidden="true"></i>
    <div class="pos" role="radiogroup" aria-label="Công tắc SA${m.n} ${m.name}">
      <button type="button" data-id="${m.id}" data-p="auto" aria-pressed="true" title="Tự động">TĐ</button><button type="button" data-id="${m.id}" data-p="off" aria-pressed="false" title="Dừng">0</button><button type="button" data-id="${m.id}" data-p="tay" aria-pressed="false" title="Tay">Tay</button>
    </div></div>
  <div class="tag">SA${m.n} · K${m.n} · ${m.y}</div></div>`).join('');
dm.addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) S.sel[b.dataset.id] = b.dataset.p; });
$('estop').addEventListener('click', () => { S.estop = !S.estop; });

/* ---------- bảng mô phỏng ---------- */
$('olGrid').innerHTML = MOT.map(m => `<label class="sw warn"><input type="checkbox" data-ol="${m.id}"> OL${m.n} ${m.sh}</label>`).join('');
$('olGrid').addEventListener('change', e => { const id = e.target.dataset.ol; if (id) S.ol[id] = e.target.checked; });
$('swCb').addEventListener('change', e => { S.cb = e.target.checked; });
$('swL3').addEventListener('change', e => { S.lossL3 = e.target.checked; });
$('swSeq').addEventListener('change', e => { S.seqBad = e.target.checked; });
$('swF5').addEventListener('change', e => { S.f5ok = !e.target.checked; });
$('swCom').addEventListener('change', e => { S.comm = !e.target.checked; });
$('swF6').addEventListener('change', e => { S.f6ok = !e.target.checked; });
const tTuShow = () => {
  $('tTuTx').textContent = S.tTu + ' °C';
  const th = thermo(), hot = S.tTu >= 50;
  $('fanTx').textContent = !S.cb ? 'CB tổng cắt: quạt không có điện.' :
    (th ? `TH1 đóng (≥ ${TH_ON} °C hoặc chưa nguội xuống ${TH_OFF} °C): quạt chạy.` : `TH1 mở: quạt nghỉ (đóng lại khi tủ lên ${TH_ON} °C).`) +
    (hot ? ' Quá 50 °C là vượt giới hạn màn TG765: kiểm tra quạt, lọc gió, mái che.' : '');
  $('fanTx').classList.toggle('bad', hot);
};
$('tTu').addEventListener('input', e => { S.tTu = +e.target.value; tTuShow(); });
$('swStk').addEventListener('change', e => { S.stuck1 = e.target.checked; });
$('swStk3').addEventListener('change', e => { S.stuck3 = e.target.checked; });
$('fMot').innerHTML = MOT.map(m => `<option value="${m.id}">M${m.n} · ${m.name}</option>`).join('');
const fSync = () => { const id = $('fMot').value; $('fCoil').checked = S.coil[id]; $('fWeld').checked = S.weld[id]; };
$('fMot').addEventListener('change', fSync);
$('fCoil').addEventListener('change', e => { S.coil[$('fMot').value] = e.target.checked; });
$('fWeld').addEventListener('change', e => { S.weld[$('fMot').value] = e.target.checked; });
$('speed').addEventListener('change', e => { S.speed = +e.target.value || 60; });
$('qin').addEventListener('input', e => { S.qin = +e.target.value; });
$('skip10').addEventListener('click', () => run(600));
const skipTo = list => {
  const T = tod(); let best = Infinity;
  for (const [a] of list) { let d = a - T; if (d <= 0) d += 86400; best = Math.min(best, d); }
  if (best < Infinity) run(Math.max(0, best - 10));
};
$('skipDts').addEventListener('click', () => skipTo(schP3()));
$('skipMx').addEventListener('click', () => skipTo(schMX()));
$('reset').addEventListener('click', () => { const sp = S.speed; S = init(); S.speed = sp; V = null; syncInputs(); HOOKS_RESET.forEach(f => f()); });
const HOOKS_RESET = [];
function syncInputs() {
  $('swCb').checked = S.cb; $('swL3').checked = S.lossL3; $('swSeq').checked = S.seqBad;
  $('swF5').checked = !S.f5ok; $('swF6').checked = !S.f6ok; $('tTu').value = S.tTu; thClosed = false; tTuShow(); $('swCom').checked = !S.comm; $('swStk').checked = S.stuck1; $('swStk3').checked = S.stuck3; fSync();
  $('qin').value = S.qin;
  document.querySelectorAll('[data-ol]').forEach(c => { c.checked = S.ol[c.dataset.ol]; });
}

/* ---------- dây có trạng thái (dùng chung cho các bản vẽ) ---------- */
const WIRES = [];
const wire = (p, pts, live, on, extra) => {
  const el = mk('path', { d: 'M' + pts.map(q => q.join(' ')).join(' L '), class: 'w0 ' + (extra || '') }, p);
  WIRES.push({ el, live, on, extra: extra || '' });
  return el;
};
const BR = [];
const bridge = (p, x1, y1, x2, y2, f) => { const el = LN(p, x1, y1, x2, y2, 'br'); BR.push({ el, f }); return el; };
const FILL = [];
const fillOn = (el, f, base, cls) => { FILL.push({ el, f, base, cls: cls || 'on' }); return el; };
const dot = (p, x, y) => mk('circle', { cx: x, cy: y, r: 3.5, class: 'd-dot' }, p);
function frame(svg, w, h, title, sub) {
  R(svg, 0, 0, w, h, { fill: '#fbfbf8' });
  R(svg, 8, 8, w - 16, h - 16, { class: 'frame' });
  R(svg, w - 370, h - 50, 362, 42, { class: 'frame', fill: '#fff' });
  TX(svg, w - 360, h - 30, title, { class: 'tb-t' });
  TX(svg, w - 360, h - 14, sub, { class: 'tb-s' });
}
function hContact(p, x, y, nc, f) {
  LN(p, x, y - 10, x, y + 10, 'sym'); LN(p, x + 16, y - 10, x + 16, y + 10, 'sym');
  if (nc) LN(p, x - 4, y + 12, x + 20, y - 12, 'sym');
  bridge(p, x + 2, y, x + 14, y, f);
}
function vContact(p, x, y, nc, f) {
  LN(p, x - 10, y, x + 10, y, 'sym'); LN(p, x - 10, y + 16, x + 10, y + 16, 'sym');
  if (nc) LN(p, x - 12, y + 20, x + 12, y - 4, 'sym');
  bridge(p, x, y + 2, x, y + 14, f);
}

/* ---------- bản vẽ 1: động lực ---------- */
{
  const s = $('dPow'), PW = 190 + MOT.length * 122 + 30, BE = PW - 40;
  s.setAttribute('viewBox', `0 0 ${PW} 600`);
  frame(s, PW, 600, 'Bản vẽ 1 · Mạch động lực', 'Chỉ có CB tổng QF0 · không có CB riêng từng motor');
  const g = G(s);
  const pc = ['pL1', 'pL2', 'pL3'];
  const phLive = i => S.cb && !(i === 2 && S.lossL3);
  TX(g, 30, 32, 'Nguồn 3 pha 380V', { class: 'd-ttl' });
  [60, 76, 92].forEach((x, i) => {
    wire(g, [[x, 40], [x, 70]], () => !(i === 2 && S.lossL3), 'v', pc[i] + ' thick');
    LN(g, x - 5, 70, x + 5, 70, 'sym');
    const b = mk('line', { x1: x, y1: 92, x2: x, y2: 72, class: 'sym' }, g);
    BR.push({ el: b, f: () => S.cb, blade: [x, 92, x, 72, x + 9, 75] });
    wire(g, [[x, 92], [x, 120 + i * 16], [BE, 120 + i * 16]], () => phLive(i), 'v', pc[i] + ' thick');
    TX(g, BE + 6, 124 + i * 16, ['L1', 'L2', 'L3'][i], { class: 'd-rail' });
  });
  TX(g, 52, 84, 'QF0', { class: 'd-tag', 'text-anchor': 'end' });
  TX(g, 132, 66, '1 3 5', { class: 'd-trm' }); TX(g, 132, 100, '2 4 6', { class: 'd-trm' });
  wire(g, [[108, 40], [108, 168], [BE, 168]], () => true, '', 'pN thick');
  TX(g, BE + 6, 172, 'N', { class: 'd-rail' });
  wire(g, [[124, 40], [124, 184], [BE, 184]], () => true, '', 'pe');
  TX(g, BE + 6, 188, 'PE', { class: 'd-rail' });
  MOT.forEach((m, i) => {
    const x0 = 190 + i * 122, px = [x0, x0 + 16, x0 + 32], xpe = x0 + 48;
    px.forEach((x, k) => {
      const busY = 120 + k * 16;
      dot(g, x, busY);
      wire(g, [[x, busY], [x, 266]], () => phLive(k), 'v', pc[k]);
      LN(g, x - 5, 266, x + 5, 266, 'sym');
      BR.push({ el: mk('line', { class: 'sym' }, g), f: () => S.K[m.id], blade: [x, 290, x, 268, x + 10, 272] });
      wire(g, [[x, 290], [x, 322]], () => phLive(k) && S.K[m.id], 'v', pc[k]);
      R(g, x - 5, 322, 10, 30, { class: 'symf' });
      mk('path', { d: `M${x} 324 L${x} 330 L${x + 3} 334 L${x - 3} 340 L${x + 3} 346 L${x} 350`, class: 'sym', style: 'stroke-width:1.2' }, g);
      wire(g, [[x, 352], [x, 392]], () => phLive(k) && S.K[m.id], 'v', pc[k]);
      mk('circle', { cx: x, cy: 396, r: 4, class: 'symf' }, g);
      wire(g, [[x, 400], [x, 420], [x0 + 16 + (k - 1) * 12, 432]], () => phLive(k) && S.K[m.id], 'v', pc[k]);
    });
    dot(g, xpe, 184);
    wire(g, [[xpe, 184], [xpe, 392]], () => true, '', 'pe');
    mk('circle', { cx: xpe, cy: 396, r: 4, class: 'symf' }, g);
    wire(g, [[xpe, 400], [xpe, 456], [x0 + 44, 456]], () => true, '', 'pe');
    LN(g, x0 - 6, 279, x0 + 38, 279, 'lnk');
    TX(g, x0 - 8, 284, `K${m.n}`, { class: 'd-tag', 'text-anchor': 'end' });
    TX(g, x0 - 8, 342, `OL${m.n}`, { class: 'd-tag', 'text-anchor': 'end' });
    TX(g, x0 - 2, 262, '1 3 5', { class: 'd-trm' });
    TX(g, x0 - 2, 304, '2 4 6', { class: 'd-trm' });
    TX(g, x0 - 8, 400, 'TM', { class: 'd-tag', 'text-anchor': 'end' });
    TX(g, x0 + 24, 414, 'U V W PE', { class: 'd-trm', 'text-anchor': 'middle', style: 'font-size:10px' });
    const mc = mk('circle', { cx: x0 + 16, cy: 460, r: 28, class: 'm-c' }, g);
    fillOn(mc, () => S.K[m.id], 'm-c');
    TX(g, x0 + 16, 458, 'M', { class: 'd-tag', 'text-anchor': 'middle', style: 'font-size:15px' });
    TX(g, x0 + 16, 474, '3~', { class: 'd-trm', 'text-anchor': 'middle' });
    TX(g, x0 + 16, 506, m.name, { class: 'd-tag', 'text-anchor': 'middle' });
    TX(g, x0 + 16, 521, `M${m.n} · ${m.kw}`, { class: 'd-trm', 'text-anchor': 'middle' });
  });
}

/* ---------- bản vẽ 2: nguồn, bảo vệ, PLC, nguồn 24V, màn hình ---------- */
{
  const s = $('dSup');
  frame(s, 1200, 560, 'Bản vẽ 2 · Nguồn, bảo vệ, PLC, màn, quạt, trạm đo', 'F1–F7 · KP · SB0 · PLC + 3 E4AD · PS1 · TH1 quạt · AT-01');
  const g = G(s);
  const pc = ['pL1', 'pL2', 'pL3'];
  const live = i => S.cb && !(i === 2 && S.lossL3);
  [0, 1, 2].forEach(i => { wire(g, [[60, 40 + i * 16], [1170, 40 + i * 16]], () => live(i), 'v', pc[i] + ' thick'); TX(g, 54, 44 + i * 16, ['L1', 'L2', 'L3'][i], { class: 'd-rail', 'text-anchor': 'end' }); });
  wire(g, [[60, 88], [1170, 88]], () => true, '', 'pN thick'); TX(g, 54, 92, 'N', { class: 'd-rail', 'text-anchor': 'end' });
  dot(g, 70, 88);
  wire(g, [[70, 88], [70, 300], [190, 300]], () => true, '', 'pN');
  const fuse = (x, y, tag, sub) => { R(g, x - 6, y, 12, 30, { class: 'symf' }); LN(g, x, y, x, y + 30, 'sym'); TX(g, x + 10, y + 13, tag, { class: 'd-tag' }); TX(g, x + 10, y + 27, sub, { class: 'd-trm' }); };
  [100, 145, 190].forEach((x, i) => {
    dot(g, x, 40 + i * 16);
    wire(g, [[x, 40 + i * 16], [x, 110]], () => live(i), 'v', pc[i]);
    fuse(x, 110, `F${i + 1}`, '2A');
    wire(g, [[x, 140], [x, 228]], () => live(i), 'v', pc[i]);
    const lc = mk('circle', { cx: x, cy: 240, r: 12, class: 'lampc' }, g);
    LN(g, x - 8, 232, x + 8, 248, 'sym'); LN(g, x + 8, 232, x - 8, 248, 'sym');
    fillOn(lc, () => live(i), 'lampc');
    TX(g, x + 15, 262, `HL${i + 1}`, { class: 'd-tag' });
    wire(g, [[x, 252], [x, 300]], () => true, '', 'pN');
    dot(g, x, 300);
    dot(g, x, 160 + i * 12);
    wire(g, [[x, 160 + i * 12], [250, 160 + i * 12]], () => live(i), 'v', pc[i]);
  });
  TX(g, 100, 330, 'Đèn báo pha HL1–HL3 (cửa tủ)', { class: 'd-trm' });
  const kpb = R(g, 250, 146, 84, 64, { class: 'd-box' });
  fillOn(kpb, () => phOK(), 'd-box');
  TX(g, 292, 170, 'KP', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 292, 186, 'RM22TR33', { class: 'd-trm', 'text-anchor': 'middle' });
  TX(g, 292, 202, 'L1 L2 L3', { class: 'd-trm', 'text-anchor': 'middle' });
  TX(g, 292, 228, '21-24 → X2', { class: 'd-out', 'text-anchor': 'middle' });
  /* mạch 220V điều khiển */
  dot(g, 420, 40);
  wire(g, [[420, 40], [420, 110]], () => S.cb, 'v220');
  fuse(420, 110, 'F4', '6A');
  wire(g, [[420, 140], [420, 166]], () => S.cb, 'v220');
  TX(g, 426, 158, '1', { class: 'd-wn' });
  vContact(g, 420, 166, false, () => phOK());
  TX(g, 434, 178, 'KP 11-14', { class: 'd-tag' });
  wire(g, [[420, 182], [420, 212]], () => phOK(), 'v220');
  TX(g, 426, 202, '2', { class: 'd-wn' });
  vContact(g, 420, 212, true, () => !S.estop);
  TX(g, 434, 224, 'SB0 11-12', { class: 'd-tag' });
  TX(g, 434, 238, 'dừng khẩn', { class: 'd-trm' }); TX(g, 434, 252, '13-14 → X3', { class: 'd-out' });
  wire(g, [[420, 228], [420, 300]], () => ctrl(), 'v220');
  TX(g, 426, 270, '3', { class: 'd-wn' });
  TX(g, 420, 318, '↓ dây 3 → F8 T2A → 3Y: chung ngõ ra PLC; công tắc Tay,', { class: 'd-out', 'text-anchor': 'middle' });
  TX(g, 420, 334, 'đèn đỏ HR (bản vẽ 3)', { class: 'd-out', 'text-anchor': 'middle' });
  /* F5: PLC, nguồn 24V, quạt qua thermostat (lấy trước dừng khẩn để PLC và màn vẫn chạy) */
  dot(g, 640, 40);
  wire(g, [[640, 40], [640, 110]], () => S.cb, 'v220');
  fuse(640, 110, 'F5', '4A');
  wire(g, [[640, 140], [640, 160], [830, 160]], () => plcOn(), 'v220');
  TX(g, 646, 156, '105', { class: 'd-wn' });
  dot(g, 640, 160); dot(g, 830, 160);
  wire(g, [[640, 160], [600, 160], [600, 180]], () => plcOn(), 'v220');
  wire(g, [[830, 160], [830, 180]], () => plcOn(), 'v220');
  const plcb = R(g, 545, 180, 120, 64, { class: 'd-box' }); fillOn(plcb, () => plcOn(), 'd-box');
  TX(g, 605, 202, 'PLC XD3-48R-E', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 605, 218, 'nguồn L – N 220V', { class: 'd-trm', 'text-anchor': 'middle' });
  TX(g, 605, 234, '28 vào · 20 ra rơ le', { class: 'd-trm', 'text-anchor': 'middle' });
  dot(g, 650, 88); wire(g, [[650, 88], [650, 180]], () => true, '', 'pN');
  const psb = R(g, 780, 180, 100, 64, { class: 'd-box' }); fillOn(psb, () => plcOn(), 'd-box');
  TX(g, 830, 202, 'PS1 · nguồn 24V', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 830, 218, 'HDR-30-24', { class: 'd-trm', 'text-anchor': 'middle' });
  TX(g, 830, 234, 'L – N → +24V, 0V', { class: 'd-trm', 'text-anchor': 'middle' });
  dot(g, 860, 88); wire(g, [[860, 88], [860, 180]], () => true, '', 'pN');
  /* F7: cầu chì riêng cho quạt, thermostat TH1 nối tiếp quạt (quạt chập không làm đứt F5 của PLC) */
  dot(g, 1075, 40);
  wire(g, [[1075, 40], [1075, 110]], () => S.cb, 'v220');
  fuse(1075, 110, 'F7', '2A');
  wire(g, [[1075, 140], [1075, 160], [1010, 160], [1010, 172]], () => S.cb, 'v220');
  TX(g, 1040, 156, '107', { class: 'd-wn' });
  vContact(g, 1010, 172, false, () => SM_thermo());
  TX(g, 1024, 182, 'TH1 · KTS 011', { class: 'd-tag' });
  TX(g, 1024, 196, `đóng ≥ ${TH_ON} °C`, { class: 'd-trm' });
  wire(g, [[1010, 188], [1010, 214]], () => fanOn(), 'v220');
  TX(g, 1016, 208, '105A', { class: 'd-wn' });
  const fanb = R(g, 965, 214, 90, 54, { class: 'd-box' }); fillOn(fanb, () => fanOn(), 'd-box');
  TX(g, 1010, 236, 'Quạt hút', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 1010, 252, '220V · ≥ 210 m³/h', { class: 'd-trm', 'text-anchor': 'middle' });
  dot(g, 1045, 88); wire(g, [[1045, 88], [1045, 214]], () => true, '', 'pN');
  wire(g, [[975, 268], [975, 290]], () => true, '', 'pe'); TX(g, 981, 286, 'PE', { class: 'd-wn' });
  /* F6: nguồn 220V sang tủ đo AT-01 (lấy trước dừng khẩn: nhấn dừng khẩn đầu dò vẫn đo) */
  dot(g, 1130, 40);
  wire(g, [[1130, 40], [1130, 110]], () => S.cb, 'v220');
  fuse(1130, 110, 'F6', '2A');
  wire(g, [[1130, 140], [1130, 330]], () => f6On(), 'v220');
  TX(g, 1136, 168, '106', { class: 'd-wn' });
  dot(g, 1160, 88); wire(g, [[1160, 88], [1160, 330]], () => true, '', 'pN');
  const atb = R(g, 1095, 330, 90, 64, { class: 'd-box' }); fillOn(atb, () => f6On(), 'd-box');
  TX(g, 1140, 350, LATER_AT ? 'Tủ đo AT-01 · lắp sau' : 'Tủ đo AT-01', { class: 'd-tag', 'text-anchor': 'middle' });
  if (LATER_AT) atb.setAttribute('stroke-dasharray', '5 3');
  TX(g, 1140, 366, 'qua TA:1, TA:2', { class: 'd-trm', 'text-anchor': 'middle' });
  TX(g, 1140, 382, '5 đầu dò 4–20 mA', { class: 'd-trm', 'text-anchor': 'middle' });
  /* 24V cho màn hình */
  wire(g, [[810, 244], [810, 300], [760, 300], [760, 320]], () => plcOn(), 'v24');
  TX(g, 816, 268, '+24V', { class: 'd-wn' });
  wire(g, [[850, 244], [850, 310], [790, 310], [790, 320]], () => true, '', 'pM');
  TX(g, 856, 268, '0V', { class: 'd-wn' });
  const hmib = R(g, 700, 320, 130, 60, { class: 'd-box' }); fillOn(hmib, () => plcOn(), 'd-box');
  TX(g, 765, 342, 'Màn Xinje TG765', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 765, 358, '7 inch · 24VDC', { class: 'd-trm', 'text-anchor': 'middle' });
  mk('path', { d: 'M620 244 L620 350 L700 350', class: 'w0 com' }, g);
  TX(g, 626, 300, 'cáp truyền thông', { class: 'd-trm' });
  TX(g, 626, 314, 'PLC COM1 ↔ màn', { class: 'd-trm' });
  /* 3 module analog XD-E4AD: nguồn 24V lấy từ chân 24V của PLC (Xinje khuyên để chống nhiễu), cáp mở rộng nối tiếp */
  wire(g, [[560, 244], [560, 405], [920, 405], [920, 425]], () => plcOn(), 'v24');
  wire(g, [[580, 244], [580, 395], [940, 395], [940, 425]], () => true, '', 'pM');
  TX(g, 566, 300, '24V', { class: 'd-wn' }); TX(g, 586, 330, '0V', { class: 'd-wn' }); TX(g, 566, 390, 'qua F10 0,5A', { class: 'd-trm' });
  [0, 1, 2].forEach(k => {
    const x = 620 + k * 124;
    if (k < 2) { dot(g, x + 60, 405); dot(g, x + 80, 395); wire(g, [[x + 60, 405], [x + 60, 425]], () => plcOn(), 'v24'); wire(g, [[x + 80, 395], [x + 80, 425]], () => true, '', 'pM'); }
    const b = R(g, x, 425, 112, 50, { class: 'd-box' }); fillOn(b, () => plcOn(), 'd-box');
    TX(g, x + 56, 444, 'AD' + (k + 1) + ' · XD-E4AD' + (LATER_AT ? ' · lắp sau' : ''), { class: 'd-tag', 'text-anchor': 'middle' });
    if (LATER_AT) b.setAttribute('stroke-dasharray', '5 3');
    TX(g, x + 56, 462, ['pH · nhiệt · clo · màu', 'TSS + 3 dự phòng', '4 kênh dự phòng'][k], { class: 'd-trm', 'text-anchor': 'middle' });
    if (k) mk('path', { d: `M${x - 12} 450 L${x} 450`, class: 'w0 com' }, g);
  });
  mk('path', { d: 'M545 236 L530 236 L530 450 L620 450', class: 'w0 com' }, g);
  TX(g, 524, 470, 'cáp mở rộng (đi kèm module)', { class: 'd-trm', 'text-anchor': 'end' });
  wire(g, [[1120, 394], [1120, 492], [676, 492], [676, 475]], () => f6On(), 'vai');
  wire(g, [[800, 492], [800, 475]], () => f6On(), 'vai');
  dot(g, 800, 492);
  TX(g, 1114, 440, '4–20 mA × 5', { class: 'd-wn', 'text-anchor': 'end' });
  TX(g, 1114, 456, 'cáp chống nhiễu', { class: 'd-trm', 'text-anchor': 'end' }); TX(g, 1114, 472, 'qua TA:4–13', { class: 'd-trm', 'text-anchor': 'end' });
  TX(g, 60, 404, LATER_AT ? 'Nét đứt: trạm đo AT-01 lắp sau, đợt này chưa đấu (F6, F10 để trống).' : '', { class: 'd-out' });
  TX(g, 60, 420, 'PLC, màn lấy nguồn sau F5; tủ đo sau F6; quạt sau F7.', { class: 'd-trm' });
  TX(g, 60, 436, 'Cả ba đều trước dừng khẩn: nhấn dừng khẩn', { class: 'd-trm' });
  TX(g, 60, 452, 'màn vẫn báo lỗi, đầu dò vẫn đo.', { class: 'd-trm' });
  TX(g, 60, 476, 'Quạt chỉ chạy khi TH1 đóng (tủ ≥ 35 °C).', { class: 'd-trm' });
}

/* ---------- thang: dùng chung cho bản vẽ 3 và bản vẽ 5 ---------- */
const NO = (tag, terms, f, w) => ({ t: 'no', tag, terms, f, w });
const NC = (tag, terms, f, w) => ({ t: 'nc', tag, terms, f, w });
const LINK = (w, f) => ({ t: 'link', w, f });
const PAR = (...b) => ({ t: 'par', b });
const LAD = { EW: 104, RH: 64, PAD: 14, XL: 50, XR: 1150, XC: 960 };
function measure(ser) {
  let w = 0, rows = 1;
  for (const e of ser) {
    if (e.t === 'par') { e.ms = e.b.map(measure); e.w2 = Math.max(...e.ms.map(q => q.w)); e.rows = e.ms.reduce((a, q) => a + q.rows, 0); w += e.w2 + 2 * LAD.PAD; rows = Math.max(rows, e.rows); }
    else w += LAD.EW;
  }
  return { w, rows };
}
function drawSeries(g, ser, x, y) {
  for (const e of ser) {
    if (e.t === 'par') {
      e.inSeg = mk('path', { d: `M${x} ${y} L${x + LAD.PAD} ${y}`, class: 'w0' }, g);
      const xj1 = x + LAD.PAD, xj2 = xj1 + e.w2;
      let r = 0; const rowsY = [];
      e.fill = []; e.cn = [];
      e.b.forEach((br, k) => {
        const by = y + r * LAD.RH; rowsY.push(by);
        const isLink = br[0] && br[0].t === 'link';
        e.cn.push(!isLink);
        const end = drawSeries(g, br, xj1, by);
        e.fill.push(mk('path', { d: `M${end} ${by} L${xj2} ${by}`, class: 'w0' }, g));
        r += e.ms[k].rows;
      });
      const cy = rowsY.filter((_, k) => e.cn[k]);
      e.jl = mk('path', { d: `M${xj1} ${Math.min(...cy)} L${xj1} ${Math.max(...cy)}`, class: 'w0' }, g);
      e.jr = mk('path', { d: `M${xj2} ${rowsY[0]} L${xj2} ${rowsY[rowsY.length - 1]}`, class: 'w0' }, g);
      if (cy.length > 1) cy.slice(1).forEach(yy => dot(g, xj1, yy));
      rowsY.slice(1).forEach(yy => dot(g, xj2, yy));
      e.outSeg = mk('path', { d: `M${xj2} ${y} L${xj2 + LAD.PAD} ${y}`, class: 'w0' }, g);
      x = xj2 + LAD.PAD;
    } else if (e.t === 'link') {
      R(g, x + 6, y - 12, 56, 24, { rx: 5, class: 'd-link' });
      TX(g, x + 34, y + 4, e.w, { class: 'd-out', 'text-anchor': 'middle' });
      e.l2 = mk('path', { d: `M${x + 62} ${y} L${x + LAD.EW} ${y}`, class: 'w0' }, g);
      x += LAD.EW;
    } else {
      e.l1 = mk('path', { d: `M${x} ${y} L${x + 44} ${y}`, class: 'w0' }, g);
      hContact(g, x + 44, y, e.t === 'nc', e.f);
      e.l2 = mk('path', { d: `M${x + 60} ${y} L${x + LAD.EW} ${y}`, class: 'w0' }, g);
      TX(g, x + 52, y - 18, e.tag, { class: 'd-tag', 'text-anchor': 'middle' });
      TX(g, x + 52, y + 26, e.terms, { class: 'd-trm', 'text-anchor': 'middle' });
      if (e.w) TX(g, x + LAD.EW - 4, y - 5, e.w, { class: 'd-wn', 'text-anchor': 'end' });
      x += LAD.EW;
    }
  }
  return x;
}
let LC = 'v220';
const setW = (el, on) => { if (el) el.setAttribute('class', 'w0' + (on ? ' ' + LC : '')); };
function evalSeries(ser, l) { for (const e of ser) l = evalEl(e, l); return l; }
function evalEl(e, l) {
  if (e.t === 'par') {
    setW(e.inSeg, l); setW(e.jl, l);
    let any = false;
    e.b.forEach((br, k) => { const o = evalSeries(br, l); setW(e.fill[k], o); any = any || o; });
    setW(e.jr, any); setW(e.outSeg, any);
    return any;
  }
  if (e.t === 'link') { const v = e.f(); setW(e.l2, v); return v; }
  setW(e.l1, l);
  const o = l && e.f();
  setW(e.l2, o);
  return o;
}
const LADDERS = [];
function ladder(svgId, RUNGS, opt) {
  const s = $(svgId), g = G(s), XC0 = LAD.XC;
  LAD.XC = opt.xc || XC0;
  let y = 84;
  RUNGS.forEach((rg, idx) => {
    if (rg.note) y += 16;
    rg.m = measure(rg.ser);
    const rows = Math.max(rg.m.rows, rg.end ? rg.end.length : 1);
    if (rg.title) TX(g, LAD.XL + 12, y - (rg.note ? 58 : 42), rg.title, { class: 'd-ttl' });
    if (rg.note) TX(g, LAD.XL + 12, y - 42, rg.note, { class: 'd-trm' });
    const xe = drawSeries(g, rg.ser, LAD.XL, y);
    rg.toJ = mk('path', { d: `M${xe} ${y} L${LAD.XC} ${y}`, class: 'w0' }, g);
    const ys = rg.end.map((_, k) => y + k * LAD.RH);
    if (ys.length > 1) { rg.jc = mk('path', { d: `M${LAD.XC} ${ys[0]} L${LAD.XC} ${ys[ys.length - 1]}`, class: 'w0' }, g); dot(g, LAD.XC, ys[1]); if (!opt.noN) dot(g, LAD.XR, ys[1]); }
    rg.endEls = rg.end.map((en, k) => {
      const yy = ys[k];
      const a = mk('path', { d: `M${LAD.XC} ${yy} L${LAD.XC + 48} ${yy}`, class: 'w0' }, g);
      let sym;
      if (en.t === 'coil') sym = mk('circle', { cx: LAD.XC + 62, cy: yy, r: 14, class: 'coilc' }, g);
      else if (en.t === 'box') { en.bw = Math.max(92, en.tag.length * 8.2 + 16); sym = R(g, LAD.XC + 46, yy - 13, en.bw, 26, { class: 'coilc', rx: 3 }); }
      else { sym = mk('circle', { cx: LAD.XC + 62, cy: yy, r: 12, class: 'lampc' }, g); LN(g, LAD.XC + 54, yy - 8, LAD.XC + 70, yy + 8, 'sym'); LN(g, LAD.XC + 70, yy - 8, LAD.XC + 54, yy + 8, 'sym'); }
      if (en.t === 'box') {
        TX(g, LAD.XC + 46 + en.bw / 2, yy + 4, en.tag, { class: 'd-tag', 'text-anchor': 'middle' });
        if (!opt.noN) LN(g, LAD.XC + 46 + en.bw, yy, LAD.XR, yy, 'w0 pN');
        TX(g, LAD.XC + 54 + en.bw, yy + 4, en.terms, { class: 'd-trm' });
      } else {
        if (!opt.noN) LN(g, LAD.XC + 76, yy, LAD.XR, yy, 'w0 pN');
        TX(g, LAD.XC + 62, yy - 20, en.tag, { class: 'd-tag', 'text-anchor': 'middle' });
        TX(g, LAD.XC + 84, yy - 5, en.terms, { class: 'd-trm' });
      }
      return { a, sym, t: en.t, col: en.col, f: en.f };
    });
    const nx = RUNGS[idx + 1];
    y += rows * LAD.RH + (nx && !nx.title ? 12 : 62);
  });
  const H2 = y + 30;
  s.setAttribute('viewBox', `0 0 1200 ${H2}`);
  const bg = mk('g', {}, null); s.insertBefore(bg, g);
  frame(bg, 1200, H2, opt.title, opt.sub);
  const rail = mk('path', { d: `M${LAD.XL} 30 L${LAD.XL} ${H2 - 60}`, class: 'w0 thick' }, g);
  if (!opt.noN) { LN(g, LAD.XR, 30, LAD.XR, H2 - 60, 'w0 pN thick'); TX(g, LAD.XR - 6, 24, 'N', { class: 'd-rail', 'text-anchor': 'end' }); }
  TX(g, LAD.XL + 6, 24, opt.rail, { class: 'd-rail' });
  LADDERS.push({ RUNGS, rail, power: opt.power, cls: opt.cls });
  LAD.XC = XC0;
}

/* ---------- bản vẽ 3: mạch 220V ngõ ra PLC → công tắc → contactor ---------- */
const MR = id => {
  const m = byId(id), n = m.n, w = m.wp;
  const ser = [PAR(
    [NO(`PLC ${m.y}`, 'ngõ ra rơ le', () => S.Y[id] && plcOn(), `${w}0`), NO(`SA${n} Tự động`, '33-34', () => S.sel[id] === 'auto', `${w}1`)],
    [NO(`SA${n} Tay`, '23-24', () => S.sel[id] === 'tay')]
  )];
  const IL = { P2A: 'P2B', P2B: 'P2A', B1: 'B2', B2: 'B1' }[id];
  if (IL) { const p = byId(IL); ser.push(NC(`K${p.n}`, '31-32', () => !S.K[IL], `${w}2`)); }
  ser.push(NC(`OL${n}`, '95-96', () => !S.ol[id], `${w}3`));
  return { title: `${m.name} (M${n}) · PLC ${m.y} → SA${n} 33-34 · Tay: SA${n} 23-24`, ser,
    end: [{ t: 'coil', tag: `K${n}`, terms: 'A1-A2' }, { t: 'lamp', tag: `HG${n}`, terms: 'đèn xanh' }] };
};
ladder('dLad', [
  ...MOT.map(m => MR(m.id)),
  ...MOT.map((m, i) => ({ title: i === 0 ? `Đèn báo lỗi quá tải HR1–HR${MOT.length} (đèn đỏ 220V, không qua PLC)` : null, ser: [NO(`OL${m.n}`, '97-98', () => S.ol[m.id], `${m.wp}9`)],
    end: [{ t: 'lamp', tag: `HR${m.n}`, terms: 'đèn đỏ', col: 'r' }] }))
], { title: 'Bản vẽ 3 · Mạch 220V ngõ ra', sub: 'Dây 3 → chung COM0–COM6 của PLC hoặc công tắc Tay → OL → cuộn contactor', rail: 'Dây 3 (sau dừng khẩn, vào chung C0, C1, C2 của PLC)', power: () => ctrl(), cls: 'v220' });

/* ---------- bản vẽ 4: ngõ vào PLC 24V ---------- */
{
  const s = $('dIn'), gb = G(s), g = G(s);
  const RH = 50, XC = 470, XP = 880;
  const groups = [{ t: 'Phao, bảo vệ pha, dừng khẩn', list: IN.filter(i => !i.g) }, { t: 'Công tắc SA ở vị trí Tự động (khối 13-14)', list: IN.filter(i => i.g === 'a') }, { t: 'Phản hồi contactor đã hút (tiếp điểm phụ 43-44)', list: IN.filter(i => i.g === 'k') }];
  let y = 84;
  const rowsY = [];
  groups.forEach(gr => {
    TX(g, 80, y, gr.t, { class: 'd-ttl' });
    y += 40;
    gr.list.forEach(i => {
      rowsY.push(y);
      dot(g, 60, y);
      wire(g, [[60, y], [XC, y]], () => plcOn(), '', 'pM');
      TX(g, 80, y - 8, i.dev, { class: 'd-tag' });
      hContact(g, XC, y, false, () => plcOn() && i.f());
      TX(g, XC + 8, y + 26, i.via, { class: 'd-trm', 'text-anchor': 'middle' });
      wire(g, [[XC + 16, y], [XP - 14, y]], () => plcOn() && i.f(), 'v24');
      TX(g, XP - 22, y - 6, i.w, { class: 'd-wn', 'text-anchor': 'end' });
      const led = R(g, XP - 14, y - 10, 20, 20, { class: 'coilc', rx: 4 });
      fillOn(led, () => plcOn() && i.f(), 'coilc', 'onb');
      TX(g, XP + 16, y + 5, i.a, { class: 'd-tag' });
      TX(g, XP + 56, y + 5, i.txt, { class: 'd-trm' });
      y += RH;
    });
    y += 20;
  });
  const H2 = y + 60;
  s.setAttribute('viewBox', `0 0 1200 ${H2}`);
  const bg = mk('g', {}, null); s.insertBefore(bg, gb);
  frame(bg, 1200, H2, 'Bản vẽ 4 · Ngõ vào PLC 24V', 'Tiếp điểm khô nối giữa COM và chân X của PLC');
  wire(g, [[60, 40], [60, rowsY[rowsY.length - 1]]], () => true, '', 'pM thick');
  TX(g, 66, 34, 'COM · chung ngõ vào PLC (0V, nguồn 24V có sẵn trong PLC)', { class: 'd-rail' });
  R(gb, XP - 34, 44, 300, rowsY[rowsY.length - 1] - 44 + 34, { class: 'plcband', rx: 6 });
  TX(gb, XP - 22, 64, 'PLC XD3-48R-E · ngõ vào', { class: 'd-tag' });
}

/* ---------- bản vẽ 5: chương trình PLC dạng thang ---------- */
const P_ = () => S.plc;
const vb = a => () => !!(V && plcOn() && V.bit(a));
const xi = a => () => !!S.X[a];
const yo = id => () => !!S.Y[id];
const mot = id => byId(id);
const sch = () => S.plc;
const sl = i => S.plc.set.p3[i], sSt = i => sl(i).h * 3600 + sl(i).m * 60;
const PROG = [
  { title: 'A1 · Lần đầu chạy: ô cài đặt chưa có thì nạp giá trị mặc định (HM10 giữ khi mất điện)', ser: [NC('HM10', 'chưa khởi tạo', () => false)], end: [{ t: 'box', tag: 'MOV … HD0–HD5, HD20–HD24', terms: 'giá trị mặc định' }, { t: 'box', tag: 'SET HM10', terms: 'đã khởi tạo' }] },
  { title: 'A1b · Lịch bơm bùn 20 lần chưa có thì nạp mặc định riêng (HM11), không đụng các cài đặt khác', ser: [NC('HM11', 'chưa nạp lịch bùn', () => false)], end: [{ t: 'box', tag: 'MOV … HD200–HD259', terms: 'giờ, phút, số phút' }, { t: 'box', tag: 'SET HM20, HM21', terms: 'bật lần 1, 2' }, { t: 'box', tag: 'ZRST HM22 HM39', terms: 'tắt lần 3–20' }, { t: 'box', tag: 'SET HM11', terms: 'đã nạp' }] },
  { title: 'A2 · Kiểm tra giá trị cài đặt mỗi vòng quét (ví dụ HD0): ngoài 1–600 phút thì trả về mặc định 20', note: 'HD1–HD5, HD20–HD24, HD200–HD259 giống hệt, giới hạn và mặc định theo bảng địa chỉ bên dưới', ser: [PAR([NO('HD0<K1', 'nhỏ hơn 1', () => false)], [NO('HD0>K600', 'lớn hơn 600', () => false)])], end: [{ t: 'box', tag: 'MOV K20 HD0', terms: 'trả về mặc định' }] },
  { title: 'B1 · Dừng khẩn: nhấn là chốt HM154, giữ cả khi cúp điện; nhả nút hoặc có điện lại vẫn phải bấm Reset', ser: [NO('X3', 'đang nhấn', xi('X3'))], end: [{ t: 'box', tag: 'SET HM154', terms: 'chờ Reset', f: vb('HM154') }] },
  { title: 'B1 · Nút Reset trên màn (M100): tạo xung M101 một vòng quét; PLC tự nhả M100 nên nút không kẹt', ser: [NO('M100', 'nút Reset', () => false)], end: [{ t: 'box', tag: 'PLS M101', terms: 'xung Reset' }] },
  { title: null, ser: [NO('M101', 'xung Reset', () => false)], end: [{ t: 'box', tag: 'RST M100', terms: 'tự nhả nút' }, { t: 'box', tag: 'ZRST HM101 HM111', terms: 'lỗi không hút' }, { t: 'box', tag: 'ZRST HM161 HM171', terms: 'lỗi dính' }] },
  { title: null, ser: [NO('M101', 'xung Reset', () => false), NC('X3', 'đã nhả', () => !S.X.X3)], end: [{ t: 'box', tag: 'RST HM154', terms: 'cho chạy lại' }] },
  { title: null, ser: [NO('HM154', 'chờ Reset', vb('HM154'))], end: [{ t: 'coil', tag: 'M54', terms: 'báo trên màn', f: vb('M54') }] },
  { title: 'B2 · Chờ điện ổn định: pha tốt, không dừng khẩn liền 10 giây', ser: [NO('X2', 'pha tốt', xi('X2')), NC('X3', 'dừng khẩn', () => !S.X.X3), NC('HM154', 'đã Reset', () => !vb('HM154')())], end: [{ t: 'box', tag: 'TMR T60 K100 K100', terms: 'chờ 10 s', f: () => !!(V && V.word('T60')) }] },
  { title: 'B2 · Hệ thống sẵn sàng: mất pha hoặc dừng khẩn thì M0 tắt ngay, có lại thì chờ đủ 10 giây', ser: [NO('X2', 'pha tốt', xi('X2')), NC('X3', 'dừng khẩn', () => !S.X.X3), NC('HM154', 'đã Reset', () => !vb('HM154')()), NO('T60', 'đủ 10 s', vb('T60'))], end: [{ t: 'coil', tag: 'M0', terms: 'hệ thống sẵn sàng', f: () => P_().M0 }] },
  { title: 'B2 · Báo mất pha sau 3 giây (rơ le KP cần khoảng 2 giây mới hút khi có điện lại)', ser: [NC('X2', 'mất pha', () => plcOn() && !S.X.X2)], end: [{ t: 'box', tag: 'TMR T67 K30 K100', terms: 'chờ 3 s', f: () => !!(V && V.word('T67')) }] },
  { title: null, ser: [NO('T67', 'liền 3 s', vb('T67'))], end: [{ t: 'coil', tag: 'M50', terms: 'báo mất pha', f: vb('M50') }] },
  { title: 'B3 · Khởi động lần lượt sau khi M0 bật: máy thổi khí ngay, các bơm vào cách nhau 3 giây', ser: [NO('M0', 'sẵn sàng', () => P_().M0)], end: [{ t: 'box', tag: 'TMR T61 K30 K100', terms: '3 s · bơm cột lọc', f: vb('T61') }, { t: 'box', tag: 'TMR T63 K90 K100', terms: '9 s · bơm điều hòa', f: vb('T63') }, { t: 'box', tag: 'TMR T64 K120 K100', terms: '12 s · bơm hố gom', f: vb('T64') }, { t: 'box', tag: 'TMR T65 K150 K100', terms: '15 s · bơm bùn', f: vb('T65') }, { t: 'box', tag: 'TMR T66 K180 K100', terms: '18 s · khuấy', f: vb('T66') }] },
  { title: 'B4 · Lọc rung phao (ví dụ LS1): nổi liền 3 giây mới tính là cao', note: 'LS2: X1, M81, T72, T73 · LS3: X32, M82, T74, T75', ser: [NO('X0', 'phao LS1 nổi', xi('X0')), NC('M80', '', () => !vb('M80')())], end: [{ t: 'box', tag: 'TMR T70 K30 K100', terms: 'chờ 3 s', f: () => !!(V && V.word('T70')) }] },
  { title: null, ser: [NO('T70', 'liền 3 s', vb('T70'))], end: [{ t: 'box', tag: 'SET M80', terms: 'hố gom cao', f: vb('M80') }] },
  { title: null, ser: [NC('X0', 'phao LS1 chìm', () => plcOn() && !S.X.X0), NO('M80', '', vb('M80'))], end: [{ t: 'box', tag: 'TMR T71 K50 K100', terms: 'chờ 5 s', f: () => !!(V && V.word('T71')) }] },
  { title: null, ser: [NO('T71', 'liền 5 s', vb('T71'))], end: [{ t: 'box', tag: 'RST M80', terms: 'hố gom thấp' }] },
  { title: 'C1 · Phát hiện lỗi: có lệnh chạy mà contactor không hút sau 3 s (ví dụ motor 1)', note: 'Motor 2–11 giống hệt, đổi địa chỉ theo bảng bên dưới · K30 × đơn vị K100 (100 ms) = 3 s', ser: [NO('Y0', 'lệnh K1', yo('P1')), NC('X15', 'K1 đã hút', () => !S.X.X15)], end: [{ t: 'box', tag: 'TMR T11 K30 K100', terms: 'chờ 3 s', f: () => P_().ft.P1 > 0 }] },
  { title: null, ser: [NO('T11', 'hết 3 s', () => P_().ft.P1 >= 3 || P_().F.P1)], end: [{ t: 'box', tag: 'SET HM101', terms: 'lỗi motor 1, giữ khi cúp điện', f: () => P_().F.P1 }] },
  { title: null, ser: [NO('HM101', 'lỗi motor 1', () => P_().F.P1)], end: [{ t: 'coil', tag: 'M1', terms: 'chép cho màn hình', f: () => P_().F.P1 }] },
  { title: 'C2 · Contactor dính (ví dụ motor 1): đang Tự động, không có lệnh mà K1 vẫn hút sau 3 s', ser: [NO('X4', 'SA1 Tự động', xi('X4')), NC('Y0', 'không có lệnh', () => !S.Y.P1), NO('X15', 'K1 vẫn hút', xi('X15'))], end: [{ t: 'box', tag: 'TMR T31 K30 K100', terms: 'chờ 3 s', f: () => P_().wt.P1 > 0 }] },
  { title: null, ser: [NO('T31', 'hết 3 s', () => P_().W.P1)], end: [{ t: 'box', tag: 'SET HM161', terms: 'K1 dính, giữ khi cúp điện', f: () => P_().W.P1 }] },
  { title: null, ser: [NO('HM161', 'K1 dính', () => P_().W.P1)], end: [{ t: 'coil', tag: 'M61', terms: 'chép cho màn hình', f: () => P_().W.P1 }] },
  { title: 'C3 · Từ 3 motor trở lên cùng không hút mà không contactor nào đóng: nghi nổ cầu chì F8, F4', note: 'D30 = số motor đang lỗi, cộng dồn bằng ADD D30 K1 D30 theo từng bit M1–M11. Tách 2 hàng qua M83 vì XDPPro chỉ cho 12 phần tử một hàng', ser: [NO('D30≥K3', 'từ 3 motor lỗi', () => !!(V && plcOn() && V.word('D30') >= 3)), NC('X15…X22', 'K1–K6 đều nhả', () => plcOn() && !MOT.slice(0, 6).some(m => S.X[m.xf]))], end: [{ t: 'coil', tag: 'M83', terms: 'nhớ tạm', f: vb('M83') }] },
  { title: null, ser: [NO('M83', '', vb('M83')), NC('X23…X31', 'K7–K11 đều nhả', () => plcOn() && !MOT.slice(6).some(m => S.X[m.xf]))], end: [{ t: 'coil', tag: 'M57', terms: 'kiểm tra F8, F4', f: vb('M57') }] },
  { title: 'D1 · Đọc đồng hồ PLC: SD015 giờ, SD014 phút (BCD) → D20, D21 → D22 = phút trong ngày', ser: [NO('SM000', 'luôn bật', () => plcOn())], end: [{ t: 'box', tag: 'BIN SD015 D20', terms: 'giờ' }, { t: 'box', tag: 'BIN SD014 D21', terms: 'phút' }, { t: 'box', tag: 'BIN SD016 D24', terms: 'ngày' }, { t: 'box', tag: 'MUL D20 K60 D22', terms: '' }, { t: 'box', tag: 'ADD D22 D21 D22', terms: 'phút trong ngày' }] },
  { title: 'D2a · Sang phút mới (ổn định 1 giây) thì xét lịch một lần: D25 = số phút đã qua từ lần xét trước (HD32, giữ khi cúp điện)', note: 'Bình thường D25 = 1 · cúp điện 70 phút thì D25 = 70 · cúp quá 24 giờ thì D25 = 1440 · chỉnh giờ lùi trên màn thì D25 = 0', ser: [NO('T76', 'đồng hồ ổn định', vb('T76')), NO('D22≠HD32', 'phút khác', () => !!(V && plcOn() && V.word('D22') !== V.word('HD32'))), NO('T78', 'liền 1 s', vb('T78'))], end: [{ t: 'coil', tag: 'M110', terms: 'xét lịch', f: vb('M110') }, { t: 'box', tag: 'SUB D22 HD32 D25', terms: 'số phút đã qua' }] },
  { title: 'D2b · Lịch bơm bùn (ví dụ lần 1): giờ bắt đầu rơi vào khoảng vừa trôi qua thì nạp số phút chạy vào HD33', note: 'Lần 2–20 giống hệt: bit HM(19+n), D(199+2n) = số phút đã qua từ giờ bắt đầu, HD(199+3n) = số phút chạy', ser: [NO('M110', 'xét lịch', vb('M110')), NO('HM20', 'bật lần 1', () => sl(0).on), NO('D201<D25', 'vừa tới giờ', () => false), NO('HD202>HD33', 'dài hơn phần còn lại', () => !!(V && V.word('HD202') > V.word('HD33')))], end: [{ t: 'box', tag: 'MOV HD202 HD33', terms: 'số phút phải chạy' }, { t: 'box', tag: 'MOV K1 HD35', terms: 'đang chạy lần 1' }] },
  { title: null, ser: [NO('HD35=K1', 'đang chạy lần 1', () => !!(V && plcOn() && V.word('HD35') === 1)), NC('HM20', 'bị tắt trên màn', () => !sl(0).on)], end: [{ t: 'box', tag: 'MOV K0 HD33', terms: 'dừng ngay' }] },
  { title: 'D2b · Mỗi phút trừ 1, chỉ khi hệ thống sẵn sàng: cúp điện giữa chừng thì có điện lại chạy nốt', ser: [NO('M110', 'mỗi phút', vb('M110')), NO('M0', 'sẵn sàng', () => P_().M0), NO('HD33>K0', 'còn phút', () => !!(V && plcOn() && V.word('HD33') > 0))], end: [{ t: 'box', tag: 'SUB HD33 K1 HD33', terms: 'bớt 1 phút' }] },
  { title: null, ser: [NO('HD33>K0', 'còn phút phải chạy', () => !!(V && plcOn() && V.word('HD33') > 0))], end: [{ t: 'coil', tag: 'M30', terms: 'đến giờ bơm bùn', f: () => P_().M30 }] },
  { title: 'D3 · Lịch khuấy: D46 = lần thứ mấy, D47 = phút dư (DIV số phút đã qua cho chu kỳ HD22 × 60); qua 0 giờ thì cộng 1440', ser: [NO('D46<HD23', 'chưa quá số lần', () => !!(V && plcOn() && V.word('D46') < V.word('HD23'))), NO('D47<HD24', 'trong phút khuấy', () => !!(V && plcOn() && V.word('D47') < V.word('HD24')))], end: [{ t: 'coil', tag: 'M31', terms: 'đến giờ khuấy', f: () => P_().M31 }] },
  { title: 'D4 · Đồng hồ PLC: TRD đọc giờ ra D50–D56 cho màn hiển thị', ser: [NO('SM000', 'luôn bật', () => plcOn())], end: [{ t: 'box', tag: 'TRD D50', terms: 'năm … thứ' }] },
  { title: 'Nút "Lấy giờ hiện tại" trên màn (M103): chép D50–D56 sang ô nhập D60–D66', ser: [NO('M103', 'nút lấy giờ', () => false)], end: [{ t: 'box', tag: 'PLS M106', terms: '' }, { t: 'box', tag: 'BMOV D50 D60 K7', terms: 'chép 7 ô' }] },
  { title: 'Ô nhập giờ ngoài giới hạn thì bật M105, không cho ghi', note: 'Kiểm đủ 7 ô bằng LD<, OR>: năm 0–99, tháng 1–12, ngày 1–31, giờ 0–23, phút 0–59, giây 0–59, thứ 0–6', ser: [NO('D60…D66', 'có ô ngoài giới hạn', () => !!S.plc.set.clk && clkBad(S.plc.set.clk))], end: [{ t: 'coil', tag: 'M105', terms: 'ô nhập sai', f: () => !!S.plc.set.clk && clkBad(S.plc.set.clk) }] },
  { title: 'Nút "Ghi vào PLC" (M102, hoặc bật từ laptop) qua PLS thành xung M104; ô nhập đúng thì TWR ghi vào đồng hồ', ser: [NO('M104', 'xung nút ghi', () => false), NC('M105', 'ô nhập đúng', () => !(S.plc.set.clk && clkBad(S.plc.set.clk)))], end: [{ t: 'box', tag: 'TWR D60', terms: 'ghi giờ mới' }, { t: 'box', tag: 'SET M112', terms: 'vừa chỉnh giờ (2 s)' }] },
  { title: 'D5 · PLC hết pin (SM005) hoặc năm trong đồng hồ nhỏ hơn 2026: báo thay pin, chỉnh giờ', ser: [PAR([NO('SM005', 'pin yếu', () => false)], [NO('SD018', 'năm < 2026', () => false)]), NO('T76', 'đồng hồ ổn định', vb('T76'))], end: [{ t: 'coil', tag: 'M58', terms: 'báo trên màn', f: vb('M58') }] },
  { title: 'E1 · Bơm hố gom: Tự động, không lỗi, phao LS1 nổi', ser: [NO('X4', 'SA1 Tự động', xi('X4')), NC('M1', 'lỗi M1', () => !P_().F.P1), NO('M0', 'sẵn sàng', () => P_().M0), NO('T64', 'tới lượt', vb('T64')), NO('M80', 'phao LS1', vb('M80'))], end: [{ t: 'coil', tag: 'Y0', terms: 'K1 · bơm hố gom', f: yo('P1') }] },
  { title: 'E2 · Bơm điều hòa A, B sẵn sàng (Tự động, không lỗi)', ser: [NO('X5', 'SA2 Tự động', xi('X5')), NC('M2', 'lỗi A', () => !P_().F.P2A), NO('M0', 'sẵn sàng', () => P_().M0)], end: [{ t: 'coil', tag: 'M40', terms: 'A sẵn sàng', f: () => P_().R.P2A }] },
  { title: null, ser: [NO('X6', 'SA3 Tự động', xi('X6')), NC('M3', 'lỗi B', () => !P_().F.P2B), NO('M0', 'sẵn sàng', () => P_().M0)], end: [{ t: 'coil', tag: 'M41', terms: 'B sẵn sàng', f: () => P_().R.P2B }] },
  { title: 'E2 · Luân phiên bơm điều hòa: HD30 đếm số phút đã chạy (xung SM014 mỗi phút, giữ khi cúp điện), đủ HD0 phút thì đổi phiên', ser: [NO('M81', 'phao LS2', vb('M81')), PAR([NO('X16', 'K2 hút', xi('X16'))], [NO('X17', 'K3 hút', xi('X17'))]), NO('SM014 ↑', 'xung 1 phút', () => plcOn())], end: [{ t: 'box', tag: 'INC HD30', terms: 'đếm phút', f: () => P_().t0 > 0 }] },
  { title: null, ser: [NO('HD30≥HD0', 'đủ HD0 phút', () => false)], end: [{ t: 'box', tag: 'ALT HM120', terms: 'tắt = A, bật = B', f: () => P_().M20 }, { t: 'box', tag: 'MOV K0 HD30', terms: 'đếm lại' }] },
  { title: null, ser: [NO('HM120', 'phiên', () => P_().M20)], end: [{ t: 'coil', tag: 'M20', terms: 'chép cho màn hình', f: () => P_().M20 }] },
  { title: 'E2 · Bơm A: phiên A, hoặc B không sẵn sàng thì A chạy thay · K3 đang hút (kể cả chạy Tay) thì không ra lệnh', ser: [NO('M81', 'phao LS2', vb('M81')), NO('T63', 'tới lượt', vb('T63')), NO('M40', 'A sẵn sàng', () => P_().R.P2A), PAR([NC('M20', 'phiên A', () => !P_().M20)], [NC('M41', 'B không sẵn sàng', () => !P_().R.P2B)], [NO('M62', 'K2 bị báo dính', vb('M62'))]), NC('X17', 'K3 không hút', () => !S.X.X17)], end: [{ t: 'coil', tag: 'Y1', terms: 'K2 · bơm điều hòa A', f: yo('P2A') }] },
  { title: 'E2 · Bơm B: phiên B, hoặc A không sẵn sàng thì B chạy thay · khóa chéo với Y1 và K2', ser: [NO('M81', 'phao LS2', vb('M81')), NO('T63', 'tới lượt', vb('T63')), NO('M41', 'B sẵn sàng', () => P_().R.P2B), PAR([NO('M20', 'phiên B', () => P_().M20)], [NC('M40', 'A không sẵn sàng', () => !P_().R.P2A)], [NO('M63', 'K3 bị báo dính', vb('M63'))]), NC('Y1', 'khóa A', () => !S.Y.P2A), NC('X16', 'K2 không hút', () => !S.X.X16)], end: [{ t: 'coil', tag: 'Y2', terms: 'K3 · bơm điều hòa B', f: yo('P2B') }] },
  { title: 'E3 · Bơm định lượng 1 (hóa chất 1 → anoxic), 2 (hóa chất 2 → khử trùng): chạy khi một bơm điều hòa đã hút', ser: [NO('X12', 'SA7 Tự động', xi('X12')), NC('M7', 'lỗi M7', () => !P_().F.D1), NO('M0', 'sẵn sàng', () => P_().M0), PAR([NO('X16', 'K2 hút', xi('X16'))], [NO('X17', 'K3 hút', xi('X17'))])], end: [{ t: 'coil', tag: 'Y6', terms: 'K7 · định lượng 1', f: yo('D1') }] },
  { title: null, ser: [NO('X13', 'SA8 Tự động', xi('X13')), NC('M8', 'lỗi M8', () => !P_().F.D2), NO('M0', 'sẵn sàng', () => P_().M0), PAR([NO('X16', 'K2 hút', xi('X16'))], [NO('X17', 'K3 hút', xi('X17'))])], end: [{ t: 'coil', tag: 'Y7', terms: 'K8 · định lượng 2', f: yo('D2') }] },
  { title: 'E4 · Máy thổi khí 1, 2 sẵn sàng', ser: [NO('X10', 'SA5 Tự động', xi('X10')), NC('M5', 'lỗi máy 1', () => !P_().F.B1), NO('M0', 'sẵn sàng', () => P_().M0)], end: [{ t: 'coil', tag: 'M42', terms: 'máy 1 sẵn sàng', f: () => P_().R.B1 }] },
  { title: null, ser: [NO('X11', 'SA6 Tự động', xi('X11')), NC('M6', 'lỗi máy 2', () => !P_().F.B2), NO('M0', 'sẵn sàng', () => P_().M0)], end: [{ t: 'coil', tag: 'M43', terms: 'máy 2 sẵn sàng', f: () => P_().R.B2 }] },
  { title: 'E4 · Luân phiên máy thổi khí: HD31 đếm phút đã chạy (giữ khi cúp điện), đủ HD1 phút thì đổi máy', ser: [NO('M0', 'sẵn sàng', () => P_().M0), PAR([NO('X21', 'K5 hút', xi('X21'))], [NO('X22', 'K6 hút', xi('X22'))]), NO('SM014 ↑', 'xung 1 phút', () => plcOn())], end: [{ t: 'box', tag: 'INC HD31', terms: 'đếm phút', f: () => P_().t1 > 0 }] },
  { title: null, ser: [NO('HD31≥HD1', 'đủ HD1 phút', () => false)], end: [{ t: 'box', tag: 'ALT HM121', terms: 'tắt = máy 1, bật = máy 2', f: () => P_().M21 }, { t: 'box', tag: 'MOV K0 HD31', terms: 'đếm lại' }] },
  { title: null, ser: [NO('HM121', 'phiên', () => P_().M21)], end: [{ t: 'coil', tag: 'M21', terms: 'chép cho màn hình', f: () => P_().M21 }] },
  { title: 'E4 · Máy thổi khí 1 · K6 đang hút (kể cả chạy Tay) thì không ra lệnh', ser: [NO('M42', 'máy 1 sẵn sàng', () => P_().R.B1), PAR([NC('M21', 'phiên máy 1', () => !P_().M21)], [NC('M43', 'máy 2 không sẵn sàng', () => !P_().R.B2)], [NO('M65', 'K5 bị báo dính', vb('M65'))]), NC('X22', 'K6 không hút', () => !S.X.X22)], end: [{ t: 'coil', tag: 'Y4', terms: 'K5 · máy thổi khí 1', f: yo('B1') }] },
  { title: 'E4 · Máy thổi khí 2 · khóa chéo với Y4 và K5', ser: [NO('M43', 'máy 2 sẵn sàng', () => P_().R.B2), PAR([NO('M21', 'phiên máy 2', () => P_().M21)], [NC('M42', 'máy 1 không sẵn sàng', () => !P_().R.B1)], [NO('M66', 'K6 bị báo dính', vb('M66'))]), NC('Y4', 'khóa máy 1', () => !S.Y.B1), NC('X21', 'K5 không hút', () => !S.X.X21)], end: [{ t: 'coil', tag: 'Y5', terms: 'K6 · máy thổi khí 2', f: yo('B2') }] },
  { title: 'E5 · Bơm bùn tuần hoàn (bể lắng → bể aerotank) theo lịch M30', ser: [NO('X7', 'SA4 Tự động', xi('X7')), NC('M4', 'lỗi M4', () => !P_().F.P3), NO('M0', 'sẵn sàng', () => P_().M0), NO('T65', 'tới lượt', vb('T65')), NO('M30', 'đến giờ', () => P_().M30)], end: [{ t: 'coil', tag: 'Y3', terms: 'K4 · bơm bùn', f: yo('P3') }] },
  { title: 'E6 · Motor khuấy bồn hóa chất 2 theo lịch M31', ser: [NO('X14', 'SA9 Tự động', xi('X14')), NC('M9', 'lỗi M9', () => !P_().F.MX), NO('M0', 'sẵn sàng', () => P_().M0), NO('T66', 'tới lượt', vb('T66')), NO('M31', 'đến giờ', () => P_().M31)], end: [{ t: 'coil', tag: 'Y10', terms: 'K9 · khuấy hóa chất', f: yo('MX') }] },
  { title: 'E7 · Bơm cột lọc A, B chạy song song theo phao LS3; bơm B vào sau bơm A 3 giây', ser: [NO('X26', 'SA10 Tự động', xi('X26')), NC('M10', 'lỗi A', () => !P_().F.P4A), NO('M0', 'sẵn sàng', () => P_().M0), NO('T61', 'tới lượt', vb('T61')), NO('M82', 'phao LS3', vb('M82'))], end: [{ t: 'coil', tag: 'Y11', terms: 'K10 · bơm cột lọc A', f: yo('P4A') }] },
  { title: null, ser: [NO('M82', 'phao LS3', vb('M82')), NO('T61', 'tới lượt', vb('T61'))], end: [{ t: 'box', tag: 'TMR T69 K30 K100', terms: 'chờ 3 s', f: () => !!(V && V.word('T69')) }] },
  { title: null, ser: [NO('X27', 'SA11 Tự động', xi('X27')), NC('M11', 'lỗi B', () => !P_().F.P4B), NO('M0', 'sẵn sàng', () => P_().M0), NO('M82', 'phao LS3', vb('M82')), NO('T69', 'sau bơm A 3 s', vb('T69'))], end: [{ t: 'coil', tag: 'Y12', terms: 'K11 · bơm cột lọc B', f: yo('P4B') }] },
  { title: 'F1 · Cảnh báo bơm hố gom chạy liền quá HD2 phút (phao kẹt): C2 đếm phút, K1 nhả thì đếm lại', ser: [NO('X15', 'K1 hút', xi('X15')), NO('SM014 ↑', 'xung 1 phút', () => plcOn())], end: [{ t: 'box', tag: 'CNT C2 HD2', terms: 'đếm phút', f: () => P_().c2 > 0 }] },
  { title: null, ser: [NO('C2', 'đủ HD2 phút', () => P_().M52)], end: [{ t: 'coil', tag: 'M52', terms: 'cảnh báo trên màn', f: () => P_().M52 }] },
  { title: 'F2 · Cảnh báo bể khử trùng ở mức cao liền quá HD3 phút: C3 đếm phút phao LS3 nổi, phao chìm thì đếm lại', ser: [NO('X32', 'phao LS3', xi('X32')), NO('SM014 ↑', 'xung 1 phút', () => plcOn())], end: [{ t: 'box', tag: 'CNT C3 HD3', terms: 'đếm phút', f: () => P_().c3 > 0 }] },
  { title: null, ser: [NO('C3', 'đủ HD3 phút', () => P_().M53)], end: [{ t: 'coil', tag: 'M53', terms: 'cảnh báo trên màn', f: () => P_().M53 }] },
  { title: 'F3 · Cảnh báo bể điều hòa ở mức cao liền quá HD4 phút (bơm không lên nước, phao kẹt cao)', ser: [NO('X1', 'phao LS2', xi('X1')), NO('SM014 ↑', 'xung 1 phút', () => plcOn())], end: [{ t: 'box', tag: 'CNT C4 HD4', terms: 'đếm phút', f: () => !!(V && V.word('C4')) }] },
  { title: null, ser: [NO('C4', 'đủ HD4 phút', vb('C4'))], end: [{ t: 'coil', tag: 'M55', terms: 'cảnh báo trên màn', f: vb('M55') }] },
  { title: 'F4 · Bơm theo phao quá HD5 phút (24 giờ) không chạy lần nào: nghi phao đứt dây (ví dụ bơm hố gom)', note: 'C6: bơm điều hòa (X16, X17) · C7: bơm cột lọc (X30, X31) · bơm chạy 1 lần thì đếm lại', ser: [NO('M0', 'sẵn sàng', () => P_().M0), NC('X15', 'K1 không hút', () => plcOn() && !S.X.X15), NO('SM014 ↑', 'xung 1 phút', () => plcOn())], end: [{ t: 'box', tag: 'CNT C5 HD5', terms: 'đếm phút', f: () => !!(V && V.word('C5')) }] },
  { title: null, ser: [PAR([NO('C5', 'hố gom', vb('C5'))], [NO('C6', 'điều hòa', vb('C6'))], [NO('C7', 'cột lọc', vb('C7'))])], end: [{ t: 'coil', tag: 'M56', terms: 'kiểm tra phao', f: vb('M56') }] },
  { title: 'F5 · Không máy thổi khí nào chạy quá 30 phút (quên gạt công tắc, 2 máy cùng lỗi)', ser: [NO('M0', 'sẵn sàng', () => P_().M0), NC('X21', 'K5 nhả', () => plcOn() && !S.X.X21), NC('X22', 'K6 nhả', () => plcOn() && !S.X.X22), NO('SM014 ↑', 'xung 1 phút', () => plcOn())], end: [{ t: 'box', tag: 'CNT C8 K30', terms: 'đếm phút', f: () => !!(V && V.word('C8')) }] },
  { title: null, ser: [NO('C8', 'đủ 30 phút', vb('C8'))], end: [{ t: 'coil', tag: 'M59', terms: 'cảnh báo trên màn', f: vb('M59') }] },
  { title: 'G · Đếm giờ chạy (ví dụ motor 1): mỗi phút K1 hút cộng 1 vào HD101, đủ 60 thì cộng 1 giờ vào HD100', note: 'Motor 2–11: HD102/HD103 … HD120/HD121 · số lần chạy HD130–HD140 (LDP X15 → INC HD130)', ser: [NO('X15', 'K1 hút', xi('X15')), NO('SM014 ↑', 'mỗi phút', () => false)], end: [{ t: 'box', tag: 'INC HD101', terms: 'phút' }] }
];

ladder('dPrg', PROG, { title: 'Bản vẽ 5 · Chương trình PLC (dạng thang)', sub: 'Khớp với danh sách lệnh bên dưới · XD3-48R-E', rail: 'Thanh nguồn trái của chương trình', power: () => plcOn(), cls: 'vprg', noN: true, xc: 820 });

$('fT').innerHTML = MOT.map(m => `<tr><td>${esc(m.name)}</td><td>${m.y}</td><td>${m.xf}</td><td>${m.tf} K30</td><td>${m.mf}</td></tr>`).join('');

/* ---------- bảng I/O ---------- */
{
  const tb = $('ioT');
  const rows = [
    ...XALL.map(a => { const i = IN.find(q => q.a === a); return i ? { a, dev: i.dev + ' · ' + i.via, w: i.w, txt: i.txt, f: () => !!S.X[a] } : { a, dev: 'Dự phòng', w: '', txt: '', f: () => false, spare: 1 }; }),
    ...OUT.map(o => ({ a: o.a, dev: o.dev, w: `${o.w} → SA${o.m.n}:33`, txt: 'Cho contactor hút (qua SA Tự động)', f: () => !!S.Y[o.m.id] })),
    ...YALL.filter(a => !OUT.some(o => o.a === a)).map(a => ({ a, dev: 'Dự phòng', w: '', txt: '', f: () => false, spare: 1 }))
  ];
  tb.innerHTML = rows.map((r, k) => `<tr class="${r.spare ? 'unused' : ''}"><td>${r.a}</td><td>${esc(r.dev)}</td><td>${esc(r.w)}</td><td>${esc(r.txt)}</td><td><span class="dot" id="io${k}"></span></td></tr>`).join('');
  window.__IOROWS = rows;
}

/* ---------- bên trong tủ ---------- */
const IN_ = $('inside');
R(IN_, 0, 0, 1200, 530, { class: 'bp' });
[110, 290, 422].forEach(y => R(IN_, 20, y - 11, 1160, 22, { class: 'rail', rx: 3 }));
const inG = G(IN_);
const lab = (x, y, s, c, a) => TX(inG, x, y, s, Object.assign({ class: c }, a || {}));
const led = (x, y, r) => mk('circle', { cx: x, cy: y, r: r || 6, class: 'led' }, inG);
R(inG, 24, 40, 86, 140, { class: 'dv cbx', rx: 6 });
lab(67, 70, 'QF0', 'i-w', { 'text-anchor': 'middle' }); lab(67, 88, '3P 30A', 'i-w', { 'text-anchor': 'middle' });
const mccbK = R(inG, 55, 104, 24, 40, { rx: 4, fill: '#f1f3f5' });
const fuses = [];
['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'].forEach((f, i) => {
  const x = 118 + i * 21;
  R(inG, x, 58, 18, 104, { class: 'dv wht', rx: 3 });
  fuses.push(R(inG, x + 3, 78, 12, 52, { rx: 2, fill: '#ced4da' }));
  lab(x + 9, 176, f, 'i-n ext', { 'text-anchor': 'middle', style: 'font-size:12px' });
});
lab(190, 196, 'Cầu chì', 'i-s ext', { 'text-anchor': 'middle' });
R(inG, 270, 50, 58, 120, { class: 'dv wht', rx: 5 });
lab(299, 74, 'KP', 'i-n', { 'text-anchor': 'middle' });
const rmUn = led(287, 98), rmR = led(311, 98);
lab(299, 196, 'Bảo vệ pha', 'i-s ext', { 'text-anchor': 'middle' });
/* PLC */
R(inG, 346, 40, 400, 140, { class: 'dv plc', rx: 6 });
R(inG, 346, 40, 400, 22, { class: 'plcfront', rx: 6 });
lab(360, 56, 'XINJE XD3-48R-E', 'i-w');
const pLed = { PWR: led(640, 51, 4.5), RUN: led(680, 51, 4.5), ERR: led(720, 51, 4.5) };
lab(630, 55, 'PWR', 'i-w', { 'text-anchor': 'end', style: 'font-size:10px' }); lab(670, 55, 'RUN', 'i-w', { 'text-anchor': 'end', style: 'font-size:10px' }); lab(710, 55, 'ERR', 'i-w', { 'text-anchor': 'end', style: 'font-size:10px' });
const xLed = {}, yLed = {};
XALL.forEach((a, i) => { const r = Math.floor(i / 14), c = i % 14; const x = 372 + c * 26, y = 76 + r * 24; xLed[a] = led(x, y, 5); lab(x, y + 15, a, 'i-s', { 'text-anchor': 'middle', style: 'font-size:8px' }); });
YALL.forEach((a, i) => { const r = Math.floor(i / 10), c = i % 10; const x = 372 + c * 26, y = 134 + r * 22; yLed[a] = led(x, y, 5); lab(x, y + 14, a, 'i-s', { 'text-anchor': 'middle', style: 'font-size:8px' }); });
lab(656, 140, 'Y: ngõ ra', 'i-s'); lab(656, 154, 'rơ le 220V', 'i-s');
lab(546, 196, 'PLC · đèn X sáng khi có tín hiệu vào, đèn Y sáng khi PLC cho chạy', 'i-s ext', { 'text-anchor': 'middle' });
/* nguồn 24V */
R(inG, 760, 50, 70, 120, { class: 'dv wht', rx: 5 });
lab(795, 74, 'PS1', 'i-n', { 'text-anchor': 'middle' }); lab(795, 92, '24VDC', 'i-s', { 'text-anchor': 'middle' });
const psLed = led(795, 118, 5);
lab(795, 196, 'Nguồn 24V', 'i-s ext', { 'text-anchor': 'middle' });
R(inG, 846, 44, 150, 130, { class: 'dv wht', rx: 6 });
lab(921, 64, 'TF · cầu đấu phao', 'i-n', { 'text-anchor': 'middle' });
['1-2 phao LS1 → X0', '3-4 phao LS2 → X1', '5-6 phao LS3 → X32'].forEach((t, i) => { R(inG, 856, 76 + i * 28, 130, 22, { class: 'term', rx: 2 }); lab(921, 91 + i * 28, t, 'i-s', { 'text-anchor': 'middle' }); });
lab(921, 196, 'Cầu đấu 24V', 'i-s ext', { 'text-anchor': 'middle' });
/* thermostat TH1 nối tiếp quạt */
R(inG, 1012, 60, 40, 90, { class: 'dv wht', rx: 5 });
lab(1032, 80, 'TH1', 'i-n', { 'text-anchor': 'middle', style: 'font-size:13px' });
const thLed = led(1032, 104, 5);
const thTx = lab(1032, 132, '', 'i-s', { 'text-anchor': 'middle', style: 'font-size:10px' });
R(inG, 1060, 60, 90, 90, { class: 'dv wht', rx: 6 });
mk('circle', { cx: 1105, cy: 105, r: 30, fill: '#e9ecef', stroke: '#868e96' }, inG);
const fanB = mk('g', { class: 'fan' }, inG);
[0, 120, 240].forEach(a => mk('path', { d: 'M1105 105 l-6 -24 a12 12 0 0 1 12 0 z', fill: '#868e96', transform: `rotate(${a} 1105 105)` }, fanB));
lab(1081, 196, 'Thermostat, quạt hút', 'i-s ext', { 'text-anchor': 'middle' });
const inM = {};
MOT.forEach((m, i) => {
  const cx = 60 + i * 108;
  R(inG, cx - 38, 210, 76, 96, { class: 'dv con', rx: 6 });
  lab(cx - 30, 230, `K${m.n}`, 'i-n');
  const coil = R(inG, cx + 4, 240, 22, 40, { class: 'coil', rx: 3 });
  const kTx = lab(cx - 16, 296, 'MC-9b', 'i-s', { 'text-anchor': 'middle', style: 'font-size:11px' });
  const olB = R(inG, cx - 38, 312, 76, 62, { class: 'dv olr', rx: 6 });
  mk('title', {}, olB, `OL${m.n} – bấm để giả lập quá tải / reset`);
  lab(cx, 338, `OL${m.n}`, 'i-n', { 'text-anchor': 'middle' });
  const olTx = lab(cx, 360, '', 'i-s', { 'text-anchor': 'middle' });
  olB.addEventListener('click', () => { S.ol[m.id] = !S.ol[m.id]; syncInputs(); });
  ['U', 'V', 'W', 'PE'].forEach((t, j) => { R(inG, cx - 40 + j * 20, 410, 18, 26, { class: 'term', rx: 2 }); lab(cx - 31 + j * 20, 427, t, 'i-s', { 'text-anchor': 'middle', style: 'font-size:10px' }); });
  lab(cx, 458, m.name, 'i-n ext', { 'text-anchor': 'middle', style: 'font-size:12px' });
  inM[m.id] = { coil, olB, olTx, kTx };
});
lab(600, 492, 'Sơ đồ khối để xem trạng thái · bố trí thật trên 5 hàng ray của vỏ 1200 × 600 × 350 xem mục Đi dây trong tủ và trang vỏ tủ', 'i-s ext', { 'text-anchor': 'middle', style: 'font-size:13px' });
lab(600, 512, 'Chưa vẽ ở đây: 3 module XD-E4AD cạnh PLC, cầu đấu TA trạm đo, TB · TN, TC · màn TG765 gắn trên cửa tủ', 'i-s ext', { 'text-anchor': 'middle', style: 'font-size:13px' });

/* ---------- render ---------- */
const HOOKS = [];
function render() {
  HOOKS.forEach(f => f());
  const K = S.K, T = tod(), pOK = phOK();
  $('simClock').textContent = hms(T);
  $('ph1').classList.toggle('on', S.cb); $('ph2').classList.toggle('on', S.cb); $('ph3').classList.toggle('on', S.cb && !S.lossL3);
  $('estop').setAttribute('aria-pressed', String(S.estop));
  $('esTx').textContent = S.estop ? 'SB0 · đang nhấn, bấm lại để nhả' : 'SB0 · bấm để nhấn, bấm lại để nhả';
  MOT.forEach(m => {
    $('lg-' + m.id).classList.toggle('on', K[m.id]);
    $('lr-' + m.id).classList.toggle('on', ctrl() && S.ol[m.id]);
    $('kn-' + m.id).dataset.p = S.sel[m.id];
    document.querySelectorAll(`button[data-id="${m.id}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === S.sel[m.id])));
  });
  $('qinTx').textContent = S.qin.toFixed(1).replace('.', ',') + ' m³/h';
  $('lvHg').style.width = S.hg.toFixed(1) + '%'; $('lvHgTx').textContent = Math.round(S.hg) + '%';
  $('lvDh').style.width = S.dh.toFixed(1) + '%'; $('lvDhTx').textContent = Math.round(S.dh) + '%';
  $('lvKt').style.width = S.kt.toFixed(1) + '%'; $('lvKtTx').textContent = Math.round(S.kt) + '%';

  WIRES.forEach(w => { const on = w.live(); w.el.setAttribute('class', 'w0 ' + w.extra + (on && w.on && w.on !== 'v' ? ' ' + w.on : '') + (w.on === 'v' && !on ? ' dead' : '')); });
  BR.forEach(b => {
    const on = b.f();
    if (b.blade) {
      const [x1, y1, x2, y2, x3, y3] = b.blade;
      b.el.setAttribute('x1', x1); b.el.setAttribute('y1', y1);
      b.el.setAttribute('x2', on ? x2 : x3); b.el.setAttribute('y2', on ? y2 : y3);
    } else b.el.classList.toggle('on', on);
  });
  FILL.forEach(f => f.el.setAttribute('class', f.base + (f.f() ? ' ' + f.cls : '')));
  LADDERS.forEach(L => {
    LC = L.cls;
    const p = L.power();
    L.rail.setAttribute('class', 'w0 thick' + (p ? ' ' + LC : ''));
    L.RUNGS.forEach(rg => {
      const out = evalSeries(rg.ser, p);
      setW(rg.toJ, out);
      if (rg.jc) setW(rg.jc, out);
      rg.endEls.forEach(e => {
        setW(e.a, out);
        const st = e.f ? e.f() : out;
        e.sym.setAttribute('class', (e.t === 'lamp' ? 'lampc' : 'coilc') + (st ? (e.col === 'r' ? ' onr' : ' on') : ''));
      });
    });
  });
  (window.__IOROWS || []).forEach((r, k) => { const d = $('io' + k); if (d) d.classList.toggle('on', plcOn() && r.f()); });

  mccbK.setAttribute('y', S.cb ? 104 : 128);
  fuses.forEach((f, i) => f.setAttribute('fill', (i === 4 && !S.f5ok) || (i === 5 && !S.f6ok) ? '#e03131' : S.cb && !(i === 2 && S.lossL3) ? '#e9ecef' : '#868e96'));
  thLed.setAttribute('class', 'led' + (fanOn() ? ' g' : '')); thTx.textContent = S.tTu + ' °C';
  rmUn.setAttribute('class', 'led' + (S.cb ? ' g' : ''));
  rmR.setAttribute('class', 'led' + (pOK ? ' y' : ''));
  fanB.setAttribute('class', fanOn() ? 'fan spin' : 'fan');
  pLed.PWR.setAttribute('class', 'led' + (plcOn() ? ' g' : '')); pLed.RUN.setAttribute('class', 'led' + (plcOn() ? ' g' : ''));
  pLed.ERR.setAttribute('class', 'led' + (plcOn() && MOT.some(m => S.plc.F[m.id] || S.plc.W[m.id]) ? ' r' : ''));
  psLed.setAttribute('class', 'led' + (plcOn() ? ' g' : ''));
  XALL.forEach(a => xLed[a].setAttribute('class', 'led' + (plcOn() && S.X[a] ? ' y' : '')));
  YALL.forEach((a, i) => { const m = MOT[i]; yLed[a].setAttribute('class', 'led' + (m && plcOn() && S.Y[m.id] ? ' y' : '')); });
  MOT.forEach(m => {
    inM[m.id].coil.setAttribute('class', 'coil' + (K[m.id] ? ' on' : ''));
    inM[m.id].olB.setAttribute('class', 'dv olr' + (S.ol[m.id] ? ' trip' : ''));
    inM[m.id].olTx.textContent = S.ol[m.id] ? 'Đã nhảy' : 'MT-32';
    inM[m.id].kTx.textContent = S.weld[m.id] ? 'DÍNH' : S.coil[m.id] ? 'cuộn đứt' : 'MC-9b';
    inM[m.id].kTx.setAttribute('class', 'i-s' + (S.weld[m.id] || S.coil[m.id] ? ' bad' : ''));
  });
}

let last = performance.now(), acc = 0;
function frame2(t) {
  const real = Math.min(0.1, Math.max(0, (t - last) / 1000));
  last = t;
  run(real * S.speed);
  acc += real;
  if (acc >= 0.05) { acc = 0; render(); }
  requestAnimationFrame(frame2);
}
window.SIM = { get S() { return S; }, get vplc() { return vReady(); }, newPlc: () => { V = null; return vReady(); }, WIRES, run, render, syncInputs, ctrl, phOK, plcOn, fanOn, f6On, thermo, TH_ON, TH_OFF, tod, clockArr, clockGet, clockSet, clkBad, MOT, IN, OUT, XALL, YALL, byId, schP3, schMX, resetFaults,
  hooks: HOOKS, onReset: HOOKS_RESET, h: { mk, R, TX, G, LN, hms, hm, clamp, esc } };
step(0); syncInputs(); render();
requestAnimationFrame(frame2);
}
