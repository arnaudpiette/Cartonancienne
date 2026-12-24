import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths, dayLabel, horizonDay, isMonth, monthGrid, monthLabel, repeatDays } from '../src/lib/calendar';
import { isClosed } from '../src/lib/availability';

test('Month grid starts on Monday and covers every day once', () => {
  assert.deepEqual(monthGrid('2027-01')[0], [null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(monthGrid('2027-02').length, 4);
  assert.equal(monthGrid('2027-08').length, 6);
  assert.equal(monthGrid('2028-02').flat().filter(Boolean).length, 29);
  assert.ok(monthGrid('2027-08').every(week => week.length === 7));
});
test('Month arithmetic crosses years; the horizon is six months, clamped to month ends', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2027-01', -1), '2026-12');
  assert.equal(horizonDay('2026-12-24'), '2027-06-24');
  assert.equal(horizonDay('2026-08-31'), '2027-02-28');
});
test('Only real months are accepted', () => {
  for (const value of ['2027-13', '2027-00', '2027-1', 'abc', '']) assert.equal(isMonth(value), false, value);
  assert.equal(isMonth('2027-01'), true);
});
test('Labels are written in French', () => {
  assert.equal(monthLabel('2027-01'), 'janvier 2027');
  assert.equal(dayLabel('2027-01-07'), 'jeudi 7 janvier 2027');
});
test('Repetition keeps the weekday across clock changes', () => {
  assert.deepEqual(repeatDays('2027-03-22', 4), ['2027-03-22', '2027-03-29', '2027-04-05', '2027-04-12', '2027-04-19']);
  assert.deepEqual(repeatDays('2027-03-22', 0), ['2027-03-22']);
  assert.equal(repeatDays('2027-03-22', 8).length, 9);
});
test('Bookings are closed only when every reading was read and is empty', () => {
  assert.equal(isClosed([[], []]), true);
  assert.equal(isClosed([[], ['2027-01-07']]), false);
  assert.equal(isClosed([[], null]), false);
  assert.equal(isClosed([null, null]), false);
});
