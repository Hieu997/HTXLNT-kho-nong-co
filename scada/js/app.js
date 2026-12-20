/* =====================================================================
   Giao diện: điều hướng theo #, 6 màn hình, cập nhật mỗi lần có số liệu mới.
   ===================================================================== */
{
const { S, S_ALL, SPARE, QCVN, PROC, REG, COL_TXT, byId } = CFG;
const $ = id => document.getElementById(id);
const esc = CHART.esc, p2 = STORE.p2;
const fmt = (id, x) => (x == null || Number.isNaN(x) ? '—' : (+x).toFixed(byId[id] ? byId[id].dec : 1).replace('.', ','));
const num = (x, d = 1) => (x == null || Number.isNaN(x) ? '—' : (+x).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }));
const hm = t => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const dmy = t => { const d = new Date(t); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`; };
const procTxt = id => { const P = PROC[id]; if (!P) return ''; return [P.lo != null ? '≥ ' + num(P.lo, P.lo % 1 ? 1 : 0) : '', P.hi != null ? '≤ ' + num(P.hi, P.hi % 1 ? 1 : 0) : ''].filter(Boolean).join(' · '); };
const limTxt = id => { const L = STORE.lim(id); if (!L) return ''; return L[0] != null ? `${L[0]}–${L[1]}` : `≤ ${L[1]}`; };
const KIND = { bad: 'Vượt QCVN', warn: 'Ngưỡng vận hành' };
const short = id => byId[id].name.replace(' đầu ra', '').replace(' bể khử trùng', '').replace(' (N-NH₄⁺)', '');
/* giá trị 1 chỉ tiêu tại 1 điểm, trống khi là chỉ tiêu đầu ra mà không xả */
const valP = (id, p) => (byId[id].out && !STORE.xaOf(p) ? null : p.v[id]);
const OUT = S.filter(s => s.out).map(s => s.id);
const OPS = ['do', 'orp', 'ph_eq', 'lv_eq', 'q_out'].filter(id => byId[id].en !== false);   /* kênh dự phòng (chưa lắp) không hiện */

/* ---------------- điều hướng ---------------- */
const VIEWS = ['tong-quan', 'xu-huong', 'canh-bao', 'bao-cao', 'cau-hinh', 'ket-noi'];
let view = 'tong-quan';
function route() {
  const h = location.hash.slice(1);
  view = VIEWS.includes(h) ? h : 'tong-quan';
  VIEWS.forEach(v => { $('v-' + v).hidden = v !== view; });
  document.querySelectorAll('.tabs a').forEach(a => { if (a.getAttribute('href') === '#' + view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  render(true);
}
window.addEventListener('hashchange', route);

/* ---------------- đầu trang ---------------- */
let evCache = [];
function header() {
  const st = STORE.st, set = STORE.set, v = st.now ? st.now.v : {};
  const badNow = st.now ? OUT.filter(id => STORE.judgeP(id, st.now) === 'bad') : [];
  const xa = st.now && STORE.xaOf(st.now);
  $('sXa').textContent = !st.now ? '—' : xa ? 'Đang xả' : 'Ngừng xả';
  $('sXa').className = 'pill ' + (xa ? 'dim' : 'dim off');
  const open = evCache.filter(e => e.end == null);
  const badOpen = [...new Set(open.filter(e => e.kind === 'bad').map(e => e.id))];
  const sv = $('sVerdict');
  if (!st.now) { sv.textContent = 'Chưa có số liệu'; sv.className = 'pill dim'; }
  else if (badOpen.length) { sv.textContent = 'Vượt: ' + badOpen.map(id => byId[id].name.replace(' đầu ra', '')).join(', '); sv.className = 'pill bad'; }
  else if (badNow.length) { sv.textContent = 'Đang vượt: ' + badNow.map(id => byId[id].name.replace(' đầu ra', '')).join(', '); sv.className = 'pill bad'; }
  else { sv.textContent = `Đạt QCVN 40 cột ${set.col}`; sv.className = 'pill'; }
  $('sCol').textContent = 'Cột ' + set.col;
  $('sSrc').textContent = set.src === 'firebase' && /^https:/.test(set.url) ? (st.ok ? 'Firebase · trực tuyến' : 'Firebase · mất kết nối') : 'Demo';
  $('sTime').textContent = st.now ? new Date(st.now.t).toLocaleTimeString('vi-VN', { hour12: false }) : '--:--:--';
  $('demoNote').hidden = set.src === 'firebase' && /^https:/.test(set.url);
  $('errNote').hidden = !st.err; $('errNote').textContent = st.err;
  const n = open.filter(e => !set.ack[e.key]).length;
  $('nAlarm').hidden = !n; $('nAlarm').textContent = n;
}

/* ---------------- tổng quan: sơ đồ trạm ---------------- */
const T = { /* vị trí bể trên sơ đồ 1000×400 */
  hg: { x: 20, y: 180, w: 80, h: 150, n: 'Hố gom' },
  dh: { x: 125, y: 125, w: 130, h: 205, n: 'Điều hòa' },
  ano: { x: 280, y: 125, w: 110, h: 205, n: 'Anoxic' },
  aero: { x: 415, y: 125, w: 150, h: 205, n: 'Aerotank' },
  lang: { x: 590, y: 125, w: 100, h: 205, n: 'Lắng' },
  kt: { x: 715, y: 125, w: 95, h: 205, n: 'Khử trùng' },
  loc: { x: 835, y: 150, w: 50, h: 180, n: 'Lọc' }
};
const TAGS = [ /* ô số đo trên sơ đồ */
  { id: 'ph_eq', at: 'dh', x: 128, y: 14, w: 124, lab: 'AI-08 pH vào' },
  { id: 'lv_eq', at: 'dh', x: 128, y: 66, w: 124, lab: 'AI-10 Mức' },
  { id: 'orp', at: 'ano', x: 283, y: 66, w: 104, lab: 'AI-09 ORP' },
  { id: 'do', at: 'aero', x: 430, y: 66, w: 120, lab: 'AI-07 DO' },
  { id: 'q_out', at: 'out', x: 890, y: 66, w: 104, lab: 'AI-06 Q ra' }
];
/* trạm đo đầu ra AT-01: 1 bộ điều khiển + 4 cảm biến trong thùng đo tràn */
const AT = [['ph_out', 'pH'], ['cl', 'Clo dư'], ['color', 'Màu'], ['tss', 'TSS']];
function mimic() {
  const v = STORE.st.now ? STORE.st.now.v : {};
  let s = '';
  /* ống nối giữa các bể (tràn trên cao) */
  const pipe = (x1, x2, y) => `<path class="pp" d="M${x1} ${y}H${x2}"/><path class="flow" d="M${x1} ${y}H${x2}"/>`;
  s += pipe(100, 125, 200) + pipe(255, 280, 150) + pipe(390, 415, 150) + pipe(565, 590, 150) + pipe(690, 715, 150) + pipe(810, 835, 170);
  const now = STORE.st.now, xa = now && STORE.xaOf(now);
  s += `<path class="pp" d="M885 190H984"/>${xa ? '<path class="flow" d="M885 190H984"/>' : ''}<path d="M984 181l14 9-14 9z" style="fill:var(--ink)"/>`;
  s += `<text class="ts" x="996" y="176" text-anchor="end">Xả ra</text>`;
  /* trạm đo đầu ra: nhánh lấy mẫu từ ống xả xuống thùng đo */
  s += `<path class="pp ch" d="M912 190V224"/>`;
  s += `<rect class="box ${xa ? '' : 'idle'}" x="893" y="224" width="104" height="132" rx="5"/>`;
  s += `<text class="lab" x="901" y="240">AT-01 đầu ra</text>`;
  AT.forEach(([id, n], i) => {
    const j = now ? STORE.judgeP(id, now) : 'na', y = 262 + i * 21;
    s += `<text class="lab" x="901" y="${y}">${esc(n)}</text><text class="v2 ${j === 'bad' ? 'bad' : j === 'idle' ? 'idle' : ''}" x="989" y="${y}" text-anchor="end">${esc(fmt(id, now ? now.v[id] : null))}</text>`;
  });
  s += `<text class="lab" x="901" y="347">${xa ? 'đang xả' : 'ngừng xả'}</text>`;
  /* hồi lưu bùn lắng → aerotank */
  s += `<path class="pp ret" d="M672 330V362H548V330"/><text class="ts" x="610" y="384" text-anchor="middle">Hồi lưu bùn</text>`;
  /* hóa chất */
  /* bể */
  for (const k in T) {
    const b = T[k];
    let lv = 0.82;
    if (k === 'dh' && v.lv_eq != null) lv = Math.min(1, Math.max(0.04, v.lv_eq / 4));
    if (k === 'hg') lv = 0.6;
    const wh = (b.h - 6) * lv;
    s += `<rect class="tk" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="4"/>`;
    s += `<rect class="${k === 'loc' ? 'wt2' : 'wt'}" x="${b.x + 3}" y="${b.y + b.h - 3 - wh}" width="${b.w - 6}" height="${wh}"/>`;
    if (k === 'lang') s += `<path class="sl" d="M${b.x + 3} ${b.y + b.h - 40}L${b.x + b.w / 2} ${b.y + b.h - 4}L${b.x + b.w - 3} ${b.y + b.h - 40}Z"/>`;
    if (k === 'aero') for (let i = 0; i < 14; i++) s += `<circle class="bub" cx="${b.x + 14 + (i * 37) % (b.w - 24)}" cy="${b.y + b.h - 20 - (i * 53) % (b.h - 70)}" r="${2 + (i % 3)}"/>`;
    s += `<text class="tn" x="${b.x + b.w / 2}" y="${b.y + b.h + 22}" text-anchor="middle">${esc(b.n)}</text>`;
    if (k === 'ano' || k === 'kt') s += `<text class="ts" x="${b.x + b.w / 2}" y="${b.y + 22}" text-anchor="middle">+ hóa chất ${k === 'ano' ? 1 : 2}</text>`;
  }
  /* ô số đo (bỏ kênh dự phòng) */
  for (const g of TAGS.filter(g => byId[g.id].en !== false)) {
    const x = v[g.id], j = STORE.judge(g.id, x), b = T[g.at];
    const cx = g.x + g.w / 2, top = b ? b.y : 190;
    s += `<line class="pp ch" x1="${cx}" y1="${g.y + 44}" x2="${cx}" y2="${top}"/>`;
    s += `<rect class="box ${j === 'bad' ? 'bad' : j === 'warn' ? 'warn' : ''}" x="${g.x}" y="${g.y}" width="${g.w}" height="44" rx="5"/>`;
    s += `<text class="lab ${j === 'bad' ? 'bad' : ''}" x="${g.x + 8}" y="${g.y + 15}">${esc(g.lab)}</text>`;
    s += `<text class="val ${j === 'bad' ? 'bad' : ''}" x="${g.x + 8}" y="${g.y + 37}">${esc(fmt(g.id, x))} <tspan class="lab ${j === 'bad' ? 'bad' : ''}">${esc(byId[g.id].unit)}</tspan></text>`;
  }
  $('mim').innerHTML = s;
  $('mimTime').textContent = STORE.st.now ? 'cập nhật ' + new Date(STORE.st.now.t).toLocaleTimeString('vi-VN', { hour12: false }) : '';
}

function overview() {
  mimic();
  const st = STORE.st, v = st.now ? st.now.v : {}, H = st.hist, t6 = Date.now() - 6 * 36e5;
  /* chỉ tiêu vận hành */
  $('ops').innerHTML = !OPS.length ? '<p class="hint">Chưa lắp đầu dò vận hành (DO, ORP, pH và mức bể điều hòa, lưu lượng ra): các kênh AI-06…AI-10 đang để dự phòng.</p>' : OPS.map(id => {
    const s = byId[id], j = STORE.judge(id, v[id]), P = PROC[id];
    const hint = P ? 'ngưỡng ' + procTxt(id) : 'theo dõi';
    return `<div class="op ${j}"><small>${esc(s.name)}</small><b>${esc(fmt(id, v[id]))}</b><i>${esc(s.unit)}</i><small>${esc(hint)}</small></div>`;
  }).join('');
  /* nước đầu ra */
  $('outCol').textContent = `so với QCVN 40:2025 cột ${STORE.set.col}`;
  $('outRows').innerHTML = OUT.map(id => {
    const s = byId[id], x = v[id], j = st.now ? STORE.judgeP(id, st.now) : 'na', L = STORE.lim(id);
    let meter = '';
    if (id === 'ph_out') {
      meter = `<div class="meter"><em style="left:${6 / 14 * 100}%;width:${3 / 14 * 100}%"></em><span style="left:${Math.min(98, Math.max(0, (x || 0) / 14 * 100))}%;width:2%"></span></div>`;
    } else if (L && L[1]) {
      meter = `<div class="meter"><span style="width:${Math.min(100, Math.max(0, (x || 0) / (L[1] * 1.5) * 100))}%"></span><em style="left:${100 / 1.5}%;width:2px;background:var(--red)"></em></div>`;
    }
    const pct = L && L[1] && id !== 'ph_out' ? ` · ${Math.round((x || 0) / L[1] * 100)}%` : '';
    return `<div class="orow ${j}"><div class="nm">${esc(s.name)}<small>${esc(s.tag)}</small></div>
      <div class="vv"><b>${esc(fmt(id, x))}</b><i>${esc(s.unit)}</i></div>
      <div>${meter}<div class="lm"><span>Giới hạn ${esc(limTxt(id))} ${esc(s.unit)}${esc(pct)}</span><span class="tag ${j}">${j === 'bad' ? 'Vượt' : j === 'warn' ? 'Chú ý' : j === 'na' ? 'Mất tín hiệu' : j === 'idle' ? 'Ngừng xả' : 'Đạt'}</span></div></div>
      <svg data-id="${id}" aria-label="${esc(s.name)} 6 giờ qua"></svg></div>`;
  }).join('');
  const recent = H.filter(p => p.t >= t6);
  document.querySelectorAll('#outRows svg').forEach(el => CHART.spark(el, recent.map(p => [p.t, valP(el.dataset.id, p)]), STORE.lim(el.dataset.id), 'var(--ink)'));
  $('outXa').textContent = st.now && !STORE.xaOf(st.now) ? 'Đang ngừng xả: số đo đầu ra giữ lại để xem, không so quy chuẩn.' : 'Chỉ so quy chuẩn khi bơm cột lọc đã chạy liên tục ≥ 3 phút (nước đang chảy qua trạm đo).';
  /* chỉ số chính */
  const days = STORE.daily().filter(d => d.full).slice(0, 7);
  const avg7 = days.length ? days.reduce((a, d) => a + d.vol, 0) / days.length : null;
  const open = evCache.filter(e => e.end == null);
  const qOn = byId.q_out.en !== false;     /* chưa lắp đồng hồ lưu lượng (AI-06 dự phòng) thì không có số lưu lượng */
  $('kpis').innerHTML = [
    ['Lưu lượng hôm nay', qOn ? num(st.qToday, 1) : '—', qOn ? 'm³' : 'chưa lắp đồng hồ lưu lượng', ''],
    ['Hôm qua', qOn ? num(st.qYest, 1) : '—', qOn ? 'm³' : 'AI-06 dự phòng', ''],
    ['Trung bình 7 ngày', qOn ? num(avg7, 1) : '—', qOn ? 'm³/ngày' : '', ''],
    ['Cảnh báo đang mở', String(open.length), open.filter(e => e.kind === 'bad').length ? 'có vượt QCVN' : 'không vượt QCVN', open.some(e => e.kind === 'bad') ? 'bad' : '']
  ].map(k => `<div class="kpi ${k[3]}"><small>${esc(k[0])}</small><b>${esc(k[1])}</b><i>${esc(k[2])}</i></div>`).join('');
}

/* ---------------- xu hướng ---------------- */
let trSel = ['tss', 'color', 'cl', 'ph_out'], trR = 24;
function trendControls() {
  $('trChips').innerHTML = S.map(s => `<button type="button" data-id="${s.id}" aria-pressed="${trSel.includes(s.id)}">${esc(s.name)}</button>`).join('');
  $('trRange').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.r === trR)));
}
function trends() {
  trendControls();
  const t1 = Date.now(), t0 = t1 - trR * 36e5, H = STORE.st.hist.filter(p => p.t >= t0);
  const step = Math.max(1, Math.floor(H.length / 1500));
  $('trends').innerHTML = trSel.map(id => `<div class="panel trend"><div class="ph"><h2>${esc(byId[id].name)}</h2><span class="sub">${esc(byId[id].tag)}${STORE.lim(id) ? ' · giới hạn ' + esc(limTxt(id)) + ' ' + esc(byId[id].unit) : ''}${byId[id].out ? ' · chỉ số đo lúc đang xả' : ''}</span></div><div class="st" id="st-${id}"></div><svg id="ch-${id}" data-h="220" role="img" aria-label="Biểu đồ ${esc(byId[id].name)}"></svg></div>`).join('') || '<p class="none">Chọn ít nhất 1 chỉ tiêu ở trên.</p>';
  trSel.forEach(id => {
    const ys = H.map(p => valP(id, p)).filter(x => x != null);
    const over = H.filter(p => STORE.judgeP(id, p) === 'bad').length * 5;
    const mn = Math.min(...ys), mx = Math.max(...ys), av = ys.reduce((a, b) => a + b, 0) / (ys.length || 1);
    $('st-' + id).innerHTML = (ys.length ? '' : '<span>Chưa có số đo lúc đang xả</span>') + `<span>Thấp nhất <b>${esc(fmt(id, mn))}</b></span><span>Trung bình <b>${esc(fmt(id, av))}</b></span><span>Cao nhất <b>${esc(fmt(id, mx))}</b></span><span class="${over ? 'bad' : ''}">Vượt QCVN <b>${over} phút</b></span>`;
    const pts = []; for (let i = 0; i < H.length; i += step) pts.push([H[i].t, valP(id, H[i])]);
    const svg = $('ch-' + id);
    CHART.line(svg, { pts, t0, t1, lim: STORE.lim(id), proc: PROC[id] || null, dec: byId[id].dec, unit: byId[id].unit, gap: byId[id].out ? 150 : 15 });
  });
}
$('trChips').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.dataset.id;
  trSel = trSel.includes(id) ? trSel.filter(x => x !== id) : [...trSel, id];
  trends();
});
$('trRange').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; trR = +b.dataset.r; trends(); });
const ro = new ResizeObserver(() => { if (view === 'xu-huong') trends(); });
ro.observe($('trends'));

/* ---------------- cảnh báo ---------------- */
let alF = 'all';
function desc(e) {
  const s = byId[e.id], L = STORE.lim(e.id), P = PROC[e.id];
  const val = e.kind === 'bad' ? (L && L[0] != null && e.low < L[0] ? e.low : e.peak) : (P && P.lo != null && e.low < P.lo ? e.low : e.peak);
  const lim = e.kind === 'bad' ? `giới hạn ${limTxt(e.id)} ${s.unit}` : `ngưỡng ${procTxt(e.id)} ${s.unit}`;
  return { val: fmt(e.id, val), lim, why: e.kind === 'warn' && P ? P.why : '' };
}
function alarms() {
  const set = STORE.set;
  $('alDelay').textContent = `báo khi vượt liên tục ${set.delay} phút`;
  const open = evCache.filter(e => e.end == null);
  $('alNow').innerHTML = open.length ? open.map(e => {
    const d = desc(e), ack = set.ack[e.key];
    return `<div class="alarm ${e.kind} ${ack ? 'ack' : ''}"><span class="ic"></span><h3>${esc(byId[e.id].name)}: ${esc(d.val)} ${esc(byId[e.id].unit)}</h3>
      ${ack ? '<span class="tag">Đã xác nhận</span>' : `<button type="button" class="btn sm" data-ack="${esc(e.key)}">Xác nhận</button>`}
      <p>${esc(KIND[e.kind])} từ ${esc(hm(e.start))} ${esc(dmy(e.start))} · ${esc(d.lim)}${d.why ? ' · ' + esc(d.why) : ''}</p></div>`;
  }).join('') : '<p class="none">Không có cảnh báo nào đang xảy ra.</p>';
  const list = evCache.filter(e => alF === 'all' || (alF === 'new' ? !set.ack[e.key] : e.kind === alF));
  const dur = e => { const m = Math.round(((e.end || Date.now()) - e.start) / 6e4); return m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m} phút`; };
  $('alTb').innerHTML = '<thead><tr><th>Bắt đầu</th><th>Thời gian</th><th>Chỉ tiêu</th><th>Loại</th><th class="n">Giá trị xấu nhất</th><th>Giới hạn</th><th></th></tr></thead><tbody>' +
    (list.length ? list.slice(0, 300).map(e => {
      const d = desc(e), ack = set.ack[e.key];
      return `<tr class="${e.kind === 'bad' && e.end == null ? 'bad' : ''}"><td>${esc(hm(e.start))} ${esc(dmy(e.start))}</td><td>${esc(dur(e))}${e.end == null ? ' · đang diễn ra' : ''}</td><td>${esc(byId[e.id].name)}</td><td><span class="tag ${e.kind}">${esc(KIND[e.kind])}</span></td><td class="n">${esc(d.val)} ${esc(byId[e.id].unit)}</td><td>${esc(d.lim)}</td><td>${ack ? '<span class="tag">Đã xác nhận</span>' : `<button type="button" class="btn sm" data-ack="${esc(e.key)}">Xác nhận</button>`}</td></tr>`;
    }).join('') : '<tr><td colspan="7" class="none">Không có cảnh báo trong bộ lọc này.</td></tr>') + '</tbody>';
  $('alFilter').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === alF)));
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ack]'); if (!b) return;
  const ack = { ...STORE.set.ack, [b.dataset.ack]: Date.now() }; STORE.update({ ack }); render(true);
});
$('alFilter').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; alF = b.dataset.f; alarms(); });
$('alAckAll').addEventListener('click', () => { const ack = { ...STORE.set.ack }; evCache.forEach(e => { ack[e.key] = ack[e.key] || Date.now(); }); STORE.update({ ack }); render(true); });

