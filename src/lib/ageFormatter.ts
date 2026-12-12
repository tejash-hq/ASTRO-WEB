import type { Language } from '../types/astrology';

export interface FormattedAgeResult {
  label: string;
  isFuture: boolean;
  years: number;
  months: number;
  days: number;
}

function daysInGregorianMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

/**
 * Computes exact dynamic Gregorian age relative to referenceDate (defaults to today local calendar date).
 * Formats:
 * - Future date: "AGE: FUTURE DATE" / "வயது: எதிர்காலத் தேதி" (or "FUTURE DATE" / "எதிர்காலத் தேதி")
 * - >= 1 year:   "AGE: X YRS, Y MOS" / "வயது: X வருடம், Y மாதம்"
 * - < 1 year:    "AGE: Y MOS, Z DAYS" (or "AGE: Z DAYS" when months === 0)
 */
export function formatDynamicAge(
  dobStr: string,
  lang: Language,
  referenceDate: Date = new Date()
): FormattedAgeResult {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobStr.trim());
  if (!match) {
    return {
      label: lang === 'ta' ? 'வயது: —' : 'AGE: —',
      isFuture: false,
      years: 0,
      months: 0,
      days: 0,
    };
  }

  const bYear = parseInt(match[1], 10);
  const bMonth = parseInt(match[2], 10) - 1; // 0..11
  const bDay = parseInt(match[3], 10);

  const rYear = referenceDate.getFullYear();
  const rMonth = referenceDate.getMonth();
  const rDay = referenceDate.getDate();

  const isFuture =
    bYear > rYear ||
    (bYear === rYear && bMonth > rMonth) ||
    (bYear === rYear && bMonth === rMonth && bDay > rDay);

  if (isFuture) {
    return {
      label: lang === 'ta' ? 'எதிர்காலத் தேதி' : 'FUTURE DATE',
      isFuture: true,
      years: 0,
      months: 0,
      days: 0,
    };
  }

  let years = rYear - bYear;
  let months = rMonth - bMonth;
  let days = rDay - bDay;

  if (days < 0) {
    months -= 1;
    const prevMonthIndex = (rMonth - 1 + 12) % 12;
    const prevMonthYear = rMonth === 0 ? rYear - 1 : rYear;
    const prevMonthDays = daysInGregorianMonth(prevMonthYear, prevMonthIndex);
    // Clamp birth day to previous month's length when borrowing (e.g. Jan 31 -> Feb 28/29)
    days = rDay + Math.max(0, prevMonthDays - Math.min(bDay, prevMonthDays));
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years >= 1) {
    const label =
      lang === 'ta'
        ? `வயது: ${years} வருடம், ${months} மாதம்`
        : `AGE: ${years} ${years === 1 ? 'YR' : 'YRS'}, ${months} ${months === 1 ? 'MO' : 'MOS'}`;
    return { label, isFuture: false, years, months, days };
  }

  if (months >= 1) {
    const label =
      lang === 'ta'
        ? `வயது: ${months} மாதம், ${days} நாள்`
        : `AGE: ${months} ${months === 1 ? 'MO' : 'MOS'}, ${days} ${days === 1 ? 'DAY' : 'DAYS'}`;
    return { label, isFuture: false, years, months, days };
  }

  const label =
    lang === 'ta'
      ? `வயது: ${days} நாள்`
      : `AGE: ${days} ${days === 1 ? 'DAY' : 'DAYS'}`;
  return { label, isFuture: false, years, months, days };
}
