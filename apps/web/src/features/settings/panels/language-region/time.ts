import { definitions, timeZone } from '@foundry/contracts';
import type { timeFormat } from '@foundry/contracts';

const utcPlusEight = new Set(['Asia/Shanghai', 'Asia/Singapore', 'Asia/Taipei']);
type TimeZonePreference = typeof definitions[typeof timeZone]['choices'][number];
export type TimeFormat = typeof definitions[typeof timeFormat]['choices'][number];

export const zoneLabels = {
  'system': 'common.system',
  'America/Los_Angeles': 'settings.region.timeZone.losAngeles',
  'America/New_York': 'settings.region.timeZone.newYork',
  'Asia/Shanghai': 'settings.region.timeZone.shanghai',
  'Asia/Singapore': 'settings.region.timeZone.singapore',
  'Asia/Taipei': 'settings.region.timeZone.taipei',
  'Asia/Tokyo': 'settings.region.timeZone.tokyo',
  'UTC': 'settings.region.timeZone.utc',
} as const;

export function timeZoneChoices(selected: TimeZonePreference) {
  const city = utcPlusEight.has(selected) ? selected : 'Asia/Singapore';
  return definitions[timeZone].choices.filter((zone) => zone === city || !utcPlusEight.has(zone));
}

export function systemTimeZone(): string | undefined {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    // An undefined timeZone lets Intl use the device clock even without a zone name.
  }
}

export function utcOffset(zone: Exclude<TimeZonePreference, 'system'>, now: number) {
  if (zone === 'UTC') {
    return 'UTC+00';
  }
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' });
  const offset = formatter.formatToParts(now).find(({ type }) => type === 'timeZoneName')!.value;
  return offset.replace('GMT', 'UTC').replace(/:00$/, '');
}

export function createTimeFormatter(zone: string | undefined, format: TimeFormat) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: format.includes('hh') ? 'h12' : 'h23',
  });
  return (now: number) => {
    const parts = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]));
    const tokens: Record<string, string> = {
      YYYY: parts.year,
      MM: parts.month,
      DD: parts.day,
      HH: parts.hour,
      hh: parts.hour,
      mm: parts.minute,
      ss: parts.second,
      A: parts.dayPeriod,
    };
    return format.replaceAll(/\w+/g, (token) => tokens[token]);
  };
}