/* ---------------- báo cáo ---------------- */
let rpRows = [];
function report() {
  const days = STORE.daily();
  const months = [...new Set(days.map(d => d.key.slice(0, 7)))];
  const sel = $('rpMonth'), cur = sel.value || months[0];
  sel.innerHTML = months.map(m => `<option value="${m}" ${m === cur ? 'selected' : ''}>${m.slice(5)}/${m.slice(0, 4)}</option>`).join('');
  const rows = days.filter(d => d.key.startsWith(sel.value || cur)).sort((a, b) => a.t - b.t);
  rpRows = rows;
  const ok = r => !r.fails.length;
  const vol = rows.reduce((a, r) => a + r.vol, 0), bad = rows.filter(r => !ok(r)).length;
  $('rpSum').innerHTML = [
    ['Số ngày có số liệu', String(rows.length), ''],
    ['Tổng lưu lượng xả', num(vol, 0) + ' m³', ''],
    ['Trung bình mỗi ngày', num(rows.length ? vol / rows.length : null, 1) + ' m³', ''],
    ['Giờ xả trung bình', num(rows.length ? rows.reduce((a, r) => a + r.xaMin, 0) / 60 / rows.length : null, 1) + ' giờ/ngày', ''],
    ['Ngày có lúc vượt QCVN', String(bad), bad ? 'bad' : '']
  ].map(k => `<div class="${k[2]}"><small>${esc(k[0])}</small><b>${esc(k[1])}</b></div>`).join('');
  const cols = [['cl', 'Clo dư TB'], ['color', 'Màu TB'], ['tss', 'TSS TB'], ...SPARE.map(s => [s.id, short(s.id) + ' TB'])].filter(c => byId[c[0]].en !== false);
  $('rpTb').innerHTML = `<thead><tr><th>Ngày</th><th class="n">Lưu lượng m³</th><th class="n">Giờ xả</th><th class="n">pH thấp–cao</th><th class="n">Nhiệt độ cao nhất</th>${cols.map(c => `<th class="n">${esc(c[1])}</th>`).join('')}<th class="n">Phút vượt</th><th>Kết luận</th></tr></thead><tbody>` +
    rows.map(r => `<tr class="${ok(r) ? '' : 'bad'}"><td>${esc(r.key.slice(8))}/${esc(r.key.slice(5, 7))}${r.full ? '' : ' (đang ghi)'}</td><td class="n">${esc(num(r.vol, 1))}</td><td class="n">${esc(num(r.xaMin / 60, 1))}</td><td class="n">${esc(fmt('ph_out', r.min.ph_out))}–${esc(fmt('ph_out', r.max.ph_out))}</td><td class="n">${esc(fmt('temp_out', r.max.temp_out))}</td>${cols.map(c => `<td class="n">${esc(fmt(c[0], r.avg[c[0]]))}</td>`).join('')}<td class="n">${r.overMin}</td><td><span class="tag ${ok(r) ? 'ok' : 'bad'}">${ok(r) ? 'Đạt' : 'Có vượt: ' + esc(r.fails.map(id => short(id) + ' ' + r.over[id] + ' phút').join(', '))}</span></td></tr>`).join('') + '</tbody>';
}
function csv() {
  const head = ['Ngày', 'Lưu lượng (m3)', 'Giờ xả', 'pH thấp', 'pH cao', 'Nhiệt độ cao nhất (°C)', 'Clo dư TB (mg/L)', 'Màu TB (Pt-Co)', 'TSS TB (mg/L)', 'Phút vượt', 'Kết luận'];
  const n = (id, x) => (x == null ? '' : (+x).toFixed(byId[id] ? byId[id].dec : 1));
  const lines = rpRows.map(r => [r.key, r.vol.toFixed(1), (r.xaMin / 60).toFixed(1), n('ph_out', r.min.ph_out), n('ph_out', r.max.ph_out), n('temp_out', r.max.temp_out), n('cl', r.avg.cl), n('color', r.avg.color), n('tss', r.avg.tss), r.overMin, r.fails.length ? 'Có vượt: ' + r.fails.map(id => short(id) + ' ' + r.over[id] + ' phút').join('; ') : 'Đạt'].join(','));
  return '﻿' + [head.join(','), ...lines].join('\r\n');
}
$('rpMonth').addEventListener('change', report);
$('rpCopy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(csv()); $('rpMsg').textContent = 'Đã chép, dán vào Excel là được.'; }
  catch (e) { $('rpMsg').textContent = 'Trình duyệt chặn chép tự động.'; }
});
$('rpDl').addEventListener('click', () => {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' }));
    a.download = `bao-cao-nuoc-thai-${$('rpMonth').value}.csv`; a.click();
    $('rpMsg').textContent = 'Nếu không thấy file tải về, dùng "Chép CSV".';
  } catch (e) { $('rpMsg').textContent = 'Không tải được, dùng "Chép CSV".'; }
});

