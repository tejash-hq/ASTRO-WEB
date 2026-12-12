import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  Bookmark,
  CalendarRange,
  CheckCircle2,
  Clock,
  Grid2x2,
  Minus,
  Plus,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  CITY_PRESETS,
  getDignityLabel,
  getNakshatraName,
  getPlanetName,
  getPlanetShort,
  getRasiName,
  MODE1_CITY_PRESETS,
  PLANET_META,
  RASI_LIST,
} from '../data/astrologyData';
import { formatDynamicAge } from '../lib/ageFormatter';
import {
  computeChart,
  computeVimshottariDasha,
  localDateTimeToUtc,
} from '../lib/ephemeris';
import {
  computePoruthamAnalysis,
  getDynamicHouseNumber,
  getNaturalRelationLabel,
  type ClashStatus,
  type DashaFunctionalRating,
  type LagnaSignature,
  type OverallPoruthamStatus,
  type ParallelSegmentTier,
} from '../lib/porutham';
import {
  formatOffsetMinutes,
  getHistoricalUtcOffset,
  lookupIanaFromCoords,
} from '../lib/timezone';
import type {
  AyanamsaType,
  ChartData,
  DashaLordId,
  Language,
  NodeType,
  PlanetPosition,
  RasiIndex,
  SavedProfile,
} from '../types/astrology';
import { LocationCombobox, type SelectedLocationPayload } from './LocationCombobox';
import { SavedProfilesDrawer } from './SavedProfilesDrawer';

interface PoruthamViewProps {
  ayanamsa: AyanamsaType;
  nodeType: NodeType;
  lang: Language;
  savedProfiles: SavedProfile[];
}

interface PartnerInputState {
  dob: string;
  tob: string;
  cityId: string;
  cityName: string;
  lat: number;
  lon: number;
  ianaTimezone: string;
  manualTzOffset: string | null;
  loadedProfileName: string | null;
}

const DEFAULT_CITY = CITY_PRESETS[0]; // Chennai

function createInitialBride(): PartnerInputState {
  return {
    dob: '1996-05-14',
    tob: '08:30:00',
    cityId: DEFAULT_CITY.id,
    cityName: DEFAULT_CITY.nameEn,
    lat: DEFAULT_CITY.lat,
    lon: DEFAULT_CITY.lon,
    ianaTimezone: DEFAULT_CITY.ianaTimezone,
    manualTzOffset: null,
    loadedProfileName: null,
  };
}

function createInitialGroom(): PartnerInputState {
  return {
    dob: '1993-11-22',
    tob: '14:15:00',
    cityId: DEFAULT_CITY.id,
    cityName: DEFAULT_CITY.nameEn,
    lat: DEFAULT_CITY.lat,
    lon: DEFAULT_CITY.lon,
    ianaTimezone: DEFAULT_CITY.ianaTimezone,
    manualTzOffset: null,
    loadedProfileName: null,
  };
}

const YEAR_OPTIONS: number[] = Array.from({ length: 81 }, (_, i) => 1980 + i);

