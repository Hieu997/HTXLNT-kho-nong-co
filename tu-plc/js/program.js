/* Chương trình PLC Xinje XD3-48R-E dạng danh sách lệnh, để gõ vào XDPPro.
   Chia theo nhóm A–G, mỗi nhóm một việc, để kỹ sư sửa đúng chỗ:
   A khởi tạo và kiểm tra cài đặt · B an toàn, sẵn sàng, Reset · C phát hiện lỗi motor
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
  ['HD20', 0, 23, 6, 'khuấy: giờ bắt đầu'], ['HD21', 0, 59, 0, 'khuấy: phút bắt đầu'], ['HD22', 1, 12, 3, 'khuấy: cách mấy giờ'],
  ['HD23', 1, 24, 6, 'khuấy: số lần mỗi ngày'], ['HD24', 1, 120, 15, 'khuấy: số phút mỗi lần']
];
/* lịch bơm bùn 20 lần: lần n dùng HD(197+3n) giờ, HD(198+3n) phút, HD(199+3n) số phút chạy, HM(19+n) bật/tắt,
   D(198+2n) phút bắt đầu, D(199+2n) phút kết thúc. Lần 1 08:00, lần 2 16:00 bật sẵn; lần 3–20 tắt, giờ mặc định 0–17 */
const NRUN = 20;
const RUN = Array.from({ length: NRUN }, (_, i) => ({ n: i + 1, h: 'HD' + (200 + 3 * i), m: 'HD' + (201 + 3 * i), d: 'HD' + (202 + 3 * i), on: 'HM' + (20 + i), a: 'D' + (200 + 2 * i), b: 'D' + (201 + 2 * i), dh: i < 2 ? [8, 16][i] : i - 2 }));
const LIMS_P3 = RUN.flatMap(r => [[r.h, 0, 23, r.dh, `bơm bùn lần ${r.n}: giờ`], [r.m, 0, 59, 0, `bơm bùn lần ${r.n}: phút`], [r.d, 1, 240, 20, `bơm bùn lần ${r.n}: số phút chạy`]]);
const LIMS = LIMS_G.concat(LIMS_P3);

/* ================= A · KHỞI TẠO VÀ KIỂM TRA CÀI ĐẶT ================= */
let L = sec('A', 'A1 · Lần đầu chạy: nạp giá trị cài đặt mặc định', 'HM10 giữ khi mất điện; đã nạp rồi thì bỏ qua, giá trị sửa trên màn được giữ.', 'HM10, HD0–HD3, HD20–HD24');
L.push(['LDI HM10', 'chưa khởi tạo']);
LIMS_G.forEach(([a, , , d, t]) => L.push([`MOV K${d} ${a}`, t + ' = ' + d]));
L.push(['SET HM10', 'đánh dấu đã khởi tạo']);

L = sec('A', 'A1b · Lần đầu có lịch bơm bùn 20 lần: nạp mặc định riêng', 'Cờ riêng HM11 nên nạp bản này lên PLC đã chạy bản cũ thì chỉ lịch bùn nhận mặc định, các cài đặt khác giữ nguyên. Lần 1 08:00, lần 2 16:00 chạy 20 phút; lần 3–20 tắt.', 'HM11, HD200–HD259, HM20–HM39');
L.push(['LDI HM11', 'chưa nạp lịch bùn 20 lần']);
LIMS_P3.forEach(([a, , , d, t]) => L.push([`MOV K${d} ${a}`, t + ' = ' + d]));
L.push(['SET HM20', 'bật lần 1'], ['SET HM21', 'bật lần 2'], ['ZRST HM22 HM39', 'tắt lần 3–20'], ['SET HM11', 'đánh dấu đã nạp lịch bùn']);

L = sec('A', 'A2 · Kiểm tra giá trị cài đặt mỗi vòng quét: ngoài giới hạn thì trả về mặc định', 'Chặn số 0 hoặc số lạ ghi từ màn, từ XDPPro, hoặc ô mới thêm khi nạp chương trình lên PLC đã có HM10. Muốn đổi giới hạn thì sửa ở đây và ở ô nhập trên màn.', 'HD0–HD3, HD20–HD24, HD200–HD259');
LIMS.forEach(([a, lo, hi, d, t]) => L.push([`LD< ${a} K${lo}`, `${t}: nhỏ hơn ${lo}`], [`OR> ${a} K${hi}`, `hoặc lớn hơn ${hi}`], [`MOV K${d} ${a}`, `trả về ${d}`]));

