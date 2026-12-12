import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarSearch, ChevronDown, ChevronRight, Crosshair, X } from 'lucide-react';
import {
  getNakshatraName,
  getPlanetName,
  getPlanetShort,
  PLANET_META,
} from '../data/astrologyData';
import { computeElapsedPercent } from '../lib/dashaProgress';
import {
  computePranaPeriods,
  computeSookshmaPeriods,
  findDashaPathForDate,
  formatDdmmyyyyInput,
  localDateTimeToUtc,
  parseDdmmyyyyDate,
  utcToLocalParts,
} from '../lib/ephemeris';
import type {
  DashaLordId,
  Language,
  PranaNode,
  SookshmaNode,
  VimshottariResult,
} from '../types/astrology';

export interface DashaLookupDatePayload {
  dateUtc: Date;
  label: string;
  mahaLord: DashaLordId;
  bhuktiLord: DashaLordId;
  antaramLord: DashaLordId;
}

interface VimshottariDashaTreeProps {
  dasha: VimshottariResult;
  tzOffset: string;
  lang: Language;
  onLookupDateChange?: (payload: DashaLookupDatePayload | null) => void;
  resetLookupSignal?: number;
  d1SpotlightActive?: boolean;
  onToggleD1Spotlight?: () => void;
}

interface LookupHighlightState {
  mahaId: string;
  bhuktiId: string;
  antaramId: string;
  sookshmaId: string | null;
  pranaId: string | null;
  mahaLord: DashaLordId;
  bhuktiLord: DashaLordId;
  antaramLord: DashaLordId;
  label: string;
}

