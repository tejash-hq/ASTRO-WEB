import { GRAHA_ORDER, PLANET_META, RASI_LIST } from '../data/astrologyData';
import { getAspectedRasis } from './drishti';
import { formatDms } from './ephemeris';
import type {
  ChartData,
  DashaLordId,
  DignityType,
  DrishtiPlanetId,
  Language,
  MahadashaNode,
  RasiIndex,
  VimshottariResult,
} from '../types/astrology';

const MS_PER_DAY = 86_400_000;
const DAYS_PER_MONTH = 30.436875;
const DAYS_PER_YEAR = 365.2425;

export type NaturalRelationTier =
  | 'SAME_LORD'
  | 'BEST_FRIEND'
  | 'FRIEND'
  | 'NEUTRAL'
  | 'ENEMY'
  | 'BITTER_ENEMY';

export type ClashStatus = 'HARMONIOUS' | 'CAUTION' | 'CLASH';

export type DashaFunctionalRating = 'FAVORABLE' | 'MIXED' | 'UNFAVORABLE';

export type ParallelSegmentTier =
  | 'BOTH_FAVORABLE'
  | 'HARMONIOUS_MIXED'
  | 'ASYMMETRIC_CLASH'
  | 'DOUBLE_CHALLENGING';

export type SandhiSeverity = 'SEVERE' | 'MODERATE';

export type OverallPoruthamStatus = 'STRONG' | 'MODERATE' | 'CHALLENGING';

export interface LagnaSignature {
  lagnaRasi: RasiIndex;
  lagnaDegree: number;
  lagnaDegreeCompact: string;
  lagnaLord: DrishtiPlanetId;
  lagnaLordRasi: RasiIndex;
  lagnaLordHouse: number; // 1..12
  lagnaLordDignity: DignityType;
  moonRasi: RasiIndex;
  moonNakshatraIndex: number;
  moonPada: 1 | 2 | 3 | 4;
  occupants: DashaLordId[];
  aspectingPlanets: DrishtiPlanetId[];
  combinedInfluences: DashaLordId[];
  usedLordFallback: boolean;
  temperamentEn: string;
  temperamentTa: string;
}

export interface AxisInfo {
  diff: number;
  code: '1/1' | '1/7' | '5/9' | '3/11' | '4/10' | '6/8' | '2/12';
  labelEn: string;
  labelTa: string;
  isChallenging: boolean;
}

export interface ClashCheckItem {
  id:
    | 'guru_vs_sani_rahu'
    | 'mars_vs_sani'
    | 'mars_rahu_vs_moon_venus'
    | 'sun_vs_sani_rahu'
    | 'ketu_vs_venus_rahu'
    | 'mercury_vs_mars_ketu'
    | 'lagna_axis_lord_friendship';
  titleEn: string;
  titleTa: string;
  status: ClashStatus;
  detailEn: string;
  detailTa: string;
  bridePlanets: DashaLordId[];
  groomPlanets: DashaLordId[];
}

export interface DashaRatingDetail {
  rating: DashaFunctionalRating;
  score: number;
  ownedHouses: number[];
  isYogakaraka: boolean;
}

export interface CurrentDashaBrief {
  mahaLord: DashaLordId;
  bhuktiLord: DashaLordId;
  rating: DashaFunctionalRating;
  mahaEndDate: Date;
}

export interface ParallelDashaSegment {
  id: string;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  durationYears: number;
  startOffsetPct: number; // 0..100 within 30-year span
  widthPct: number; // 0..100 within 30-year span
  brideLord: DashaLordId;
  brideRating: DashaFunctionalRating;
  groomLord: DashaLordId;
  groomRating: DashaFunctionalRating;
  tier: ParallelSegmentTier;
}

export interface PartnerTrackBlock {
  id: string;
  lord: DashaLordId;
  rating: DashaFunctionalRating;
  startDate: Date;
  endDate: Date;
  startOffsetPct: number;
  widthPct: number;
}

export interface DashaSandhiOverlap {
  id: string;
  severity: SandhiSeverity;
  brideFromLord: DashaLordId;
  brideToLord: DashaLordId;
  brideTransitionDate: Date;
  groomFromLord: DashaLordId;
  groomToLord: DashaLordId;
  groomTransitionDate: Date;
  monthsApart: number;
}

export interface ParallelDashaAnalysis {
  matchStartYear: number;
  matchEndYear: number;
  windowStart: Date;
  windowEnd: Date;
  segments: ParallelDashaSegment[];
  brideTrack: PartnerTrackBlock[];
  groomTrack: PartnerTrackBlock[];
  dashaAlignmentPercent: number;
  asymmetricClashes: ParallelDashaSegment[];
  doubleChallengingWindows: ParallelDashaSegment[];
  sandhiOverlaps: DashaSandhiOverlap[];
}

export interface PoruthamResult {
  overallStatus: OverallPoruthamStatus;
  lagnaHarmonyScore: number; // 0..7
  clashCount: number;
  cautionCount: number;
  dashaAlignmentPercent: number;
  sandhiCount: number;
  brideSignature: LagnaSignature;
  groomSignature: LagnaSignature;
  brideCurrentDasha: CurrentDashaBrief | null;
  groomCurrentDasha: CurrentDashaBrief | null;
  axisInfo: AxisInfo;
  lordRelation: NaturalRelationTier;
  checks: ClashCheckItem[];
  nonHarmoniousChecks: ClashCheckItem[];
  parallelDasha: ParallelDashaAnalysis;
}

/**
 * Dynamic Lagna-anchored house number (1..12) where Lagna Rasi is always 1.
 */
export function getDynamicHouseNumber(rasi: RasiIndex, lagnaRasi: RasiIndex): number {
  return ((rasi - lagnaRasi + 12) % 12) + 1;
}

const PHYSICAL_PLANETS: readonly DrishtiPlanetId[] = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
];

const NAISARGIKA_TABLE: Record<
  DrishtiPlanetId,
  { friends: readonly DrishtiPlanetId[]; enemies: readonly DrishtiPlanetId[] }
