import type {
  AppMode,
  AyanamsaType,
  CityPreset,
  DashaLordId,
  DignityType,
  Language,
  NodeType,
  PlanetId,
  RasiIndex,
  ThemePaletteId,
  VargaChartId,
} from '../types/astrology';

export interface PlanetMeta {
  id: PlanetId;
  nameEn: string;
  shortEn: string;
  nameTa: string;
  shortTa: string;
  symbol: string;
  badgeClass: string;
  dotClass: string;
  accentHex: string;
  // Explicit hex colors for crash-free html2canvas export card (avoiding Tailwind v4 oklch)
  exportLightBg: string;
  exportLightText: string;
  exportLightBorder: string;
  exportDarkBg: string;
  exportDarkText: string;
  exportDarkBorder: string;
}

export const PLANET_ORDER: PlanetId[] = [
  'lagna',
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
];

export const GRAHA_ORDER: DashaLordId[] = [
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn',
  'rahu',
  'ketu',
];

export const PLANET_META: Record<PlanetId, PlanetMeta> = {
  lagna: {
    id: 'lagna',
    nameEn: 'Ascendant',
    shortEn: 'Asc',
    nameTa: 'லக்னம்',
    shortTa: 'ல',
    symbol: 'Asc',
    badgeClass:
      'bg-gradient-to-r from-cyan-50 to-amber-50 text-cyan-900 border border-cyan-400/80 ring-1 ring-amber-300/60 dark:from-cyan-500/20 dark:to-amber-500/15 dark:text-cyan-200 dark:border-cyan-400/40 dark:ring-amber-400/30',
    dotClass: 'bg-cyan-500',
    accentHex: '#0891b2',
    exportLightBg: '#ECFEFF',
    exportLightText: '#164E63',
    exportLightBorder: '#22D3EE',
    exportDarkBg: 'rgba(6, 182, 212, 0.18)',
    exportDarkText: '#A5F3FC',
    exportDarkBorder: 'rgba(34, 211, 238, 0.45)',
  },
  sun: {
    id: 'sun',
    nameEn: 'Sun',
    shortEn: 'Su',
    nameTa: 'சூரியன்',
    shortTa: 'சூ',
    symbol: '☉',
    badgeClass:
      'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35',
    dotClass: 'bg-amber-500',
    accentHex: '#d97706',
    exportLightBg: '#FEF3C7',
    exportLightText: '#78350F',
    exportLightBorder: '#FCD34D',
    exportDarkBg: 'rgba(245, 158, 11, 0.16)',
    exportDarkText: '#FCD34D',
    exportDarkBorder: 'rgba(245, 158, 11, 0.38)',
  },
  moon: {
    id: 'moon',
    nameEn: 'Moon',
    shortEn: 'Mo',
    nameTa: 'சந்திரன்',
    shortTa: 'சந்',
    symbol: '☽',
    badgeClass:
      'bg-indigo-100 text-indigo-900 border border-indigo-300 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/35',
    dotClass: 'bg-indigo-500',
    accentHex: '#4f46e5',
    exportLightBg: '#E0E7FF',
    exportLightText: '#312E81',
    exportLightBorder: '#A5B4FC',
    exportDarkBg: 'rgba(99, 102, 241, 0.16)',
    exportDarkText: '#A5B4FC',
    exportDarkBorder: 'rgba(99, 102, 241, 0.38)',
  },
  mars: {
    id: 'mars',
    nameEn: 'Mars',
    shortEn: 'Ma',
    nameTa: 'செவ்வாய்',
    shortTa: 'செ',
    symbol: '♂',
    badgeClass:
      'bg-rose-100 text-red-900 border border-red-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35',
    dotClass: 'bg-red-500',
    accentHex: '#dc2626',
    exportLightBg: '#FFE4E6',
    exportLightText: '#7F1D1D',
    exportLightBorder: '#FCA5A5',
    exportDarkBg: 'rgba(244, 63, 94, 0.16)',
    exportDarkText: '#FDA4AF',
    exportDarkBorder: 'rgba(244, 63, 94, 0.38)',
  },
  mercury: {
    id: 'mercury',
    nameEn: 'Mercury',
    shortEn: 'Me',
    nameTa: 'புதன்',
    shortTa: 'பு',
    symbol: '☿',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35',
    dotClass: 'bg-emerald-500',
    accentHex: '#059669',
    exportLightBg: '#D1FAE5',
    exportLightText: '#064E3B',
    exportLightBorder: '#6EE7B7',
    exportDarkBg: 'rgba(16, 185, 129, 0.16)',
    exportDarkText: '#6EE7B7',
    exportDarkBorder: 'rgba(16, 185, 129, 0.38)',
  },
  jupiter: {
    id: 'jupiter',
    nameEn: 'Jupiter',
    shortEn: 'Ju',
    nameTa: 'குரு',
    shortTa: 'கு',
    symbol: '♃',
    badgeClass:
      'bg-yellow-100 text-yellow-900 border border-yellow-400 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border-yellow-500/35',
    dotClass: 'bg-yellow-500',
    accentHex: '#ca8a04',
    exportLightBg: '#FEF9C3',
    exportLightText: '#713F12',
    exportLightBorder: '#FACC15',
    exportDarkBg: 'rgba(234, 179, 8, 0.16)',
    exportDarkText: '#FDE047',
    exportDarkBorder: 'rgba(234, 179, 8, 0.38)',
  },
  venus: {
    id: 'venus',
    nameEn: 'Venus',
    shortEn: 'Ve',
    nameTa: 'சுக்கிரன்',
    shortTa: 'சுக்',
    symbol: '♀',
    badgeClass:
      'bg-pink-100 text-pink-900 border border-pink-300 dark:bg-pink-500/15 dark:text-pink-300 dark:border-pink-500/35',
    dotClass: 'bg-pink-500',
    accentHex: '#db2777',
    exportLightBg: '#FCE7F3',
    exportLightText: '#831843',
    exportLightBorder: '#F9A8D4',
    exportDarkBg: 'rgba(236, 72, 153, 0.16)',
    exportDarkText: '#F9A8D4',
    exportDarkBorder: 'rgba(236, 72, 153, 0.38)',
  },
  saturn: {
    id: 'saturn',
    nameEn: 'Saturn',
    shortEn: 'Sa',
    nameTa: 'சனி',
    shortTa: 'சனி',
    symbol: '♄',
    badgeClass:
      'bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/35',
    dotClass: 'bg-blue-600',
    accentHex: '#2563eb',
    exportLightBg: '#DBEAFE',
    exportLightText: '#1E3A8A',
    exportLightBorder: '#93C5FD',
    exportDarkBg: 'rgba(59, 130, 246, 0.16)',
    exportDarkText: '#93C5FD',
    exportDarkBorder: 'rgba(59, 130, 246, 0.38)',
  },
  rahu: {
    id: 'rahu',
    nameEn: 'Rahu',
    shortEn: 'Ra',
    nameTa: 'ராகு',
    shortTa: 'ரா',
    symbol: '☊',
    badgeClass:
      'bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/35',
    dotClass: 'bg-violet-600',
    accentHex: '#7c3aed',
    exportLightBg: '#EDE9FE',
    exportLightText: '#4C1D95',
    exportLightBorder: '#C4B5FD',
    exportDarkBg: 'rgba(139, 92, 246, 0.16)',
    exportDarkText: '#C4B5FD',
    exportDarkBorder: 'rgba(139, 92, 246, 0.38)',
  },
  ketu: {
    id: 'ketu',
    nameEn: 'Ketu',
    shortEn: 'Ke',
    nameTa: 'கேது',
    shortTa: 'கே',
    symbol: '☋',
    badgeClass:
      'bg-teal-100 text-teal-900 border border-teal-300 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/35',
    dotClass: 'bg-teal-600',
    accentHex: '#0d9488',
    exportLightBg: '#CCFBF1',
    exportLightText: '#134E4A',
    exportLightBorder: '#5EEAD4',
    exportDarkBg: 'rgba(20, 184, 166, 0.16)',
    exportDarkText: '#5EEAD4',
    exportDarkBorder: 'rgba(20, 184, 166, 0.38)',
  },
};

