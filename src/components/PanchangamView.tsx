import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Moon,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import {
  CITY_PRESETS,
  getAyanamsaShortLabel,
  getNakshatraName,
  getPlanetName,
  getPlanetShort,
  getRasiName,
  MODE1_CITY_PRESETS,
  PLANET_META,
} from '../data/astrologyData';
import {
  addDaysToDateStr,
  computePanchangamSnapshot,
  findAffectedSavedProfiles,
  refreshActiveHora,
  WEEKDAY_LIST,
  type PanchangamLimbInfo,
  type PanchangamTimingCategory,
} from '../lib/panchangam';
import { getHistoricalUtcOffset, getNowInIanaTimezone } from '../lib/timezone';
import type { AyanamsaType, Language, NodeType, SavedProfile } from '../types/astrology';
import { LocationCombobox, type SelectedLocationPayload } from './LocationCombobox';

const DEFAULT_PANCHANGAM_CITY = CITY_PRESETS[0]; // Chennai

interface PanchangamViewProps {
  ayanamsa: AyanamsaType;
  nodeType: NodeType;
  lang: Language;
  savedProfiles: SavedProfile[];
  onOpenSavedProfile: (profile: SavedProfile) => void;
}

function formatGregorianHeader(dateStr: string, lang: Language): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const y = parseInt(yStr, 10) || 2025;
  const m = parseInt(mStr, 10) || 1;
  const d = parseInt(dStr, 10) || 1;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const monthsEn = [
    'JAN',
    'FEB',
    'MAR',
    'APR',
    'MAY',
    'JUN',
    'JUL',
    'AUG',
    'SEP',
    'OCT',
    'NOV',
    'DEC',
  ];
  const monthsTa = [
    'ஜனவரி',
    'பிப்ரவரி',
    'மார்ச்',
    'ஏப்ரல்',
    'மே',
    'ஜூன்',
    'ஜூலை',
    'ஆகஸ்ட்',
    'செப்டம்பர்',
    'அக்டோபர்',
    'நவம்பர்',
    'டிசம்பர்',
  ];
  const dd = String(d).padStart(2, '0');
  if (lang === 'ta') {
    return `${dd} ${monthsTa[(m - 1) % 12]} ${y}`;
  }
  return `${dd} ${monthsEn[(m - 1) % 12]} ${y}`;
}

function getTimingStyles(category: PanchangamTimingCategory): {
  card: string;
  badge: string;
  dot: string;
  chip: string;
} {
  switch (category) {
    case 'auspicious':
      return {
        card: 'border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/55 dark:bg-emerald-500/[0.07]',
        badge: 'text-emerald-700 dark:text-emerald-300',
        dot: 'bg-emerald-500',
        chip: 'bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border-emerald-300/80 dark:border-emerald-500/40',
      };
    case 'neutral_repeat':
      return {
        card: 'border-amber-200/90 dark:border-amber-500/35 bg-amber-50/60 dark:bg-amber-500/[0.08]',
        badge: 'text-amber-700 dark:text-amber-300',
        dot: 'bg-amber-500',
        chip: 'bg-amber-100/90 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border-amber-300/80 dark:border-amber-500/40',
      };
    case 'inauspicious':
      return {
        card: 'border-rose-200/90 dark:border-rose-500/30 bg-rose-50/55 dark:bg-rose-500/[0.07]',
        badge: 'text-rose-700 dark:text-rose-300',
        dot: 'bg-rose-500',
        chip: 'bg-rose-100/90 dark:bg-rose-500/20 text-rose-900 dark:text-rose-200 border-rose-300/80 dark:border-rose-500/40',
      };
  }
}