> = {
  sun: { friends: ['moon', 'mars', 'jupiter'], enemies: ['venus', 'saturn'] },
  moon: { friends: ['sun', 'mercury'], enemies: [] },
  mars: { friends: ['sun', 'moon', 'jupiter'], enemies: ['mercury'] },
  mercury: { friends: ['sun', 'venus'], enemies: ['moon'] },
  jupiter: { friends: ['sun', 'moon', 'mars'], enemies: ['mercury', 'venus'] },
  venus: { friends: ['mercury', 'saturn'], enemies: ['sun', 'moon'] },
  saturn: { friends: ['mercury', 'venus'], enemies: ['sun', 'moon', 'mars'] },
};

function oneWayNaisargika(
  from: DrishtiPlanetId,
  to: DrishtiPlanetId
): 'friend' | 'neutral' | 'enemy' {
  if (NAISARGIKA_TABLE[from].friends.includes(to)) return 'friend';
  if (NAISARGIKA_TABLE[from].enemies.includes(to)) return 'enemy';
  return 'neutral';
}

/**
 * Classical 6-tier Parashari Naisargika Maitri (Natural Friendship) between two Lagna lords.
 */
export function mutualNaturalRelationship(
  lordA: DrishtiPlanetId,
  lordB: DrishtiPlanetId
): NaturalRelationTier {
  if (lordA === lordB) return 'SAME_LORD';
  const aToB = oneWayNaisargika(lordA, lordB);
  const bToA = oneWayNaisargika(lordB, lordA);

  if (aToB === 'friend' && bToA === 'friend') return 'BEST_FRIEND';
  if (
    (aToB === 'friend' && bToA === 'neutral') ||
    (aToB === 'neutral' && bToA === 'friend')
  ) {
    return 'FRIEND';
  }
  if (aToB === 'enemy' && bToA === 'enemy') return 'BITTER_ENEMY';
  if (
    (aToB === 'enemy' && bToA === 'neutral') ||
    (aToB === 'neutral' && bToA === 'enemy')
  ) {
    return 'ENEMY';
  }
  return 'NEUTRAL';
}

export function getNaturalRelationLabel(tier: NaturalRelationTier, lang: Language): string {
  switch (tier) {
    case 'SAME_LORD':
      return lang === 'ta' ? 'ஒரே அதிபதி' : 'Same Lord';
    case 'BEST_FRIEND':
      return lang === 'ta' ? 'அதி நட்பு' : 'Best Friends';
    case 'FRIEND':
      return lang === 'ta' ? 'நட்பு' : 'Friends';
    case 'NEUTRAL':
      return lang === 'ta' ? 'சமம்' : 'Neutral';
    case 'ENEMY':
      return lang === 'ta' ? 'பகை' : 'Enemy';
    case 'BITTER_ENEMY':
      return lang === 'ta' ? 'கடும் பகை' : 'Bitter Enemies';
  }
}

/**
 * Symmetric Lagna-to-Lagna axis classification.
 */
export function getLagnaAxisInfo(lagnaA: RasiIndex, lagnaB: RasiIndex): AxisInfo {
  const diff = (lagnaB - lagnaA + 12) % 12;
  switch (diff) {
    case 0:
      return {
        diff,
        code: '1/1',
        labelEn: '1/1 Same Lagna',
        labelTa: '1/1 ஒரே லக்னம்',
        isChallenging: false,
      };
    case 6:
      return {
        diff,
        code: '1/7',
        labelEn: '1/7 Mutual Kendra',
        labelTa: '1/7 சமசப்தமம்',
        isChallenging: false,
      };
    case 4:
    case 8:
      return {
        diff,
        code: '5/9',
        labelEn: '5/9 Trikona Axis',
        labelTa: '5/9 திரிகோணம்',
        isChallenging: false,
      };
    case 2:
    case 10:
      return {
        diff,
        code: '3/11',
        labelEn: '3/11 Growth Axis',
        labelTa: '3/11 உபஜயம்',
        isChallenging: false,
      };
    case 3:
    case 9:
      return {
        diff,
        code: '4/10',
        labelEn: '4/10 Kendra Axis',
        labelTa: '4/10 கேந்திரம்',
        isChallenging: false,
      };
    case 5:
    case 7:
      return {
        diff,
        code: '6/8',
        labelEn: '6/8 Shashtashtakam',
        labelTa: '6/8 சஷ்டாஷ்டகம்',
        isChallenging: true,
      };
    default:
      return {
        diff,
        code: '2/12',
        labelEn: '2/12 Dwirdwadasam',
        labelTa: '2/12 துவித்துவாதசம்',
        isChallenging: true,
      };
  }
}