export interface RasiMeta {
  index: RasiIndex;
  nameEn: string;
  nameTa: string;
  shortEn: string;
  lord: DashaLordId;
  gridRow: number; // 1..4
  gridCol: number; // 1..4
}

/**
 * Classic South Indian 4x4 fixed Rasi clockwise layout:
 * Row 1 (L->R): Pisces (11), Aries (0), Taurus (1), Gemini (2)
 * Col 4 (T->B): Cancer (3), Leo (4), Virgo (5)
 * Row 4 (R->L): Libra (6), Scorpio (7), Sagittarius (8), Capricorn (9)
 * Col 1 (B->T): Aquarius (10)
 */
export const RASI_LIST: RasiMeta[] = [
  { index: 0, nameEn: 'Aries', nameTa: 'மேஷம்', shortEn: 'Ari', lord: 'mars', gridRow: 1, gridCol: 2 },
  { index: 1, nameEn: 'Taurus', nameTa: 'ரிஷபம்', shortEn: 'Tau', lord: 'venus', gridRow: 1, gridCol: 3 },
  { index: 2, nameEn: 'Gemini', nameTa: 'மிதுனம்', shortEn: 'Gem', lord: 'mercury', gridRow: 1, gridCol: 4 },
  { index: 3, nameEn: 'Cancer', nameTa: 'கடகம்', shortEn: 'Can', lord: 'moon', gridRow: 2, gridCol: 4 },
  { index: 4, nameEn: 'Leo', nameTa: 'சிம்மம்', shortEn: 'Leo', lord: 'sun', gridRow: 3, gridCol: 4 },
  { index: 5, nameEn: 'Virgo', nameTa: 'கன்னி', shortEn: 'Vir', lord: 'mercury', gridRow: 4, gridCol: 4 },
  { index: 6, nameEn: 'Libra', nameTa: 'துலாம்', shortEn: 'Lib', lord: 'venus', gridRow: 4, gridCol: 3 },
  { index: 7, nameEn: 'Scorpio', nameTa: 'விருச்சிகம்', shortEn: 'Sco', lord: 'mars', gridRow: 4, gridCol: 2 },
  { index: 8, nameEn: 'Sagittarius', nameTa: 'தனுசு', shortEn: 'Sag', lord: 'jupiter', gridRow: 4, gridCol: 1 },
  { index: 9, nameEn: 'Capricorn', nameTa: 'மகரம்', shortEn: 'Cap', lord: 'saturn', gridRow: 3, gridCol: 1 },
  { index: 10, nameEn: 'Aquarius', nameTa: 'கும்பம்', shortEn: 'Aqu', lord: 'saturn', gridRow: 2, gridCol: 1 },
  { index: 11, nameEn: 'Pisces', nameTa: 'மீனம்', shortEn: 'Pis', lord: 'jupiter', gridRow: 1, gridCol: 1 },
];

