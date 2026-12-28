/* Màn hình Xinje TG765 (7 inch, 800 × 480) gắn trên cửa tủ: mô phỏng các trang của màn */
(() => {
const SM = window.SIM;
const { mk, R, TX, G, LN, hm, esc } = SM.h;
const MOT = SM.MOT;
const $ = id => document.getElementById(id);
const S = () => SM.S;
const host = $('hmi');

const PAGES = [['ov', 'Tổng quan'], ['mo', 'Motor'], ['set', 'Cài đặt'], ['bun', 'Lịch bùn'], ['al', 'Báo lỗi'], ['io', 'Vào / ra']];
host.innerHTML = `<div class="hmi-bezel">
  <div class="hmi-scr" id="hmiScr">
    <header class="hmi-hd"><b>TRẠM XỬ LÝ NƯỚC THẢI</b><button type="button" class="hmi-al" id="hmiAl" data-go="al"></button><span class="hmi-clk" id="hmiClk"></span></header>
    <div class="hmi-body">
      <section class="hmi-pg" data-pg="ov"><svg id="hmiOv" viewBox="0 -30 960 390" role="img" aria-label="Sơ đồ công nghệ trên màn hình"></svg></section>
      <section class="hmi-pg" data-pg="mo" hidden><table class="hmi-t"><thead><tr><th>Motor</th><th>Chế độ</th><th>Trạng thái</th><th>Giờ chạy</th><th>Lần chạy</th></tr></thead><tbody id="hmiMo"></tbody></table></section>
      <section class="hmi-pg" data-pg="set" hidden><div class="hmi-set" id="hmiSet"></div></section>
      <section class="hmi-pg" data-pg="bun" hidden><div class="hmi-set hmi-bun" id="hmiBun"></div></section>
      <section class="hmi-pg" data-pg="al" hidden>
        <div class="hmi-alhd"><b id="hmiAlN"></b><button type="button" class="hmi-btn red" id="hmiRst">Reset lỗi</button></div>
        <div class="hmi-cf" id="hmiCf" role="dialog" aria-label="Xác nhận Reset lỗi" hidden><b>Xóa lỗi và cho máy Tự động chạy lại?</b><div><button type="button" class="hmi-btn red" id="hmiCfOk">Reset</button><button type="button" class="hmi-btn dark" id="hmiCfNo">Hủy</button></div></div>
        <ul class="hmi-act" id="hmiAct"></ul>
        <h4>Lịch sử</h4>
        <ul class="hmi-log" id="hmiLog"></ul>
      </section>
      <section class="hmi-pg" data-pg="io" hidden><div class="hmi-io"><div><h4>Ngõ vào X</h4><div class="hmi-lg" id="hmiX"></div></div><div><h4>Ngõ ra Y</h4><div class="hmi-lg" id="hmiY"></div></div></div></section>
    </div>
    <nav class="hmi-nav">${PAGES.map(([k, t]) => `<button type="button" data-go="${k}" aria-pressed="${k === 'ov'}">${t}</button>`).join('')}</nav>
    <div class="hmi-com" id="hmiCom" hidden>Mất kết nối với PLC · kiểm tra cáp truyền thông</div>
    <div class="hmi-off" id="hmiOff">Màn hình tắt · mất nguồn 24V</div>
    <button type="button" class="hmi-dark" id="hmiDark" hidden aria-label="Màn đang tắt đèn nền, chạm để sáng"><span>chạm để sáng</span></button>
  </div>
  <div class="hmi-brand"><span>XINJE</span><span>TouchWin TG765</span></div>
</div>`;
let page = 'ov';
host.addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  page = b.dataset.go;
  cf.hidden = true;
  if (!LOCKED_PAGES.includes(page) && LOCK.until) { LOCK.until = 0; buildSet(); }
  host.querySelectorAll('.hmi-pg').forEach(p => { p.hidden = p.dataset.pg !== page; });
  host.querySelectorAll('.hmi-nav button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.go === page)));
});
/* Reset phải bấm 2 lần (nút + xác nhận): một lần chạm nhầm, kể cả lần chạm đánh thức màn, không xóa được lỗi */
const cf = $('hmiCf');
$('hmiRst').addEventListener('click', () => { cf.hidden = false; $('hmiCfNo').focus(); });
$('hmiCfNo').addEventListener('click', () => { cf.hidden = true; $('hmiRst').focus(); });
$('hmiCfOk').addEventListener('click', () => { cf.hidden = true; SM.resetFaults(); $('hmiRst').focus(); });

/* ---------- tự tắt đèn nền: giống Screen saver → Close LCD của TouchWin ---------- */
/* tính theo giờ thật như màn thật, không theo tốc độ mô phỏng. Mô phỏng chọn cách an toàn: lần chạm đầu chỉ đánh thức */
const IDLE_MS = 60 * 1000;
const SAVER = { last: Date.now(), dark: false };
const darkBtn = $('hmiDark');
function setDark(v) {
  if (SAVER.dark === v) return;
  SAVER.dark = v; darkBtn.hidden = !v;
  host.querySelectorAll('.hmi-hd, .hmi-body, .hmi-nav').forEach(e => { e.inert = v; });
  if (v) {
    cf.hidden = true;
    if (host.contains(document.activeElement) && document.activeElement !== darkBtn) document.activeElement.blur();
    /* màn sáng lại thì phải nhập lại mật khẩu, như TouchWin */
    if (LOCK.until) { LOCK.until = 0; LOCK.msg = ''; buildSet(); }
  } else SAVER.last = Date.now();
}
['pointerdown', 'keydown', 'input', 'wheel'].forEach(ev => host.addEventListener(ev, () => { if (!SAVER.dark) SAVER.last = Date.now(); }, { capture: true, passive: true }));
darkBtn.addEventListener('click', e => {
  e.stopPropagation(); setDark(false);
  const b = host.querySelector('.hmi-nav [aria-pressed="true"]'); if (b) b.focus({ preventScroll: true });
});
const sleepBtn = $('hmiSleep');
if (sleepBtn) sleepBtn.addEventListener('click', () => { if (SM.plcOn()) setDark(true); });

/* ---------- trạng thái từng motor ---------- */
/* màn chỉ biết những gì PLC biết: X (công tắc ở Tự động, contactor đã hút), M (lỗi) */
const stOf = m => {
  const s = S(), P = s.plc, au = !!s.X[m.xa], fb = !!s.X[m.xf];
  if (P.F[m.id] || P.W[m.id]) return 'fault';
  if (fb) return au ? 'run' : 'tay';
  return au ? 'stop' : 'off';
};
const ST_TX = { run: 'Đang chạy', tay: 'Chạy tay', stop: 'Chờ', off: 'Dừng', fault: 'Lỗi' };

/* ---------- trang Tổng quan: sơ đồ công nghệ ---------- */
const ov = $('hmiOv');
const ICON = {};
const tank = (x, y, w, h, t) => { R(ov, x, y, w, h, { class: 'h-tank', rx: 6 }); TX(ov, x + w / 2, y + h + 18, t, { class: 'h-t', 'text-anchor': 'middle' }); };
const water = (x, y, w, h, lvl) => R(ov, x + 4, y + h - 4 - (h - 8) * lvl, w - 8, (h - 8) * lvl, { class: 'h-water', rx: 3 });
const pipe = (pts, ids) => { const p = mk('path', { d: 'M' + pts.map(q => q.join(' ')).join(' L'), class: 'h-pipe' }, ov); if (ids) (ICON._pipes = ICON._pipes || []).push({ p, ids }); return p; };
const motor = (id, x, y, side) => {
  const m = MOT.find(q => q.id === id);
  const g = G(ov, 'h-mot');
  const c = mk('circle', { cx: x, cy: y, r: 16, class: 'h-mc' }, g);
  TX(g, x, y + 4, m.sh, { class: 'h-ml', 'text-anchor': 'middle' });
  const tag = side === 'r' ? TX(g, x + 21, y + 5, '', { class: 'h-s' }) : side === 'l' ? TX(g, x - 21, y + 5, '', { class: 'h-s', 'text-anchor': 'end' }) : TX(g, x, y + (side === 't' ? -22 : 31), '', { class: 'h-s', 'text-anchor': 'middle' });
  const badge = TX(g, x + 14, y - 12, '', { class: 'h-badge', 'text-anchor': 'middle' });
  ICON[id] = { c, tag, badge, m };
};
const floatI = (id, x, y, tx, ty) => { const e = mk('ellipse', { cx: x, cy: y, rx: 9, ry: 6, class: 'h-float' }, ov); const t = TX(ov, tx, ty || 168, '', { class: 'h-s' }); ICON[id] = { e, t, y }; };
/* dây chuyền: hố gom → bể điều hòa → bể anoxic → bể aerotank → bể lắng → bể khử trùng → cột lọc */
tank(10, 160, 90, 110, 'Hố gom'); water(10, 160, 90, 110, 0.6);
tank(140, 160, 100, 110, 'Bể điều hòa'); water(140, 160, 100, 110, 0.7);
tank(300, 160, 90, 110, 'Bể anoxic'); water(300, 160, 90, 110, 0.75);
tank(420, 160, 140, 110, 'Bể aerotank'); water(420, 160, 140, 110, 0.8);
tank(590, 175, 90, 95, 'Bể lắng'); water(590, 175, 90, 95, 0.75);
tank(710, 175, 90, 95, 'Bể khử trùng'); water(710, 175, 90, 95, 0.7);
R(ov, 900, 130, 34, 140, { class: 'h-tank', rx: 14 }); TX(ov, 917, 288, 'Cột lọc', { class: 'h-t', 'text-anchor': 'middle' });
floatI('LS1', 32, 206, 16, 178); floatI('LS2', 162, 206, 146, 178); floatI('LS3', 732, 226, 716, 192);
/* chảy tràn giữa các bể */
pipe([[390, 215], [420, 215]]); pipe([[560, 215], [590, 215]]); pipe([[680, 215], [710, 215]]); pipe([[934, 254], [946, 254]]);
/* bơm hố gom → bể điều hòa */
pipe([[70, 170], [70, 100], [165, 100], [165, 165]], ['P1']); motor('P1', 118, 100, 't');
/* 2 bơm điều hòa luân phiên → bể anoxic */
pipe([[220, 170], [220, 115], [320, 115], [320, 165]], ['P2A', 'P2B']);
pipe([[245, 115], [245, 75], [295, 75], [295, 115]], ['P2A']);
motor('P2A', 270, 75, 't'); motor('P2B', 270, 115, 'b');
/* hóa chất 1 → bể anoxic (định lượng 1) */
R(ov, 310, -2, 80, 46, { class: 'h-tank', rx: 6 }); R(ov, 314, 20, 72, 20, { class: 'h-chem', rx: 3 });
TX(ov, 350, 15, 'Hóa chất 1', { class: 'h-t', 'text-anchor': 'middle' });
pipe([[370, 44], [370, 165]], ['D1']); motor('D1', 370, 98, 'r');
/* máy thổi khí → bể aerotank */
pipe([[438, 270], [438, 318]], ['B1']); pipe([[545, 270], [545, 318]], ['B2']);
motor('B1', 438, 322, 'r'); motor('B2', 545, 322, 'r');
TX(ov, 414, 327, 'thổi khí', { class: 'h-s', 'text-anchor': 'end' });
/* bơm bùn: tuần hoàn bùn từ bể lắng về bể aerotank */
pipe([[640, 185], [640, 125], [530, 125], [530, 165]], ['P3']); motor('P3', 585, 125, 't');
TX(ov, 585, 152, 'tuần hoàn bùn', { class: 'h-s', 'text-anchor': 'middle' });
/* hóa chất 2 (có motor khuấy) → bể khử trùng (định lượng 2) */
R(ov, 700, -2, 100, 46, { class: 'h-tank', rx: 6 }); R(ov, 704, 20, 92, 20, { class: 'h-chem', rx: 3 });
TX(ov, 706, 15, 'Hóa chất 2', { class: 'h-t' });
LN(ov, 784, -14, 784, 36, 'h-shaft'); motor('MX', 784, -14, 'r');
pipe([[725, 44], [725, 180]], ['D2']); motor('D2', 725, 100, 'l');
/* 2 bơm cột lọc chạy song song theo phao LS3 → cột lọc */
pipe([[785, 185], [785, 112], [917, 112], [917, 130]], ['P4A', 'P4B']);
pipe([[820, 112], [820, 72], [880, 72], [880, 112]], ['P4A']);
motor('P4A', 850, 72, 't'); motor('P4B', 850, 112, 'b');
const ovMsg = TX(ov, 16, 354, '', { class: 'h-s' });

/* ---------- trang Motor ---------- */
$('hmiMo').innerHTML = MOT.map(m => `<tr><td>${esc(m.name)}</td><td id="hmM${m.id}"></td><td><span class="hmi-st" id="hmS${m.id}"></span></td><td id="hmH${m.id}"></td><td id="hmN${m.id}"></td></tr>`).join('');

/* ---------- trang Cài đặt và trang Lịch bùn ---------- */
/* khóa 2 trang này: giống mật khẩu cấp 2 (kỹ sư) cài trong TouchWin · mật khẩu mẫu của mô phỏng */
const LOCK = { pw: '2580', until: 0, tries: 0, block: 0, msg: '' };
const LOCKED_PAGES = ['set', 'bun'];
const unlocked = () => Date.now() < LOCK.until;
let DIS = '';
const p2 = x => String(x).padStart(2, '0');
const num = (key, val, min, max, unit, w) => `<label class="hmi-f"><input type="number" inputmode="numeric" data-k="${key}" value="${val}" min="${min}" max="${max}" style="width:${w || 3.6}em" aria-label="${key}"${DIS}>${unit ? `<span>${unit}</span>` : ''}</label>`;
/* tóm tắt lịch bùn: số lần bật, tổng phút, lần tới */
function bunSum() {
  const L = S().plc.set.p3, on = L.filter(x => x.on), T = SM.tod();
  let next = null, best = Infinity;
  on.forEach(x => { let d = x.h * 3600 + x.m * 60 - T; if (d <= 0) d += 86400; if (d < best) { best = d; next = x; } });
  return `Đang bật ${on.length}/${L.length} lần · tổng ${on.reduce((a, x) => a + x.d, 0)} phút/ngày` + (next ? ` · lần tới ${p2(next.h)}:${p2(next.m)}` : '');
}
const clkTx = v => `${p2(v[3])}:${p2(v[4])}:${p2(v[5])} · ${p2(v[2])}/${p2(v[1])}/${p2(v[0])}`;
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
let clkMsg = '', bunPart = 0;
function buildSet() {
  const st = S().plc.set, op = unlocked();
  if (!st.clk) SM.clockGet();
  DIS = op ? '' : ' disabled';
  const bar = op
    ? `<div class="hmi-lock on"><b>Đã mở khóa cấp 2</b><span>Tự khóa sau 5 phút hoặc khi rời trang</span><button type="button" class="hmi-btn" data-act="lk">Khóa lại</button></div>`
    : `<div class="hmi-lock"><b>Đang khóa</b><span>Mật khẩu cấp 2 (kỹ sư)</span><input type="password" inputmode="numeric" maxlength="8" data-act="pw" aria-label="Mật khẩu cấp 2" autocomplete="off"><button type="button" class="hmi-btn" data-act="un">Mở khóa</button>${LOCK.msg ? `<em>${esc(LOCK.msg)}</em>` : ''}</div>`;
  const c = st.clk, bad = SM.clkBad(c);
  $('hmiSet').innerHTML = bar + `
  <div class="hmi-col">
    <div class="hmi-box"><h4>Luân phiên</h4>
      <div class="hmi-r"><span>Bơm điều hòa A ↔ B <em>HD0</em></span>${num('alt1', st.alt1, 1, 600, 'phút')}</div>
      <div class="hmi-r"><span>Máy thổi khí 1 ↔ 2 <em>HD1</em></span>${num('alt2', st.alt2, 10, 1440, 'phút')}</div></div>
    <div class="hmi-box"><h4>Cảnh báo chạy liền</h4>
      <div class="hmi-r"><span>Bơm hố gom chạy liền quá <em>HD2</em></span>${num('p1max', st.p1max, 5, 600, 'phút')}</div>
      <div class="hmi-r"><span>Bể khử trùng cao liền quá <em>HD3</em></span>${num('p4max', st.p4max, 5, 600, 'phút')}</div></div>
  </div>
  <div class="hmi-col">
    <div class="hmi-box"><h4>Lịch khuấy hóa chất <em>HD20–HD24</em></h4>
      <div class="hmi-r"><span>Bắt đầu</span>${num('mx.h', st.mx.h, 0, 23, ':', 2.2)}${num('mx.m', st.mx.m, 0, 59, '', 2.2)}<span class="hmi-sp"></span><em>chạy</em>${num('mx.d', st.mx.d, 1, 120, 'phút', 2.2)}</div>
      <div class="hmi-r"><span>Cách</span>${num('mx.every', st.mx.every, 1, 12, 'giờ', 2.2)}<span class="hmi-sp"></span>${num('mx.n', st.mx.n, 1, 24, 'lần/ngày', 2.2)}</div></div>
    <div class="hmi-box hmi-clk2"><h4>Đồng hồ PLC <b class="hmi-now" data-now title="Giờ đang chạy trong PLC (D50–D56)">${esc(clkTx(SM.clockArr()))}</b></h4>
      <div class="hmi-r"><span>Ngày</span>${num('clk.2', c[2], 1, 31, '/', 2.2)}${num('clk.1', c[1], 1, 12, '/', 2.2)}${num('clk.0', c[0], 0, 99, '', 2.2)}<span class="hmi-sp"></span><em>thứ</em>${num('clk.6', c[6], 0, 6, THU[c[6]] || '', 2)}</div>
      <div class="hmi-r"><span>Giờ</span>${num('clk.3', c[3], 0, 23, ':', 2.2)}${num('clk.4', c[4], 0, 59, ':', 2.2)}${num('clk.5', c[5], 0, 59, '', 2.2)}</div>
      <div class="hmi-r"><button type="button" class="hmi-btn" data-act="cget"${DIS}>Lấy giờ hiện tại</button><button type="button" class="hmi-btn dark" data-act="cset"${DIS}>Ghi vào PLC</button></div>
      ${bad || clkMsg ? `<p class="hmi-hint${bad ? ' bad' : ''}">${bad ? 'Có ô ngoài giới hạn (M105): PLC không ghi' : esc(clkMsg)}</p>` : ''}</div>
  </div>`;
  const row = (s, i) => `<label class="hmi-ck"><input type="checkbox" data-k="p3.${i}.on" ${s.on ? 'checked' : ''}${DIS}>Lần ${i + 1}</label><span class="hmi-f2">${num(`p3.${i}.h`, s.h, 0, 23, ':', 2.4)}${num(`p3.${i}.m`, s.m, 0, 59, '', 2.4)}</span>${num(`p3.${i}.d`, s.d, 1, 240, 'phút', 2.4)}`;
  const half = (a, b) => `<div class="hmi-box"><div class="hmi-g"><span>Bật</span><span>Giờ chạy</span><span>Chạy</span>${st.p3.slice(a, b).map((s, j) => row(s, a + j)).join('')}</div></div>`;
  const o = bunPart * 10;
  $('hmiBun').innerHTML = bar + `<div class="hmi-tabs"><button type="button" class="hmi-btn${bunPart ? '' : ' dark'}" data-act="p0">Lần 1–10</button><button type="button" class="hmi-btn${bunPart ? ' dark' : ''}" data-act="p1">Lần 11–20</button><span class="hmi-sum" data-sum>${esc(bunSum())}</span></div>${half(o, o + 5)}${half(o + 5, o + 10)}`;
}
buildSet();
function tryUnlock(box) {
  const now = Date.now(), inp = box.querySelector('[data-act="pw"]');
  if (now < LOCK.block) { LOCK.msg = `Sai 5 lần · chờ ${Math.ceil((LOCK.block - now) / 1000)} s`; buildSet(); return; }
  if (inp && inp.value === LOCK.pw) { LOCK.until = now + 5 * 60 * 1000; LOCK.tries = 0; LOCK.msg = ''; }
  else { LOCK.tries++; LOCK.msg = LOCK.tries >= 5 ? 'Sai 5 lần · khóa nhập 60 s' : `Sai mật khẩu (${LOCK.tries}/5)`; if (LOCK.tries >= 5) { LOCK.block = now + 60000; LOCK.tries = 0; } }
  buildSet();
  const f = box.querySelector('[data-act="pw"]'); if (f) f.focus();
}
[$('hmiSet'), $('hmiBun')].forEach(box => {
  box.addEventListener('click', e => {
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'un') tryUnlock(box);
    if (act === 'lk') { LOCK.until = 0; buildSet(); }
    if (act === 'p0' || act === 'p1') { bunPart = act === 'p1' ? 1 : 0; buildSet(); return; }
    if (!unlocked()) return;
    if (act === 'cget') { SM.clockGet(); clkMsg = 'Đã lấy giờ hiện tại vào ô nhập'; buildSet(); }
    if (act === 'cset') { clkMsg = SM.clockSet() ? 'Đã ghi giờ mới vào PLC' : ''; buildSet(); }
  });
  box.addEventListener('keydown', e => { if (e.target.dataset.act === 'pw' && e.key === 'Enter') tryUnlock(box); });
  box.addEventListener('change', e => {
    const k = e.target.dataset.k; if (!k || !unlocked()) return;
    const st = S().plc.set, path = k.split('.');
    let o = st; for (let i = 0; i < path.length - 1; i++) o = o[path[i]];
    const last = path[path.length - 1];
    if (e.target.type === 'checkbox') o[last] = e.target.checked;
    else { const v = Math.round(Math.max(+e.target.min, Math.min(+e.target.max, +e.target.value || 0))); e.target.value = v; o[last] = v; }
    if (k.startsWith('clk.6')) { const u = e.target.parentNode.querySelector('span'); if (u) u.textContent = THU[o[last]] || ''; }
    host.querySelectorAll('[data-sum], .hmi-sum').forEach(x => { if (x.tagName !== 'BUTTON') x.textContent = bunSum(); });
  });
});
SM.onReset.push(() => { LOCK.until = 0; LOCK.msg = ''; clkMsg = ''; buildSet(); cf.hidden = true; setDark(false); });

