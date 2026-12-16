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

/* ---------- motor ---------- */
const MOT = [
  { id: 'P1', name: 'Bơm hố gom', sh: 'P1', kw: '0,75 kW', how: 'Phao LS1 (KF1)' },
  { id: 'P2A', name: 'Bơm điều hòa A', sh: '2A', kw: '0,75 kW', how: 'Phao LS2 + TT1 phiên A' },
  { id: 'P2B', name: 'Bơm điều hòa B', sh: '2B', kw: '0,75 kW', how: 'Phao LS2 + TT1 phiên B' },
  { id: 'P3', name: 'Bơm bùn', sh: 'P3', kw: '0,75 kW', how: 'Timer DTS-100' },
  { id: 'B1', name: 'Máy thổi khí 1', sh: 'B1', kw: '2,2 kW', how: 'TT2 phiên máy 1' },
  { id: 'B2', name: 'Máy thổi khí 2', sh: 'B2', kw: '2,2 kW', how: 'TT2 phiên máy 2' },
  { id: 'D1', name: 'Định lượng 1', sh: 'D1', kw: '0,37 kW', how: 'Hóa chất 1 vào bể anoxic, chạy theo bơm điều hòa' },
  { id: 'D2', name: 'Định lượng 2', sh: 'D2', kw: '0,37 kW', how: 'Hóa chất 2 vào bể khử trùng, chạy theo bơm điều hòa' },
  { id: 'MX', name: 'Khuấy hóa chất', sh: 'MX', kw: '0,37 kW', how: 'Timer DTS2' },
  { id: 'P4A', name: 'Bơm cột lọc A', sh: '4A', kw: '0,75 kW', how: 'Phao LS3, chạy song song với B', wp: '20' },
  { id: 'P4B', name: 'Bơm cột lọc B', sh: '4B', kw: '0,75 kW', how: 'Phao LS3, chạy song song với A', wp: '21' }
];
/* wp: đầu số dây của motor (n1, n2, n3, n9, nU …). Motor 10, 11 dùng 20x, 21x để khỏi trùng dây 101–103 của đèn pha */
MOT.forEach((m, i) => { m.n = i + 1; m.wp = m.wp || String(m.n); });
const MODE = { auto: 'Tự động', off: 'Dừng', tay: 'Tay' };
const DTS = [[8 * 3600, 8 * 3600 + 1200], [16 * 3600, 16 * 3600 + 1200]];
const DTS2 = [6, 9, 12, 15, 18, 21].map(h => [h * 3600, h * 3600 + 900]);
const now0 = new Date();
const tod0 = now0.getHours() * 3600 + now0.getMinutes() * 60 + now0.getSeconds();

const init = () => {
  const o = { t: 0, speed: 60, cb: true, lossL3: false, seqBad: false, estop: false, qin: 3,
    hg: 62, dh: 74, sb: 35, kt: 70, ls1: false, ls2: true, ls3: false, kf1: false, kf2: false, kf3: false,
    tt1: 840, tt2: 1800, set1: 20, set2: 120, o1: false, o2: false, dts: false, dts2: false,
    sel: {}, ol: {}, K: {} };
  MOT.forEach(m => { o.ol[m.id] = false; o.K[m.id] = false; o.sel[m.id] = 'auto'; });
  return o;
};
let S = init();
const tod = () => (tod0 + S.t) % 86400;
const phOK = () => S.cb && !S.lossL3 && !S.seqBad;
const ctrl = () => phOK() && !S.estop;

