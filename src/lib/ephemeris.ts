import * as Astronomy from 'astronomy-engine';
import { DASHA_SEQUENCE, NAKSHATRA_LIST, PLANET_ORDER, RASI_LIST } from '../data/astrologyData';
import type {
  AntaramNode,
  AyanamsaType,
  BhuktiNode,
  ChartData,
  DashaLordId,
  DignityType,
  DmsAngle,
  Language,
  MahadashaNode,
  MajorTransitCardData,
  MajorTransitPlanetId,
  MajorTransitsResult,
  NodeType,
  PlanetId,
  PlanetPosition,
  PranaNode,
  RasiIndex,
  SaniStatusKey,
  SookshmaNode,
  TransitOverlayItem,
  VargaChartId,
  VimshottariResult,
} from '../types/astrology';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
export const DAYS_PER_YEAR = 365.2425;
export const MS_PER_DAY = 86_400_000;
export const MIN_EPHEMERIS_YEAR = 100;
export const MAX_EPHEMERIS_YEAR = 9999;
const NAKSHATRA_SPAN_DEG = 360 / 27; // 13.3333333333... deg

/**
 * Clamps any Date into the safe astronomical ephemeris range [MIN_EPHEMERIS_YEAR, MAX_EPHEMERIS_YEAR]
 * and replaces Invalid Date with the current UTC instant so astronomy-engine's light-travel solver
 * can never throw on extreme/malformed dates (e.g. year 275760 from 6-digit date input).
 */
export function clampEphemerisDate(date: Date): Date {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return new Date();
  }
  const year = date.getUTCFullYear();
  if (year >= MIN_EPHEMERIS_YEAR && year <= MAX_EPHEMERIS_YEAR) {
    return date;
  }
  const clampedYear = Math.max(MIN_EPHEMERIS_YEAR, Math.min(MAX_EPHEMERIS_YEAR, year));
  const safe = new Date(date.getTime());
  safe.setUTCFullYear(clampedYear);
  return Number.isNaN(safe.getTime()) ? new Date() : safe;
}

export function normalize360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function angularDiffSigned(lon2: number, lon1: number): number {
  return (((lon2 - lon1 + 540) % 360) + 360) % 360 - 180;
}

export function degToDms(deg: number): DmsAngle {
  const positive = Math.max(0, deg);
  let totalSec = Math.round(positive * 3600);
  const degrees = Math.floor(totalSec / 3600);
  totalSec -= degrees * 3600;
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec - minutes * 60;
  return { degrees, minutes, seconds };
}

export function formatDms(deg: number, includeSeconds = true): string {
  const { degrees, minutes, seconds } = degToDms(deg);
  const dd = String(degrees).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  if (!includeSeconds) {
    return `${dd}° ${mm}'`;
  }
  const ss = String(seconds).padStart(2, '0');
  return `${dd}° ${mm}' ${ss}"`;
}

/**
 * Julian centuries in Terrestrial Time since J2000.0:
 * T = (JD_TT - 2451545.0) / 36525.0
 * In astronomy-engine, AstroTime.tt is TT days since J2000.0.
 */
export function getJulianCenturiesTT(time: Astronomy.AstroTime): number {
  return time.tt / 36525.0;
}

/**
 * Ayanamsa offset in degrees to subtract from Tropical of Date longitude.
 * - Thirukanidha (Lahiri / Chitrapaksha): 23.857092 + (T * 100 * 50.290966) / 3600
 * - KP (Krishnamurti): 23.729167 + (T * 100 * 50.2388475) / 3600
 * - BV Raman: 22.460148 + (T * 100 * 50.29) / 3600
 */
export function getAyanamsa(time: Astronomy.AstroTime, type: AyanamsaType): number {
  const T = getJulianCenturiesTT(time);
  switch (type) {
    case 'thirukanidha':
      return 23.857092 + (T * 100 * 50.290966) / 3600;
    case 'kp':
      return 23.729167 + (T * 100 * 50.2388475) / 3600;
    case 'raman':
      return 22.460148 + (T * 100 * 50.29) / 3600;
  }
}

/**
 * Mean Rahu (Lunar Ascending Node, Tropical of Date) - Jean Meeus Ch. 47
 */
export function getMeanRahuTropical(T: number): number {
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const omega =
    125.0445479 -
    1934.1362891 * T +
    0.0020754 * T2 +
    T3 / 467441.0 -
    T4 / 60616000.0;
  return normalize360(omega);
}

/**
 * True Rahu (Lunar Ascending Node, Tropical of Date) - Jean Meeus Ch. 47 / Delaunay
 */
export function getTrueRahuTropical(T: number): number {
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  const omega = getMeanRahuTropical(T);

  // Delaunay arguments in degrees (Jean Meeus, Astronomical Algorithms Ch. 47)
  const D =
    297.8501921 +
    445267.1114034 * T -
    0.0018819 * T2 +
    T3 / 545868.0 -
    T4 / 113065000.0;
  const M =
    357.5291092 +
    35999.0502909 * T -
    0.0001536 * T2 +
    T3 / 24490000.0;
  const Mprime =
    134.9633964 +
    477198.8675055 * T +
    0.0087414 * T2 +
    T3 / 69699.0 -
    T4 / 14712000.0;
  const F =
    93.272095 +
    483202.0175233 * T -
    0.0036539 * T2 -
    T3 / 3526000.0 +
    T4 / 863310000.0;

  const trueOmega =
    omega -
    1.4979 * Math.sin(2 * (D - F) * DEG2RAD) -
    0.15 * Math.sin(M * DEG2RAD) -
    0.1226 * Math.sin(2 * D * DEG2RAD) +
    0.1176 * Math.sin(2 * F * DEG2RAD) -
    0.0801 * Math.sin(2 * (Mprime - F) * DEG2RAD);

  return normalize360(trueOmega);
}

export function getRahuTropical(time: Astronomy.AstroTime, nodeType: NodeType): number {
  const T = getJulianCenturiesTT(time);
  return nodeType === 'true' ? getTrueRahuTropical(T) : getMeanRahuTropical(T);
}

const PLANET_TO_BODY: Record<'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn', Astronomy.Body> = {
  mercury: Astronomy.Body.Mercury,
  venus: Astronomy.Body.Venus,
  mars: Astronomy.Body.Mars,
  jupiter: Astronomy.Body.Jupiter,
  saturn: Astronomy.Body.Saturn,
};

/**
 * Computes geocentric apparent tropical ecliptic longitude of date for any of the 9 Grahas.
 * - Sun: Astronomy.SunPosition(time).elon
 * - Moon: Astronomy.EclipticGeoMoon(time).lon
 * - Mars/Mercury/Jupiter/Venus/Saturn: GeoVector -> Rotation_EQJ_ECT -> RotateVector -> SphereFromVector.lon
 * - Rahu/Ketu: Jean Meeus Ch. 47 True/Mean formulas
 */