const VimshottariDashaTreeInner: React.FC<VimshottariDashaTreeProps> = ({
  dasha,
  tzOffset,
  lang,
  onLookupDateChange,
  resetLookupSignal = 0,
  d1SpotlightActive = false,
  onToggleD1Spotlight,
}) => {
  const [expandedMahas, setExpandedMahas] = useState<Record<string, boolean>>({});
  const [expandedBhuktis, setExpandedBhuktis] = useState<Record<string, boolean>>({});
  const [expandedAntarams, setExpandedAntarams] = useState<Record<string, boolean>>({});
  const [expandedSookshmas, setExpandedSookshmas] = useState<Record<string, boolean>>({});
  const [pulseMode, setPulseMode] = useState<'current' | 'lookup' | null>(null);

  // Top-right DD/MM/YYYY Date Lookup State
  const [lookupInput, setLookupInput] = useState<string>('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupTarget, setLookupTarget] = useState<LookupHighlightState | null>(null);

  const activeMahaRef = useRef<HTMLDivElement | null>(null);
  const activeBhuktiRef = useRef<HTMLDivElement | null>(null);
  const activeAntaramRef = useRef<HTMLDivElement | null>(null);
  const activeSookshmaRef = useRef<HTMLDivElement | null>(null);
  const activePranaRef = useRef<HTMLDivElement | null>(null);

  const targetAntaramRef = useRef<HTMLDivElement | null>(null);
  const targetSookshmaRef = useRef<HTMLDivElement | null>(null);
  const targetPranaRef = useRef<HTMLDivElement | null>(null);

  // Auto-expand currently active Mahadasha & Bhukti whenever chart changes (Sookshma & Prana collapsed)
  useEffect(() => {
    const nextMahas: Record<string, boolean> = {};
    const nextBhuktis: Record<string, boolean> = {};
    if (dasha.activeMahadasha) {
      nextMahas[dasha.activeMahadasha.id] = true;
    } else if (dasha.mahadashas.length > 0) {
      nextMahas[dasha.mahadashas[0].id] = true;
    }
    if (dasha.activeBhukti) {
      nextBhuktis[dasha.activeBhukti.id] = true;
    }
    setExpandedMahas(nextMahas);
    setExpandedBhuktis(nextBhuktis);
    setExpandedAntarams({});
    setExpandedSookshmas({});
    setLookupTarget(null);
    setLookupError(null);
    setLookupInput('');
  }, [dasha]);

  // Sync clear when "Reset to Today" is clicked in MajorTransitsStrip
  useEffect(() => {
    if (resetLookupSignal > 0) {
      setLookupTarget(null);
      setLookupError(null);
      setLookupInput('');
    }
  }, [resetLookupSignal]);

  const toggleMaha = (id: string) => {
    setExpandedMahas((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleBhukti = (id: string) => {
    setExpandedBhuktis((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAntaram = (id: string) => {
    setExpandedAntarams((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSookshma = (id: string) => {
    setExpandedSookshmas((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Stable reference timestamp per dasha instance for progress bars & lazy Sookshma/Prana active markers
  const nowDate = useMemo(() => new Date(), [dasha]);

  // Strictly lazy memoized Sookshma computation ONLY for currently expanded Antaram nodes
  const sookshmaByAntaramId = useMemo(() => {
    const map: Record<string, SookshmaNode[]> = {};
    const openIds = Object.keys(expandedAntarams).filter((id) => expandedAntarams[id]);
    if (openIds.length === 0) return map;
    const openSet = new Set(openIds);

    for (const maha of dasha.mahadashas) {
      for (const bhukti of maha.bhuktis) {
        for (const ant of bhukti.antarams) {
          if (openSet.has(ant.id)) {
            map[ant.id] = computeSookshmaPeriods(ant, nowDate);
          }
        }
      }
    }
    return map;
  }, [dasha, expandedAntarams, nowDate]);

  // Strictly lazy memoized Prana computation ONLY for currently expanded Sookshma nodes
  const pranaBySookshmaId = useMemo(() => {
    const map: Record<string, PranaNode[]> = {};
    const openIds = Object.keys(expandedSookshmas).filter((id) => expandedSookshmas[id]);
    if (openIds.length === 0) return map;
    const openSet = new Set(openIds);

    for (const sList of Object.values(sookshmaByAntaramId)) {
      for (const sookshma of sList) {
        if (openSet.has(sookshma.id)) {
          map[sookshma.id] = computePranaPeriods(sookshma, nowDate);
        }
      }
    }
    return map;
  }, [sookshmaByAntaramId, expandedSookshmas, nowDate]);

  const fmtDate = (d: Date) => utcToLocalParts(d, tzOffset).displayDate;
  const fmtDateTimeRange = (start: Date, end: Date) => {
    const s = utcToLocalParts(start, tzOffset);
    const e = utcToLocalParts(end, tzOffset);
    if (s.dateStr === e.dateStr) {
      return `${s.displayDate}, ${s.timeStr.slice(0, 5)} – ${e.timeStr.slice(0, 5)}`;
    }
    return `${s.displayDateTime} – ${e.displayDateTime}`;
  };

  const handleClearLookup = () => {
    setLookupTarget(null);
    setLookupError(null);
    setLookupInput('');
    onLookupDateChange?.(null);
  };

  const handleJumpToCurrent = () => {
    if (!dasha.activeMahadasha) return;
    setLookupTarget(null);
    setLookupError(null);
    setLookupInput('');
    onLookupDateChange?.(null);

    // Strictly expand ONLY down to Antaram (Mahadasha -> Bhukti -> Antaram); keep Sookshma & Prana collapsed
    setExpandedMahas((prev) => ({
      ...prev,
      [dasha.activeMahadasha!.id]: true,
    }));
    if (dasha.activeBhukti) {
      setExpandedBhuktis((prev) => ({
        ...prev,
        [dasha.activeBhukti!.id]: true,
      }));
    }
    setExpandedAntarams({});
    setExpandedSookshmas({});

    setPulseMode('current');
    window.setTimeout(() => {
      const targetEl =
        activeAntaramRef.current ?? activeBhuktiRef.current ?? activeMahaRef.current;
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    window.setTimeout(() => setPulseMode(null), 1500);
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseDdmmyyyyDate(lookupInput);
    if (!parsed) {
      setLookupError(
        lang === 'ta'
          ? 'சரியான DD/MM/YYYY தேதியை உள்ளிடவும்'
          : 'Enter a valid DD/MM/YYYY date'
      );
      return;
    }

    if (dasha.mahadashas.length === 0) return;

    const firstStartMs = dasha.mahadashas[0].startDate.getTime();
    const lastEndMs = dasha.mahadashas[dasha.mahadashas.length - 1].endDate.getTime();

    const startOfDayUtc = localDateTimeToUtc(parsed.isoDate, '00:00:00', tzOffset);
    const noonUtc = localDateTimeToUtc(parsed.isoDate, '12:00:00', tzOffset);
    const endOfDayUtc = localDateTimeToUtc(parsed.isoDate, '23:59:59', tzOffset);

    let queryUtc = noonUtc;
    if (noonUtc.getTime() < firstStartMs && endOfDayUtc.getTime() >= firstStartMs) {
      queryUtc = new Date(firstStartMs);
    } else if (noonUtc.getTime() >= lastEndMs && startOfDayUtc.getTime() < lastEndMs) {
      queryUtc = new Date(lastEndMs - 1000);
    }

    const path = findDashaPathForDate(dasha, queryUtc);
    if (!path) {
      const cycleStart = fmtDate(dasha.mahadashas[0].startDate);
      const cycleEnd = fmtDate(dasha.mahadashas[dasha.mahadashas.length - 1].endDate);
      setLookupError(
        lang === 'ta'
          ? `120 ஆண்டு வரம்பிற்குள் இல்லை (${cycleStart} – ${cycleEnd})`
          : `Outside 120-year cycle (${cycleStart} – ${cycleEnd})`
      );
      return;
    }

    const cleanLabel = lookupInput.trim();
    setLookupError(null);
    setLookupTarget({
      mahaId: path.mahadasha.id,
      bhuktiId: path.bhukti.id,
      antaramId: path.antaram.id,
      sookshmaId: path.sookshma?.id ?? null,
      pranaId: path.prana?.id ?? null,
      mahaLord: path.mahadasha.lord,
      bhuktiLord: path.bhukti.lord,
      antaramLord: path.antaram.lord,
      label: cleanLabel,
    });

    // Strictly expand ONLY down to Antaram (Mahadasha -> Bhukti -> Antaram); keep Sookshma & Prana collapsed
    setExpandedMahas((prev) => ({ ...prev, [path.mahadasha.id]: true }));
    setExpandedBhuktis((prev) => ({ ...prev, [path.bhukti.id]: true }));
    setExpandedAntarams({});
    setExpandedSookshmas({});

    // Sync target date & MD/BD/AD lords upward to MajorTransitsStrip & D1 Spotlight
    onLookupDateChange?.({
      dateUtc: queryUtc,
      label: cleanLabel,
      mahaLord: path.mahadasha.lord,
      bhuktiLord: path.bhukti.lord,
      antaramLord: path.antaram.lord,
    });

    setPulseMode('lookup');
    window.setTimeout(() => {
      targetAntaramRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    window.setTimeout(() => setPulseMode(null), 1600);
  };

  const renderProgressBar = (startDate: Date, endDate: Date, compact = false) => {
    const pct = computeElapsedPercent(startDate, endDate, nowDate);
    return (
      <div
        className={`flex items-center gap-2 ${compact ? 'w-full mt-1.5' : 'w-full sm:w-44'}`}
        data-testid="dasha-progress-bar"
      >
        <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 dark:bg-[#1F2937] overflow-hidden">
          <div
            className="h-full rounded-full theme-progress-fill transition-all duration-300"
            style={{ width: `${pct.toFixed(1)}%` }}
          />
        </div>
        <span className="text-[10px] font-bold theme-text-accent tabular-nums whitespace-nowrap">
          {pct.toFixed(1)}%
        </span>
      </div>
    );
  };

  return (
    <section
      aria-label={lang === 'ta' ? 'விம்சோத்தரி தசா (120 ஆண்டுகள்)' : 'Vimshottari Dasha Tree'}
      className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] overflow-hidden scroll-mt-20 transition-colors duration-300 ease-in-out"
    >
      {/* Header: Left Title + Inline Active Now & Jump Button + Subtitle; Right DD/MM/YYYY Lookup + Go */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-[#1F2937] flex flex-col xl:flex-row xl:items-start xl:justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-[#F8FAFC]">
              {lang === 'ta'
                ? 'விம்சோத்தரி தசா — புக்தி — அந்தரம் (120 ஆண்டுகள்)'
                : 'Vimshottari Dasha Tree (120-Year Cycle)'}
            </h3>

            {/* Active Now Strip + Jump to Current Dasha + D1 Spotlight Toggle (inline right after title) */}
            {dasha.activeMahadasha ? (
              <div
                className="flex flex-wrap items-center gap-2"
                data-testid="dasha-active-inline-group"
              >
                <div className="flex flex-wrap items-center gap-1.5 theme-btn-soft border rounded-xl px-2.5 py-1">
                  <span className="text-xs font-bold theme-text-accent whitespace-nowrap">
                    {lang === 'ta' ? 'தற்போது நடப்பு:' : 'Active Now:'}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${
                      PLANET_META[dasha.activeMahadasha.lord].badgeClass
                    }`}
                  >
                    {getPlanetName(dasha.activeMahadasha.lord, lang)}
                  </span>
                  {dasha.activeBhukti && (
                    <>
                      <span
                        className="text-slate-400 dark:text-slate-500 text-xs"
                        aria-hidden="true"
                      >
                        →
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${
                          PLANET_META[dasha.activeBhukti.lord].badgeClass
                        }`}
                      >
                        {getPlanetName(dasha.activeBhukti.lord, lang)}
                      </span>
                    </>
                  )}
                  {dasha.activeAntaram && (
                    <>
                      <span
                        className="text-slate-400 dark:text-slate-500 text-xs"
                        aria-hidden="true"
                      >
                        →
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold ${
                          PLANET_META[dasha.activeAntaram.lord].badgeClass
                        }`}
                      >
                        {getPlanetName(dasha.activeAntaram.lord, lang)}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleJumpToCurrent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl theme-btn-primary text-xs font-bold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'ta' ? 'தற்போதைய தசாவுக்குச் செல்' : 'Jump to Current Dasha'}
                  </span>
                </button>

                {onToggleD1Spotlight && (
                  <button
                    type="button"
                    data-testid="d1-spotlight-toggle"
                    aria-pressed={d1SpotlightActive}
                    onClick={onToggleD1Spotlight}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      d1SpotlightActive
                        ? 'border-amber-400 dark:border-amber-400/70 bg-amber-500 text-[#0B0F19] shadow-xs hover:bg-amber-400'
                        : 'theme-btn-soft hover:brightness-95'
                    }`}
                  >
                    <span>{lang === 'ta' ? 'தசா ஒளிர்வு' : 'D1 Spotlight'}</span>
                  </button>
                )}
              </div>
            ) : onToggleD1Spotlight && dasha.mahadashas.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="d1-spotlight-toggle"
                  aria-pressed={d1SpotlightActive}
                  onClick={onToggleD1Spotlight}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    d1SpotlightActive
                      ? 'border-amber-400 dark:border-amber-400/70 bg-amber-500 text-[#0B0F19] shadow-xs hover:bg-amber-400'
                      : 'theme-btn-soft hover:brightness-95'
                  }`}
                >
                  <span>{lang === 'ta' ? 'தசா ஒளிர்வு' : 'D1 Spotlight'}</span>
                </button>
              </div>
            ) : null}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-[#94A3B8]">
            <span>
              {lang === 'ta' ? 'ஜென்ம நட்சத்திரம்:' : 'Birth Nakshatra:'}{' '}
              <strong className="text-slate-900 dark:text-[#F8FAFC]">
                {getNakshatraName(dasha.birthNakshatraIndex, lang)} ({dasha.birthPada})
              </strong>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span>
              {lang === 'ta' ? 'பிறப்பு தசா இருப்பு:' : 'Balance at Birth:'}{' '}
              <strong className="text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                {getPlanetName(dasha.startingLord, lang)} — {dasha.balanceYears}
                {lang === 'ta' ? ' ஆ ' : 'y '}
                {dasha.balanceMonths}
                {lang === 'ta' ? ' மா ' : 'm '}
                {dasha.balanceDays}
                {lang === 'ta' ? ' நா' : 'd'}
              </strong>
            </span>
          </div>
        </div>

        {/* Top-Right Corner: Optional Spaced Bracketed Summary + Compact DD/MM/YYYY Lookup + Go */}
        <div className="shrink-0 flex flex-col xl:items-end gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            {lookupTarget && (
              <div
                data-testid="dasha-lookup-bracket-summary"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-amber-300/90 dark:border-amber-500/45 bg-amber-50/85 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200 text-xs font-bold whitespace-nowrap"
              >
                <span>
                  [ {getPlanetName(lookupTarget.mahaLord, lang)} →{' '}
                  {getPlanetName(lookupTarget.bhuktiLord, lang)} →{' '}
                  {getPlanetName(lookupTarget.antaramLord, lang)} ]
                </span>
                <button
                  type="button"
                  onClick={handleClearLookup}
                  aria-label={lang === 'ta' ? 'தேதி தேடலை அழி' : 'Clear date lookup'}
                  title={lang === 'ta' ? 'அழி' : 'Clear lookup'}
                  className="inline-flex items-center justify-center w-4 h-4 rounded-full hover:bg-amber-200/80 dark:hover:bg-amber-500/30 text-amber-800 dark:text-amber-200 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            )}

            <form
              onSubmit={handleLookupSubmit}
              className="flex items-center gap-1.5"
              data-testid="dasha-date-lookup-form"
            >
              <div className="relative flex items-center">
                <CalendarSearch
                  className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="dasha-date-lookup-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={lookupInput}
                  onChange={(e) => {
                    const formatted = formatDdmmyyyyInput(e.target.value);
                    setLookupInput(formatted);
                    if (lookupError) setLookupError(null);
                  }}
                  placeholder="DD/MM/YYYY"
                  aria-label={
                    lang === 'ta'
                      ? 'தசா தேதி தேடல் (DD/MM/YYYY)'
                      : 'Lookup Dasha by date (DD/MM/YYYY)'
                  }
                  className="w-[132px] h-9 rounded-xl border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] pl-8 pr-2.5 text-xs font-bold text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 placeholder:font-medium tabular-nums theme-ring-focus transition-colors"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-xl theme-btn-primary text-xs font-bold shadow-xs transition-colors whitespace-nowrap cursor-pointer"
              >
                {lang === 'ta' ? 'செல்' : 'Go'}
              </button>
            </form>
          </div>

          {lookupError && (
            <p
              role="alert"
              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400"
            >
              {lookupError}
            </p>
          )}
        </div>
      </div>

      {/* Collapsible Mahadasha -> Bhukti -> Antaram -> Sookshma -> Prana List */}
      <div className="divide-y divide-slate-200 dark:divide-[#1F2937]">
        {dasha.mahadashas.map((maha) => {
          const isMahaOpen = Boolean(expandedMahas[maha.id]);
          const isMahaTarget = lookupTarget?.mahaId === maha.id;
          const mahaMeta = PLANET_META[maha.lord];

          return (
            <div
              key={maha.id}
              ref={maha.isActive ? activeMahaRef : undefined}
              className={`transition-colors duration-300 ease-in-out ${
                isMahaTarget
                  ? 'bg-amber-50/35 dark:bg-amber-500/8'
                  : maha.isActive
                  ? 'bg-indigo-50/25 dark:bg-indigo-500/8'
                  : 'bg-white dark:bg-[#111827]'
              }`}
            >
              {/* Level 1: Mahadasha Row */}
              <button
                type="button"
                aria-expanded={isMahaOpen}
                onClick={() => toggleMaha(maha.id)}
                className="w-full px-4 sm:px-6 py-3 flex flex-col gap-2 text-left hover:bg-slate-50 dark:hover:bg-[#161F33] transition-colors cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isMahaOpen ? (
                      <ChevronDown
                        className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronRight
                        className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-bold min-w-[38px] ${mahaMeta.badgeClass}`}
                    >
                      {getPlanetShort(maha.lord, lang)}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-[#F8FAFC]">
                      {getPlanetName(maha.lord, lang)}{' '}
                      <span className="font-medium text-slate-500 dark:text-[#94A3B8]">
                        {lang === 'ta' ? 'மகா தசா' : 'Mahadasha'}
                      </span>
                    </span>
                    {maha.isActive && (
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 rounded-md px-2 py-0.5 whitespace-nowrap">
                        {lang === 'ta' ? 'தற்போது நடப்பு' : 'Active Now'}
                      </span>
                    )}
                    {isMahaTarget && lookupTarget && (
                      <span className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 rounded-md px-2 py-0.5 whitespace-nowrap tabular-nums">
                        {lookupTarget.label}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm tabular-nums text-slate-700 dark:text-slate-300 ml-6 sm:ml-0">
                    {maha.isActive && renderProgressBar(maha.startDate, maha.endDate)}
                    <span className="font-semibold">
                      {fmtDate(maha.startDate)} — {fmtDate(maha.endDate)}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium whitespace-nowrap">
                      {maha.durationYears.toFixed(2)} {lang === 'ta' ? 'ஆ' : 'yrs'}
                    </span>
                  </div>
                </div>
              </button>

              {/* Level 2: Bhukti Rows */}
              {isMahaOpen && (
                <div className="border-t border-slate-100 dark:border-[#1F2937] bg-slate-50/50 dark:bg-[#0B0F19]/60 pl-6 sm:pl-11 pr-3 sm:pr-6 py-2 space-y-1.5 transition-colors duration-300 ease-in-out">
                  {maha.bhuktis.map((bhukti) => {
                    const isBhuktiOpen = Boolean(expandedBhuktis[bhukti.id]);
                    const isBhuktiTarget = lookupTarget?.bhuktiId === bhukti.id;
                    const bhuktiMeta = PLANET_META[bhukti.lord];

                    return (
                      <div
                        key={bhukti.id}
                        ref={bhukti.isActive ? activeBhuktiRef : undefined}
                        className={`rounded-xl border transition-colors duration-300 ease-in-out ${
                          isBhuktiTarget
                            ? 'border-amber-400 dark:border-amber-500/60 bg-white dark:bg-[#111827]'
                            : bhukti.isActive
                            ? 'border-indigo-300 dark:border-indigo-500/50 bg-white dark:bg-[#111827]'
                            : 'border-slate-200/80 dark:border-[#1F2937] bg-white dark:bg-[#111827]'
                        }`}
                      >
                        <button
                          type="button"
                          aria-expanded={isBhuktiOpen}
                          onClick={() => toggleBhukti(bhukti.id)}
                          className="w-full px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-50/80 dark:hover:bg-[#161F33] rounded-xl transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isBhuktiOpen ? (
                              <ChevronDown
                                className="w-3.5 h-3.5 text-slate-500 dark:text-[#94A3B8] shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronRight
                                className="w-3.5 h-3.5 text-slate-500 dark:text-[#94A3B8] shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${bhuktiMeta.badgeClass}`}
                            >
                              {getPlanetShort(bhukti.lord, lang)}
                            </span>
                            <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                              {getPlanetName(maha.lord, lang)} / {getPlanetName(bhukti.lord, lang)}{' '}
                              <span className="font-normal text-slate-500 dark:text-[#94A3B8]">
                                {lang === 'ta' ? 'புக்தி' : 'Bhukti'}
                              </span>
                            </span>
                            {bhukti.isActive && (
                              <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 rounded px-1.5 py-0.5 whitespace-nowrap">
                                {lang === 'ta' ? 'நடப்பு' : 'Active'}
                              </span>
                            )}
                            {isBhuktiTarget && lookupTarget && (
                              <span className="text-[10px] font-extrabold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 rounded px-1.5 py-0.5 whitespace-nowrap tabular-nums">
                                {lookupTarget.label}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums ml-5 sm:ml-0">
                            {bhukti.isActive && renderProgressBar(bhukti.startDate, bhukti.endDate)}
                            <span>
                              {fmtDate(bhukti.startDate)} — {fmtDate(bhukti.endDate)}
                            </span>
                          </div>
                        </button>

                        {/* Level 3: Antaram Grid (expandable on click for Level 4 Sookshma) */}
                        {isBhuktiOpen && (
                          <div className="border-t border-slate-100 dark:border-[#1F2937] px-3 sm:px-4 py-2.5 bg-slate-50/40 dark:bg-[#161F33]/50 rounded-b-xl">
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                                {lang === 'ta'
                                  ? 'அந்தரம் (சூக்ஷ்மம் காண கிளிக் செய்க)'
                                  : 'Antaram Sub-Periods (click to expand Sookshma)'}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {bhukti.antarams.map((ant) => {
                                const antMeta = PLANET_META[ant.lord];
                                const isAntaramOpen = Boolean(expandedAntarams[ant.id]);
                                const isAntaramTarget = lookupTarget?.antaramId === ant.id;
                                const sookshmas = isAntaramOpen
                                  ? sookshmaByAntaramId[ant.id] ?? null
                                  : null;

                                return (
                                  <div
                                    key={ant.id}
                                    ref={(el) => {
                                      if (ant.isActive) activeAntaramRef.current = el;
                                      if (isAntaramTarget) targetAntaramRef.current = el;
                                    }}
                                    data-active-antaram={ant.isActive ? 'true' : undefined}
                                    data-target-antaram={isAntaramTarget ? 'true' : undefined}
                                    className={`flex flex-col rounded-lg border text-xs transition-all duration-300 ${
                                      isAntaramOpen ? 'sm:col-span-2 lg:col-span-3' : ''
                                    } ${
                                      isAntaramTarget
                                        ? `border-amber-400 dark:border-amber-500/60 bg-amber-50/70 dark:bg-amber-500/12 ${
                                            pulseMode === 'lookup'
                                              ? 'ring-2 ring-amber-500 dark:ring-amber-400 ring-offset-1 dark:ring-offset-[#111827]'
                                              : ''
                                          }`
                                        : ant.isActive
                                        ? `border-emerald-300 dark:border-emerald-500/45 bg-emerald-50/70 dark:bg-emerald-500/12 ${
                                            pulseMode === 'current'
                                              ? 'ring-2 ring-indigo-500 dark:ring-indigo-400 ring-offset-1 dark:ring-offset-[#111827]'
                                              : ''
                                          }`
                                        : 'border-slate-200/70 dark:border-[#2D3748] bg-white dark:bg-[#111827]'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      aria-expanded={isAntaramOpen}
                                      onClick={() => toggleAntaram(ant.id)}
                                      className="w-full px-2.5 py-2 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          {isAntaramOpen ? (
                                            <ChevronDown
                                              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
                                              aria-hidden="true"
                                            />
                                          ) : (
                                            <ChevronRight
                                              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
                                              aria-hidden="true"
                                            />
                                          )}
                                          <span
                                            className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${antMeta.badgeClass}`}
                                          >
                                            {getPlanetShort(ant.lord, lang)}
                                          </span>
                                          <span className="font-semibold text-slate-800 dark:text-[#F8FAFC] truncate">
                                            {getPlanetName(ant.lord, lang)}
                                          </span>
                                          {ant.isActive && (
                                            <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 shrink-0">
                                              ★
                                            </span>
                                          )}
                                          {isAntaramTarget && lookupTarget && (
                                            <span className="text-[9.5px] font-extrabold text-amber-800 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-500/20 rounded px-1 py-0.2 shrink-0 tabular-nums">
                                              {lookupTarget.label}
                                            </span>
                                          )}
                                        </div>
                                        <span className="text-[11px] text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                                          {fmtDate(ant.startDate)} – {fmtDate(ant.endDate)}
                                        </span>
                                      </div>
                                      {ant.isActive &&
                                        renderProgressBar(ant.startDate, ant.endDate, true)}
                                    </button>

                                    {/* Level 4: Lazy Sookshma Periods */}
                                    {isAntaramOpen && sookshmas && (
                                      <div
                                        data-testid="sookshma-list"
                                        className="border-t border-slate-200/70 dark:border-[#2D3748] px-3 py-2.5 bg-slate-50/75 dark:bg-[#0B0F19]/55 rounded-b-lg space-y-2"
                                      >
                                        <div className="text-[10.5px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                                          {lang === 'ta'
                                            ? `சூக்ஷ்மம் — ${getPlanetName(ant.lord, lang)} அந்தரம் (பிராணன் காண கிளிக் செய்க)`
                                            : `Sookshma Sub-Periods — ${getPlanetName(ant.lord, lang)} Antaram (click for Prana)`}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                                          {sookshmas.map((sookshma) => {
                                            const sMeta = PLANET_META[sookshma.lord];
                                            const isSookshmaOpen = Boolean(
                                              expandedSookshmas[sookshma.id]
                                            );
                                            const isSookshmaTarget =
                                              lookupTarget?.sookshmaId === sookshma.id;
                                            const pranas = isSookshmaOpen
                                              ? pranaBySookshmaId[sookshma.id] ?? null
                                              : null;

                                            return (
                                              <div
                                                key={sookshma.id}
                                                ref={(el) => {
                                                  if (sookshma.isActive)
                                                    activeSookshmaRef.current = el;
                                                  if (isSookshmaTarget)
                                                    targetSookshmaRef.current = el;
                                                }}
                                                data-active-sookshma={
                                                  sookshma.isActive ? 'true' : undefined
                                                }
                                                data-target-sookshma={
                                                  isSookshmaTarget ? 'true' : undefined
                                                }
                                                className={`rounded-lg border transition-all duration-200 ${
                                                  isSookshmaOpen
                                                    ? 'sm:col-span-2 lg:col-span-3'
                                                    : ''
                                                } ${
                                                  isSookshmaTarget
                                                    ? 'border-amber-400 dark:border-amber-500/60 bg-amber-50/80 dark:bg-amber-500/15'
                                                    : sookshma.isActive
                                                    ? 'border-emerald-300 dark:border-emerald-500/50 bg-emerald-50/80 dark:bg-emerald-500/15'
                                                    : 'border-slate-200/80 dark:border-[#2D3748] bg-white dark:bg-[#111827]'
                                                }`}
                                              >
                                                <button
                                                  type="button"
                                                  aria-expanded={isSookshmaOpen}
                                                  onClick={() => toggleSookshma(sookshma.id)}
                                                  className="w-full px-2.5 py-1.5 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] rounded-lg transition-colors cursor-pointer"
                                                >
                                                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                      {isSookshmaOpen ? (
                                                        <ChevronDown
                                                          className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0"
                                                          aria-hidden="true"
                                                        />
                                                      ) : (
                                                        <ChevronRight
                                                          className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0"
                                                          aria-hidden="true"
                                                        />
                                                      )}
                                                      <span
                                                        className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9.5px] font-bold shrink-0 ${sMeta.badgeClass}`}
                                                      >
                                                        {getPlanetShort(sookshma.lord, lang)}
                                                      </span>
                                                      <span className="text-[11px] font-semibold text-slate-800 dark:text-[#F8FAFC] truncate">
                                                        {getPlanetName(sookshma.lord, lang)}
                                                      </span>
                                                      {sookshma.isActive && (
                                                        <span className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 shrink-0">
                                                          ★
                                                        </span>
                                                      )}
                                                      {isSookshmaTarget && (
                                                        <span className="text-[9.5px] font-extrabold text-amber-800 dark:text-amber-300 shrink-0">
                                                          ●
                                                        </span>
                                                      )}
                                                    </div>
                                                    <span className="text-[10px] text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                                                      {fmtDateTimeRange(
                                                        sookshma.startDate,
                                                        sookshma.endDate
                                                      )}
                                                    </span>
                                                  </div>
                                                  {sookshma.isActive &&
                                                    renderProgressBar(
                                                      sookshma.startDate,
                                                      sookshma.endDate,
                                                      true
                                                    )}
                                                </button>

                                                {/* Level 5: Lazy Prana Periods */}
                                                {isSookshmaOpen && pranas && (
                                                  <div
                                                    data-testid="prana-list"
                                                    className="border-t border-slate-200/70 dark:border-[#2D3748] px-2.5 py-2 bg-slate-50/90 dark:bg-[#0B0F19]/75 rounded-b-lg space-y-1.5"
                                                  >
                                                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-[#94A3B8]">
                                                      {lang === 'ta'
                                                        ? `பிராணன் — ${getPlanetName(sookshma.lord, lang)} சூக்ஷ்மம்`
                                                        : `Prana Sub-Periods — ${getPlanetName(sookshma.lord, lang)} Sookshma`}
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                                                      {pranas.map((prana) => {
                                                        const pMeta = PLANET_META[prana.lord];
                                                        const isPranaTarget =
                                                          lookupTarget?.pranaId === prana.id;
                                                        return (
                                                          <div
                                                            key={prana.id}
                                                            ref={(el) => {
                                                              if (prana.isActive)
                                                                activePranaRef.current = el;
                                                              if (isPranaTarget)
                                                                targetPranaRef.current = el;
                                                            }}
                                                            data-active-prana={
                                                              prana.isActive ? 'true' : undefined
                                                            }
                                                            data-target-prana={
                                                              isPranaTarget ? 'true' : undefined
                                                            }
                                                            className={`px-2 py-1.5 rounded-md border text-[10.5px] transition-all ${
                                                              isPranaTarget
                                                                ? `border-amber-400 dark:border-amber-500/65 bg-amber-100/75 dark:bg-amber-500/20 ${
                                                                    pulseMode === 'lookup'
                                                                      ? 'ring-2 ring-amber-500 dark:ring-amber-400'
                                                                      : ''
                                                                  }`
                                                                : prana.isActive
                                                                ? `border-emerald-300 dark:border-emerald-500/55 bg-emerald-100/70 dark:bg-emerald-500/20 ${
                                                                    pulseMode === 'current'
                                                                      ? 'ring-2 ring-indigo-500 dark:ring-indigo-400'
                                                                      : ''
                                                                  }`
                                                                : 'border-slate-200/70 dark:border-[#2D3748] bg-white dark:bg-[#111827]'
                                                            }`}
                                                          >
                                                            <div className="flex flex-wrap items-center justify-between gap-1">
                                                              <div className="flex items-center gap-1 min-w-0">
                                                                <span
                                                                  className={`inline-flex items-center rounded-full px-1.5 py-0.2 text-[9px] font-bold shrink-0 ${pMeta.badgeClass}`}
                                                                >
                                                                  {getPlanetShort(prana.lord, lang)}
                                                                </span>
                                                                <span className="font-semibold text-slate-800 dark:text-[#F8FAFC] truncate">
                                                                  {getPlanetName(prana.lord, lang)}
                                                                </span>
                                                                {prana.isActive && (
                                                                  <span className="text-[9.5px] font-extrabold text-emerald-700 dark:text-emerald-300 shrink-0">
                                                                    ★
                                                                  </span>
                                                                )}
                                                                {isPranaTarget && (
                                                                  <span className="text-[9.5px] font-extrabold text-amber-800 dark:text-amber-300 shrink-0">
                                                                    ●
                                                                  </span>
                                                                )}
                                                              </div>
                                                              <span className="text-[9.5px] text-slate-600 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                                                                {fmtDateTimeRange(
                                                                  prana.startDate,
                                                                  prana.endDate
                                                                )}
                                                              </span>
                                                            </div>
                                                          </div>
                                                        );
                                                      })}
                                                    </div>
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const VimshottariDashaTree = React.memo(VimshottariDashaTreeInner);