function classifyTemperament(
  influences: DashaLordId[],
  lagnaLord: DrishtiPlanetId
): { en: string; ta: string } {
  const set = new Set<DashaLordId>(influences);
  const hasWisdom = set.has('jupiter');
  const hasSoft = set.has('moon') || set.has('venus');
  const hasFire = set.has('mars') || set.has('sun');
  const hasSaturnine = set.has('saturn') || set.has('ketu');
  const hasRahu = set.has('rahu');
  const hasMercury = set.has('mercury');

  if (hasWisdom && !hasSaturnine && !hasFire && !hasRahu) {
    return {
      en: 'Wisdom-Led & Principled',
      ta: 'ஞானம் & நெறி சார்ந்தவர்',
    };
  }
  if (hasSaturnine && hasFire) {
    return {
      en: 'Intense, Resilient & Strong-Willed',
      ta: 'உறுதி, தீர்மானம் & தீவிரம்',
    };
  }
  if (hasRahu && (hasFire || hasSoft)) {
    return {
      en: 'Ambitious, Magnetic & Unconventional',
      ta: 'லட்சியம், ஈர்ப்பு & புதுமை',
    };
  }
  if (hasSaturnine) {
    return {
      en: 'Structured, Disciplined & Reflective',
      ta: 'ஒழுக்கம், நிதானம் & சிந்தனை',
    };
  }
  if (hasFire) {
    return {
      en: 'Driven, Direct & Action-Oriented',
      ta: 'துடிப்பு, நேர்மை & செயல்வேகம்',
    };
  }
  if (hasSoft && hasWisdom) {
    return {
      en: 'Warm, Idealistic & Harmonious',
      ta: 'மென்மை, லட்சியம் & இணக்கம்',
    };
  }
  if (hasSoft) {
    return {
      en: 'Empathetic, Aesthetic & Relational',
      ta: 'மென்மை, கலைநயம் & அன்பு',
    };
  }
  if (hasMercury) {
    return {
      en: 'Analytical, Expressive & Adaptable',
      ta: 'பகுப்பாய்வு, பேச்சுத்திறன் & நெகிழ்வு',
    };
  }
  if (hasRahu) {
    return {
      en: 'Independent, Curious & Bold',
      ta: 'சுதந்திரம், ஆர்வம் & துணிவு',
    };
  }

  // Fallback by Lagna Lord archetype
  if (lagnaLord === 'jupiter') {
    return { en: 'Wisdom-Led & Principled', ta: 'ஞானம் & நெறி சார்ந்தவர்' };
  }
  if (lagnaLord === 'saturn') {
    return { en: 'Structured & Steadfast', ta: 'ஒழுக்கம் & நிலைத்தன்மை' };
  }
  if (lagnaLord === 'mars' || lagnaLord === 'sun') {
    return { en: 'Driven & Action-Oriented', ta: 'துடிப்பு & செயல்வேகம்' };
  }
  if (lagnaLord === 'mercury') {
    return { en: 'Analytical & Adaptable', ta: 'பகுப்பாய்வு & நெகிழ்வு' };
  }
  return { en: 'Harmonious & Relational', ta: 'மென்மை & இணக்கம்' };
}

/**
 * Extracts a chart's D1 Lagna structural signature (occupants, Graha Drishti aspects on Lagna,
 * Lagna Lord placement/dignity, Moon star, and temperament).
 */
export function buildLagnaSignature(chart: ChartData): LagnaSignature {
  const lagnaPos = chart.positions.lagna;
  const lagnaRasi = lagnaPos.rasi;
  const lagnaLord = RASI_LIST[lagnaRasi].lord as DrishtiPlanetId;
  const lagnaLordPos = chart.positions[lagnaLord];
  const lagnaLordHouse = getDynamicHouseNumber(lagnaLordPos.rasi, lagnaRasi);

  const occupants: DashaLordId[] = GRAHA_ORDER.filter(
    (g) => chart.positions[g].rasi === lagnaRasi
  );

  const aspectingPlanets: DrishtiPlanetId[] = PHYSICAL_PLANETS.filter((g) => {
    const rasi = chart.positions[g].rasi;
    if (rasi === lagnaRasi) return false;
    return getAspectedRasis(g, rasi).includes(lagnaRasi);
  });

  const combinedRaw: DashaLordId[] = [...occupants];
  for (const asp of aspectingPlanets) {
    if (!combinedRaw.includes(asp)) {
      combinedRaw.push(asp);
    }
  }

  const usedLordFallback = combinedRaw.length === 0;
  const combinedInfluences: DashaLordId[] = usedLordFallback ? [lagnaLord] : combinedRaw;
  const temp = classifyTemperament(combinedInfluences, lagnaLord);

  return {
    lagnaRasi,
    lagnaDegree: lagnaPos.degreeInRasi,
    lagnaDegreeCompact: formatDms(lagnaPos.degreeInRasi, false),
    lagnaLord,
    lagnaLordRasi: lagnaLordPos.rasi,
    lagnaLordHouse,
    lagnaLordDignity: lagnaLordPos.dignity,
    moonRasi: chart.positions.moon.rasi,
    moonNakshatraIndex: chart.positions.moon.nakshatraIndex,
    moonPada: chart.positions.moon.pada,
    occupants,
    aspectingPlanets,
    combinedInfluences,
    usedLordFallback,
    temperamentEn: temp.en,
    temperamentTa: temp.ta,
  };
}

function listPlanetNames(planets: DashaLordId[], lang: Language): string {
  return planets
    .map((p) => (lang === 'ta' ? PLANET_META[p].nameTa : PLANET_META[p].nameEn))
    .join(' / ');
}

function detectCrossPolarity(
  brideSig: LagnaSignature,
  groomSig: LagnaSignature,
  groupA: readonly DashaLordId[],
  groupB: readonly DashaLordId[]
): {
  triggered: boolean;
  brideMatched: DashaLordId[];
  groomMatched: DashaLordId[];
  hasDirectOccupancy: boolean;
  bothDirectOccupancy: boolean;
} {
  const bA = brideSig.combinedInfluences.filter((p) => groupA.includes(p));
  const gB = groomSig.combinedInfluences.filter((p) => groupB.includes(p));

  const bB = brideSig.combinedInfluences.filter((p) => groupB.includes(p));
  const gA = groomSig.combinedInfluences.filter((p) => groupA.includes(p));

  const forward = bA.length > 0 && gB.length > 0;
  const reverse = bB.length > 0 && gA.length > 0;

  if (!forward && !reverse) {
    return {
      triggered: false,
      brideMatched: [],
      groomMatched: [],
      hasDirectOccupancy: false,
      bothDirectOccupancy: false,
    };
  }

  const brideMatched = Array.from(new Set([...(forward ? bA : []), ...(reverse ? bB : [])]));
  const groomMatched = Array.from(new Set([...(forward ? gB : []), ...(reverse ? gA : [])]));

  const brideDirect = brideMatched.some((p) => brideSig.occupants.includes(p));
  const groomDirect = groomMatched.some((p) => groomSig.occupants.includes(p));

  return {
    triggered: true,
    brideMatched,
    groomMatched,
    hasDirectOccupancy: brideDirect || groomDirect,
    bothDirectOccupancy: brideDirect && groomDirect,
  };
}

/**
 * Evaluates all 7 pure-Parashari Structural Lagna & Aspect Clash checks.
 */
