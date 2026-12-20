/* Đường dòng điện: đi từng chặng của mỗi mạch, theo trạng thái mô phỏng đang chạy.
   Chặng có điện tô xanh, chặng đầu tiên bị hở tô đỏ kèm lý do, các chặng sau đó tô xám.
   Dùng chung trạng thái với bảng mô phỏng (CB, mất pha, dừng khẩn, cầu chì, công tắc, quá tải, nhiệt độ tủ). */
(() => {
const SM = window.SIM;
const box = document.getElementById('ddBox');
if (!SM || !box) return;
const S = () => SM.S, MOT = SM.MOT, byId = id => MOT.find(m => m.id === id);
const IL = { P2A: 'P2B', P2B: 'P2A', B1: 'B2', B2: 'B1' };
const YCOM = y => { const v = parseInt(String(y).slice(1), 8); return v <= 3 ? v : v <= 5 ? 4 : v <= 7 ? 5 : v <= 11 ? 6 : v <= 15 ? 7 : 8; };
const CG = m => 'COM' + YCOM(m.y);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/* mỗi chặng: [chỗ dòng đi qua, số dây sau chặng, điều kiện thông, lý do khi hở] */
const st = (where, wire, ok, why) => ({ where, wire, ok, why });
const feed = () => [
  st('Lưới 3 pha → cáp nguồn 4×6 mm² → CB tổng QF0', 'L1 L2 L3', () => S().cb, 'QF0 đang cắt'),
];
const CIRC = {
  dk: m => {
    const s = S(), id = m.id, p = m.wp, out = [
      ...feed(),
      st('QF0 → cầu đấu TB (L1) → cầu chì F4 6A', '1', () => true, ''),
      st('Rơ le bảo vệ pha KP 11-14', '2', () => SM.phOK(), s.lossL3 ? 'mất pha L3: KP mở 11-14' : s.seqBad ? 'sai thứ tự pha: KP mở 11-14' : 'KP chưa có điện'),
      st('Nút dừng khẩn SB0 11-12 (thường đóng)', '3', () => !s.estop, 'đang nhấn dừng khẩn: 11-12 mở, cắt cứng mọi contactor')
    ];
    const sel = s.sel[id];
    if (sel === 'off') out.push(st(`Công tắc SA${m.n} ở 0`, '', () => false, 'công tắc ở 0: cả 3 khối tiếp điểm đều mở'));
    else if (sel === 'tay') out.push(st(`Cầu đấu TC (dây 3) → SA${m.n} khối 23-24 (Tay)`, p + '1', () => true, ''));
    else {
      out.push(st('Cầu đấu TC (dây 3) → cầu chì F8 T2A (chỉ cấp chung ngõ ra PLC)', '3Y', () => true, ''));
      out.push(st(`Dây 3Y → chân chung ${CG(m)} của PLC → tiếp điểm ngõ ra ${m.y}`, p + '0', () => SM.plcOn() && !!s.Y[id],
        !SM.plcOn() ? 'PLC mất nguồn (F5 đứt hoặc CB cắt)' : `PLC chưa đóng ${m.y}: chưa đủ điều kiện chạy (phao, lịch, phiên luân phiên, lỗi đang chốt)`));
      out.push(st(`SA${m.n} khối 33-34 (Tự động)`, p + '1', () => true, ''));
    }
    if (IL[id]) { const o = byId(IL[id]); out.push(st(`K${o.n} tiếp điểm phụ 21-22 (khóa chéo với ${o.name})`, p + '2', () => !s.K[IL[id]], `${o.name} đang chạy: K${o.n} mở 21-22, 2 máy không chạy cùng lúc`)); }
    out.push(st(`Rơ le nhiệt OL${m.n} 95-96`, p + '3', () => !s.ol[id], `OL${m.n} nhảy (quá tải): 95-96 mở, đèn đỏ HR${m.n} sáng qua 97-98`));
    out.push(st(`Cuộn hút K${m.n} A1 → A2 → thanh N`, 'N', () => !s.coil[id], `cuộn K${m.n} bị đứt: có điện tới A1 nhưng không hút`));
    out.push(st(`K${m.n} hút: đèn xanh HG${m.n} sáng, tiếp điểm phụ 13-14 báo ${m.xf} về PLC`, '', () => !!s.K[id], 'contactor chưa hút'));
    return out;
  },
  dl: m => {
    const s = S(), id = m.id, p = m.wp;
    return [
      ...feed(),
      st('QF0 → cầu đấu TB L1 L2 L3 (dây 2,5 mm²)', 'L1 L2 L3', () => true, ''),
      st(`K${m.n} tiếp điểm chính 1-2, 3-4, 5-6`, `${p}U ${p}V ${p}W`, () => !!s.K[id], s.weld[id] ? '' : `K${m.n} không hút (xem mạch điều khiển)`),
      st(`Rơ le nhiệt OL${m.n} (3 phần tử nhiệt)`, '', () => true, ''),
      st(`Cầu đấu TM U${m.n} V${m.n} W${m.n} → cáp CVV 4×2,5 → hộp cực motor`, '', () => !s.lossL3, 'mất pha L3: motor chỉ còn 2 pha (KP sẽ cắt mạch điều khiển)'),
      st(`${m.name} (M${m.n}) chạy`, '', () => !!s.K[id] && !s.lossL3, '')
    ];
  },
  plc: () => [
    ...feed(),
    st('QF0 → cầu đấu TB (L1) → cầu chì F5 2A', '105', () => S().f5ok, 'F5 đứt'),
    st('PLC chân L, N (nguồn 220V, lấy trước dừng khẩn)', '', () => SM.plcOn(), ''),
    st('Nguồn PS1 HDR-30-24: L, N → +24V, 0V', '+24V', () => SM.plcOn(), ''),
    st('Màn TG765 chân 24V+, 0V; cổng PLC ↔ COM1 của PLC', 'RS232', () => SM.plcOn() && S().comm, S().comm ? '' : 'đứt cáp màn – PLC: màn báo mất kết nối')
  ],
  phao: () => {
    const s = S(), k = (fSel && fSel.value) || '1';
    const P = { 1: ['LS1', 'hố gom', 'X0', '1', '2', s.ls1], 2: ['LS2', 'bể điều hòa', 'X1', '3', '4', s.ls2], 3: ['LS3', 'bể khử trùng', 'X32', '5', '6', s.ls3] }[k];
    return [
      ...feed(),
      st('QF0 → TB (L1) → F5 2A → nguồn PS1 (+24V riêng, không phải nguồn trong PLC)', '+24V', () => SM.plcOn(), 'F5 đứt hoặc CB cắt'),
      st('PS1 +V → cầu chì F9 F0,5A', '24L', () => true, ''),
      st(`Cầu đấu TF:${P[3]} → cáp phao ra bể → dây chung phao ${P[0]}`, '24L', () => true, ''),
      st(`Phao ${P[0]} (${P[1]}) nổi: dây chung → dây đóng khi nổi`, 'LF' + k, () => !!P[5], `phao ${P[0]} đang chìm: nước chưa lên, hở là đúng`),
      st(`Cáp phao về TF:${P[4]} → cuộn rơ le KF${k} A1 → A2 → 0V của PS1`, '0V', () => true, ''),
      st(`KF${k} hút: tiếp điểm khô 11-14 nối COM của PLC vào ${P[2]}`, P[2], () => SM.plcOn() && !!P[5], 'PLC mất nguồn'),
      st(`PLC thấy ${P[2]}, đèn ${P[2]} trên PLC sáng`, '', () => SM.plcOn() && !!s.X[P[2]], '')
    ];
  },
  fan: () => [
    ...feed(),
    st('QF0 → cầu đấu TB (L1) → cầu chì riêng F7 2A', '107', () => true, ''),
    st(`Thermostat TH1 (KTS 011) chân 1 → 2: đóng khi tủ ≥ ${SM.TH_ON} °C, mở lại khi nguội ≤ ${SM.TH_OFF} °C`, '105A', () => SM.thermo(),
      `tủ đang ${S().tTu} °C, TH1 mở: quạt nghỉ là đúng (không phải lỗi)`),
    st('Quạt hút hông phải L → N, vỏ quạt nối PE', 'N', () => true, ''),
    st('Quạt chạy: gió vào lọc hông dưới, ra hông trên', '', () => SM.fanOn(), '')
  ],
  at: () => [
    ...feed(),
    st('QF0 → cầu đấu TB (L1) → cầu chì F6 2A', '106', () => S().f6ok, 'F6 đứt: tủ đo mất nguồn, 5 kênh về dưới 4 mA (PLC đọc như mất tín hiệu)'),
    st('Cầu đấu TA:1 (106), TA:2 (N), TA:3 (PE) → cáp W1 CVV 3×1,5 → tủ đo AT-01', '', () => true, ''),
    st('4 bộ đo trong AT-01 xuất 5 tín hiệu 4–20 mA chủ động', 'AT1± … AT5±', () => SM.f6On(), ''),
    st('Cáp W2 (6 cặp xoắn có lưới) → cầu đấu TA:4–13, lưới vào TA:SH → thanh PE', '', () => true, ''),
    st('Dây xoắn đôi 0,5 mm² → AD1 kênh 0–3 (pH, nhiệt, clo, màu), AD2 kênh 0 (TSS)', '', () => true, ''),
    st('Chân 24V của PLC → cầu chì F10 F0,5A → 24V+ của 3 module XD-E4AD; 0V của PLC → 24V− (nối tiếp AD1 → AD2 → AD3)', '24A', () => SM.plcOn(), 'PLC mất nguồn: module analog không chạy'),
    st('PLC đọc giá trị đo vào thanh ghi, màn hiển thị', '', () => SM.plcOn() && SM.f6On(), '')
  ],
  pha: () => [
    ...feed(),
    st('QF0 → cầu đấu TB → cầu chì F1, F2, F3 2A', '101 102 103', () => true, ''),
    st('Đèn pha HL1, HL2, HL3 trên cánh (về thanh N)', 'N', () => !S().lossL3, 'mất pha L3: HL3 tắt'),
    st('KP đo 3 pha L1 L2 L3: đủ pha, đúng thứ tự thì đóng 11-14 và 21-24', '', () => SM.phOK(), S().seqBad ? 'sai thứ tự pha' : 'mất pha'),
    st('KP 21-24 nối COM vào X2: PLC biết pha tốt', 'X2', () => SM.phOK() && SM.plcOn(), '')
  ]
};
const LIST = [
  { k: 'dk', t: 'Mạch điều khiển 220V của 1 motor', motor: true },
  { k: 'dl', t: 'Mạch động lực của 1 motor', motor: true },
  { k: 'plc', t: 'Nguồn PLC, nguồn 24V, màn hình' },
  { k: 'phao', t: 'Phao → rơ le cách ly KF → ngõ vào PLC', phao: true },
  { k: 'fan', t: 'Quạt tủ qua thermostat TH1' },
  { k: 'at', t: (window.TU && TU.LATER && TU.LATER.at01) ? 'Trạm đo AT-01 (lắp sau): nguồn và tín hiệu 4–20 mA' : 'Trạm đo AT-01: nguồn và tín hiệu 4–20 mA' },
  { k: 'pha', t: 'Đèn pha, rơ le bảo vệ pha' }
];
box.innerHTML = `<div class="dd-bar"><label>Mạch <select id="ddC">${LIST.map(c => `<option value="${c.k}">${esc(c.t)}</option>`).join('')}</select></label>
  <label id="ddMl">Motor <select id="ddM">${MOT.map(m => `<option value="${m.id}">M${m.n} · ${esc(m.name)}</option>`).join('')}</select></label>
  <label id="ddFl" hidden>Phao <select id="ddF"><option value="1">LS1 · hố gom</option><option value="2">LS2 · bể điều hòa</option><option value="3">LS3 · bể khử trùng</option></select></label></div>
  <p class="dd-sum" id="ddSum" aria-live="polite"></p><ol class="dd-steps" id="ddSteps"></ol>`;
const cSel = document.getElementById('ddC'), mSel = document.getElementById('ddM'), ml = document.getElementById('ddMl');
const fSel = document.getElementById('ddF'), fl = document.getElementById('ddFl');
const out = document.getElementById('ddSteps'), sum = document.getElementById('ddSum');
let last = '';
function draw() {
  const c = LIST.find(z => z.k === cSel.value), m = byId(mSel.value);
  ml.hidden = !c.motor; fl.hidden = !c.phao;
  const steps = CIRC[c.k](m);
  let cut = -1;
  const rows = steps.map((x, i) => {
    const ok = !!x.ok();
    if (!ok && cut < 0) cut = i;
    const cls = cut < 0 ? 'on' : cut === i ? 'cut' : 'off';
    return `<li class="${cls}"><span class="dd-w">${esc(x.where)}</span>${x.wire ? `<span class="dd-n">dây ${esc(x.wire)}</span>` : ''}${cls === 'cut' && x.why ? `<span class="dd-why">${esc(x.why)}</span>` : ''}</li>`;
  }).join('');
  const txt = cut < 0 ? `Dòng điện đi hết ${steps.length} chặng: ${steps[steps.length - 1].where.replace(/:.*/, '')}.`
    : `Dòng điện dừng ở chặng ${cut + 1} (${steps[cut].where})` + (steps[cut].why ? ': ' + steps[cut].why + '.' : '.');
  const key = rows + txt;
  if (key === last) return;
  last = key; out.innerHTML = rows; sum.textContent = txt; sum.classList.toggle('bad', cut >= 0);
}
cSel.addEventListener('change', draw); mSel.addEventListener('change', draw); fSel.addEventListener('change', draw);
SM.hooks.push(draw);
draw();
window.DUONGDIEN = { CIRC, LIST, draw };
})();
