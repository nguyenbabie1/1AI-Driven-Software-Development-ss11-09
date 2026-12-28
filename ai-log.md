# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Liệt kê các hành vi của các đường API trong `ex09/app/server/index.js` mà bộ test hiện tại chưa canh, rồi thử làm hỏng 1 chỗ để kiểm chứng bộ test cũ vẫn xanh. | Liệt kê 9 hành vi chưa có test (`GET /api/bookings?owner=`, `weeks` ngoài `2..12`, `skipConflicts: true`, trùng toàn bộ tuần, đặt lại slot đã hủy, `scope: 'following'`, `GET /api/rooms`, v.v.). Thử bỏ lọc `WHERE b.owner = ?`, chạy `npm test` vẫn xanh `9/9`, rồi khôi phục code. | Xác nhận `npm test` xanh `9/9` dù lọc `owner` bị hỏng. Quyết định viết thêm test giữ hành vi trước khi tách tệp. |
| 2 | Viết thêm test giữ hành vi cho 4 hành vi của `bookings` trong `tests/bookings-behavior.test.js` trước khi tách, thử làm hỏng từng chỗ để thấy đỏ, khôi phục rồi commit bộ test. | Tạo `tests/bookings-behavior.test.js` (4 test, `npm test` xanh ngay `13/13`), làm hỏng từng chỗ 1..4 đều khiến đúng test tương ứng báo đỏ (`pass 3, fail 1`), khôi phục code gốc và commit bộ test tại `390e5ff`. | Đối chiếu log 4 lần làm hỏng đều bắt đúng lỗi và commit `390e5ff` chỉ chứa file test mới. Quyết định cho phép tách `server/bookings.js`. |
| 3 | Tách phần xử lý lịch đặt từ `server/index.js` sang `server/bookings.js` mà không đổi mã trả về, nội dung trả về hay dữ liệu lưu; tuyệt đối không sửa tệp test; xong thì dừng. | Tạo `server/bookings.js` với `handleBookingsRequest` và rút gọn `server/index.js` (256 → 101 dòng), không đụng thư mục `tests/`. | Chạy `npm test` (`13/13` pass), kiểm `git status` (chỉ có `server/index.js` và `server/bookings.js`), kiểm `git diff --stat -- tests` (trống hoàn toàn), review độc lập đạt PASS. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 9, pass 9, fail 0` | Không có | `905205f` |
| Làm hỏng lọc `owner` trước khi thêm test | `npm test` | `tests 9, pass 9, fail 0` | Không có (test cũ bị lọt lỗi) | Chưa commit (đã khôi phục) |
| Thêm 4 test giữ hành vi | `npm test` | `tests 13, pass 13, fail 0` | Không có | `390e5ff` |
| Làm hỏng từng chỗ (4 lần) | `node --test tests/bookings-behavior.test.js` | Mỗi lần: `tests 4, pass 3, fail 1` | `AssertionError` đúng ở test 1, 2, 3, 4 tương ứng | Chưa commit (đã khôi phục) |
| Sau khi tách `server/bookings.js` | `npm test` | `tests 13, pass 13, fail 0` | Không có (`git diff --stat -- tests` trống) | Commit sau khi chụp ảnh 3 màn hình |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Bỏ lọc `WHERE b.owner = ?` (khi chưa có test mới) | Xanh (`9/9`) | Khôi phục code gốc và viết test mới canh `GET /api/bookings?owner=...` |
| Bỏ lọc `WHERE b.owner = ?` (sau khi có test mới) | Đỏ (`not ok 1`, `fail 1`) | Khôi phục code gốc — xác nhận test 1 có tác dụng |
| Đổi `weeks < 2` thành `weeks < 1` | Đỏ (`not ok 2`, `fail 1`) | Khôi phục code gốc — xác nhận test 2 có tác dụng |
| Bỏ `&& !skipConflicts` ở nhánh trùng một phần | Đỏ (`not ok 3`, `fail 1`) | Khôi phục code gốc — xác nhận test 3 có tác dụng |
| Vô hiệu hóa nhánh `scope === 'following'` | Đỏ (`not ok 4`, `fail 1`) | Khôi phục code gốc — xác nhận test 4 có tác dụng |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Không có sai lệch về hành vi khi tách `server/bookings.js`. Tuy nhiên ở bước mở web chụp ảnh 3 màn hình, Chrome trên máy chưa bật `chrome://inspect/#remote-debugging` nên agent không tự chụp được 3 ảnh màn hình.
- Phát hiện bằng cách nào: Thông báo lỗi kết nối từ browser subagent (`Could not connect to Chrome`).
- Đã xử lý và kiểm lại ra sao: Ghi rõ hướng dẫn bật web (`npm run server` + `npm run dev`) để tự chụp 3 ảnh màn hình lưu vào `evidence/` trước khi commit cuối.

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - `tests/booking-basics.test.js` canh các hành vi cơ bản (đặt lịch đơn, giờ sai `400`, chồng giờ `409`, liền kề `201`, lặp trùng `409`, lặp 3 tuần `201`, hủy đơn `200`, hủy không tồn tại `404`, hủy lịch đã qua `409`).
  - `tests/bookings-behavior.test.js` canh thêm 4 hành vi quan trọng của `server/bookings.js`:
    1. Gửi `GET /api/bookings?owner=An` → mong `200` và mọi phần tử trả về đều có `owner === 'An'`, không lẫn lịch của `Bình`.
    2. Gửi `POST /api/bookings` lặp với `weeks: 1` và `weeks: 13` → mong `400` cùng đúng câu lỗi.
    3. Gửi `POST /api/bookings` lặp 3 tuần có 1 tuần bị chặn kèm `skipConflicts: true` → mong `201`, `createdCount: 2`, `dates` chỉ gồm 2 ngày trống và có `seriesId`.
    4. Gửi `PATCH /api/bookings/:id/cancel` với `scope: 'following'` ở buổi thứ 2 của chuỗi 3 buổi → mong `200`, `cancelledIds` gồm buổi 2 & 3, buổi 1 vẫn `booked`.
- **Bộ test còn chưa canh điều gì?**
  - Chưa canh `GET /api/rooms` và `GET /api/rooms?date=...` (trường `bookedSlots`).
  - Chưa canh trường hợp chuỗi lặp trùng tất cả các tuần (`409`), đặt lại khung giờ đã hủy (`201`), hủy lại lịch đã `cancelled` (`cancelledIds: []`), và gửi JSON lỗi cú pháp.
