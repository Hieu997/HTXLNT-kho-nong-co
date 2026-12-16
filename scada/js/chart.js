/* =====================================================================
   Biểu đồ SVG không cần thư viện: đường xu hướng có vạch giới hạn, đường nhỏ (sparkline).
   Vẽ theo bề rộng thật của khung (ResizeObserver gọi lại khi đổi cỡ).
   ===================================================================== */
window.CHART = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const p2 = n => String(n).padStart(2, '0');
  const tlabel = (t, span) => { const d = new Date(t); return span > 2 * 864e5 ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}` : `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const nice = (lo, hi, n) => {
    const span = hi - lo || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || mag * 10;
    const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  };

  /* o: { pts:[[t,y]], t0, t1, lim:[lo,hi]|null, proc:{lo,hi}|null, dec, unit, color } */
  function line(svg, o) {
    const W = Math.max(280, svg.clientWidth || 600), H = +svg.dataset.h || 220;
    const m = { l: 46, r: 12, t: 12, b: 26 };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H);
    const pts = o.pts.filter(p => p[1] != null && !Number.isNaN(p[1]));
    let lo = Infinity, hi = -Infinity;
    pts.forEach(p => { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    const refs = [];
    if (o.lim) o.lim.forEach((v, i) => { if (v != null) refs.push({ v, cls: 'lim', txt: (i ? 'Giới hạn ' : 'Tối thiểu ') + v }); });
    if (o.proc) { if (o.proc.lo != null) refs.push({ v: o.proc.lo, cls: 'proc', txt: 'Ngưỡng vận hành ' + o.proc.lo }); if (o.proc.hi != null) refs.push({ v: o.proc.hi, cls: 'proc', txt: 'Ngưỡng vận hành ' + o.proc.hi }); }
    refs.forEach(r => { lo = Math.min(lo, r.v); hi = Math.max(hi, r.v); });
    if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
    const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
    const X = t => m.l + (t - o.t0) / (o.t1 - o.t0) * (W - m.l - m.r);
    const Y = v => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
    let s = '';
    nice(lo, hi, 4).forEach(v => { s += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(v)}</text>`; });
    const span = o.t1 - o.t0, nT = Math.max(2, Math.floor((W - m.l - m.r) / 90));
    for (let i = 0; i <= nT; i++) { const t = o.t0 + span * i / nT; s += `<text class="ax" x="${X(t)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === nT ? 'end' : 'middle'}">${esc(tlabel(t, span))}</text>`; }
    refs.forEach(r => { s += `<line class="${r.cls}" x1="${m.l}" x2="${W - m.r}" y1="${Y(r.v)}" y2="${Y(r.v)}"/><text class="${r.cls}t" x="${W - m.r - 4}" y="${Y(r.v) - 5}" text-anchor="end">${esc(r.txt)}</text>`; });
    /* đường: nối qua điểm trống ngắn (ngừng xả giữa 2 lần bơm), ngắt khi trống quá o.gap phút (mặc định 15) */
    const gap = (o.gap || 15) * 60e3;
    let d = '', prev = null;
    pts.forEach(p => { d += (prev && p[0] - prev[0] <= gap ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); prev = p; });
    s += `<path class="ln" d="${d}" style="stroke:${o.color || 'var(--ink)'}"/>`;
    /* đoạn vượt giới hạn tô đỏ */
    if (o.lim) {
      let e = '', pv = null;
      pts.forEach(p => {
        const out = (o.lim[0] != null && p[1] < o.lim[0]) || (o.lim[1] != null && p[1] > o.lim[1]);
        if (out) e += (pv ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1);
        pv = out ? p : null;
      });
      if (e) s += `<path class="lnbad" d="${e}"/>`;
    }
    s += `<rect class="hov" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/><g class="tip"></g>`;
    svg.innerHTML = s;
    /* chỉ chuột / chạm để đọc giá trị */
    const tip = svg.querySelector('.tip'), hov = svg.querySelector('.hov');
    const show = ev => {
      if (!pts.length) return;
      const r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * W;
      const t = o.t0 + (x - m.l) / (W - m.l - m.r) * span;
      let best = pts[0]; for (const p of pts) if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
      const d = new Date(best[0]), lab = `${p2(d.getHours())}:${p2(d.getMinutes())} ${p2(d.getDate())}/${p2(d.getMonth() + 1)} · ${best[1].toFixed(o.dec ?? 1)} ${o.unit || ''}`;
      const bx = Math.min(Math.max(X(best[0]) - 70, m.l), W - m.r - 140);
      tip.innerHTML = `<line class="cur" x1="${X(best[0])}" x2="${X(best[0])}" y1="${m.t}" y2="${H - m.b}"/><circle class="dot" cx="${X(best[0])}" cy="${Y(best[1])}" r="4"/><rect class="tipb" x="${bx}" y="${m.t + 2}" width="140" height="22" rx="4"/><text class="tipt" x="${bx + 70}" y="${m.t + 17}" text-anchor="middle">${esc(lab)}</text>`;
    };
    hov.addEventListener('pointermove', show);
    hov.addEventListener('pointerdown', show);
    hov.addEventListener('pointerleave', () => { tip.innerHTML = ''; });
  }

  /* đường nhỏ trong bảng tổng quan */
  function spark(svg, pts, lim, color) {
    const W = svg.clientWidth || 120, H = 28;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const ys = pts.map(p => p[1]).filter(v => v != null);
    if (!ys.length) { svg.innerHTML = ''; return; }
    let lo = Math.min(...ys), hi = Math.max(...ys);
    const pad = (hi - lo) * 0.15 || Math.abs(hi) * 0.05 || 1; lo -= pad; hi += pad;
    const t0 = pts[0][0], t1 = pts[pts.length - 1][0] || t0 + 1;
    const X = t => (t - t0) / (t1 - t0 || 1) * (W - 2) + 1, Y = v => 2 + (hi - v) / (hi - lo) * (H - 4);
    let d = '', on = false; pts.forEach(p => { if (p[1] == null) return; d += (on ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); on = true; });
    let l = ''; if (lim && lim[1] != null && lim[1] <= hi && lim[1] >= lo) l = `<line class="lim" x1="0" x2="${W}" y1="${Y(lim[1])}" y2="${Y(lim[1])}"/>`;
    svg.innerHTML = `${l}<path class="ln" d="${d}" style="stroke:${color || 'var(--ink)'}"/>`;
  }

  return { line, spark, esc };
})();
