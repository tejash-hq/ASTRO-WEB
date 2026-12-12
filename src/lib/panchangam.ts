import * as Astronomy from 'astronomy-engine';
import { NAKSHATRA_LIST, RASI_LIST } from '../data/astrologyData';
import {
  angularDiffSigned,
  clampEphemerisDate,
  getAyanamsa,
  getGrahaTropicalLon,
  localDateTimeToUtc,
  MS_PER_DAY,
  normalize360,
  parseTimezoneOffsetMinutes,
  utcToLocalParts,
} from './ephemeris';
import { formatOffsetMinutes } from './timezone';
import type {
  AyanamsaType,
  DashaLordId,
  NodeType,
  RasiIndex,
  SavedProfile,
} from '../types/astrology';

const SUNRISE_ALTITUDE_DEG = -0.8333;
const NAKSHATRA_SPAN_DEG = 360 / 27;

export type PanchangamTimingCategory = 'auspicious' | 'neutral_repeat' | 'inauspicious';

export interface BilingualName {
  en: string;
  ta: string;
}

export interface TamilSolarMonthMeta {
  index: RasiIndex;
  en: string;
  ta: string;
}

export const TAMIL_SOLAR_MONTHS: TamilSolarMonthMeta[] = [
  { index: 0, en: 'Chithirai', ta: 'சித்திரை' },
  { index: 1, en: 'Vaikasi', ta: 'வைகாசி' },
  { index: 2, en: 'Aani', ta: 'ஆனி' },
  { index: 3, en: 'Aadi', ta: 'ஆடி' },
  { index: 4, en: 'Aavani', ta: 'ஆவணி' },
  { index: 5, en: 'Purattasi', ta: 'புரட்டாசி' },
  { index: 6, en: 'Aippasi', ta: 'ஐப்பசி' },
  { index: 7, en: 'Karthigai', ta: 'கார்த்திகை' },
  { index: 8, en: 'Margazhi', ta: 'மார்கழி' },
  { index: 9, en: 'Thai', ta: 'தை' },
  { index: 10, en: 'Maasi', ta: 'மாசி' },
  { index: 11, en: 'Panguni', ta: 'பங்குனி' },
];

export interface WeekdayMeta {
  index: number; // 0 = Sun .. 6 = Sat
  en: string;
  ta: string;
  lord: DashaLordId;
}

export const WEEKDAY_LIST: WeekdayMeta[] = [
  { index: 0, en: 'Sunday', ta: 'ஞாயிறு', lord: 'sun' },
  { index: 1, en: 'Monday', ta: 'திங்கள்', lord: 'moon' },
  { index: 2, en: 'Tuesday', ta: 'செவ்வாய்', lord: 'mars' },
  { index: 3, en: 'Wednesday', ta: 'புதன்', lord: 'mercury' },
  { index: 4, en: 'Thursday', ta: 'வியாழன்', lord: 'jupiter' },
  { index: 5, en: 'Friday', ta: 'வெள்ளி', lord: 'venus' },
  { index: 6, en: 'Saturday', ta: 'சனி', lord: 'saturn' },
];

const TITHI_BASE_NAMES: BilingualName[] = [
  { en: 'Prathama', ta: 'பிரதமை' },
  { en: 'Dwitiya', ta: 'துவிதியை' },
  { en: 'Tritiya', ta: 'திருதியை' },
  { en: 'Chaturthi', ta: 'சதுர்த்தி' },
  { en: 'Panchami', ta: 'பஞ்சமி' },
  { en: 'Shashthi', ta: 'சஷ்டி' },
  { en: 'Saptami', ta: 'சப்தமி' },
  { en: 'Ashtami', ta: 'அஷ்டமி' },
  { en: 'Navami', ta: 'நவமி' },
  { en: 'Dashami', ta: 'தசமி' },
  { en: 'Ekadashi', ta: 'ஏகாதசி' },
  { en: 'Dwadashi', ta: 'துவாதசி' },
  { en: 'Trayodashi', ta: 'திரயோதசி' },
  { en: 'Chaturdashi', ta: 'சதுர்தசி' },
];

export const YOGA_LIST: BilingualName[] = [
  { en: 'Vishkambha', ta: 'விஷ்கம்பம்' },
  { en: 'Priti', ta: 'பிரீதி' },
  { en: 'Ayushman', ta: 'ஆயுஷ்மான்' },
  { en: 'Saubhagya', ta: 'சௌபாக்கியம்' },
  { en: 'Shobhana', ta: 'சோபனம்' },
  { en: 'Atiganda', ta: 'அதிகண்டம்' },
  { en: 'Sukarma', ta: 'சுகர்மம்' },
  { en: 'Dhriti', ta: 'திருதி' },
  { en: 'Shula', ta: 'சூலம்' },
  { en: 'Ganda', ta: 'கண்டம்' },
  { en: 'Vriddhi', ta: 'விருத்தி' },
  { en: 'Dhruva', ta: 'துருவம்' },
  { en: 'Vyaghata', ta: 'வியாகாதம்' },
  { en: 'Harshana', ta: 'ஹர்ஷணம்' },
  { en: 'Vajra', ta: 'வஜ்ரம்' },
  { en: 'Siddhi', ta: 'சித்தி' },
  { en: 'Vyatipata', ta: 'வியதீபாதம்' },
  { en: 'Variyan', ta: 'வரியான்' },
  { en: 'Parigha', ta: 'பரிகம்' },
  { en: 'Shiva', ta: 'சிவம்' },
  { en: 'Siddha', ta: 'சித்தம்' },
  { en: 'Sadhya', ta: 'சாத்தியம்' },
  { en: 'Shubha', ta: 'சுபம்' },
  { en: 'Shukla', ta: 'சுப்பிரம்' },
  { en: 'Brahma', ta: 'பிரம்மம்' },
  { en: 'Indra', ta: 'ஐந்திரம்' },
  { en: 'Vaidhriti', ta: 'வைதிருதி' },
];

const CHARA_KARANAS: BilingualName[] = [
  { en: 'Bava', ta: 'பவம்' },
  { en: 'Balava', ta: 'பாலவம்' },
  { en: 'Kaulava', ta: 'கௌலவம்' },
  { en: 'Taitila', ta: 'தைதுலம்' },
  { en: 'Garaja', ta: 'கரஜை' },
  { en: 'Vanija', ta: 'வணிஜை' },
  { en: 'Vishti (Bhadra)', ta: 'விஷ்டி (பத்திரை)' },
];

