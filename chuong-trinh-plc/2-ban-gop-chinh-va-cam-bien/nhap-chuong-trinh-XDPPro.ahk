; Gõ tự động chương trình chuong-trinh-XD3-48R-E.txt vào XDPPro, từng dòng lệnh.
; Cần AutoHotkey v2 (miễn phí, autohotkey.com). Để file này cùng thư mục với file .txt.
;
; Cách dùng:
;   1. Mở XDPPro, tạo dự án mới, chọn PLC XD3-48R-E.
;   2. Bấm nút IL trên thanh công cụ để ra bảng Row | Instruction | Comment.
;      Bấm vào ô trắng cột Instruction của dòng 0 (không bấm vào ô số 0 cột Row).
;   3. Chạy file này (bấm đúp). Bấm F7 để gõ thử 10 dòng đầu, xem XDPPro nhận đúng không.
;   4. Đúng thì bấm F9 để gõ tiếp hết. Đang gõ không chạm chuột, bàn phím.
;   Esc: dừng ngay (bấm F9 để gõ tiếp từ dòng đang dừng) · F8: quay về dòng lệnh 1 · F10: thoát script.
;
; Mọi tên biến bắt đầu bằng "x" để không trùng tên có sẵn của AutoHotkey
; (AutoHotkey không phân biệt hoa thường: File, Ln, Log, Max... đều là tên có sẵn).
#Requires AutoHotkey v2.0
#SingleInstance Force

xSrcFile  := A_ScriptDir "\chuong-trinh-XD3-48R-E.txt"
xDelayMs  := 150      ; nghỉ sau mỗi dòng; XDPPro nhận không kịp thì tăng lên 250–400
xSkipEnd  := true     ; XDPPro tự có END ở cuối chương trình; kiểm tra báo thiếu END thì đổi thành false
xEditKey  := ""       ; gõ chữ vào ô mà không hiện gì thì đổi thành "{F2}" (mở ô để sửa trước khi gõ)
xMoveKey  := ""       ; Enter xong mà ô không nhảy xuống dòng dưới thì đổi thành "{Down}"

xCmds := []
for xRaw in StrSplit(FileRead(xSrcFile, "UTF-8"), "`n", "`r") {
    xCmd := Trim(xRaw)
    if (xCmd = "" || SubStr(xCmd, 1, 1) = ";")
        continue
    if (xSkipEnd && xCmd = "END")
        continue
    xCmds.Push(xCmd)
}
xNext := 1
xStop := false
TrayTip("Đã đọc " xCmds.Length " dòng lệnh. F7: gõ thử 10 dòng · F9: gõ hết · Esc: dừng", "Nhập chương trình XDPPro")

xTypeCmds(xHowMany) {
    global xNext, xStop, xCmds, xDelayMs, xEditKey, xMoveKey
    xStop := false
    xUpTo := Min(xCmds.Length, xNext + xHowMany - 1)
    while (xNext <= xUpTo) {
        if xStop {
            ToolTip("Đã dừng ở dòng " xNext " / " xCmds.Length " · F9 để gõ tiếp")
            return
        }
        if (xEditKey != "") {
            Send(xEditKey)
            Sleep(60)
        }
        SendText(xCmds[xNext])
        Sleep(60)
        Send("{Enter}")
        if (xMoveKey != "") {
            Sleep(60)
            Send(xMoveKey)
        }
        ToolTip("Dòng " xNext " / " xCmds.Length " : " xCmds[xNext])
        xNext += 1
        Sleep(xDelayMs)
    }
    if (xNext > xCmds.Length)
        ToolTip("Xong " xCmds.Length " dòng. Bấm kiểm tra chương trình trong XDPPro.")
    else
        ToolTip("Đã gõ tới dòng " (xNext - 1) " · F9 để gõ tiếp")
    SetTimer(() => ToolTip(), -8000)
}

F7:: xTypeCmds(10)
F9:: xTypeCmds(xCmds.Length)
F8:: {
    global xNext
    xNext := 1
    ToolTip("Đã quay về dòng lệnh 1. Bấm vào ô Instruction dòng 0 rồi bấm F7.")
    SetTimer(() => ToolTip(), -6000)
}
~Esc:: {
    global xStop
    xStop := true
}
F10:: ExitApp()
