/* Số liệu thiết bị và quy ước bố trí. Đơn vị mm.
   c: độ tin cậy kích thước  c = chắc chắn (catalog), k = có khả năng cao, u = ước đoán */
(function (G) {
  const DEV = {
    QF0: { t: 'CB tổng 3P 30A · LS ABN53c', w: 75, h: 130, d: 82, c: 'c', src: 'Catalog LS Metasol MCCB: 75×130×60, cao tới cần gạt 82' },
    F: { t: 'Đế cầu chì 10×38, 1 cực', w: 18, h: 81, d: 68, c: 'k', src: 'Cỡ phổ biến của đế cầu chì gắn ray 10×38' },
    KP: { t: 'Rơ le bảo vệ pha RM22TR33', w: 22.5, h: 93, d: 80, c: 'k', src: 'Vỏ 22,5 mm gắn ray' },
    KF: { t: 'Rơ le MY2N + đế PYF08A', w: 30, h: 75, d: 85, c: 'k', src: 'Đế PYF08A rộng khoảng 29,5' },
    TT: { t: 'Timer đôi H3CR-F8 + đế P2CF-08', w: 50, h: 80, d: 101, c: 'k', src: 'Omron: mặt 48×48, cao khoảng 100,5 tính từ ray' },
    DTS: { t: 'Timer tuần DTS-100', w: 72, h: 90, d: 65, c: 'u', src: 'Chưa có bản vẽ, giả định loại gắn ray 4 module' },
    PLC: { t: 'PLC Xinje XD3-48R-E', w: 177.2, h: 100, d: 85, c: 'k', src: 'Sổ tay phần cứng XD: dài 177,2, lỗ bắt cách 166,2; cao và sâu ước đoán' },
    PS: { t: 'Nguồn 24V HDR-30-24', w: 35, h: 90, d: 55, c: 'k', src: 'Mean Well HDR-30: 35×90×54,5' },
    E4AD: { t: 'Module analog Xinje XD-E4AD', w: 63, h: 108, d: 89.9, c: 'c', src: 'Sổ tay module mở rộng XD: 63×108×89,9; nguồn 24VDC' },
    TH: { t: 'Thermostat làm mát KTS 011 (thường hở, nóng thì đóng)', w: 33, h: 60, d: 43, c: 'k', src: 'Loại KTS 011 gắn ray: 60×33×43' },
    RLY: { t: 'Rơ le cách ly mỏng 24VDC, tiếp điểm mạ vàng (Omron G2RV-SR500-AP DC24)', w: 6.2, h: 90, d: 80, c: 'k', src: 'Catalog Omron G2RV-SR: rộng 6,2 mm, cao 90, sâu 80; loại -AP mạ vàng cho tải nhỏ như ngõ vào PLC' },
    FT: { t: 'Cầu đấu cầu chì 5 × 20 (UK 5-HESI hoặc tương đương)', w: 8.2, h: 72, d: 60, c: 'k', src: 'Cầu đấu cầu chì 5 × 20: rộng 8,2 mm (Có khả năng cao)' },
    K: { t: 'Contactor MC-9b + rơ le nhiệt MT-32', w: 45, h: 135, d: 90, c: 'c', src: 'LS: MC-9b 45×73,5×87,4 · MT-32 45×75×90; ghép thẳng cao khoảng 135' },
    UA: { t: 'Tiếp điểm phụ UA-1 gắn hông', w: 9.5, h: 73, d: 70, c: 'u', src: 'Ước đoán' },
    TB: { t: 'Cầu đấu 2,5 mm²', w: 5.2, h: 50, d: 45, c: 'k', src: 'Bước 5,2 mm như loại UK 2,5' },
    PE: { t: 'Cầu đấu tiếp địa 2,5 mm²', w: 5.2, h: 50, d: 45, c: 'k', src: 'Bước 5,2 mm' },
    HMI: { t: 'Màn Xinje TG765-MT', w: 200.4, h: 146.9, d: 42, cw: 192, ch: 138.5, c: 'c', src: 'Xinje: 200,4×146,9×48,5, lỗ khoét 192×138,5, mặt trước IP65' },
    SA: { t: 'Công tắc xoay 3 vị trí Φ22', back: 70, front: 45, c: 'k', src: 'Loại Φ22 có 2 khối tiếp điểm' },
    LP: { t: 'Đèn báo Φ22', back: 50, front: 25, c: 'k', src: 'Loại Φ22' },
    ES: { t: 'Nút dừng khẩn nấm Φ40', back: 70, front: 50, c: 'k', src: 'Loại Φ22 đầu nấm Φ40' }
  };

  const MOT = [
    ['P1', 'Bơm hố gom'], ['P2A', 'Bơm điều hòa A'], ['P2B', 'Bơm điều hòa B'], ['P3', 'Bơm bùn'],
    ['B1', 'Máy thổi khí 1'], ['B2', 'Máy thổi khí 2'], ['D1', 'Định lượng 1'], ['D2', 'Định lượng 2'],
    ['MX', 'Khuấy hóa chất'], ['P4A', 'Bơm cột lọc A'], ['P4B', 'Bơm cột lọc B']
  ].map(([id, name], i) => ({ id, name, n: i + 1 }));

  /* nhóm trên 1 hàng ray: [mã thiết bị, số lượng, nhãn từng cái] */
  const KS = MOT.map(m => 'K' + m.n);
  const VER = {
    rl: {
      id: 'rl', name: 'Bản rơ le', tb: 74, pe: 13, hmi: false,
      rows: [
        { t: 'Bảo vệ, rơ le phao, timer đôi', h: 130, g: [['QF0', 1, ['QF0']], ['F', 5, ['F1', 'F2', 'F3', 'F4', 'F5']], ['KP', 1, ['KP']], ['KF', 3, ['KF1', 'KF2', 'KF3']], ['TT', 2, ['TT1', 'TT2']]] },
        { t: 'Contactor + rơ le nhiệt (K2, K3 có UA-1)', h: 135, g: [['K', 11, KS, { ua: ['K2', 'K3'] }]] },
        { t: 'Timer tuần + cầu đấu điều khiển X0 · XB · X2', h: 90, g: [['DTS', 2, ['DTS1', 'DTS2']], ['TS', 41, 'X0 · XB · X2', 2]] },
        { t: 'Cầu đấu ra motor X1', h: 60, g: [['TS', 33, 'X1 · U V W', 11]] }
      ]
    },
    plc: {
      id: 'plc', name: 'Bản PLC', tb: 78, pe: 13, hmi: true,
      /* vỏ đã mua 1200 × 600 × 350: tấm gắn chật, cho phép mỗi hàng đầy tới 96 %, khe máng 10 mm */
      fixed: [1200, 600, 350], gap: 10, fillMax: 0.96,
      rows: [
        { t: 'Bảo vệ, nguồn 24V, thermostat quạt', h: 130, g: [['QF0', 1, ['QF0']], ['F', 7, ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7']], ['KP', 1, ['KP']], ['PS', 1, ['PS1']], ['TH', 1, ['TH1']]] },
        { t: 'PLC + chỗ chừa 3 module analog XD-E4AD (lắp sau)', h: 110, g: [['PLC', 1, ['PLC']], ['E4AD', 3, ['AD1', 'AD2', 'AD3']]] },
        { t: 'Contactor + rơ le nhiệt K1–K6, chỗ chừa cầu đấu trạm đo TA + cầu chì F10 (lắp sau)', h: 135, g: [['K', 6, KS.slice(0, 6)], ['TS', 15, 'TA · trạm đo AT-01', { pe: 1, tail: ['FT', ['F10']] }]] },
        { t: 'K7–K11, cầu đấu phao TF + rơ le cách ly KF1–KF3, cầu đấu điều khiển TC + cầu chì F8 · F9', h: 135, g: [['K', 5, KS.slice(6)], ['TS', 6, 'TF · phao', { tail: ['RLY', ['KF1', 'KF2', 'KF3']] }], ['TS', 10, 'TC · dây 3, COM', { tail: ['FT', ['F8', 'F9']] }]] },
        { t: 'Cầu đấu chung TB · TN và cầu đấu ra motor TM', h: 60, g: [['TS', 28, 'TB · TN', 1], ['TS', 33, 'TM · U V W', 11]] }
      ]
    }
  };

  /* quy ước bố trí (mm) */
  const RULE = {
    plateIn: 50,        // tấm gắn = vỏ trừ 50 mỗi chiều (25 mỗi bên), xưởng gia công thường làm vậy
    vDuct: 40,          // máng đứng 2 bên 40×60
    hDuct: 60,          // máng ngang 60×60
    gap: 15,            // khe giữa máng và thiết bị
    gapDev: 10,         // khe giữa các nhóm trên ray
    endDev: 20,         // chặn cuối 2 đầu mỗi nhóm thiết bị
    endTS: 21,          // chặn cuối + nắp cuối mỗi dải cầu đấu
    topDuct: 40,        // máng ngang trên cùng (dây sang cửa)
    fillMax: 0.85,      // mỗi hàng ray chừa ít nhất 15 % trống
    tbBase: 200,        // cầu đấu cách đáy tủ ≥ 200 (IEC 61439-1 mục 8.8)
    plinth: 200,        // đế tủ
    ctrlMin: 600,       // tay vận hành cao ≥ 0,6 m so với nền (IEC 60204-1)
    ctrlMax: 1700,
    innerIn: 35,        // cánh trong lùi vào khung 35 mỗi bên
    doorMargin: 40,
    pitchMin: 95,       // bước khối motor trên cửa (2 đèn Φ22 + công tắc + nhãn)
    roof: 60, roofGap: 25, roofOver: 40,
    /* xếp chồng chiều sâu, từ mặt cánh ngoài vào vách sau */
    outer: 25,          // cánh ngoài + gờ + gioăng
    frontGap: 15,       // chừa thêm trước núm công tắc
    innerT: 2,
    clear: 50,          // khe giữa đuôi thiết bị cửa và đầu thiết bị trên tấm
    rail: 7.5,
    plateBack: 23,      // tấm dày 3 + bát đỡ 20
    bendMin: 30         // dư tối thiểu để gọi là "thoải mái"
  };

  const CANDS = [[1200, 600, 350], [800, 600, 300], [800, 800, 350], [900, 800, 350], [900, 800, 400], [1000, 700, 400], [1000, 800, 350], [1000, 800, 400], [1200, 800, 400]];

  /* nhiệt tỏa bên trong (W), ước đoán theo số máy chạy cùng lúc nhiều nhất là 8 */
  const HEAT = {
    common: [['Cuộn hút 8 contactor đang hút (2,5 W/cái)', 20], ['Rơ le nhiệt 8 motor đang chạy (1,5 W/cái)', 12], ['CB tổng QF0 ở khoảng 17 A', 3], ['5 cầu chì', 2.5], ['Rơ le bảo vệ pha KP', 2], ['Đèn LED trên cửa trong (3 đèn pha + 8 đèn chạy)', 5.5], ['Dây dẫn, cầu đấu', 5]],
    rl: [['3 rơ le phao MY2N', 2.7], ['2 timer đôi H3CR-F8', 4], ['2 timer tuần DTS-100', 2]],
    plc: [['PLC XD3-48R-E', 12], ['3 module analog XD-E4AD (1 W/cái)', 3], ['Màn TG765 (phần nằm trong tủ)', 5], ['Hao phí nguồn 24V', 3.5]]
  };
  const TEMP = { amb: 38, sun: 200, rl: { max: 50, why: 'timer tuần, timer đôi chịu tới khoảng 50–55 °C' }, plc: { max: 45, why: 'màn TG765 chịu tới 50 °C, chừa 5 °C' } };

  /* dải kẹp ghi theo đường kính cáp thường gặp (Có khả năng cao): đo cáp thật trước khi mua ốc, đường kính cáp phải nằm trong dải kẹp */
  const DUCT = { glands: [['M25', 1, 'Cáp nguồn vào 4×6 mm² · kẹp 13–18 mm'], ['M20', 11, 'Cáp 11 motor CVV 4×2,5 mm² · loại kẹp 10–14 mm'], ['M16', 3, 'Cáp 3 phao · kẹp 5–10 mm'], ['M16', 1, 'Dây tiếp địa · kẹp 4–8 mm'], ['M20', 1, 'Cáp nguồn tủ đo AT-01 CVV 3×1,5 mm² · kẹp 6–12 mm'], ['M20', 1, 'Cáp tín hiệu AT-01 6 cặp chống nhiễu · kẹp 6–12 mm'], ['M20', 1, 'Dự phòng (nút bịt)']] };

  /* phần lắp sau: trạm đo AT-01 (3 module XD-E4AD, cầu đấu TA, F10, cáp tủ đo) chưa lắp đợt này, chỉ chừa chỗ trên ray */
  const LATER = { at01: true };

  G.TU = { DEV, MOT, VER, RULE, CANDS, HEAT, TEMP, DUCT, LATER };
})(typeof window !== 'undefined' ? window : globalThis);