/* ================= B · AN TOÀN, SẴN SÀNG, RESET ================= */
L = sec('B', 'B · Dừng khẩn, mất pha, nút Reset, hệ thống sẵn sàng', 'Dừng khẩn chốt M54: nhả nút ra máy Tự động chưa chạy lại, phải bấm Reset trên màn. Mất pha thì có pha lại là tự chạy (trạm không người trực). Reset dùng xung M101 nên nút kẹt cũng chỉ xóa một lần.', 'X2, X3, M0, M50, M51, M54, M100, M101');
L.push(['LD X3', 'đang nhấn dừng khẩn'], ['SET M54', 'M54: chờ Reset sau dừng khẩn'],
  ['LD M100', 'nút Reset trên màn'], ['PLS M101', 'M101: xung 1 vòng quét'],
  ['LD M101', ''], ['ZRST M1 M11', 'xóa lỗi không hút motor 1–11'], ['ZRST M61 M71', 'xóa lỗi contactor dính 1–11'],
  ['LD M101', ''], ['ANI X3', 'đã nhả dừng khẩn'], ['RST M54', 'cho chạy lại'],
  ['LD X2', 'pha tốt (KP 21-24)'], ['ANI X3', 'không nhấn dừng khẩn'], ['ANI M54', 'đã Reset sau dừng khẩn'], ['OUT M0', 'M0: hệ thống sẵn sàng'],
  ['LDI X2', ''], ['OUT M50', 'M50: báo mất pha trên màn'],
  ['LD X3', ''], ['OUT M51', 'M51: báo đang dừng khẩn trên màn']);

/* ================= C · PHÁT HIỆN LỖI MOTOR ================= */
L = sec('C', 'C1 · Có lệnh chạy mà contactor không hút sau 3 giây (rơ le nhiệt nhảy, cuộn đứt, mất dây)', 'TMR Tn K30 K100: 30 × 100 ms = 3 s. Bit lỗi giữ đến khi bấm Reset.', 'Y0–Y12, X15–X25, X30, X31, T11–T21, M1–M11');
MOT.forEach(m => L.push([`LD ${m.y}`, `lệnh chạy K${m.n} · ${m.name}`], [`ANI ${m.xf}`, `K${m.n} chưa hút`], [`TMR ${m.tf} K30 K100`, 'chờ 3 s'], [`LD ${m.tf}`, ''], [`SET ${m.mf}`, `lỗi ${m.name}`]));

L = sec('C', 'C2 · Đang Tự động, không có lệnh mà contactor vẫn hút sau 3 giây (contactor dính hoặc tiếp điểm ngõ ra Y dính)', 'Chỉ báo lỗi: PLC không tắt được contactor dính, phải cắt CB hoặc dừng khẩn rồi thay.', 'X4–X14, X26, X27, Y0–Y12, X15–X25, X30, X31, T31–T41, M61–M71');
MOT.forEach(m => L.push([`LD ${m.xa}`, `SA${m.n} Tự động`], [`ANI ${m.y}`, 'không có lệnh'], [`AND ${m.xf}`, `K${m.n} vẫn hút`], [`TMR ${m.tw} K30 K100`, 'chờ 3 s'], [`LD ${m.tw}`, ''], [`SET ${m.mw}`, `K${m.n} dính · ${m.name}`]));

/* ================= D · ĐỒNG HỒ VÀ LỊCH ================= */
L = sec('D', 'D1 · Đọc đồng hồ PLC', 'SD015 giờ, SD014 phút dạng BCD; BIN đổi sang số thường. D22 = số phút tính từ 0 giờ. MUL ghi kết quả 32 bit vào D22 và D23.', 'SD014, SD015, D20–D23');
L.push(['LD SM000', 'luôn bật'], ['BIN SD015 D20', 'D20 = giờ'], ['BIN SD014 D21', 'D21 = phút'],
  ['MUL D20 K60 D22', 'D22 = giờ × 60'], ['ADD D22 D21 D22', 'D22 = phút trong ngày']);