export const CHALDEAN_HORA_ORDER: DashaLordId[] = [
  'sun',
  'venus',
  'mercury',
  'moon',
  'saturn',
  'jupiter',
  'mars',
];

const HORA_QUALITY: Record<DashaLordId, { category: PanchangamTimingCategory; en: string; ta: string }> = {
  jupiter: { category: 'auspicious', en: 'Auspicious • Growth & Wisdom', ta: 'சுபம் • வளர்ச்சி & ஞானம்' },
  venus: { category: 'auspicious', en: 'Auspicious • Harmony & Finance', ta: 'சுபம் • இனிமை & நிதி' },
  mercury: { category: 'auspicious', en: 'Auspicious • Learning & Trade', ta: 'சுபம் • கல்வி & வணிகம்' },
  moon: { category: 'auspicious', en: 'Auspicious • Travel & Care', ta: 'சுபம் • பயணம் & நலம்' },
  sun: { category: 'neutral_repeat', en: 'Moderate • Authority & Govt', ta: 'மத்திமம் • அரசு & தலைமை' },
  mars: { category: 'inauspicious', en: 'Dynamic • Caution in New Starts', ta: 'வேகம் • புதிய தொடக்கத்தில் கவனம்' },
  saturn: { category: 'inauspicious', en: 'Slow • Routine & Discipline', ta: 'மெதுவு • வழக்கமான பணிகள்' },
  rahu: { category: 'inauspicious', en: 'Neutral', ta: 'சமம்' },
  ketu: { category: 'inauspicious', en: 'Neutral', ta: 'சமம்' },
};

// Traditional Tamil Panchangam Nalla Neram windows (Morning & Evening) indexed by weekday (0=Sun..6=Sat)
const NALLA_NERAM_TABLE: Array<{
  amStartMin: number;
  amEndMin: number;
  pmStartMin: number;
  pmEndMin: number;
}> = [
  { amStartMin: 7 * 60 + 30, amEndMin: 8 * 60 + 30, pmStartMin: 15 * 60 + 30, pmEndMin: 16 * 60 + 30 }, // Sun
  { amStartMin: 6 * 60 + 30, amEndMin: 7 * 60 + 30, pmStartMin: 16 * 60 + 30, pmEndMin: 17 * 60 + 30 }, // Mon
  { amStartMin: 7 * 60 + 30, amEndMin: 8 * 60 + 30, pmStartMin: 16 * 60 + 30, pmEndMin: 17 * 60 + 30 }, // Tue
  { amStartMin: 9 * 60 + 30, amEndMin: 10 * 60 + 30, pmStartMin: 16 * 60 + 30, pmEndMin: 17 * 60 + 30 }, // Wed
  { amStartMin: 10 * 60 + 30, amEndMin: 11 * 60 + 30, pmStartMin: 16 * 60 + 30, pmEndMin: 17 * 60 + 30 }, // Thu
  { amStartMin: 9 * 60 + 30, amEndMin: 10 * 60 + 30, pmStartMin: 16 * 60 + 30, pmEndMin: 17 * 60 + 30 }, // Fri
  { amStartMin: 7 * 60 + 30, amEndMin: 8 * 60 + 30, pmStartMin: 16 * 60 + 30, pmEndMin: 17 * 60 + 30 }, // Sat
];

// Proportional Sunrise–Sunset / Sunset–NextSunrise 0-based octant indices (Sun=0 .. Sat=6)
const GOWRI_DAY_OCTANTS = [3, 2, 2, 3, 4, 4, 3];
const GOWRI_NIGHT_OCTANTS = [1, 1, 1, 0, 0, 0, 1];
const RAHU_KALAM_OCTANTS = [7, 1, 6, 4, 5, 3, 2];
const YAMAGANDAM_OCTANTS = [4, 3, 2, 1, 0, 6, 5];
const KULIGAI_OCTANTS = [6, 5, 4, 3, 2, 1, 0];

export interface SunTimesResult {
  sunriseUtc: Date;
  sunsetUtc: Date;
  nextSunriseUtc: Date;
  sunriseLabel: string;
  sunsetLabel: string;
  nextSunriseLabel: string;
  dayLengthMinutes: number;
  isPolarFallback: boolean;
}

export interface TamilSolarDateInfo {
  monthIndex: RasiIndex;
  monthNameEn: string;
  monthNameTa: string;
  dayNumber: number;
  sankrantiUtc: Date;
}

export interface PanchangamLimbInfo {
  index: number;
  nameEn: string;
  nameTa: string;
  detailEn?: string;
  detailTa?: string;
  lord?: DashaLordId;
  pada?: number;
  endUtcMs: number;
  endTimeLabel: string;
  nextNameEn: string;
  nextNameTa: string;
}

export type VratamTagId =
  | 'AMAVASAI'
  | 'POURNAMI'
  | 'EKADASHI'
  | 'PRADOSHAM'
  | 'SANKATAHARA_CHATURTHI';

export interface VratamTag {
  id: VratamTagId;
  labelEn: string;
  labelTa: string;
}

export interface PanchangamTimingSlot {
  id: string;
  labelEn: string;
  labelTa: string;
  subLabelEn?: string;
  subLabelTa?: string;
  category: PanchangamTimingCategory;
  startMs: number;
  endMs: number;
  windowLabel: string;
  secondaryWindowLabel?: string;
}

export interface HoraSlot {
  index: number; // 0..23
  isDay: boolean;
  horaNumberInHalf: number; // 1..12
  lord: DashaLordId;
  startMs: number;
  endMs: number;
  startLabel: string;
  endLabel: string;
  windowLabel: string;
  qualityCategory: PanchangamTimingCategory;
  qualityEn: string;
  qualityTa: string;
}

export interface ActiveHoraStatus {
  slot: HoraSlot;
  elapsedPercent: number;
  remainingMinutes: number;
  isLiveWindow: boolean;
}

export interface AffectedSavedProfile {
  profile: SavedProfile;
  natalMoonRasi: RasiIndex;
  phase: 'primary' | 'secondary';
}

