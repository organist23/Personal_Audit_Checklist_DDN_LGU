import { formatDate, formatDay, formatTime, nowManila, toHm, toYmd } from '../src/time';

test('times show as h:mm AM/PM', () => {
  expect(formatTime('00:00')).toBe('12:00 AM');
  expect(formatTime('12:30')).toBe('12:30 PM');
  expect(formatTime('13:05')).toBe('1:05 PM');
  expect(formatTime('08:10')).toBe('8:10 AM');
});

test('dates show as Month D, YYYY', () => {
  expect(formatDate('2026-12-07')).toBe('December 7, 2026');
});

test('now is read in Philippine time', () => {
  jest.useFakeTimers({ now: new Date('2026-12-06T23:30:00Z') });
  expect(nowManila()).toEqual({ date: '2026-12-07', time: '07:30' });
  jest.useRealTimers();
});

test('Dashboard dates show weekday, short month, day, and year', () => {
  expect(formatDay('2026-12-07')).toBe('Mon, Dec 7 2026');
  expect(formatDay('2027-01-01')).toBe('Fri, Jan 1 2027');
});

test('a picked date and time become the stored YYYY-MM-DD and HH:MM, padded', () => {
  expect(toYmd(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  expect(toHm(new Date(2026, 11, 7, 9, 5))).toBe('09:05');
  expect(toHm(new Date(2026, 11, 7, 13, 30))).toBe('13:30');
});
