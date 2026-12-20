/* Tính kích thước tủ: tấm gắn thiết bị, cánh trong, chiều sâu, nhiệt. Đơn vị mm. */
(function (G) {
  const { DEV, VER, RULE: R, HEAT, TEMP, CANDS } = G.TU;
  const r1 = v => Math.round(v * 10) / 10;

  /* bề rộng 1 hàng ray, kèm vị trí từng nhóm (tính từ đầu ray) */
  function rowLayout(row) {
    let x = 0;
    const parts = [];
    row.g.forEach(([key, n, lab, extra], gi) => {
      if (gi) x += R.gapDev;
      if (key === 'TS') {
        /* extra: số cầu đấu PE, hoặc { pe, tail: [key, [nhãn…]] } = thiết bị dạng cầu đấu (rơ le 6,2 mm, cầu đấu cầu chì) kẹp liền cuối dải, chung chặn cuối */
        const ex = extra && typeof extra === 'object' ? extra : { pe: extra || 0 };
        const pe = ex.pe || 0, tl = ex.tail;
        const w = (n + pe) * DEV.TB.w + (tl ? R.endTS / 2 : R.endTS);
        parts.push({ key, x, w, n, pe, lab, h: DEV.TB.h });
        x += w;
        if (tl) {
          const d = DEV[tl[0]], items = tl[1].map((l, i) => ({ l, x: x + i * d.w, w: d.w, h: d.h }));
          const tw = tl[1].length * d.w + R.endTS / 2;
          parts.push({ key: tl[0], x, w: tw, items, h: d.h, tail: 1 });
          x += tw;
        }
      } else {
        const d = DEV[key], ua = (extra && extra.ua) || [];
        const items = [];
        let xx = x + R.endDev / 2;
        lab.forEach(l => {
          items.push({ l, x: xx, w: d.w, h: d.h });
          xx += d.w;
          if (ua.includes(l)) { items.push({ l: 'UA-1', x: xx, w: DEV.UA.w, h: DEV.UA.h, ua: 1 }); xx += DEV.UA.w; }
        });
        const w = xx - x + R.endDev / 2;
        parts.push({ key, x, w, items, h: d.h });
        x += w;
      }
    });
    return { w: r1(x), parts, h: row.h, t: row.t };
  }

  /* gộp 2 hàng cuối thành 1 (phương án 3 hàng ray) */
  function mergeLast(rows) {
    const a = rows[rows.length - 2], b = rows[rows.length - 1];
    return rows.slice(0, -2).concat([{ t: a.t + ' + ' + b.t.toLowerCase(), h: Math.max(a.h, b.h), g: a.g.concat(b.g) }]);
  }

  const gapOf = ver => VER[ver].gap != null ? VER[ver].gap : R.gap;
  function stackH(rows, gap) { return 15 + R.topDuct + gap + rows.reduce((s, r) => s + r.h, 0) + (rows.length - 1) * (2 * gap + R.hDuct); }

  /* tấm gắn thiết bị cho vỏ H × W */
  function plate(ver, H, W) {
    const pw = W - R.plateIn, ph = H - R.plateIn;
    const L = pw - 2 * (R.vDuct + R.gapDev);
    const lim = ph - (R.tbBase - R.plateIn / 2);
    const tries = [VER[ver].rows, mergeLast(VER[ver].rows)];
    const gap = gapOf(ver), fmax = VER[ver].fillMax || R.fillMax;
    let best = null;
    for (const rows of tries) {
      const lay = rows.map(rowLayout);
      const fill = Math.max(...lay.map(l => l.w / L));
      const sh = stackH(rows, gap);
      const ok = fill <= fmax && sh <= lim;
      const res = { rows: lay, n: rows.length, fill, fmax, gap, sh, lim, L, pw, ph, ok };
      if (ok) { best = res; break; }
      if (!best) best = res;
    }
    /* toạ độ y từng hàng và máng ngang */
    let y = 15;
    const ducts = [{ y, h: R.topDuct }];
    y += R.topDuct + gap;
    best.rows.forEach((r, i) => {
      if (i) { y += gap; ducts.push({ y, h: R.hDuct }); y += R.hDuct + gap; }
      r.y = y; y += r.h;
    });
    best.railX = R.vDuct + R.gapDev;
    best.ducts = ducts;
    return best;
  }

  /* cánh trong: vị trí thiết bị, toạ độ so với góc trên trái cánh trong */
  function door(ver, H, W) {
    const v = VER[ver];
    const wi = W - 2 * R.innerIn, hi = H - 2 * R.innerIn;
    const nM = G.TU.MOT.length;
    /* số khối motor mỗi hàng: 6 nếu cánh đủ rộng, không thì ít hơn để bước khối ≥ pitchMin */
    let per = 6;
    while (per > 2 && Math.floor((wi - 2 * R.doorMargin) / per) < R.pitchMin) per--;
    const nRow = Math.ceil(nM / per);
    const P = Math.min(110, Math.floor((wi - 2 * R.doorMargin) / per));
    const x0 = (wi - per * P) / 2;
    const out = { wi, hi, P, per, nRow, name: { x: wi / 2, y: 30 }, lamps: [], blocks: [] };
    let yA;
    if (v.hmi) {
      const hx = (wi - DEV.HMI.w) / 2, hy = 85;
      out.hmi = { x: hx, y: hy, w: DEV.HMI.w, h: DEV.HMI.h };
      [0, 1, 2].forEach(i => out.lamps.push({ x: Math.max(R.doorMargin + 15, hx - 70), y: hy + 25 + i * 50, l: 'HL' + (i + 1) }));
      out.spare = [0, 1].map(i => ({ x: Math.min(wi - R.doorMargin - 15, hx + DEV.HMI.w + 70), y: hy + 45 + i * 55 }));
      yA = Math.round(hy + DEV.HMI.h + 30);
    } else {
      [0, 1, 2].forEach(i => out.lamps.push({ x: wi / 2 + (i - 1) * 55, y: 100, l: 'HL' + (i + 1) }));
      yA = 150;
    }
    G.TU.MOT.forEach((m, i) => {
      const row = Math.floor(i / per), col = i % per;
      out.blocks.push({ m, x: x0 + P * (col + 0.5), y: yA + row * 155 });
    });
    out.bottom = yA + (nRow - 1) * 155 + 140;
    out.lowCtl = yA + (nRow - 1) * 155 + 120;    // tâm công tắc thấp nhất
    out.topCtl = v.hmi ? out.hmi.y : yA + 46;    // mép trên màn hoặc đèn cao nhất
    /* cao độ so với nền */
    const top = R.plinth + H - R.innerIn;
    out.gLow = top - out.lowCtl;
    out.gTop = top - out.topCtl;
    out.gHmi = v.hmi ? top - (out.hmi.y + out.hmi.h / 2) : null;
    out.okW = P >= R.pitchMin;
    out.okH = out.gLow >= R.ctrlMin && out.gTop <= R.ctrlMax && out.bottom <= hi - R.doorMargin;
    return out;
  }

  /* xếp chồng chiều sâu */
  function depth(ver, esInner) {
    const keys = [...new Set(VER[ver].rows.flatMap(r => r.g.map(g => g[0])))].filter(k => k !== 'TS');
    const devMax = Math.max(...keys.map(k => DEV[k].d)) + R.rail;
    const devKey = keys.reduce((a, k) => DEV[k].d > DEV[a].d ? k : a, keys[0]);
    const front = esInner ? DEV.ES.front : DEV.SA.front;
    const back = Math.max(DEV.SA.back, DEV.LP.back, VER[ver].hmi ? DEV.HMI.d : 0);
    const parts = [
      ['Cánh ngoài, gờ, gioăng', R.outer],
      [esInner ? 'Đầu nấm dừng khẩn nhô ra trước cánh trong' : 'Núm công tắc nhô ra trước cánh trong', front],
      ['Khe chừa trước núm', R.frontGap],
      ['Tôn cánh trong', R.innerT],
      ['Đuôi công tắc, đèn sau cánh trong', back],
      ['Khe đi dây giữa cửa và thiết bị', R.clear],
      ['Thiết bị sâu nhất trên ray (' + DEV[devKey].t.split(' ·')[0].split(' +')[0] + ') + ray', devMax],
      ['Tấm gắn dày 3 + bát đỡ', R.plateBack]
    ];
    return { parts, sum: r1(parts.reduce((s, p) => s + p[1], 0)) };
  }

  function check(ver, H, W, D) {
    const p = plate(ver, H, W), d = door(ver, H, W), dp = depth(ver, false);
    const spare = r1(D - dp.sum);
    return {
      H, W, D, p, d, dp,
      plateOk: p.ok, doorOk: d.okW && d.okH, depthOk: spare >= 0, depthTight: spare >= 0 && spare < R.bendMin, spare,
      ok: p.ok && d.okW && d.okH && spare >= 0
    };
  }

  function heat(ver, H, W, D) {
    const list = HEAT.common.concat(HEAT[ver]);
    const P = r1(list.reduce((s, x) => s + x[1], 0));
    const A = (2 * H * W + 2 * H * D + W * D) / 1e6;        // nóc + 4 mặt, đáy ngồi trên đế
    const kA = 5.5 * A;                                      // tôn sơn: k ≈ 5,5 W/m²K
    const tMax = TEMP[ver].max, dT = tMax - TEMP.amb;
    const shade = r1(P / kA), sun = r1((P + TEMP.sun) / kA);
    const V = Math.ceil(3.1 * (P + TEMP.sun) / dT);          // bỏ qua phần vách tự tỏa, thiên về an toàn
    const Vr = Math.ceil(V / 0.6 / 10) * 10;                 // quạt có lọc + cửa gió lọc giảm khoảng 40 % lưu lượng
    return { list, P, A: r1(A * 100) / 100, kA: r1(kA), tMax, dT, shade, sun, V, Vr, amb: TEMP.amb, sunW: TEMP.sun, why: TEMP[ver].why };
  }

  G.TU.calc = { rowLayout, plate, door, depth, check, heat, cands: ver => CANDS.map(([H, W, D]) => check(ver, H, W, D)) };
})(typeof window !== 'undefined' ? window : globalThis);