/* ---------- mạch rơ le (đấu cứng) ---------- */
function step(dt) {
  S.t += dt;
  const T = tod(), c = ctrl();
  S.dts = S.cb && DTS.some(([a, b]) => T >= a && T < b);
  S.dts2 = S.cb && DTS2.some(([a, b]) => T >= a && T < b);
  if (S.hg >= 80) S.ls1 = true; else if (S.hg <= 25) S.ls1 = false;
  if (S.dh >= 70) S.ls2 = true; else if (S.dh <= 30) S.ls2 = false;
  if (S.kt >= 80) S.ls3 = true; else if (S.kt <= 25) S.ls3 = false;
  S.kf1 = c && S.ls1; S.kf2 = c && S.ls2; S.kf3 = c && S.ls3;
  if (c) { S.tt1 += dt; S.tt2 += dt; } else { S.tt1 = 0; S.tt2 = 0; }
  S.o1 = c && (S.tt1 % (2 * S.set1 * 60)) >= S.set1 * 60;
  S.o2 = c && (S.tt2 % (2 * S.set2 * 60)) >= S.set2 * 60;
  const K = S.K;
  const A = { P1: S.kf1, P2A: S.kf2 && !S.o1, P2B: S.kf2 && S.o1, P3: S.dts, B1: c && !S.o2, B2: S.o2, MX: S.dts2, P4A: S.kf3, P4B: S.kf3 };
  const want = id => c && !S.ol[id] && ((S.sel[id] === 'auto' && A[id]) || S.sel[id] === 'tay');
  K.P1 = want('P1'); K.P3 = want('P3'); K.MX = want('MX'); K.P4A = want('P4A'); K.P4B = want('P4B');
  for (let i = 0; i < 2; i++) {
    K.P2A = want('P2A') && !K.P2B; K.P2B = want('P2B') && !K.P2A;
    K.B1 = want('B1') && !K.B2; K.B2 = want('B2') && !K.B1;
  }
  A.D1 = A.D2 = K.P2A || K.P2B;
  K.D1 = want('D1'); K.D2 = want('D2');
  const h = dt / 3600;
  S.hg = clamp(S.hg + (S.qin - (K.P1 ? 8 : 0)) * h / 2 * 100, 0, 100);
  S.dh = clamp(S.dh + ((K.P1 ? 8 : 0) - (K.P2A || K.P2B ? 6 : 0)) * h / 15 * 100, 0, 100);
  S.sb = clamp(S.sb + (K.P3 ? 3 : 0) * h / 8 * 100 - 1.2 * h, 0, 100);
  /* bể khử trùng 3 m³: nước qua bể anoxic, bể aerotank, bể lắng chảy tràn sang khi bơm điều hòa chạy; mỗi bơm cột lọc 6 m³/h, 2 bơm chạy song song */
  S.kt = clamp(S.kt + ((K.P2A || K.P2B ? 6 : 0) - (K.P4A ? 6 : 0) - (K.P4B ? 6 : 0)) * h / 3 * 100, 0, 100);
}
function run(sec) { let r = sec; while (r > 0) { const d = Math.min(10, r); step(d); r -= d; } }

/* ---------- cửa tủ ---------- */
const dm = $('doorMotors');
dm.innerHTML = MOT.map(m => `<div class="mc">
  <div class="np">${m.name}</div>
  <div class="lamps"><span class="lamp g" id="lg-${m.id}" title="HG${m.n} – đèn chạy"></span><span class="lamp r" id="lr-${m.id}" title="HR${m.n} – đèn lỗi 220V"></span></div>
  <div class="sel3"><i class="knob" id="kn-${m.id}" data-p="auto" aria-hidden="true"></i>
    <div class="pos" role="radiogroup" aria-label="Công tắc SA${m.n} ${m.name}">
      <button type="button" data-id="${m.id}" data-p="auto" aria-pressed="true" title="Tự động">TĐ</button><button type="button" data-id="${m.id}" data-p="off" aria-pressed="false" title="Dừng">0</button><button type="button" data-id="${m.id}" data-p="tay" aria-pressed="false" title="Tay">Tay</button>
    </div></div>
  <div class="tag">SA${m.n} · K${m.n} · OL${m.n}</div></div>`).join('');
dm.addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (b) S.sel[b.dataset.id] = b.dataset.p; });
$('estop').addEventListener('click', () => { S.estop = !S.estop; });