export function getGrahaTropicalLon(
  planetId: Exclude<PlanetId, 'lagna'>,
  time: Astronomy.AstroTime,
  nodeType: NodeType,
  cachedRotEqjEct?: Astronomy.RotationMatrix
): number {
  switch (planetId) {
    case 'sun':
      return normalize360(Astronomy.SunPosition(time).elon);
    case 'moon':
      return normalize360(Astronomy.EclipticGeoMoon(time).lon);
    case 'rahu':
      return getRahuTropical(time, nodeType);
    case 'ketu':
      return normalize360(getRahuTropical(time, nodeType) + 180);
    case 'mercury':
    case 'venus':
    case 'mars':
    case 'jupiter':
    case 'saturn': {
      const body = PLANET_TO_BODY[planetId];
      const geoVec = Astronomy.GeoVector(body, time, true);
      const rot = cachedRotEqjEct ?? Astronomy.Rotation_EQJ_ECT(time);
      const eclVec = Astronomy.RotateVector(rot, geoVec);
      return normalize360(Astronomy.SphereFromVector(eclVec).lon);
    }
  }
}

/**
 * Quadrant-safe Tropical Ascendant (Lagna) formula:
 * RAMC = (GAST * 15 + lonDeg) mod 360
 * eps = True Obliquity of Ecliptic
 * Asc = atan2(cos(RAMC), -(sin(RAMC)*cos(eps) + tan(lat)*sin(eps)))
 */
export function getTropicalAscendant(
  time: Astronomy.AstroTime,
  latDeg: number,
  lonDeg: number
): number {
  const gastHours = Astronomy.SiderealTime(time);
  const ramcDeg = normalize360(gastHours * 15.0 + lonDeg);
  const ramcRad = ramcDeg * DEG2RAD;
  const epsDeg = Astronomy.e_tilt(time).tobl;
  const epsRad = epsDeg * DEG2RAD;
  // Clamp extreme polar latitudes slightly below +-66.5 deg to avoid singular ecliptic-horizon tangency
  const safeLat = Math.max(-66.0, Math.min(66.0, latDeg));
  const latRad = safeLat * DEG2RAD;

  const y = Math.cos(ramcRad);
  const x = -(Math.sin(ramcRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad));
  return normalize360(Math.atan2(y, x) * RAD2DEG);
}

export function getSiderealRasi(tropicalLon: number, ayanamsaDeg: number): RasiIndex {
  const sidereal = normalize360(tropicalLon - ayanamsaDeg);
  return (Math.floor(sidereal / 30) % 12) as RasiIndex;
}

/**
 * Retrograde detection: compares geocentric tropical longitude at t and t + 1 hour.
 * Sun & Moon are never retrograde; Mean Rahu/Ketu are always retrograde; True Rahu/Ketu checked dynamically.
 */
export function isPlanetRetrograde(
  planetId: PlanetId,
  time: Astronomy.AstroTime,
  nodeType: NodeType,
  tropicalLonNow?: number
): boolean {
  if (planetId === 'lagna' || planetId === 'sun' || planetId === 'moon') {
    return false;
  }
  if ((planetId === 'rahu' || planetId === 'ketu') && nodeType === 'mean') {
    return true;
  }
  const lon1 = tropicalLonNow ?? getGrahaTropicalLon(planetId, time, nodeType);
  const timePlus1h = time.AddDays(1 / 24);
  const lon2 = getGrahaTropicalLon(planetId, timePlus1h, nodeType);
  return angularDiffSigned(lon2, lon1) < 0;
}

/**
 * Classical Parashari Natural Relationships (Naisargika Maitri) keyed by Graha.
 */
const NATURAL_RELATIONS: Record<
  DashaLordId,
  { friends: DashaLordId[]; neutrals: DashaLordId[]; enemies: DashaLordId[] }
> = {
  sun: {
    friends: ['moon', 'mars', 'jupiter'],
    neutrals: ['mercury'],
    enemies: ['venus', 'saturn'],
  },
  moon: {
    friends: ['sun', 'mercury'],
    neutrals: ['mars', 'jupiter', 'venus', 'saturn'],
    enemies: [],
  },
  mars: {
    friends: ['sun', 'moon', 'jupiter'],
    neutrals: ['venus', 'saturn'],
    enemies: ['mercury'],
  },
  mercury: {
    friends: ['sun', 'venus'],
    neutrals: ['mars', 'jupiter', 'saturn'],
    enemies: ['moon'],
  },
  jupiter: {
    friends: ['sun', 'moon', 'mars'],
    neutrals: ['saturn'],
    enemies: ['mercury', 'venus'],
  },
  venus: {
    friends: ['mercury', 'saturn'],
    neutrals: ['mars', 'jupiter'],
    enemies: ['sun', 'moon'],
  },
  saturn: {
    friends: ['mercury', 'venus'],
    neutrals: ['jupiter'],
    enemies: ['sun', 'moon', 'mars'],
  },
  rahu: {
    friends: ['mercury', 'venus', 'saturn'],
    neutrals: ['jupiter'],
    enemies: ['sun', 'moon', 'mars'],
  },
  ketu: {
    friends: ['mars', 'jupiter', 'venus'],
    neutrals: ['mercury', 'saturn'],
    enemies: ['sun', 'moon'],
  },
};

function getNaturalRelationshipDignity(planetId: DashaLordId, rasi: RasiIndex): DignityType {
  const signLord = RASI_LIST[rasi].lord;
  const rel = NATURAL_RELATIONS[planetId];
  if (rel.friends.includes(signLord)) return 'friendly';
  if (rel.enemies.includes(signLord)) return 'enemy';
  return 'neutral';
}

/**
 * Full 7-Tier Classical Parashari Planetary Dignity (with exact Moolatrikona degree bounds).
 * Returns 'none' only for Ascendant (lagna).
 * All 9 Grahas return one of:
 *   exalted | moolatrikona | own | friendly | neutral | enemy | debilitated
 */
export function getPlanetaryDignity(
  planetId: PlanetId,
  rasi: RasiIndex,
  degreeInRasi = 15
): DignityType {
  if (planetId === 'lagna') {
    return 'none';
  }

  switch (planetId) {
    case 'sun':
      if (rasi === 0) return 'exalted';
      if (rasi === 6) return 'debilitated';
      if (rasi === 4) return degreeInRasi < 20 ? 'moolatrikona' : 'own';
      return getNaturalRelationshipDignity('sun', rasi);

    case 'moon':
      if (rasi === 1) return degreeInRasi < 3 ? 'exalted' : 'moolatrikona';
      if (rasi === 3) return 'own';
      if (rasi === 7) return 'debilitated';
      return getNaturalRelationshipDignity('moon', rasi);

    case 'mars':
      if (rasi === 9) return 'exalted';
      if (rasi === 3) return 'debilitated';
      if (rasi === 0) return degreeInRasi < 12 ? 'moolatrikona' : 'own';
      if (rasi === 7) return 'own';
      return getNaturalRelationshipDignity('mars', rasi);

    case 'mercury':
      if (rasi === 5) {
        if (degreeInRasi < 15) return 'exalted';
        if (degreeInRasi < 20) return 'moolatrikona';
        return 'own';
      }
      if (rasi === 2) return 'own';
      if (rasi === 11) return 'debilitated';
      return getNaturalRelationshipDignity('mercury', rasi);

    case 'jupiter':
      if (rasi === 3) return 'exalted';
      if (rasi === 9) return 'debilitated';
      if (rasi === 8) return degreeInRasi < 10 ? 'moolatrikona' : 'own';
      if (rasi === 11) return 'own';
      return getNaturalRelationshipDignity('jupiter', rasi);

    case 'venus':
      if (rasi === 11) return 'exalted';
      if (rasi === 5) return 'debilitated';
      if (rasi === 6) return degreeInRasi < 15 ? 'moolatrikona' : 'own';
      if (rasi === 1) return 'own';
      return getNaturalRelationshipDignity('venus', rasi);

    case 'saturn':
      if (rasi === 6) return 'exalted';
      if (rasi === 0) return 'debilitated';
      if (rasi === 10) return degreeInRasi < 20 ? 'moolatrikona' : 'own';
      if (rasi === 9) return 'own';
      return getNaturalRelationshipDignity('saturn', rasi);

    case 'rahu':
      if (rasi === 1) return 'exalted';
      if (rasi === 7) return 'debilitated';
      if (rasi === 5) return 'moolatrikona';
      if (rasi === 10) return 'own';
      return getNaturalRelationshipDignity('rahu', rasi);

    case 'ketu':
      if (rasi === 7) return 'exalted';
      if (rasi === 1) return 'debilitated';
      if (rasi === 11) return 'moolatrikona';
      if (rasi === 8) return 'own';
      return getNaturalRelationshipDignity('ketu', rasi);
  }
}