/* ---------------- cấu hình ---------------- */
function config() {
  const set = STORE.set;
  $('cfCol').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === set.col)));
  $('cfColTxt').textContent = COL_TXT[set.col];
  $('cfDelay').value = String(set.delay);
  $('cfSrc').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === (pendingSrc || set.src))));
  if (document.activeElement !== $('cfUrl')) $('cfUrl').value = set.url;
  $('cfEvery').value = String(set.every);
  $('cfLim').innerHTML = '<thead><tr><th>Chỉ tiêu</th><th class="n">Cột A</th><th class="n">Cột B</th><th class="n">Cột C</th><th>Đơn vị</th></tr></thead><tbody>' +
    Object.keys(QCVN).filter(id => byId[id] && byId[id].en !== false).map(id => `<tr><td>${esc(byId[id].name)}</td>${['A', 'B', 'C'].map(c => { const L = QCVN[id][c]; return `<td class="n" ${c === set.col ? 'style="font-weight:600"' : ''}>${L[0] != null ? L[0] + '–' + L[1] : '≤ ' + L[1]}</td>`; }).join('')}<td>${esc(byId[id].unit || '—')}</td></tr>`).join('') + '</tbody>';
  $('cfProc').innerHTML = '<thead><tr><th>Chỉ tiêu</th><th class="n">Thấp hơn</th><th class="n">Cao hơn</th><th>Ý nghĩa</th></tr></thead><tbody>' +
    Object.keys(PROC).map(id => `<tr><td>${esc(byId[id].name)}</td><td class="n">${PROC[id].lo != null ? esc(num(PROC[id].lo, PROC[id].lo % 1 ? 1 : 0)) + ' ' + esc(byId[id].unit) : '—'}</td><td class="n">${PROC[id].hi != null ? esc(num(PROC[id].hi, PROC[id].hi % 1 ? 1 : 0)) + ' ' + esc(byId[id].unit) : '—'}</td><td>${esc(PROC[id].why)}</td></tr>`).join('') + '</tbody>';
}
let pendingSrc = null;
$('cfCol').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; STORE.update({ col: b.dataset.c }); render(true); });
$('cfDelay').addEventListener('change', e => { STORE.update({ delay: +e.target.value }); render(true); });
$('cfSrc').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pendingSrc = b.dataset.s; config(); });
$('cfApply').addEventListener('click', () => {
  const src = pendingSrc || STORE.set.src, url = $('cfUrl').value.trim();
  if (src === 'firebase' && !/^https:\/\/\S+$/.test(url)) { $('cfMsg').textContent = 'Nhập địa chỉ bắt đầu bằng https://'; return; }
  STORE.update({ src, url, every: +$('cfEvery').value }); pendingSrc = null;
  $('cfMsg').textContent = src === 'firebase' ? 'Đang kết nối Firebase…' : 'Đã về chế độ demo.';
  STORE.start();
});