L = sec('D', 'D2 · Lịch bơm bùn tuần hoàn 20 lần → M30', 'Lần n: HD(197+3n) giờ, HD(198+3n) phút, HD(199+3n) số phút chạy; HM(19+n) bật/tắt. Tính phút bắt đầu D(198+2n), phút kết thúc D(199+2n) rồi so với D22. Các lần chồng giờ nhau thì bơm chạy liền. Khung giờ không vắt qua 0 giờ (lần nào quá 24:00 thì dừng lúc 23:59).', 'HD200–HD259, HM20–HM39, D22, D200–D239, M30');
L.push(['LD SM000', '']);
RUN.forEach(r => L.push([`MUL ${r.h} K60 ${r.a}`, r.n === 1 ? 'giờ × 60 (MUL ghi 32 bit, ô kết thúc bị ghi đè ngay sau)' : ''], [`ADD ${r.a} ${r.m} ${r.a}`, `${r.a} = phút bắt đầu lần ${r.n}`], [`ADD ${r.a} ${r.d} ${r.b}`, `${r.b} = phút kết thúc lần ${r.n}`]));
RUN.forEach((r, i) => { L.push([`LD ${r.on}`, `lần ${r.n} bật`], [`AND>= D22 ${r.a}`, i ? '' : 'đã tới giờ'], [`AND< D22 ${r.b}`, i ? '' : 'chưa hết giờ']); if (i) L.push(['ORB', '']); });
L.push(['OUT M30', 'M30: đến giờ bơm bùn']);

L = sec('D', 'D3 · Lịch khuấy bồn hóa chất 2 → M31', 'Lần thứ k = (phút hiện tại − phút bắt đầu) ÷ (HD22 × 60); phần dư < HD24 là đang trong phút khuấy. Có điều kiện D44 > 0 để không chia cho 0.', 'HD20–HD24, D22, D40–D47, M31');
L.push(['LD SM000', ''], ['MUL HD20 K60 D40', ''], ['ADD D40 HD21 D40', 'D40 = phút bắt đầu'], ['SUB D22 D40 D42', 'D42 = số phút đã qua'], ['MUL HD22 K60 D44', 'D44 = chu kỳ (phút)'],
  ['LD>= D22 D40', 'đã qua giờ bắt đầu'], ['AND> D44 K0', 'chu kỳ khác 0'], ['DIV D42 D44 D46', 'D46 = lần thứ mấy, D47 = phút dư'],
  ['LD>= D22 D40', ''], ['AND> D44 K0', ''], ['AND< D46 HD23', 'chưa quá số lần'], ['AND< D47 HD24', 'đang trong phút khuấy'], ['OUT M31', 'M31: đến giờ khuấy']);

L = sec('D', 'D4 · Chỉnh đồng hồ PLC tại tủ (màn) hoặc bằng laptop', 'TRD đọc giờ ra D50–D56: năm (2 số), tháng, ngày, giờ, phút, giây, thứ (0 = Chủ nhật). Nút M103 trên màn chép giờ hiện tại sang ô nhập D60–D66. Nút M102 ghi D60–D66 vào đồng hồ bằng TWR nếu không có ô nào sai (M105). Laptop: trong chế độ giám sát của XDPPro ghi D60–D66 rồi bật M102. Nạp bảo mật kiểu nâng cao thì XDPPro chỉ chỉnh giờ được qua lệnh TWR này.', 'D50–D56, D60–D66, M102–M106');
L.push(['LD SM000', 'luôn bật'], ['TRD D50', 'D50–D56 = năm, tháng, ngày, giờ, phút, giây, thứ'],
  ['LD M103', 'nút "Lấy giờ hiện tại" trên màn'], ['PLS M106', 'xung 1 vòng quét'],
  ['LD M106', ''], ['BMOV D50 D60 K7', 'chép giờ hiện tại sang ô nhập D60–D66'],
  ['LD< D60 K0', 'năm nhỏ hơn 0'], ['OR> D60 K99', 'năm lớn hơn 99'], ['OR< D61 K1', 'tháng'], ['OR> D61 K12', ''], ['OR< D62 K1', 'ngày'], ['OR> D62 K31', ''],
  ['OR< D63 K0', 'giờ'], ['OR> D63 K23', ''], ['OR< D64 K0', 'phút'], ['OR> D64 K59', ''], ['OR< D65 K0', 'giây'], ['OR> D65 K59', ''], ['OR< D66 K0', 'thứ'], ['OR> D66 K6', ''],
  ['OUT M105', 'M105: ô nhập giờ sai, màn báo đỏ, không ghi'],
  ['LD M102', 'nút "Ghi vào PLC" trên màn hoặc bật từ laptop'], ['PLS M104', 'xung 1 vòng quét'],
  ['LD M104', ''], ['ANI M105', 'các ô nhập đều đúng'], ['TWR D60', 'ghi giờ mới vào đồng hồ PLC']);