function formatMonthYear(d: Date, lang: Language): string {
  const monthsEn = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const monthsTa = ['ஜன', 'பிப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'அக்', 'நவ', 'டிச'];
  const m = d.getUTCMonth();
  const y = d.getUTCFullYear();
  return `${lang === 'ta' ? monthsTa[m] : monthsEn[m]} ${y}`;
}

function getRatingLabel(rating: DashaFunctionalRating, lang: Language): string {
  switch (rating) {
    case 'FAVORABLE':
      return lang === 'ta' ? 'சாதகம்' : 'Favorable';
    case 'MIXED':
      return lang === 'ta' ? 'கலப்பு' : 'Mixed';
    case 'UNFAVORABLE':
      return lang === 'ta' ? 'சவாலானது' : 'Challenging';
  }
}

function getRatingPillClass(rating: DashaFunctionalRating): string {
  switch (rating) {
    case 'FAVORABLE':
      return 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40';
    case 'MIXED':
      return 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40';
    case 'UNFAVORABLE':
      return 'bg-rose-100 dark:bg-rose-500/20 text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40';
  }
}

function getTrackBarClass(rating: DashaFunctionalRating): string {
  switch (rating) {
    case 'FAVORABLE':
      return 'bg-emerald-500/85 dark:bg-emerald-500/75 text-white border-r border-white/50 dark:border-[#0B0F19]/60';
    case 'MIXED':
      return 'bg-amber-500/85 dark:bg-amber-500/75 text-slate-950 border-r border-white/50 dark:border-[#0B0F19]/60';
    case 'UNFAVORABLE':
      return 'bg-rose-500/85 dark:bg-rose-500/75 text-white border-r border-white/50 dark:border-[#0B0F19]/60';
  }
}

function getTierMeta(tier: ParallelSegmentTier, lang: Language) {
  switch (tier) {
    case 'BOTH_FAVORABLE':
      return {
        label: lang === 'ta' ? 'இருவருக்கும் சாதகம்' : 'Both Favorable',
        pillClass:
          'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40',
        barClass: 'bg-emerald-500',
      };
    case 'HARMONIOUS_MIXED':
      return {
        label: lang === 'ta' ? 'இணக்கமான கலப்பு' : 'Harmonious / Mixed',
        pillClass:
          'bg-sky-100 dark:bg-sky-500/20 text-sky-900 dark:text-sky-300 border border-sky-300 dark:border-sky-500/40',
        barClass: 'bg-sky-500',
      };
    case 'ASYMMETRIC_CLASH':
      return {
        label: lang === 'ta' ? 'ஒருபக்க அழுத்தம்' : 'Asymmetric Clash',
        pillClass:
          'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40',
        barClass: 'bg-amber-500',
      };
    case 'DOUBLE_CHALLENGING':
      return {
        label: lang === 'ta' ? 'இருவருக்கும் சவால்' : 'Double Challenging',
        pillClass:
          'bg-rose-100 dark:bg-rose-500/20 text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40',
        barClass: 'bg-rose-500',
      };
  }
}

function getOverallStatusMeta(status: OverallPoruthamStatus, lang: Language) {
  switch (status) {
    case 'STRONG':
      return {
        label: lang === 'ta' ? 'வலுவான கட்டமைப்பு பொருத்தம்' : 'Strong Structural Match',
        badgeClass:
          'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-500/45',
      };
    case 'MODERATE':
      return {
        label: lang === 'ta' ? 'மிதமான கட்டமைப்பு பொருத்தம்' : 'Moderate Structural Match',
        badgeClass:
          'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-500/45',
      };
    case 'CHALLENGING':
      return {
        label: lang === 'ta' ? 'கூடுதல் கவனம் தேவை' : 'Challenging Alignment',
        badgeClass:
          'bg-rose-100 dark:bg-rose-500/20 text-rose-900 dark:text-rose-200 border border-rose-300 dark:border-rose-500/45',
      };
  }
}

function getClashBadgeClass(status: ClashStatus): string {
  if (status === 'CLASH') {
    return 'bg-rose-100 dark:bg-rose-500/20 text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-500/45';
  }
  return 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-500/45';
}

/**
 * Compact 1:1 South Indian D1 Rasi Chart for Side-by-Side Bride/Groom comparison,
 * using dynamic Lagna-anchored 1..12 house numbering starting from ASC.
 */
const CompactSouthIndianD1: React.FC<{
  chart: ChartData;
  role: 'bride' | 'groom';
  profileName: string | null;
  lang: Language;
}> = React.memo(({ chart, role, profileName, lang }) => {
  const lagnaRasi = chart.positions.lagna.rasi;
  const moonPos = chart.positions.moon;

  const grouped = useMemo(() => {
    const map: Record<RasiIndex, PlanetPosition[]> = {
      0: [],
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
      8: [],
      9: [],
      10: [],
      11: [],
    };
    for (const pos of chart.orderedPositions) {
      map[pos.rasi].push(pos);
    }
    return map;
  }, [chart.orderedPositions]);

  const roleColorDot = role === 'bride' ? 'bg-[#EC4899]' : 'bg-[#3B82F6]';
  const roleLabel =
    role === 'bride'
      ? lang === 'ta'
        ? 'பெண்'
        : 'Bride'
      : lang === 'ta'
      ? 'ஆண்'
      : 'Groom';

  return (
    <div
      data-testid={`porutham-d1-${role}`}
      className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] p-3 sm:p-4 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${roleColorDot}`} />
          <span className="text-xs font-extrabold text-slate-900 dark:text-[#F8FAFC] whitespace-nowrap">
            {roleLabel} · {lang === 'ta' ? 'D1 ராசி கட்டம்' : 'D1 Rasi Chart'}
          </span>
        </div>
        {profileName && (
          <span className="text-[11px] font-bold theme-text-accent truncate max-w-[160px]">
            {profileName}
          </span>
        )}
      </div>

      <div
        style={{
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(4, minmax(0, 1fr))',
        }}
        className="grid aspect-square w-full max-w-[440px] mx-auto box-border border-2 theme-chart-grid rounded-xl overflow-hidden gap-[1.5px]"
      >
        {RASI_LIST.map((rasiMeta) => {
          const isLagna = rasiMeta.index === lagnaRasi;
          const houseNumber = getDynamicHouseNumber(rasiMeta.index, lagnaRasi);
          const items = grouped[rasiMeta.index];

          return (
            <div
              key={rasiMeta.index}
              style={{
                gridRow: rasiMeta.gridRow,
                gridColumn: rasiMeta.gridCol,
              }}
              data-rasi={rasiMeta.index}
              data-house-number={houseNumber}
              data-is-lagna={isLagna ? 'true' : 'false'}
              className={`relative box-border min-w-0 min-h-0 overflow-hidden p-1.5 flex flex-col justify-between ${
                isLagna
                  ? 'bg-gradient-to-br from-amber-50/90 via-white to-cyan-50/70 dark:from-amber-500/12 dark:via-[#161F33] dark:to-cyan-500/12'
                  : 'bg-white dark:bg-[#111827]'
              }`}
            >
              {isLagna && (
                <svg
                  className="absolute top-0 left-0 w-7 h-7 pointer-events-none"
                  viewBox="0 0 44 44"
                  aria-hidden="true"
                >
                  <line x1="0" y1="22" x2="22" y2="0" stroke="#D97706" strokeWidth="2.4" />
                  <line x1="0" y1="32" x2="32" y2="0" stroke="#0891B2" strokeWidth="2.4" />
                </svg>
              )}

              <div className="flex items-start justify-between gap-0.5 relative z-10">
                <span
                  className={`text-[9.5px] font-bold leading-tight truncate ${
                    isLagna
                      ? 'text-amber-900 dark:text-amber-300 pl-3.5'
                      : 'text-slate-500 dark:text-[#94A3B8]'
                  }`}
                >
                  {lang === 'ta' ? rasiMeta.nameTa : rasiMeta.shortEn}
                </span>
                <span className="text-[9.5px] font-bold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                  {houseNumber}
                </span>
              </div>

              <div className="flex flex-wrap gap-0.5 content-start flex-1 mt-1">
                {items.map((pos) => (
                  <span
                    key={pos.id}
                    className={`inline-flex items-center rounded px-1 py-0.2 text-[9px] font-extrabold leading-tight ${PLANET_META[pos.id].badgeClass}`}
                  >
                    {getPlanetShort(pos.id, lang)}
                    {pos.isRetrograde ? '®' : ''}
                  </span>
                ))}
              </div>
            </div>
          );
        })}

        {/* Center Courtyard */}
        <div
          style={{ gridRow: '2 / span 2', gridColumn: '2 / span 2' }}
          className="bg-slate-50/90 dark:bg-[#131B2E] flex flex-col items-center justify-center p-2.5 text-center"
        >
          <span className={`w-2.5 h-2.5 rounded-full mb-1.5 ${roleColorDot}`} />
          <div className="font-heading text-xs font-extrabold text-slate-900 dark:text-[#F8FAFC]">
            {roleLabel} · D1
          </div>
          {profileName && (
            <div className="text-[10.5px] font-bold theme-text-accent truncate max-w-full mt-0.5">
              {profileName}
            </div>
          )}
          <div className="mt-1.5 text-[10px] font-semibold text-slate-600 dark:text-[#94A3B8] space-y-0.5">
            <div>
              {lang === 'ta' ? 'லக்' : 'ASC'}: {getRasiName(lagnaRasi, lang)}
            </div>
            <div>
              {getRasiName(moonPos.rasi, lang)} · {getNakshatraName(moonPos.nakshatraIndex, lang)} (
              {moonPos.pada})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

const PartnerInputCard: React.FC<{
  role: 'bride' | 'groom';
  state: PartnerInputState;
  chart: ChartData;
  tzOffset: string;
  tzAbbr: string;
  lang: Language;
  onDateChange: (nextDob: string) => void;
  onTimeChange: (nextTob: string) => void;
  onLocationChange: (loc: SelectedLocationPayload) => void;
  onOpenProfilePicker: () => void;
}> = ({
  role,
  state,
  chart,
  tzOffset,
  tzAbbr,
  lang,
  onDateChange,
  onTimeChange,
  onLocationChange,
  onOpenProfilePicker,
}) => {
  const ageInfo = useMemo(() => formatDynamicAge(state.dob, lang), [state.dob, lang]);

  const cityLabel = useMemo(() => {
    const preset = MODE1_CITY_PRESETS.find((c) => c.id === state.cityId);
    if (preset) return lang === 'ta' ? preset.nameTa : preset.nameEn;
    return state.cityName || (lang === 'ta' ? 'தனிப்பயன் இடம்' : 'Custom Location');
  }, [state.cityId, state.cityName, lang]);

  const isBride = role === 'bride';
  const dotColor = isBride ? 'bg-[#EC4899]' : 'bg-[#3B82F6]';
  const roleLabel = isBride
    ? lang === 'ta'
      ? 'பெண்'
      : 'Bride'
    : lang === 'ta'
    ? 'ஆண்'
    : 'Groom';
  const accentBorder = isBride
    ? 'border-pink-200/80 dark:border-pink-500/25'
    : 'border-blue-200/80 dark:border-blue-500/25';

  const lagnaRasi = chart.positions.lagna.rasi;
  const moonPos = chart.positions.moon;

  return (
    <div
      data-testid={`porutham-card-${role}`}
      className={`bg-white dark:bg-[#111827] rounded-2xl border ${accentBorder} shadow-2xs p-4 space-y-3.5 flex flex-col justify-between transition-colors`}
    >
      {/* Balanced 3-Slot Top Header Row: Left Role Dot+Label | Center Profile Name | Right Load Profile */}
      <div
        data-testid={`porutham-header-${role}`}
        className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-[#1F2937]"
      >
        <div className="flex items-center gap-2 shrink-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
          <span className="font-heading text-xs sm:text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC] whitespace-nowrap">
            {roleLabel}
          </span>
        </div>

        <div className="flex-1 min-w-0 text-center px-2">
          {state.loadedProfileName ? (
            <span
              data-testid={`${role}-profile-name`}
              title={state.loadedProfileName}
              className="block font-bold text-xs sm:text-sm theme-text-accent truncate"
            >
              {state.loadedProfileName}
            </span>
          ) : (
            <span data-testid={`${role}-profile-name`} className="sr-only" />
          )}
        </div>

        <button
          type="button"
          data-testid={`${role}-load-profile-btn`}
          onClick={onOpenProfilePicker}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1E293B] text-slate-800 dark:text-slate-200 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Bookmark className="w-3.5 h-3.5 theme-text-accent shrink-0" aria-hidden="true" />
          <span>{lang === 'ta' ? 'சேமித்தவை' : 'Load Profile'}</span>
        </button>
      </div>

      {/* Live Age Pill + Timezone Meta */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          data-testid={`${role}-age-badge`}
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-extrabold tabular-nums border ${
            ageInfo.isFuture
              ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/40'
              : 'theme-btn-soft'
          }`}
        >
          {ageInfo.label}
        </span>

        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-500 dark:text-[#94A3B8] tabular-nums">
          <span>UTC{tzOffset}</span>
          <span>·</span>
          <span className="preserve-case">{tzAbbr || state.ianaTimezone}</span>
        </span>
      </div>

      {/* Date & Time Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="block space-y-1">
          <span className="block text-[10.5px] font-bold text-slate-500 dark:text-[#94A3B8]">
            {lang === 'ta' ? 'பிறந்த தேதி' : 'Date of Birth'}
          </span>
          <input
            type="date"
            data-testid={`${role}-dob-input`}
            value={state.dob}
            onChange={(e) => {
              if (e.target.value) onDateChange(e.target.value);
            }}
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] px-3 text-xs font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus"
          />
        </label>

        <label className="block space-y-1">
          <span className="block text-[10.5px] font-bold text-slate-500 dark:text-[#94A3B8]">
            {lang === 'ta' ? 'பிறந்த நேரம்' : 'Time of Birth'}
          </span>
          <input
            type="time"
            step={1}
            data-testid={`${role}-tob-input`}
            value={state.tob}
            onChange={(e) => {
              if (e.target.value) {
                const normalized =
                  e.target.value.length === 5 ? `${e.target.value}:00` : e.target.value;
                onTimeChange(normalized);
              }
            }}
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] px-3 text-xs font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus"
          />
        </label>
      </div>

      {/* Worldwide Location Combobox (renders its own label) */}
      <div>
        <LocationCombobox
          cityLabel={cityLabel}
          lang={lang}
          onSelectLocation={onLocationChange}
        />
      </div>

      {/* Live Lagna & Moon Summary Strip */}
      <div className="pt-2.5 border-t border-slate-100 dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
        <span className="text-slate-700 dark:text-slate-200">
          {lang === 'ta' ? 'லக்னம்' : 'Lagna'}:{' '}
          <strong className="theme-text-accent">{getRasiName(lagnaRasi, lang)}</strong>
        </span>
        <span className="text-slate-600 dark:text-[#94A3B8]">
          {lang === 'ta' ? 'ராசி' : 'Moon'}: {getRasiName(moonPos.rasi, lang)} ·{' '}
          {getNakshatraName(moonPos.nakshatraIndex, lang)} ({moonPos.pada})
        </span>
      </div>
    </div>
  );
};

const SignatureMiniCard: React.FC<{
  role: 'bride' | 'groom';
  profileName: string | null;
  signature: LagnaSignature;
  currentDasha: {
    mahaLord: DashaLordId;
    bhuktiLord: DashaLordId;
    rating: DashaFunctionalRating;
  } | null;
  lang: Language;
}> = ({ role, profileName, signature, currentDasha, lang }) => {
  const isBride = role === 'bride';
  const dotColor = isBride ? 'bg-[#EC4899]' : 'bg-[#3B82F6]';
  const roleLabel = isBride
    ? lang === 'ta'
      ? 'பெண் லக்ன அமைப்பு'
      : 'Bride Lagna Signature'
    : lang === 'ta'
    ? 'ஆண் லக்ன அமைப்பு'
    : 'Groom Lagna Signature';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50/75 dark:bg-[#0F172A]/75 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
          <span className="text-xs font-extrabold text-slate-900 dark:text-[#F8FAFC] truncate">
            {profileName ? `${roleLabel} · ${profileName}` : roleLabel}
          </span>
        </div>
        <span className="text-[11px] font-extrabold theme-text-accent tabular-nums whitespace-nowrap">
          {getRasiName(signature.lagnaRasi, lang)} {signature.lagnaDegreeCompact}
        </span>
      </div>

      {/* Lagna Lord Placement + Temperament */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-[#161F33] border border-slate-200 dark:border-[#2D3748] font-bold text-slate-800 dark:text-slate-200">
          <span>{lang === 'ta' ? 'லக்னாதிபதி' : 'Lord'}:</span>
          <span>{getPlanetName(signature.lagnaLord, lang)}</span>
          <span className="text-slate-500 dark:text-[#94A3B8]">
            (H{signature.lagnaLordHouse} · {getDignityLabel(signature.lagnaLordDignity, lang)})
          </span>
        </span>
        <span className="inline-flex items-center px-2 py-0.5 rounded-md theme-btn-soft border text-[10.5px] font-extrabold">
          {lang === 'ta' ? signature.temperamentTa : signature.temperamentEn}
        </span>
      </div>

      {/* Occupants & Aspects on D1 Lagna */}
      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
        {signature.occupants.length > 0 && (
          <div className="inline-flex items-center flex-wrap gap-1">
            <span className="font-bold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta' ? 'லக்னத்தில்:' : 'In Lagna:'}
            </span>
            {signature.occupants.map((p) => (
              <span
                key={`occ-${p}`}
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${PLANET_META[p].badgeClass}`}
              >
                {getPlanetName(p, lang)}
              </span>
            ))}
          </div>
        )}

        {signature.aspectingPlanets.length > 0 && (
          <div className="inline-flex items-center flex-wrap gap-1">
            <span className="font-bold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta' ? 'பார்வை:' : 'Aspects:'}
            </span>
            {signature.aspectingPlanets.map((p) => (
              <span
                key={`asp-${p}`}
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${PLANET_META[p].badgeClass}`}
              >
                {getPlanetName(p, lang)}
              </span>
            ))}
          </div>
        )}

        {signature.usedLordFallback && (
          <span className="text-slate-500 dark:text-[#94A3B8] font-semibold">
            {lang === 'ta'
              ? `நேரடி கிரகம்/பார்வை இல்லை — லக்னாதிபதி (${getPlanetName(
                  signature.lagnaLord,
                  lang
                )}) வழி மதிப்பீடு`
              : `No direct Lagna occupant/aspect — anchored on Lagna Lord (${getPlanetName(
                  signature.lagnaLord,
                  lang
                )})`}
          </span>
        )}
      </div>

      {/* Current Active Mahadasha / Bhukti Brief */}
      {currentDasha && (
        <div className="pt-2 border-t border-slate-200/80 dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
            <Clock className="w-3.5 h-3.5 theme-text-accent shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ta' ? 'நடப்பு:' : 'NOW:'} {getPlanetName(currentDasha.mahaLord, lang)} /{' '}
              {getPlanetName(currentDasha.bhuktiLord, lang)}
            </span>
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold ${getRatingPillClass(
              currentDasha.rating
            )}`}
          >
            {getRatingLabel(currentDasha.rating, lang)}
          </span>
        </div>
      )}
    </div>
  );
};