/* ---------------- kết nối PLC ---------------- */
function connect() {
  $('flow').innerHTML = [
    ['Trạm đo AT-01 + 5 cảm biến', 'AT-01: pH, nhiệt độ, clo dư, màu, TSS; ngoài ra Q, DO, pH, ORP, mức · 4–20 mA'],
    ['3 × XD-E4AD', 'gắn bên phải PLC, chế độ 0–20 mA, ID10000…ID10203'],
    ['PLC XD3-48R-E', 'quy đổi ra D400–D411, báo đứt dây D430, đang xả D431'],
    ['COM2 RS485', 'Modbus RTU, trạm 1'],
    ['Gateway Node-RED', 'đọc 10 s/lần, gửi 5 phút/điểm'],
    ['Firebase', 'Realtime Database'],
    ['Trang SCADA', 'điện thoại, máy tính']
  ].map(f => `<li><b>${esc(f[0])}</b><span>${esc(f[1])}</span></li>`).join('');
  $('chTb').innerHTML = '<thead><tr><th>Mã</th><th>Cảm biến</th><th>Vị trí</th><th class="n">Dải 4–20 mA</th><th>Module · kênh</th><th>Thanh ghi gốc</th><th>Kết quả</th><th class="n">Modbus</th><th class="n">Chia</th></tr></thead><tbody>' +
    S_ALL.map(s => `<tr class="${s.en === false ? 'unused' : ''}"><td>${esc(s.tag)}</td><td>${esc(s.name)}${s.en === false ? ' · dự phòng' : ''}</td><td>${esc(s.at === 'out' ? (/^AT-01/.test(s.src) ? s.src : s.id === 'q_out' ? 'Ống xả sau cột lọc' : 'Thùng đo AT-01 (khi lắp)') : { aero: 'Bể aerotank', dh: 'Bể điều hòa', ano: 'Bể anoxic' }[s.at] + ' · ' + s.src)}</td><td class="n">${s.lo}…${s.hi} ${esc(s.unit)}</td><td>XD-E4AD số ${s.mod} · CH${s.ch}</td><td>ID${10000 + (s.mod - 1) * 100 + s.ch}</td><td>D${s.d}</td><td class="n">${s.d}</td><td class="n">${s.k}</td></tr>`).join('') +
    `<tr><td>—</td><td>Lưu lượng hôm nay (32 bit, lít)</td><td>PLC tự cộng mỗi giây</td><td></td><td></td><td>HD400–HD401</td><td>D420–D421</td><td class="n">420</td><td class="n">1</td></tr>` +
    `<tr><td>—</td><td>Lưu lượng hôm qua (32 bit, lít)</td><td>chốt lúc 00:00</td><td></td><td></td><td>HD402–HD403</td><td>D422–D423</td><td class="n">422</td><td class="n">1</td></tr>` +
    `<tr><td>—</td><td>Lỗi tín hiệu từng kênh (bit 0 = AI-01)</td><td>dòng dưới 3,2 mA: đứt dây, mất nguồn đầu dò</td><td></td><td></td><td>ID… &lt; 2621</td><td>D430</td><td class="n">430</td><td class="n">—</td></tr>` +
    `<tr><td>—</td><td>Đang xả (1 = có, 0 = không)</td><td>K10 hoặc K11 hút liên tục ≥ 3 phút</td><td></td><td></td><td>X30, X31, T200</td><td>D431</td><td class="n">431</td><td class="n">—</td></tr></tbody>`;
  $('steps').innerHTML = [
    'Trạm đo đầu ra AT-01 dùng 4 bộ đo BOQU: pHG-2081S + cảm biến BH-485-PH (pH, nhiệt độ), CLG-2096Pro + BH-485-CL trong buồng đo (clo dư), SD-500 (độ màu, nước qua lõi lọc 5 µm), TSG-2087S + ZDYG-2087-01QX (TSS). Nước lấy qua van từ ống xả sau cột lọc. 5 ngõ 4–20 mA về tủ PLC. Đấu dây xem 2 hình "Đấu dây trạm đo đầu ra AT-01".',
    'Gắn 3 module XD-E4AD bên phải PLC. Nguồn 24 V của module lấy từ chân 24 V ra của PLC (tài liệu Xinje khuyên vậy để đỡ nhiễu), mỗi module chỉ khoảng 0,4 W. Dây tín hiệu dùng cáp chống nhiễu, lưới chống nhiễu nối đất 1 đầu phía tủ, đi riêng máng với dây động lực.',
    'Trong XDPPro: mở cấu hình module mở rộng, chọn chế độ 0–20 mA (không chọn 4–20 mA) cho cả 12 kênh, ghi xuống PLC rồi tắt mở lại nguồn PLC. Chế độ 0–20 mA cho phép phát hiện đứt dây: 4 mA đọc 3277, đứt dây đọc gần 0.',
    'Thêm đoạn chương trình bổ sung (file plc/chuong-trinh-bo-sung-cam-bien.txt) vào trước lệnh END, kiểm tra lỗi, nạp. Đoạn này bật kênh, quy đổi ra D400–D411, báo đứt dây ở D430, báo đang xả ở D431 và cộng lưu lượng ngày.',
    'Đặt COM2 của PLC: Modbus RTU trạm 1, 19200, 8 bit, chẵn, 1 bit dừng. Nối RS485 (A, B) tới bộ chuyển USB-RS485 của máy chạy Node-RED.',
    'Trên máy gateway (mini PC hoặc Raspberry Pi): cài Node-RED, cài thêm node-red-contrib-modbus. Đọc 32 thanh ghi từ địa chỉ 400 mỗi 10 giây, dán đoạn mã gateway/node-red-function.js vào node Function, đưa ra node HTTP request gửi lên Firebase.',
    'Tạo Firebase Realtime Database, dán luật đọc ghi (gateway/firebase-rules.json), đưa trang này lên Firebase Hosting, vào Cấu hình chọn nguồn Firebase và nhập địa chỉ database.',
    'Chạy thử: trên bộ điều khiển AT-01 dùng chức năng xuất dòng thử 4, 12, 20 mA từng ngõ (hoặc bơm dòng bằng máy hiệu chuẩn), so số trên trang; rút 1 dây tín hiệu xem trang báo lỗi kênh đó. Hiệu chuẩn pH bằng dung dịch chuẩn 4, 7, 10; clo dư so với bộ thử DPD cầm tay; màu và TSS so với kết quả phòng thí nghiệm.'
  ].map(t => `<li>${esc(t)}</li>`).join('');
  if (!$('codes').dataset.ok) loadCodes();
}
const CODES = [
  ['plc/chuong-trinh-bo-sung-cam-bien.txt', 'Chương trình PLC bổ sung', 'Dán vào bảng lệnh XDPPro ngay trước END, giống cách đã nhập chương trình chính.'],
  ['gateway/node-red-function.js', 'Node-RED: quy đổi và gửi Firebase', 'Dán vào node Function nằm sau node Modbus Read (FC3, địa chỉ 400, 32 thanh ghi).'],
  ['gateway/firebase-rules.json', 'Luật Firebase Realtime Database', 'Gateway ghi bằng tài khoản riêng, trang chỉ được đọc.']
];
async function loadCodes() {
  $('codes').dataset.ok = '1';
  $('codes').innerHTML = CODES.map((c, i) => `<div class="code"><h3>${esc(c[1])}</h3><p>${esc(c[2])} File: <code>${esc(c[0])}</code></p><pre id="code${i}">Đang tải…</pre><div class="row-end"><span class="sub" id="cm${i}" aria-live="polite"></span><button type="button" class="btn sm" data-copy="${i}">Chép</button></div></div>`).join('');
  for (let i = 0; i < CODES.length; i++) {
    try { const r = await fetch(CODES[i][0]); if (!r.ok) throw new Error(r.status); $('code' + i).textContent = await r.text(); }
    catch (e) { $('code' + i).textContent = 'Không tải được file (mở trang qua máy chủ, không mở trực tiếp bằng file://). Mở file trong thư mục ' + CODES[i][0]; }
  }
}
$('codes').addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const i = b.dataset.copy;
  try { await navigator.clipboard.writeText($('code' + i).textContent); $('cm' + i).textContent = 'Đã chép'; }
  catch (err) { $('cm' + i).textContent = 'Trình duyệt chặn chép, hãy bôi đen rồi chép tay'; }
});

/* ---------------- vẽ lại ---------------- */
let lastTrend = 0;
function render(force) {
  evCache = STORE.events();
  header();
  if (view === 'tong-quan') overview();
  else if (view === 'xu-huong') { if (force || Date.now() - lastTrend > 60000) { trends(); lastTrend = Date.now(); } }
  else if (view === 'canh-bao') alarms();
  else if (view === 'bao-cao') { if (force) report(); }
  else if (view === 'cau-hinh') { if (force) config(); }
  else if (view === 'ket-noi') { if (force) connect(); }
}
STORE.on(() => render(false));
STORE.start();
route();
}