/* ================= E · ĐIỀU KHIỂN TỪNG CỤM MOTOR ================= */
L = sec('E', 'E1 · Bơm hố gom (Y0 · K1)', 'Chạy khi phao LS1 nổi.', 'X0, X4, M0, M1, Y0');
L.push(['LD X4', 'SA1 Tự động'], ['ANI M1', 'không lỗi'], ['AND M0', 'hệ thống sẵn sàng'], ['AND X0', 'phao LS1 nổi'], ['OUT Y0', 'K1 bơm hố gom']);

L = sec('E', 'E2 · 2 bơm điều hòa luân phiên, bơm này lỗi thì bơm kia chạy (Y1 · K2, Y2 · K3)', 'C0 đếm số phút đã chạy, đủ HD0 phút thì đổi phiên. Có thêm khóa chéo theo phản hồi: bơm kia đang hút (kể cả chạy Tay) thì không ra lệnh, tránh báo lỗi giả vì khóa chéo cứng K2–K3 chặn.', 'X1, X5, X6, X16, X17, M0, M2, M3, M20, M40, M41, C0, HD0, Y1, Y2');
L.push(['LD X5', 'SA2 Tự động'], ['ANI M2', 'A không lỗi'], ['AND M0', ''], ['OUT M40', 'M40: bơm A sẵn sàng'],
  ['LD X6', 'SA3 Tự động'], ['ANI M3', 'B không lỗi'], ['AND M0', ''], ['OUT M41', 'M41: bơm B sẵn sàng'],
  ['LD X1', 'phao LS2 nổi'], ['LD X16', 'K2 đã hút'], ['OR X17', 'hoặc K3 đã hút'], ['ANB', ''], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['CNT C0 HD0', 'đếm phút chạy'],
  ['LDP C0', 'đủ HD0 phút'], ['ALT M20', 'đổi phiên: M20 tắt = A, bật = B'], ['LD C0', ''], ['RST C0', 'đếm lại từ 0'],
  ['LD X1', 'phao LS2 nổi'], ['AND M40', 'A sẵn sàng'], ['LDI M20', 'đang phiên A'], ['ORI M41', 'hoặc B không sẵn sàng'], ['ANB', ''], ['ANI X17', 'K3 không hút'], ['OUT Y1', 'K2 bơm điều hòa A'],
  ['LD X1', ''], ['AND M41', 'B sẵn sàng'], ['LD M20', 'đang phiên B'], ['ORI M40', 'hoặc A không sẵn sàng'], ['ANB', ''], ['ANI Y1', 'khóa chéo với lệnh A'], ['ANI X16', 'K2 không hút'], ['OUT Y2', 'K3 bơm điều hòa B']);

L = sec('E', 'E3 · 2 bơm định lượng: hóa chất 1 → bể anoxic (Y6 · K7), hóa chất 2 → bể khử trùng (Y7 · K8)', 'Chạy khi một bơm điều hòa đã hút (phản hồi K2, K3), tức là lúc nước đang chảy qua các bể.', 'X12, X13, X16, X17, M0, M7, M8, Y6, Y7');
[['X12', 'M7', 'Y6', 7, 'định lượng 1 · hóa chất 1'], ['X13', 'M8', 'Y7', 8, 'định lượng 2 · hóa chất 2']].forEach(([x, m, y, n, t]) => L.push([`LD ${x}`, `SA${n} Tự động`], [`ANI ${m}`, ''], ['AND M0', ''], ['LD X16', 'K2 đã hút'], ['OR X17', 'hoặc K3 đã hút'], ['ANB', ''], [`OUT ${y}`, `K${n} ${t}`]));

L = sec('E', 'E4 · 2 máy thổi khí luân phiên, máy này lỗi thì máy kia chạy (Y4 · K5, Y5 · K6)', 'C1 đếm phút đã chạy, đủ HD1 phút thì đổi máy. Khóa chéo theo phản hồi như bơm điều hòa.', 'X10, X11, X21, X22, M0, M5, M6, M21, M42, M43, C1, HD1, Y4, Y5');
L.push(['LD X10', 'SA5 Tự động'], ['ANI M5', ''], ['AND M0', ''], ['OUT M42', 'M42: máy 1 sẵn sàng'],
  ['LD X11', 'SA6 Tự động'], ['ANI M6', ''], ['AND M0', ''], ['OUT M43', 'M43: máy 2 sẵn sàng'],
  ['LD M0', ''], ['LD X21', 'K5 đã hút'], ['OR X22', 'hoặc K6 đã hút'], ['ANB', ''], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['CNT C1 HD1', 'đếm phút chạy'],
  ['LDP C1', ''], ['ALT M21', 'đổi máy: M21 tắt = máy 1, bật = máy 2'], ['LD C1', ''], ['RST C1', ''],
  ['LD M42', ''], ['LDI M21', 'phiên máy 1'], ['ORI M43', 'hoặc máy 2 không sẵn sàng'], ['ANB', ''], ['ANI X22', 'K6 không hút'], ['OUT Y4', 'K5 máy thổi khí 1'],
  ['LD M43', ''], ['LD M21', 'phiên máy 2'], ['ORI M42', 'hoặc máy 1 không sẵn sàng'], ['ANB', ''], ['ANI Y4', 'khóa chéo với lệnh máy 1'], ['ANI X21', 'K5 không hút'], ['OUT Y5', 'K6 máy thổi khí 2']);