export interface NakshatraMeta {
  index: number;
  nameEn: string;
  nameTa: string;
  lord: DashaLordId;
}

export const DASHA_SEQUENCE: Array<{ lord: DashaLordId; years: number }> = [
  { lord: 'ketu', years: 7 },
  { lord: 'venus', years: 20 },
  { lord: 'sun', years: 6 },
  { lord: 'moon', years: 10 },
  { lord: 'mars', years: 7 },
  { lord: 'rahu', years: 18 },
  { lord: 'jupiter', years: 16 },
  { lord: 'saturn', years: 19 },
  { lord: 'mercury', years: 17 },
];

export const NAKSHATRA_LIST: NakshatraMeta[] = [
  { index: 0, nameEn: 'Ashwini', nameTa: 'அசுவினி', lord: 'ketu' },
  { index: 1, nameEn: 'Bharani', nameTa: 'பரணி', lord: 'venus' },
  { index: 2, nameEn: 'Krittika', nameTa: 'கார்த்திகை', lord: 'sun' },
  { index: 3, nameEn: 'Rohini', nameTa: 'ரோகிணி', lord: 'moon' },
  { index: 4, nameEn: 'Mrigashirsha', nameTa: 'மிருகசீரிஷம்', lord: 'mars' },
  { index: 5, nameEn: 'Ardra', nameTa: 'திருவாதிரை', lord: 'rahu' },
  { index: 6, nameEn: 'Punarvasu', nameTa: 'புனர்பூசம்', lord: 'jupiter' },
  { index: 7, nameEn: 'Pushya', nameTa: 'பூசம்', lord: 'saturn' },
  { index: 8, nameEn: 'Ashlesha', nameTa: 'ஆயில்யம்', lord: 'mercury' },
  { index: 9, nameEn: 'Magha', nameTa: 'மகம்', lord: 'ketu' },
  { index: 10, nameEn: 'Purva Phalguni', nameTa: 'பூரம்', lord: 'venus' },
  { index: 11, nameEn: 'Uttara Phalguni', nameTa: 'உத்திரம்', lord: 'sun' },
  { index: 12, nameEn: 'Hasta', nameTa: 'அஸ்தம்', lord: 'moon' },
  { index: 13, nameEn: 'Chitra', nameTa: 'சித்திரை', lord: 'mars' },
  { index: 14, nameEn: 'Swati', nameTa: 'சுவாதி', lord: 'rahu' },
  { index: 15, nameEn: 'Vishakha', nameTa: 'விசாகம்', lord: 'jupiter' },
  { index: 16, nameEn: 'Anuradha', nameTa: 'அனுஷம்', lord: 'saturn' },
  { index: 17, nameEn: 'Jyeshtha', nameTa: 'கேட்டை', lord: 'mercury' },
  { index: 18, nameEn: 'Mula', nameTa: 'மூலம்', lord: 'ketu' },
  { index: 19, nameEn: 'Purva Ashadha', nameTa: 'பூராடம்', lord: 'venus' },
  { index: 20, nameEn: 'Uttara Ashadha', nameTa: 'உத்திராடம்', lord: 'sun' },
  { index: 21, nameEn: 'Shravana', nameTa: 'திருவோணம்', lord: 'moon' },
  { index: 22, nameEn: 'Dhanishta', nameTa: 'அவிட்டம்', lord: 'mars' },
  { index: 23, nameEn: 'Shatabhisha', nameTa: 'சதயம்', lord: 'rahu' },
  { index: 24, nameEn: 'Purva Bhadrapada', nameTa: 'பூரட்டாதி', lord: 'jupiter' },
  { index: 25, nameEn: 'Uttara Bhadrapada', nameTa: 'உத்திரட்டாதி', lord: 'saturn' },
  { index: 26, nameEn: 'Revati', nameTa: 'ரேவதி', lord: 'mercury' },
];