export interface ChandrashtamaInfo {
  transitMoonRasi: RasiIndex;
  transitMoonNakshatraIndex: number;
  transitMoonPada: number;
  affectedRasi: RasiIndex;
  affectedNakshatraIndices: number[];
  hasTransition: boolean;
  transitionUtcMs: number | null;
  transitionLabel: string | null;
  secondaryTransitRasi: RasiIndex | null;
  secondaryAffectedRasi: RasiIndex | null;
  secondaryAffectedNakshatraIndices: number[];
}

export interface PanchangamSnapshot {
  dateStr: string;
  tzOffset: string;
  lat: number;
  lon: number;
  ayanamsa: AyanamsaType;
  weekdayIndex: number;
  sunTimes: SunTimesResult;
  tamilDate: TamilSolarDateInfo;
  tithi: PanchangamLimbInfo;
  vara: PanchangamLimbInfo;
  nakshatra: PanchangamLimbInfo;
  yoga: PanchangamLimbInfo;
  karana: PanchangamLimbInfo;
  vratamTags: VratamTag[];
  timings: PanchangamTimingSlot[];
  horas: HoraSlot[];
  chandrashtama: ChandrashtamaInfo;
}

/**
 * Adds integer days to a YYYY-MM-DD calendar date string without local-browser timezone drift.
 */
export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = parseInt(yStr, 10) || 2025;
  const m = parseInt(mStr, 10) || 1;
  const d = parseInt(dStr, 10) || 1;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns integer calendar day difference (dateStrB - dateStrA).
 */
export function diffCalendarDays(dateStrB: string, dateStrA: string): number {
  const parseUtcMid = (s: string) => {
    const [y, m, d] = s.split('-').map((n) => parseInt(n, 10));
    return Date.UTC(y || 2000, (m || 1) - 1, d || 1);
  };
  return Math.round((parseUtcMid(dateStrB) - parseUtcMid(dateStrA)) / MS_PER_DAY);
}

/**
 * Returns civil weekday index (0 = Sunday .. 6 = Saturday) for YYYY-MM-DD.
 */
export function getWeekdayFromDateStr(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  return new Date(Date.UTC(y || 2000, (m || 1) - 1, d || 1)).getUTCDay();
}

/**
 * Formats a UTC millisecond timestamp as 12-hour "hh:mm AM/PM" in tzOffset.
 * If baseDateStr is provided and the local date is later than baseDateStr, appends " (+1d)".
 */
export function formatLocalTime12h(
  utcMs: number,
  tzOffset: string,
  baseDateStr?: string
): string {
  const offsetMin = parseTimezoneOffsetMinutes(tzOffset);
  const shifted = new Date(utcMs + offsetMin * 60_000);
  // Round to nearest minute cleanly
  const roundedMs = Math.round(shifted.getTime() / 60_000) * 60_000;
  const dt = new Date(roundedMs);
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const localDate = `${y}-${m}-${d}`;

  const h24 = dt.getUTCHours();
  const min = dt.getUTCMinutes();
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const formatted = `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${ampm}`;

  if (baseDateStr) {
    const dayDiff = diffCalendarDays(localDate, baseDateStr);
    if (dayDiff >= 1) {
      return `${formatted} (+${dayDiff}d)`;
    }
  }
  return formatted;
}

/**
 * Computes geometric solar altitude (degrees) at a given UTC instant and geographic coordinates.
 * Target crossing for apparent upper-limb sunrise/sunset is -0.8333 deg (refraction + semi-diameter).
 */
export function getSolarAltitudeDeg(dateUtc: Date, lat: number, lon: number): number {
  const safeDate = clampEphemerisDate(dateUtc);
  const time = Astronomy.MakeTime(safeDate);
  const observer = new Astronomy.Observer(lat, lon, 0);
  const eq = Astronomy.Equator(Astronomy.Body.Sun, time, observer, true, true);
  const hor = Astronomy.Horizon(time, observer, eq.ra, eq.dec);
  return hor.altitude;
}

function binarySearchSolarCrossing(
  lowMs: number,
  highMs: number,
  lat: number,
  lon: number,
  isRising: boolean
): number {
  let lo = lowMs;
  let hi = highMs;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) * 0.5;
    const alt = getSolarAltitudeDeg(new Date(mid), lat, lon);
    if (isRising) {
      if (alt < SUNRISE_ALTITUDE_DEG) {
        lo = mid;
      } else {
        hi = mid;
      }
    } else {
      if (alt >= SUNRISE_ALTITUDE_DEG) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
  }
  return (lo + hi) * 0.5;
}

function findRisingInCivilDay(
  civilMidnightUtcMs: number,
  lat: number,
  lon: number
): number | null {
  const stepMs = 3_600_000; // 1 hour
  let prevAlt = getSolarAltitudeDeg(new Date(civilMidnightUtcMs), lat, lon);
  for (let h = 1; h <= 24; h++) {
    const tMs = civilMidnightUtcMs + h * stepMs;
    const alt = getSolarAltitudeDeg(new Date(tMs), lat, lon);
    if (prevAlt < SUNRISE_ALTITUDE_DEG && alt >= SUNRISE_ALTITUDE_DEG) {
      return binarySearchSolarCrossing(tMs - stepMs, tMs, lat, lon, true);
    }
    prevAlt = alt;
  }
  return null;
}

function findSettingAfter(
  startUtcMs: number,
  maxHours: number,
  lat: number,
  lon: number
): number | null {
  const stepMs = 3_600_000;
  let prevAlt = getSolarAltitudeDeg(new Date(startUtcMs), lat, lon);
  for (let h = 1; h <= maxHours; h++) {
    const tMs = startUtcMs + h * stepMs;
    const alt = getSolarAltitudeDeg(new Date(tMs), lat, lon);
    if (prevAlt >= SUNRISE_ALTITUDE_DEG && alt < SUNRISE_ALTITUDE_DEG) {
      return binarySearchSolarCrossing(tMs - stepMs, tMs, lat, lon, false);
    }
    prevAlt = alt;
  }
  return null;
}

/**
 * Solves exact Sunrise, Sunset, and Next Day Sunrise using solar altitude = -0.8333 deg
 * via hourly bracketing + 18-step binary search (< 2s precision worldwide, with polar fallback).
 */
