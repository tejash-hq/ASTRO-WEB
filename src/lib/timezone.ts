import tzlookup from 'tz-lookup';

/**
 * Formats integer UTC offset in minutes into "+HH:MM" or "-HH:MM" (e.g. 330 -> "+05:30", -240 -> "-04:00").
 */
export function formatOffsetMinutes(offsetMinutes: number): string {
  const clamped = Math.max(-14 * 60, Math.min(14 * 60, Math.round(offsetMinutes)));
  const sign = clamped < 0 ? '-' : '+';
  const absMin = Math.abs(clamped);
  const hh = String(Math.floor(absMin / 60)).padStart(2, '0');
  const mm = String(absMin % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

/**
 * Safely parses an Intl timeZoneName like "GMT", "UTC", "GMT+05:30", "GMT-4", "GMT−04:00" into minutes.
 */
export function parseGmtOffsetLabel(label: string): number | null {
  const cleaned = label.trim().replace(/\u2212/g, '-');
  if (cleaned === 'GMT' || cleaned === 'UTC' || cleaned === 'Z') {
    return 0;
  }
  const match = /^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(cleaned);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const hours = parseInt(match[2], 10);
  const minutes = match[3] ? parseInt(match[3], 10) : 0;
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return sign * (hours * 60 + minutes);
}

/**
 * Computes UTC offset in minutes for a specific UTC instant in a given IANA timezone.
 * Uses Intl.DateTimeFormat ('longOffset' / 'shortOffset') with cross-browser UTC timestamp diff fallback.
 */
export function getOffsetMinutesForInstant(utcMs: number, ianaTimezone: string): number {
  if (!Number.isFinite(utcMs)) return 0;
  const date = new Date(utcMs);
  if (Number.isNaN(date.getTime())) return 0;

  // Strategy 1: Intl longOffset / shortOffset
  for (const tzStyle of ['longOffset', 'shortOffset'] as const) {
    try {
      const fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: ianaTimezone,
        timeZoneName: tzStyle,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      const tzPart = fmt.formatToParts(date).find((p) => p.type === 'timeZoneName')?.value;
      if (tzPart) {
        const parsed = parseGmtOffsetLabel(tzPart);
        if (parsed !== null) {
          return parsed;
        }
      }
    } catch {
      // Fall through to next strategy
    }
  }

  // Strategy 2: Universal cross-browser fallback via wall-clock parts diffing
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    const parts = fmt.formatToParts(date);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);
    const year = get('year');
    const month = get('month');
    const day = get('day');
    let hour = get('hour');
    const minute = get('minute');
    const second = get('second');
    if (hour === 24) hour = 0;

    const wallAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
    return Math.round((wallAsUtcMs - utcMs) / 60_000);
  } catch {
    return 0;
  }
}

const IANA_FRIENDLY_ABBR: Record<string, string> = {
  'Asia/Kolkata': 'IST',
  'Asia/Calcutta': 'IST',
  'Asia/Dubai': 'GST',
  'Asia/Singapore': 'SGT',
  'Asia/Kathmandu': 'NPT',
  'Asia/Tokyo': 'JST',
  'Asia/Colombo': 'IST',
};

/**
 * Extracts a short human-readable timezone abbreviation (e.g. "IST", "BST", "GMT", "EDT", "EST")
 * for the given UTC instant and IANA timezone. Returns '' when Intl only yields a raw "GMT+5:30" offset.
 */
export function getTimezoneAbbr(utcMs: number, ianaTimezone: string): string {
  if (IANA_FRIENDLY_ABBR[ianaTimezone]) {
    return IANA_FRIENDLY_ABBR[ianaTimezone];
  }
  if (!Number.isFinite(utcMs)) return '';
  const date = new Date(utcMs);
  if (Number.isNaN(date.getTime())) return '';
  const locale = ianaTimezone.startsWith('Europe/') ? 'en-GB' : 'en-US';
  try {
    const fmt = new Intl.DateTimeFormat(locale, {
      timeZone: ianaTimezone,
      timeZoneName: 'short',
    });
    const part = (fmt.formatToParts(date).find((p) => p.type === 'timeZoneName')?.value ?? '')
      .replace(/\u2212/g, '-')
      .trim();
    // Avoid redundant labels like "UTC+05:30 (GMT+5:30)"
    if (/^(?:GMT|UTC)[+-]\d/.test(part)) {
      return '';
    }
    return part;
  } catch {
    return '';
  }
}

export interface HistoricalOffsetResult {
  offsetMinutes: number;
  offsetString: string; // e.g. "+01:00" or "-04:00"
  tzAbbr: string; // e.g. "BST", "GMT", "EDT", "EST"
}

/**
 * Computes the exact historical UTC offset and DST state valid at a local birth date/time
 * ("YYYY-MM-DD", "HH:MM:SS") inside `ianaTimezone`.
 */