export interface DignityStyleMeta {
  en: string;
  ta: string;
  shortEn: string;
  shortTa: string;
  className: string;
  badgeClass: string;
  pillTextClass: string;
  exportLightBg: string;
  exportLightText: string;
  exportLightBorder: string;
  exportDarkBg: string;
  exportDarkText: string;
  exportDarkBorder: string;
}

export const DIGNITY_LABELS: Record<DignityType, DignityStyleMeta> = {
  exalted: {
    en: 'Exalted',
    ta: 'உச்சம்',
    shortEn: 'Ex',
    shortTa: 'உ',
    className: 'text-emerald-700 dark:text-emerald-300 font-semibold',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35',
    pillTextClass: 'text-emerald-700 dark:text-emerald-300',
    exportLightBg: '#ECFDF5',
    exportLightText: '#065F46',
    exportLightBorder: '#A7F3D0',
    exportDarkBg: 'rgba(16, 185, 129, 0.16)',
    exportDarkText: '#6EE7B7',
    exportDarkBorder: 'rgba(16, 185, 129, 0.35)',
  },
  moolatrikona: {
    en: 'Moolatrikona',
    ta: 'மூலதிரிகோணம்',
    shortEn: 'MT',
    shortTa: 'மூ',
    className: 'text-teal-700 dark:text-teal-300 font-semibold',
    badgeClass:
      'bg-teal-50 text-teal-800 border border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/35',
    pillTextClass: 'text-teal-700 dark:text-teal-300',
    exportLightBg: '#F0FDFA',
    exportLightText: '#115E59',
    exportLightBorder: '#99F6E4',
    exportDarkBg: 'rgba(20, 184, 166, 0.16)',
    exportDarkText: '#5EEAD4',
    exportDarkBorder: 'rgba(20, 184, 166, 0.35)',
  },
  own: {
    en: 'Own Sign',
    ta: 'ஆட்சி',
    shortEn: 'Own',
    shortTa: 'ஆ',
    className: 'text-blue-700 dark:text-blue-300 font-semibold',
    badgeClass:
      'bg-blue-50 text-blue-800 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/35',
    pillTextClass: 'text-blue-700 dark:text-blue-300',
    exportLightBg: '#EFF6FF',
    exportLightText: '#1E40AF',
    exportLightBorder: '#BFDBFE',
    exportDarkBg: 'rgba(59, 130, 246, 0.16)',
    exportDarkText: '#93C5FD',
    exportDarkBorder: 'rgba(59, 130, 246, 0.35)',
  },
  friendly: {
    en: 'Friendly',
    ta: 'நட்பு',
    shortEn: '',
    shortTa: '',
    className: 'text-sky-700 dark:text-sky-300 font-semibold',
    badgeClass:
      'bg-sky-50 text-sky-800 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/35',
    pillTextClass: 'text-sky-700 dark:text-sky-300',
    exportLightBg: '#F0F9FF',
    exportLightText: '#075985',
    exportLightBorder: '#BAE6FD',
    exportDarkBg: 'rgba(14, 165, 233, 0.16)',
    exportDarkText: '#7DD3FC',
    exportDarkBorder: 'rgba(14, 165, 233, 0.35)',
  },
  neutral: {
    en: 'Neutral',
    ta: 'சமம்',
    shortEn: '',
    shortTa: '',
    className: 'text-slate-600 dark:text-slate-300 font-medium',
    badgeClass:
      'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-700/40 dark:text-slate-300 dark:border-slate-600/60',
    pillTextClass: 'text-slate-600 dark:text-slate-300',
    exportLightBg: '#F1F5F9',
    exportLightText: '#334155',
    exportLightBorder: '#E2E8F0',
    exportDarkBg: 'rgba(100, 116, 139, 0.22)',
    exportDarkText: '#CBD5E1',
    exportDarkBorder: 'rgba(100, 116, 139, 0.45)',
  },
  enemy: {
    en: 'Enemy',
    ta: 'பகை',
    shortEn: '',
    shortTa: '',
    className: 'text-amber-700 dark:text-amber-300 font-semibold',
    badgeClass:
      'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35',
    pillTextClass: 'text-amber-700 dark:text-amber-300',
    exportLightBg: '#FFFBEB',
    exportLightText: '#92400E',
    exportLightBorder: '#FDE68A',
    exportDarkBg: 'rgba(245, 158, 11, 0.16)',
    exportDarkText: '#FCD34D',
    exportDarkBorder: 'rgba(245, 158, 11, 0.35)',
  },
  debilitated: {
    en: 'Debilitated',
    ta: 'நீச்சம்',
    shortEn: 'Db',
    shortTa: 'நீ',
    className: 'text-rose-700 dark:text-rose-300 font-semibold',
    badgeClass:
      'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/35',
    pillTextClass: 'text-rose-700 dark:text-rose-300',
    exportLightBg: '#FFF1F2',
    exportLightText: '#9F1239',
    exportLightBorder: '#FECDD3',
    exportDarkBg: 'rgba(244, 63, 94, 0.16)',
    exportDarkText: '#FDA4AF',
    exportDarkBorder: 'rgba(244, 63, 94, 0.35)',
  },
  none: {
    en: '—',
    ta: '—',
    shortEn: '',
    shortTa: '',
    className: 'text-slate-400 dark:text-slate-500',
    badgeClass: '',
    pillTextClass: 'text-slate-400',
    exportLightBg: 'transparent',
    exportLightText: '#94A3B8',
    exportLightBorder: 'transparent',
    exportDarkBg: 'transparent',
    exportDarkText: '#64748B',
    exportDarkBorder: 'transparent',
  },
};