export function evaluateAllSevenClashes(
  brideSig: LagnaSignature,
  groomSig: LagnaSignature
): {
  checks: ClashCheckItem[];
  axisInfo: AxisInfo;
  lordRelation: NaturalRelationTier;
} {
  const axisInfo = getLagnaAxisInfo(brideSig.lagnaRasi, groomSig.lagnaRasi);
  const lordRelation = mutualNaturalRelationship(brideSig.lagnaLord, groomSig.lagnaLord);
  const checks: ClashCheckItem[] = [];

  // 1. Guru vs. Sani / Rahu on Lagna
  {
    const m = detectCrossPolarity(brideSig, groomSig, ['jupiter'], ['saturn', 'rahu']);
    const status: ClashStatus = !m.triggered
      ? 'HARMONIOUS'
      : m.hasDirectOccupancy
      ? 'CLASH'
      : 'CAUTION';
    checks.push({
      id: 'guru_vs_sani_rahu',
      titleEn: 'Guru vs. Sani / Rahu on Lagna',
      titleTa: 'லக்னத்தில் குரு எதிர் சனி / ராகு',
      status,
      bridePlanets: m.brideMatched,
      groomPlanets: m.groomMatched,
      detailEn: m.triggered
        ? `Bride (${listPlanetNames(m.brideMatched, 'en')}) meets Groom (${listPlanetNames(
            m.groomMatched,
            'en'
          )}) across Lagna — idealism and dharma can rub against strict realism or unconventional impulse.`
        : 'No Guru vs. Sani/Rahu polarity across the two Lagnas.',
      detailTa: m.triggered
        ? `பெண் (${listPlanetNames(m.brideMatched, 'ta')}) & ஆண் (${listPlanetNames(
            m.groomMatched,
            'ta'
          )}) லக்ன தாக்கம் — நெறிமுறை சிந்தனைக்கும் கட்டுப்பாடு/புதுமை போக்கிற்கும் இடையே முரண்பாடு ஏற்படலாம்.`
        : 'இருவரின் லக்னங்களிலும் குரு எதிர் சனி/ராகு மோதல் இல்லை.',
    });
  }

  // 2. Mars vs. Sani (Agni-Manda Clash)
  {
    const m = detectCrossPolarity(brideSig, groomSig, ['mars'], ['saturn']);
    const status: ClashStatus = !m.triggered
      ? 'HARMONIOUS'
      : m.hasDirectOccupancy
      ? 'CLASH'
      : 'CAUTION';
    checks.push({
      id: 'mars_vs_sani',
      titleEn: 'Mars vs. Sani (Agni–Manda Clash)',
      titleTa: 'செவ்வாய் எதிர் சனி (அக்னி–மந்த மோதல்)',
      status,
      bridePlanets: m.brideMatched,
      groomPlanets: m.groomMatched,
      detailEn: m.triggered
        ? `Bride (${listPlanetNames(m.brideMatched, 'en')}) meets Groom (${listPlanetNames(
            m.groomMatched,
            'en'
          )}) — fast, fiery urgency collides with slow, cautious pacing.`
        : 'No Mars vs. Saturn tempo clash across Lagnas.',
      detailTa: m.triggered
        ? `பெண் (${listPlanetNames(m.brideMatched, 'ta')}) & ஆண் (${listPlanetNames(
            m.groomMatched,
            'ta'
          )}) — விரைவான செயல்வேகமும் மெதுவான எச்சரிக்கை போக்கும் நேரடியாக மோதலாம்.`
        : 'லக்ன அளவில் செவ்வாய் எதிர் சனி வேக மோதல் இல்லை.',
    });
  }

  // 3. Mars / Rahu vs. Soft Moon / Venus on Lagna
  {
    const m = detectCrossPolarity(brideSig, groomSig, ['mars', 'rahu'], ['moon', 'venus']);
    const status: ClashStatus = !m.triggered
      ? 'HARMONIOUS'
      : m.hasDirectOccupancy
      ? 'CLASH'
      : 'CAUTION';
    checks.push({
      id: 'mars_rahu_vs_moon_venus',
      titleEn: 'Mars / Rahu vs. Soft Moon / Venus on Lagna',
      titleTa: 'செவ்வாய் / ராகு எதிர் சந்திரன் / சுக்கிரன்',
      status,
      bridePlanets: m.brideMatched,
      groomPlanets: m.groomMatched,
      detailEn: m.triggered
        ? `Bride (${listPlanetNames(m.brideMatched, 'en')}) meets Groom (${listPlanetNames(
            m.groomMatched,
            'en'
          )}) — assertive intensity may overwhelm sensitive emotional expression.`
        : 'No sharp intensity vs. soft emotional polarity on Lagna.',
      detailTa: m.triggered
        ? `பெண் (${listPlanetNames(m.brideMatched, 'ta')}) & ஆண் (${listPlanetNames(
            m.groomMatched,
            'ta'
          )}) — தீவிரமான அணுகுமுறை மென்மையான உணர்வுகளுக்கு அழுத்தம் தரலாம்.`
        : 'தீவிர கிரகங்களுக்கும் மென்மையான சந்திரன்/சுக்கிரனுக்கும் இடையே மோதல் இல்லை.',
    });
  }

  // 4. Sun vs. Sani / Rahu (Authority-Defiance)
  {
    const m = detectCrossPolarity(brideSig, groomSig, ['sun'], ['saturn', 'rahu']);
    const status: ClashStatus = !m.triggered
      ? 'HARMONIOUS'
      : m.hasDirectOccupancy
      ? 'CLASH'
      : 'CAUTION';
    checks.push({
      id: 'sun_vs_sani_rahu',
      titleEn: 'Sun vs. Sani / Rahu (Authority–Defiance)',
      titleTa: 'சூரியன் எதிர் சனி / ராகு (அதிகார முரண்)',
      status,
      bridePlanets: m.brideMatched,
      groomPlanets: m.groomMatched,
      detailEn: m.triggered
        ? `Bride (${listPlanetNames(m.brideMatched, 'en')}) meets Groom (${listPlanetNames(
            m.groomMatched,
            'en'
          )}) — leadership pride and autonomy can trigger stubborn pushback.`
        : 'No Sun vs. Sani/Rahu authority friction across Lagnas.',
      detailTa: m.triggered
        ? `பெண் (${listPlanetNames(m.brideMatched, 'ta')}) & ஆண் (${listPlanetNames(
            m.groomMatched,
            'ta'
          )}) — தலைமை மனப்பான்மைக்கும் சுயாதீன எதிர்ப்பிற்கும் இடையே உரசல் வரலாம்.`
        : 'சூரியன் எதிர் சனி/ராகு அதிகார முரண்பாடு இல்லை.',
    });
  }

  // 5. Ketu vs. Venus / Rahu (Detachment vs. Desire)
  {
    const m = detectCrossPolarity(brideSig, groomSig, ['ketu'], ['venus', 'rahu']);
    const status: ClashStatus = !m.triggered
      ? 'HARMONIOUS'
      : m.bothDirectOccupancy
      ? 'CLASH'
      : 'CAUTION';
    checks.push({
      id: 'ketu_vs_venus_rahu',
      titleEn: 'Ketu vs. Venus / Rahu (Detachment vs. Desire)',
      titleTa: 'கேது எதிர் சுக்கிரன் / ராகு (பற்றின்மை–விருப்பம்)',
      status,
      bridePlanets: m.brideMatched,
      groomPlanets: m.groomMatched,
      detailEn: m.triggered
        ? `Bride (${listPlanetNames(m.brideMatched, 'en')}) meets Groom (${listPlanetNames(
            m.groomMatched,
            'en'
          )}) — inward detachment contrasts with worldly romance and material ambition.`
        : 'No Ketu vs. Venus/Rahu detachment–desire friction on Lagna.',
      detailTa: m.triggered
        ? `பெண் (${listPlanetNames(m.brideMatched, 'ta')}) & ஆண் (${listPlanetNames(
            m.groomMatched,
            'ta'
          )}) — உள்ளார்ந்த பற்றின்மையும் உலகியல் விருப்பங்களும் வேறுபடலாம்.`
        : 'கேது எதிர் சுக்கிரன்/ராகு முரண்பாடு இல்லை.',
    });
  }

  // 6. Mercury vs. Mars / Ketu on Lagna
  {
    const m = detectCrossPolarity(brideSig, groomSig, ['mercury'], ['mars', 'ketu']);
    const status: ClashStatus = !m.triggered
      ? 'HARMONIOUS'
      : m.bothDirectOccupancy
      ? 'CLASH'
      : 'CAUTION';
    checks.push({
      id: 'mercury_vs_mars_ketu',
      titleEn: 'Mercury vs. Mars / Ketu on Lagna',
      titleTa: 'லக்னத்தில் புதன் எதிர் செவ்வாய் / கேது',
      status,
      bridePlanets: m.brideMatched,
      groomPlanets: m.groomMatched,
      detailEn: m.triggered
        ? `Bride (${listPlanetNames(m.brideMatched, 'en')}) meets Groom (${listPlanetNames(
            m.groomMatched,
            'en'
          )}) — analytical dialogue can clash with impulsive speech or abrupt withdrawal.`
        : 'No Mercury vs. Mars/Ketu communication friction on Lagna.',
      detailTa: m.triggered
        ? `பெண் (${listPlanetNames(m.brideMatched, 'ta')}) & ஆண் (${listPlanetNames(
            m.groomMatched,
            'ta'
          )}) — தர்க்கரீதியான உரையாடல் விரைவு/திடீர் விலகலுடன் முரண்படலாம்.`
        : 'புதன் எதிர் செவ்வாய்/கேது தொடர்பு முரண்பாடு இல்லை.',
    });
  }

  // 7. Lagna Axis & Lagna Lord Friendship
  {
    const isEnemyLords = lordRelation === 'ENEMY' || lordRelation === 'BITTER_ENEMY';
    let status: ClashStatus = 'HARMONIOUS';
    if (axisInfo.code === '6/8') {
      status = 'CLASH';
    } else if (axisInfo.code === '2/12' && isEnemyLords) {
      status = 'CLASH';
    } else if (axisInfo.code === '2/12' || isEnemyLords) {
      status = 'CAUTION';
    }

    const bLordNameEn = PLANET_META[brideSig.lagnaLord].nameEn;
    const gLordNameEn = PLANET_META[groomSig.lagnaLord].nameEn;
    const bLordNameTa = PLANET_META[brideSig.lagnaLord].nameTa;
    const gLordNameTa = PLANET_META[groomSig.lagnaLord].nameTa;

    checks.push({
      id: 'lagna_axis_lord_friendship',
      titleEn: 'Lagna Axis & Lagna Lord Friendship',
      titleTa: 'லக்ன அச்சு & லக்னாதிபதி நட்பு',
      status,
      bridePlanets: [brideSig.lagnaLord],
      groomPlanets: [groomSig.lagnaLord],
      detailEn: `${axisInfo.labelEn} with ${bLordNameEn}–${gLordNameEn} (${getNaturalRelationLabel(
        lordRelation,
        'en'
      )}). ${
        status === 'CLASH'
          ? 'Divergent life priorities require conscious structural adjustment.'
          : status === 'CAUTION'
          ? 'Mild asymmetry in outlook; mutual respect keeps alignment steady.'
          : 'Supportive axis and natural lord rapport reinforce shared rhythm.'
      }`,
      detailTa: `${axisInfo.labelTa} — ${bLordNameTa} & ${gLordNameTa} (${getNaturalRelationLabel(
        lordRelation,
        'ta'
      )}). ${
        status === 'CLASH'
          ? 'வாழ்க்கை அணுகுமுறை வேறுபடுவதால் கூடுதல் புரிதல் அவசியம்.'
          : status === 'CAUTION'
          ? 'சிறிய பார்வை வேறுபாடு; பரஸ்பர மரியாதையால் சமநிலை பேணலாம்.'
          : 'லக்ன அச்சும் அதிபதி நட்பும் இணைந்து நல்ல ஆதரவைத் தருகின்றன.'
      }`,
    });
  }

  return { checks, axisInfo, lordRelation };
}

