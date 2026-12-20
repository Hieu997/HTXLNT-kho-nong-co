/* =====================================================================
   Cấu hình chung: cảm biến, giới hạn QCVN 40:2025/BTNMT, bản đồ thanh ghi
   Sửa ở đây khi đổi cảm biến, dải đo hoặc thanh ghi PLC.
   ===================================================================== */
window.CFG = (() => {
  /* 12 kênh trên 3 module XD-E4AD (ID10000…, ID10100…, ID10200…), đặt chế độ 0–20 mA:
     4 mA = 3277, 20 mA = 16383, dưới 3,2 mA là đứt dây. PLC quy đổi ra D400–D411.
     d: thanh ghi D; k: hệ số (giá trị thật = D / k); lo, hi: dải ứng với 4 mA và 20 mA.
     at: vị trí trên sơ đồ; out: chỉ tiêu nước xả (chỉ đánh giá khi đang xả, D431 = 1);
     src: lấy từ đâu; en: false là kênh dự phòng, chưa lắp đầu dò (ẩn trên trang).
     Trạm hiện chỉ mua tủ đo AT-01 (AI-01…AI-05). Lắp thêm đầu dò: đổi en về true và bật kênh trong chương trình PLC. */
  const S_ALL = [
    { id: 'ph_out',   tag: 'AI-01', name: 'pH đầu ra',          unit: '',      lo: 0,    hi: 14,  k: 100, d: 400, mod: 1, ch: 0, at: 'out', out: true,  dec: 2, src: 'AT-01 · cảm biến pH (có đo nhiệt độ)' },
    { id: 'temp_out', tag: 'AI-02', name: 'Nhiệt độ đầu ra',    unit: '°C',    lo: 0,    hi: 50,  k: 10,  d: 401, mod: 1, ch: 1, at: 'out', out: true,  dec: 1, src: 'AT-01 · cảm biến pH' },
    { id: 'cl',       tag: 'AI-03', name: 'Clo dư đầu ra',      unit: 'mg/L',  lo: 0,    hi: 5,   k: 100, d: 402, mod: 1, ch: 2, at: 'out', out: true,  dec: 2, src: 'AT-01 · cảm biến clo dư' },
    { id: 'color',    tag: 'AI-04', name: 'Độ màu đầu ra',      unit: 'Pt-Co', lo: 0,    hi: 500, k: 1,   d: 403, mod: 1, ch: 3, at: 'out', out: true,  dec: 0, src: 'AT-01 · cảm biến độ màu' },
    { id: 'tss',      tag: 'AI-05', name: 'TSS đầu ra',         unit: 'mg/L',  lo: 0,    hi: 500, k: 10,  d: 404, mod: 2, ch: 0, at: 'out', out: true,  dec: 0, src: 'AT-01 · cảm biến TSS' },
    { id: 'q_out',    tag: 'AI-06', name: 'Lưu lượng đầu ra',   unit: 'm³/h',  lo: 0,    hi: 10,  k: 100, d: 405, mod: 2, ch: 1, at: 'out', out: false, dec: 2, src: 'đồng hồ lưu lượng trên ống xả · dự phòng, chưa lắp', en: false },
    { id: 'do',       tag: 'AI-07', name: 'DO bể aerotank',     unit: 'mg/L',  lo: 0,    hi: 20,  k: 100, d: 406, mod: 2, ch: 2, at: 'aero', out: false, dec: 1, src: 'đầu dò DO · dự phòng, chưa lắp', en: false },
    { id: 'ph_eq',    tag: 'AI-08', name: 'pH bể điều hòa',     unit: '',      lo: 0,    hi: 14,  k: 100, d: 407, mod: 2, ch: 3, at: 'dh',  out: false, dec: 2, src: 'đầu dò pH · dự phòng, chưa lắp', en: false },
    { id: 'orp',      tag: 'AI-09', name: 'ORP bể anoxic',      unit: 'mV',    lo: -500, hi: 500, k: 1,   d: 408, mod: 3, ch: 0, at: 'ano', out: false, dec: 0, src: 'đầu dò ORP · dự phòng, chưa lắp', en: false },
    { id: 'lv_eq',    tag: 'AI-10', name: 'Mức bể điều hòa',    unit: 'm',     lo: 0,    hi: 4,   k: 100, d: 409, mod: 3, ch: 1, at: 'dh',  out: false, dec: 2, src: 'cảm biến mức thủy tĩnh · dự phòng, chưa lắp', en: false },
    { id: 'cod',      tag: 'AI-11', name: 'COD đầu ra',         unit: 'mg/L',  lo: 0,    hi: 500, k: 10,  d: 410, mod: 3, ch: 2, at: 'out', out: true,  dec: 0, src: 'dự phòng', en: false },
    { id: 'nh4',      tag: 'AI-12', name: 'Amoni (N-NH₄⁺) đầu ra', unit: 'mg/L', lo: 0,  hi: 50,  k: 100, d: 411, mod: 3, ch: 3, at: 'out', out: true,  dec: 1, src: 'dự phòng', en: false }
  ];
  const S = S_ALL.filter(s => s.en !== false), SPARE = S_ALL.filter(s => s.en === false);

  /* QCVN 40:2025/BTNMT, lưu lượng xả F ≤ 2 000 m³/ngày (trạm 50 m³/ngày).
     Cột B là mặc định khi chưa xác định được phân vùng xả thải. */
  const QCVN = {
    ph_out:   { A: [6, 9],  B: [6, 9],  C: [6, 9] },
    temp_out: { A: [null, 40], B: [null, 40], C: [null, 40] },
    cod:      { A: [null, 65], B: [null, 90], C: [null, 130] },
    tss:      { A: [null, 40], B: [null, 80], C: [null, 120] },
    nh4:      { A: [null, 5],  B: [null, 10], C: [null, 12] },
    cl:       { A: [null, 1],  B: [null, 2],  C: [null, 2] },
    color:    { A: [null, 50], B: [null, 100], C: [null, 150] }
  };

  /* Ngưỡng vận hành (không phải quy chuẩn): cảnh báo sớm cho người vận hành */
  const PROC = {
    do:    { lo: 1.5, hi: null, why: 'DO thấp: vi sinh thiếu khí, amoni đầu ra sẽ tăng' },
    cl:    { lo: 0.3, hi: null, why: 'Clo dư đầu ra thấp: khử trùng chưa đủ, coliform có thể vượt' },
    orp:   { lo: null, hi: 50, why: 'ORP bể anoxic cao: còn oxy, khử nitrat kém' },
    ph_eq: { lo: 6, hi: 9.5, why: 'pH đầu vào bất thường: kiểm tra nguồn thải' },
    lv_eq: { lo: null, hi: 3.5, why: 'Bể điều hòa sắp đầy' }
  };

  /* Thanh ghi trạng thái khác (Modbus đọc liên tiếp D400–D431) */
  const REG = {
    first: 400, count: 32,
    vol_today: 420, /* HD404–HD405 trong PLC (lít × 360), chép ra D420–D421 (32 bit, lít) */
    vol_yest: 422,  /* D422–D423 */
    fault: 430,     /* D430: bit 0…11 = AI-01…AI-12 dưới 3,2 mA (đứt dây, mất nguồn đầu dò) */
    xa: 431         /* D431 = 1: bơm cột lọc K10 hoặc K11 hút liên tục ≥ 3 phút, nước đang chảy qua trạm đo */
  };

  const COL_TXT = {
    A: 'Cột A: xả vào nguồn nước dùng cho cấp nước sinh hoạt hoặc cần quản lý, cải thiện chất lượng nước',
    B: 'Cột B: mặc định khi chưa xác định phân vùng xả thải',
    C: 'Cột C: xả vào nguồn nước ngoài 2 trường hợp trên'
  };

  return { S, S_ALL, SPARE, QCVN, PROC, REG, COL_TXT, byId: Object.fromEntries(S_ALL.map(s => [s.id, s])) };
})();