export function getNakshatraInfo(siderealLon: number): {
  nakshatraIndex: number;
  pada: 1 | 2 | 3 | 4;
  nakshatraLord: DashaLordId;
  fractionElapsed: number;
} {
  const norm = normalize360(siderealLon);
  const rawIdx = Math.floor(norm / NAKSHATRA_SPAN_DEG);
  const nakshatraIndex = Math.min(26, Math.max(0, rawIdx));
  const degIntoNak = norm - nakshatraIndex * NAKSHATRA_SPAN_DEG;
  const fractionElapsed = degIntoNak / NAKSHATRA_SPAN_DEG;
  const padaRaw = Math.floor(fractionElapsed * 4) + 1;
  const pada = Math.min(4, Math.max(1, padaRaw)) as 1 | 2 | 3 | 4;
  const nakshatraLord = NAKSHATRA_LIST[nakshatraIndex].lord;
  return { nakshatraIndex, pada, nakshatraLord, fractionElapsed };
}

/**
 * Exact Parashari combustion (Astangata) orbs from the Sun for the 5 Tara Grahas ONLY:
 * - Mars: <= 17°
 * - Mercury: <= 14° (Direct) / <= 12° (Retrograde)
 * - Jupiter: <= 11°
 * - Venus: <= 10° (Direct) / <= 8° (Retrograde)
 * - Saturn: <= 15°
 * Never applies to Sun, Moon, Rahu, Ketu, or Lagna.
 */
export function isPlanetCombust(
  planetId: PlanetId,
  planetLon: number,
  sunLon: number,
  isRetrograde: boolean
): boolean {
  const diff = Math.abs(angularDiffSigned(planetLon, sunLon));
  switch (planetId) {
    case 'mars':
      return diff <= 17;
    case 'mercury':
      return diff <= (isRetrograde ? 12 : 14);
    case 'jupiter':
      return diff <= 11;
    case 'venus':
      return diff <= (isRetrograde ? 8 : 10);
    case 'saturn':
      return diff <= 15;
    default:
      return false;
  }
}

/**
 * Vargottama: D1 Rasi === D9 Navamsa Rasi (applies to Lagna + all 9 Grahas).
 */
export function isPlanetVargottama(siderealLon: number): boolean {
  return getDivisionalRasi(siderealLon, 'D1') === getDivisionalRasi(siderealLon, 'D9');
}

const PHYSICAL_RASI_LORDS: Array<'sun' | 'moon' | 'mars' | 'mercury' | 'jupiter' | 'venus' | 'saturn'> = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
];

/**
 * Detects Parivartana Yoga (mutual sign exchange among the 7 physical Rasi lords).
 * Planet A is in a Rasi owned by Planet B AND Planet B is in a Rasi owned by Planet A (A !== B).
 */
export function detectParivartanaYogas(
  positions: Record<PlanetId, Pick<PlanetPosition, 'id' | 'rasi'>>
): {
  partners: Partial<Record<PlanetId, PlanetId>>;
  pairs: Array<[PlanetId, PlanetId]>;
} {
  const partners: Partial<Record<PlanetId, PlanetId>> = {};
  const pairs: Array<[PlanetId, PlanetId]> = [];

  for (let i = 0; i < PHYSICAL_RASI_LORDS.length; i++) {
    const pA = PHYSICAL_RASI_LORDS[i];
    const posA = positions[pA];
    if (!posA) continue;
    const lordOfA = RASI_LIST[posA.rasi].lord;
    if (lordOfA === pA) continue;

    for (let j = i + 1; j < PHYSICAL_RASI_LORDS.length; j++) {
      const pB = PHYSICAL_RASI_LORDS[j];
      if (lordOfA !== pB) continue;
      const posB = positions[pB];
      if (!posB) continue;
      const lordOfB = RASI_LIST[posB.rasi].lord;
      if (lordOfB === pA) {
        partners[pA] = pB;
        partners[pB] = pA;
        pairs.push([pA, pB]);
      }
    }
  }

  return { partners, pairs };
}

/**
 * Full Vedic D1 Chart computation for a given UTC Date, location, Ayanamsa, and Node type.
 */
export function computeChart(
  dateUtc: Date,
  latDeg: number,
  lonDeg: number,
  ayanamsaType: AyanamsaType,
  nodeType: NodeType
): ChartData {
  const safeDateUtc = clampEphemerisDate(dateUtc);
  const safeLat = Number.isFinite(latDeg) ? Math.max(-90, Math.min(90, latDeg)) : 13.0827;
  const safeLon = Number.isFinite(lonDeg) ? Math.max(-180, Math.min(180, lonDeg)) : 80.2707;
  const time = Astronomy.MakeTime(safeDateUtc);
  const ayanamsaValue = getAyanamsa(time, ayanamsaType);
  const rotEqjEct = Astronomy.Rotation_EQJ_ECT(time);

  const positions = {} as Record<PlanetId, PlanetPosition>;
  const orderedPositions: PlanetPosition[] = [];

  for (const id of PLANET_ORDER) {
    const tropicalLon =
      id === 'lagna'
        ? getTropicalAscendant(time, safeLat, safeLon)
        : getGrahaTropicalLon(id, time, nodeType, rotEqjEct);

    const siderealLon = normalize360(tropicalLon - ayanamsaValue);
    const rasi = (Math.floor(siderealLon / 30) % 12) as RasiIndex;
    const degreeInRasi = siderealLon - rasi * 30;
    const dms = degToDms(degreeInRasi);
    const { nakshatraIndex, pada, nakshatraLord } = getNakshatraInfo(siderealLon);
    const dignity = getPlanetaryDignity(id, rasi, degreeInRasi);
    const retrograde = isPlanetRetrograde(id, time, nodeType, tropicalLon);
    const vargottama = isPlanetVargottama(siderealLon);

    const pos: PlanetPosition = {
      id,
      tropicalLon,
      siderealLon,
      rasi,
      degreeInRasi,
      dms,
      nakshatraIndex,
      pada,
      nakshatraLord,
      dignity,
      isRetrograde: retrograde,
      isCombust: false,
      isVargottama: vargottama,
      parivartanaWith: null,
    };
    positions[id] = pos;
    orderedPositions.push(pos);
  }

  // Populate exact Parashari combustion (Tara Grahas vs Sun) and Parivartana mutual exchanges
  const sunSiderealLon = positions.sun.siderealLon;
  const { partners, pairs } = detectParivartanaYogas(positions);
  for (const pos of orderedPositions) {
    pos.isCombust = isPlanetCombust(pos.id, pos.siderealLon, sunSiderealLon, pos.isRetrograde);
    pos.parivartanaWith = partners[pos.id] ?? null;
  }

  return {
    dateUtc: safeDateUtc,
    lat: safeLat,
    lon: safeLon,
    ayanamsaType,
    ayanamsaValue,
    nodeType,
    positions,
    orderedPositions,
    parivartanaPairs: pairs,
  };
}

