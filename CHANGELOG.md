# Nhật ký cập nhật

## Chưa phát hành — Sổ đóng góp và Vinh danh
- Nút Đóng góp: đợt vận động, sổ đóng góp (tiền, công sức, hiện vật), vinh danh thành tích. Thành viên xem, Admin ghi.
- Nâng cấp: chạy thêm `supabase/migrations/0004_dong_gop.sql` (chạy lại không lỗi), deploy lại.

## v1.1.0 — 17/12/2026
- Xếp thứ tự vợ lên/xuống, tự đánh số lại.
- Bỏ tích hiển thị: ẩn cả phả đồ online và bản in, chỉ còn chi tiết quan hệ; danh sách ẩn trong In ấn.
- Tiến độ xác nhận: Hiển thị danh sách Tất cả/Đã/Chưa, XÁC NHẬN một chạm; bỏ Copy link chi.
- Nâng cấp từ v1.0: sao lưu trước, chạy migration còn thiếu theo thứ tự `0001` → `0002` → `0003` trong `supabase/migrations/` (chạy lại không lỗi), deploy lại, dữ liệu/xác nhận giữ nguyên.

## v1.0.0 — 16/12/2026
- Bản chia sẻ đầu tiên: phả đồ online, bản in 120x240, xác nhận họ hàng, Auth Admin/Thành viên.