export function solveSunriseSunset(
  localDateStr: string,
  tzOffset: string,
  lat: number,
  lon: number
): SunTimesResult {
  const midnightUtcMs = localDateTimeToUtc(localDateStr, '00:00:00', tzOffset).getTime();
  const nextMidnightUtcMs = midnightUtcMs + MS_PER_DAY;

  let isPolarFallback = false;

  let sunriseMs = findRisingInCivilDay(midnightUtcMs, lat, lon);
  if (sunriseMs === null) {
    isPolarFallback = true;
    sunriseMs = midnightUtcMs + 6 * 3_600_000;
  }

  let sunsetMs = findSettingAfter(sunriseMs, 22, lat, lon);
  if (sunsetMs === null || sunsetMs <= sunriseMs) {
    isPolarFallback = true;
    sunsetMs = midnightUtcMs + 18 * 3_600_000;
  }

  let nextSunriseMs = findRisingInCivilDay(nextMidnightUtcMs, lat, lon);
  if (nextSunriseMs === null || nextSunriseMs <= sunsetMs) {
    isPolarFallback = true;
    nextSunriseMs = nextMidnightUtcMs + 6 * 3_600_000;
  }

  return {
    sunriseUtc: new Date(sunriseMs),
    sunsetUtc: new Date(sunsetMs),
    nextSunriseUtc: new Date(nextSunriseMs),
    sunriseLabel: formatLocalTime12h(sunriseMs, tzOffset),
    sunsetLabel: formatLocalTime12h(sunsetMs, tzOffset),
    nextSunriseLabel: formatLocalTime12h(nextSunriseMs, tzOffset, localDateStr),
    dayLengthMinutes: Math.round((sunsetMs - sunriseMs) / 60_000),
    isPolarFallback,
  };
}

function getSiderealSunLon(utcMs: number, ayanamsa: AyanamsaType): number {
  const time = Astronomy.MakeTime(clampEphemerisDate(new Date(utcMs)));
  const trop = normalize360(Astronomy.SunPosition(time).elon);
  return normalize360(trop - getAyanamsa(time, ayanamsa));
}

function getSiderealMoonLon(utcMs: number, ayanamsa: AyanamsaType): number {
  const time = Astronomy.MakeTime(clampEphemerisDate(new Date(utcMs)));
  const trop = normalize360(Astronomy.EclipticGeoMoon(time).lon);
  return normalize360(trop - getAyanamsa(time, ayanamsa));
}

/**
 * Exact Tamil Solar Month (Chithirai..Panguni) & Day Number via binary-searched Sidereal Sun Sankranti.
 * Rule: If Sankranti <= local sunset of that civil day, that civil day is Day 1; otherwise next civil day is Day 1.
 */
export function computeTamilSolarDate(
  localDateStr: string,
  sunsetUtc: Date,
  tzOffset: string,
  lat: number,
  lon: number,
  ayanamsa: AyanamsaType
): TamilSolarDateInfo {
  const sunsetMs = sunsetUtc.getTime();
  const sunAtSunset = getSiderealSunLon(sunsetMs, ayanamsa);
  const monthIndex = (Math.floor(sunAtSunset / 30) % 12) as RasiIndex;
  const targetLon = monthIndex * 30;
  const degInRasi = sunAtSunset - targetLon;

  // Estimate Sankranti timestamp backwards using mean solar daily motion (~0.9856 deg/day)
  const approxSankrantiMs = sunsetMs - (degInRasi / 0.985647) * MS_PER_DAY;
  let lowMs = approxSankrantiMs - 2.5 * MS_PER_DAY;
  let highMs = Math.min(sunsetMs, approxSankrantiMs + 2.5 * MS_PER_DAY);

  // Ensure proper bracket: angularDiffSigned(sun(low), targetLon) < 0 and >= 0 at high
  while (angularDiffSigned(getSiderealSunLon(lowMs, ayanamsa), targetLon) >= 0) {
    lowMs -= 2 * MS_PER_DAY;
  }
  if (angularDiffSigned(getSiderealSunLon(highMs, ayanamsa), targetLon) < 0) {
    highMs = sunsetMs;
  }

  for (let i = 0; i < 24; i++) {
    const mid = (lowMs + highMs) * 0.5;
    const diff = angularDiffSigned(getSiderealSunLon(mid, ayanamsa), targetLon);
    if (diff < 0) {
      lowMs = mid;
    } else {
      highMs = mid;
    }
  }
  const sankrantiMs = (lowMs + highMs) * 0.5;
  const sankrantiLocalDate = utcToLocalParts(new Date(sankrantiMs), tzOffset).dateStr;

  // Solve local sunset on the Sankranti civil day to apply the Tamil sunset cutoff rule
  const sankrantiDaySunset =
    sankrantiLocalDate === localDateStr
      ? sunsetUtc
      : solveSunriseSunset(sankrantiLocalDate, tzOffset, lat, lon).sunsetUtc;

  const day1DateStr =
    sankrantiMs <= sankrantiDaySunset.getTime()
      ? sankrantiLocalDate
      : addDaysToDateStr(sankrantiLocalDate, 1);

  const dayNumber = Math.max(1, diffCalendarDays(localDateStr, day1DateStr) + 1);
  const meta = TAMIL_SOLAR_MONTHS[monthIndex];

  return {
    monthIndex,
    monthNameEn: meta.en,
    monthNameTa: meta.ta,
    dayNumber,
    sankrantiUtc: new Date(sankrantiMs),
  };
}

export function getTithiDisplay(tithiIndex: number): {
  nameEn: string;
  nameTa: string;
  pakshaEn: string;
  pakshaTa: string;
} {
  const idx = ((tithiIndex % 30) + 30) % 30;
  const isShukla = idx < 15;
  const pakshaEn = isShukla ? 'Shukla Paksha' : 'Krishna Paksha';
  const pakshaTa = isShukla ? 'வளர்பிறை' : 'தேய்பிறை';
  if (idx === 14) {
    return { nameEn: 'Pournami', nameTa: 'பௌர்ணமி', pakshaEn, pakshaTa };
  }
  if (idx === 29) {
    return { nameEn: 'Amavasai', nameTa: 'அமாவாசை', pakshaEn, pakshaTa };
  }
  const base = TITHI_BASE_NAMES[idx % 15];
  return {
    nameEn: `${isShukla ? 'Shukla' : 'Krishna'} ${base.en}`,
    nameTa: `${pakshaTa} ${base.ta}`,
    pakshaEn,
    pakshaTa,
  };
}