/**
 * Vimshottari Dasha 120-year tree (Mahadasha -> Bhukti -> Antaram).
 * Driven strictly by Moon's exact sidereal longitude (13°20' per Nakshatra, 365.2425 days/year).
 */
export function computeVimshottariDasha(
  moonSiderealLon: number,
  birthDateUtc: Date,
  referenceNowUtc: Date = new Date()
): VimshottariResult {
  const { nakshatraIndex, pada, nakshatraLord, fractionElapsed } = getNakshatraInfo(moonSiderealLon);
  const startSeqIndex = nakshatraIndex % 9;
  const startingDasha = DASHA_SEQUENCE[startSeqIndex];

  const fractionRemaining = 1 - fractionElapsed;
  const balanceTotalYears = startingDasha.years * fractionRemaining;
  const balanceYears = Math.floor(balanceTotalYears);
  const remAfterYears = (balanceTotalYears - balanceYears) * 12;
  const balanceMonths = Math.floor(remAfterYears);
  const balanceDays = Math.round((remAfterYears - balanceMonths) * (DAYS_PER_YEAR / 12));

  const safeBirthDateUtc = clampEphemerisDate(birthDateUtc);
  const safeNowUtc = clampEphemerisDate(referenceNowUtc);
  const birthMs = safeBirthDateUtc.getTime();
  const nowMs = safeNowUtc.getTime();
  const elapsedMsBeforeBirth = startingDasha.years * fractionElapsed * DAYS_PER_YEAR * MS_PER_DAY;
  let mahaCursorMs = birthMs - elapsedMsBeforeBirth;

  const mahadashas: MahadashaNode[] = [];
  let activeMahadasha: MahadashaNode | null = null;
  let activeBhukti: BhuktiNode | null = null;
  let activeAntaram: AntaramNode | null = null;

  // Generate 9 full cycles + wrapping partial 10th cycle if birth occurred partway through starting dasha
  const totalMahaCount = fractionElapsed > 1e-6 ? 10 : 9;

  for (let m = 0; m < totalMahaCount; m++) {
    const seqIdx = (startSeqIndex + m) % 9;
    const mahaInfo = DASHA_SEQUENCE[seqIdx];
    const mahaFullMs = mahaInfo.years * DAYS_PER_YEAR * MS_PER_DAY;
    const rawMahaStartMs = mahaCursorMs;
    const rawMahaEndMs = mahaCursorMs + mahaFullMs;
    mahaCursorMs = rawMahaEndMs;

    // For the 10th wrapping cycle, cap end date to birth + 120 years
    const cycleLimitMs = birthMs + 120 * DAYS_PER_YEAR * MS_PER_DAY;
    const effectiveMahaStartMs = Math.max(birthMs, rawMahaStartMs);
    const effectiveMahaEndMs = m === 9 ? Math.min(rawMahaEndMs, cycleLimitMs) : rawMahaEndMs;

    if (effectiveMahaEndMs <= effectiveMahaStartMs + 1000) {
      continue;
    }

    const bhuktis: BhuktiNode[] = [];
    let bhuktiCursorMs = rawMahaStartMs;

    for (let b = 0; b < 9; b++) {
      const bSeqIdx = (seqIdx + b) % 9;
      const bhuktiInfo = DASHA_SEQUENCE[bSeqIdx];
      const bhuktiFullMs = ((mahaInfo.years * bhuktiInfo.years) / 120) * DAYS_PER_YEAR * MS_PER_DAY;
      const rawBhuktiStartMs = bhuktiCursorMs;
      const rawBhuktiEndMs = bhuktiCursorMs + bhuktiFullMs;
      bhuktiCursorMs = rawBhuktiEndMs;

      if (rawBhuktiEndMs <= effectiveMahaStartMs || rawBhuktiStartMs >= effectiveMahaEndMs) {
        continue;
      }

      const effectiveBhuktiStartMs = Math.max(effectiveMahaStartMs, rawBhuktiStartMs);
      const effectiveBhuktiEndMs = Math.min(effectiveMahaEndMs, rawBhuktiEndMs);

      const antarams: AntaramNode[] = [];
      let antaramCursorMs = rawBhuktiStartMs;

      for (let a = 0; a < 9; a++) {
        const aSeqIdx = (bSeqIdx + a) % 9;
        const antaramInfo = DASHA_SEQUENCE[aSeqIdx];
        const antaramFullMs =
          ((mahaInfo.years * bhuktiInfo.years * antaramInfo.years) / 14400) *
          DAYS_PER_YEAR *
          MS_PER_DAY;
        const rawAntaramStartMs = antaramCursorMs;
        const rawAntaramEndMs = antaramCursorMs + antaramFullMs;
        antaramCursorMs = rawAntaramEndMs;

        if (rawAntaramEndMs <= effectiveBhuktiStartMs || rawAntaramStartMs >= effectiveBhuktiEndMs) {
          continue;
        }

        const effectiveAntaramStartMs = Math.max(effectiveBhuktiStartMs, rawAntaramStartMs);
        const effectiveAntaramEndMs = Math.min(effectiveBhuktiEndMs, rawAntaramEndMs);
        const isAntaramActive = nowMs >= effectiveAntaramStartMs && nowMs < effectiveAntaramEndMs;

        const antaramNode: AntaramNode = {
          id: `${m}-${b}-${a}-${antaramInfo.lord}`,
          lord: antaramInfo.lord,
          startDate: new Date(effectiveAntaramStartMs),
          endDate: new Date(effectiveAntaramEndMs),
          rawStartDate: new Date(rawAntaramStartMs),
          rawEndDate: new Date(rawAntaramEndMs),
          durationDays: (effectiveAntaramEndMs - effectiveAntaramStartMs) / MS_PER_DAY,
          isActive: isAntaramActive,
        };
        if (isAntaramActive) {
          activeAntaram = antaramNode;
        }
        antarams.push(antaramNode);
      }

      const isBhuktiActive = nowMs >= effectiveBhuktiStartMs && nowMs < effectiveBhuktiEndMs;
      const bhuktiNode: BhuktiNode = {
        id: `${m}-${b}-${bhuktiInfo.lord}`,
        lord: bhuktiInfo.lord,
        startDate: new Date(effectiveBhuktiStartMs),
        endDate: new Date(effectiveBhuktiEndMs),
        durationDays: (effectiveBhuktiEndMs - effectiveBhuktiStartMs) / MS_PER_DAY,
        isActive: isBhuktiActive,
        antarams,
      };
      if (isBhuktiActive) {
        activeBhukti = bhuktiNode;
      }
      bhuktis.push(bhuktiNode);
    }

    const isMahaActive = nowMs >= effectiveMahaStartMs && nowMs < effectiveMahaEndMs;
    const mahaNode: MahadashaNode = {
      id: `${m}-${mahaInfo.lord}`,
      lord: mahaInfo.lord,
      startDate: new Date(effectiveMahaStartMs),
      endDate: new Date(effectiveMahaEndMs),
      durationYears: (effectiveMahaEndMs - effectiveMahaStartMs) / (DAYS_PER_YEAR * MS_PER_DAY),
      isActive: isMahaActive,
      bhuktis,
    };
    if (isMahaActive) {
      activeMahadasha = mahaNode;
    }
    mahadashas.push(mahaNode);
  }

  return {
    birthNakshatraIndex: nakshatraIndex,
    birthPada: pada,
    startingLord: nakshatraLord,
    balanceYears,
    balanceMonths,
    balanceDays,
    mahadashas,
    activeMahadasha,
    activeBhukti,
    activeAntaram,
  };
}