L = sec('E', 'E5 · Bơm bùn tuần hoàn bể lắng → bể aerotank (Y3 · K4)', 'Chạy theo lịch M30 (nhóm D2).', 'X7, M0, M4, M30, Y3');
L.push(['LD X7', 'SA4 Tự động'], ['ANI M4', ''], ['AND M0', ''], ['AND M30', 'đến giờ'], ['OUT Y3', 'K4 bơm bùn']);

L = sec('E', 'E6 · Motor khuấy bồn hóa chất 2 (Y10 · K9)', 'Chạy theo lịch M31 (nhóm D3).', 'X14, M0, M9, M31, Y10');
L.push(['LD X14', 'SA9 Tự động'], ['ANI M9', ''], ['AND M0', ''], ['AND M31', 'đến giờ'], ['OUT Y10', 'K9 khuấy hóa chất']);

L = sec('E', 'E7 · 2 bơm cột lọc sau bể khử trùng chạy song song theo phao LS3 (Y11 · K10, Y12 · K11)', 'Phao LS3 nổi thì cả 2 bơm cùng chạy; bơm nào lỗi hoặc không để Tự động thì bơm kia vẫn chạy một mình.', 'X26, X27, X32, M0, M10, M11, Y11, Y12');
L.push(['LD X26', 'SA10 Tự động'], ['ANI M10', 'bơm A không lỗi'], ['AND M0', ''], ['AND X32', 'phao LS3 nổi'], ['OUT Y11', 'K10 bơm cột lọc A'],
  ['LD X27', 'SA11 Tự động'], ['ANI M11', 'bơm B không lỗi'], ['AND M0', ''], ['AND X32', 'phao LS3 nổi'], ['OUT Y12', 'K11 bơm cột lọc B']);

/* ================= F · CẢNH BÁO QUÁ TRÌNH ================= */
L = sec('F', 'F1 · Bơm hố gom chạy liền quá HD2 phút (phao kẹt, bơm không lên nước)', 'C2 đếm số phút K1 hút liên tục; K1 nhả thì đếm lại. Chỉ cảnh báo, không tắt bơm.', 'X15, C2, HD2, M52');
L.push(['LD X15', 'K1 đang hút'], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['CNT C2 HD2', 'đếm phút chạy liền'],
  ['LDI X15', 'K1 nhả'], ['RST C2', 'đếm lại'], ['LD C2', 'đủ HD2 phút'], ['OUT M52', 'M52: cảnh báo trên màn']);