export const PoruthamView: React.FC<PoruthamViewProps> = ({
  ayanamsa,
  nodeType,
  lang,
  savedProfiles,
}) => {
  const [bride, setBride] = useState<PartnerInputState>(() => createInitialBride());
  const [groom, setGroom] = useState<PartnerInputState>(() => createInitialGroom());
  const [matchStartYear, setMatchStartYear] = useState<number>(() => {
    const currentYear = new Date().getFullYear();
    return Math.max(1980, Math.min(2060, currentYear));
  });
  const [showSideBySideCharts, setShowSideBySideCharts] = useState<boolean>(false);
  const [pickerTarget, setPickerTarget] = useState<'bride' | 'groom' | null>(null);

  // Historical timezone offsets
  const brideHistTz = useMemo(
    () => getHistoricalUtcOffset(bride.dob, bride.tob, bride.ianaTimezone),
    [bride.dob, bride.tob, bride.ianaTimezone]
  );
  const groomHistTz = useMemo(
    () => getHistoricalUtcOffset(groom.dob, groom.tob, groom.ianaTimezone),
    [groom.dob, groom.tob, groom.ianaTimezone]
  );

  const brideTzOffset = bride.manualTzOffset ?? brideHistTz.offsetString;
  const groomTzOffset = groom.manualTzOffset ?? groomHistTz.offsetString;

  // Compute exact Sidereal D1 Charts & 120-year Vimshottari Dashas
  const brideUtc = useMemo(
    () => localDateTimeToUtc(bride.dob, bride.tob, brideTzOffset),
    [bride.dob, bride.tob, brideTzOffset]
  );
  const groomUtc = useMemo(
    () => localDateTimeToUtc(groom.dob, groom.tob, groomTzOffset),
    [groom.dob, groom.tob, groomTzOffset]
  );

  const brideChart = useMemo(
    () => computeChart(brideUtc, bride.lat, bride.lon, ayanamsa, nodeType),
    [brideUtc, bride.lat, bride.lon, ayanamsa, nodeType]
  );
  const groomChart = useMemo(
    () => computeChart(groomUtc, groom.lat, groom.lon, ayanamsa, nodeType),
    [groomUtc, groom.lat, groom.lon, ayanamsa, nodeType]
  );

  const brideDasha = useMemo(
    () => computeVimshottariDasha(brideChart.positions.moon.siderealLon, brideUtc),
    [brideChart.positions.moon.siderealLon, brideUtc]
  );
  const groomDasha = useMemo(
    () => computeVimshottariDasha(groomChart.positions.moon.siderealLon, groomUtc),
    [groomChart.positions.moon.siderealLon, groomUtc]
  );

  // Pure-Parashari Structural Lagna + 30-Year Parallel Dasha Analysis
  const analysis = useMemo(
    () =>
      computePoruthamAnalysis(
        brideChart,
        groomChart,
        brideDasha,
        groomDasha,
        matchStartYear
      ),
    [brideChart, groomChart, brideDasha, groomDasha, matchStartYear]
  );

  const handleSwapPartners = () => {
    setBride(groom);
    setGroom(bride);
  };

  const applyProfileToPartner = (role: 'bride' | 'groom', profile: SavedProfile) => {
    const profileTzStr = formatOffsetMinutes(profile.tz);
    const nextIana =
      profile.ianaTimezone || lookupIanaFromCoords(profile.lat, profile.lon) || 'Asia/Kolkata';
    const autoCheck = getHistoricalUtcOffset(profile.dob, profile.tob, nextIana);
    const matchedPreset = MODE1_CITY_PRESETS.find(
      (c) => Math.abs(c.lat - profile.lat) < 0.01 && Math.abs(c.lon - profile.lon) < 0.01
    );

    const nextState: PartnerInputState = {
      dob: profile.dob,
      tob: profile.tob,
      cityId: matchedPreset ? matchedPreset.id : 'custom',
      cityName: profile.city,
      lat: profile.lat,
      lon: profile.lon,
      ianaTimezone: nextIana,
      manualTzOffset: autoCheck.offsetString === profileTzStr ? null : profileTzStr,
      loadedProfileName: profile.name,
    };

    if (role === 'bride') {
      setBride(nextState);
    } else {
      setGroom(nextState);
    }
    setPickerTarget(null);
  };

  const overallMeta = getOverallStatusMeta(analysis.overallStatus, lang);
  const { parallelDasha } = analysis;
  const severeSandhiCount = parallelDasha.sandhiOverlaps.filter((s) => s.severity === 'SEVERE').length;

  // Dummy currentSummary required by SavedProfilesDrawer prop interface (hidden in isPickerOnly mode)
  const pickerCurrentSummary = useMemo(() => {
    const ref = pickerTarget === 'groom' ? groom : bride;
    const tzStr = pickerTarget === 'groom' ? groomTzOffset : brideTzOffset;
    return {
      dob: ref.dob,
      tob: ref.tob,
      tzOffset: tzStr,
      ianaTimezone: ref.ianaTimezone,
      city: ref.cityName,
    };
  }, [pickerTarget, bride, groom, brideTzOffset, groomTzOffset]);

  return (
    <div data-testid="porutham-view" className="space-y-5">
      {/* Section Title Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F8FAFC]">
            {lang === 'ta'
              ? 'லக்ன பொருத்தம் & 30 ஆண்டு தசா ஒத்திசைவு'
              : 'Structural Lagna & 30-Year Parallel Dasha Compatibility'}
          </h2>
          <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
            {lang === 'ta'
              ? 'பராசர லக்ன பார்வை மோதல் ஆய்வு மற்றும் இருவரின் மகா தசா கால ஒத்திசைவு'
              : 'Pure Parashari Lagna temperament, cross-aspect polarity, and 30-year Mahadasha synchronization'}
          </p>
        </div>
      </div>

      {/* 1. Dual Bride & Groom Input Cards with Center Swap Button */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 sm:gap-4 items-stretch">
        <PartnerInputCard
          role="bride"
          state={bride}
          chart={brideChart}
          tzOffset={brideTzOffset}
          tzAbbr={brideHistTz.tzAbbr}
          lang={lang}
          onDateChange={(nextDob) =>
            setBride((prev) => ({
              ...prev,
              dob: nextDob,
              manualTzOffset: null,
              loadedProfileName: null,
            }))
          }
          onTimeChange={(nextTob) =>
            setBride((prev) => ({
              ...prev,
              tob: nextTob,
              manualTzOffset: null,
              loadedProfileName: null,
            }))
          }
          onLocationChange={(loc) =>
            setBride((prev) => ({
              ...prev,
              cityId: loc.cityId,
              cityName: loc.cityName,
              lat: loc.lat,
              lon: loc.lon,
              ianaTimezone: loc.ianaTimezone,
              manualTzOffset: null,
              loadedProfileName: null,
            }))
          }
          onOpenProfilePicker={() => setPickerTarget('bride')}
        />

        {/* Desktop Center Circular Swap Button */}
        <div className="hidden lg:flex items-center justify-center">
          <button
            type="button"
            data-testid="porutham-swap-desktop"
            onClick={handleSwapPartners}
            title={lang === 'ta' ? 'பெண் ↔ ஆண் இடமாற்று' : 'Swap Bride & Groom'}
            aria-label={lang === 'ta' ? 'பெண் ↔ ஆண் இடமாற்று' : 'Swap Bride and Groom'}
            className="w-11 h-11 rounded-full border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#161F33] shadow-sm flex items-center justify-center theme-text-accent transition-transform active:scale-95 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile Full-Width Swap Button */}
        <div className="flex lg:hidden">
          <button
            type="button"
            data-testid="porutham-swap-mobile"
            onClick={handleSwapPartners}
            className="w-full h-10 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-[#161F33] text-xs font-extrabold theme-text-accent flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ta' ? 'பெண் ↔ ஆண் இடமாற்று' : 'Swap Bride ↔ Groom'}</span>
          </button>
        </div>

        <PartnerInputCard
          role="groom"
          state={groom}
          chart={groomChart}
          tzOffset={groomTzOffset}
          tzAbbr={groomHistTz.tzAbbr}
          lang={lang}
          onDateChange={(nextDob) =>
            setGroom((prev) => ({
              ...prev,
              dob: nextDob,
              manualTzOffset: null,
              loadedProfileName: null,
            }))
          }
          onTimeChange={(nextTob) =>
            setGroom((prev) => ({
              ...prev,
              tob: nextTob,
              manualTzOffset: null,
              loadedProfileName: null,
            }))
          }
          onLocationChange={(loc) =>
            setGroom((prev) => ({
              ...prev,
              cityId: loc.cityId,
              cityName: loc.cityName,
              lat: loc.lat,
              lon: loc.lon,
              ianaTimezone: loc.ianaTimezone,
              manualTzOffset: null,
              loadedProfileName: null,
            }))
          }
          onOpenProfilePicker={() => setPickerTarget('groom')}
        />
      </div>

      {/* 2. Controls Bar: Match Start Year (- / Select 1980-2060 / +) & Side-by-Side D1 Toggle */}
      <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
            <CalendarRange className="w-4 h-4 theme-text-accent shrink-0" aria-hidden="true" />
            <span>{lang === 'ta' ? 'திருமணத் தொடக்க ஆண்டு' : 'Match Start Year'}</span>
          </span>

          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] overflow-hidden">
            <button
              type="button"
              data-testid="match-year-dec"
              disabled={matchStartYear <= 1980}
              onClick={() => setMatchStartYear((y) => Math.max(1980, y - 1))}
              aria-label={lang === 'ta' ? 'முந்தைய ஆண்டு' : 'Previous Year'}
              className="w-9 h-9 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#1E293B] disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <select
              data-testid="match-start-year-select"
              aria-label={lang === 'ta' ? 'திருமணத் தொடக்க ஆண்டு' : 'Match Start Year'}
              value={matchStartYear}
              onChange={(e) => setMatchStartYear(Number(e.target.value))}
              className="h-9 px-3 bg-transparent text-xs font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums cursor-pointer focus:outline-none"
            >
              {YEAR_OPTIONS.map((yr) => (
                <option
                  key={yr}
                  value={yr}
                  className="bg-white dark:bg-[#111827] text-slate-900 dark:text-[#F8FAFC]"
                >
                  {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-testid="match-year-inc"
              disabled={matchStartYear >= 2060}
              onClick={() => setMatchStartYear((y) => Math.min(2060, y + 1))}
              aria-label={lang === 'ta' ? 'அடுத்த ஆண்டு' : 'Next Year'}
              className="w-9 h-9 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-[#1E293B] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <span className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8] tabular-nums">
            ({parallelDasha.matchStartYear} – {parallelDasha.matchEndYear})
          </span>
        </div>

        {/* Toggle Switch for Side-by-Side D1 Rasi Charts */}
        <button
          type="button"
          role="switch"
          aria-checked={showSideBySideCharts}
          data-testid="toggle-side-by-side-charts"
          onClick={() => setShowSideBySideCharts((prev) => !prev)}
          className="inline-flex items-center gap-2.5 cursor-pointer select-none"
        >
          <Grid2x2 className="w-4 h-4 theme-text-accent shrink-0" aria-hidden="true" />
          <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
            {lang === 'ta'
              ? 'இருவரின் D1 ராசி கட்டங்களை அருகருகே காட்டு'
              : 'Show Side-by-Side D1 Rasi Charts'}
          </span>
          <span
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              showSideBySideCharts
                ? 'theme-btn-primary'
                : 'bg-slate-200 dark:bg-[#2D3748]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                showSideBySideCharts ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Optional Side-by-Side Compact 1:1 Bride & Groom D1 Rasi Charts */}
      {showSideBySideCharts && (
        <div
          data-testid="porutham-side-by-side-charts"
          className="grid grid-cols-1 lg:grid-cols-2 gap-4"
        >
          <CompactSouthIndianD1
            chart={brideChart}
            role="bride"
            profileName={bride.loadedProfileName}
            lang={lang}
          />
          <CompactSouthIndianD1
            chart={groomChart}
            role="groom"
            profileName={groom.loadedProfileName}
            lang={lang}
          />
        </div>
      )}

      {/* 3. Structural Compatibility Summary Card */}
      <section
        data-testid="porutham-summary-card"
        className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 space-y-4 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 theme-text-accent shrink-0" aria-hidden="true" />
            <h3 className="font-heading text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC]">
              {lang === 'ta' ? 'கட்டமைப்பு பொருத்த சுருக்கம்' : 'Structural Compatibility Summary'}
            </h3>
          </div>
          <span
            data-testid="porutham-overall-badge"
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold ${overallMeta.badgeClass}`}
          >
            {overallMeta.label}
          </span>
        </div>

        {/* 3 Metric Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50/75 dark:bg-[#0F172A]/75 p-3.5">
            <div className="text-[10.5px] font-bold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta' ? 'லக்ன இணக்கம்' : 'Lagna Harmony'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="metric-lagna-harmony"
                className="font-heading text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums"
              >
                {analysis.lagnaHarmonyScore}/7
              </span>
              <span className="text-[11px] font-bold theme-text-accent">
                {lang === 'ta' ? analysis.axisInfo.labelTa : analysis.axisInfo.labelEn}
              </span>
            </div>
            <div className="mt-1 text-[10.5px] font-semibold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta' ? 'அதிபதி உறவு:' : 'Lords:'}{' '}
              {getNaturalRelationLabel(analysis.lordRelation, lang)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50/75 dark:bg-[#0F172A]/75 p-3.5">
            <div className="text-[10.5px] font-bold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta' ? 'தசா ஒத்திசைவு' : 'Dasha Match'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="metric-dasha-match"
                className="font-heading text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums"
              >
                {analysis.dashaAlignmentPercent}%
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8] tabular-nums">
                {parallelDasha.matchStartYear}–{parallelDasha.matchEndYear}
              </span>
            </div>
            <div className="mt-1 text-[10.5px] font-semibold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta'
                ? `${parallelDasha.asymmetricClashes.length} ஒருபக்க · ${parallelDasha.doubleChallengingWindows.length} இருபக்க சவால்`
                : `${parallelDasha.asymmetricClashes.length} Asymmetric · ${parallelDasha.doubleChallengingWindows.length} Double Challenging`}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-slate-50/75 dark:bg-[#0F172A]/75 p-3.5">
            <div className="text-[10.5px] font-bold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta' ? 'தசா சந்தி (< 12 மாதம்)' : 'Dasha Sandhi'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                data-testid="metric-dasha-sandhi"
                className="font-heading text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums"
              >
                {analysis.sandhiCount}
              </span>
              <span className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8]">
                {analysis.sandhiCount === 0
                  ? lang === 'ta'
                    ? 'மோதல் இல்லை'
                    : 'No Overlaps'
                  : lang === 'ta'
                  ? 'சந்திப்புகள்'
                  : 'Overlaps'}
              </span>
            </div>
            <div className="mt-1 text-[10.5px] font-semibold text-slate-500 dark:text-[#94A3B8]">
              {severeSandhiCount > 0
                ? lang === 'ta'
                  ? `${severeSandhiCount} தீவிர (< 6 மாதம்)`
                  : `${severeSandhiCount} Severe (< 6 Mos)`
                : lang === 'ta'
                ? 'தீவிர சந்தி இல்லை'
                : 'No Severe Sandhi (< 6 Mos)'}
            </div>
          </div>
        </div>

        {/* Side-by-Side Bride & Groom Lagna Influence Signature Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <SignatureMiniCard
            role="bride"
            profileName={bride.loadedProfileName}
            signature={analysis.brideSignature}
            currentDasha={analysis.brideCurrentDasha}
            lang={lang}
          />
          <SignatureMiniCard
            role="groom"
            profileName={groom.loadedProfileName}
            signature={analysis.groomSignature}
            currentDasha={analysis.groomCurrentDasha}
            lang={lang}
          />
        </div>
      </section>

      {/* 4. Lagna Character & Aspect Clashes Section (HIDE HARMONIOUS) */}
      <section data-testid="lagna-clashes-section" className="space-y-3">
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 theme-text-accent shrink-0" aria-hidden="true" />
            <h3 className="font-heading text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC]">
              {lang === 'ta'
                ? 'லக்ன குணாதிசயம் & பார்வை மோதல்கள்'
                : 'Lagna Character & Aspect Clashes'}
            </h3>
          </div>
          <span className="text-xs font-bold text-slate-500 dark:text-[#94A3B8] tabular-nums">
            {analysis.nonHarmoniousChecks.length === 0
              ? lang === 'ta'
                ? '7/7 இணக்கம்'
                : '7/7 Harmonious'
              : lang === 'ta'
              ? `${analysis.nonHarmoniousChecks.length} கவனம் / மோதல்`
              : `${analysis.nonHarmoniousChecks.length} Flagged of 7`}
          </span>
        </div>

        {analysis.nonHarmoniousChecks.length === 0 ? (
          <div
            data-testid="all-harmonious-banner"
            className="rounded-2xl border border-emerald-300 dark:border-emerald-500/45 bg-emerald-50/90 dark:bg-emerald-500/12 px-4 sm:px-5 py-3.5 flex items-center gap-3 text-emerald-900 dark:text-emerald-200"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-extrabold">
              {lang === 'ta'
                ? 'அனைத்து 7 லக்ன & பார்வை சோதனைகளும் இணக்கமாக உள்ளன — மோதல் இல்லை.'
                : 'All 7 Lagna & Aspect checks are harmonious — no clashes detected.'}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {analysis.nonHarmoniousChecks.map((check) => (
              <div
                key={check.id}
                data-testid={`clash-card-${check.id}`}
                data-clash-status={check.status}
                className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] p-4 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {check.status === 'CLASH' ? (
                      <AlertOctagon
                        className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                      {lang === 'ta' ? check.titleTa : check.titleEn}
                    </h4>
                  </div>

                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${getClashBadgeClass(
                      check.status
                    )}`}
                  >
                    {check.status === 'CLASH'
                      ? lang === 'ta'
                        ? 'மோதல்'
                        : 'Clash'
                      : lang === 'ta'
                      ? 'கவனம்'
                      : 'Caution'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  {lang === 'ta' ? check.detailTa : check.detailEn}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[10.5px]">
                  {check.bridePlanets.length > 0 && (
                    <div className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#EC4899]" />
                      {check.bridePlanets.map((p) => (
                        <span
                          key={`b-${p}`}
                          className={`rounded-full px-1.5 py-0.2 font-bold ${PLANET_META[p].badgeClass}`}
                        >
                          {getPlanetName(p, lang)}
                        </span>
                      ))}
                    </div>
                  )}
                  {check.groomPlanets.length > 0 && (
                    <div className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
                      {check.groomPlanets.map((p) => (
                        <span
                          key={`g-${p}`}
                          className={`rounded-full px-1.5 py-0.2 font-bold ${PLANET_META[p].badgeClass}`}
                        >
                          {getPlanetName(p, lang)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. 30-Year Parallel Dasha Card (Heading strictly "30-YEAR PARALLEL DASHA" / "30 ஆண்டு தசா ஒத்திசைவு") */}
      <section
        data-testid="parallel-dasha-card"
        className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 space-y-5 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-[#1F2937]">
          <h3
            data-testid="parallel-dasha-heading"
            className="font-heading text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC]"
          >
            {lang === 'ta' ? '30 ஆண்டு தசா ஒத்திசைவு' : '30-Year Parallel Dasha'}
          </h3>

          {/* Tier Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-bold text-slate-600 dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              <span>{lang === 'ta' ? 'இருவரும் சாதகம்' : 'Both Favorable'}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500" />
              <span>{lang === 'ta' ? 'கலப்பு' : 'Harmonious / Mixed'}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
              <span>{lang === 'ta' ? 'ஒருபக்க அழுத்தம்' : 'Asymmetric'}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
              <span>{lang === 'ta' ? 'இருபக்க சவால்' : 'Double Challenging'}</span>
            </span>
          </div>
        </div>

        {/* Visual Proportional Dual-Track Mahadasha Bars + Year Ruler */}
        <div className="space-y-2.5">
          {/* Year Ruler */}
          <div className="flex items-center justify-between text-[10.5px] font-extrabold text-slate-500 dark:text-[#94A3B8] tabular-nums pl-[58px] sm:pl-[68px]">
            <span>{parallelDasha.matchStartYear}</span>
            <span>{parallelDasha.matchStartYear + 10}</span>
            <span>{parallelDasha.matchStartYear + 20}</span>
            <span>{parallelDasha.matchEndYear}</span>
          </div>

          {/* Bride Track */}
          <div className="flex items-center gap-2">
            <div className="w-[50px] sm:w-[60px] shrink-0 flex items-center gap-1.5 text-[10.5px] font-extrabold text-slate-700 dark:text-slate-200">
              <span className="w-2 h-2 rounded-full bg-[#EC4899] shrink-0" />
              <span className="truncate">{lang === 'ta' ? 'பெண்' : 'Bride'}</span>
            </div>
            <div className="relative flex-1 h-8 rounded-lg bg-slate-100 dark:bg-[#161F33] overflow-hidden">
              {parallelDasha.brideTrack.map((block) => (
                <div
                  key={block.id}
                  style={{
                    left: `${block.startOffsetPct}%`,
                    width: `${block.widthPct}%`,
                  }}
                  title={`${getPlanetName(block.lord, lang)} (${getRatingLabel(
                    block.rating,
                    lang
                  )}) · ${formatMonthYear(block.startDate, lang)} – ${formatMonthYear(
                    block.endDate,
                    lang
                  )}`}
                  className={`absolute top-0 bottom-0 flex items-center justify-center px-1 text-[10px] font-extrabold truncate ${getTrackBarClass(
                    block.rating
                  )}`}
                >
                  {block.widthPct >= 8 ? getPlanetShort(block.lord, lang) : ''}
                </div>
              ))}
            </div>
          </div>

          {/* Groom Track */}
          <div className="flex items-center gap-2">
            <div className="w-[50px] sm:w-[60px] shrink-0 flex items-center gap-1.5 text-[10.5px] font-extrabold text-slate-700 dark:text-slate-200">
              <span className="w-2 h-2 rounded-full bg-[#3B82F6] shrink-0" />
              <span className="truncate">{lang === 'ta' ? 'ஆண்' : 'Groom'}</span>
            </div>
            <div className="relative flex-1 h-8 rounded-lg bg-slate-100 dark:bg-[#161F33] overflow-hidden">
              {parallelDasha.groomTrack.map((block) => (
                <div
                  key={block.id}
                  style={{
                    left: `${block.startOffsetPct}%`,
                    width: `${block.widthPct}%`,
                  }}
                  title={`${getPlanetName(block.lord, lang)} (${getRatingLabel(
                    block.rating,
                    lang
                  )}) · ${formatMonthYear(block.startDate, lang)} – ${formatMonthYear(
                    block.endDate,
                    lang
                  )}`}
                  className={`absolute top-0 bottom-0 flex items-center justify-center px-1 text-[10px] font-extrabold truncate ${getTrackBarClass(
                    block.rating
                  )}`}
                >
                  {block.widthPct >= 8 ? getPlanetShort(block.lord, lang) : ''}
                </div>
              ))}
            </div>
          </div>

          {/* Combined Synchronization Ribbon */}
          <div className="flex items-center gap-2">
            <div className="w-[50px] sm:w-[60px] shrink-0 text-[10px] font-bold text-slate-500 dark:text-[#94A3B8] truncate">
              {lang === 'ta' ? 'இணைவு' : 'Sync'}
            </div>
            <div className="relative flex-1 h-3 rounded-full bg-slate-100 dark:bg-[#161F33] overflow-hidden">
              {parallelDasha.segments.map((seg) => {
                const tm = getTierMeta(seg.tier, lang);
                return (
                  <div
                    key={seg.id}
                    style={{
                      left: `${seg.startOffsetPct}%`,
                      width: `${seg.widthPct}%`,
                    }}
                    className={`absolute top-0 bottom-0 border-r border-white/40 dark:border-[#0B0F19]/40 ${tm.barClass}`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Segment Breakdown Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1F2937]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#161F33] border-b border-slate-200 dark:border-[#1F2937] text-[10.5px] font-bold text-slate-600 dark:text-[#94A3B8]">
                <th className="py-2.5 px-3 whitespace-nowrap">
                  {lang === 'ta' ? 'கால அளவு' : 'Period'}
                </th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">
                  {lang === 'ta' ? 'ஆண்டு' : 'Span'}
                </th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">
                  {lang === 'ta' ? 'பெண் மகா தசா' : 'Bride Mahadasha'}
                </th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">
                  {lang === 'ta' ? 'ஆண் மகா தசா' : 'Groom Mahadasha'}
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  {lang === 'ta' ? 'ஒத்திசைவு நிலை' : 'Sync Tier'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
              {parallelDasha.segments.map((seg) => {
                const tm = getTierMeta(seg.tier, lang);
                return (
                  <tr
                    key={seg.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-[#161F33]/60 transition-colors"
                  >
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-200 tabular-nums whitespace-nowrap">
                      {formatMonthYear(seg.startDate, lang)} – {formatMonthYear(seg.endDate, lang)}
                    </td>
                    <td className="py-2.5 px-2.5 font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                      {seg.durationYears.toFixed(1)} {lang === 'ta' ? 'ஆ' : 'YR'}
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            PLANET_META[seg.brideLord].badgeClass
                          }`}
                        >
                          {getPlanetName(seg.brideLord, lang)}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${getRatingPillClass(
                            seg.brideRating
                          )}`}
                        >
                          {getRatingLabel(seg.brideRating, lang)}
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            PLANET_META[seg.groomLord].badgeClass
                          }`}
                        >
                          {getPlanetName(seg.groomLord, lang)}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${getRatingPillClass(
                            seg.groomRating
                          )}`}
                        >
                          {getRatingLabel(seg.groomRating, lang)}
                        </span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold ${tm.pillClass}`}
                      >
                        {tm.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom 3 Insight Panels: Asymmetric Clashes, Double Challenging, Dasha Sandhi Overlaps */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Asymmetric Dasha Clashes */}
          <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-500/5 p-3.5 space-y-2">
            <h4 className="text-xs font-extrabold text-amber-900 dark:text-amber-300">
              {lang === 'ta' ? 'ஒருபக்க தசா அழுத்தங்கள்' : 'Asymmetric Dasha Clashes'}
            </h4>
            {parallelDasha.asymmetricClashes.length === 0 ? (
              <p className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta'
                  ? '30 ஆண்டுகளில் குறிப்பிடத்தக்க ஒருபக்க அழுத்தம் இல்லை.'
                  : 'No asymmetric clash windows (≥ 0.25 yr) in this 30-year span.'}
              </p>
            ) : (
              <ul className="space-y-1.5 text-[11px]">
                {parallelDasha.asymmetricClashes.map((seg) => (
                  <li
                    key={seg.id}
                    className="rounded-lg bg-white/85 dark:bg-[#111827] border border-amber-200/70 dark:border-amber-500/25 px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between gap-2 font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
                      <span>
                        {formatMonthYear(seg.startDate, lang)} – {formatMonthYear(seg.endDate, lang)}
                      </span>
                      <span className="text-amber-700 dark:text-amber-300">
                        {seg.durationYears.toFixed(1)} {lang === 'ta' ? 'ஆ' : 'YR'}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-600 dark:text-[#94A3B8] mt-0.5">
                      {lang === 'ta' ? 'பெண்' : 'Bride'}: {getPlanetName(seg.brideLord, lang)} (
                      {getRatingLabel(seg.brideRating, lang)}) ·{' '}
                      {lang === 'ta' ? 'ஆண்' : 'Groom'}: {getPlanetName(seg.groomLord, lang)} (
                      {getRatingLabel(seg.groomRating, lang)})
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Double Challenging Windows */}
          <div className="rounded-xl border border-rose-200/80 dark:border-rose-500/30 bg-rose-50/40 dark:bg-rose-500/5 p-3.5 space-y-2">
            <h4 className="text-xs font-extrabold text-rose-900 dark:text-rose-300">
              {lang === 'ta' ? 'இருபக்க சவால் காலங்கள்' : 'Double Challenging Windows'}
            </h4>
            {parallelDasha.doubleChallengingWindows.length === 0 ? (
              <p className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta'
                  ? 'இருவருக்கும் ஒரே நேரத்தில் சவாலான மகா தசா இல்லை.'
                  : 'No double challenging windows (≥ 0.25 yr) in this 30-year span.'}
              </p>
            ) : (
              <ul className="space-y-1.5 text-[11px]">
                {parallelDasha.doubleChallengingWindows.map((seg) => (
                  <li
                    key={seg.id}
                    className="rounded-lg bg-white/85 dark:bg-[#111827] border border-rose-200/70 dark:border-rose-500/25 px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between gap-2 font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
                      <span>
                        {formatMonthYear(seg.startDate, lang)} – {formatMonthYear(seg.endDate, lang)}
                      </span>
                      <span className="text-rose-700 dark:text-rose-300">
                        {seg.durationYears.toFixed(1)} {lang === 'ta' ? 'ஆ' : 'YR'}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-600 dark:text-[#94A3B8] mt-0.5">
                      {lang === 'ta' ? 'பெண்' : 'Bride'}: {getPlanetName(seg.brideLord, lang)} ·{' '}
                      {lang === 'ta' ? 'ஆண்' : 'Groom'}: {getPlanetName(seg.groomLord, lang)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Dasha Sandhi Overlaps (< 12 Months) */}
          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-500/5 p-3.5 space-y-2">
            <h4 className="text-xs font-extrabold text-indigo-900 dark:text-indigo-300">
              {lang === 'ta' ? 'தசா சந்தி இணைவு (< 12 மாதம்)' : 'Dasha Sandhi Overlaps (< 12 Months)'}
            </h4>
            {parallelDasha.sandhiOverlaps.length === 0 ? (
              <p className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta'
                  ? '12 மாத இடைவெளிக்குள் மகா தசா மாற்ற சந்திப்பு இல்லை.'
                  : 'No Mahadasha transition overlaps within 12 months.'}
              </p>
            ) : (
              <ul className="space-y-1.5 text-[11px]">
                {parallelDasha.sandhiOverlaps.map((s) => (
                  <li
                    key={s.id}
                    data-testid={`sandhi-item-${s.severity.toLowerCase()}`}
                    className="rounded-lg bg-white/85 dark:bg-[#111827] border border-indigo-200/70 dark:border-indigo-500/25 px-2.5 py-2 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.2 rounded-full text-[9.5px] font-extrabold ${
                          s.severity === 'SEVERE'
                            ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40'
                            : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40'
                        }`}
                      >
                        {s.severity === 'SEVERE'
                          ? lang === 'ta'
                            ? 'தீவிர சந்தி'
                            : 'Severe'
                          : lang === 'ta'
                          ? 'மிதமான சந்தி'
                          : 'Moderate'}
                      </span>
                      <span className="text-[10.5px] font-extrabold text-slate-700 dark:text-slate-300 tabular-nums">
                        {s.monthsApart.toFixed(1)} {lang === 'ta' ? 'மாதம்' : 'MOS'}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-600 dark:text-[#94A3B8] space-y-0.5 tabular-nums">
                      <div>
                        <span className="font-bold text-[#EC4899]">
                          {lang === 'ta' ? 'பெண்:' : 'Bride:'}
                        </span>{' '}
                        {getPlanetName(s.brideFromLord, lang)} → {getPlanetName(s.brideToLord, lang)}{' '}
                        ({formatMonthYear(s.brideTransitionDate, lang)})
                      </div>
                      <div>
                        <span className="font-bold text-[#3B82F6]">
                          {lang === 'ta' ? 'ஆண்:' : 'Groom:'}
                        </span>{' '}
                        {getPlanetName(s.groomFromLord, lang)} → {getPlanetName(s.groomToLord, lang)}{' '}
                        ({formatMonthYear(s.groomTransitionDate, lang)})
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Picker-Only SavedProfilesDrawer for Bride or Groom */}
      <SavedProfilesDrawer
        isOpen={pickerTarget !== null}
        profiles={savedProfiles}
        activeProfileId={null}
        currentSummary={pickerCurrentSummary}
        lang={lang}
        isPickerOnly={true}
        pickerTitle={
          pickerTarget === 'bride'
            ? lang === 'ta'
              ? 'பெண் ஜாதகம் தேர்வு'
              : 'Select Bride Profile'
            : lang === 'ta'
            ? 'ஆண் ஜாதகம் தேர்வு'
            : 'Select Groom Profile'
        }
        onClose={() => setPickerTarget(null)}
        onSaveNew={() => {}}
        onUpdateActive={() => {}}
        onLoadProfile={(profile) => {
          if (pickerTarget) {
            applyProfileToPartner(pickerTarget, profile);
          }
        }}
        onRenameProfile={() => {}}
        onDeleteProfile={() => {}}
      />
    </div>
  );
};