/**
 * Parses timezone offset like "+05:30" or "-08:00" into total minutes (+330 or -480).
 */
export function parseTimezoneOffsetMinutes(tzOffset: string): number {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(tzOffset.trim());
  if (!match) return 330; // Default +05:30 IST
  const sign = match[1] === '-' ? -1 : 1;
  const hours = parseInt(match[2], 10);
  const minutes = parseInt(match[3], 10);
  return sign * (hours * 60 + minutes);
}

/**
 * Converts local date ("YYYY-MM-DD"), time ("HH:MM:SS"), and tzOffset ("+05:30") to UTC Date.
 */
export function localDateTimeToUtc(dateStr: string, timeStr: string, tzOffset: string): Date {
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  const [hourStr = '0', minStr = '0', secStr = '0'] = timeStr.split(':');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);
  const hour = parseInt(hourStr, 10);
  const min = parseInt(minStr, 10);
  const sec = parseInt(secStr, 10);

  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    Number.isNaN(hour) ||
    Number.isNaN(min) ||
    Number.isNaN(sec)
  ) {
    return new Date();
  }

  const clampedYear = Math.max(MIN_EPHEMERIS_YEAR, Math.min(MAX_EPHEMERIS_YEAR, year));
  const clampedMonth = Math.max(1, Math.min(12, month));
  const clampedDay = Math.max(1, Math.min(31, day));
  const clampedHour = Math.max(0, Math.min(23, hour));
  const clampedMin = Math.max(0, Math.min(59, min));
  const clampedSec = Math.max(0, Math.min(59, sec));

  const offsetMin = parseTimezoneOffsetMinutes(tzOffset);
  const utcMs =
    Date.UTC(clampedYear, clampedMonth - 1, clampedDay, clampedHour, clampedMin, clampedSec) -
    offsetMin * 60_000;
  return clampEphemerisDate(new Date(utcMs));
}

/**
 * Formats a UTC Date into local date/time strings in the given tzOffset.
 */