L = sec('F', 'F2 · Bể khử trùng ở mức cao liền quá HD3 phút (bơm cột lọc không bơm được, cột lọc tắc, phao LS3 kẹt)', 'C3 đếm số phút phao LS3 nổi liên tục; phao chìm thì đếm lại. Chỉ cảnh báo, không tắt bơm.', 'X32, C3, HD3, M53');
L.push(['LD X32', 'phao LS3 nổi'], ['ANDP SM014', 'sườn lên xung 1 phút: chỉ đếm đúng mốc phút'], ['CNT C3 HD3', 'đếm phút mức cao'],
  ['LDI X32', 'phao LS3 chìm'], ['RST C3', 'đếm lại'], ['LD C3', 'đủ HD3 phút'], ['OUT M53', 'M53: cảnh báo trên màn']);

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
ad('M20', 'E2', 'Phiên bơm điều hòa: tắt = A, bật = B'); ad('M21', 'E4', 'Phiên máy thổi khí: tắt = máy 1, bật = máy 2');
ad('M30', 'D2', 'Đến giờ bơm bùn'); ad('M31', 'D3', 'Đến giờ khuấy');
ad('M40', 'E2', 'Bơm điều hòa A sẵn sàng'); ad('M41', 'E2', 'Bơm điều hòa B sẵn sàng'); ad('M42', 'E4', 'Máy thổi khí 1 sẵn sàng'); ad('M43', 'E4', 'Máy thổi khí 2 sẵn sàng');
ad('M50', 'B', 'Báo mất pha'); ad('M51', 'B', 'Báo đang dừng khẩn'); ad('M52', 'F1', 'Cảnh báo bơm hố gom chạy liền'); ad('M53', 'F2', 'Cảnh báo bể khử trùng cao liền'); ad('M54', 'B', 'Chờ Reset sau dừng khẩn');
MOT.forEach(m => ad(m.mw, 'C2', `Contactor hoặc ngõ ra dính · ${m.name}`));
ad('M100', 'B', 'Nút Reset trên màn (nhấn nhả)', 'Màn hình'); ad('M101', 'B', 'Xung Reset 1 vòng quét');
ad('M102', 'D4', 'Nút Ghi giờ vào PLC (nhấn nhả, hoặc bật từ laptop)', 'Màn hình'); ad('M103', 'D4', 'Nút Lấy giờ hiện tại (nhấn nhả)', 'Màn hình'); ad('M104', 'D4', 'Xung ghi giờ'); ad('M105', 'D4', 'Ô nhập giờ sai, không ghi'); ad('M106', 'D4', 'Xung lấy giờ');
RUN.forEach(r => ad(r.on, 'D2', `Bật/tắt bơm bùn lần ${r.n}`, 'Màn hình'));
ad('HM10', 'A1', 'Đã nạp giá trị mặc định'); ad('HM11', 'A1b', 'Đã nạp lịch bơm bùn 20 lần');
MOT.forEach(m => ad(m.tf, 'C1', `Chờ 3 s contactor hút · ${m.name}`));
MOT.forEach(m => ad(m.tw, 'C2', `Chờ 3 s contactor dính · ${m.name}`));
ad('C0', 'E2', 'Đếm phút đổi phiên bơm điều hòa'); ad('C1', 'E4', 'Đếm phút đổi phiên máy thổi khí'); ad('C2', 'F1', 'Đếm phút bơm hố gom chạy liền'); ad('C3', 'F2', 'Đếm phút bể khử trùng cao liền');
ad('D20', 'D1', 'Giờ hiện tại'); ad('D21', 'D1', 'Phút hiện tại'); ad('D22', 'D1', 'Phút trong ngày (D23 bị MUL dùng)');
RUN.forEach(r => { ad(r.a, 'D2', `Bơm bùn lần ${r.n}: phút bắt đầu`); ad(r.b, 'D2', `Bơm bùn lần ${r.n}: phút kết thúc`); });
['năm (2 số)', 'tháng', 'ngày', 'giờ', 'phút', 'giây', 'thứ (0 = Chủ nhật)'].forEach((t, i) => { ad('D' + (50 + i), 'D4', 'Đồng hồ PLC đọc bằng TRD: ' + t); ad('D' + (60 + i), 'D4', 'Ô nhập giờ mới: ' + t, 'Màn hình'); });
ad('D40', 'D3', 'Khuấy: phút bắt đầu'); ad('D42', 'D3', 'Khuấy: số phút đã qua'); ad('D44', 'D3', 'Khuấy: chu kỳ (phút)'); ad('D46', 'D3', 'Khuấy: lần thứ mấy'); ad('D47', 'D3', 'Khuấy: phút dư');
LIMS.forEach(([a, lo, hi, d, t]) => ad(a, 'A', `${t} · giới hạn ${lo}–${hi}, mặc định ${d}`, 'Màn hình'));
MOT.forEach(m => { ad('HD' + (100 + 2 * (m.n - 1)), 'G', `Giờ chạy · ${m.name}`); ad('HD' + (101 + 2 * (m.n - 1)), 'G', `Phút lẻ · ${m.name}`); });
MOT.forEach(m => ad('HD' + (129 + m.n), 'G', `Số lần chạy · ${m.name}`));

/* ---------- hiển thị ---------- */
const GN = { A: 'A · Khởi tạo, kiểm tra cài đặt', B: 'B · An toàn, sẵn sàng, Reset', C: 'C · Phát hiện lỗi motor', D: 'D · Đồng hồ và lịch', E: 'E · Điều khiển từng cụm motor', F: 'F · Cảnh báo quá trình', G: 'G · Thống kê' };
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
