# Bài tập 09 — Dọn máy chủ mà không đổi hành vi

## 1. Liệt kê hành vi API mà bộ test ban đầu chưa canh

Đối chiếu `server/index.js` với `tests/booking-basics.test.js` (`9/9` pass ở commit gốc `905205f`):

| # | Đường API | Hành vi hiện có trong `server/index.js` chưa được test canh |
|---|---|---|
| 1 | `GET /api/bookings?owner=...` | Lọc danh sách lịch theo `owner` (bộ test ban đầu chỉ gọi `GET /api/bookings` không tham số) và trả về kèm `roomName`, sắp xếp theo `date, start_time, id`. |
| 2 | `POST /api/bookings` (lặp, `weeks` sai) | Khi `repeatWeekly: true` mà `weeks` không phải số nguyên trong `[2..12]` → trả `400` (`Số tuần lặp phải là số nguyên từ 2 đến 12`). |
| 3 | `POST /api/bookings` (`skipConflicts: true`) | Khi chuỗi lặp trùng một phần và `skipConflicts: true` → trả `201`, chỉ lưu các ngày trống (`createdCount`, `seriesId`, `dates`) và bỏ qua ngày trùng. |
| 4 | `POST /api/bookings` (trùng tất cả các tuần) | Khi mọi tuần trong chuỗi đều trùng (`availableDates.length === 0`) → trả `409` (`Tất cả các tuần được chọn đều đã có lịch đặt`). |
| 5 | `POST /api/bookings` (đặt lại khung giờ đã hủy) | Khung giờ của lịch `cancelled` được mở lại để đặt mới (`201`). |
| 6 | `PATCH /api/bookings/:id/cancel` (`scope: 'following'`) | Hủy buổi đang chọn và toàn bộ các buổi `"Đã đặt"` chưa bắt đầu sau đó trong cùng `seriesId`, giữ nguyên buổi trước đó, trả `200` kèm `cancelledIds`. |
| 7 | `PATCH /api/bookings/:id/cancel` (đã hủy sẵn / `POST`) | Hủy lại lịch đã `cancelled` trả `200` với `cancelledIds: []`; route cũng hỗ trợ phương thức `POST`. |
| 8 | `GET /api/rooms` & `GET /api/rooms?date=...` | Trả danh sách phòng và `bookedSlots` (chỉ tính lịch `booked`, bỏ qua `cancelled`). |
| 9 | `POST /api/bookings` (thiếu trường / sai định dạng ngày) | Thiếu `roomId`/`owner`/`title` hoặc `date` không đúng `YYYY-MM-DD` → trả `400`. |

### Kiểm chứng 1 chỗ chưa có test bằng cách làm hỏng
- **Chỗ làm hỏng:** Trong `server/index.js`, bỏ điều kiện lọc `WHERE b.owner = ?` ở `GET /api/bookings?owner=...`.
- **Chạy `npm test`:** Bộ test ban đầu **vẫn xanh `9/9`** (`0 fail`), chứng minh bộ test cũ không hề canh hành vi lọc theo `owner`.
- **Khôi phục:** `git checkout -- server/index.js` (log chi tiết tại `evidence/02-mutation-before-new-tests.txt`).

---

## 2. Bổ sung test giữ hành vi trước khi tách & Thử làm hỏng từng chỗ

Đã tạo `tests/bookings-behavior.test.js` phủ **4 hành vi** cốt lõi của phần `bookings`:
1. `GET /api/bookings?owner=...` lọc đúng lịch theo `owner`.
2. `POST /api/bookings` lặp hàng tuần chặn `weeks` ngoài `[2..12]` (`weeks: 1`, `weeks: 13`) → `400`.
3. `POST /api/bookings` lặp hàng tuần với `skipConflicts: true` chỉ lưu các tuần trống (`201`, `createdCount`, `dates`, `seriesId`).
4. `PATCH /api/bookings/:id/cancel` với `scope: 'following'` hủy từ buổi được chọn trở đi và giữ nguyên buổi trước đó (`200`, `cancelledIds`).

- Chạy `npm test` ngay sau khi viết: **xanh `13/13`**.
- Thử làm hỏng từng chỗ trong `server/index.js` để xác minh bộ test mới thực sự canh được:

| # | Làm hỏng chỗ nào trong `server/index.js` | Kết quả `node --test tests/bookings-behavior.test.js` | Hành động tiếp theo |
|---|---|---|---|
| 1 | Bỏ lọc `WHERE b.owner = ?` | **ĐỎ** — `not ok 1` (`AssertionError`), `pass 3, fail 1` | Khôi phục `server/index.js` |
| 2 | Đổi `weeks < 2` thành `weeks < 1` | **ĐỎ** — `not ok 2` (`AssertionError`), `pass 3, fail 1` | Khôi phục `server/index.js` |
| 3 | Bỏ điều kiện `&& !skipConflicts` | **ĐỎ** — `not ok 3` (`AssertionError`), `pass 3, fail 1` | Khôi phục `server/index.js` |
| 4 | Vô hiệu hóa nhánh `scope === 'following'` | **ĐỎ** — `not ok 4` (`AssertionError`), `pass 3, fail 1` | Khôi phục `server/index.js` |

- Đã **commit** bộ test mới trước khi tách mã nguồn: commit `390e5ff` (`Add characterization tests for bookings API before refactoring`).

---

## 3. Tách `server/bookings.js` và kiểm tra sau khi dừng

- Đã tách toàn bộ phần xử lý lịch đặt (`GET /api/bookings`, `POST /api/bookings`, `PATCH|POST /api/bookings/:id/cancel` cùng helper `getCurrentLocalDateTime`, `isBookingNotStarted`, `readBody`) sang `server/bookings.js` (export `handleBookingsRequest`).
- `server/index.js` giảm từ 256 dòng xuống 101 dòng, ủy quyền gọn qua `if (await handleBookingsRequest(request, response, url, send)) return;`.
- **Kết quả kiểm tra ngay tại điểm dừng sau khi tách:**
  - `npm test`: **`13 tests, 13 pass, 0 fail`**.
  - `git status`: Chỉ có `modified: server/index.js` và `untracked: server/bookings.js`.
  - `git diff --stat -- tests`: **Trống hoàn toàn** (không sửa bất kỳ dòng nào trong thư mục `tests/`).
  - Review độc lập (`security-code-reviewer`): **PASS WITH MINOR NOTES** (không phát sinh lỗi logic hay lỗ hổng bảo mật mới).
  - Log đầy đủ tại `evidence/04-after-refactor-check.txt`.

---

## 4. Kiểm tra web 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`)

- Đã chạy `npm ci` trong `ex09/app` (cài 115 packages theo `package-lock.json`).
- **Ghi chú:** Do Chrome trên máy chưa bật `chrome://inspect/#remote-debugging`, agent chưa tự chụp được 3 ảnh màn hình trình duyệt. Hãy mở web tại `http://localhost:5190` (`npm run server` + `npm run dev`), đi qua 3 màn hình `Đặt phòng`, `Phòng họp`, `Lịch của tôi` và lưu 3 ảnh chụp màn hình vào thư mục `evidence/` trước khi commit cuối.