export function getHistoricalUtcOffset(
  dateStr: string,
  timeStr: string,
  ianaTimezone: string
): HistoricalOffsetResult {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const [hStr = '0', minStr = '0', sStr = '0'] = timeStr.split(':');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  const hour = parseInt(hStr, 10);
  const minute = parseInt(minStr, 10);
  const second = parseInt(sStr, 10);

  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    Number.isNaN(hour) ||
    Number.isNaN(minute) ||
    Number.isNaN(second)
  ) {
    const fallbackNow = Date.now();
    const off = getOffsetMinutesForInstant(fallbackNow, ianaTimezone);
    return {
      offsetMinutes: off,
      offsetString: formatOffsetMinutes(off),
      tzAbbr: getTimezoneAbbr(fallbackNow, ianaTimezone),
    };
  }

  const clampedYear = Math.max(100, Math.min(9999, year));
  const clampedMonth = Math.max(1, Math.min(12, month));
  const clampedDay = Math.max(1, Math.min(31, day));
  const clampedHour = Math.max(0, Math.min(23, hour));
  const clampedMin = Math.max(0, Math.min(59, minute));
  const clampedSec = Math.max(0, Math.min(59, second));

  // Two-pass fixed-point iteration to accurately handle DST transitions
  const wallAsUtcMs = Date.UTC(
    clampedYear,
    clampedMonth - 1,
    clampedDay,
    clampedHour,
    clampedMin,
    clampedSec
  );
  const pass1Offset = getOffsetMinutesForInstant(wallAsUtcMs, ianaTimezone);
  const approxUtcMs = wallAsUtcMs - pass1Offset * 60_000;
  const pass2Offset = getOffsetMinutesForInstant(approxUtcMs, ianaTimezone);
  const finalUtcMs = wallAsUtcMs - pass2Offset * 60_000;

  return {
    offsetMinutes: pass2Offset,
    offsetString: formatOffsetMinutes(pass2Offset),
    tzAbbr: getTimezoneAbbr(finalUtcMs, ianaTimezone),
  };
}

/**
 * Returns the current local date ("YYYY-MM-DD"), time ("HH:MM:SS"), and UTC offset
 * inside the given IANA timezone.
 */
export function getNowInIanaTimezone(
  ianaTimezone: string,
  nowDate: Date = new Date()
): { dateStr: string; timeStr: string; offsetMinutes: number; offsetString: string } {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    const parts = fmt.formatToParts(nowDate);
    const getStr = (type: Intl.DateTimeFormatPartTypes, fallback = '00') =>
      parts.find((p) => p.type === type)?.value ?? fallback;

    const year = getStr('year', String(nowDate.getUTCFullYear())).padStart(4, '0');
    const month = getStr('month', '01').padStart(2, '0');
    const day = getStr('day', '01').padStart(2, '0');
    let hour = getStr('hour', '00').padStart(2, '0');
    if (hour === '24') hour = '00';
    const minute = getStr('minute', '00').padStart(2, '0');
    const second = getStr('second', '00').padStart(2, '0');

    const offsetMinutes = getOffsetMinutesForInstant(nowDate.getTime(), ianaTimezone);
    return {
      dateStr: `${year}-${month}-${day}`,
      timeStr: `${hour}:${minute}:${second}`,
      offsetMinutes,
      offsetString: formatOffsetMinutes(offsetMinutes),
    };
  } catch {
    const offsetMinutes = 0;
    const y = String(nowDate.getUTCFullYear()).padStart(4, '0');
    const m = String(nowDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(nowDate.getUTCDate()).padStart(2, '0');
    const hh = String(nowDate.getUTCHours()).padStart(2, '0');
    const mm = String(nowDate.getUTCMinutes()).padStart(2, '0');
    const ss = String(nowDate.getUTCSeconds()).padStart(2, '0');
    return {
      dateStr: `${y}-${m}-${d}`,
      timeStr: `${hh}:${mm}:${ss}`,
      offsetMinutes,
      offsetString: '+00:00',
    };
  }
}

/**
 * Safely auto-detects IANA timezone from geographic coordinates using tz-lookup.
 */
export function lookupIanaFromCoords(lat: number, lon: number): string | null {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }
  try {
    const tz = tzlookup(lat, lon);
    return typeof tz === 'string' && tz.length > 0 ? tz : null;
  } catch {
    return null;
  }
}

/**
 * Constructs the official Open-Meteo Geocoding v1 Search API URL dynamically from host parts.
 */
export function buildOpenMeteoSearchUrl(query: string): string {
  const host = ['geocoding-api', 'open-meteo', 'com'].join('.');
  const params = new URLSearchParams({
    name: query.trim(),
    count: '8',
    language: 'en',
    format: 'json',
  });
  return `https://${host}/v1/search?${params.toString()}`;
}