/* ---------- bảng mô phỏng ---------- */
$('olGrid').innerHTML = MOT.map(m => `<label class="sw warn"><input type="checkbox" data-ol="${m.id}"> OL${m.n} ${m.sh}</label>`).join('');
$('olGrid').addEventListener('change', e => { const id = e.target.dataset.ol; if (id) S.ol[id] = e.target.checked; });
$('swCb').addEventListener('change', e => { S.cb = e.target.checked; });
$('swL3').addEventListener('change', e => { S.lossL3 = e.target.checked; });
$('swSeq').addEventListener('change', e => { S.seqBad = e.target.checked; });
$('speed').addEventListener('change', e => { S.speed = +e.target.value || 60; });
$('qin').addEventListener('input', e => { S.qin = +e.target.value; });
$('t1').addEventListener('change', e => { const v = clamp(Math.round(+e.target.value || 20), 1, 120); e.target.value = v; S.set1 = v; });
$('t2').addEventListener('change', e => { const v = clamp(Math.round(+e.target.value || 120), 10, 600); e.target.value = v; S.set2 = v; });
$('skip10').addEventListener('click', () => run(600));
const skipTo = list => {
  const T = tod(); let best = Infinity;
  for (const [a] of list) { let d = a - T; if (d <= 0) d += 86400; best = Math.min(best, d); }
  run(Math.max(0, best - 10));
};
$('skipDts').addEventListener('click', () => skipTo(DTS));
$('skipMx').addEventListener('click', () => skipTo(DTS2));
$('reset').addEventListener('click', () => { const sp = S.speed; S = init(); S.speed = sp; syncInputs(); });
function syncInputs() {
  $('swCb').checked = S.cb; $('swL3').checked = S.lossL3; $('swSeq').checked = S.seqBad;
  $('qin').value = S.qin; $('t1').value = S.set1; $('t2').value = S.set2;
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
  R(svg, w - 330, h - 50, 322, 42, { class: 'frame' });
  TX(svg, w - 320, h - 30, title, { class: 'tb-t' });
  TX(svg, w - 320, h - 14, sub, { class: 'tb-s' });
}
/* tiếp điểm nằm ngang: x là đầu trái, rộng 40 */
function hContact(p, x, y, nc, f) {
  LN(p, x, y - 10, x, y + 10, 'sym'); LN(p, x + 16, y - 10, x + 16, y + 10, 'sym');
  if (nc) LN(p, x - 4, y + 12, x + 20, y - 12, 'sym');
  bridge(p, x + 2, y, x + 14, y, f);
}
/* tiếp điểm nằm dọc: y là đầu trên */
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
  const X0 = [60, 76, 92];
  X0.forEach((x, i) => {
    wire(g, [[x, 40], [x, 70]], () => !(i === 2 && S.lossL3), 'v', pc[i] + ' thick');
    LN(g, x - 5, 70, x + 5, 70, 'sym');
    const b = mk('line', { x1: x, y1: 92, x2: x, y2: 72, class: 'sym' }, g); b.dataset.k = 'qf0';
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
    TX(g, x0 - 8, 400, 'X1', { class: 'd-tag', 'text-anchor': 'end' });
    TX(g, x0 + 24, 414, 'U V W PE', { class: 'd-trm', 'text-anchor': 'middle', style: 'font-size:10px' });
    const mc = mk('circle', { cx: x0 + 16, cy: 460, r: 28, class: 'm-c' }, g);
    fillOn(mc, () => S.K[m.id], 'm-c');
    TX(g, x0 + 16, 458, 'M', { class: 'd-tag', 'text-anchor': 'middle', style: 'font-size:15px' });
    TX(g, x0 + 16, 474, '3~', { class: 'd-trm', 'text-anchor': 'middle' });
    TX(g, x0 + 16, 506, m.name, { class: 'd-tag', 'text-anchor': 'middle' });
    TX(g, x0 + 16, 521, `M${m.n} · ${m.kw}`, { class: 'd-trm', 'text-anchor': 'middle' });
  });
}