/* ---------- trang Vào / ra ---------- */
const inName = a => { const i = SM.IN.find(q => q.a === a); return i ? i.dev.replace(/ · .*/, '') : 'dự phòng'; };
const outName = a => { const o = SM.OUT.find(q => q.a === a); return o ? o.dev : 'dự phòng'; };
$('hmiX').innerHTML = SM.XALL.map(a => `<span class="hmi-l" id="hx${a}" title="${esc(inName(a))}"><i></i>${a}</span>`).join('');
$('hmiY').innerHTML = SM.YALL.map(a => `<span class="hmi-l" id="hy${a}" title="${esc(outName(a))}"><i></i>${a}</span>`).join('');

/* ---------- cập nhật ---------- */
let k = 0;
SM.hooks.push(() => {
  if (++k % 2) return;
  const s = S(), P = s.plc, on = SM.plcOn();
  $('hmiOff').hidden = on;
  /* màn mất nguồn rồi có lại thì khởi động sáng; còn nguồn thì đếm 1 phút không chạm */
  const now = Date.now();
  if (!on) { setDark(false); SAVER.last = now; }
  else if (!SAVER.dark && now - SAVER.last >= IDLE_MS) setDark(true);
  const idle = $('hmiIdle');
  if (idle) idle.textContent = !on ? 'màn mất nguồn' : SAVER.dark ? 'đang tắt' : `tắt sau ${Math.max(0, Math.ceil((IDLE_MS - (now - SAVER.last)) / 1000))} s`;
  $('hmiCom').hidden = !on || s.comm;
  host.classList.toggle('nocom', on && !s.comm);
  if (!on || !s.comm) return;
  $('hmiClk').textContent = hm(SM.tod());
  host.querySelectorAll('[data-now]').forEach(x => { x.textContent = clkTx(SM.clockArr()); });
  if (LOCK.until && !unlocked()) { LOCK.until = 0; buildSet(); }
  const act = [];
  if (P.M50) act.push(['e', 'Mất pha hoặc sai thứ tự pha (M50)']);
  if (s.X.X3) act.push(['e', 'Đang nhấn dừng khẩn SB0 (M51)']);
  else if (P.M54) act.push(['e', 'Đã nhả dừng khẩn · bấm Reset để chạy lại (M54)']);
  if (P.M57) act.push(['e', 'Nhiều motor cùng không hút · kiểm tra cầu chì F8, F4 (M57)']);
  MOT.forEach(m => { if (P.F[m.id]) act.push(['e', `${m.name}: có lệnh chạy nhưng K${m.n} không hút · kiểm tra OL${m.n}, cuộn K${m.n} (${m.mf})`]); });
  MOT.forEach(m => { if (P.W[m.id]) act.push(['e', `${m.name}: không có lệnh mà K${m.n} vẫn hút · contactor dính hoặc ngõ ra ${m.y} của PLC dính (${m.mw})`]); });
  if (P.M52) act.push(['w', `Bơm hố gom chạy liền quá ${P.set.p1max} phút · kiểm tra phao LS1, bơm (M52)`]);
  if (P.M53) act.push(['w', `Bể khử trùng ở mức cao liền quá ${P.set.p4max} phút · kiểm tra bơm cột lọc, cột lọc tắc, phao LS3 (M53)`]);
  if (P.M55) act.push(['w', `Bể điều hòa ở mức cao liền quá ${P.set.dhmax} phút · kiểm tra 2 bơm điều hòa, phao LS2 (M55)`]);
  if (P.M56) act.push(['w', 'Có bơm quá 24 giờ chưa chạy · kiểm tra phao (M56)']);
  if (P.M59) act.push(['w', 'Máy thổi khí ngừng quá 30 phút · kiểm tra công tắc SA5, SA6 (M59)']);
  if (P.M58) act.push(['w', 'PLC hết pin hoặc đồng hồ sai · thay pin CR2032, chỉnh giờ (M58)']);
  const nE = act.filter(a => a[0] === 'e').length, nW = act.length - nE;
  const al = $('hmiAl');
  al.textContent = nE ? `⚠ ${nE} lỗi` : nW ? `⚠ ${nW} cảnh báo` : 'Bình thường';
  al.className = 'hmi-al' + (nE ? ' on' : nW ? ' warn' : '');
  /* tổng quan */
  MOT.forEach(m => {
    const I = ICON[m.id], st = stOf(m);
    I.c.setAttribute('class', 'h-mc ' + st);
    I.tag.textContent = st === 'fault' ? 'lỗi' : st === 'run' ? 'chạy' : st === 'tay' ? 'tay' : st === 'off' ? 'ngoài TĐ' : 'TĐ';
    I.badge.textContent = st === 'fault' ? '!' : '';
  });
  ICON._pipes.forEach(o => o.p.setAttribute('class', 'h-pipe' + (o.ids.some(id => s.X[MOT.find(q => q.id === id).xf]) ? ' flow' : '')));
  [['LS1', s.X.X0], ['LS2', s.X.X1], ['LS3', s.X.X32]].forEach(([id, v]) => { const I = ICON[id]; I.e.setAttribute('cy', v ? I.y - 8 : I.y + 8); I.e.setAttribute('class', 'h-float' + (v ? ' on' : '')); I.t.textContent = v ? 'phao CAO' : 'phao thấp'; });
  ovMsg.textContent = `Phiên bơm điều hòa: ${P.M20 ? 'B' : 'A'} · máy thổi khí: ${P.M21 ? '2' : '1'} · đổi phiên sau ${Math.max(0, Math.ceil(P.set.alt1 - P.t0 / 60))} / ${Math.max(0, Math.ceil(P.set.alt2 - P.t1 / 60))} phút · 2 bơm cột lọc chạy song song`;
  /* motor */
  MOT.forEach(m => {
    const st = stOf(m);
    $('hmM' + m.id).textContent = s.X[m.xa] ? 'Tự động' : 'Tay / 0';
    const e = $('hmS' + m.id); e.textContent = P.W[m.id] ? 'K dính' : ST_TX[st]; e.className = 'hmi-st ' + st;
    $('hmH' + m.id).textContent = P.hr[m.id].toFixed(1).replace('.', ',') + ' h';
    $('hmN' + m.id).textContent = P.starts[m.id];
  });
  /* báo lỗi */
  $('hmiAlN').textContent = act.length ? `Đang có ${nE} lỗi, ${nW} cảnh báo` : 'Không có lỗi';
  $('hmiAct').innerHTML = act.length ? act.map(([t, x]) => `<li class="${t}">${esc(x)}</li>`).join('') : '<li class="ok">Hệ thống bình thường</li>';
  $('hmiLog').innerHTML = P.log.slice(0, 12).map(l => `<li class="${l.kind}"><b>${hm(l.t)}</b> ${esc(l.msg)}</li>`).join('') || '<li class="ok">Chưa có sự kiện</li>';
  /* vào ra */
  SM.XALL.forEach(a => $('hx' + a).classList.toggle('on', !!s.X[a]));
  SM.YALL.forEach((a, i) => { const m = MOT[i]; $('hy' + a).classList.toggle('on', !!(m && s.Y[m.id])); });
});
})();
