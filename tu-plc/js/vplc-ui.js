/* Bảng điều khiển PLC ảo: chọn bộ não mô phỏng, bảng theo dõi kiểu Free Monitoring */
{
const SM = window.SIM, $ = id => document.getElementById(id), esc = SM.h.esc;

/* chú thích địa chỉ lấy từ bảng địa chỉ của chương trình */
const NOTE = {};
(window.PROGRAM && PROGRAM.addr || '').replace(/^﻿/, '').split(/\r?\n/).slice(1).forEach(line => {
  const f = []; let cur = '', q = false;
  for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { f.push(cur); cur = ''; } else cur += ch; }
  f.push(cur);
  if (f[0]) NOTE[f[0].trim().toUpperCase()] = (f[2] || '').trim();
});
const note = o => NOTE[o.s] || (o.t === 'T' && o.n >= 11 && o.n <= 21 ? `Chờ 3 s contactor K${o.n - 10} không hút` : o.t === 'T' && o.n >= 31 && o.n <= 41 ? `Chờ 3 s contactor K${o.n - 30} dính`
  : ({ C0: 'Đếm phút đổi phiên bơm điều hòa (đặt = HD0)', C1: 'Đếm phút đổi phiên máy thổi khí (đặt = HD1)', C2: 'Đếm phút bơm hố gom chạy liền (đặt = HD2)', C3: 'Đếm phút bể khử trùng cao liền (đặt = HD3)',
      D22: 'Phút trong ngày = giờ × 60 + phút (từ SD015, SD014)', SM14: 'Xung 1 phút (30 s bật, 30 s tắt)', SM0: 'Luôn bật khi PLC chạy' })[o.s] || '');

const DEF = ['M0', 'M54', 'M20', 'C0', 'HD0', 'M21', 'C1', 'HD1', 'M30', 'M31', 'D22', 'C2', 'M52', 'T11', 'M1'];
let list = DEF.slice();
const tb = $('vpWatch');
function build() {
  const V = SM.vplc;
  tb.innerHTML = '<tbody>' + list.map((a, k) => {
    const o = V.get(a).o, kind = V.get(a).kind;
    const editB = ['M', 'HM'].includes(o.t), editW = ['D', 'HD'].includes(o.t);
    const val = kind === 'tc' ? `<span class="bitr" data-b="${k}"></span> <b data-w="${k}"></b>`
      : kind === 'bit' ? (editB ? `<button type="button" class="bitb" data-tg="${k}" aria-pressed="false"></button>` : `<span class="bitr" data-b="${k}"></span>`)
      : editW ? `<input type="number" step="1" data-ed="${k}" aria-label="Giá trị ${esc(o.s)}">` : `<b data-w="${k}"></b>`;
    return `<tr><td class="a"><b>${esc(o.s)}</b><span class="vpn">${esc(note(o))}</span></td><td class="v">${val}</td><td><button type="button" class="x" data-rm="${k}" aria-label="Bỏ ${esc(o.s)}">×</button></td></tr>`;
  }).join('') + '</tbody>';
  upd();
}
function upd() {
  const V = SM.vplc; if (!V) return;
  list.forEach((a, k) => {
    const r = V.get(a);
    tb.querySelectorAll(`[data-b="${k}"]`).forEach(e => { const on = r.kind === 'tc' ? r.bit : r.val; e.classList.toggle('on', !!on); e.textContent = on ? 'BẬT' : 'tắt'; });
    tb.querySelectorAll(`[data-tg="${k}"]`).forEach(e => { e.classList.toggle('on', !!r.val); e.textContent = r.val ? 'BẬT' : 'tắt'; e.setAttribute('aria-pressed', String(!!r.val)); });
    tb.querySelectorAll(`[data-w="${k}"]`).forEach(e => { e.textContent = r.kind === 'tc' ? String(r.val) + (r.o.t === 'T' ? ' ×0,1 s' : '') : String(r.val); });
    tb.querySelectorAll(`[data-ed="${k}"]`).forEach(e => { if (document.activeElement !== e) e.value = r.val; });
  });
}
tb.addEventListener('click', e => {
  const t = e.target.closest('[data-tg],[data-rm]'); if (!t) return;
  if (t.dataset.rm != null) { list.splice(+t.dataset.rm, 1); build(); return; }
  const a = list[+t.dataset.tg], V = SM.vplc; V.put(a, V.get(a).val ? 0 : 1); upd();
});
tb.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.ed != null) e.target.blur(); });
tb.addEventListener('change', e => {
  const t = e.target; if (t.dataset.ed == null) return;
  const v = Math.round(+t.value); if (!Number.isFinite(v)) return;
  SM.vplc.put(list[+t.dataset.ed], Math.max(-32768, Math.min(32767, v))); upd();
});
const add = () => {
  const inp = $('vpAddr'), o = VPLC.parseAddr(inp.value);
  if (!o || o.t === 'K') { inp.setCustomValidity('Địa chỉ không đúng, ví dụ HD0, C0, T11, Y3'); inp.reportValidity(); return; }
  inp.setCustomValidity('');
  if (!list.includes(o.s)) list.unshift(o.s);
  inp.value = ''; build();
};
$('vpAdd').addEventListener('click', add);
$('vpAddr').addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
$('vpAddr').addEventListener('input', e => e.target.setCustomValidity(''));

/* chọn bộ não */
document.querySelectorAll('[data-eng]').forEach(b => b.addEventListener('click', () => {
  if (SM.eng !== b.dataset.eng) { SM.eng = b.dataset.eng; if (SM.eng === 'il') SM.vplc.powerOff(); }
  document.querySelectorAll('[data-eng]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.eng === SM.eng)));
}));

const info = $('vpInfo');
let k = 0;
SM.hooks.push(() => {
  if (++k % 3) return;
  const V = SM.vplc;
  if (!V) { info.textContent = 'Chưa nạp được PLC ảo, đang dùng mô hình JS.'; return; }
  if (SM.eng !== 'il') { info.innerHTML = 'Đang chạy <b>mô hình JS</b> (bản viết lại logic để vẽ). Bấm "PLC ảo" để chạy đúng file nạp vào PLC.'; upd(); return; }
  const n = V.code.length, er = V.errors.length, re = V.runErr.n;
  info.innerHTML = `Đang chạy <b>${n} lệnh</b> của <b>chuong-trinh-XD3-48R-E.txt</b> · ` +
    (er ? `<span class="bad">${er} lệnh lỗi: dòng ${V.errors[0].line} ${esc(V.errors[0].src)} (${esc(V.errors[0].msg)})</span>` : 'không có lệnh lỗi') +
    (re ? ` · <span class="bad">lỗi khi chạy: ${esc(V.runErr.last)}</span>` : '') +
    ` · ${SM.plcOn() ? 'vòng quét thứ ' + V.scans.toLocaleString('vi-VN') : '<span class="bad">PLC mất nguồn</span>'}`;
  upd();
});
SM.onReset.push(() => build());
build();
}
