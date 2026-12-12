import type { Language } from '../types/astrology';

/**
 * Computes clamped elapsed percentage [0, 100] between startDate and endDate for a given reference time.
 */
export function computeElapsedPercent(
  startDate: Date,
  endDate: Date,
  nowDate: Date = new Date()
): number {
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const total = endMs - startMs;
  if (!Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const raw = ((nowDate.getTime() - startMs) / total) * 100;
  return Math.min(100, Math.max(0, raw));
}

export type MahadashaStatusKind = 'completed' | 'active' | 'upcoming';

/**
 * Determines whether a Mahadasha period is completed, currently active (with elapsed %), or upcoming.
 */
export function getMahadashaStatus(
  startDate: Date,
  endDate: Date,
  nowDate: Date = new Date()
): { kind: MahadashaStatusKind; percent: number } {
  const nowMs = nowDate.getTime();
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  if (nowMs >= endMs) {
    return { kind: 'completed', percent: 100 };
  }
  if (nowMs < startMs) {
    return { kind: 'upcoming', percent: 0 };
  }
  return {
    kind: 'active',
    percent: computeElapsedPercent(startDate, endDate, nowDate),
  };
}

/**
 * Formats a Mahadasha duration as "Xy Ym Zd" (EN) or "X ஆ Y மா Z நா" (TA).
 * Uses exact birth balance for the 1st row and crisp integer years (e.g. "16y 0m 0d") for full cycles.
 */
export function formatMahadashaDuration(
  durationYears: number,
  isFirstBalance: boolean,
  balance: { years: number; months: number; days: number },
  lang: Language
): string {
  let years: number;
  let months: number;
  let days: number;

  if (isFirstBalance) {
    years = balance.years;
    months = balance.months;
    days = balance.days;
  } else if (Math.abs(durationYears - Math.round(durationYears)) < 0.01) {
    years = Math.round(durationYears);
    months = 0;
    days = 0;
  } else {
    years = Math.floor(durationYears);
    const remMonths = (durationYears - years) * 12;
    months = Math.floor(remMonths);
    days = Math.round((remMonths - months) * (365.2425 / 12));
    if (days >= 30) {
      days = 0;
      months += 1;
    }
    if (months >= 12) {
      months = 0;
      years += 1;
    }
  }

  return lang === 'ta'
    ? `${years} ஆ ${months} மா ${days} நா`
    : `${years}y ${months}m ${days}d`;
}

/**
 * Computes proportional, centered A4 portrait image placement inside fixed margins (default 10mm).
 */
export function computePdfImagePlacement(
  imgWidth: number,
  imgHeight: number,
  pageWidthMm = 210,
  pageHeightMm = 297,
  marginMm = 10
): { widthMm: number; heightMm: number; xMm: number; yMm: number } {
  const maxWidth = Math.max(1, pageWidthMm - marginMm * 2);
  const maxHeight = Math.max(1, pageHeightMm - marginMm * 2);
  const safeW = Math.max(1, imgWidth);
  const safeH = Math.max(1, imgHeight);
  const scale = Math.min(maxWidth / safeW, maxHeight / safeH);
  const widthMm = safeW * scale;
  const heightMm = safeH * scale;
  const xMm = (pageWidthMm - widthMm) / 2;
  const yMm = (pageHeightMm - heightMm) / 2;
  return { widthMm, heightMm, xMm, yMm };
}