export function getKaranaDisplay(karanaSlot: number): BilingualName {
  const slot = ((karanaSlot % 60) + 60) % 60;
  if (slot === 0) return { en: 'Kimstughna', ta: 'கிம்ஸ்துக்னம்' };
  if (slot === 57) return { en: 'Shakuni', ta: 'சகுனி' };
  if (slot === 58) return { en: 'Chatushpada', ta: 'சதுஷ்பாதம்' };
  if (slot === 59) return { en: 'Naga', ta: 'நாகவம்' };
  return CHARA_KARANAS[(slot - 1) % 7];
}

function getTithiIndexAt(utcMs: number, ayanamsa: AyanamsaType): number {
  const sun = getSiderealSunLon(utcMs, ayanamsa);
  const moon = getSiderealMoonLon(utcMs, ayanamsa);
  return Math.floor(normalize360(moon - sun) / 12) % 30;
}

function getNakshatraIndexAt(utcMs: number, ayanamsa: AyanamsaType): number {
  const moon = getSiderealMoonLon(utcMs, ayanamsa);
  return Math.floor(moon / NAKSHATRA_SPAN_DEG) % 27;
}

function getYogaIndexAt(utcMs: number, ayanamsa: AyanamsaType): number {
  const sun = getSiderealSunLon(utcMs, ayanamsa);
  const moon = getSiderealMoonLon(utcMs, ayanamsa);
  return Math.floor(normalize360(sun + moon) / NAKSHATRA_SPAN_DEG) % 27;
}

function getKaranaSlotAt(utcMs: number, ayanamsa: AyanamsaType): number {
  const sun = getSiderealSunLon(utcMs, ayanamsa);
  const moon = getSiderealMoonLon(utcMs, ayanamsa);
  return Math.floor(normalize360(moon - sun) / 6) % 60;
}

