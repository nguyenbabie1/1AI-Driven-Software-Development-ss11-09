import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

test('GET /api/bookings?owner=... chỉ trả về lịch của đúng người đặt', async () => {
  assert.equal((await app.book({date: '2099-07-01', owner: 'An', title: 'Lịch của An'})).status, 201);
  assert.equal((await app.book({date: '2099-07-02', owner: 'Bình', title: 'Lịch của Bình'})).status, 201);

  const response = await app.api('/api/bookings?owner=An');
  assert.equal(response.status, 200);
  assert.ok(response.body.length >= 1);
  assert.ok(response.body.every((item) => item.owner === 'An'));
  assert.ok(response.body.some((item) => item.title === 'Lịch của An'));
  assert.equal(response.body.some((item) => item.owner === 'Bình'), false);
});

test('POST /api/bookings lặp hàng tuần từ chối số tuần ngoài khoảng 2..12 với mã 400', async () => {
  const tooFew = await app.book({date: '2099-07-08', title: 'Lặp 1 tuần', repeatWeekly: true, weeks: 1});
  assert.equal(tooFew.status, 400);
  assert.equal(tooFew.body.error, 'Số tuần lặp phải là số nguyên từ 2 đến 12');

  const tooMany = await app.book({date: '2099-07-08', title: 'Lặp 13 tuần', repeatWeekly: true, weeks: 13});
  assert.equal(tooMany.status, 400);
  assert.equal(tooMany.body.error, 'Số tuần lặp phải là số nguyên từ 2 đến 12');
});

test('POST /api/bookings lặp hàng tuần với skipConflicts=true bỏ qua tuần trùng và chỉ lưu tuần trống', async () => {
  assert.equal((await app.book({date: '2099-08-10', title: 'Lịch chặn giữa chuỗi'})).status, 201);

  const response = await app.book({
    date: '2099-08-03',
    title: 'Chuỗi bỏ qua trùng',
    repeatWeekly: true,
    weeks: 3,
    skipConflicts: true,
  });

  assert.equal(response.status, 201);
  assert.equal(response.body.createdCount, 2);
  assert.deepEqual(response.body.dates, ['2099-08-03', '2099-08-17']);
  assert.ok(response.body.seriesId);

  const saved = (await app.listBookings()).filter((item) => item.title === 'Chuỗi bỏ qua trùng');
  assert.equal(saved.length, 2);
  assert.deepEqual(saved.map((item) => item.date), ['2099-08-03', '2099-08-17']);
});

test('PATCH /api/bookings/:id/cancel với scope=following hủy từ buổi được chọn trở đi và giữ buổi trước đó', async () => {
  const created = await app.book({
    date: '2099-09-07',
    title: 'Chuỗi hủy phần sau',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(created.status, 201);

  const seriesItems = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  assert.equal(seriesItems.length, 3);
  const [first, second, third] = seriesItems;

  const response = await app.api(`/api/bookings/${second.id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.cancelledIds, [second.id, third.id]);

  const afterCancel = (await app.listBookings()).filter((item) => item.seriesId === created.body.seriesId);
  assert.equal(afterCancel.find((item) => item.id === first.id).status, 'booked');
  assert.equal(afterCancel.find((item) => item.id === second.id).status, 'cancelled');
  assert.equal(afterCancel.find((item) => item.id === third.id).status, 'cancelled');
});
