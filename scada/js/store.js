/* =====================================================================
   Kho dữ liệu: nguồn (demo hoặc Firebase), lịch sử 5 phút, cảnh báo, tổng hợp ngày.
   Nguồn Firebase đọc qua REST:
     GET  <url>/scada/now.json            → { t, v:{ph_out,…}, xa, q_today, q_yest, fault }
     GET  <url>/scada/hist/<YYYY-MM-DD>.json → { <khóa>: { t, v:{…}, xa }, … }  (5 phút/điểm)
   xa = 1: đang xả (bơm cột lọc chạy ≥ 3 phút). Chỉ tiêu đầu ra chỉ đánh giá khi xa = 1.
   ===================================================================== */
window.STORE = (() => {
  const { S, QCVN, PROC } = CFG;
  const KEY = 'scadaNT.v1';
  const DEF = { col: 'B', delay: 15, src: 'demo', url: '', every: 10, ack: {} };
  let set = { ...DEF };
  try { Object.assign(set, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* trình duyệt chặn lưu: dùng mặc định */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* bỏ qua */ } };

  const st = { hist: [], now: null, ok: false, err: '', last: 0, fault: 0, qToday: null, qYest: null };
  const subs = [];
  const emit = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });

  /* ---------- giới hạn ---------- */
  const lim = id => (QCVN[id] ? QCVN[id][set.col] : null);
  const proc = id => PROC[id] || null;
  /* trạng thái 1 giá trị: 'bad' vượt QCVN, 'warn' ngoài ngưỡng vận hành, 'ok' */
  function judge(id, x) {
    if (x == null || Number.isNaN(x)) return 'na';
    const L = lim(id);
    if (L && ((L[0] != null && x < L[0]) || (L[1] != null && x > L[1]))) return 'bad';
    const P = proc(id);
    if (P && ((P.lo != null && x < P.lo) || (P.hi != null && x > P.hi))) return 'warn';
    return 'ok';
  }

  /* điểm số liệu (now hoặc lịch sử) có đang xả không; số liệu cũ không có xa thì coi là đang xả */
  const xaOf = p => !p || p.xa !== 0;
  const byIdS = Object.fromEntries(S.map(s => [s.id, s]));
  /* trạng thái 1 chỉ tiêu tại 1 điểm: thêm 'idle' khi là chỉ tiêu đầu ra mà không xả */
  const judgeP = (id, p) => (byIdS[id] && byIdS[id].out && !xaOf(p) ? 'idle' : judge(id, p && p.v ? p.v[id] : null));

  /* ---------- ngày giờ theo giờ máy (không dùng toISOString) ---------- */
  const p2 = n => String(n).padStart(2, '0');
  const dkey = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

  /* ---------- cảnh báo: quét lịch sử 5 phút ---------- */
  function events() {
    const H = st.hist, out = [], need = Math.max(1, Math.round(set.delay / 5));
    for (const s of S) {
      for (const kind of ['bad', 'warn']) {
        let run = null;
        const close = endT => {
          if (run && run.n >= need) out.push({ key: `${s.id}@${run.start}@${kind}`, id: s.id, kind, start: run.start, end: endT, peak: run.peak, low: run.low });
          run = null;
        };
        for (let i = 0; i < H.length; i++) {
          if (s.out && !xaOf(H[i])) continue;           /* không xả: bỏ qua, không cắt đợt vượt */
          const x = H[i].v[s.id], j = judge(s.id, x);
          const hit = kind === 'bad' ? j === 'bad' : j === 'warn';
          if (hit) {
            if (!run) run = { start: H[i].t, n: 0, peak: x, low: x };
            run.n++; run.peak = Math.max(run.peak, x); run.low = Math.min(run.low, x);
          } else close(H[i].t);
        }
        if (run) { const n = run.n; close(null); if (n < need) { /* chưa đủ thời gian trễ: chưa báo */ } }
      }
    }
    return out.sort((a, b) => b.start - a.start);
  }

  /* ---------- tổng hợp theo ngày ---------- */
  function daily() {
    const by = new Map();
    for (const p of st.hist) {
      const k = dkey(p.t);
      if (!by.has(k)) by.set(k, { key: k, t: day0(p.t), n: 0, vol: 0, xaMin: 0, cnt: {}, sum: {}, min: {}, max: {}, over: {} });
      const d = by.get(k); d.n++;
      d.vol += (p.v.q_out || 0) * 5 / 60;
      const xa = xaOf(p); if (xa) d.xaMin += 5;
      for (const s of S) {
        const x = p.v[s.id]; if (x == null) continue;
        if (s.out && !xa) continue;                    /* chỉ tiêu đầu ra: chỉ lấy lúc đang xả */
        d.cnt[s.id] = (d.cnt[s.id] || 0) + 1;
        d.sum[s.id] = (d.sum[s.id] || 0) + x;
        d.min[s.id] = Math.min(d.min[s.id] ?? Infinity, x);
        d.max[s.id] = Math.max(d.max[s.id] ?? -Infinity, x);
        if (judge(s.id, x) === 'bad') d.over[s.id] = (d.over[s.id] || 0) + 5;
      }
    }
    return [...by.values()].map(d => {
      const avg = {}; for (const id in d.sum) avg[id] = d.sum[id] / d.cnt[id];
      const overMin = Object.values(d.over).reduce((a, b) => a + b, 0);
      /* kết luận ngày: có chỉ tiêu đầu ra nào vượt giới hạn trong ngày (số đo 5 phút) không */
      const fails = S.filter(s => s.out && QCVN[s.id] && (d.over[s.id] || 0) > 0).map(s => s.id);
      return { ...d, avg, overMin, fails, full: d.n >= 280 };
    }).sort((a, b) => b.t - a.t);
  }

  /* ---------- nguồn demo ---------- */
  let timer = null;
  function startDemo() {
    st.hist = DEMO.history(); st.ok = true; st.err = '';
    const tick = () => {
      const t = Date.now();
      const L = DEMO.live(t);
      st.now = { t, v: L.v, xa: L.xa }; st.last = t;
      const lastT = st.hist.length ? st.hist[st.hist.length - 1].t : 0;
      if (t - lastT >= DEMO.STEP) st.hist.push({ t: Math.floor(t / DEMO.STEP) * DEMO.STEP, v: { ...st.now.v }, xa: st.now.xa });
      const today = day0(t);
      st.qToday = st.hist.filter(p => p.t >= today).reduce((a, p) => a + p.v.q_out * 5 / 60, 0);
      st.qYest = st.hist.filter(p => p.t >= today - 864e5 && p.t < today).reduce((a, p) => a + p.v.q_out * 5 / 60, 0);
      st.fault = 0;
      emit();
    };
    tick(); timer = setInterval(tick, 5000);
  }

  /* ---------- nguồn Firebase (chạy khi tự lưu trữ trang; trong khung xem trước bị chặn) ---------- */
  async function getJSON(path) {
    const r = await fetch(set.url.replace(/\/+$/, '') + path, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  async function loadHist(days) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const k = dkey(Date.now() - i * 864e5);
      try {
        const o = await getJSON(`/scada/hist/${k}.json`);
        if (o) Object.values(o).forEach(p => { if (p && p.t && p.v) out.push({ t: +p.t, v: p.v, xa: p.xa === 0 ? 0 : 1 }); });
      } catch (e) { st.err = 'Không đọc được lịch sử ngày ' + k + ': ' + e.message; }
    }
    return out.sort((a, b) => a.t - b.t);
  }
  function startFirebase() {
    st.hist = []; st.ok = false; st.err = 'Đang kết nối…'; emit();
    loadHist(35).then(h => { st.hist = h; emit(); });
    const tick = async () => {
      try {
        const o = await getJSON('/scada/now.json');
        if (!o || !o.v) throw new Error('chưa có dữ liệu /scada/now');
        st.now = { t: +o.t || Date.now(), v: o.v, xa: o.xa === 0 ? 0 : 1 }; st.last = Date.now(); st.ok = true; st.err = '';
        st.fault = +o.fault || 0; st.qToday = o.q_today ?? null; st.qYest = o.q_yest ?? null;
        const lastT = st.hist.length ? st.hist[st.hist.length - 1].t : 0;
        if (st.now.t - lastT >= 5 * 60 * 1000) st.hist.push({ t: st.now.t, v: { ...o.v }, xa: st.now.xa });
      } catch (e) { st.ok = false; st.err = 'Mất kết nối Firebase: ' + e.message; }
      emit();
    };
    tick(); timer = setInterval(tick, Math.max(5, +set.every || 10) * 1000);
  }

  function start() {
    clearInterval(timer);
    if (set.src === 'firebase' && /^https:\/\//.test(set.url)) startFirebase(); else startDemo();
  }

  return {
    st, get set() { return set; }, save, start, on: f => subs.push(f),
    lim, proc, judge, judgeP, xaOf, events, daily, dkey, day0, p2,
    update(o) { Object.assign(set, o); save(); }
  };
})();