/* ---------- bản vẽ 2: nguồn, bảo vệ ---------- */
{
  const s = $('dSup');
  frame(s, 1200, 400, 'Bản vẽ 2 · Nguồn và bảo vệ', 'Cầu chì F1–F5 · rơ le bảo vệ pha KP · 2 timer DTS-100 · quạt');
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
  /* mạch điều khiển */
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
  TX(g, 434, 238, 'dừng khẩn', { class: 'd-trm' });
  wire(g, [[420, 228], [420, 300]], () => ctrl(), 'v220');
  TX(g, 426, 270, '3', { class: 'd-wn' });
  TX(g, 420, 318, '↓ dây 3: mạch điều khiển', { class: 'd-out', 'text-anchor': 'middle' });
  TX(g, 420, 334, '(bản vẽ 3)', { class: 'd-out', 'text-anchor': 'middle' });
  /* F5: 2 timer DTS-100 và quạt hút */
  dot(g, 640, 40);
  wire(g, [[640, 40], [640, 110]], () => S.cb, 'v220');
  fuse(640, 110, 'F5', '2A');
  wire(g, [[640, 140], [640, 160], [760, 160], [760, 180]], () => S.cb, 'v220');
  TX(g, 646, 156, '105', { class: 'd-wn' });
  dot(g, 640, 160);
  wire(g, [[640, 160], [600, 160], [600, 180]], () => S.cb, 'v220');
  const dtsb = R(g, 555, 180, 90, 54, { class: 'd-box' }); fillOn(dtsb, () => S.dts, 'd-box');
  TX(g, 600, 202, 'DTS1', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 600, 218, 'bơm bùn · L – N', { class: 'd-trm', 'text-anchor': 'middle' });
  dot(g, 625, 88); wire(g, [[625, 88], [625, 180]], () => true, '', 'pN');
  TX(g, 600, 252, 'tiếp điểm ra ở bản vẽ 3', { class: 'd-trm', 'text-anchor': 'middle' });
  const fanb = R(g, 715, 180, 90, 54, { class: 'd-box' }); fillOn(fanb, () => S.cb, 'd-box');
  TX(g, 760, 202, 'Quạt hút', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 760, 218, '220V', { class: 'd-trm', 'text-anchor': 'middle' });
  dot(g, 785, 88); wire(g, [[785, 88], [785, 180]], () => true, '', 'pN');
  dot(g, 760, 160);
  wire(g, [[760, 160], [920, 160], [920, 180]], () => S.cb, 'v220');
  const dts2b = R(g, 875, 180, 90, 54, { class: 'd-box' }); fillOn(dts2b, () => S.dts2, 'd-box');
  TX(g, 920, 202, 'DTS2', { class: 'd-tag', 'text-anchor': 'middle' });
  TX(g, 920, 218, 'khuấy · L – N', { class: 'd-trm', 'text-anchor': 'middle' });
  dot(g, 945, 88); wire(g, [[945, 88], [945, 180]], () => true, '', 'pN');
  TX(g, 920, 252, 'tiếp điểm ra ở bản vẽ 3', { class: 'd-trm', 'text-anchor': 'middle' });
}

