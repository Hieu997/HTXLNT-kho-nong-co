/* Chương trình PLC Xinje XD3-48R-E dạng danh sách lệnh, để gõ vào XDPPro.
   Chia theo nhóm A–G, mỗi nhóm một việc, để kỹ sư sửa đúng chỗ:
   A khởi tạo và kiểm tra cài đặt · B an toàn, sẵn sàng, khởi động lần lượt, lọc phao · C phát hiện lỗi motor
   D đồng hồ và lịch · E điều khiển từng cụm motor · F cảnh báo quá trình · G thống kê.
   Mỗi dòng: [lệnh, chú thích]. Bảng địa chỉ đầy đủ tải ở file CSV. */
(() => {
const SM = window.SIM;
const MOT = SM.MOT;
const S = [];
const sec = (g, t, note, uses) => { const s = { g, t, note, uses, L: [] }; S.push(s); return s.L; };

/* giới hạn ô cài đặt: [địa chỉ, nhỏ nhất, lớn nhất, mặc định, ý nghĩa] · khớp trang Cài đặt, Lịch bùn trên màn */
const LIMS_G = [
  ['HD0', 1, 600, 20, 'phút luân phiên bơm điều hòa'], ['HD1', 10, 1440, 120, 'phút luân phiên máy thổi khí'],
  ['HD2', 5, 600, 60, 'giới hạn bơm hố gom chạy liền (phút)'], ['HD3', 5, 600, 60, 'giới hạn bể khử trùng cao liền (phút)'],
  ['HD4', 5, 1440, 240, 'giới hạn bể điều hòa cao liền (phút)'], ['HD5', 60, 20000, 1440, 'bơm không chạy quá số phút này thì nghi phao hỏng'],
  ['HD20', 0, 23, 6, 'khuấy: giờ bắt đầu'], ['HD21', 0, 59, 0, 'khuấy: phút bắt đầu'], ['HD22', 1, 12, 3, 'khuấy: cách mấy giờ'],
  ['HD23', 1, 24, 6, 'khuấy: số lần mỗi ngày'], ['HD24', 1, 120, 15, 'khuấy: số phút mỗi lần']
];
/* lịch bơm bùn 20 lần: lần n dùng HD(197+3n) giờ, HD(198+3n) phút, HD(199+3n) số phút chạy, HM(19+n) bật/tắt,
   D(198+2n) phút bắt đầu, D(199+2n) số phút đã qua từ giờ bắt đầu. Lần 1 08:00, lần 2 16:00 bật sẵn; lần 3–20 tắt, giờ mặc định 0–17 */
const NRUN = 20;
const RUN = Array.from({ length: NRUN }, (_, i) => ({ n: i + 1, h: 'HD' + (200 + 3 * i), m: 'HD' + (201 + 3 * i), d: 'HD' + (202 + 3 * i), on: 'HM' + (20 + i), a: 'D' + (200 + 2 * i), b: 'D' + (201 + 2 * i), dh: i < 2 ? [8, 16][i] : i - 2 }));
const LIMS_P3 = RUN.flatMap(r => [[r.h, 0, 23, r.dh, `bơm bùn lần ${r.n}: giờ`], [r.m, 0, 59, 0, `bơm bùn lần ${r.n}: phút`], [r.d, 1, 240, 20, `bơm bùn lần ${r.n}: số phút chạy`]]);
const LIMS = LIMS_G.concat(LIMS_P3);

/* ================= A · KHỞI TẠO VÀ KIỂM TRA CÀI ĐẶT ================= */
let L = sec('A', 'A1 · Lần đầu chạy: nạp giá trị cài đặt mặc định', 'HM10 giữ khi mất điện; đã nạp rồi thì bỏ qua, giá trị sửa trên màn được giữ.', 'HM10, HD0–HD5, HD20–HD24');
L.push(['LDI HM10', 'chưa khởi tạo']);
LIMS_G.forEach(([a, , , d, t]) => L.push([`MOV K${d} ${a}`, t + ' = ' + d]));
L.push(['SET HM10', 'đánh dấu đã khởi tạo']);

L = sec('A', 'A1b · Lần đầu có lịch bơm bùn 20 lần: nạp mặc định riêng', 'Cờ riêng HM11 nên nạp bản này lên PLC đã chạy bản cũ thì chỉ lịch bùn nhận mặc định, các cài đặt khác giữ nguyên. Lần 1 08:00, lần 2 16:00 chạy 20 phút; lần 3–20 tắt.', 'HM11, HD200–HD259, HM20–HM39');
L.push(['LDI HM11', 'chưa nạp lịch bùn 20 lần']);
LIMS_P3.forEach(([a, , , d, t]) => L.push([`MOV K${d} ${a}`, t + ' = ' + d]));
L.push(['SET HM20', 'bật lần 1'], ['SET HM21', 'bật lần 2'], ['ZRST HM22 HM39', 'tắt lần 3–20'], ['SET HM11', 'đánh dấu đã nạp lịch bùn']);

L = sec('A', 'A2 · Kiểm tra giá trị cài đặt mỗi vòng quét: ngoài giới hạn thì trả về mặc định', 'Chặn số 0 hoặc số lạ ghi từ màn, từ XDPPro, hoặc ô mới thêm khi nạp chương trình lên PLC đã có HM10. Muốn đổi giới hạn thì sửa ở đây và ở ô nhập trên màn.', 'HD0–HD5, HD20–HD24, HD200–HD259');
LIMS.forEach(([a, lo, hi, d, t]) => L.push([`LD< ${a} K${lo}`, `${t}: nhỏ hơn ${lo}`], [`OR> ${a} K${hi}`, `hoặc lớn hơn ${hi}`], [`MOV K${d} ${a}`, `trả về ${d}`]));

/* ================= B · AN TOÀN, SẴN SÀNG, KHỞI ĐỘNG LẦN LƯỢT ================= */
L = sec('B', 'B1 · Dừng khẩn, nút Reset', 'Dừng khẩn chốt HM154, giữ cả khi cúp điện: nhả nút ra, hoặc cúp rồi có điện lại, máy Tự động vẫn đứng yên cho tới khi bấm Reset trên màn. Reset dùng xung M101; PLC tự nhả M100 nên mất cáp màn lúc đang bấm cũng không kẹt nút. HM101–HM111, HM161–HM171 là lỗi motor, giữ khi cúp điện; M1–M11, M61–M71 là bản chép cho màn hình.', 'X3, HM101–HM111, HM154, HM161–HM171, M51, M54, M100, M101');
L.push(['LD X3', 'đang nhấn dừng khẩn'], ['SET HM154', 'chờ Reset sau dừng khẩn (giữ khi cúp điện)'],
  ['LD M100', 'nút Reset trên màn'], ['PLS M101', 'M101: xung 1 vòng quét'],
  ['LD M101', ''], ['RST M100', 'tự nhả nút Reset'], ['ZRST HM101 HM111', 'xóa lỗi không hút motor 1–11'], ['ZRST HM161 HM171', 'xóa lỗi contactor dính 1–11'],
  ['LD M101', ''], ['ANI X3', 'đã nhả dừng khẩn'], ['RST HM154', 'cho chạy lại'],
  ['LD HM154', ''], ['OUT M54', 'M54: chờ Reset sau dừng khẩn, cho màn hình'],
  ['LD X3', ''], ['OUT M51', 'M51: báo đang dừng khẩn trên màn']);

L = sec('B', 'B2 · Chờ điện ổn định 10 giây rồi mới sẵn sàng (M0)', 'Pha tốt, không dừng khẩn liền 10 giây thì M0 mới bật. Điện chập chờn thì đếm lại từ đầu, contactor không đóng cắt liên tục. Mất pha hoặc dừng khẩn thì M0 tắt ngay. M50 báo trễ 3 giây vì rơ le KP cần khoảng 2 giây mới hút sau khi có điện.', 'X2, X3, HM154, T60, T67, M0, M50');
L.push(['LD X2', 'pha tốt (KP 21-24)'], ['ANI X3', 'không nhấn dừng khẩn'], ['ANI HM154', 'đã Reset sau dừng khẩn'], ['TMR T60 K100 K100', 'ổn định 10 s'],
  ['LD X2', 'pha tốt'], ['ANI X3', 'không nhấn dừng khẩn'], ['ANI HM154', 'đã Reset'], ['AND T60', 'đã ổn định 10 s'], ['OUT M0', 'M0: hệ thống sẵn sàng'],
  ['LDI X2', 'mất pha, ngược pha, sụt áp'], ['TMR T67 K30 K100', 'liền 3 s'], ['LD T67', ''], ['OUT M50', 'M50: báo mất pha trên màn']);

L = sec('B', 'B3 · Khởi động lần lượt sau khi có điện lại', 'Máy thổi khí chạy ngay khi M0 bật, các bơm vào sau cách nhau 3 giây, để dòng khởi động không cộng dồn làm nhảy CB tổng. Bể phía sau được bơm trước: cột lọc, điều hòa, hố gom, rồi bơm bùn, khuấy.', 'M0, T61, T63–T66');
[['T61', 3, 'bơm cột lọc A (bơm B sau A 3 s nữa)'], ['T63', 9, '2 bơm điều hòa'], ['T64', 12, 'bơm hố gom'], ['T65', 15, 'bơm bùn'], ['T66', 18, 'khuấy hóa chất']]
  .forEach(([t, g, n]) => L.push(['LD M0', ''], [`TMR ${t} K${g * 10} K100`, `sau ${g} s: ${n}`]));

L = sec('B', 'B4 · Lọc rung 3 phao', 'Phao phải nổi liền 3 giây mới tính là cao, chìm liền 5 giây mới tính là thấp. Sóng nước làm phao chập chờn thì bơm không đóng cắt theo.', 'X0, X1, X32, M80–M82, T70–T75');
[['X0', 'M80', 'T70', 'T71', 'LS1 hố gom'], ['X1', 'M81', 'T72', 'T73', 'LS2 bể điều hòa'], ['X32', 'M82', 'T74', 'T75', 'LS3 bể khử trùng']].forEach(([x, m, a, b, t]) => L.push(
  [`LD ${x}`, `phao ${t} nổi`], [`ANI ${m}`, ''], [`TMR ${a} K30 K100`, 'liền 3 s'], [`LD ${a}`, ''], [`SET ${m}`, `${m}: ${t} cao`],
  [`LDI ${x}`, 'phao chìm'], [`AND ${m}`, ''], [`TMR ${b} K50 K100`, 'liền 5 s'], [`LD ${b}`, ''], [`RST ${m}`, `${m}: ${t} thấp`]));

/* ================= C · PHÁT HIỆN LỖI MOTOR ================= */
L = sec('C', 'C1 · Có lệnh chạy mà contactor không hút sau 3 giây (rơ le nhiệt nhảy, cuộn đứt, mất dây)', 'TMR Tn K30 K100: 30 × 100 ms = 3 s. Lỗi chốt ở HM101–HM111, giữ cả khi cúp điện, tới khi bấm Reset; chép ra M1–M11 cho màn hình.', 'Y0–Y12, X15–X25, X30, X31, T11–T21, HM101–HM111, M1–M11');
MOT.forEach(m => L.push([`LD ${m.y}`, `lệnh chạy K${m.n} · ${m.name}`], [`ANI ${m.xf}`, `K${m.n} chưa hút`], [`TMR ${m.tf} K30 K100`, 'chờ 3 s'], [`LD ${m.tf}`, ''], [`SET HM${100 + m.n}`, `lỗi ${m.name}`], [`LD HM${100 + m.n}`, ''], [`OUT ${m.mf}`, 'chép cho màn hình']));

L = sec('C', 'C2 · Đang Tự động, không có lệnh mà contactor vẫn hút sau 3 giây (contactor dính hoặc tiếp điểm ngõ ra Y dính)', 'Chỉ báo lỗi: PLC không tắt được contactor dính, phải cắt CB hoặc dừng khẩn rồi thay.', 'X4–X14, X26, X27, Y0–Y12, X15–X25, X30, X31, T31–T41, HM161–HM171, M61–M71');
MOT.forEach(m => L.push([`LD ${m.xa}`, `SA${m.n} Tự động`], [`ANI ${m.y}`, 'không có lệnh'], [`AND ${m.xf}`, `K${m.n} vẫn hút`], [`TMR ${m.tw} K30 K100`, 'chờ 3 s'], [`LD ${m.tw}`, ''], [`SET HM${160 + m.n}`, `K${m.n} dính · ${m.name}`], [`LD HM${160 + m.n}`, ''], [`OUT ${m.mw}`, 'chép cho màn hình']));

L = sec('C', 'C3 · Nhiều motor cùng không hút: nghi mất nguồn cuộn hút (nổ F8, F4)', 'Đếm số motor đang có lỗi không hút vào D30. Từ 3 motor trở lên mà không contactor nào đang hút thì báo M57, để thợ kiểm cầu chì trước, khỏi dò từng motor. Chỉ báo, không dừng thêm gì.', 'M1–M11, X15–X25, X30, X31, D30, M83, M57');
L.push(['LD SM000', ''], ['MOV K0 D30', '']);
MOT.forEach(m => L.push([`LD ${m.mf}`, ''], ['ADD D30 K1 D30', '']));
L.push(['LD>= D30 K3', 'từ 3 motor lỗi']);
// XDPPro chỉ cho tối đa 12 phần tử trên một hàng thang, nên tách làm 2 mạch qua bit nhớ M83
MOT.forEach(m => {
  L.push([`ANI ${m.xf}`, m.n === 1 ? 'không contactor nào đang hút' : '']);
  if (m.n === 6) L.push(['OUT M83', 'nhớ tạm, tách hàng vì quá 12 phần tử'], ['LD M83', '']);
});
L.push(['OUT M57', 'M57: kiểm tra F8, F4']);

/* ================= D · ĐỒNG HỒ VÀ LỊCH ================= */
L = sec('D', 'D1 · Đọc đồng hồ PLC', 'SD016 ngày, SD015 giờ, SD014 phút dạng BCD; BIN đổi sang số thường. D22 = số phút tính từ 0 giờ. MUL ghi kết quả 32 bit vào D22 và D23. T76: chờ 2 giây sau khi PLC chạy rồi mới dùng giờ để xét lịch.', 'SD014–SD016, D20–D24, T76');
L.push(['LD SM000', 'luôn bật'], ['BIN SD015 D20', 'D20 = giờ'], ['BIN SD014 D21', 'D21 = phút'], ['BIN SD016 D24', 'D24 = ngày trong tháng'],
  ['MUL D20 K60 D22', 'D22 = giờ × 60'], ['ADD D22 D21 D22', 'D22 = phút trong ngày'],
  ['LD SM000', ''], ['TMR T76 K20 K100', 'đồng hồ đọc ổn định']);

L = sec('D', 'D2a · Tính số phút đã trôi qua từ lần xét lịch trước → D25', 'HD32 là phút xét lịch gần nhất, HD34 là ngày, đều giữ khi cúp điện. Bình thường D25 = 1. Cúp điện 70 phút thì D25 = 70, nên lượt nào rơi vào lúc cúp vẫn được nhận ra và chạy bù. Cúp quá 1 ngày thì D25 = 1440. Chỉnh giờ lùi trên màn (M112 bật 2 giây) thì D25 = 0, không chạy thừa.', 'HM12, HD32–HD34, D22, D24–D26, M110, M112, T77, T78');
L.push(['LD T76', ''], ['ANI HM12', 'lần đầu chạy'], ['MOV D22 HD32', ''], ['MOV K0 HD33', ''], ['MOV D24 HD34', ''], ['SET HM12', ''],
  ['LD T76', ''], ['AND<> D22 HD32', 'đã sang phút khác'], ['TMR T78 K10 K100', 'liền 1 s, bỏ qua lúc giờ và phút đổi lệch nhau'], ['LD T78', ''], ['OUT M110', 'M110: xét lịch trong vòng quét này'],
  ['LD M110', ''], ['SUB D22 HD32 D25', 'số phút đã qua'],
  ['LD M110', ''], ['AND< D25 K0', 'qua 0 giờ'], ['ADD D25 K1440 D25', ''],
  ['LD M110', ''], ['AND<> D24 HD34', 'khác ngày'], ['AND>= D22 HD32', 'mà giờ không nhỏ hơn: cúp quá 24 giờ'], ['MOV K1440 D25', ''],
  ['LD M110', ''], ['SUB D24 HD34 D26', 'cách mấy ngày'],
  ['LD M110', ''], ['AND< D22 HD32', 'giờ nhỏ hơn: có qua 0 giờ'], ['AND<> D26 K1', 'mà không phải ngày liền sau'], ['AND<> D24 K1', 'và không phải mùng 1'], ['MOV K1440 D25', 'cúp quá 24 giờ'],
  ['LD M110', ''], ['AND M112', 'vừa chỉnh giờ trên màn'], ['SUB D22 HD32 D25', ''],
  ['LD M110', ''], ['AND M112', ''], ['AND< D25 K0', 'chỉnh lùi'], ['MOV K0 D25', 'không tính là qua ngày'],
  ['LD M112', ''], ['TMR T77 K20 K100', ''], ['LD T77', ''], ['RST M112', 'hết 2 s chỉnh giờ']);

L = sec('D', 'D2b · Lịch bơm bùn tuần hoàn 20 lần → M30', 'Lần n: HD(197+3n) giờ, HD(198+3n) phút, HD(199+3n) số phút chạy; HM(19+n) bật/tắt. Tới giờ thì nạp số phút vào HD33 (giữ khi cúp điện), mỗi phút trừ 1 khi hệ thống sẵn sàng; HD33 còn lớn hơn 0 thì M30 bật. Nhờ vậy cúp giữa chừng thì chạy nốt, cúp trùm giờ thì chạy bù 1 lượt, lượt vắt qua 0 giờ vẫn đủ phút, 2 lượt chồng nhau thì chạy liền. HD35 = lượt nào đang chạy; tắt lượt đó trên màn là dừng ngay.', 'HD200–HD259, HM20–HM39, HD33, HD35, D22, D25, D200–D239, M0, M110, M30');
L.push(['LD M110', ''], ['AND M0', 'chỉ trừ khi hệ thống sẵn sàng'], ['AND> HD33 K0', ''], ['SUB HD33 K1 HD33', 'bớt 1 phút']);
L.push(['LD SM000', '']);
RUN.forEach(r => L.push([`MUL ${r.h} K60 ${r.a}`, r.n === 1 ? 'giờ × 60 (MUL ghi 32 bit, ô sau bị ghi đè ngay)' : ''], [`ADD ${r.a} ${r.m} ${r.a}`, `${r.a} = phút bắt đầu lần ${r.n}`], [`SUB D22 ${r.a} ${r.b}`, `${r.b} = số phút đã qua từ giờ bắt đầu`]));
RUN.forEach((r, i) => L.push([`LD< ${r.b} K0`, i ? '' : 'chưa tới giờ hôm nay: tính từ hôm qua'], [`ADD ${r.b} K1440 ${r.b}`, ''],
  ['LD M110', ''], [`AND ${r.on}`, `lần ${r.n} bật`], [`AND< ${r.b} D25`, i ? '' : 'giờ bắt đầu nằm trong khoảng vừa trôi qua'], [`AND> ${r.d} HD33`, i ? '' : 'dài hơn phần đang còn'], [`MOV ${r.d} HD33`, 'nạp số phút chạy'], [`MOV K${r.n} HD35`, ''],
  [`LD= HD35 K${r.n}`, i ? '' : 'đang chạy lượt này'], [`ANI ${r.on}`, i ? '' : 'mà bị tắt trên màn'], ['MOV K0 HD33', i ? '' : 'dừng ngay']));
L.push(['LD M110', ''], ['MOV D22 HD32', 'nhớ phút vừa xét'], ['LD T76', ''], ['AND= D22 HD32', 'đã xét lịch của phút này'], ['MOV D24 HD34', 'mới nhớ ngày'],
  ['LD> HD33 K0', ''], ['OUT M30', 'M30: đến giờ bơm bùn']);

L = sec('D', 'D3 · Lịch khuấy bồn hóa chất 2 → M31', 'Lần thứ k = (số phút đã qua từ giờ bắt đầu) ÷ (HD22 × 60); phần dư < HD24 là đang trong phút khuấy. Qua 0 giờ thì cộng 1440 nên các lần sau nửa đêm vẫn chạy. Có điều kiện D44 > 0 để không chia cho 0.', 'HD20–HD24, HD32, D40–D47, M31');
L.push(['LD SM000', ''], ['MUL HD20 K60 D40', ''], ['ADD D40 HD21 D40', 'D40 = phút bắt đầu'], ['MUL HD22 K60 D44', 'D44 = chu kỳ (phút)'], ['SUB HD32 D40 D42', 'D42 = số phút đã qua (HD32: phút đã đọc ổn định)'],
  ['LD< D42 K0', 'chưa tới giờ hôm nay'], ['ADD D42 K1440 D42', 'tính tiếp từ hôm qua'],
  ['LD> D44 K0', 'chu kỳ khác 0'], ['DIV D42 D44 D46', 'D46 = lần thứ mấy, D47 = phút dư'],
  ['LD> D44 K0', ''], ['AND< D46 HD23', 'chưa quá số lần'], ['AND< D47 HD24', 'đang trong phút khuấy'], ['OUT M31', 'M31: đến giờ khuấy']);

L = sec('D', 'D4 · Chỉnh đồng hồ PLC tại tủ (màn) hoặc bằng laptop', 'TRD đọc giờ ra D50–D56: năm (2 số), tháng, ngày, giờ, phút, giây, thứ (0 = Chủ nhật). Nút M103 trên màn chép giờ hiện tại sang ô nhập D60–D66. Nút M102 ghi D60–D66 vào đồng hồ bằng TWR nếu không có ô nào sai (M105). Laptop: trong chế độ giám sát của XDPPro ghi D60–D66 rồi bật M102. Nạp bảo mật kiểu nâng cao thì XDPPro chỉ chỉnh giờ được qua lệnh TWR này.', 'D50–D56, D60–D66, M102–M106');
L.push(['LD SM000', 'luôn bật'], ['TRD D50', 'D50–D56 = năm, tháng, ngày, giờ, phút, giây, thứ'],
  ['LD M103', 'nút "Lấy giờ hiện tại" trên màn'], ['PLS M106', 'xung 1 vòng quét'],
  ['LD M106', ''], ['BMOV D50 D60 K7', 'chép giờ hiện tại sang ô nhập D60–D66'],
  ['LD< D60 K0', 'năm nhỏ hơn 0'], ['OR> D60 K99', 'năm lớn hơn 99'], ['OR< D61 K1', 'tháng'], ['OR> D61 K12', ''], ['OR< D62 K1', 'ngày'], ['OR> D62 K31', ''],
  ['OR< D63 K0', 'giờ'], ['OR> D63 K23', ''], ['OR< D64 K0', 'phút'], ['OR> D64 K59', ''], ['OR< D65 K0', 'giây'], ['OR> D65 K59', ''], ['OR< D66 K0', 'thứ'], ['OR> D66 K6', ''],
  ['OUT M105', 'M105: ô nhập giờ sai, màn báo đỏ, không ghi'],
  ['LD M102', 'nút "Ghi vào PLC" trên màn hoặc bật từ laptop'], ['PLS M104', 'xung 1 vòng quét'],
  ['LD M104', ''], ['ANI M105', 'các ô nhập đều đúng'], ['TWR D60', 'ghi giờ mới vào đồng hồ PLC'], ['SET M112', 'báo cho phần xét lịch biết vừa chỉnh giờ'],
  ['LD M104', ''], ['RST M102', 'tự nhả nút Ghi'], ['LD M106', ''], ['RST M103', 'tự nhả nút Lấy giờ']);

L = sec('D', 'D5 · Đồng hồ sai hoặc PLC hết pin', 'SM005 bật khi pin PLC dưới 2,5 V. Hết pin rồi mất điện thì đồng hồ về năm 2000 và cài đặt có thể mất. M58 chỉ báo, bơm vẫn chạy theo phao; lịch bùn và khuấy có thể lệch giờ. SD018 là năm dạng BCD: 26 đọc ra 38 (H26), 2026 đọc ra 8230 (H2026), nên xét cả 2 kiểu.', 'SM005, SD018, T76, M58');
L.push(['LD SM005', 'pin yếu'], ['OR< SD018 K26', 'năm 00–19: đồng hồ chưa chỉnh'], ['LD>= SD018 K32', 'năm 20–25 (BCD 2 số)'], ['AND< SD018 K38', ''], ['ORB', ''],
  ['LD>= SD018 K8192', 'năm 2000–2025 (BCD 4 số)'], ['AND< SD018 K8230', ''], ['ORB', ''], ['AND T76', ''], ['OUT M58', 'M58: thay pin CR2032, chỉnh giờ']);

/* ================= E · ĐIỀU KHIỂN TỪNG CỤM MOTOR ================= */
L = sec('E', 'E1 · Bơm hố gom (Y0 · K1)', 'Chạy khi phao LS1 nổi (đã lọc rung).', 'X4, M0, M1, M80, T64, Y0');
L.push(['LD X4', 'SA1 Tự động'], ['ANI M1', 'không lỗi'], ['AND M0', 'hệ thống sẵn sàng'], ['AND T64', 'tới lượt khởi động'], ['AND M80', 'phao LS1 nổi'], ['OUT Y0', 'K1 bơm hố gom']);

L = sec('E', 'E2 · 2 bơm điều hòa luân phiên, bơm này lỗi thì bơm kia chạy (Y1 · K2, Y2 · K3)', 'HD30 đếm số phút đã chạy, đủ HD0 phút thì đổi phiên. Phiên (HM120) và số phút đều giữ khi cúp điện, nên cúp nhiều lần 2 bơm vẫn chạy đều nhau. Khóa chéo theo phản hồi: bơm kia đang hút (kể cả chạy Tay) thì không ra lệnh. Contactor nào bị báo dính (M62, M63) thì PLC cho đúng bơm đó chạy: dính thật thì nó vẫn đang chạy, còn nếu chỉ tiếp điểm báo kẹt thì nước vẫn được bơm.', 'X5, X6, X16, X17, M0, M2, M3, M20, M40, M41, M62, M63, M81, T63, HM120, HD30, HD0, Y1, Y2');
L.push(['LD X5', 'SA2 Tự động'], ['ANI M2', 'A không lỗi'], ['AND M0', ''], ['OUT M40', 'M40: bơm A sẵn sàng'],
  ['LD X6', 'SA3 Tự động'], ['ANI M3', 'B không lỗi'], ['AND M0', ''], ['OUT M41', 'M41: bơm B sẵn sàng'],
  ['LD M81', 'phao LS2 nổi'], ['LD X16', 'K2 đã hút'], ['OR X17', 'hoặc K3 đã hút'], ['ANB', ''], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['INC HD30', 'đếm phút chạy'],
  ['LD>= HD30 HD0', 'đủ HD0 phút'], ['ALT HM120', 'đổi phiên: tắt = A, bật = B'], ['MOV K0 HD30', 'đếm lại từ 0'],
  ['LD HM120', ''], ['OUT M20', 'M20: phiên bơm, cho màn hình'],
  ['LD M81', 'phao LS2 nổi'], ['AND T63', 'tới lượt khởi động'], ['AND M40', 'A sẵn sàng'], ['LDI M20', 'đang phiên A'], ['ORI M41', 'hoặc B không sẵn sàng'], ['OR M62', 'hoặc K2 bị báo dính'], ['ANB', ''], ['ANI X17', 'K3 không hút'], ['OUT Y1', 'K2 bơm điều hòa A'],
  ['LD M81', ''], ['AND T63', ''], ['AND M41', 'B sẵn sàng'], ['LD M20', 'đang phiên B'], ['ORI M40', 'hoặc A không sẵn sàng'], ['OR M63', 'hoặc K3 bị báo dính'], ['ANB', ''], ['ANI Y1', 'khóa chéo với lệnh A'], ['ANI X16', 'K2 không hút'], ['OUT Y2', 'K3 bơm điều hòa B']);

L = sec('E', 'E3 · 2 bơm định lượng: hóa chất 1 → bể anoxic (Y6 · K7), hóa chất 2 → bể khử trùng (Y7 · K8)', 'Chạy khi một bơm điều hòa đã hút (phản hồi K2, K3), tức là lúc nước đang chảy qua các bể.', 'X12, X13, X16, X17, M0, M7, M8, Y6, Y7');
[['X12', 'M7', 'Y6', 7, 'định lượng 1 · hóa chất 1'], ['X13', 'M8', 'Y7', 8, 'định lượng 2 · hóa chất 2']].forEach(([x, m, y, n, t]) => L.push([`LD ${x}`, `SA${n} Tự động`], [`ANI ${m}`, ''], ['AND M0', ''], ['LD X16', 'K2 đã hút'], ['OR X17', 'hoặc K3 đã hút'], ['ANB', ''], [`OUT ${y}`, `K${n} ${t}`]));

L = sec('E', 'E4 · 2 máy thổi khí luân phiên, máy này lỗi thì máy kia chạy (Y4 · K5, Y5 · K6)', 'HD31 đếm phút đã chạy, đủ HD1 phút thì đổi máy. Phiên (HM121) và số phút giữ khi cúp điện. Khóa chéo và xử lý contactor dính như bơm điều hòa.', 'X10, X11, X21, X22, M0, M5, M6, M21, M42, M43, M65, M66, HM121, HD31, HD1, Y4, Y5');
L.push(['LD X10', 'SA5 Tự động'], ['ANI M5', ''], ['AND M0', ''], ['OUT M42', 'M42: máy 1 sẵn sàng'],
  ['LD X11', 'SA6 Tự động'], ['ANI M6', ''], ['AND M0', ''], ['OUT M43', 'M43: máy 2 sẵn sàng'],
  ['LD M0', ''], ['LD X21', 'K5 đã hút'], ['OR X22', 'hoặc K6 đã hút'], ['ANB', ''], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['INC HD31', 'đếm phút chạy'],
  ['LD>= HD31 HD1', 'đủ HD1 phút'], ['ALT HM121', 'đổi máy: tắt = máy 1, bật = máy 2'], ['MOV K0 HD31', 'đếm lại từ 0'],
  ['LD HM121', ''], ['OUT M21', 'M21: phiên máy, cho màn hình'],
  ['LD M42', ''], ['LDI M21', 'phiên máy 1'], ['ORI M43', 'hoặc máy 2 không sẵn sàng'], ['OR M65', 'hoặc K5 bị báo dính'], ['ANB', ''], ['ANI X22', 'K6 không hút'], ['OUT Y4', 'K5 máy thổi khí 1'],
  ['LD M43', ''], ['LD M21', 'phiên máy 2'], ['ORI M42', 'hoặc máy 1 không sẵn sàng'], ['OR M66', 'hoặc K6 bị báo dính'], ['ANB', ''], ['ANI Y4', 'khóa chéo với lệnh máy 1'], ['ANI X21', 'K5 không hút'], ['OUT Y5', 'K6 máy thổi khí 2']);

L = sec('E', 'E5 · Bơm bùn tuần hoàn bể lắng → bể aerotank (Y3 · K4)', 'Chạy theo lịch M30 (nhóm D2b).', 'X7, M0, M4, M30, T65, Y3');
L.push(['LD X7', 'SA4 Tự động'], ['ANI M4', ''], ['AND M0', ''], ['AND T65', 'tới lượt khởi động'], ['AND M30', 'đến giờ'], ['OUT Y3', 'K4 bơm bùn']);

L = sec('E', 'E6 · Motor khuấy bồn hóa chất 2 (Y10 · K9)', 'Chạy theo lịch M31 (nhóm D3).', 'X14, M0, M9, M31, T66, Y10');
L.push(['LD X14', 'SA9 Tự động'], ['ANI M9', ''], ['AND M0', ''], ['AND T66', 'tới lượt khởi động'], ['AND M31', 'đến giờ'], ['OUT Y10', 'K9 khuấy hóa chất']);

L = sec('E', 'E7 · 2 bơm cột lọc sau bể khử trùng chạy song song theo phao LS3 (Y11 · K10, Y12 · K11)', 'Phao LS3 nổi thì bơm A chạy, 3 giây sau bơm B chạy cùng; bơm nào lỗi hoặc không để Tự động thì bơm kia vẫn chạy một mình.', 'X26, X27, M0, M10, M11, M82, T61, T69, Y11, Y12');
L.push(['LD X26', 'SA10 Tự động'], ['ANI M10', 'bơm A không lỗi'], ['AND M0', ''], ['AND T61', 'tới lượt khởi động'], ['AND M82', 'phao LS3 nổi'], ['OUT Y11', 'K10 bơm cột lọc A'],
  ['LD M82', 'phao LS3 nổi'], ['AND T61', ''], ['TMR T69 K30 K100', 'bơm B vào sau 3 s'],
  ['LD X27', 'SA11 Tự động'], ['ANI M11', 'bơm B không lỗi'], ['AND M0', ''], ['AND M82', 'phao LS3 nổi'], ['AND T69', 'sau bơm A 3 s'], ['OUT Y12', 'K11 bơm cột lọc B']);

/* ================= F · CẢNH BÁO QUÁ TRÌNH ================= */
L = sec('F', 'F1 · Bơm hố gom chạy liền quá HD2 phút (phao kẹt, bơm không lên nước)', 'C2 đếm số phút K1 hút liên tục; K1 nhả thì đếm lại. Chỉ cảnh báo, không tắt bơm.', 'X15, C2, HD2, M52');
L.push(['LD X15', 'K1 đang hút'], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['CNT C2 HD2', 'đếm phút chạy liền'],
  ['LDI X15', 'K1 nhả'], ['RST C2', 'đếm lại'], ['LD C2', 'đủ HD2 phút'], ['OUT M52', 'M52: cảnh báo trên màn']);
L = sec('F', 'F2 · Bể khử trùng ở mức cao liền quá HD3 phút (bơm cột lọc không bơm được, cột lọc tắc, phao LS3 kẹt)', 'C3 đếm số phút phao LS3 nổi liên tục; phao chìm thì đếm lại. Chỉ cảnh báo, không tắt bơm.', 'X32, C3, HD3, M53');
L.push(['LD X32', 'phao LS3 nổi'], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['CNT C3 HD3', 'đếm phút mức cao'],
  ['LDI X32', 'phao LS3 chìm'], ['RST C3', 'đếm lại'], ['LD C3', 'đủ HD3 phút'], ['OUT M53', 'M53: cảnh báo trên màn']);

L = sec('F', 'F3 · Bể điều hòa ở mức cao liền quá HD4 phút (bơm không lên nước, phao LS2 kẹt cao)', 'C4 đếm số phút phao LS2 nổi liên tục. Bơm chìm chạy khô lâu dễ cháy nên phải có người xem. Chỉ cảnh báo, không tắt bơm.', 'X1, C4, HD4, M55');
L.push(['LD X1', 'phao LS2 nổi'], ['ANDP SM014', 'mỗi phút'], ['CNT C4 HD4', 'đếm phút mức cao'], ['LDI X1', 'phao LS2 chìm'], ['RST C4', 'đếm lại'], ['LD C4', 'đủ HD4 phút'], ['OUT M55', 'M55: cảnh báo trên màn']);
L = sec('F', 'F4 · Bơm chạy theo phao mà quá HD5 phút (24 giờ) không chạy lần nào: nghi phao đứt dây, kẹt thấp', 'Phao hỏng kiểu này thì bể tràn mà không có lỗi nào hiện. C5 bơm hố gom, C6 bơm điều hòa, C7 bơm cột lọc. Nghỉ lễ không có nước về cũng sẽ báo, kiểm phao rồi bỏ qua.', 'X15, X16, X17, X30, X31, M0, C5–C7, HD5, M56');
[['C5', ['X15'], 'bơm hố gom'], ['C6', ['X16', 'X17'], 'bơm điều hòa'], ['C7', ['X30', 'X31'], 'bơm cột lọc']].forEach(([c, xs, t]) => L.push(['LD M0', ''], ...xs.map(x => [`ANI ${x}`, `${t} không chạy`]), ['ANDP SM014', 'mỗi phút'], [`CNT ${c} HD5`, ''], [`LD ${xs[0]}`, 'bơm vừa chạy'], ...xs.slice(1).map(x => [`OR ${x}`, '']), [`RST ${c}`, 'đếm lại']));
L.push(['LD C5', ''], ['OR C6', ''], ['OR C7', ''], ['OUT M56', 'M56: kiểm tra phao']);
L = sec('F', 'F5 · Không có máy thổi khí nào chạy quá 30 phút', 'Bắt trường hợp sửa xong quên gạt công tắc về Tự động, hoặc cả 2 máy cùng lỗi: vi sinh trong bể aerotank thiếu khí.', 'X21, X22, M0, C8, M59');
L.push(['LD M0', ''], ['ANI X21', ''], ['ANI X22', 'cả 2 máy đều nghỉ'], ['ANDP SM014', 'mỗi phút'], ['CNT C8 K30', '30 phút'], ['LD X21', ''], ['OR X22', 'có máy chạy'], ['RST C8', 'đếm lại'], ['LD C8', ''], ['OUT M59', 'M59: máy thổi khí ngừng quá 30 phút']);

/* ================= G · THỐNG KÊ ================= */
L = sec('G', 'G · Đếm giờ chạy và số lần chạy từng motor', 'Giờ: HD100, HD102 … HD120 · phút lẻ: HD101 … HD121 · số lần: HD130 … HD140. Đếm cả khi chạy Tay.', 'X15–X25, X30, X31, SM014, HD100–HD121, HD130–HD140');
MOT.forEach(m => {
  const h = 'HD' + (100 + 2 * (m.n - 1)), mi = 'HD' + (101 + 2 * (m.n - 1)), st = 'HD' + (129 + m.n);
  L.push([`LD ${m.xf}`, `K${m.n} đang hút · ${m.name}`], ['ANDP SM014', 'mỗi phút'], [`INC ${mi}`, 'cộng 1 phút'],
    [`LD>= ${mi} K60`, 'đủ 60 phút'], [`INC ${h}`, 'cộng 1 giờ'], [`MOV K0 ${mi}`, ''],
    [`LDP ${m.xf}`, 'K vừa hút'], [`INC ${st}`, 'cộng 1 lần chạy']);
});
S.push({ g: '', t: 'Kết thúc', L: [['END', '']] });

/* ---------- bảng địa chỉ đầy đủ (cho kỹ sư, xuất CSV) ---------- */
const ADDR = [];
const ad = (a, g, t, w) => ADDR.push([a, g, t, w || 'PLC']);
SM.IN.slice().sort((p, q) => parseInt(p.a.slice(1), 8) - parseInt(q.a.slice(1), 8)).forEach(i => ad(i.a, 'Vào', `${i.dev} (${i.via}) · bật khi: ${i.txt}`, 'Thiết bị'));
SM.OUT.forEach(o => ad(o.a, 'Ra', `${o.dev} · dây ${o.w} → SA${o.m.n}:33`));
ad('M0', 'B', 'Hệ thống sẵn sàng');
MOT.forEach(m => ad(m.mf, 'C1', `Lỗi không hút · ${m.name}`));
ad('M20', 'E2', 'Phiên bơm điều hòa: tắt = A, bật = B (chép từ HM120)'); ad('M21', 'E4', 'Phiên máy thổi khí: tắt = máy 1, bật = máy 2 (chép từ HM121)');
ad('M80', 'B4', 'Phao LS1 cao, đã lọc rung'); ad('M81', 'B4', 'Phao LS2 cao, đã lọc rung'); ad('M82', 'B4', 'Phao LS3 cao, đã lọc rung'); ad('M83', 'C3', 'Nhớ tạm của mạch M57, tách hàng cho đủ 12 phần tử');
ad('M30', 'D2b', 'Đến giờ bơm bùn'); ad('M31', 'D3', 'Đến giờ khuấy');
ad('M40', 'E2', 'Bơm điều hòa A sẵn sàng'); ad('M41', 'E2', 'Bơm điều hòa B sẵn sàng'); ad('M42', 'E4', 'Máy thổi khí 1 sẵn sàng'); ad('M43', 'E4', 'Máy thổi khí 2 sẵn sàng');
ad('M50', 'B', 'Báo mất pha'); ad('M51', 'B', 'Báo đang dừng khẩn'); ad('M52', 'F1', 'Cảnh báo bơm hố gom chạy liền'); ad('M53', 'F2', 'Cảnh báo bể khử trùng cao liền'); ad('M54', 'B1', 'Chờ Reset sau dừng khẩn (chép từ HM154)');
ad('M55', 'F3', 'Cảnh báo bể điều hòa cao liền'); ad('M56', 'F4', 'Cảnh báo bơm quá 24 giờ chưa chạy, nghi phao hỏng'); ad('M57', 'C3', 'Báo nhiều motor cùng không hút: kiểm tra F8, F4'); ad('M58', 'D5', 'Báo PLC hết pin hoặc đồng hồ sai'); ad('M59', 'F5', 'Cảnh báo máy thổi khí ngừng quá 30 phút');
MOT.forEach(m => ad(m.mw, 'C2', `Contactor hoặc ngõ ra dính · ${m.name}`));
ad('M100', 'B', 'Nút Reset trên màn (nhấn nhả)', 'Màn hình'); ad('M101', 'B', 'Xung Reset 1 vòng quét');
ad('M102', 'D4', 'Nút Ghi giờ vào PLC (nhấn nhả, hoặc bật từ laptop)', 'Màn hình'); ad('M103', 'D4', 'Nút Lấy giờ hiện tại (nhấn nhả)', 'Màn hình'); ad('M104', 'D4', 'Xung ghi giờ'); ad('M105', 'D4', 'Ô nhập giờ sai, không ghi'); ad('M106', 'D4', 'Xung lấy giờ');
ad('M110', 'D2a', 'Vừa sang phút mới: xét lịch trong vòng quét này'); ad('M112', 'D2a', 'Vừa chỉnh giờ trên màn (bật 2 giây)');
RUN.forEach(r => ad(r.on, 'D2b', `Bật/tắt bơm bùn lần ${r.n}`, 'Màn hình'));
ad('HM10', 'A1', 'Đã nạp giá trị mặc định'); ad('HM11', 'A1b', 'Đã nạp lịch bơm bùn 20 lần'); ad('HM12', 'D2a', 'Đã ghi mốc xét lịch lần đầu');
MOT.forEach(m => ad('HM' + (100 + m.n), 'C1', `Lỗi không hút, giữ khi cúp điện · ${m.name}`));
ad('HM120', 'E2', 'Phiên bơm điều hòa, giữ khi cúp điện'); ad('HM121', 'E4', 'Phiên máy thổi khí, giữ khi cúp điện'); ad('HM154', 'B1', 'Chờ Reset sau dừng khẩn, giữ khi cúp điện');
MOT.forEach(m => ad('HM' + (160 + m.n), 'C2', `Contactor dính, giữ khi cúp điện · ${m.name}`));
MOT.forEach(m => ad(m.tf, 'C1', `Chờ 3 s contactor hút · ${m.name}`));
MOT.forEach(m => ad(m.tw, 'C2', `Chờ 3 s contactor dính · ${m.name}`));
ad('T60', 'B2', 'Chờ điện ổn định 10 s'); [['T61', 'bơm cột lọc A, 3 s'], ['T63', 'bơm điều hòa, 9 s'], ['T64', 'bơm hố gom, 12 s'], ['T65', 'bơm bùn, 15 s'], ['T66', 'khuấy, 18 s']].forEach(([t, n]) => ad(t, 'B3', 'Khởi động lần lượt: ' + n)); ad('T67', 'B2', 'Báo mất pha trễ 3 s'); ad('T69', 'E7', 'Bơm cột lọc B vào sau A 3 s');
[['T70', 'LS1 lên 3 s'], ['T71', 'LS1 xuống 5 s'], ['T72', 'LS2 lên 3 s'], ['T73', 'LS2 xuống 5 s'], ['T74', 'LS3 lên 3 s'], ['T75', 'LS3 xuống 5 s']].forEach(([t, n]) => ad(t, 'B4', 'Lọc rung phao ' + n)); ad('T76', 'D1', 'Đồng hồ đọc ổn định sau 2 s'); ad('T77', 'D2a', 'Hết thời gian chỉnh giờ 2 s'); ad('T78', 'D2a', 'Sang phút mới ổn định 1 s');
ad('C2', 'F1', 'Đếm phút bơm hố gom chạy liền'); ad('C3', 'F2', 'Đếm phút bể khử trùng cao liền'); ad('C4', 'F3', 'Đếm phút bể điều hòa cao liền'); ad('C5', 'F4', 'Đếm phút bơm hố gom chưa chạy'); ad('C6', 'F4', 'Đếm phút bơm điều hòa chưa chạy'); ad('C7', 'F4', 'Đếm phút bơm cột lọc chưa chạy'); ad('C8', 'F5', 'Đếm phút không có máy thổi khí');
ad('D20', 'D1', 'Giờ hiện tại'); ad('D21', 'D1', 'Phút hiện tại'); ad('D22', 'D1', 'Phút trong ngày (D23 bị MUL dùng)'); ad('D24', 'D1', 'Ngày trong tháng'); ad('D25', 'D2a', 'Số phút đã qua từ lần xét lịch trước'); ad('D26', 'D2a', 'Cách mấy ngày so với lần xét lịch trước'); ad('D30', 'C3', 'Số motor đang lỗi không hút');
ad('HD30', 'E2', 'Số phút đã chạy của phiên bơm điều hòa, giữ khi cúp điện'); ad('HD31', 'E4', 'Số phút đã chạy của phiên máy thổi khí, giữ khi cúp điện'); ad('HD32', 'D2a', 'Phút xét lịch gần nhất'); ad('HD33', 'D2b', 'Số phút bơm bùn còn phải chạy'); ad('HD34', 'D2a', 'Ngày xét lịch gần nhất'); ad('HD35', 'D2b', 'Lượt bơm bùn đang chạy (1–20)');
RUN.forEach(r => { ad(r.a, 'D2b', `Bơm bùn lần ${r.n}: phút bắt đầu`); ad(r.b, 'D2b', `Bơm bùn lần ${r.n}: số phút đã qua từ giờ bắt đầu`); });
['năm (2 số)', 'tháng', 'ngày', 'giờ', 'phút', 'giây', 'thứ (0 = Chủ nhật)'].forEach((t, i) => { ad('D' + (50 + i), 'D4', 'Đồng hồ PLC đọc bằng TRD: ' + t); ad('D' + (60 + i), 'D4', 'Ô nhập giờ mới: ' + t, 'Màn hình'); });
ad('D40', 'D3', 'Khuấy: phút bắt đầu'); ad('D42', 'D3', 'Khuấy: số phút đã qua'); ad('D44', 'D3', 'Khuấy: chu kỳ (phút)'); ad('D46', 'D3', 'Khuấy: lần thứ mấy'); ad('D47', 'D3', 'Khuấy: phút dư');
LIMS.forEach(([a, lo, hi, d, t]) => ad(a, 'A', `${t} · giới hạn ${lo}–${hi}, mặc định ${d}`, 'Màn hình'));
MOT.forEach(m => { ad('HD' + (100 + 2 * (m.n - 1)), 'G', `Giờ chạy · ${m.name}`); ad('HD' + (101 + 2 * (m.n - 1)), 'G', `Phút lẻ · ${m.name}`); });
MOT.forEach(m => ad('HD' + (129 + m.n), 'G', `Số lần chạy · ${m.name}`));

/* ---------- hiển thị ---------- */
const GN = { A: 'A · Khởi tạo, kiểm tra cài đặt', B: 'B · An toàn, sẵn sàng, khởi động lần lượt', C: 'C · Phát hiện lỗi motor', D: 'D · Đồng hồ và lịch', E: 'E · Điều khiển từng cụm motor', F: 'F · Cảnh báo quá trình', G: 'G · Thống kê' };
const host = document.getElementById('prgList');
let step = 0, lastG = null;
const all = [], csv = [['Nhóm', 'Phần', 'Bước', 'Lệnh', 'Chú thích']];
host.innerHTML = '<thead><tr><th>Bước</th><th>Lệnh</th><th>Chú thích</th></tr></thead>' + S.map(s => {
  const gh = s.g && s.g !== lastG ? `<tr class="grp"><th colspan="3">Nhóm ${GN[s.g]}</th></tr>` : '';
  lastG = s.g || lastG;
  return `<tbody>${gh}<tr class="sec"><th colspan="3">${s.t}${s.note ? `<small>${s.note}</small>` : ''}${s.uses ? `<small class="uses">Dùng: ${s.uses}</small>` : ''}</th></tr>` +
    s.L.map(([a, c]) => { all.push(a); csv.push([s.g, s.t, step, a, c]); return `<tr><td>${step++}</td><td><code>${a}</code></td><td>${c}</td></tr>`; }).join('') + '</tbody>';
}).join('');
document.getElementById('prgCount').textContent = `${all.length} dòng lệnh · ${S.length - 1} phần trong 7 nhóm`;
const txt = all.join('\r\n') + '\r\n';
const toCsv = rows => '﻿' + rows.map(r => r.map(v => { const x = String(v); return /[",\n;]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(',')).join('\r\n') + '\r\n';
const dl = (name, data) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: name.endsWith('.csv') ? 'text/csv' : 'text/plain' }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
document.getElementById('prgCopy').addEventListener('click', async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText(txt); b.textContent = 'Đã chép'; }
  catch (_) {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); b.textContent = 'Đã chép'; } catch (__) { b.textContent = 'Không chép được'; }
    ta.remove();
  }
  setTimeout(() => { b.textContent = 'Chép danh sách lệnh'; }, 1600);
});
const ADDR_CSV = toCsv([['Địa chỉ', 'Nhóm', 'Dùng làm gì', 'Ai ghi'], ...ADDR]);
document.getElementById('prgDl').addEventListener('click', () => dl('chuong-trinh-XD3-48R-E.txt', '﻿' + txt));
document.getElementById('prgCsv').addEventListener('click', () => dl('chuong-trinh-XD3-48R-E-chu-thich.csv', toCsv(csv)));
document.getElementById('adrCsv').addEventListener('click', () => dl('bang-dia-chi-XD3-48R-E.csv', ADDR_CSV));
window.PROGRAM = { sections: S, text: txt, csv: toCsv(csv), addr: ADDR_CSV, LIMS };
})();