export const AYANAMSA_OPTIONS: Array<{
  id: AyanamsaType;
  labelEn: string;
  labelTa: string;
}> = [
  {
    id: 'thirukanidha',
    labelEn: 'Thirukanidha (Lahiri)',
    labelTa: 'திருக்கணிதம் (லஹிரி)',
  },
  {
    id: 'kp',
    labelEn: 'KP (Krishnamurti)',
    labelTa: 'கே.பி (கிருஷ்ணமூர்த்தி)',
  },
  {
    id: 'raman',
    labelEn: 'BV Raman',
    labelTa: 'பி.வி. ராமன்',
  },
];

export const NODE_OPTIONS: Array<{
  id: NodeType;
  labelEn: string;
  labelTa: string;
}> = [
  { id: 'true', labelEn: 'True Node', labelTa: 'உண்மை ராகு/கேது' },
  { id: 'mean', labelEn: 'Mean Node', labelTa: 'சராசரி ராகு/கேது' },
];

/** Indian presets (also used by Mode 2 Sandbox unchanged) */
export const CITY_PRESETS: CityPreset[] = [
  {
    id: 'chennai',
    nameEn: 'Chennai',
    nameTa: 'சென்னை',
    regionLabelEn: 'Tamil Nadu, India',
    regionLabelTa: 'தமிழ்நாடு, இந்தியா',
    group: 'india',
    lat: 13.0827,
    lon: 80.2707,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
  {
    id: 'coimbatore',
    nameEn: 'Coimbatore',
    nameTa: 'கோயம்புத்தூர்',
    regionLabelEn: 'Tamil Nadu, India',
    regionLabelTa: 'தமிழ்நாடு, இந்தியா',
    group: 'india',
    lat: 11.0168,
    lon: 76.9558,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
  {
    id: 'madurai',
    nameEn: 'Madurai',
    nameTa: 'மதுரை',
    regionLabelEn: 'Tamil Nadu, India',
    regionLabelTa: 'தமிழ்நாடு, இந்தியா',
    group: 'india',
    lat: 9.9252,
    lon: 78.1198,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
  {
    id: 'trichy',
    nameEn: 'Tiruchirappalli',
    nameTa: 'திருச்சிராப்பள்ளி',
    regionLabelEn: 'Tamil Nadu, India',
    regionLabelTa: 'தமிழ்நாடு, இந்தியா',
    group: 'india',
    lat: 10.7905,
    lon: 78.7047,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
  {
    id: 'bengaluru',
    nameEn: 'Bengaluru',
    nameTa: 'பெங்களூரு',
    regionLabelEn: 'Karnataka, India',
    regionLabelTa: 'கர்நாடகா, இந்தியா',
    group: 'india',
    lat: 12.9716,
    lon: 77.5946,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
  {
    id: 'hyderabad',
    nameEn: 'Hyderabad',
    nameTa: 'ஹைதராபாத்',
    regionLabelEn: 'Telangana, India',
    regionLabelTa: 'தெலங்கானா, இந்தியா',
    group: 'india',
    lat: 17.385,
    lon: 78.4867,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
  {
    id: 'mumbai',
    nameEn: 'Mumbai',
    nameTa: 'மும்பை',
    regionLabelEn: 'Maharashtra, India',
    regionLabelTa: 'மகாராஷ்டிரா, இந்தியா',
    group: 'india',
    lat: 19.076,
    lon: 72.8777,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
  {
    id: 'delhi',
    nameEn: 'New Delhi',
    nameTa: 'புது டெல்லி',
    regionLabelEn: 'Delhi, India',
    regionLabelTa: 'டெல்லி, இந்தியா',
    group: 'india',
    lat: 28.6139,
    lon: 77.209,
    tzOffset: '+05:30',
    ianaTimezone: 'Asia/Kolkata',
  },
];

/** Global Hub presets for Mode 1 Worldwide Location Combobox */
export const GLOBAL_HUB_PRESETS: CityPreset[] = [
  {
    id: 'dubai',
    nameEn: 'Dubai',
    nameTa: 'துபாய்',
    regionLabelEn: 'United Arab Emirates',
    regionLabelTa: 'ஐக்கிய அரபு அமீரகம்',
    group: 'global',
    lat: 25.2048,
    lon: 55.2708,
    tzOffset: '+04:00',
    ianaTimezone: 'Asia/Dubai',
  },
  {
    id: 'london',
    nameEn: 'London',
    nameTa: 'லண்டன்',
    regionLabelEn: 'United Kingdom',
    regionLabelTa: 'ஐக்கிய இராச்சியம்',
    group: 'global',
    lat: 51.5074,
    lon: -0.1278,
    tzOffset: '+00:00',
    ianaTimezone: 'Europe/London',
  },
  {
    id: 'new_york',
    nameEn: 'New York',
    nameTa: 'நியூயார்க்',
    regionLabelEn: 'New York, USA',
    regionLabelTa: 'நியூயார்க், அமெரிக்கா',
    group: 'global',
    lat: 40.7128,
    lon: -74.006,
    tzOffset: '-05:00',
    ianaTimezone: 'America/New_York',
  },
  {
    id: 'chicago',
    nameEn: 'Chicago',
    nameTa: 'சிகாகோ',
    regionLabelEn: 'Illinois, USA',
    regionLabelTa: 'இல்லினாய்ஸ், அமெரிக்கா',
    group: 'global',
    lat: 41.8781,
    lon: -87.6298,
    tzOffset: '-06:00',
    ianaTimezone: 'America/Chicago',
  },
  {
    id: 'los_angeles',
    nameEn: 'Los Angeles',
    nameTa: 'லாஸ் ஏஞ்சல்ஸ்',
    regionLabelEn: 'California, USA',
    regionLabelTa: 'கலிபோர்னியா, அமெரிக்கா',
    group: 'global',
    lat: 34.0522,
    lon: -118.2437,
    tzOffset: '-08:00',
    ianaTimezone: 'America/Los_Angeles',
  },
  {
    id: 'toronto',
    nameEn: 'Toronto',
    nameTa: 'டொராண்டோ',
    regionLabelEn: 'Ontario, Canada',
    regionLabelTa: 'ஒன்ராறியோ, கனடா',
    group: 'global',
    lat: 43.6532,
    lon: -79.3832,
    tzOffset: '-05:00',
    ianaTimezone: 'America/Toronto',
  },
  {
    id: 'singapore',
    nameEn: 'Singapore',
    nameTa: 'சிங்கப்பூர்',
    regionLabelEn: 'Singapore',
    regionLabelTa: 'சிங்கப்பூர்',
    group: 'global',
    lat: 1.3521,
    lon: 103.8198,
    tzOffset: '+08:00',
    ianaTimezone: 'Asia/Singapore',
  },
  {
    id: 'sydney',
    nameEn: 'Sydney',
    nameTa: 'சிட்னி',
    regionLabelEn: 'New South Wales, Australia',
    regionLabelTa: 'ஆஸ்திரேலியா',
    group: 'global',
    lat: -33.8688,
    lon: 151.2093,
    tzOffset: '+10:00',
    ianaTimezone: 'Australia/Sydney',
  },
];

export const MODE1_CITY_PRESETS: CityPreset[] = [...CITY_PRESETS, ...GLOBAL_HUB_PRESETS];

export const TIMEZONE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '-10:00', label: 'UTC-10:00 (HST)' },
  { value: '-08:00', label: 'UTC-08:00 (PST)' },
  { value: '-07:00', label: 'UTC-07:00 (PDT/MST)' },
  { value: '-06:00', label: 'UTC-06:00 (CST/MDT)' },
  { value: '-05:00', label: 'UTC-05:00 (EST/CDT)' },
  { value: '-04:00', label: 'UTC-04:00 (EDT/AST)' },
  { value: '-03:00', label: 'UTC-03:00 (BRT)' },
  { value: '+00:00', label: 'UTC+00:00 (GMT/UTC)' },
  { value: '+01:00', label: 'UTC+01:00 (BST/CET)' },
  { value: '+02:00', label: 'UTC+02:00 (CEST/EET)' },
  { value: '+03:00', label: 'UTC+03:00 (MSK/AST)' },
  { value: '+04:00', label: 'UTC+04:00 (GST)' },
  { value: '+05:00', label: 'UTC+05:00 (PKT)' },
  { value: '+05:30', label: 'UTC+05:30 (IST)' },
  { value: '+05:45', label: 'UTC+05:45 (NPT)' },
  { value: '+06:00', label: 'UTC+06:00 (BST-BD)' },
  { value: '+07:00', label: 'UTC+07:00 (ICT)' },
  { value: '+08:00', label: 'UTC+08:00 (SGT/CST)' },
  { value: '+09:00', label: 'UTC+09:00 (JST/KST)' },
  { value: '+09:30', label: 'UTC+09:30 (ACST)' },
  { value: '+10:00', label: 'UTC+10:00 (AEST)' },
  { value: '+11:00', label: 'UTC+11:00 (AEDT)' },
  { value: '+12:00', label: 'UTC+12:00 (NZST)' },
];

export function getPlanetName(id: PlanetId, lang: Language): string {
  return lang === 'ta' ? PLANET_META[id].nameTa : PLANET_META[id].nameEn;
}

export function getPlanetShort(id: PlanetId, lang: Language): string {
  return lang === 'ta' ? PLANET_META[id].shortTa : PLANET_META[id].shortEn;
}

export function getRasiName(rasi: RasiIndex, lang: Language): string {
  return lang === 'ta' ? RASI_LIST[rasi].nameTa : RASI_LIST[rasi].nameEn;
}

export function getNakshatraName(index: number, lang: Language): string {
  const n = NAKSHATRA_LIST[index] ?? NAKSHATRA_LIST[0];
  return lang === 'ta' ? n.nameTa : n.nameEn;
}

export function getDignityLabel(dignity: DignityType, lang: Language): string {
  return lang === 'ta' ? DIGNITY_LABELS[dignity].ta : DIGNITY_LABELS[dignity].en;
}

export function getAyanamsaLabel(type: AyanamsaType, lang: Language): string {
  const item = AYANAMSA_OPTIONS.find((a) => a.id === type) ?? AYANAMSA_OPTIONS[0];
  return lang === 'ta' ? item.labelTa : item.labelEn;
}

export interface VargaMeta {
  id: VargaChartId;
  labelEn: string;
  labelTa: string;
  centerTitleEn: string;
  centerTitleTa: string;
}

export const VARGA_OPTIONS: VargaMeta[] = [
  {
    id: 'D1',
    labelEn: 'D1 – Rasi Chart',
    labelTa: 'D1 – ராசி கட்டம்',
    centerTitleEn: 'D1 Rasi Chart',
    centerTitleTa: 'D1 ராசி கட்டம்',
  },
  {
    id: 'D2',
    labelEn: 'D2 – Hora',
    labelTa: 'D2 – ஹோரை',
    centerTitleEn: 'D2 Hora',
    centerTitleTa: 'D2 ஹோரை',
  },
  {
    id: 'D3',
    labelEn: 'D3 – Drekkana',
    labelTa: 'D3 – திரேக்காணம்',
    centerTitleEn: 'D3 Drekkana',
    centerTitleTa: 'D3 திரேக்காணம்',
  },
  {
    id: 'D4',
    labelEn: 'D4 – Chaturthamsa',
    labelTa: 'D4 – சதுர்த்தாம்சம்',
    centerTitleEn: 'D4 Chaturthamsa',
    centerTitleTa: 'D4 சதுர்த்தாம்சம்',
  },
  {
    id: 'D7',
    labelEn: 'D7 – Saptamsa',
    labelTa: 'D7 – சப்தாம்சம்',
    centerTitleEn: 'D7 Saptamsa',
    centerTitleTa: 'D7 சப்தாம்சம்',
  },
  {
    id: 'D9',
    labelEn: 'D9 – Navamsa',
    labelTa: 'D9 – நவாம்சம்',
    centerTitleEn: 'D9 Navamsa',
    centerTitleTa: 'D9 நவாம்சம்',
  },
  {
    id: 'D10',
    labelEn: 'D10 – Dasamsa',
    labelTa: 'D10 – தசாம்சம்',
    centerTitleEn: 'D10 Dasamsa',
    centerTitleTa: 'D10 தசாம்சம்',
  },
  {
    id: 'D12',
    labelEn: 'D12 – Dwadasamsa',
    labelTa: 'D12 – துவாதசாம்சம்',
    centerTitleEn: 'D12 Dwadasamsa',
    centerTitleTa: 'D12 துவாதசாம்சம்',
  },
  {
    id: 'D16',
    labelEn: 'D16 – Shodasamsa',
    labelTa: 'D16 – ஷோடசாம்சம்',
    centerTitleEn: 'D16 Shodasamsa',
    centerTitleTa: 'D16 ஷோடசாம்சம்',
  },
  {
    id: 'D20',
    labelEn: 'D20 – Vimsamsa',
    labelTa: 'D20 – விம்சாம்சம்',
    centerTitleEn: 'D20 Vimsamsa',
    centerTitleTa: 'D20 விம்சாம்சம்',
  },
  {
    id: 'D24',
    labelEn: 'D24 – Chaturvimsamsa',
    labelTa: 'D24 – சதுர்விம்சாம்சம்',
    centerTitleEn: 'D24 Chaturvimsamsa',
    centerTitleTa: 'D24 சதுர்விம்சாம்சம்',
  },
  {
    id: 'D27',
    labelEn: 'D27 – Saptavimsamsa',
    labelTa: 'D27 – சப்தவிம்சாம்சம்',
    centerTitleEn: 'D27 Saptavimsamsa',
    centerTitleTa: 'D27 சப்தவிம்சாம்சம்',
  },
  {
    id: 'D30',
    labelEn: 'D30 – Trimsamsa',
    labelTa: 'D30 – திரிம்சாம்சம்',
    centerTitleEn: 'D30 Trimsamsa',
    centerTitleTa: 'D30 திரிம்சாம்சம்',
  },
  {
    id: 'D60',
    labelEn: 'D60 – Shashtiamsa',
    labelTa: 'D60 – ஷஷ்டியாம்சம்',
    centerTitleEn: 'D60 Shashtiamsa',
    centerTitleTa: 'D60 ஷஷ்டியாம்சம்',
  },
];

export function getVargaMeta(varga: VargaChartId): VargaMeta {
  return VARGA_OPTIONS.find((v) => v.id === varga) ?? VARGA_OPTIONS[0];
}

export function getAyanamsaShortLabel(type: AyanamsaType, lang: Language): string {
  switch (type) {
    case 'thirukanidha':
      return lang === 'ta' ? 'திருக்கணிதம்' : 'THIRUKANIDHA';
    case 'kp':
      return lang === 'ta' ? 'கே.பி' : 'KP';
    case 'raman':
      return lang === 'ta' ? 'பி.வி. ராமன்' : 'BV RAMAN';
  }
}

export interface ThemePaletteMeta {
  id: ThemePaletteId;
  nameEn: string;
  nameTa: string;
  swatchHex: string;
  secondaryHex: string;
}

export const THEME_PALETTES: ThemePaletteMeta[] = [
  {
    id: 'celestial_gold',
    nameEn: 'Celestial Gold',
    nameTa: 'சொர்ணத் தங்கம்',
    swatchHex: '#D97706',
    secondaryHex: '#F59E0B',
  },
  {
    id: 'vedic_saffron',
    nameEn: 'Vedic Saffron',
    nameTa: 'வேதக் காவி',
    swatchHex: '#EA580C',
    secondaryHex: '#F97316',
  },
  {
    id: 'emerald_panchangam',
    nameEn: 'Emerald Panchangam',
    nameTa: 'மரகத பஞ்சாங்கம்',
    swatchHex: '#059669',
    secondaryHex: '#10B981',
  },
  {
    id: 'navaratna_sapphire',
    nameEn: 'Navaratna Sapphire',
    nameTa: 'நவரத்தின நீலம்',
    swatchHex: '#2563EB',
    secondaryHex: '#3B82F6',
  },
  {
    id: 'mystic_amethyst',
    nameEn: 'Mystic Amethyst',
    nameTa: 'மாய ஊதா',
    swatchHex: '#7C3AED',
    secondaryHex: '#8B5CF6',
  },
];

export interface NavModeMeta {
  id: AppMode;
  titleEn: string;
  titleTa: string;
  subtitleEn: string;
  subtitleTa: string;
}

export const NAV_MODE_ITEMS: NavModeMeta[] = [
  {
    id: 'birth',
    titleEn: 'BIRTH CHART',
    titleTa: 'ஜாதகக் கட்டம்',
    subtitleEn: 'RASI, TRANSITS & DASHA',
    subtitleTa: 'ராசி, கோச்சாரம் & தசா',
  },
  {
    id: 'panchangam',
    titleEn: 'PANCHANGAM & HORA',
    titleTa: 'பஞ்சாங்கம் & ஓரை',
    subtitleEn: 'DAILY TIMINGS & HORA',
    subtitleTa: 'தினசரி நேரம் & ஓரை',
  },
  {
    id: 'porutham',
    titleEn: 'PORUTHAM',
    titleTa: 'பொருத்தம்',
    subtitleEn: 'LAGNA & DASHA MATCH',
    subtitleTa: 'லக்ன & தசா பொருத்தம்',
  },
  {
    id: 'sandbox',
    titleEn: 'TIME-MACHINE',
    titleTa: 'கால இயந்திரம்',
    subtitleEn: 'CHART FINDER',
    subtitleTa: 'கிரக நிலைத் தேடல்',
  },
  {
    id: 'study',
    titleEn: 'STUDY CHARTS',
    titleTa: 'ஆராய்ச்சி ஜாதகங்கள்',
    subtitleEn: 'FAMOUS HOROSCOPES',
    subtitleTa: 'பிரபல ஜாதகங்கள்',
  },
];

export function getNavModeMeta(mode: AppMode): NavModeMeta {
  return NAV_MODE_ITEMS.find((m) => m.id === mode) ?? NAV_MODE_ITEMS[0];
}

