/* =====================================================================
   PLC ảo: chạy danh sách lệnh Xinje XD (đúng file .txt gõ vào XDPPro)
   - Đọc từng dòng "LỆNH toán_hạng …", dịch sẵn thành hàm để chạy nhanh.
   - Mỗi lần scan(dt): cập nhật SM/SD, chạy từ dòng đầu tới END.
   - Bộ nhớ: X Y M HM SM T C (bit) · D HD SD, giá trị hiện tại T C (từ 16 bit).
   - Mất nguồn (powerOff): xóa X Y M SM T C D SD, giữ HM HD như PLC thật.
   Những chỗ chưa chắc (ghi rõ để kỹ sư kiểm khi có PLC thật):
   - ALT đảo trạng thái theo sườn lên (chương trình này luôn đặt LDP trước ALT nên kết quả như nhau).
   - SM014 = xung 1 phút: 30 s bật, 30 s tắt. SD014, SD015 = phút, giờ dạng BCD.
   - TRD, TWR dùng 7 ô: năm (2 số), tháng, ngày, giờ, phút, giây, thứ (0 = Chủ nhật), số thường.
   ===================================================================== */
(() => {
  const SIZE = { X: 8192, Y: 8192, M: 8000, HM: 1000, SM: 1000, T: 600, C: 600, D: 8000, HD: 1000, SD: 1000, ID: 12000 };
  const BITS = ['X', 'Y', 'M', 'HM', 'SM', 'T', 'C'];
  const WORDS = ['D', 'HD', 'SD', 'T', 'C', 'ID'];
  const VOLATILE_B = ['X', 'Y', 'M', 'SM', 'T', 'C'];
  const VOLATILE_W = ['D', 'SD', 'T', 'C', 'ID'];
  const OUT_OPS = new Set(['OUT', 'SET', 'RST', 'PLS', 'PLF', 'ALT', 'TMR', 'CNT', 'MOV', 'ADD', 'SUB', 'MUL', 'DIV', 'INC', 'DEC', 'ZRST', 'BIN', 'BCD', 'BMOV', 'TRD', 'TWR', 'DMOV', 'DADD', 'DSUB', 'DMUL', 'DDIV']);
  const w16 = v => ((v | 0) << 16) >> 16;

  /* "X15" → {t:'X', n:13} (X, Y bát phân) · "K60" → {t:'K', n:60} · "SM014" → {t:'SM', n:14} */
  function parseAddr(s) {
    const m = /^(HM|HD|SM|SD|ID|X|Y|M|T|C|D|K)(-?\d+)$/i.exec(String(s).trim());
    if (!m) return null;
    const t = m[1].toUpperCase(), d = m[2];
    if (t === 'K') return { t, n: parseInt(d, 10), s };
    if ((t === 'X' || t === 'Y') && /[89]/.test(d)) return null;
    const n = parseInt(d, t === 'X' || t === 'Y' ? 8 : 10);
    if (!(n >= 0 && n < SIZE[t])) return null;
    return { t, n, s: t + (t === 'X' || t === 'Y' ? n.toString(8) : String(n)) };
  }

  function create(text, opt) {
    opt = opt || {};
    const mem = { b: {}, w: {}, tAcc: new Float64Array(SIZE.T) };
    BITS.forEach(t => { mem.b[t] = new Uint8Array(SIZE[t]); });
    WORDS.forEach(t => { mem.w[t] = new Int32Array(SIZE[t]); });
    const R = { acc: 0, st: [], out: false, dt: 0 };
    const edges = [];                       /* trạng thái sườn của từng lệnh LDP, PLS, CNT … (xóa khi mất nguồn) */
    const edge = () => { const e = { p: 0 }; edges.push(e); return e; };
    const runErr = { n: 0, last: '' };
    const fail = msg => { throw new Error(msg); };

    const A = (s, kinds) => {
      const o = parseAddr(s);
      if (!o) fail(`toán hạng "${s}" không hợp lệ`);
      if (kinds && !kinds.includes(o.t)) fail(`toán hạng "${s}" không dùng được ở đây`);
      return o;
    };
    const rb = s => { const o = A(s, BITS); const a = mem.b[o.t], i = o.n; return () => a[i]; };
    const rw = s => { const o = A(s, ['K', ...WORDS]); if (o.t === 'K') { const v = o.n; return () => v; } const a = mem.w[o.t], i = o.n; return () => a[i]; };
    const wwRef = s => { const o = A(s, ['D', 'HD', 'SD']); return { a: mem.w[o.t], i: o.n, o }; };
    /* 32 bit: cặp thanh ghi (thấp, cao) hoặc hằng K */
    const rd = s => { const o = A(s, ['K', 'D', 'HD', 'SD', 'ID']); if (o.t === 'K') { const v = o.n; return () => v; } const a = mem.w[o.t], i = o.n; return () => ((a[i] & 0xFFFF) | (a[i + 1] << 16)) | 0; };
    const wd = s => { const o = A(s, ['D', 'HD', 'SD']); const a = mem.w[o.t], i = o.n; return v => { v |= 0; a[i] = w16(v & 0xFFFF); a[i + 1] = w16(v >> 16); }; };
    const cmp = { '=': (a, b) => a === b, '<>': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b };
    const lead = v => { if (R.out) { R.st.length = 0; R.out = false; } R.st.push(R.acc); R.acc = v; };
    const need = (a, n, op) => { if (a.length !== n) fail(`${op} cần ${n} toán hạng, đang có ${a.length}`); };

    function build(op, a) {
      let m;
      if ((m = /^(LD|AND|OR)(=|<>|<=|>=|<|>)$/.exec(op))) {
        need(a, 2, op);
        const x = rw(a[0]), y = rw(a[1]), f = cmp[m[2]];
        if (m[1] === 'LD') return () => lead(f(x(), y()) ? 1 : 0);
        if (m[1] === 'AND') return () => { R.acc = R.acc && f(x(), y()) ? 1 : 0; };
        return () => { R.acc = R.acc || f(x(), y()) ? 1 : 0; };
      }
      switch (op) {
        case 'LD': case 'LDI': case 'AND': case 'ANI': case 'OR': case 'ORI': {
          need(a, 1, op); const g = rb(a[0]), inv = op.endsWith('I') && op !== 'LD' ? 1 : 0;
          const v = () => (inv ? 1 - g() : g());
          if (op.startsWith('LD')) return () => lead(v());
          if (op.startsWith('AN')) return () => { R.acc = R.acc & v(); };
          return () => { R.acc = R.acc | v(); };
        }
        case 'LDP': case 'LDF': case 'ANDP': case 'ANDF': case 'ORP': case 'ORF': {
          need(a, 1, op); const g = rb(a[0]), e = edge(), rise = op.endsWith('P');
          const v = () => { const c = g(), r = rise ? (c && !e.p ? 1 : 0) : (!c && e.p ? 1 : 0); e.p = c; return r; };
          if (op.startsWith('LD')) return () => lead(v());
          if (op.startsWith('AND')) return () => { const r = v(); R.acc = R.acc & r; };
          return () => { const r = v(); R.acc = R.acc | r; };
        }
        case 'ANB': need(a, 0, op); return () => { R.acc = (R.st.length ? R.st.pop() : 0) & R.acc; };
        case 'ORB': need(a, 0, op); return () => { R.acc = (R.st.length ? R.st.pop() : 0) | R.acc; };
        case 'NOP': return () => {};
        case 'END': return () => {};
        case 'OUT': { need(a, 1, op); const o = A(a[0], ['Y', 'M', 'HM']); const ar = mem.b[o.t], i = o.n; return () => { ar[i] = R.acc; }; }
        case 'SET': { need(a, 1, op); const o = A(a[0], ['Y', 'M', 'HM']); const ar = mem.b[o.t], i = o.n; return () => { if (R.acc) ar[i] = 1; }; }
        case 'RST': {
          need(a, 1, op); const o = A(a[0], ['Y', 'M', 'HM', 'T', 'C', 'D', 'HD']);
          if (o.t === 'T' || o.t === 'C') { const b = mem.b[o.t], w = mem.w[o.t], i = o.n; return () => { if (R.acc) { b[i] = 0; w[i] = 0; if (o.t === 'T') mem.tAcc[i] = 0; } }; }
          if (o.t === 'D' || o.t === 'HD') { const w = mem.w[o.t], i = o.n; return () => { if (R.acc) w[i] = 0; }; }
          const ar = mem.b[o.t], i = o.n; return () => { if (R.acc) ar[i] = 0; };
        }
        case 'PLS': case 'PLF': {
          need(a, 1, op); const o = A(a[0], ['Y', 'M', 'HM']); const ar = mem.b[o.t], i = o.n, e = edge(), rise = op === 'PLS';
          return () => { ar[i] = rise ? (R.acc && !e.p ? 1 : 0) : (!R.acc && e.p ? 1 : 0); e.p = R.acc; };
        }
        case 'ALT': { need(a, 1, op); const o = A(a[0], ['Y', 'M', 'HM']); const ar = mem.b[o.t], i = o.n, e = edge(); return () => { if (R.acc && !e.p) ar[i] ^= 1; e.p = R.acc; }; }
        case 'TMR': {
          need(a, 3, op); const o = A(a[0], ['T']), set = rw(a[1]), u = A(a[2], ['K']).n;
          if (![1, 10, 100].includes(u)) fail('TMR: đơn vị thời gian phải là K1, K10 hoặc K100 (ms)');
          const b = mem.b.T, w = mem.w.T, i = o.n, acc = mem.tAcc;
          return () => {
            if (R.acc) {
              acc[i] += R.dt; const k = Math.floor(acc[i] / u);
              if (k > 0) { acc[i] -= k * u; w[i] = Math.min(32767, w[i] + k); }
              b[i] = w[i] >= set() ? 1 : 0;
            } else { w[i] = 0; acc[i] = 0; b[i] = 0; }
          };
        }
        case 'CNT': {
          need(a, 2, op); const o = A(a[0], ['C']), set = rw(a[1]), b = mem.b.C, w = mem.w.C, i = o.n, e = edge();
          return () => { if (R.acc && !e.p && w[i] < 32767) w[i]++; e.p = R.acc; b[i] = w[i] >= set() ? 1 : 0; };
        }
        case 'MOV': { need(a, 2, op); const s = rw(a[0]), d = wwRef(a[1]); return () => { if (R.acc) d.a[d.i] = w16(s()); }; }
        case 'ADD': case 'SUB': {
          need(a, 3, op); const x = rw(a[0]), y = rw(a[1]), d = wwRef(a[2]), sg = op === 'ADD' ? 1 : -1;
          return () => { if (R.acc) d.a[d.i] = w16(x() + sg * y()); };
        }
        case 'MUL': {
          need(a, 3, op); const x = rw(a[0]), y = rw(a[1]), d = wwRef(a[2]);
          return () => { if (R.acc) { const r = (x() * y()) | 0; d.a[d.i] = w16(r & 0xFFFF); d.a[d.i + 1] = w16(r >> 16); } };
        }
        case 'DIV': {
          need(a, 3, op); const x = rw(a[0]), y = rw(a[1]), d = wwRef(a[2]);
          return () => { if (!R.acc) return; const q = y(); if (q === 0) { runErr.n++; runErr.last = `DIV ${a.join(' ')}: chia cho 0`; return; } const p = x(), r = Math.trunc(p / q); d.a[d.i] = w16(r); d.a[d.i + 1] = w16(p - r * q); };
        }
        case 'INC': case 'DEC': { need(a, 1, op); const d = wwRef(a[0]), sg = op === 'INC' ? 1 : -1; return () => { if (R.acc) d.a[d.i] = w16(d.a[d.i] + sg); }; }
        case 'ZRST': {
          need(a, 2, op); const p = A(a[0]), q = A(a[1]);
          if (p.t !== q.t || p.n > q.n) fail('ZRST: hai toán hạng phải cùng loại, đầu ≤ cuối');
          const isB = BITS.includes(p.t), isW = WORDS.includes(p.t);
          return () => { if (!R.acc) return; if (isB) mem.b[p.t].fill(0, p.n, q.n + 1); if (isW) mem.w[p.t].fill(0, p.n, q.n + 1); if (p.t === 'T') mem.tAcc.fill(0, p.n, q.n + 1); };
        }
        case 'BIN': {
          need(a, 2, op); const s = rw(a[0]), d = wwRef(a[1]);
          return () => { if (!R.acc) return; let v = s() & 0xFFFF, r = 0, k = 1; for (let j = 0; j < 4; j++) { const nb = v & 15; if (nb > 9) { runErr.n++; runErr.last = `BIN ${a[0]}: không phải số BCD`; return; } r += nb * k; k *= 10; v >>= 4; } d.a[d.i] = r; };
        }
        case 'BCD': {
          need(a, 2, op); const s = rw(a[0]), d = wwRef(a[1]);
          return () => { if (!R.acc) return; let v = s(); if (v < 0 || v > 9999) { runErr.n++; runErr.last = `BCD ${a[0]}: ngoài 0–9999`; return; } let r = 0; for (let j = 0; j < 4; j++) { r |= (v % 10) << (4 * j); v = Math.floor(v / 10); } d.a[d.i] = w16(r); };
        }
        case 'BMOV': {
          need(a, 3, op); const s = A(a[0], ['D', 'HD', 'SD']), d = wwRef(a[1]), n = A(a[2], ['K']).n;
          const sa = mem.w[s.t];
          return () => { if (!R.acc) return; const tmp = Array.from(sa.subarray(s.n, s.n + n)); tmp.forEach((v, j) => { d.a[d.i + j] = v; }); };
        }
        case 'DMOV': { need(a, 2, op); const s = rd(a[0]), d = wd(a[1]); return () => { if (R.acc) d(s()); }; }
        case 'DADD': case 'DSUB': { need(a, 3, op); const x = rd(a[0]), y = rd(a[1]), d = wd(a[2]), sg = op === 'DADD' ? 1 : -1; return () => { if (R.acc) d(x() + sg * y()); }; }
        case 'DMUL': { need(a, 3, op); const x = rd(a[0]), y = rd(a[1]), o = A(a[2], ['D', 'HD']); const ar = mem.w[o.t], i = o.n;
          return () => { if (!R.acc) return; const r = BigInt(x()) * BigInt(y()); for (let j = 0; j < 4; j++) ar[i + j] = w16(Number((r >> BigInt(16 * j)) & 0xFFFFn)); }; }
        case 'DDIV': { need(a, 3, op); const x = rd(a[0]), y = rd(a[1]), q = wd(a[2]), o = A(a[2], ['D', 'HD', 'SD']), r2 = wd(o.t + (o.n + 2));
          return () => { if (!R.acc) return; const b = y(); if (b === 0) { runErr.n++; runErr.last = `DDIV ${a.join(' ')}: chia cho 0`; return; } const p = x(), r = Math.trunc(p / b); q(r); r2(p - r * b); }; }
        case 'TRD': { need(a, 1, op); const d = wwRef(a[0]); return () => { if (!R.acc) return; const c = (opt.clock ? opt.clock() : [0, 1, 1, 0, 0, 0, 0]); for (let j = 0; j < 7; j++) d.a[d.i + j] = c[j] | 0; }; }
        case 'TWR': { need(a, 1, op); const d = wwRef(a[0]); return () => { if (!R.acc) return; const v = Array.from(d.a.subarray(d.i, d.i + 7)); if (opt.clockWrite) opt.clockWrite(v); }; }
        default: fail(`lệnh "${op}" PLC ảo chưa hỗ trợ`);
      }
    }

    /* dịch chương trình */
    const code = [], errors = [];
    let hasEnd = false;
    String(text || '').replace(/^﻿/, '').split(/\r?\n/).forEach((raw, li) => {
      const s = raw.trim();
      if (!s || s.startsWith(';')) return;
      const tk = s.split(/\s+/), op = tk[0].toUpperCase();
      try { code.push({ op, line: li + 1, row: code.length, src: s, out: OUT_OPS.has(op), f: build(op, tk.slice(1)) }); if (op === 'END') hasEnd = true; }
      catch (e) { errors.push({ line: li + 1, row: code.length, src: s, msg: e.message }); }
    });
    if (!hasEnd) errors.push({ line: 0, row: code.length, src: '', msg: 'thiếu lệnh END ở cuối' });

    const bcd = v => ((Math.floor(v / 10) % 10) << 4) | (v % 10);
    let runMs = 0, scans = 0;
    function scan(dtMs) {
      R.dt = Math.max(0, dtMs || 0); R.acc = 0; R.st.length = 0; R.out = false;
      runMs += R.dt;
      const SM = mem.b.SM, SD = mem.w.SD;
      SM[0] = 1; SM[1] = 0; SM[2] = scans === 0 ? 1 : 0;
      SM[11] = (runMs % 10) < 5 ? 1 : 0; SM[12] = (runMs % 100) < 50 ? 1 : 0; SM[13] = (runMs % 1000) < 500 ? 1 : 0;
      SM[14] = (runMs % 60000) < 30000 ? 1 : 0;
      if (opt.clock) { const c = opt.clock(); SD[13] = bcd(c[5]); SD[14] = bcd(c[4]); SD[15] = bcd(c[3]); SD[16] = bcd(c[2]); SD[17] = bcd(c[1]); SD[18] = bcd(c[0]); SD[19] = c[6]; }
      for (let k = 0; k < code.length; k++) {
        const c = code[k];
        if (c.op === 'END') break;
        c.f();
        if (c.out) R.out = true;
      }
      scans++;
    }
    function powerOff() {
      VOLATILE_B.forEach(t => mem.b[t].fill(0));
      VOLATILE_W.forEach(t => mem.w[t].fill(0));
      mem.tAcc.fill(0);
      edges.forEach(e => { e.p = 0; });
      runMs = 0; scans = 0;
    }
    const get = s => {
      const o = parseAddr(s); if (!o || o.t === 'K') return null;
      if (o.t === 'T' || o.t === 'C') return { kind: 'tc', bit: mem.b[o.t][o.n], val: mem.w[o.t][o.n], o };
      if (BITS.includes(o.t)) return { kind: 'bit', val: mem.b[o.t][o.n], o };
      return { kind: 'word', val: mem.w[o.t][o.n], o };
    };
    const put = (s, v) => {
      const o = parseAddr(s); if (!o || o.t === 'K') return false;
      if (BITS.includes(o.t) && !['T', 'C'].includes(o.t)) { mem.b[o.t][o.n] = v ? 1 : 0; return true; }
      if (WORDS.includes(o.t)) { mem.w[o.t][o.n] = w16(+v || 0); return true; }
      return false;
    };
    return {
      mem, code, errors, runErr, scan, powerOff, get, put,
      bit: s => { const o = parseAddr(s); return o && BITS.includes(o.t) ? mem.b[o.t][o.n] : 0; },
      word: s => { const o = parseAddr(s); return o && WORDS.includes(o.t) ? mem.w[o.t][o.n] : 0; },
      get scans() { return scans; }, get runMs() { return runMs; }
    };
  }

  window.VPLC = { create, parseAddr };
})();