export function utcToLocalParts(
  dateUtc: Date,
  tzOffset: string
): { dateStr: string; timeStr: string; displayDate: string; displayDateTime: string } {
  const safeDateUtc = clampEphemerisDate(dateUtc);
  const offsetMin = parseTimezoneOffsetMinutes(tzOffset);
  const shifted = new Date(safeDateUtc.getTime() + offsetMin * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const ss = String(shifted.getUTCSeconds()).padStart(2, '0');

  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const displayDate = `${d} ${monthNames[shifted.getUTCMonth()]} ${y}`;
  const displayDateTime = `${displayDate}, ${hh}:${mm}`;

  return {
    dateStr: `${String(y).padStart(4, '0')}-${m}-${d}`,
    timeStr: `${hh}:${mm}:${ss}`,
    displayDate,
    displayDateTime,
  };
}

/**
 * Standard Brihat Parashara Hora Shastra (BPHS) Divisional Chart (Varga) Rasi calculation.
 * Computes exact divisional sign index (0=Aries .. 11=Pisces) from a body's sidereal longitude.
 */
export function getDivisionalRasi(siderealLon: number, varga: VargaChartId): RasiIndex {
  const norm = normalize360(siderealLon);
  const rasi = (Math.floor(norm / 30) % 12) as RasiIndex;
  const deg = norm - rasi * 30;
  // In Vedic astrology Aries (index 0) is Sign 1 (Odd), Taurus (index 1) is Sign 2 (Even)
  const isOddSign = rasi % 2 === 0;
  const modality = rasi % 3; // 0 = Movable, 1 = Fixed, 2 = Dual
  const element = rasi % 4; // 0 = Fire, 1 = Earth, 2 = Air, 3 = Water

  switch (varga) {
    case 'D1':
      return rasi;

    case 'D2': {
      // Parashara Hora: Odd sign -> 0-15° Leo (4), 15-30° Cancer (3); Even -> 0-15° Cancer (3), 15-30° Leo (4)
      const firstHalf = deg < 15;
      if (isOddSign) {
        return (firstHalf ? 4 : 3) as RasiIndex;
      }
      return (firstHalf ? 3 : 4) as RasiIndex;
    }

    case 'D3': {
      // Parashara Drekkana: 1st, 5th, 9th from sign
      const part = Math.min(2, Math.floor(deg / 10));
      return ((rasi + part * 4) % 12) as RasiIndex;
    }

    case 'D4': {
      // Parashara Chaturthamsa: 1st, 4th, 7th, 10th from sign
      const part = Math.min(3, Math.floor(deg / 7.5));
      return ((rasi + part * 3) % 12) as RasiIndex;
    }

    case 'D7': {
      // Parashara Saptamsa: Odd starts from same sign; Even starts from 7th sign
      const part = Math.min(6, Math.floor((deg * 7) / 30));
      const start = isOddSign ? rasi : (rasi + 6) % 12;
      return ((start + part) % 12) as RasiIndex;
    }

    case 'D9': {
      // Parashara Navamsa: Fire->Aries(0), Earth->Capricorn(9), Air->Libra(6), Water->Cancer(3)
      const part = Math.min(8, Math.floor((deg * 9) / 30));
      return ((rasi * 9 + part) % 12) as RasiIndex;
    }

    case 'D10': {
      // Parashara Dasamsa: Odd starts from same sign; Even starts from 9th sign
      const part = Math.min(9, Math.floor((deg * 10) / 30));
      const start = isOddSign ? rasi : (rasi + 8) % 12;
      return ((start + part) % 12) as RasiIndex;
    }

    case 'D12': {
      // Parashara Dwadasamsa: Starts from same sign
      const part = Math.min(11, Math.floor((deg * 12) / 30));
      return ((rasi + part) % 12) as RasiIndex;
    }

    case 'D16': {
      // Parashara Shodasamsa: Movable->Aries(0), Fixed->Leo(4), Dual->Sagittarius(8)
      const part = Math.min(15, Math.floor((deg * 16) / 30));
      const start = modality * 4;
      return ((start + part) % 12) as RasiIndex;
    }

    case 'D20': {
      // Parashara Vimsamsa: Movable->Aries(0), Fixed->Sagittarius(8), Dual->Leo(4)
      const part = Math.min(19, Math.floor((deg * 20) / 30));
      const start = modality === 0 ? 0 : modality === 1 ? 8 : 4;
      return ((start + part) % 12) as RasiIndex;
    }

    case 'D24': {
      // Parashara Chaturvimsamsa (Siddhamsa): Odd->Leo(4), Even->Cancer(3)
      const part = Math.min(23, Math.floor((deg * 24) / 30));
      const start = isOddSign ? 4 : 3;
      return ((start + part) % 12) as RasiIndex;
    }

    case 'D27': {
      // Parashara Saptavimsamsa (Bhamsa): Fire->Aries(0), Earth->Cancer(3), Air->Libra(6), Water->Capricorn(9)
      const part = Math.min(26, Math.floor((deg * 27) / 30));
      const start = element * 3;
      return ((start + part) % 12) as RasiIndex;
    }

    case 'D30': {
      // Parashara Trimsamsa (unequal spans)
      if (isOddSign) {
        if (deg < 5) return 0; // Aries (Mars)
        if (deg < 10) return 10; // Aquarius (Saturn)
        if (deg < 18) return 8; // Sagittarius (Jupiter)
        if (deg < 25) return 2; // Gemini (Mercury)
        return 6; // Libra (Venus)
      }
      if (deg < 5) return 1; // Taurus (Venus)
      if (deg < 12) return 5; // Virgo (Mercury)
      if (deg < 20) return 11; // Pisces (Jupiter)
      if (deg < 25) return 9; // Capricorn (Saturn)
      return 7; // Scorpio (Mars)
    }

    case 'D60': {
      // Parashara Shashtiamsa: Starts from same sign (0.5 deg each)
      const part = Math.min(59, Math.floor((deg * 60) / 30));
      return ((rasi + part) % 12) as RasiIndex;
    }
  }
}

/**
 * Lazy Level 4 Vimshottari Sookshma periods for a given Antaram node.
 * Exact proportional formula: childDuration = parentFullDuration * (lordYears / 120)
 * starting from the Antaram lord in the standard 9-planet Vimshottari cycle.
 */
export function computeSookshmaPeriods(
  antaram: AntaramNode,
  referenceNowUtc: Date = new Date()
): SookshmaNode[] {
  const startSeqIdx = DASHA_SEQUENCE.findIndex((s) => s.lord === antaram.lord);
  if (startSeqIdx < 0) return [];

  const effStartMs = antaram.startDate.getTime();
  const effEndMs = antaram.endDate.getTime();
  const rawStartMs = antaram.rawStartDate ? antaram.rawStartDate.getTime() : effStartMs;
  const rawEndMs = antaram.rawEndDate ? antaram.rawEndDate.getTime() : effEndMs;
  const rawDurationMs = Math.max(0, rawEndMs - rawStartMs);
  const nowMs = clampEphemerisDate(referenceNowUtc).getTime();

  const sookshmas: SookshmaNode[] = [];
  let cursorMs = rawStartMs;

  for (let s = 0; s < 9; s++) {
    const seqIdx = (startSeqIdx + s) % 9;
    const info = DASHA_SEQUENCE[seqIdx];
    const fullMs = rawDurationMs * (info.years / 120);
    const sRawStartMs = cursorMs;
    const sRawEndMs = s === 8 ? rawEndMs : cursorMs + fullMs;
    cursorMs = sRawEndMs;

    if (sRawEndMs <= effStartMs || sRawStartMs >= effEndMs) {
      continue;
    }

    const sEffStartMs = Math.max(effStartMs, sRawStartMs);
    const sEffEndMs = Math.min(effEndMs, sRawEndMs);
    if (sEffEndMs <= sEffStartMs) {
      continue;
    }

    sookshmas.push({
      id: `${antaram.id}-s${s}-${info.lord}`,
      lord: info.lord,
      startDate: new Date(sEffStartMs),
      endDate: new Date(sEffEndMs),
      rawStartDate: new Date(sRawStartMs),
      rawEndDate: new Date(sRawEndMs),
      durationDays: (sEffEndMs - sEffStartMs) / MS_PER_DAY,
      isActive: nowMs >= sEffStartMs && nowMs < sEffEndMs,
    });
  }

  return sookshmas;
}

/**
 * Lazy Level 5 Vimshottari Prana periods for a given Sookshma node.
 * Exact proportional formula: childDuration = parentFullDuration * (lordYears / 120)
 * starting from the Sookshma lord in the standard 9-planet Vimshottari cycle.
 */
export function computePranaPeriods(
  sookshma: SookshmaNode,
  referenceNowUtc: Date = new Date()
): PranaNode[] {
  const startSeqIdx = DASHA_SEQUENCE.findIndex((s) => s.lord === sookshma.lord);
  if (startSeqIdx < 0) return [];

  const effStartMs = sookshma.startDate.getTime();
  const effEndMs = sookshma.endDate.getTime();
  const rawStartMs = sookshma.rawStartDate.getTime();
  const rawEndMs = sookshma.rawEndDate.getTime();
  const rawDurationMs = Math.max(0, rawEndMs - rawStartMs);
  const nowMs = clampEphemerisDate(referenceNowUtc).getTime();

  const pranas: PranaNode[] = [];
  let cursorMs = rawStartMs;

  for (let p = 0; p < 9; p++) {
    const seqIdx = (startSeqIdx + p) % 9;
    const info = DASHA_SEQUENCE[seqIdx];
    const fullMs = rawDurationMs * (info.years / 120);
    const pRawStartMs = cursorMs;
    const pRawEndMs = p === 8 ? rawEndMs : cursorMs + fullMs;
    cursorMs = pRawEndMs;

    if (pRawEndMs <= effStartMs || pRawStartMs >= effEndMs) {
      continue;
    }

    const pEffStartMs = Math.max(effStartMs, pRawStartMs);
    const pEffEndMs = Math.min(effEndMs, pRawEndMs);
    if (pEffEndMs <= pEffStartMs) {
      continue;
    }

    pranas.push({
      id: `${sookshma.id}-p${p}-${info.lord}`,
      lord: info.lord,
      startDate: new Date(pEffStartMs),
      endDate: new Date(pEffEndMs),
      durationDays: (pEffEndMs - pEffStartMs) / MS_PER_DAY,
      isActive: nowMs >= pEffStartMs && nowMs < pEffEndMs,
    });
  }

  return pranas;
}

/**
 * Auto-formats raw user typing into DD/MM/YYYY while permitting natural backspacing.
 */
export function formatDdmmyyyyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/**
 * Strictly parses a DD/MM/YYYY date string into { day, month, year, isoDate } or null if invalid.
 */
export function parseDdmmyyyyDate(
  input: string
): { day: number; month: number; year: number; isoDate: string } | null {
  const trimmed = input.trim();
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  if (year < MIN_EPHEMERIS_YEAR || year > MAX_EPHEMERIS_YEAR) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  // Validate real calendar date (catches e.g. 31/02/2030 or 31/04/2030)
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    day,
    month,
    year,
    isoDate: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  };
}