/* ---------- bản vẽ 3: mạch điều khiển 220V (thang) ---------- */
const NO = (tag, terms, f, w) => ({ t: 'no', tag, terms, f, w });
const NC = (tag, terms, f, w) => ({ t: 'nc', tag, terms, f, w });
const LINK = (w, f) => ({ t: 'link', w, f });
const PAR = (...b) => ({ t: 'par', b });
const MR = (id, autoBr, il) => {
  const m = MOT.find(q => q.id === id), n = m.n, p = m.wp;
  const tay = [NO(`SA${n} Tay`, '23-24', () => S.sel[id] === 'tay')];
  const auto = [...autoBr, NO(`SA${n} Tự động`, '13-14', () => S.sel[id] === 'auto', `${p}1`)];
  const ser = [autoBr[0] && autoBr[0].t === 'link' ? PAR(tay, auto) : PAR(auto, tay)];
  if (il) ser.push(il);
  ser.push(NC(`OL${n}`, '95-96', () => !S.ol[id], `${p}3`));
  return { title: `${m.name} (M${n}) · công tắc SA${n}`, ser, end: [{ t: 'coil', tag: `K${n}`, terms: 'A1-A2' }, { t: 'lamp', tag: `HG${n}`, terms: 'đèn xanh' }] };
};
const RUNGS = [
  { title: 'Rơ le phao hố gom KF1 (MY2N)', ser: [NO('Phao LS1', 'X2:1-2', () => S.ls1, '4')], end: [{ t: 'coil', tag: 'KF1', terms: '13-14' }] },
  { title: 'Rơ le phao bể điều hòa KF2 (MY2N)', ser: [NO('Phao LS2', 'X2:3-4', () => S.ls2, '5')], end: [{ t: 'coil', tag: 'KF2', terms: '13-14' }] },
  { title: 'Rơ le phao bể khử trùng KF3 (MY2N)', ser: [NO('Phao LS3', 'X2:5-6', () => S.ls3, '6')], end: [{ t: 'coil', tag: 'KF3', terms: '13-14' }] },
  { title: 'Timer đôi TT1 (H3CR-F8) – luân phiên bơm điều hòa', ser: [], end: [{ t: 'tmr', tag: 'TT1', terms: '2-7' }] },
  { title: 'Timer đôi TT2 (H3CR-F8) – luân phiên máy thổi khí', ser: [], end: [{ t: 'tmr', tag: 'TT2', terms: '2-7' }] },
  { title: 'Cấp dây 20 vào chân chung 8 của TT1', ser: [NO('KF2', '9-5', () => S.kf2, '20')], out: 'dây 20 → TT1 chân 8' },
  { title: 'Cấp dây 200 cho 2 bơm cột lọc (chạy song song)', ser: [NO('KF3', '9-5', () => S.kf3, '200')], out: 'dây 200 → SA10, SA11 chân 13' },
  { title: 'Cấp dây 70 cho 2 bơm định lượng', ser: [PAR([NO('K2', '53-54', () => S.K.P2A)], [NO('K3', '53-54', () => S.K.P2B)])], out: 'dây 70 → SA7, SA8 chân 13' },
  MR('P1', [NO('KF1', '9-5', () => S.kf1, '10')]),
  MR('P2A', [LINK('20', () => ctrl() && S.kf2), NC('TT1', '8-5', () => !S.o1, '24')], NC('K3', '21-22', () => !S.K.P2B, '22')),
  MR('P2B', [LINK('20', () => ctrl() && S.kf2), NO('TT1', '8-6', () => S.o1, '34')], NC('K2', '21-22', () => !S.K.P2A, '32')),
  MR('P3', [NO('DTS1', 'tiếp điểm ra', () => S.dts, '40')]),
  MR('B1', [NC('TT2', '8-5', () => !S.o2, '50')], NC('K6', '21-22', () => !S.K.B2, '52')),
  MR('B2', [NO('TT2', '8-6', () => S.o2, '60')], NC('K5', '21-22', () => !S.K.B1, '62')),
  MR('D1', [LINK('70', () => ctrl() && (S.K.P2A || S.K.P2B))]),
  MR('D2', [LINK('70', () => ctrl() && (S.K.P2A || S.K.P2B))]),
  MR('MX', [NO('DTS2', 'tiếp điểm ra', () => S.dts2, '90')]),
  MR('P4A', [LINK('200', () => ctrl() && S.kf3)]),
  MR('P4B', [LINK('200', () => ctrl() && S.kf3)]),
  ...MOT.map((m, i) => ({ title: i === 0 ? `Đèn báo lỗi quá tải HR1–HR${MOT.length} (đèn đỏ 220V)` : null, ser: [NO(`OL${m.n}`, '97-98', () => S.ol[m.id], `${m.wp}9`)],
    end: [{ t: 'lamp', tag: `HR${m.n}`, terms: 'đèn đỏ', col: 'r' }] }))
];
/* đánh lại số dây cho động cơ: n1 sau công tắc, n3 sau OL */
const LAD = { EW: 104, RH: 64, PAD: 14, XL: 50, XR: 1150, XC: 980 };
const LADW = [];
function measure(ser) {
  let w = 0, rows = 1;
  for (const e of ser) {
    if (e.t === 'par') { e.ms = e.b.map(measure); e.w2 = Math.max(...e.ms.map(q => q.w)); e.rows = e.ms.reduce((a, q) => a + q.rows, 0); w += e.w2 + 2 * LAD.PAD; rows = Math.max(rows, e.rows); }
    else w += LAD.EW;
  }
  return { w, rows };
}
function drawSeries(g, ser, x, y, conn) {
  const segs = [];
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
        const end = drawSeries(g, br, xj1, by, !isLink);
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
      TX(g, x + 34, y + 4, `dây ${e.w}`, { class: 'd-out', 'text-anchor': 'middle' });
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
const setW = (el, on) => { if (el) el.setAttribute('class', 'w0' + (on ? ' v220' : '')); };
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
{
  const s = $('dLad');
  const g = G(s);
  let y = 84;
  RUNGS.forEach(rg => {
    rg.m = measure(rg.ser);
    const rows = Math.max(rg.m.rows, rg.end ? rg.end.length : 1);
    if (rg.title) TX(g, LAD.XL + 12, y - 42, rg.title, { class: 'd-ttl' });
    const xe = drawSeries(g, rg.ser, LAD.XL, y, true);
    rg.y = y;
    rg.toJ = mk('path', { d: `M${xe} ${y} L${rg.out ? LAD.XR - 190 : LAD.XC} ${y}`, class: 'w0' }, g);
    if (rg.out) {
      TX(g, LAD.XR - 184, y + 4, '→ ' + rg.out, { class: 'd-out' });
    } else {
      const ys = rg.end.map((_, k) => y + k * LAD.RH);
      if (ys.length > 1) { rg.jc = mk('path', { d: `M${LAD.XC} ${ys[0]} L${LAD.XC} ${ys[ys.length - 1]}`, class: 'w0' }, g); dot(g, LAD.XC, ys[1]); dot(g, LAD.XR, ys[1]); }
      rg.endEls = rg.end.map((en, k) => {
        const yy = ys[k];
        const a = mk('path', { d: `M${LAD.XC} ${yy} L${LAD.XC + 48} ${yy}`, class: 'w0' }, g);
        let sym;
        if (en.t === 'coil') sym = mk('circle', { cx: LAD.XC + 62, cy: yy, r: 14, class: 'coilc' }, g);
        else if (en.t === 'tmr') sym = R(g, LAD.XC + 46, yy - 12, 32, 24, { class: 'coilc', rx: 3 });
        else { sym = mk('circle', { cx: LAD.XC + 62, cy: yy, r: 12, class: 'lampc' }, g); LN(g, LAD.XC + 54, yy - 8, LAD.XC + 70, yy + 8, 'sym'); LN(g, LAD.XC + 70, yy - 8, LAD.XC + 54, yy + 8, 'sym'); }
        LN(g, LAD.XC + 76, yy, LAD.XR, yy, 'w0 pN');
        TX(g, LAD.XC + 62, yy - 20, en.tag, { class: 'd-tag', 'text-anchor': 'middle' });
        TX(g, LAD.XC + 100, yy - 5, en.terms, { class: 'd-trm' });
        return { a, sym, t: en.t, col: en.col };
      });
    }
    const nx = RUNGS[RUNGS.indexOf(rg) + 1];
    y += rows * LAD.RH + (nx && !nx.title ? 12 : 62);
  });
  const H2 = y + 30;
  s.setAttribute('viewBox', `0 0 1200 ${H2}`);
  const bg = mk('g', {}, null); s.insertBefore(bg, g);
  frame(bg, 1200, H2, 'Bản vẽ 3 · Mạch điều khiển 220V', 'Dây 3 sau dừng khẩn → các nhánh → N');
  LADW.push(wire(g, [[LAD.XL, 30], [LAD.XL, H2 - 60]], () => ctrl(), 'v220', 'thick'));
  LN(g, LAD.XR, 30, LAD.XR, H2 - 60, 'w0 pN thick');
  TX(g, LAD.XL + 6, 24, 'Dây 3 (L điều khiển)', { class: 'd-rail' });
  TX(g, LAD.XR - 6, 24, 'N', { class: 'd-rail', 'text-anchor': 'end' });
}

/* ---------- bên trong tủ ---------- */
const IN = $('inside');
R(IN, 0, 0, 1200, 530, { class: 'bp' });
[110, 290, 422].forEach(y => R(IN, 20, y - 11, 1160, 22, { class: 'rail', rx: 3 }));
const inG = G(IN);
const lab = (x, y, s, c, a) => TX(inG, x, y, s, Object.assign({ class: c }, a || {}));
const led = (x, y, r) => mk('circle', { cx: x, cy: y, r: r || 6, class: 'led' }, inG);
R(inG, 24, 40, 86, 140, { class: 'dv cbx', rx: 6 });
lab(67, 70, 'QF0', 'i-w', { 'text-anchor': 'middle' }); lab(67, 88, '3P 30A', 'i-w', { 'text-anchor': 'middle' });
const mccbK = R(inG, 55, 104, 24, 40, { rx: 4, fill: '#f1f3f5' });
const fuses = [];
['F1', 'F2', 'F3', 'F4', 'F5'].forEach((f, i) => {
  const x = 122 + i * 28;
  R(inG, x, 58, 22, 104, { class: 'dv wht', rx: 3 });
  fuses.push(R(inG, x + 5, 78, 12, 52, { rx: 2, fill: '#ced4da' }));
  lab(x + 11, 176, f, 'i-n ext', { 'text-anchor': 'middle' });
});
lab(190, 196, 'Cầu chì', 'i-s ext', { 'text-anchor': 'middle' });
R(inG, 270, 50, 58, 120, { class: 'dv wht', rx: 5 });
lab(299, 74, 'KP', 'i-n', { 'text-anchor': 'middle' });
const rmUn = led(287, 98), rmR = led(311, 98);
lab(299, 196, 'Bảo vệ pha', 'i-s ext', { 'text-anchor': 'middle' });
const relays = {};
[['KF1', 340], ['KF2', 380], ['KF3', 420]].forEach(([k, x]) => {
  R(inG, x, 56, 36, 108, { class: 'dv wht', rx: 4 });
  lab(x + 18, 80, k, 'i-n', { 'text-anchor': 'middle', style: 'font-size:13px' });
  relays[k] = led(x + 18, 106);
});
lab(398, 196, 'Rơ le phao', 'i-s ext', { 'text-anchor': 'middle' });
const tts = {};
[['TT1', 476], ['TT2', 540]].forEach(([k, x]) => {
  R(inG, x, 50, 52, 120, { class: 'dv wht', rx: 6 });
  lab(x + 26, 72, k, 'i-n', { 'text-anchor': 'middle' });
  mk('circle', { cx: x + 26, cy: 106, r: 16, fill: '#e9ecef', stroke: '#868e96' }, inG);
  tts[k] = { off: led(x + 14, 146, 4.5), on: led(x + 38, 146, 4.5), hand: mk('line', { x1: x + 26, y1: 106, x2: x + 26, y2: 94, stroke: '#c92a2a', 'stroke-width': 3, 'stroke-linecap': 'round' }, inG), cx: x + 26 };
});
lab(534, 196, 'Timer đôi H3CR-F8', 'i-s ext', { 'text-anchor': 'middle' });
const dtsV = [['DTS1', 648, 'Timer bơm bùn'], ['DTS2', 764, 'Timer khuấy']].map(([k, x, l]) => {
  R(inG, x, 44, 108, 130, { class: 'dv wht', rx: 6 });
  lab(x + 54, 64, k + ' · DTS-100', 'i-n', { 'text-anchor': 'middle', style: 'font-size:12px' });
  R(inG, x + 8, 74, 92, 46, { class: 'lcd', rx: 3 });
  const clk = lab(x + 54, 104, '', 'i-lcd', { 'text-anchor': 'middle' });
  const st = lab(x + 54, 152, '', 'i-n', { 'text-anchor': 'middle' });
  lab(x + 54, 196, l, 'i-s ext', { 'text-anchor': 'middle' });
  return { clk, st };
});
R(inG, 882, 44, 140, 130, { class: 'dv wht', rx: 6 });
lab(952, 64, 'X2 · cầu đấu phao', 'i-n', { 'text-anchor': 'middle' });
['1-2 phao LS1', '3-4 phao LS2', '5-6 phao LS3'].forEach((t, i) => { R(inG, 894, 76 + i * 28, 116, 22, { class: 'term', rx: 2 }); lab(952, 91 + i * 28, t, 'i-s', { 'text-anchor': 'middle' }); });
lab(952, 196, 'Cầu đấu', 'i-s ext', { 'text-anchor': 'middle' });
R(inG, 1036, 60, 90, 90, { class: 'dv wht', rx: 6 });
mk('circle', { cx: 1081, cy: 105, r: 30, fill: '#e9ecef', stroke: '#868e96' }, inG);
const fanB = mk('g', { class: 'fan' }, inG);
[0, 120, 240].forEach(a => mk('path', { d: 'M1081 105 l-6 -24 a12 12 0 0 1 12 0 z', fill: '#868e96', transform: `rotate(${a} 1081 105)` }, fanB));
lab(1081, 196, 'Quạt hút tủ', 'i-s ext', { 'text-anchor': 'middle' });
const inM = {};
MOT.forEach((m, i) => {
  const cx = 60 + i * 108;
  R(inG, cx - 38, 210, 76, 96, { class: 'dv con', rx: 6 });
  lab(cx - 30, 230, `K${m.n}`, 'i-n');
  if (m.id === 'P2A' || m.id === 'P2B') { R(inG, cx - 36, 234, 34, 22, { rx: 3, fill: '#dee2e6', stroke: '#868e96' }); lab(cx - 19, 249, 'UA-1', 'i-s', { 'text-anchor': 'middle', style: 'font-size:10px' }); }
  const coil = R(inG, cx + 4, 240, 22, 40, { class: 'coil', rx: 3 });
  lab(cx - 16, 296, 'MC-9b', 'i-s', { 'text-anchor': 'middle', style: 'font-size:11px' });
  const olB = R(inG, cx - 38, 312, 76, 62, { class: 'dv olr', rx: 6 });
  mk('title', {}, olB, `OL${m.n} – bấm để giả lập quá tải / reset`);
  lab(cx, 338, `OL${m.n}`, 'i-n', { 'text-anchor': 'middle' });
  const olTx = lab(cx, 360, '', 'i-s', { 'text-anchor': 'middle' });
  olB.addEventListener('click', () => { S.ol[m.id] = !S.ol[m.id]; syncInputs(); });
  ['U', 'V', 'W', 'PE'].forEach((t, j) => { R(inG, cx - 40 + j * 20, 410, 18, 26, { class: 'term', rx: 2 }); lab(cx - 31 + j * 20, 427, t, 'i-s', { 'text-anchor': 'middle', style: 'font-size:10px' }); });
  lab(cx, 458, m.name, 'i-n ext', { 'text-anchor': 'middle', style: 'font-size:12px' });
  inM[m.id] = { coil, olB, olTx };
});
lab(600, 500, 'Không có PLC, không có CB riêng từng motor · X1 – cầu đấu ra motor · K2, K3 có khối tiếp điểm phụ UA-1 (53-54) cấp cho 2 bơm định lượng', 'i-s ext', { 'text-anchor': 'middle', style: 'font-size:13px' });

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

  /* bản vẽ */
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
  RUNGS.forEach(rg => {
    const l = ctrl();
    const out = evalSeries(rg.ser, l);
    setW(rg.toJ, out);
    if (rg.jc) setW(rg.jc, out);
    if (rg.endEls) rg.endEls.forEach(e => { setW(e.a, out); e.sym.setAttribute('class', (e.t === 'lamp' ? 'lampc' : 'coilc') + (out ? (e.col === 'r' ? ' onr' : ' on') : '')); });
  });

  /* bên trong tủ */
  mccbK.setAttribute('y', S.cb ? 104 : 128);
  fuses.forEach((f, i) => f.setAttribute('fill', S.cb && !(i === 2 && S.lossL3) ? '#e9ecef' : '#868e96'));
  rmUn.setAttribute('class', 'led' + (S.cb ? ' g' : ''));
  rmR.setAttribute('class', 'led' + (pOK ? ' y' : ''));
  fanB.setAttribute('class', S.cb ? 'fan spin' : 'fan');
  relays.KF1.setAttribute('class', 'led' + (S.kf1 ? ' y' : ''));
  relays.KF2.setAttribute('class', 'led' + (S.kf2 ? ' y' : ''));
  relays.KF3.setAttribute('class', 'led' + (S.kf3 ? ' y' : ''));
  [['TT1', S.o1, S.tt1, S.set1], ['TT2', S.o2, S.tt2, S.set2]].forEach(([k, o, t, set]) => {
    const on = ctrl();
    tts[k].off.setAttribute('class', 'led' + (on && !o ? ' g' : ''));
    tts[k].on.setAttribute('class', 'led' + (on && o ? ' y' : ''));
    const frac = on ? (t % (set * 60)) / (set * 60) : 0;
    const a = -Math.PI / 2 + frac * 2 * Math.PI;
    tts[k].hand.setAttribute('x2', tts[k].cx + 12 * Math.cos(a)); tts[k].hand.setAttribute('y2', 106 + 12 * Math.sin(a));
  });
  dtsV.forEach((d, i) => { d.clk.textContent = S.cb ? hm(T) : ''; d.st.textContent = S.cb ? ((i ? S.dts2 : S.dts) ? 'ON' : 'OFF') : ''; });
  MOT.forEach(m => {
    inM[m.id].coil.setAttribute('class', 'coil' + (K[m.id] ? ' on' : ''));
    inM[m.id].olB.setAttribute('class', 'dv olr' + (S.ol[m.id] ? ' trip' : ''));
    inM[m.id].olTx.textContent = S.ol[m.id] ? 'Đã nhảy' : 'MT-32';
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
window.SIM = { get S() { return S; }, WIRES, run, render, syncInputs, ctrl, phOK, tod, MOT, hooks: HOOKS, h: { mk, R, TX, G, LN, hms, hm, clamp } };
step(0); syncInputs(); render();
requestAnimationFrame(frame2);
}
