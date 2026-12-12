export type PlanetId =
  | 'lagna'
  | 'sun'
  | 'moon'
  | 'mars'
  | 'mercury'
  | 'jupiter'
  | 'venus'
  | 'saturn'
  | 'rahu'
  | 'ketu';

export type GrahaId = Exclude<PlanetId, 'lagna'>;

export type DashaLordId = Exclude<PlanetId, 'lagna'>;

export type DrishtiPlanetId =
  | 'sun'
  | 'moon'
  | 'mars'
  | 'mercury'
  | 'jupiter'
  | 'venus'
  | 'saturn';

export type RasiIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type AyanamsaType = 'thirukanidha' | 'kp' | 'raman';

export type NodeType = 'true' | 'mean';

export type Language = 'en' | 'ta';

export type ThemeMode = 'light' | 'dark';

export type ThemePaletteId =
  | 'celestial_gold'
  | 'vedic_saffron'
  | 'emerald_panchangam'
  | 'navaratna_sapphire'
  | 'mystic_amethyst';

export type DignityType =
  | 'exalted'
  | 'moolatrikona'
  | 'own'
  | 'friendly'
  | 'neutral'
  | 'enemy'
  | 'debilitated'
  | 'none';

export type AppMode = 'birth' | 'panchangam' | 'porutham' | 'sandbox' | 'study';

export type VargaChartId =
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D7'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D60';

export interface CityPreset {
  id: string;
  nameEn: string;
  nameTa: string;
  regionLabelEn?: string;
  regionLabelTa?: string;
  group?: 'india' | 'global';
  lat: number;
  lon: number;
  tzOffset: string; // e.g. "+05:30"
  ianaTimezone: string; // e.g. "Asia/Kolkata"
}

export interface GeocodingCityResult {
  id: string;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface SavedProfile {
  id: string;
  name: string;
  notes?: string;
  dob: string; // YYYY-MM-DD
  tob: string; // HH:MM:SS
  tz: number; // numeric UTC offset in minutes (e.g. 330 for +05:30, -240 for -04:00)
  ianaTimezone: string;
  city: string;
  lat: number;
  lon: number;
  ayanamsa: AyanamsaType;
  node: NodeType;
  isPinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DmsAngle {
  degrees: number;
  minutes: number;
  seconds: number;
}

export interface PlanetPosition {
  id: PlanetId;
  tropicalLon: number;
  siderealLon: number;
  rasi: RasiIndex;
  degreeInRasi: number;
  dms: DmsAngle;
  nakshatraIndex: number; // 0..26
  pada: 1 | 2 | 3 | 4;
  nakshatraLord: DashaLordId;
  dignity: DignityType;
  isRetrograde: boolean;
  isCombust: boolean;
  isVargottama: boolean;
  parivartanaWith: PlanetId | null;
}

export interface ChartData {
  dateUtc: Date;
  lat: number;
  lon: number;
  ayanamsaType: AyanamsaType;
  ayanamsaValue: number;
  nodeType: NodeType;
  positions: Record<PlanetId, PlanetPosition>;
  orderedPositions: PlanetPosition[];
  parivartanaPairs: Array<[PlanetId, PlanetId]>;
}

export interface PranaNode {
  id: string;
  lord: DashaLordId;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  isActive: boolean;
}

export interface SookshmaNode {
  id: string;
  lord: DashaLordId;
  startDate: Date;
  endDate: Date;
  rawStartDate: Date;
  rawEndDate: Date;
  durationDays: number;
  isActive: boolean;
}

export interface AntaramNode {
  id: string;
  lord: DashaLordId;
  startDate: Date;
  endDate: Date;
  rawStartDate?: Date;
  rawEndDate?: Date;
  durationDays: number;
  isActive: boolean;
}

export interface BhuktiNode {
  id: string;
  lord: DashaLordId;
  startDate: Date;
  endDate: Date;
  durationDays: number;
  isActive: boolean;
  antarams: AntaramNode[];
}

export interface MahadashaNode {
  id: string;
  lord: DashaLordId;
  startDate: Date;
  endDate: Date;
  durationYears: number;
  isActive: boolean;
  bhuktis: BhuktiNode[];
}

export interface VimshottariResult {
  birthNakshatraIndex: number;
  birthPada: 1 | 2 | 3 | 4;
  startingLord: DashaLordId;
  balanceYears: number;
  balanceMonths: number;
  balanceDays: number;
  mahadashas: MahadashaNode[];
  activeMahadasha: MahadashaNode | null;
  activeBhukti: BhuktiNode | null;
  activeAntaram: AntaramNode | null;
}

export type PlacementMap = Partial<Record<PlanetId, RasiIndex>>;

export interface ImpossibilityIssue {
  pair: ['sun', 'mercury'] | ['sun', 'venus'];
  planet1: PlanetId;
  rasi1: RasiIndex;
  planet2: PlanetId;
  rasi2: RasiIndex;
  signDistance: number;
  maxAllowedDistance: number;
  maxElongationDeg: number;
}

export interface MismatchedPlanetInfo {
  planetId: PlanetId;
  targetRasi: RasiIndex;
  actualRasi: RasiIndex;
}

export interface SearchMatchWindow {
  id: string;
  startUtc: Date;
  endUtc: Date;
  midpointUtc: Date;
  matchedCount: number;
  totalPlaced: number;
  isExact: boolean;
  mismatches: MismatchedPlanetInfo[];
  hasLagnaWindow: boolean;
}

export interface SearchProgress {
  percent: number;
  phase: string;
  matchesFound: number;
}

export interface SearchResultSummary {
  windows: SearchMatchWindow[];
  usedPartialFallback: boolean;
  totalPlaced: number;
  bestMatchedCount: number;
  truncated: boolean;
  elapsedMs: number;
}

export type MajorTransitPlanetId = 'saturn' | 'jupiter' | 'rahu' | 'mars';

export type TransitOverlayPlanetId = MajorTransitPlanetId | 'ketu';

export type SaniStatusKey =
  | 'ezharai_viraya'
  | 'ezharai_janma'
  | 'ezharai_pada'
  | 'ardhastama'
  | 'kandaka'
  | 'ashtama';

export interface MajorTransitCardData {
  planetId: MajorTransitPlanetId;
  siderealLon: number;
  rasi: RasiIndex;
  degreeInRasi: number;
  dms: DmsAngle;
  nakshatraIndex: number;
  pada: 1 | 2 | 3 | 4;
  isRetrograde: boolean;
  houseFromMoon: number; // 1..12
  saniStatus: SaniStatusKey | null; // Strictly populated ONLY for Saturn
  entryDateUtc: Date;
  exitDateUtc: Date;
  ketuOppositeRasi?: RasiIndex; // Populated only for Rahu
}

export interface MajorTransitsResult {
  targetDateUtc: Date;
  ayanamsaType: AyanamsaType;
  nodeType: NodeType;
  natalMoonRasi: RasiIndex;
  cards: [
    MajorTransitCardData,
    MajorTransitCardData,
    MajorTransitCardData,
    MajorTransitCardData,
  ];
}

export interface TransitOverlayItem {
  planetId: TransitOverlayPlanetId;
  rasi: RasiIndex;
  isRetrograde: boolean;
}