export interface DashaTargetPath {
  mahadasha: MahadashaNode;
  bhukti: BhuktiNode;
  antaram: AntaramNode;
  sookshma: SookshmaNode | null;
  prana: PranaNode | null;
}

/**
 * Locates the exact Mahadasha -> Bhukti -> Antaram -> Sookshma -> Prana path covering targetDateUtc.
 */
export function findDashaPathForDate(
  dasha: VimshottariResult,
  targetDateUtc: Date
): DashaTargetPath | null {
  const targetMs = targetDateUtc.getTime();
  if (Number.isNaN(targetMs) || dasha.mahadashas.length === 0) return null;

  for (const maha of dasha.mahadashas) {
    const mStart = maha.startDate.getTime();
    const mEnd = maha.endDate.getTime();
    if (targetMs >= mStart && targetMs < mEnd) {
      for (const bhukti of maha.bhuktis) {
        const bStart = bhukti.startDate.getTime();
        const bEnd = bhukti.endDate.getTime();
        if (targetMs >= bStart && targetMs < bEnd) {
          for (const antaram of bhukti.antarams) {
            const aStart = antaram.startDate.getTime();
            const aEnd = antaram.endDate.getTime();
            if (targetMs >= aStart && targetMs < aEnd) {
              const sookshmas = computeSookshmaPeriods(antaram, targetDateUtc);
              const matchedSookshma =
                sookshmas.find(
                  (s) => targetMs >= s.startDate.getTime() && targetMs < s.endDate.getTime()
                ) ?? sookshmas[sookshmas.length - 1] ?? null;

              let matchedPrana: PranaNode | null = null;
              if (matchedSookshma) {
                const pranas = computePranaPeriods(matchedSookshma, targetDateUtc);
                matchedPrana =
                  pranas.find(
                    (p) => targetMs >= p.startDate.getTime() && targetMs < p.endDate.getTime()
                  ) ?? pranas[pranas.length - 1] ?? null;
              }

              return {
                mahadasha: maha,
                bhukti,
                antaram,
                sookshma: matchedSookshma,
                prana: matchedPrana,
              };
            }
          }
        }
      }
    }
  }

  return null;
}

/**
 * Formats a matching date window's duration in days for right-aligned tabular display.
 */
export function formatWindowDurationDays(
  startUtc: Date,
  endUtc: Date,
  lang: Language
): string {
  const diffDays = Math.max(0, (endUtc.getTime() - startUtc.getTime()) / MS_PER_DAY);
  if (diffDays < 0.05) {
    return lang === 'ta' ? '<0.1 நாள்' : '<0.1 days';
  }
  if (diffDays < 10) {
    const rounded1 = Number(diffDays.toFixed(1));
    const isOne = rounded1 === 1;
    const text = rounded1 % 1 === 0 ? String(rounded1) : rounded1.toFixed(1);
    return lang === 'ta'
      ? `${text} ${isOne ? 'நாள்' : 'நாட்கள்'}`
      : `${text} ${isOne ? 'day' : 'days'}`;
  }
  const roundedInt = Math.round(diffDays);
  return lang === 'ta' ? `${roundedInt} நாட்கள்` : `${roundedInt} days`;
}

/**
 * 1-indexed Vedic house count from Natal Moon (Janma Rasi).
 * e.g. same sign = 1, previous sign = 12.
 */
export function getHouseFromMoon(transitRasi: RasiIndex, natalMoonRasi: RasiIndex): number {
  return ((transitRasi - natalMoonRasi + 12) % 12) + 1;
}

/**
 * Special classical Sani (Saturn) transit status tags calculated strictly from Natal Moon sign.
 * Returns null for all other houses.
 */
export function getSaniStatusFromMoon(houseFromMoon: number): SaniStatusKey | null {
  switch (houseFromMoon) {
    case 12:
      return 'ezharai_viraya';
    case 1:
      return 'ezharai_janma';
    case 2:
      return 'ezharai_pada';
    case 4:
      return 'ardhastama';
    case 7:
      return 'kandaka';
    case 8:
      return 'ashtama';
    default:
      return null;
  }
}

const TRANSIT_SEARCH_CONFIG: Record<
  MajorTransitPlanetId,
  { stepDays: number; maxSpanDays: number }
> = {
  saturn: { stepDays: 15, maxSpanDays: 1600 },
  jupiter: { stepDays: 10, maxSpanDays: 800 },
  rahu: { stepDays: 5, maxSpanDays: 900 },
  mars: { stepDays: 3, maxSpanDays: 420 },
};

const ONE_MINUTE_MS = 60_000;

function getTransitPlanetRasiAtMs(
  planetId: MajorTransitPlanetId,
  ms: number,
  ayanamsaType: AyanamsaType,
  nodeType: NodeType
): RasiIndex {
  const time = Astronomy.MakeTime(clampEphemerisDate(new Date(ms)));
  const ayan = getAyanamsa(time, ayanamsaType);
  const trop = getGrahaTropicalLon(planetId, time, nodeType);
  return getSiderealRasi(trop, ayan);
}

/**
 * Fast coarse-step + binary search (bisection) solver down to 1-minute precision for
 * the exact entry date into the current transit Rasi and next exit (Peyarchi) date.
 * Naturally handles retrograde sign re-entries around targetDateUtc.
 */