function getOwnedHouses(lord: DrishtiPlanetId, lagnaRasi: RasiIndex): number[] {
  return RASI_LIST.filter((r) => r.lord === lord).map((r) =>
    getDynamicHouseNumber(r.index, lagnaRasi)
  );
}

function scorePhysicalLordship(houses: number[]): { score: number; isYogakaraka: boolean } {
  const ownsKendra = houses.some((h) => h === 4 || h === 7 || h === 10);
  const ownsTrikona = houses.some((h) => h === 5 || h === 9);
  const ownsLagna = houses.includes(1);
  const owns6 = houses.includes(6);
  const owns8 = houses.includes(8);
  const owns12 = houses.includes(12);
  const owns3 = houses.includes(3);
  const owns11 = houses.includes(11);
  const owns2 = houses.includes(2);

  const isYogakaraka = ownsKendra && ownsTrikona;

  if (isYogakaraka) {
    return { score: 4.0, isYogakaraka: true };
  }
  if (ownsLagna) {
    let s = 3.0;
    if (owns8) s -= 0.4;
    if (owns6) s -= 0.3;
    return { score: s, isYogakaraka: false };
  }
  if (ownsTrikona) {
    let s = 2.8;
    if (owns8 || owns12) s -= 0.8;
    if (owns6) s -= 0.6;
    return { score: s, isYogakaraka: false };
  }

  const dusthanaCount = Number(owns6) + Number(owns8) + Number(owns12);
  if (dusthanaCount >= 2) {
    return { score: -3.2, isYogakaraka: false };
  }
  if (owns8) {
    return { score: owns3 || owns11 ? -2.4 : -2.0, isYogakaraka: false };
  }
  if (owns6 && (owns3 || owns11)) {
    return { score: -2.2, isYogakaraka: false };
  }
  if (owns12 && owns3) {
    return { score: -2.2, isYogakaraka: false };
  }
  if (owns6 || owns12) {
    // Owns a Kendra or 2nd alongside 6th/12th -> mixed leaning tough
    return { score: ownsKendra ? -0.4 : -1.8, isYogakaraka: false };
  }
  if (ownsKendra) {
    return { score: 0.9, isYogakaraka: false };
  }
  if (owns2 || owns11) {
    return { score: owns3 ? -0.5 : 0.4, isYogakaraka: false };
  }
  if (owns3) {
    return { score: -1.4, isYogakaraka: false };
  }
  return { score: 0, isYogakaraka: false };
}

