{
  const { DEV, VER, RULE: R, CANDS, DUCT } = TU, C = TU.calc, D = TU.draw, vn = D.vn;
  const $ = id => document.getElementById(id);
  const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CONF = { c: 'Chắc chắn', k: 'Có khả năng cao', u: 'Ước đoán' };
  /* bản có vỏ đã mua (VER.fixed) thì dùng đúng vỏ đó, không thì chọn vỏ nhỏ nhất đạt */
  const best = v => VER[v].fixed ? C.check(v, ...VER[v].fixed) : C.cands(v).find(c => c.ok && !c.depthTight);

  let ver = 'plc';
  try { const s = localStorage.getItem('tu2lop.ver'); if (s === 'rl' || s === 'plc') ver = s; } catch (e) { }
  let size = (() => { const b = best(ver); return [b.H, b.W, b.D]; })();

  $('size').innerHTML = CANDS.map(([h, w, d]) => `<option value="${h},${w},${d}">${h} × ${w} × ${d}</option>`).join('');

  function status(c) {
    if (c.ok && !c.depthTight) return ['ok', 'Đạt'];
    if (c.ok) return ['tight', 'Đạt, chiều sâu sát'];
    return ['no', 'Không đạt'];
  }
  const plateTxt = c => c.p.ok ? `✓ ${c.p.n} hàng ray, đầy nhất ${Math.round(c.p.fill * 100)} %` :
    c.p.fill > c.p.fmax ? `✗ hàng dài nhất đầy ${Math.round(c.p.fill * 100)} %` : `✗ thiếu ${Math.round(c.p.sh - c.p.lim)} mm chiều cao`;
  const doorTxt = c => !c.d.okW ? `✗ khối motor chỉ rộng ${c.d.P} mm` : !c.d.okH ? `✗ công tắc thấp nhất cách nền ${Math.round(c.d.gLow)} mm` : `✓ công tắc thấp nhất ${Math.round(c.d.gLow)} mm`;
  const depTxt = c => c.spare < 0 ? `✗ thiếu ${vn(-c.spare)} mm` : c.depthTight ? `sát, dư ${vn(c.spare)} mm` : `✓ dư ${vn(c.spare)} mm`;

  function render() {
    const [H, W, Dp] = size, c = C.check(ver, H, W, Dp), ht = C.heat(ver, H, W, Dp), v = VER[ver];
    document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === ver)));
    $('size').value = size.join(',');

    /* hình chính + số */
    $('heroFig').innerHTML = D.hero(ver, H, W, Dp);
    { const sv = $('heroFig').querySelector('svg'); try { const bb = sv.getBBox(); if (bb.width) sv.setAttribute('viewBox', [bb.x - 30, bb.y - 30, bb.width + 60, bb.height + 60].map(Math.round).join(' ')); } catch (e) { } }
    $('bigSz').innerHTML = `${H} × ${W} × ${Dp}<small>cao × rộng × sâu thân tủ, mm · ${E(v.name)}</small>`;
    const [sc, st] = status(c);
    $('stat').className = 'stat ' + sc; $('stat').textContent = st;
    const last = c.p.rows[c.p.rows.length - 1], tbGap = Math.round(H - R.plateIn / 2 - (last.y + last.h));
    const kv = [
      ['Cao tới nóc mái, có đế ' + R.plinth, R.plinth + H + R.roofGap + R.roof + ' mm'],
      ['Tấm gắn thiết bị rộng × cao', c.p.pw + ' × ' + c.p.ph],
      ['Hàng ray · hàng đầy nhất', c.p.n + ' hàng · ' + Math.round(c.p.fill * 100) + ' %'],
      ['Cầu đấu dưới cùng cách đáy tủ', tbGap + ' mm'],
      ['Công tắc thấp nhất cách nền', Math.round(c.d.gLow) + ' mm'],
      ...(v.hmi ? [['Tâm màn TG765 cách nền', Math.round(c.d.gHmi) + ' mm']] : []),
      ['Chiều sâu cần / có', vn(c.dp.sum) + ' / ' + Dp],
      ['Nhiệt tỏa trong tủ', vn(ht.P) + ' W'],
      ['Quạt có lọc khi phơi nắng', '≥ ' + ht.Vr + ' m³/h']
    ];
    $('kv').innerHTML = kv.map(([a, b]) => `<dt>${E(a)}</dt><dd>${E(b)}</dd>`).join('');
    $('both').innerHTML = ['rl', 'plc'].map(k => {
      const b = best(k), p = C.plate(k, b.H, b.W);
      return `<div><span>${E(VER[k].name)} · đề xuất</span><b>${b.H} × ${b.W} × ${b.D}</b><span>${p.n} hàng ray, đầy nhất ${Math.round(p.fill * 100)} %${VER[k].hmi ? ', màn ở cánh trong' : ''}</span></div>`;
    }).join('');

    /* bên trong tủ */
    $('insFig').innerHTML = TU.inside.view(ver, H, W).svg;
    INFO = TU.inside.info(ver, H, W);
    $('lgDc').style.display = v.hmi ? '' : 'none';
    zoom(Z); pick(SEL);

    /* bảng thử cỡ vỏ */
    $('candT').querySelector('tbody').innerHTML = C.cands(ver).map(k => {
      const [cl, t] = status(k), cur = k.H === H && k.W === W && k.D === Dp;
      const cls = x => x.startsWith('✓') ? 'ok' : x.startsWith('✗') ? 'no' : 'tg';
      const a = plateTxt(k), b = doorTxt(k), d = depTxt(k);
      return `<tr class="${cur ? 'cur' : ''}"><td><b>${k.H} × ${k.W} × ${k.D}</b></td><td class="${cls(a)}">${E(a)}</td><td class="${cls(b)}">${E(b)}</td><td class="${cls(d)}">${E(d)}</td><td class="${cl === 'ok' ? 'ok' : cl === 'tight' ? 'tg' : 'no'}">${E(t)}</td><td><button type="button" data-s="${k.H},${k.W},${k.D}">${cur ? 'Đang xem' : 'Xem'}</button></td></tr>`;
    }).join('');

    /* mặt ngoài */
    $('outFig').innerHTML = D.outside(ver, H, W, Dp);

    /* cánh trong */
    $('innFig').innerHTML = D.inner(ver, H, W);
    const d = c.d, n22 = 3 + 33 + (d.spare ? d.spare.length : 0);
    $('innH').textContent = `Cánh trong: 11 khối motor xếp ${d.per} khối mỗi hàng × ${d.nRow} hàng`;
    $('innLead').textContent = (v.hmi ? 'Màn TG765 ở trên cùng, 3 đèn pha bên trái màn, 2 lỗ dự phòng bên phải. ' : '3 đèn pha ở trên cùng. ') +
      `Mỗi khối motor rộng ${d.P} mm: bảng tên, đèn xanh Chạy, đèn đỏ Lỗi, công tắc Tự động – 0 – Tay.`;
    $('innNotes').innerHTML = [
      `${n22} lỗ Φ22,3 cho đèn và công tắc` + (v.hmi ? ', 1 lỗ 192 × 138,5 cho màn (mặt màn kín nước IP65).' : '.'),
      `Công tắc thấp nhất cách nền ${Math.round(d.gLow)} mm, trên mức tối thiểu ${R.ctrlMin} mm.`,
      ...(v.hmi ? [`Tâm màn cách nền ${Math.round(d.gHmi)} mm. Muốn đọc màn thoải mái hơn thì kê đế 300 hoặc đặt tủ lên bệ bê tông.`] : []),
      'Dừng khẩn đã dời ra cánh ngoài. Nếu vẫn để SB0 ở cánh trong, khe giữa 2 cánh phải tăng thêm 5 mm vì đầu nấm nhô 50 mm.',
      'Cánh trong khóa vít 1/4 vòng; nối đất cánh bằng dây đồng bện vì có điện 220 V trên cửa.'
    ].map(t => `<li>${E(t)}</li>`).join('');

    /* tấm gắn */
    const pv = D.plateView(ver, H, W);
    $('plFig').innerHTML = pv.svg;
    $('rowT').querySelector('tbody').innerHTML = pv.p.rows.map((r, i) => {
      const pct = Math.round(r.w / pv.p.L * 100);
      return `<tr><td>H${i + 1}</td><td>${E(r.t)}</td><td class="num">${vn(r.w)}</td><td class="num ${pct / 100 > R.fillMax ? 'no' : 'ok'}">${pct} %</td></tr>`;
    }).join('');
    let pn = `Cầu đấu dưới cùng cách đáy tủ ${tbGap} mm (cần ≥ ${R.tbBase}). Ray dùng được dài ${pv.p.L} mm sau khi trừ 2 máng đứng.`;
    if (ver === 'plc') {
      const c9 = C.check('plc', 900, 800, 400);
      pn += ` Bản PLC gộp được 2 dải cầu đấu thành 1 hàng để vừa vỏ cao 900, nhưng khi đó công tắc thấp nhất chỉ cách nền ${Math.round(c9.d.gLow)} mm với đế 200, phải kê đế 300 mới đạt.`;
    } else pn += ' Bản rơ le có thêm 3 rơ le phao, 2 timer đôi, 2 timer tuần nên không gộp được hàng nào: vỏ cao 900 thiếu chỗ.';
    $('plNote').textContent = pn;

    /* chiều sâu */
    $('secFig').innerHTML = D.section(ver, H, W, Dp);
    $('dNeed').textContent = vn(c.dp.sum);
    const parts = c.dp.parts.concat([['Dư', Math.max(0, c.spare)]]);
    $('dBars').innerHTML = parts.map(([t, x], i) => `<div class="r"><span>${E(t)}</span><span class="t"><i class="${i === parts.length - 1 ? 'cool' : ''}" style="width:${(x / Dp * 100).toFixed(1)}%"></i></span><span class="v">${vn(x)}</span></div>`).join('');
    const s350 = 350 - c.dp.sum, s300 = c.dp.sum - 300;
    $('dVerdict').textContent = `Vỏ sâu ${Dp}: ${c.spare >= 0 ? 'dư ' + vn(c.spare) : 'thiếu ' + vn(-c.spare)} mm. Vỏ 350 chỉ dư ${vn(s350)} mm, bó dây và cáp vào ở đáy sẽ chật. Vỏ 300 thiếu ${vn(s300)} mm.`;

    /* đáy tủ */
    $('botFig').innerHTML = D.bottom(ver, W, Dp);
    $('glT').querySelector('tbody').innerHTML = DUCT.glands.map(([m, k, t]) => `<tr><td>${m}</td><td class="num">${k}</td><td>${E(t)}</td></tr>`).join('');

    /* nhiệt */
    $('hTitle').textContent = `Nhiệt: ${vn(ht.P)} W bên trong, phơi nắng cần quạt ≥ ${ht.Vr} m³/h`;
    $('sunW').textContent = ht.sunW;
    const bars = [['Trời nóng nhất', ht.amb, ''], ['Trong tủ, bóng râm', ht.amb + ht.shade, 'cool'], ['Trong tủ, phơi nắng, không quạt', ht.amb + ht.sun, 'hot'], [v.hmi ? 'Giới hạn chọn (màn TG765)' : 'Giới hạn chọn (timer)', ht.tMax, '']];
    $('tBars').innerHTML = bars.map(([t, x, k]) => `<div class="r"><span>${E(t)}</span><span class="t"><i class="${k}" style="width:${(x / 70 * 100).toFixed(1)}%"></i></span><span class="v">${vn(x)} °C</span></div>`).join('');
    const fsz = ht.Vr <= 120 ? 'cỡ 150 × 150' : ht.Vr <= 230 ? 'cỡ 204 × 204, hoặc 2 quạt 150 × 150' : 'cỡ 255 × 255';
    $('fanV').textContent = `Bóng râm: trong tủ chỉ nóng hơn trời ${vn(ht.shade)} °C, không cần quạt. Phơi nắng: cần ${ht.V} m³/h gió thật; quạt có lọc và cửa gió lọc làm mất khoảng 40 % lưu lượng nên chọn quạt ghi ≥ ${ht.Vr} m³/h (${fsz}), 220 V, thermostat đặt 35 °C. Giới hạn ${ht.tMax} °C vì ${ht.why}.`;
    $('heatT').querySelector('tbody').innerHTML = ht.list.map(([t, w]) => `<tr><td>${E(t)}</td><td class="num">${vn(w)}</td></tr>`).join('') +
      `<tr><td><b>Tổng</b> (bề mặt tỏa nhiệt ${vn(ht.A)} m²)</td><td class="num"><b>${vn(ht.P)}</b></td></tr>`;

    /* thông số gửi xưởng */
    const ey = R.plinth + H - 170;
    $('spec').textContent = [
      `VỎ TỦ ĐIỆN NGOÀI TRỜI 2 LỚP CÁNH · ${v.name.toUpperCase()}`,
      `Thân tủ: cao ${H} × rộng ${W} × sâu ${Dp} mm (chưa tính đế và mái).`,
      'Vật liệu: inox 304 dày 1,5 mm cho thân, 2,0 mm cho cánh ngoài; gần bồn clo dùng inox 316. Phương án rẻ hơn: tôn mạ kẽm 1,5–2,0 mm sơn tĩnh điện RAL 7035.',
      'Cấp bảo vệ: IP55, gioăng PU đổ liền ở cả 2 cánh.',
      `Cánh ngoài: 1 cánh, bản lề trái, tay nắm khóa có chìa và móc ổ khóa, 1 lỗ Φ22,3 cho nút dừng khẩn (tâm cách nền ${ey} mm khi đế ${R.plinth}, cách mép phải 140 mm), túi đựng bản vẽ A4 ở mặt trong.`,
      `Cánh trong: tôn 2,0 mm sơn RAL 7035, bản lề trái, khóa vít 1/4 vòng, kích thước ${d.wi} × ${d.hi} mm, khoét ${n22} lỗ Φ22,3` + (v.hmi ? ' và 1 lỗ 192 × 138,5 cho màn TG765' : '') + ' theo bản vẽ cánh trong.',
      `Tấm gắn thiết bị: ${c.p.pw} × ${c.p.ph} mm, tôn mạ kẽm 2,5 mm, bắt trên bát cách vách sau 20 mm.`,
      `Mái che: 2 lớp, cách nóc ${R.roofGap} mm, nhô ${R.roofOver} mm ra 4 phía, dốc về phía sau.`,
      `Đế: cao ${R.plinth} mm, nắp trước và sau tháo được để luồn cáp.`,
      'Đáy: 2 tấm tháo rời, chưa khoét (khoét tại chỗ: 1 × M25, 14 × M20, 4 × M16).',
      `Thông gió: 1 cửa gió có lọc ở hông dưới, 1 quạt có lọc ở hông trên, cả 2 có chụp mưa; quạt ≥ ${ht.Vr} m³/h 220 V, thermostat 35 °C.`,
      'Nối đất: bu lông M8 trên thân, dây đồng bện nối 2 cánh và tấm gắn.',
      'Phụ kiện: 4 lỗ bắt nở xuống bệ, móc cẩu tháo được.'
    ].join('\n');

    /* nguồn số liệu */
    $('srcT').querySelector('tbody').innerHTML = Object.values(DEV).map(x => {
      const dim = x.w ? `${vn(x.w)} × ${vn(x.h)} × ${vn(x.d)}` : `sau cửa ${x.back}, nhô ${x.front}`;
      return `<tr><td>${E(x.t)}</td><td class="num">${E(dim)}</td><td class="${x.c === 'c' ? 'ok' : x.c === 'k' ? '' : 'tg'}">${CONF[x.c]}</td><td>${E(x.src)}</td></tr>`;
    }).join('');
  }

  let INFO = {}, SEL = null, Z = 1;
  function zoom(z) {
    Z = z;
    const sv = $('insFig').querySelector('svg');
    if (sv) { sv.style.width = (z * 100) + '%'; sv.style.minWidth = Math.round(900 * z) + 'px'; }
    document.querySelectorAll('.zoom button').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.z) === z)));
  }
  function pick(k) {
    $('insFig').querySelectorAll('.dv.sel').forEach(g => g.classList.remove('sel'));
    const it = k && INFO[k];
    if (!it) { SEL = null; return; }
    SEL = k;
    $('insFig').querySelectorAll('.dv').forEach(g => { if (g.dataset.k === k) g.classList.add('sel'); });
    $('insInfo').innerHTML = `<h3>${E(it[0])}</h3><p class="m">${E(it[1])}</p><p>${E(it[2])}</p>`;
  }
  $('insFig').addEventListener('click', e => { const g = e.target.closest('.dv'); if (g) pick(g.dataset.k); });
  document.querySelectorAll('.zoom button').forEach(b => b.addEventListener('click', () => {
    const box = $('insFig'), fx = (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth, fy = (box.scrollTop + box.clientHeight / 2) / box.scrollHeight;
    zoom(Number(b.dataset.z));
    box.scrollLeft = fx * box.scrollWidth - box.clientWidth / 2; box.scrollTop = fy * box.scrollHeight - box.clientHeight / 2;
  }));
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => {
    ver = b.dataset.v;
    try { localStorage.setItem('tu2lop.ver', ver); } catch (e) { }
    render();
  }));
  $('size').addEventListener('change', e => { size = e.target.value.split(',').map(Number); render(); });
  $('candT').addEventListener('click', e => {
    const b = e.target.closest('button[data-s]');
    if (!b) return;
    size = b.dataset.s.split(',').map(Number);
    render();
    $('heroFig').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('copy').addEventListener('click', async () => {
    const t = $('spec').textContent;
    try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Đã chép'; }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('spec')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); $('copy').textContent = 'Đã chọn sẵn, bấm Ctrl+C'; }
    setTimeout(() => { $('copy').textContent = 'Chép thông số'; }, 2500);
  });
  render();
}
