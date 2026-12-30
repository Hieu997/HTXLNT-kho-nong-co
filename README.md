# Tủ điều khiển trạm xử lý nước thải

## 👉 [Mở trang web: hieu997.github.io/HTXLNT-kho-nong-co](https://hieu997.github.io/HTXLNT-kho-nong-co/)

Trạm 50 m³/ngày, 11 motor. Bản 30/12/2026.

Mở `index.html` (trang chính) để vào mọi phần: trang tủ PLC, tủ rơ le, SCADA, vỏ tủ, bản vẽ PDF, tài liệu Word/Excel, chương trình PLC.

## Thư mục

| Thư mục | Nội dung |
|---|---|
| `tu-plc/` | Trang tủ PLC Xinje XD3-48R-E + màn TG765, có PLC ảo |
| `tu-ro-le/` | Trang tủ rơ le đấu cứng |
| `scada/` | Trang SCADA chỉ tiêu nước thải đầu ra, bản vẽ trạm đo AT-01 (lắp sau, đợt 20/12/2026 chưa lắp), file Node-RED/Firebase |
| `vo-tu/` | Trang kích thước vỏ tủ ngoài trời 2 lớp |
| `so-do/` | Sơ đồ đấu dây hình màu của tủ PLC: 1 tờ A1 tổng quát và 13 tờ A3 từng thiết bị, xem trên điện thoại; ảnh trong `img/`, bản in là `ban-ve/A1-tong-quat-dau-day-tu-PLC.pdf` và `ban-ve/A3-so-do-dau-day-tung-thiet-bi-13-to.pdf` |
| `man-hmi/` | Dựng màn HMI TG765-MT trong TouchWin: ảnh nền 800×480, bản vẽ đánh số, cài từng loại đối tượng, báo lỗi |
| `phan-mem/` | Cài driver, XDPPro, TouchWin và cách dùng TouchWin; hình minh họa và video |
| `nap-plc/` | Hướng dẫn nạp chương trình PLC và màn TG765, mật khẩu, màn tắt sau 1 phút; ảnh chụp XDPPro và video |
| `ban-ve/` | Bản vẽ PDF A3/A1 |
| `tai-lieu/` | Hướng dẫn (Word), mua đầu dò AT-01 (Word), dự toán (Excel) |
| `chuong-trinh-plc/` | Chương trình PLC 29/12/2026 (1219 dòng), đọc `DOC-TRUOC.txt` trước |
| `css/` | Giao diện trang chính |

Mỗi trang web tách `index.html`, `css/`, `js/` để sửa.

## Đưa lên GitHub Pages (không cần cài git)

1. github.com → **New repository** → tên `tu-dieu-khien-nuoc-thai` → **Create repository**.
   Tài khoản miễn phí thì repo phải để **Public**.
2. Trong repo trống bấm **uploading an existing file**. Mở thư mục `tu-dieu-khien-nuoc-thai` đã giải nén,
   chọn hết bên trong (Ctrl+A), kéo thả vào trang → **Commit changes**.
3. **Settings** → **Pages** → Source: **Deploy from a branch** → Branch: `main`, thư mục `/ (root)` → **Save**.
4. Chờ 1–2 phút, mở `https://<tên-tài-khoản>.github.io/tu-dieu-khien-nuoc-thai/`.

Sửa sau này: **Add file → Upload files**, kéo file mới vào đúng thư mục, file cùng tên sẽ bị thay.

## Lưu ý

- Repo Public: ai có link cũng xem và tải được bản vẽ, chương trình PLC. Mật khẩu PLC và mật khẩu màn thật không nằm trong gói này; `2580` chỉ là mật khẩu mẫu của mô phỏng.
- `.gitattributes` giữ nguyên xuống dòng CRLF cho file `.txt`, `.csv`, `.ahk` để nạp XDPPro không lỗi.
- Trang SCADA đọc file chương trình bằng mạng, nên phần "xem code" chỉ hiện khi mở qua GitHub Pages, không hiện khi bấm đúp file trên máy.