const PanchangamViewInner: React.FC<PanchangamViewProps> = ({
  ayanamsa,
  nodeType,
  lang,
  savedProfiles,
  onOpenSavedProfile,
}) => {
  const [cityId, setCityId] = useState<string>(DEFAULT_PANCHANGAM_CITY.id);
  const [cityName, setCityName] = useState<string>(DEFAULT_PANCHANGAM_CITY.nameEn);
  const [lat, setLat] = useState<number>(DEFAULT_PANCHANGAM_CITY.lat);
  const [lon, setLon] = useState<number>(DEFAULT_PANCHANGAM_CITY.lon);
  const [ianaTimezone, setIanaTimezone] = useState<string>(DEFAULT_PANCHANGAM_CITY.ianaTimezone);
  const [dateStr, setDateStr] = useState<string>(
    () => getNowInIanaTimezone(DEFAULT_PANCHANGAM_CITY.ianaTimezone).dateStr
  );
  const [isHoraExpanded, setIsHoraExpanded] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Silent 60-second live Hora ticker — updates elapsed progress with zero flicker or ephemeris recompute
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const cityLabel = useMemo(() => {
    const preset = MODE1_CITY_PRESETS.find((c) => c.id === cityId);
    if (preset) {
      return lang === 'ta' ? preset.nameTa : preset.nameEn;
    }
    return cityName || (lang === 'ta' ? 'சென்னை' : 'Chennai');
  }, [cityId, cityName, lang]);

  // Historical DST offset for selected date & location
  const histTz = useMemo(
    () => getHistoricalUtcOffset(dateStr, '12:00:00', ianaTimezone),
    [dateStr, ianaTimezone]
  );

  // Full offline astronomical Panchangam & 24H Hora snapshot
  const snapshot = useMemo(
    () => computePanchangamSnapshot(dateStr, histTz.offsetString, lat, lon, ayanamsa),
    [dateStr, histTz.offsetString, lat, lon, ayanamsa]
  );

  // Lightweight active Hora calculation from cached snapshot
  const activeHora = useMemo(() => refreshActiveHora(snapshot, nowMs), [snapshot, nowMs]);

  // Automatic scan of Saved Charts for Chandrashtama
  const affectedSavedProfiles = useMemo(
    () => findAffectedSavedProfiles(savedProfiles, snapshot.chandrashtama, ayanamsa, nodeType),
    [savedProfiles, snapshot.chandrashtama, ayanamsa, nodeType]
  );

  const handleSelectLocation = (loc: SelectedLocationPayload) => {
    setCityId(loc.cityId);
    setCityName(loc.cityName);
    setLat(loc.lat);
    setLon(loc.lon);
    setIanaTimezone(loc.ianaTimezone);
  };

  const handleToday = () => {
    const nowInTz = getNowInIanaTimezone(ianaTimezone);
    setDateStr(nowInTz.dateStr);
    setNowMs(Date.now());
  };

  const weekdayMeta = WEEKDAY_LIST[snapshot.weekdayIndex];
  const dayHours = Math.floor(snapshot.sunTimes.dayLengthMinutes / 60);
  const dayMins = snapshot.sunTimes.dayLengthMinutes % 60;
  const activeHoraLordMeta = PLANET_META[activeHora.slot.lord];

  const dayHoras = snapshot.horas.slice(0, 12);
  const nightHoras = snapshot.horas.slice(12, 24);

  const limbsList: Array<{
    key: string;
    labelEn: string;
    labelTa: string;
    limb: PanchangamLimbInfo;
  }> = [
    { key: 'tithi', labelEn: 'Tithi', labelTa: 'திதி', limb: snapshot.tithi },
    { key: 'vara', labelEn: 'Vara', labelTa: 'வாரம்', limb: snapshot.vara },
    { key: 'nakshatra', labelEn: 'Nakshatra', labelTa: 'நட்சத்திரம்', limb: snapshot.nakshatra },
    { key: 'yoga', labelEn: 'Yoga', labelTa: 'யோகம்', limb: snapshot.yoga },
    { key: 'karana', labelEn: 'Karana', labelTa: 'கரணம்', limb: snapshot.karana },
  ];

  return (
    <div data-testid="panchangam-view" className="space-y-5">
      {/* 1. Date Navigation & Independent Worldwide City Selector */}
      <section
        aria-label={lang === 'ta' ? 'பஞ்சாங்க தேதி & இடம்' : 'Panchangam Date and Location'}
        className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 transition-colors duration-200"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
          {/* Date Controls */}
          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="panchangam-date-input"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-[#94A3B8]"
              >
                <CalendarDays className="w-3.5 h-3.5 theme-text-accent" aria-hidden="true" />
                {lang === 'ta' ? 'பஞ்சாங்க தேதி' : 'PANCHANGAM DATE'}
              </label>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
                UTC{histTz.offsetString}
                {histTz.tzAbbr ? ` (${histTz.tzAbbr})` : ''} •{' '}
                <span className="preserve-case">{ianaTimezone}</span>
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="grid grid-cols-3 sm:contents gap-2">
                <button
                  type="button"
                  data-testid="panchangam-prev-btn"
                  onClick={() => setDateStr((prev) => addDaysToDateStr(prev, -1))}
                  className="sm:order-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1F2937] text-slate-700 dark:text-slate-200 text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ta' ? 'முந்தைய' : 'PREV'}</span>
                </button>

                <button
                  type="button"
                  data-testid="panchangam-today-btn"
                  onClick={handleToday}
                  className="sm:order-3 h-10 px-3.5 rounded-lg border theme-btn-soft text-xs font-extrabold inline-flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap"
                >
                  {lang === 'ta' ? 'இன்று' : 'TODAY'}
                </button>

                <button
                  type="button"
                  data-testid="panchangam-next-btn"
                  onClick={() => setDateStr((prev) => addDaysToDateStr(prev, 1))}
                  className="sm:order-4 h-10 px-3 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1F2937] text-slate-700 dark:text-slate-200 text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{lang === 'ta' ? 'அடுத்த' : 'NEXT'}</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <input
                id="panchangam-date-input"
                data-testid="panchangam-date-input"
                type="date"
                min="1800-01-01"
                max="2200-12-31"
                value={dateStr}
                onChange={(e) => e.target.value && setDateStr(e.target.value)}
                className="sm:order-2 w-full sm:flex-1 sm:min-w-[150px] h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-3 text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus transition-colors"
              />
            </div>
          </div>

          {/* Worldwide Location Combobox */}
          <div className="lg:col-span-5">
            <LocationCombobox
              cityLabel={cityLabel}
              lang={lang}
              onSelectLocation={handleSelectLocation}
            />
          </div>
        </div>
      </section>

      {/* 2. Tamil Solar Date & Sunrise/Sunset Hero Banner */}
      <section
        data-testid="panchangam-hero-banner"
        className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-5 sm:p-6 transition-colors duration-200"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Left: Tamil Solar Date & Gregorian Heading */}
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="panchangam-tamil-date"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full theme-btn-soft border text-xs font-extrabold"
              >
                <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'ta'
                    ? `${snapshot.tamilDate.monthNameTa} ${snapshot.tamilDate.dayNumber}`
                    : `${snapshot.tamilDate.monthNameEn} ${snapshot.tamilDate.dayNumber}`}
                </span>
              </span>

              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[#161F33] border border-slate-200 dark:border-[#2D3748] text-[11px] font-bold text-slate-600 dark:text-[#94A3B8]">
                {getAyanamsaShortLabel(ayanamsa, lang)}
              </span>

              {snapshot.sunTimes.isPolarFallback && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                  {lang === 'ta' ? 'துருவ நிலையான சூரிய நேரம்' : 'POLAR FALLBACK TIMES'}
                </span>
              )}
            </div>

            <h2 className="font-heading text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-[#F8FAFC] leading-tight">
              {formatGregorianHeader(dateStr, lang)} •{' '}
              <span className="theme-text-accent">
                {lang === 'ta' ? weekdayMeta.ta : weekdayMeta.en}
              </span>
            </h2>

            <p className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
              {cityLabel} ({Math.abs(lat).toFixed(2)}°{lat >= 0 ? 'N' : 'S'},{' '}
              {Math.abs(lon).toFixed(2)}°{lon >= 0 ? 'E' : 'W'}) ·{' '}
              {lang === 'ta' ? 'வார அதிபதி:' : 'DAY LORD:'}{' '}
              <span className="text-slate-800 dark:text-slate-200 font-bold">
                {getPlanetName(weekdayMeta.lord, lang)}
              </span>
            </p>
          </div>

          {/* Right: Exact Astronomical Sunrise / Sunset / Daylight Cards */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/50 dark:bg-amber-500/[0.07] px-2.5 sm:px-3.5 py-2.5 min-w-0 sm:min-w-[112px]">
              <div className="flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 truncate">
                <Sunrise className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{lang === 'ta' ? 'சூரிய உதயம்' : 'SUNRISE'}</span>
              </div>
              <div
                data-testid="panchangam-sunrise"
                className="mt-1 font-heading text-xs sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums whitespace-nowrap"
              >
                {snapshot.sunTimes.sunriseLabel}
              </div>
            </div>

            <div className="rounded-xl border border-orange-200/80 dark:border-orange-500/30 bg-orange-50/50 dark:bg-orange-500/[0.07] px-2.5 sm:px-3.5 py-2.5 min-w-0 sm:min-w-[112px]">
              <div className="flex items-center gap-1 text-[10px] font-bold text-orange-700 dark:text-orange-300 truncate">
                <Sunset className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{lang === 'ta' ? 'சூரிய அஸ்தமனம்' : 'SUNSET'}</span>
              </div>
              <div
                data-testid="panchangam-sunset"
                className="mt-1 font-heading text-xs sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums whitespace-nowrap"
              >
                {snapshot.sunTimes.sunsetLabel}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#2D3748] bg-slate-50/80 dark:bg-[#161F33] px-2.5 sm:px-3.5 py-2.5 min-w-0 sm:min-w-[104px]">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-[#94A3B8] truncate">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{lang === 'ta' ? 'பகல் நேரம்' : 'DAYLIGHT'}</span>
              </div>
              <div className="mt-1 font-heading text-xs sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums whitespace-nowrap">
                {dayHours}H {String(dayMins).padStart(2, '0')}M
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Live Running Planetary Hora Card + Collapsible 24H Schedule */}
      <section
        data-testid="panchangam-hora-card"
        className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] overflow-hidden transition-colors duration-200"
      >
        <div className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-base font-extrabold ${activeHoraLordMeta.badgeClass}`}
              >
                {lang === 'ta'
                  ? getPlanetShort(activeHora.slot.lord, lang)
                  : activeHoraLordMeta.symbol}
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-extrabold text-slate-500 dark:text-[#94A3B8]">
                    {activeHora.isLiveWindow
                      ? lang === 'ta'
                        ? 'நடப்பு ஓரை'
                        : 'LIVE RUNNING HORA'
                      : lang === 'ta'
                      ? 'முதல் சூரிய உதய ஓரை'
                      : 'OPENING SUNRISE HORA'}
                  </span>
                  {activeHora.isLiveWindow && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {lang === 'ta' ? 'நேரலை' : 'LIVE'}
                    </span>
                  )}
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#161F33] text-slate-600 dark:text-[#94A3B8]">
                    {activeHora.slot.isDay
                      ? lang === 'ta'
                        ? `பகல் ஓரை #${activeHora.slot.horaNumberInHalf}/12`
                        : `DAY HORA #${activeHora.slot.horaNumberInHalf}/12`
                      : lang === 'ta'
                      ? `இரவு ஓரை #${activeHora.slot.horaNumberInHalf}/12`
                      : `NIGHT HORA #${activeHora.slot.horaNumberInHalf}/12`}
                  </span>
                </div>

                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h3 className="font-heading text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                    {lang === 'ta'
                      ? `${getPlanetName(activeHora.slot.lord, lang)} ஓரை`
                      : `${getPlanetName(activeHora.slot.lord, lang)} HORA`}
                  </h3>
                  <span className="text-xs font-bold text-slate-600 dark:text-[#94A3B8] tabular-nums">
                    {activeHora.slot.windowLabel}
                  </span>
                </div>

                <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-[#94A3B8]">
                  {lang === 'ta' ? activeHora.slot.qualityTa : activeHora.slot.qualityEn}
                  {activeHora.isLiveWindow && (
                    <span className="ml-2 theme-text-accent font-bold tabular-nums">
                      •{' '}
                      {lang === 'ta'
                        ? `${activeHora.remainingMinutes} நிமிடம் மீதம்`
                        : `${activeHora.remainingMinutes}M REMAINING`}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="toggle-hora-schedule-btn"
              onClick={() => setIsHoraExpanded((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1F2937] text-xs font-extrabold text-slate-800 dark:text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>
                {lang === 'ta' ? '24 மணி ஓரை அட்டவணை' : '24H HORA SCHEDULE'}
              </span>
              {isHoraExpanded ? (
                <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Active Hora Progress Bar */}
          <div className="mt-3.5">
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#161F33] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${activeHora.isLiveWindow ? Math.max(2, activeHora.elapsedPercent) : 0}%`,
                  backgroundColor: 'var(--theme-accent)',
                }}
              />
            </div>
          </div>
        </div>

        {/* Collapsible 24-Hour Day & Night Planetary Hora Schedule */}
        {isHoraExpanded && (
          <div
            data-testid="hora-24h-schedule"
            className="border-t border-slate-200 dark:border-[#1F2937] bg-slate-50/50 dark:bg-[#0E1525] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4"
          >
            {/* 12 Day Horas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-700 dark:text-slate-200 px-1">
                <span className="inline-flex items-center gap-1.5">
                  <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                  {lang === 'ta' ? 'பகல் ஓரைகள் (12)' : 'DAY HORAS (12)'}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  {snapshot.sunTimes.sunriseLabel} – {snapshot.sunTimes.sunsetLabel}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-[#1F2937] overflow-hidden">
                {dayHoras.map((slot) => {
                  const isActive = activeHora.isLiveWindow && activeHora.slot.index === slot.index;
                  const meta = PLANET_META[slot.lord];
                  const styles = getTimingStyles(slot.qualityCategory);
                  return (
                    <div
                      key={slot.index}
                      className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                        isActive ? 'theme-btn-soft font-extrabold' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 text-[10px] font-bold text-slate-400 tabular-nums">
                          {String(slot.horaNumberInHalf).padStart(2, '0')}
                        </span>
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {getPlanetName(slot.lord, lang)}
                        </span>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                        {slot.windowLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 12 Night Horas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-700 dark:text-slate-200 px-1">
                <span className="inline-flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-indigo-500" aria-hidden="true" />
                  {lang === 'ta' ? 'இரவு ஓரைகள் (12)' : 'NIGHT HORAS (12)'}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  {snapshot.sunTimes.sunsetLabel} – {snapshot.sunTimes.nextSunriseLabel}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-[#1F2937] bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-[#1F2937] overflow-hidden">
                {nightHoras.map((slot) => {
                  const isActive = activeHora.isLiveWindow && activeHora.slot.index === slot.index;
                  const meta = PLANET_META[slot.lord];
                  const styles = getTimingStyles(slot.qualityCategory);
                  return (
                    <div
                      key={slot.index}
                      className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                        isActive ? 'theme-btn-soft font-extrabold' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 text-[10px] font-bold text-slate-400 tabular-nums">
                          {String(slot.horaNumberInHalf).padStart(2, '0')}
                        </span>
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {getPlanetName(slot.lord, lang)}
                        </span>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${styles.dot}`} />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                        {slot.windowLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 4. Responsive 2-Column Desktop Grid: Five Panchangam Limbs + Daily Timings */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Five Panchangam Limbs + Special Vratam Pills */}
        <section
          data-testid="panchangam-limbs-card"
          className="xl:col-span-6 bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 flex flex-col transition-colors duration-200"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#1F2937]">
            <div>
              <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                {lang === 'ta' ? 'பஞ்சாங்க ஐந்து அங்கங்கள்' : 'FIVE PANCHANGAM LIMBS'}
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta'
                  ? `சூரிய உதயம் (${snapshot.sunTimes.sunriseLabel}) அடிப்படை`
                  : `ANCHORED AT SUNRISE (${snapshot.sunTimes.sunriseLabel})`}
              </p>
            </div>

            {snapshot.vratamTags.length > 0 && (
              <div data-testid="panchangam-vratam-tags" className="flex flex-wrap items-center gap-1.5">
                {snapshot.vratamTags.map((tag) => (
                  <span
                    key={tag.id}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-[10px] font-extrabold"
                  >
                    <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{lang === 'ta' ? tag.labelTa : tag.labelEn}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-[#1F2937] flex-1">
            {limbsList.map(({ key, labelEn, labelTa, limb }) => (
              <div
                key={key}
                data-testid={`limb-${key}`}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 w-24 shrink-0">
                      {lang === 'ta' ? labelTa : labelEn}
                    </span>
                    <span className="font-heading text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                      {lang === 'ta' ? limb.nameTa : limb.nameEn}
                    </span>
                    {limb.pada && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#161F33] text-[10px] font-bold text-slate-600 dark:text-[#94A3B8]">
                        {lang === 'ta' ? limb.detailTa : limb.detailEn}
                      </span>
                    )}
                    {limb.lord && (
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${PLANET_META[limb.lord].badgeClass}`}
                      >
                        {getPlanetName(limb.lord, lang)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="sm:text-right pl-26 sm:pl-0 shrink-0">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                    {lang === 'ta' ? 'முடிவு:' : 'UNTIL'} {limb.endTimeLabel}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                    {lang === 'ta' ? 'அடுத்து:' : 'NEXT:'}{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {lang === 'ta' ? limb.nextNameTa : limb.nextNameEn}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Daily Timings (3-State Color Coding: Emerald / Amber-Gold / Rose) */}
        <section
          data-testid="panchangam-timings-card"
          className="xl:col-span-6 bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 flex flex-col transition-colors duration-200"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#1F2937]">
            <div>
              <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                {lang === 'ta' ? 'தினசரி நேரங்கள்' : 'DAILY TIMINGS'}
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta'
                  ? 'சூரிய உதயம்–அஸ்தமனம் அஷ்டமப் பிரிவுகள்'
                  : 'PROPORTIONAL SUNRISE–SUNSET OCTANTS'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-bold text-slate-500 dark:text-[#94A3B8]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {lang === 'ta' ? 'சுபம்' : 'AUSPICIOUS'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                {lang === 'ta' ? 'மத்திமம்' : 'NEUTRAL'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                {lang === 'ta' ? 'அசுபம்' : 'INAUSPICIOUS'}
              </span>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 flex-1">
            {snapshot.timings.map((slot) => {
              const styles = getTimingStyles(slot.category);
              return (
                <div
                  key={slot.id}
                  data-testid={`timing-${slot.id}`}
                  data-category={slot.category}
                  className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${styles.card}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${styles.dot}`} />
                      <span className={`font-heading text-xs font-extrabold ${styles.badge}`}>
                        {lang === 'ta' ? slot.labelTa : slot.labelEn}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-4 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'ta' ? slot.subLabelTa : slot.subLabelEn}
                    </p>
                  </div>

                  <div className="flex flex-wrap sm:flex-col sm:items-end gap-1.5 pl-4 sm:pl-0 shrink-0">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-extrabold tabular-nums whitespace-nowrap ${styles.chip}`}
                    >
                      {slot.windowLabel}
                    </span>
                    {slot.secondaryWindowLabel && (
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-extrabold tabular-nums whitespace-nowrap ${styles.chip}`}
                      >
                        {slot.secondaryWindowLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 5. Chandrashtama Alert Card + Automatic Saved Charts Scanner */}
      <section
        data-testid="panchangam-chandrashtama-card"
        className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 space-y-4 transition-colors duration-200"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/35 flex items-center justify-center shrink-0">
              <Moon className="w-5 h-5 text-rose-600 dark:text-rose-300" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                {lang === 'ta' ? 'சந்திராஷ்டம எச்சரிக்கை' : 'CHANDRASHTAMA ALERT'}
              </h3>
              <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                {lang === 'ta' ? 'கோச்சார சந்திரன் (உதயம்):' : 'TRANSIT MOON AT SUNRISE:'}{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {getRasiName(snapshot.chandrashtama.transitMoonRasi, lang)}
                </strong>{' '}
                · {getNakshatraName(snapshot.chandrashtama.transitMoonNakshatraIndex, lang)} (
                {lang === 'ta' ? 'பாதம்' : 'PADA'} {snapshot.chandrashtama.transitMoonPada})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta' ? 'சந்திராஷ்டம ராசி:' : 'AFFECTED NATAL RASI:'}
            </span>
            <span
              data-testid="chandrashtama-affected-rasi"
              className="inline-flex items-center px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 text-rose-900 dark:text-rose-200 text-xs font-extrabold"
            >
              {getRasiName(snapshot.chandrashtama.affectedRasi, lang)}
            </span>
          </div>
        </div>

        {/* Affected Nakshatras */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 dark:text-[#94A3B8]">
            {lang === 'ta' ? 'சந்திராஷ்டம நட்சத்திரங்கள்:' : 'AFFECTED NAKSHATRAS:'}
          </span>
          {snapshot.chandrashtama.affectedNakshatraIndices.map((nakIdx) => (
            <span
              key={nakIdx}
              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#161F33] border border-slate-200 dark:border-[#2D3748] text-xs font-bold text-slate-800 dark:text-slate-200"
            >
              {getNakshatraName(nakIdx, lang)}
            </span>
          ))}
        </div>

        {/* Moon Rasi Transition Callout (if Moon changes sign before Next Sunrise) */}
        {snapshot.chandrashtama.hasTransition &&
          snapshot.chandrashtama.secondaryAffectedRasi !== null && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-500/[0.08] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-amber-900 dark:text-amber-200">
                <span className="font-extrabold">
                  {lang === 'ta' ? 'ராசி மாற்றம்:' : 'SIGN TRANSITION AT'}{' '}
                  {snapshot.chandrashtama.transitionLabel}
                </span>{' '}
                → {lang === 'ta' ? 'அடுத்து சந்திராஷ்டமம்:' : 'NEXT AFFECTED:'}{' '}
                <strong>
                  {getRasiName(snapshot.chandrashtama.secondaryAffectedRasi, lang)}
                </strong>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {snapshot.chandrashtama.secondaryAffectedNakshatraIndices.map((nakIdx) => (
                  <span
                    key={nakIdx}
                    className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-[11px] font-bold"
                  >
                    {getNakshatraName(nakIdx, lang)}
                  </span>
                ))}
              </div>
            </div>
          )}

        {/* Personal Saved Charts Chandrashtama Banner */}
        {affectedSavedProfiles.length > 0 ? (
          <div
            data-testid="chandrashtama-saved-alert"
            className="rounded-xl border border-rose-300 dark:border-rose-500/45 bg-rose-50 dark:bg-rose-500/12 p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-rose-800 dark:text-rose-200">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'ta'
                  ? `சேமித்த ஜாதக எச்சரிக்கை (${affectedSavedProfiles.length}) — இன்று சந்திராஷ்டமம்`
                  : `SAVED CHART ALERT (${affectedSavedProfiles.length}) — UNDER CHANDRASHTAMA TODAY`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {affectedSavedProfiles.map(({ profile, natalMoonRasi, phase }) => (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onOpenSavedProfile(profile)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-rose-200 dark:border-rose-500/40 hover:border-rose-400 text-xs font-bold text-slate-900 dark:text-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <span>{profile.name}</span>
                  <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                    ({getRasiName(natalMoonRasi, lang)}
                    {phase === 'secondary' && snapshot.chandrashtama.transitionLabel
                      ? ` · ${lang === 'ta' ? 'பின்' : 'AFTER'} ${snapshot.chandrashtama.transitionLabel}`
                      : ''}
                    )
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-rose-500 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        ) : savedProfiles.length > 0 ? (
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/[0.07] px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ta'
                ? `உங்கள் சேமித்த ${savedProfiles.length} ஜாதகங்களுக்கும் இன்று சந்திராஷ்டமம் இல்லை.`
                : `ALL ${savedProfiles.length} SAVED CHARTS ARE CLEAR OF CHANDRASHTAMA TODAY.`}
            </span>
          </div>
        ) : null}
      </section>
    </div>
  );
};

export const PanchangamView = React.memo(PanchangamViewInner);