function findLimbEndMs(
  startMs: number,
  startIndex: number,
  maxHours: number,
  stepHours: number,
  indexFn: (ms: number) => number
): number {
  const stepMs = stepHours * 3_600_000;
  let prevMs = startMs;
  const maxSteps = Math.ceil(maxHours / stepHours);

  for (let i = 1; i <= maxSteps; i++) {
    const curMs = startMs + i * stepMs;
    if (indexFn(curMs) !== startIndex) {
      // 18-step binary search in [prevMs, curMs]
      let lo = prevMs;
      let hi = curMs;
      for (let b = 0; b < 18; b++) {
        const mid = (lo + hi) * 0.5;
        if (indexFn(mid) === startIndex) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      return (lo + hi) * 0.5;
    }
    prevMs = curMs;
  }
  return startMs + maxHours * 3_600_000;
}

/**
 * Returns all Nakshatra indices (0..26) whose span overlaps a given Rasi (0..11).
 */
export function getNakshatrasForRasi(rasi: RasiIndex): number[] {
  const rasiStart = rasi * 30;
  const rasiEnd = rasiStart + 30;
  const result: number[] = [];
  for (let i = 0; i < 27; i++) {
    const nakStart = i * NAKSHATRA_SPAN_DEG;
    const nakEnd = (i + 1) * NAKSHATRA_SPAN_DEG;
    // Overlap strictly greater than floating-point epsilon
    if (nakEnd > rasiStart + 1e-6 && nakStart < rasiEnd - 1e-6) {
      result.push(i);
    }
  }
  return result;
}

function detectVratamTags(
  sunriseMs: number,
  sunsetMs: number,
  ayanamsa: AyanamsaType
): VratamTag[] {
  const middayMs = (sunriseMs + sunsetMs) * 0.5;
  const pradoshaBefore = sunsetMs - 45 * 60_000;
  const pradoshaAfter = sunsetMs + 45 * 60_000;
  const evening2h = sunsetMs + 120 * 60_000;
  const night4h = sunsetMs + 240 * 60_000;

  const tSunrise = getTithiIndexAt(sunriseMs, ayanamsa);
  const tMidday = getTithiIndexAt(middayMs, ayanamsa);
  const tSunset = getTithiIndexAt(sunsetMs, ayanamsa);
  const tPradoshaBefore = getTithiIndexAt(pradoshaBefore, ayanamsa);
  const tPradoshaAfter = getTithiIndexAt(pradoshaAfter, ayanamsa);
  const tEvening2h = getTithiIndexAt(evening2h, ayanamsa);
  const tNight4h = getTithiIndexAt(night4h, ayanamsa);

  const tags: VratamTag[] = [];
  const dayTithis = [tSunrise, tMidday, tSunset];

  if (dayTithis.includes(29)) {
    tags.push({ id: 'AMAVASAI', labelEn: 'Amavasai', labelTa: 'அமாவாசை' });
  }
  if (dayTithis.includes(14)) {
    tags.push({ id: 'POURNAMI', labelEn: 'Pournami', labelTa: 'பௌர்ணமி' });
  }
  if (tSunrise === 10 || tSunrise === 25 || tMidday === 10 || tMidday === 25) {
    tags.push({ id: 'EKADASHI', labelEn: 'Ekadashi', labelTa: 'ஏகாதசி' });
  }
  if ([tPradoshaBefore, tSunset, tPradoshaAfter].some((t) => t === 12 || t === 27)) {
    tags.push({ id: 'PRADOSHAM', labelEn: 'Pradosham', labelTa: 'பிரதோஷம்' });
  }
  if ([tSunset, tEvening2h, tNight4h].includes(18)) {
    tags.push({
      id: 'SANKATAHARA_CHATURTHI',
      labelEn: 'Sankatahara Chaturthi',
      labelTa: 'சங்கடஹர சதுர்த்தி',
    });
  }

  return tags;
}

function buildDailyTimings(
  localDateStr: string,
  weekdayIndex: number,
  tzOffset: string,
  sunTimes: SunTimesResult
): PanchangamTimingSlot[] {
  const sunriseMs = sunTimes.sunriseUtc.getTime();
  const sunsetMs = sunTimes.sunsetUtc.getTime();
  const nextSunriseMs = sunTimes.nextSunriseUtc.getTime();
  const dayOctMs = (sunsetMs - sunriseMs) / 8;
  const nightOctMs = (nextSunriseMs - sunsetMs) / 8;

  const midnightUtcMs = localDateTimeToUtc(localDateStr, '00:00:00', tzOffset).getTime();
  const nalla = NALLA_NERAM_TABLE[weekdayIndex];
  const nallaAmStart = midnightUtcMs + nalla.amStartMin * 60_000;
  const nallaAmEnd = midnightUtcMs + nalla.amEndMin * 60_000;
  const nallaPmStart = midnightUtcMs + nalla.pmStartMin * 60_000;
  const nallaPmEnd = midnightUtcMs + nalla.pmEndMin * 60_000;

  const gowriDayIdx = GOWRI_DAY_OCTANTS[weekdayIndex];
  const gowriAmStart = sunriseMs + gowriDayIdx * dayOctMs;
  const gowriAmEnd = gowriAmStart + dayOctMs;

  const gowriNightIdx = GOWRI_NIGHT_OCTANTS[weekdayIndex];
  const gowriPmStart = sunsetMs + gowriNightIdx * nightOctMs;
  const gowriPmEnd = gowriPmStart + nightOctMs;

  const rahuIdx = RAHU_KALAM_OCTANTS[weekdayIndex];
  const rahuStart = sunriseMs + rahuIdx * dayOctMs;
  const rahuEnd = rahuStart + dayOctMs;

  const yamaIdx = YAMAGANDAM_OCTANTS[weekdayIndex];
  const yamaStart = sunriseMs + yamaIdx * dayOctMs;
  const yamaEnd = yamaStart + dayOctMs;

  const kuligaiIdx = KULIGAI_OCTANTS[weekdayIndex];
  const kuligaiStart = sunriseMs + kuligaiIdx * dayOctMs;
  const kuligaiEnd = kuligaiStart + dayOctMs;

  const fmtRange = (s: number, e: number) =>
    `${formatLocalTime12h(s, tzOffset)} – ${formatLocalTime12h(e, tzOffset)}`;

  return [
    {
      id: 'nalla_neram',
      labelEn: 'Nalla Neram',
      labelTa: 'நல்ல நேரம்',
      subLabelEn: 'Auspicious Morning & Evening',
      subLabelTa: 'காலை & மாலை சுப நேரம்',
      category: 'auspicious',
      startMs: nallaAmStart,
      endMs: nallaAmEnd,
      windowLabel: fmtRange(nallaAmStart, nallaAmEnd),
      secondaryWindowLabel: fmtRange(nallaPmStart, nallaPmEnd),
    },
    {
      id: 'gowri_nalla_neram',
      labelEn: 'Gowri Nalla Neram',
      labelTa: 'கௌரி நல்ல நேரம்',
      subLabelEn: 'Dynamic Astronomical Octants',
      subLabelTa: 'சூரிய உதய அஷ்டமப் பிரிவு',
      category: 'auspicious',
      startMs: gowriAmStart,
      endMs: gowriAmEnd,
      windowLabel: fmtRange(gowriAmStart, gowriAmEnd),
      secondaryWindowLabel: fmtRange(gowriPmStart, gowriPmEnd),
    },
    {
      id: 'kuligai',
      labelEn: 'Kuligai (Gulikai)',
      labelTa: 'குளிகை',
      subLabelEn: 'Neutral • Actions Repeat',
      subLabelTa: 'மத்திமம் • தொடரும் செயல்கள்',
      category: 'neutral_repeat',
      startMs: kuligaiStart,
      endMs: kuligaiEnd,
      windowLabel: fmtRange(kuligaiStart, kuligaiEnd),
    },
    {
      id: 'rahu_kalam',
      labelEn: 'Rahu Kalam',
      labelTa: 'ராகு காலம்',
      subLabelEn: 'Inauspicious • Avoid New Starts',
      subLabelTa: 'அசுபம் • புதிய தொடக்கம் தவிர்க்க',
      category: 'inauspicious',
      startMs: rahuStart,
      endMs: rahuEnd,
      windowLabel: fmtRange(rahuStart, rahuEnd),
    },
    {
      id: 'yamagandam',
      labelEn: 'Yamagandam',
      labelTa: 'எமகண்டம்',
      subLabelEn: 'Inauspicious • Avoid Travel / Starts',
      subLabelTa: 'அசுபம் • சுப காரியம் தவிர்க்க',
      category: 'inauspicious',
      startMs: yamaStart,
      endMs: yamaEnd,
      windowLabel: fmtRange(yamaStart, yamaEnd),
    },
  ];
}

function buildPlanetaryHoras(
  localDateStr: string,
  weekdayIndex: number,
  tzOffset: string,
  sunTimes: SunTimesResult
): HoraSlot[] {
  const weekdayLord = WEEKDAY_LIST[weekdayIndex].lord;
  const startChaldeanIdx = CHALDEAN_HORA_ORDER.indexOf(weekdayLord);
  const sunriseMs = sunTimes.sunriseUtc.getTime();
  const sunsetMs = sunTimes.sunsetUtc.getTime();
  const nextSunriseMs = sunTimes.nextSunriseUtc.getTime();

  const dayHoraDuration = (sunsetMs - sunriseMs) / 12;
  const nightHoraDuration = (nextSunriseMs - sunsetMs) / 12;

  const horas: HoraSlot[] = [];

  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const halfIdx = isDay ? i : i - 12;
    const startMs = isDay
      ? sunriseMs + halfIdx * dayHoraDuration
      : sunsetMs + halfIdx * nightHoraDuration;
    const endMs = isDay
      ? sunriseMs + (halfIdx + 1) * dayHoraDuration
      : sunsetMs + (halfIdx + 1) * nightHoraDuration;
    const lord = CHALDEAN_HORA_ORDER[(startChaldeanIdx + i) % 7];
    const quality = HORA_QUALITY[lord];
    const startLabel = formatLocalTime12h(startMs, tzOffset, localDateStr);
    const endLabel = formatLocalTime12h(endMs, tzOffset, localDateStr);

    horas.push({
      index: i,
      isDay,
      horaNumberInHalf: halfIdx + 1,
      lord,
      startMs,
      endMs,
      startLabel,
      endLabel,
      windowLabel: `${startLabel} – ${endLabel}`,
      qualityCategory: quality.category,
      qualityEn: quality.en,
      qualityTa: quality.ta,
    });
  }

  return horas;
}