export function findRasiTransitWindow(
  planetId: MajorTransitPlanetId,
  targetDateUtc: Date,
  currentRasi: RasiIndex,
  ayanamsaType: AyanamsaType,
  nodeType: NodeType
): { entryDateUtc: Date; exitDateUtc: Date } {
  const safeTarget = clampEphemerisDate(targetDateUtc);
  const targetMs = safeTarget.getTime();
  const cfg = TRANSIT_SEARCH_CONFIG[planetId];
  const stepMs = cfg.stepDays * MS_PER_DAY;
  const maxSpanMs = cfg.maxSpanDays * MS_PER_DAY;

  const minBoundMs = Date.UTC(MIN_EPHEMERIS_YEAR, 0, 1);
  const maxBoundMs = Date.UTC(MAX_EPHEMERIS_YEAR, 11, 31);

  // 1. Walk backward in coarse steps to bracket the most recent ingress into currentRasi
  let backSameMs = targetMs;
  let backDiffMs = Math.max(minBoundMs, targetMs - stepMs);
  const minSearchMs = Math.max(minBoundMs, targetMs - maxSpanMs);

  while (backDiffMs > minSearchMs) {
    const r = getTransitPlanetRasiAtMs(planetId, backDiffMs, ayanamsaType, nodeType);
    if (r !== currentRasi) break;
    backSameMs = backDiffMs;
    backDiffMs = Math.max(minSearchMs, backDiffMs - stepMs);
  }

  let entryMs = backSameMs;
  if (
    backDiffMs < backSameMs &&
    getTransitPlanetRasiAtMs(planetId, backDiffMs, ayanamsaType, nodeType) !== currentRasi
  ) {
    let lo = backDiffMs;
    let hi = backSameMs;
    while (hi - lo > ONE_MINUTE_MS) {
      const mid = Math.floor((lo + hi) / 2);
      const r = getTransitPlanetRasiAtMs(planetId, mid, ayanamsaType, nodeType);
      if (r === currentRasi) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    entryMs = hi;
  }

  // 2. Walk forward in coarse steps to bracket the next egress (Peyarchi) out of currentRasi
  let fwdSameMs = targetMs;
  let fwdDiffMs = Math.min(maxBoundMs, targetMs + stepMs);
  const maxSearchMs = Math.min(maxBoundMs, targetMs + maxSpanMs);

  while (fwdDiffMs < maxSearchMs) {
    const r = getTransitPlanetRasiAtMs(planetId, fwdDiffMs, ayanamsaType, nodeType);
    if (r !== currentRasi) break;
    fwdSameMs = fwdDiffMs;
    fwdDiffMs = Math.min(maxSearchMs, fwdDiffMs + stepMs);
  }

  let exitMs = fwdSameMs;
  if (
    fwdDiffMs > fwdSameMs &&
    getTransitPlanetRasiAtMs(planetId, fwdDiffMs, ayanamsaType, nodeType) !== currentRasi
  ) {
    let lo = fwdSameMs;
    let hi = fwdDiffMs;
    while (hi - lo > ONE_MINUTE_MS) {
      const mid = Math.floor((lo + hi) / 2);
      const r = getTransitPlanetRasiAtMs(planetId, mid, ayanamsaType, nodeType);
      if (r === currentRasi) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    exitMs = hi;
  }

  return {
    entryDateUtc: new Date(entryMs),
    exitDateUtc: new Date(exitMs),
  };
}

interface CachedRawTransitPlanet {
  planetId: MajorTransitPlanetId;
  siderealLon: number;
  rasi: RasiIndex;
  degreeInRasi: number;
  dms: DmsAngle;
  nakshatraIndex: number;
  pada: 1 | 2 | 3 | 4;
  isRetrograde: boolean;
  entryDateUtc: Date;
  exitDateUtc: Date;
  ketuOppositeRasi?: RasiIndex;
}

const MAJOR_TRANSIT_ORDER: [
  MajorTransitPlanetId,
  MajorTransitPlanetId,
  MajorTransitPlanetId,
  MajorTransitPlanetId,
] = ['saturn', 'jupiter', 'rahu', 'mars'];

const MAJOR_TRANSITS_CACHE_MAX = 64;
const majorTransitsCache = new Map<string, CachedRawTransitPlanet[]>();

export function getUtcDayKey(dateUtc: Date): string {
  const safe = clampEphemerisDate(dateUtc);
  const y = safe.getUTCFullYear();
  const m = String(safe.getUTCMonth() + 1).padStart(2, '0');
  const d = String(safe.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function clearMajorTransitsCache(): void {
  majorTransitsCache.clear();
}

/**
 * Computes the 4 Major Transits (Saturn, Jupiter, Rahu, Mars) with exact Rasi ingress/egress windows.
 * Raw planetary positions and sign windows are cached by (targetDateDayKey, ayanamsa, nodeType)
 * so switching birth charts / Natal Moon signs is O(1) instant.
 */
export function computeMajorTransits(
  targetDateUtc: Date,
  natalMoonRasi: RasiIndex,
  ayanamsaType: AyanamsaType,
  nodeType: NodeType,
  dayKeyOverride?: string
): MajorTransitsResult {
  const safeTarget = clampEphemerisDate(targetDateUtc);
  const dayKey = dayKeyOverride ?? getUtcDayKey(safeTarget);
  const cacheKey = `${dayKey}|${ayanamsaType}|${nodeType}`;

  let rawList = majorTransitsCache.get(cacheKey);
  if (!rawList) {
    const time = Astronomy.MakeTime(safeTarget);
    const ayanamsaValue = getAyanamsa(time, ayanamsaType);
    const rotEqjEct = Astronomy.Rotation_EQJ_ECT(time);

    rawList = MAJOR_TRANSIT_ORDER.map((planetId) => {
      const tropicalLon = getGrahaTropicalLon(planetId, time, nodeType, rotEqjEct);
      const siderealLon = normalize360(tropicalLon - ayanamsaValue);
      const rasi = (Math.floor(siderealLon / 30) % 12) as RasiIndex;
      const degreeInRasi = siderealLon - rasi * 30;
      const dms = degToDms(degreeInRasi);
      const { nakshatraIndex, pada } = getNakshatraInfo(siderealLon);
      const isRetrograde = isPlanetRetrograde(planetId, time, nodeType, tropicalLon);
      const { entryDateUtc, exitDateUtc } = findRasiTransitWindow(
        planetId,
        safeTarget,
        rasi,
        ayanamsaType,
        nodeType
      );

      return {
        planetId,
        siderealLon,
        rasi,
        degreeInRasi,
        dms,
        nakshatraIndex,
        pada,
        isRetrograde,
        entryDateUtc,
        exitDateUtc,
        ...(planetId === 'rahu' ? { ketuOppositeRasi: ((rasi + 6) % 12) as RasiIndex } : {}),
      };
    });

    if (majorTransitsCache.size >= MAJOR_TRANSITS_CACHE_MAX) {
      const oldestKey = majorTransitsCache.keys().next().value;
      if (oldestKey) majorTransitsCache.delete(oldestKey);
    }
    majorTransitsCache.set(cacheKey, rawList);
  }

  const cards = rawList.map((raw): MajorTransitCardData => {
    const houseFromMoon = getHouseFromMoon(raw.rasi, natalMoonRasi);
    const saniStatus = raw.planetId === 'saturn' ? getSaniStatusFromMoon(houseFromMoon) : null;
    return {
      ...raw,
      houseFromMoon,
      saniStatus,
    };
  }) as MajorTransitsResult['cards'];

  return {
    targetDateUtc: safeTarget,
    ayanamsaType,
    nodeType,
    natalMoonRasi,
    cards,
  };
}

/**
 * Extracts the 5 transit overlay pills (Saturn, Jupiter, Rahu, Ketu 180° opposite, Mars)
 * for optional rendering inside D1 Rasi boxes on SouthIndianChart.
 */
export function getTransitOverlayItems(transits: MajorTransitsResult): TransitOverlayItem[] {
  const [saturn, jupiter, rahu, mars] = transits.cards;
  const ketuRasi = ((rahu.rasi + 6) % 12) as RasiIndex;
  return [
    { planetId: 'saturn', rasi: saturn.rasi, isRetrograde: saturn.isRetrograde },
    { planetId: 'jupiter', rasi: jupiter.rasi, isRetrograde: jupiter.isRetrograde },
    { planetId: 'rahu', rasi: rahu.rasi, isRetrograde: rahu.isRetrograde },
    { planetId: 'ketu', rasi: ketuRasi, isRetrograde: rahu.isRetrograde },
    { planetId: 'mars', rasi: mars.rasi, isRetrograde: mars.isRetrograde },
  ];
}