function scoreDignity(dignity: DignityType): number {
  switch (dignity) {
    case 'exalted':
      return 1.3;
    case 'moolatrikona':
      return 1.1;
    case 'own':
      return 0.9;
    case 'friendly':
      return 0.35;
    case 'neutral':
      return 0;
    case 'enemy':
      return -0.55;
    case 'debilitated':
      return -1.3;
    default:
      return 0;
  }
}

/**
 * Functional Mahadasha rating specifically tailored to a chart's own Lagna:
 * evaluates Yogakaraka / Trikona / Kendra vs. 3/6/8/12 Dusthana lordship, natal house placement,
 * 7-tier dignity, and Rahu/Ketu sign dispositor strength.
 */
export function rateMahadashaForLagna(lord: DashaLordId, chart: ChartData): DashaRatingDetail {
  const lagnaRasi = chart.positions.lagna.rasi;
  const pos = chart.positions[lord];
  const placedHouse = getDynamicHouseNumber(pos.rasi, lagnaRasi);

  if (lord === 'rahu' || lord === 'ketu') {
    const dispositor = RASI_LIST[pos.rasi].lord as DrishtiPlanetId;
    const dispDetail = rateMahadashaForLagna(dispositor, chart);
    let nodeHouseScore = 0;
    if (placedHouse === 3 || placedHouse === 6 || placedHouse === 10 || placedHouse === 11) {
      nodeHouseScore = 1.4;
    } else if (placedHouse === 1 || placedHouse === 5 || placedHouse === 9) {
      nodeHouseScore = 0.7;
    } else if (placedHouse === 4 || placedHouse === 7) {
      nodeHouseScore = 0.2;
    } else if (placedHouse === 8 || placedHouse === 12) {
      nodeHouseScore = -1.9;
    } else {
      nodeHouseScore = -0.3;
    }

    const total = dispDetail.score * 0.65 + nodeHouseScore;
    const rating: DashaFunctionalRating =
      total >= 1.15 ? 'FAVORABLE' : total <= -1.0 ? 'UNFAVORABLE' : 'MIXED';
    return {
      rating,
      score: Number(total.toFixed(2)),
      ownedHouses: [],
      isYogakaraka: false,
    };
  }

  const ownedHouses = getOwnedHouses(lord, lagnaRasi);
  const { score: lordScore, isYogakaraka } = scorePhysicalLordship(ownedHouses);

  let housePlacementScore = 0;
  if (
    placedHouse === 1 ||
    placedHouse === 5 ||
    placedHouse === 9 ||
    placedHouse === 10 ||
    placedHouse === 11
  ) {
    housePlacementScore = 0.9;
  } else if (placedHouse === 4 || placedHouse === 7 || placedHouse === 2) {
    housePlacementScore = 0.35;
  } else if (placedHouse === 6 || placedHouse === 8 || placedHouse === 12) {
    housePlacementScore =
      pos.dignity === 'own' || pos.dignity === 'exalted' ? -0.4 : -1.15;
  }

  const digScore = scoreDignity(pos.dignity);
  const total = lordScore + housePlacementScore + digScore;

  const rating: DashaFunctionalRating =
    total >= 1.15 ? 'FAVORABLE' : total <= -1.0 ? 'UNFAVORABLE' : 'MIXED';

  return {
    rating,
    score: Number(total.toFixed(2)),
    ownedHouses,
    isYogakaraka,
  };
}

function findMahadashaAt(dasha: VimshottariResult, timeMs: number): MahadashaNode {
  for (const md of dasha.mahadashas) {
    if (timeMs >= md.startDate.getTime() && timeMs < md.endDate.getTime()) {
      return md;
    }
  }
  if (timeMs < dasha.mahadashas[0].startDate.getTime()) {
    return dasha.mahadashas[0];
  }
  return dasha.mahadashas[dasha.mahadashas.length - 1];
}

