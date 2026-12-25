import { expect, it, vi } from 'vitest';
import { createTimeFormatter, systemTimeZone, timeZoneChoices, utcOffset } from './time';

it.each(['Asia/Shanghai', 'Asia/Singapore', 'Asia/Taipei'] as const)(
  'keeps %s as the only UTC+08 city when explicitly selected',
  (zone) => {
    expect(timeZoneChoices(zone)).toEqual(['system', 'America/Los_Angeles', 'America/New_York', zone, 'Asia/Tokyo', 'UTC']);
  },
);

it('uses the local clock when the device cannot report a time zone name', ({ onTestFinished }) => {
  const options = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(() => {
    throw new Error('Unavailable');
  });
  onTestFinished(() => options.mockRestore());
  const zone = systemTimeZone();
  expect(zone).toBeUndefined();
  const format = createTimeFormatter(zone, 'YYYY-MM-DD HH:mm:ss');
  expect(format(new Date(2026, 1, 12, 16, 5, 9).getTime())).toBe('2026-02-12 16:05:09');
});

it('uses the offset in effect at the selected instant', () => {
  const winter = Date.parse('2026-01-01T00:00:00Z');
  const summer = Date.parse('2026-07-01T00:00:00Z');
  expect(utcOffset('Asia/Singapore', winter)).toBe('UTC+08');
  expect(utcOffset('America/Los_Angeles', winter)).toBe('UTC-08');
  expect(utcOffset('America/Los_Angeles', summer)).toBe('UTC-07');
  expect(utcOffset('America/New_York', winter)).toBe('UTC-05');
  expect(utcOffset('America/New_York', summer)).toBe('UTC-04');
  expect(utcOffset('UTC', winter)).toBe('UTC+00');
});

it.each([
  ['YYYY-MM-DD HH:mm:ss', '2026-02-13 00:05:09'],
  ['YYYY-MM-DD', '2026-02-13'],
  ['YYYY/MM/DD HH:mm:ss', '2026/02/13 00:05:09'],
  ['DD/MM/YYYY HH:mm:ss', '13/02/2026 00:05:09'],
  ['MM/DD/YYYY hh:mm:ss A', '02/13/2026 12:05:09 AM'],
  ['HH:mm:ss', '00:05:09'],
] as const)('formats the next day in Singapore using %s', (pattern, expected) => {
  const format = createTimeFormatter('Asia/Singapore', pattern);
  expect(format(Date.parse('2026-02-12T16:05:09Z'))).toBe(expected);
});

it('distinguishes noon from midnight and respects daylight saving changes', () => {
  const format = createTimeFormatter('America/New_York', 'MM/DD/YYYY hh:mm:ss A');
  expect(format(Date.parse('2026-03-08T06:59:59Z'))).toBe('03/08/2026 01:59:59 AM');
  expect(format(Date.parse('2026-03-08T07:00:00Z'))).toBe('03/08/2026 03:00:00 AM');
  expect(format(Date.parse('2026-03-08T16:00:00Z'))).toBe('03/08/2026 12:00:00 PM');
});