/**
 * Lightweight live ticker helper — computes the currently active Hora slot and elapsed %
 * strictly from an existing PanchangamSnapshot with zero ephemeris recalculation.
 */
export function refreshActiveHora(
  snapshot: PanchangamSnapshot,
  nowMs: number = Date.now()
): ActiveHoraStatus {
  const matched = snapshot.horas.find((h) => nowMs >= h.startMs && nowMs < h.endMs);
  if (matched) {
    const duration = Math.max(1, matched.endMs - matched.startMs);
    const elapsedPercent = Math.max(
      0,
      Math.min(100, ((nowMs - matched.startMs) / duration) * 100)
    );
    const remainingMinutes = Math.max(0, Math.ceil((matched.endMs - nowMs) / 60_000));
    return {
      slot: matched,
      elapsedPercent,
      remainingMinutes,
      isLiveWindow: true,
    };
  }

  // Outside this date's Sunrise–NextSunrise window (e.g. browsing a past/future date): show 1st Hora of that day
  const fallback = snapshot.horas[0];
  return {
    slot: fallback,
    elapsedPercent: 0,
    remainingMinutes: Math.max(0, Math.round((fallback.endMs - fallback.startMs) / 60_000)),
    isLiveWindow: false,
  };
}

function computeChandrashtama(
  localDateStr: string,
  tzOffset: string,
  sunTimes: SunTimesResult,
  ayanamsa: AyanamsaType
): ChandrashtamaInfo {
  const sunriseMs = sunTimes.sunriseUtc.getTime();
  const nextSunriseMs = sunTimes.nextSunriseUtc.getTime();

  const moonSunriseLon = getSiderealMoonLon(sunriseMs, ayanamsa);
  const transitMoonRasi = (Math.floor(moonSunriseLon / 30) % 12) as RasiIndex;
  const transitMoonNakshatraIndex = Math.floor(moonSunriseLon / NAKSHATRA_SPAN_DEG) % 27;
  const transitMoonPada =
    (Math.floor((moonSunriseLon % NAKSHATRA_SPAN_DEG) / (NAKSHATRA_SPAN_DEG / 4)) % 4) + 1;

  // 8th-house transit: if transit Moon is in T, affected natal Moon Rasi is (T + 5) % 12
  const affectedRasi = ((transitMoonRasi + 5) % 12) as RasiIndex;
  const affectedNakshatraIndices = getNakshatrasForRasi(affectedRasi);

  const moonNextSunriseLon = getSiderealMoonLon(nextSunriseMs, ayanamsa);
  const nextRasi = (Math.floor(moonNextSunriseLon / 30) % 12) as RasiIndex;

  if (nextRasi !== transitMoonRasi) {
    // Binary search exact Moon Rasi transition between sunrise and next sunrise
    let lo = sunriseMs;
    let hi = nextSunriseMs;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) * 0.5;
      const midRasi = (Math.floor(getSiderealMoonLon(mid, ayanamsa) / 30) % 12) as RasiIndex;
      if (midRasi === transitMoonRasi) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const transitionUtcMs = (lo + hi) * 0.5;
    const secondaryTransitRasi = nextRasi;
    const secondaryAffectedRasi = ((secondaryTransitRasi + 5) % 12) as RasiIndex;
    return {
      transitMoonRasi,
      transitMoonNakshatraIndex,
      transitMoonPada,
      affectedRasi,
      affectedNakshatraIndices,
      hasTransition: true,
      transitionUtcMs,
      transitionLabel: formatLocalTime12h(transitionUtcMs, tzOffset, localDateStr),
      secondaryTransitRasi,
      secondaryAffectedRasi,
      secondaryAffectedNakshatraIndices: getNakshatrasForRasi(secondaryAffectedRasi),
    };
  }

  return {
    transitMoonRasi,
    transitMoonNakshatraIndex,
    transitMoonPada,
    affectedRasi,
    affectedNakshatraIndices,
    hasTransition: false,
    transitionUtcMs: null,
    transitionLabel: null,
    secondaryTransitRasi: null,
    secondaryAffectedRasi: null,
    secondaryAffectedNakshatraIndices: [],
  };
}

/**
 * Scans Saved Profiles to flag any saved chart whose Natal Moon Rasi is under Chandrashtama today.
 */
export function findAffectedSavedProfiles(
  savedProfiles: SavedProfile[],
  chandrashtama: ChandrashtamaInfo,
  ayanamsa: AyanamsaType,
  nodeType: NodeType = 'true'
): AffectedSavedProfile[] {
  const affected: AffectedSavedProfile[] = [];
  for (const profile of savedProfiles) {
    const profileTzOffset = formatOffsetMinutes(profile.tz);
    const birthUtc = localDateTimeToUtc(profile.dob, profile.tob, profileTzOffset);
    const time = Astronomy.MakeTime(clampEphemerisDate(birthUtc));
    const moonTrop = getGrahaTropicalLon('moon', time, nodeType);
    const ayanVal = getAyanamsa(time, ayanamsa);
    const moonSid = normalize360(moonTrop - ayanVal);
    const natalMoonRasi = (Math.floor(moonSid / 30) % 12) as RasiIndex;

    if (natalMoonRasi === chandrashtama.affectedRasi) {
      affected.push({ profile, natalMoonRasi, phase: 'primary' });
    } else if (
      chandrashtama.secondaryAffectedRasi !== null &&
      natalMoonRasi === chandrashtama.secondaryAffectedRasi
    ) {
      affected.push({ profile, natalMoonRasi, phase: 'secondary' });
    }
  }
  return affected;
}

/**
 * Computes the complete offline Astronomical Panchangam & 24-Hour Planetary Hora snapshot
 * for any Gregorian date ("YYYY-MM-DD"), geographic location, UTC offset, and Ayanamsa.
 */