function getCurrentDashaBrief(
  chart: ChartData,
  dasha: VimshottariResult,
  nowDate: Date
): CurrentDashaBrief | null {
  const nowMs = nowDate.getTime();
  const md = dasha.mahadashas.find(
    (m) => nowMs >= m.startDate.getTime() && nowMs < m.endDate.getTime()
  );
  if (!md) return null;
  const bd =
    md.bhuktis.find((b) => nowMs >= b.startDate.getTime() && nowMs < b.endDate.getTime()) ??
    md.bhuktis[0];
  if (!bd) return null;
  const rated = rateMahadashaForLagna(md.lord, chart);
  return {
    mahaLord: md.lord,
    bhuktiLord: bd.lord,
    rating: rated.rating,
    mahaEndDate: md.endDate,
  };
}

function buildPartnerTrack(
  chart: ChartData,
  dasha: VimshottariResult,
  windowStartMs: number,
  windowEndMs: number
): PartnerTrackBlock[] {
  const spanMs = windowEndMs - windowStartMs;
  const blocks: PartnerTrackBlock[] = [];
  for (const md of dasha.mahadashas) {
    const s = Math.max(windowStartMs, md.startDate.getTime());
    const e = Math.min(windowEndMs, md.endDate.getTime());
    if (e - s < 15 * MS_PER_DAY) continue;
    const rated = rateMahadashaForLagna(md.lord, chart);
    blocks.push({
      id: `${md.lord}-${s}`,
      lord: md.lord,
      rating: rated.rating,
      startDate: new Date(s),
      endDate: new Date(e),
      startOffsetPct: ((s - windowStartMs) / spanMs) * 100,
      widthPct: ((e - s) / spanMs) * 100,
    });
  }
  return blocks;
}

function classifyParallelTier(
  brideRating: DashaFunctionalRating,
  groomRating: DashaFunctionalRating
): { tier: ParallelSegmentTier; weight: number } {
  if (brideRating === 'FAVORABLE' && groomRating === 'FAVORABLE') {
    return { tier: 'BOTH_FAVORABLE', weight: 1.0 };
  }
  if (brideRating === 'UNFAVORABLE' && groomRating === 'UNFAVORABLE') {
    return { tier: 'DOUBLE_CHALLENGING', weight: 0.0 };
  }
  if (brideRating === 'UNFAVORABLE' || groomRating === 'UNFAVORABLE') {
    return { tier: 'ASYMMETRIC_CLASH', weight: 0.35 };
  }
  return { tier: 'HARMONIOUS_MIXED', weight: 0.72 };
}

interface TransitionEvent {
  fromLord: DashaLordId;
  toLord: DashaLordId;
  timeMs: number;
}

function extractTransitions(dasha: VimshottariResult): TransitionEvent[] {
  const events: TransitionEvent[] = [];
  for (let i = 0; i < dasha.mahadashas.length - 1; i++) {
    const curr = dasha.mahadashas[i];
    const next = dasha.mahadashas[i + 1];
    events.push({
      fromLord: curr.lord,
      toLord: next.lord,
      timeMs: curr.endDate.getTime(),
    });
  }
  return events;
}

/**
 * Slices overlapping Bride & Groom Mahadasha segments across a 30-year marriage window
 * (`matchStartYear` to `matchStartYear + 30`), computes weighted Dasha alignment %,
 * asymmetric clashes (>= 0.25 yr), double challenging windows (>= 0.25 yr),
 * and Dasha Sandhi overlaps (<= 12 months; < 6 mos SEVERE, 6-12 mos MODERATE).
 */
export function computeParallelDashaTimeline(
  brideChart: ChartData,
  groomChart: ChartData,
  brideDasha: VimshottariResult,
  groomDasha: VimshottariResult,
  matchStartYear: number
): ParallelDashaAnalysis {
  const clampedStart = Math.max(1980, Math.min(2060, Math.round(matchStartYear)));
  const matchEndYear = clampedStart + 30;
  const windowStartMs = Date.UTC(clampedStart, 0, 1);
  const windowEndMs = Date.UTC(matchEndYear, 0, 1);
  const spanMs = windowEndMs - windowStartMs;

  // Collect all unique Mahadasha boundary timestamps inside [windowStartMs, windowEndMs]
  const rawBoundaries: number[] = [windowStartMs, windowEndMs];
  for (const md of brideDasha.mahadashas) {
    const s = md.startDate.getTime();
    const e = md.endDate.getTime();
    if (s > windowStartMs && s < windowEndMs) rawBoundaries.push(s);
    if (e > windowStartMs && e < windowEndMs) rawBoundaries.push(e);
  }
  for (const md of groomDasha.mahadashas) {
    const s = md.startDate.getTime();
    const e = md.endDate.getTime();
    if (s > windowStartMs && s < windowEndMs) rawBoundaries.push(s);
    if (e > windowStartMs && e < windowEndMs) rawBoundaries.push(e);
  }

  rawBoundaries.sort((a, b) => a - b);
  const boundaries: number[] = [];
  for (const t of rawBoundaries) {
    if (boundaries.length === 0 || t - boundaries[boundaries.length - 1] > 1000) {
      boundaries.push(t);
    }
  }

  // Pre-cache functional ratings per lord for each partner
  const brideRatings = new Map<DashaLordId, DashaFunctionalRating>();
  const groomRatings = new Map<DashaLordId, DashaFunctionalRating>();
  for (const lord of GRAHA_ORDER) {
    brideRatings.set(lord, rateMahadashaForLagna(lord, brideChart).rating);
    groomRatings.set(lord, rateMahadashaForLagna(lord, groomChart).rating);
  }

  const segments: ParallelDashaSegment[] = [];
  let weightedDays = 0;
  let totalDays = 0;

  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    const durationDays = (segEnd - segStart) / MS_PER_DAY;
    // Ignore tiny slivers (< 15 days)
    if (durationDays < 15) continue;

    const midMs = (segStart + segEnd) / 2;
    const brideMd = findMahadashaAt(brideDasha, midMs);
    const groomMd = findMahadashaAt(groomDasha, midMs);

    const brideRating = brideRatings.get(brideMd.lord) ?? 'MIXED';
    const groomRating = groomRatings.get(groomMd.lord) ?? 'MIXED';
    const { tier, weight } = classifyParallelTier(brideRating, groomRating);

    weightedDays += durationDays * weight;
    totalDays += durationDays;

    segments.push({
      id: `seg-${i}-${brideMd.lord}-${groomMd.lord}`,
      startDate: new Date(segStart),
      endDate: new Date(segEnd),
      durationDays,
      durationYears: Number((durationDays / DAYS_PER_YEAR).toFixed(2)),
      startOffsetPct: ((segStart - windowStartMs) / spanMs) * 100,
      widthPct: ((segEnd - segStart) / spanMs) * 100,
      brideLord: brideMd.lord,
      brideRating,
      groomLord: groomMd.lord,
      groomRating,
      tier,
    });
  }

  const dashaAlignmentPercent =
    totalDays > 0 ? Math.max(0, Math.min(100, Math.round((weightedDays / totalDays) * 100))) : 0;

  const asymmetricClashes = segments.filter(
    (s) => s.tier === 'ASYMMETRIC_CLASH' && s.durationYears >= 0.25
  );
  const doubleChallengingWindows = segments.filter(
    (s) => s.tier === 'DOUBLE_CHALLENGING' && s.durationYears >= 0.25
  );

  // Dasha Sandhi Overlaps (transitions within <= 12 months inside the 30-year window)
  const brideTransitions = extractTransitions(brideDasha);
  const groomTransitions = extractTransitions(groomDasha);
  const sandhiOverlaps: DashaSandhiOverlap[] = [];

  for (const bt of brideTransitions) {
    for (const gt of groomTransitions) {
      const bInWindow = bt.timeMs >= windowStartMs && bt.timeMs <= windowEndMs;
      const gInWindow = gt.timeMs >= windowStartMs && gt.timeMs <= windowEndMs;
      if (!bInWindow && !gInWindow) continue;

      const monthsApart = Math.abs(bt.timeMs - gt.timeMs) / (DAYS_PER_MONTH * MS_PER_DAY);
      if (monthsApart <= 12) {
        sandhiOverlaps.push({
          id: `sandhi-${bt.fromLord}-${bt.toLord}-${gt.fromLord}-${gt.toLord}-${bt.timeMs}`,
          severity: monthsApart < 6 ? 'SEVERE' : 'MODERATE',
          brideFromLord: bt.fromLord,
          brideToLord: bt.toLord,
          brideTransitionDate: new Date(bt.timeMs),
          groomFromLord: gt.fromLord,
          groomToLord: gt.toLord,
          groomTransitionDate: new Date(gt.timeMs),
          monthsApart: Number(monthsApart.toFixed(1)),
        });
      }
    }
  }

  sandhiOverlaps.sort(
    (a, b) =>
      a.brideTransitionDate.getTime() +
      a.groomTransitionDate.getTime() -
      (b.brideTransitionDate.getTime() + b.groomTransitionDate.getTime())
  );

  return {
    matchStartYear: clampedStart,
    matchEndYear,
    windowStart: new Date(windowStartMs),
    windowEnd: new Date(windowEndMs),
    segments,
    brideTrack: buildPartnerTrack(brideChart, brideDasha, windowStartMs, windowEndMs),
    groomTrack: buildPartnerTrack(groomChart, groomDasha, windowStartMs, windowEndMs),
    dashaAlignmentPercent,
    asymmetricClashes,
    doubleChallengingWindows,
    sandhiOverlaps,
  };
}

/**
 * Full Mode 3 Structural Lagna Compatibility & 30-Year Parallel Dasha Analysis.
 */
export function computePoruthamAnalysis(
  brideChart: ChartData,
  groomChart: ChartData,
  brideDasha: VimshottariResult,
  groomDasha: VimshottariResult,
  matchStartYear: number,
  nowDate: Date = new Date()
): PoruthamResult {
  const brideSignature = buildLagnaSignature(brideChart);
  const groomSignature = buildLagnaSignature(groomChart);

  const { checks, axisInfo, lordRelation } = evaluateAllSevenClashes(
    brideSignature,
    groomSignature
  );

  const nonHarmoniousChecks = checks.filter((c) => c.status !== 'HARMONIOUS');
  const clashCount = checks.filter((c) => c.status === 'CLASH').length;
  const cautionCount = checks.filter((c) => c.status === 'CAUTION').length;
  const lagnaHarmonyScore = checks.length - nonHarmoniousChecks.length;

  const parallelDasha = computeParallelDashaTimeline(
    brideChart,
    groomChart,
    brideDasha,
    groomDasha,
    matchStartYear
  );

  const brideCurrentDasha = getCurrentDashaBrief(brideChart, brideDasha, nowDate);
  const groomCurrentDasha = getCurrentDashaBrief(groomChart, groomDasha, nowDate);

  let overallStatus: OverallPoruthamStatus = 'MODERATE';
  if (
    clashCount === 0 &&
    lagnaHarmonyScore >= 5 &&
    parallelDasha.dashaAlignmentPercent >= 62
  ) {
    overallStatus = 'STRONG';
  } else if (
    clashCount >= 3 ||
    parallelDasha.dashaAlignmentPercent < 42 ||
    (clashCount >= 2 && parallelDasha.dashaAlignmentPercent < 55)
  ) {
    overallStatus = 'CHALLENGING';
  }

  return {
    overallStatus,
    lagnaHarmonyScore,
    clashCount,
    cautionCount,
    dashaAlignmentPercent: parallelDasha.dashaAlignmentPercent,
    sandhiCount: parallelDasha.sandhiOverlaps.length,
    brideSignature,
    groomSignature,
    brideCurrentDasha,
    groomCurrentDasha,
    axisInfo,
    lordRelation,
    checks,
    nonHarmoniousChecks,
    parallelDasha,
  };
}