export function computePanchangamSnapshot(
  localDateStr: string,
  tzOffset: string,
  lat: number,
  lon: number,
  ayanamsa: AyanamsaType
): PanchangamSnapshot {
  const weekdayIndex = getWeekdayFromDateStr(localDateStr);
  const sunTimes = solveSunriseSunset(localDateStr, tzOffset, lat, lon);
  const sunriseMs = sunTimes.sunriseUtc.getTime();
  const sunsetMs = sunTimes.sunsetUtc.getTime();
  const nextSunriseMs = sunTimes.nextSunriseUtc.getTime();

  const tamilDate = computeTamilSolarDate(
    localDateStr,
    sunTimes.sunsetUtc,
    tzOffset,
    lat,
    lon,
    ayanamsa
  );

  // 1. Tithi at Sunrise
  const tithiIdx = getTithiIndexAt(sunriseMs, ayanamsa);
  const tithiEndMs = findLimbEndMs(sunriseMs, tithiIdx, 36, 2, (ms) =>
    getTithiIndexAt(ms, ayanamsa)
  );
  const tithiCur = getTithiDisplay(tithiIdx);
  const tithiNext = getTithiDisplay((tithiIdx + 1) % 30);
  const tithi: PanchangamLimbInfo = {
    index: tithiIdx,
    nameEn: tithiCur.nameEn,
    nameTa: tithiCur.nameTa,
    detailEn: tithiCur.pakshaEn,
    detailTa: tithiCur.pakshaTa,
    endUtcMs: tithiEndMs,
    endTimeLabel: formatLocalTime12h(tithiEndMs, tzOffset, localDateStr),
    nextNameEn: tithiNext.nameEn,
    nextNameTa: tithiNext.nameTa,
  };

  // 2. Vara (Weekday + Lord)
  const varaMeta = WEEKDAY_LIST[weekdayIndex];
  const nextVaraMeta = WEEKDAY_LIST[(weekdayIndex + 1) % 7];
  const vara: PanchangamLimbInfo = {
    index: weekdayIndex,
    nameEn: varaMeta.en,
    nameTa: varaMeta.ta,
    lord: varaMeta.lord,
    endUtcMs: nextSunriseMs,
    endTimeLabel: sunTimes.nextSunriseLabel,
    nextNameEn: nextVaraMeta.en,
    nextNameTa: nextVaraMeta.ta,
  };

  // 3. Nakshatra at Sunrise (Name, Pada 1..4, Star Lord)
  const moonSunriseLon = getSiderealMoonLon(sunriseMs, ayanamsa);
  const nakIdx = Math.floor(moonSunriseLon / NAKSHATRA_SPAN_DEG) % 27;
  const nakPada =
    (Math.floor((moonSunriseLon % NAKSHATRA_SPAN_DEG) / (NAKSHATRA_SPAN_DEG / 4)) % 4) + 1;
  const nakEndMs = findLimbEndMs(sunriseMs, nakIdx, 36, 2, (ms) =>
    getNakshatraIndexAt(ms, ayanamsa)
  );
  const nakMeta = NAKSHATRA_LIST[nakIdx];
  const nextNakMeta = NAKSHATRA_LIST[(nakIdx + 1) % 27];
  const nakshatra: PanchangamLimbInfo = {
    index: nakIdx,
    nameEn: nakMeta.nameEn,
    nameTa: nakMeta.nameTa,
    pada: nakPada,
    lord: nakMeta.lord,
    detailEn: `Pada ${nakPada}`,
    detailTa: `பாதம் ${nakPada}`,
    endUtcMs: nakEndMs,
    endTimeLabel: formatLocalTime12h(nakEndMs, tzOffset, localDateStr),
    nextNameEn: nextNakMeta.nameEn,
    nextNameTa: nextNakMeta.nameTa,
  };

  // 4. Yoga at Sunrise
  const yogaIdx = getYogaIndexAt(sunriseMs, ayanamsa);
  const yogaEndMs = findLimbEndMs(sunriseMs, yogaIdx, 36, 2, (ms) =>
    getYogaIndexAt(ms, ayanamsa)
  );
  const yogaMeta = YOGA_LIST[yogaIdx];
  const nextYogaMeta = YOGA_LIST[(yogaIdx + 1) % 27];
  const yoga: PanchangamLimbInfo = {
    index: yogaIdx,
    nameEn: yogaMeta.en,
    nameTa: yogaMeta.ta,
    endUtcMs: yogaEndMs,
    endTimeLabel: formatLocalTime12h(yogaEndMs, tzOffset, localDateStr),
    nextNameEn: nextYogaMeta.en,
    nextNameTa: nextYogaMeta.ta,
  };

  // 5. Karana at Sunrise
  const karanaSlot = getKaranaSlotAt(sunriseMs, ayanamsa);
  const karanaEndMs = findLimbEndMs(sunriseMs, karanaSlot, 24, 1, (ms) =>
    getKaranaSlotAt(ms, ayanamsa)
  );
  const karanaCur = getKaranaDisplay(karanaSlot);
  const karanaNext = getKaranaDisplay((karanaSlot + 1) % 60);
  const karana: PanchangamLimbInfo = {
    index: karanaSlot,
    nameEn: karanaCur.en,
    nameTa: karanaCur.ta,
    endUtcMs: karanaEndMs,
    endTimeLabel: formatLocalTime12h(karanaEndMs, tzOffset, localDateStr),
    nextNameEn: karanaNext.en,
    nextNameTa: karanaNext.ta,
  };

  const vratamTags = detectVratamTags(sunriseMs, sunsetMs, ayanamsa);
  const timings = buildDailyTimings(localDateStr, weekdayIndex, tzOffset, sunTimes);
  const horas = buildPlanetaryHoras(localDateStr, weekdayIndex, tzOffset, sunTimes);
  const chandrashtama = computeChandrashtama(localDateStr, tzOffset, sunTimes, ayanamsa);

  return {
    dateStr: localDateStr,
    tzOffset,
    lat,
    lon,
    ayanamsa,
    weekdayIndex,
    sunTimes,
    tamilDate,
    tithi,
    vara,
    nakshatra,
    yoga,
    karana,
    vratamTags,
    timings,
    horas,
    chandrashtama,
  };
}

export function getRasiLabelByIndex(rasi: RasiIndex, lang: 'en' | 'ta'): string {
  return lang === 'ta' ? RASI_LIST[rasi].nameTa : RASI_LIST[rasi].nameEn;
}
