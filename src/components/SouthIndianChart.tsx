import React, { useMemo } from 'react';
import { ChevronDown, Download, Loader2, Printer, Sparkles, X } from 'lucide-react';
import {
  DIGNITY_LABELS,
  getAyanamsaShortLabel,
  getPlanetName,
  getPlanetShort,
  getVargaMeta,
  PLANET_META,
  RASI_LIST,
  VARGA_OPTIONS,
} from '../data/astrologyData';
import {
  getSpotlightRoleTags,
  type D1SpotlightState,
} from '../lib/d1Spotlight';
import { getAspectedRasis, getDrishtiHouseNumbers, hasDrishti } from '../lib/drishti';
import {
  formatDms,
  getDivisionalRasi,
  getPlanetaryDignity,
  getTransitOverlayItems,
  utcToLocalParts,
} from '../lib/ephemeris';
import type {
  ChartData,
  DrishtiPlanetId,
  Language,
  MajorTransitsResult,
  PlanetId,
  PlanetPosition,
  RasiIndex,
  TransitOverlayItem,
  TransitOverlayPlanetId,
  VargaChartId,
} from '../types/astrology';

interface SouthIndianChartProps {
  chart: ChartData;
  tzOffset: string;
  cityLabel: string;
  activeProfileName?: string | null;
  lang: Language;
  selectedVarga: VargaChartId;
  onVargaChange: (varga: VargaChartId) => void;
  drishtiPlanet: DrishtiPlanetId | null;
  onToggleDrishti: (planet: DrishtiPlanetId | null) => void;
  d1SpotlightActive?: boolean;
  d1Spotlight?: D1SpotlightState | null;
  onClearD1Spotlight?: () => void;
  onExportPng: () => void;
  onPrintPdf: () => void;
  isExportingPng?: boolean;
  isExportingPdf?: boolean;
  showTransitsOverlay?: boolean;
  majorTransits?: MajorTransitsResult | null;
}

const TRANSIT_OVERLAY_LABELS: Record<TransitOverlayPlanetId, { en: string; ta: string }> = {
  saturn: { en: 'T-SA', ta: 'கோ-சனி' },
  jupiter: { en: 'T-JU', ta: 'கோ-குரு' },
  rahu: { en: 'T-RA', ta: 'கோ-ராகு' },
  ketu: { en: 'T-KE', ta: 'கோ-கேது' },
  mars: { en: 'T-MA', ta: 'கோ-செவ்' },
};

interface DynamicBadgeSizing {
  containerClass: string;
  pillClass: string;
  retroClass: string;
  degreeClass: string;
  dignityClass: string;
  compactDegree: boolean;
}

function getDynamicBadgeSizing(count: number): DynamicBadgeSizing {
  if (count <= 1) {
    return {
      containerClass:
        'flex flex-wrap gap-1.5 items-center justify-center content-center flex-1 relative z-10',
      pillClass:
        'inline-flex flex-wrap items-center justify-center gap-1 rounded-full px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold leading-none max-w-full shadow-2xs tracking-normal',
      retroClass: 'ml-0.5 text-[9.5px] sm:text-[10px] font-extrabold opacity-90',
      degreeClass:
        'font-semibold opacity-85 tabular-nums text-[10px] sm:text-[11px] whitespace-nowrap',
      dignityClass:
        'text-[9px] sm:text-[9.5px] font-extrabold px-1 py-0.5 rounded-full bg-white/80 dark:bg-[#0B0F19]/80 shrink-0',
      compactDegree: true,
    };
  }
  if (count === 2) {
    return {
      containerClass: 'flex flex-wrap gap-1.5 content-center flex-1 relative z-10',
      pillClass:
        'inline-flex flex-wrap items-center gap-1 rounded-full px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10.5px] sm:text-[11px] font-bold leading-tight max-w-full tracking-normal',
      retroClass: 'ml-0.5 text-[9px] sm:text-[9.5px] font-extrabold opacity-90',
      degreeClass:
        'font-semibold opacity-80 tabular-nums text-[9.5px] sm:text-[10px] whitespace-nowrap',
      dignityClass:
        'text-[8.5px] sm:text-[9px] font-extrabold px-1 rounded-full bg-white/75 dark:bg-[#0B0F19]/75',
      compactDegree: true,
    };
  }
  if (count <= 4) {
    return {
      containerClass: 'flex flex-wrap gap-1 content-start flex-1 relative z-10',
      pillClass:
        'inline-flex items-center gap-1 rounded-full px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold leading-tight max-w-full',
      retroClass: 'ml-0.5 text-[9px] font-extrabold opacity-90',
      degreeClass:
        'font-semibold opacity-80 tabular-nums text-[9px] sm:text-[10px] whitespace-nowrap',
      dignityClass:
        'text-[8.5px] sm:text-[9px] font-extrabold px-1 rounded-full bg-white/75 dark:bg-[#0B0F19]/75',
      compactDegree: false,
    };
  }
  if (count <= 6) {
    return {
      containerClass: 'flex flex-wrap gap-0.5 content-start flex-1 relative z-10',
      pillClass:
        'inline-flex items-center gap-0.5 rounded-full px-1 sm:px-1.5 py-[1px] text-[9px] sm:text-[9.5px] font-bold leading-tight max-w-full',
      retroClass: 'ml-0.5 text-[8px] font-extrabold opacity-90',
      degreeClass:
        'font-semibold opacity-80 tabular-nums text-[8px] sm:text-[8.5px] whitespace-nowrap',
      dignityClass:
        'text-[7.5px] sm:text-[8px] font-extrabold px-0.5 rounded-full bg-white/75 dark:bg-[#0B0F19]/75',
      compactDegree: true,
    };
  }
  return {
    containerClass: 'flex flex-wrap gap-0.5 content-start flex-1 relative z-10',
    pillClass:
      'inline-flex items-center gap-0.5 rounded-full px-1 py-0 text-[8.5px] sm:text-[9px] font-bold leading-snug max-w-full',
    retroClass: 'ml-0.5 text-[7.5px] font-extrabold opacity-90',
    degreeClass:
      'font-semibold opacity-80 tabular-nums text-[7.5px] sm:text-[8px] whitespace-nowrap',
    dignityClass:
      'text-[7px] font-extrabold px-0.5 rounded-full bg-white/75 dark:bg-[#0B0F19]/75',
    compactDegree: true,
  };
}

const SouthIndianChartInner: React.FC<SouthIndianChartProps> = ({
  chart,
  tzOffset,
  cityLabel,
  activeProfileName,
  lang,
  selectedVarga,
  onVargaChange,
  drishtiPlanet,
  onToggleDrishti,
  d1SpotlightActive = false,
  d1Spotlight = null,
  onClearD1Spotlight,
  onExportPng,
  onPrintPdf,
  isExportingPng = false,
  isExportingPdf = false,
  showTransitsOverlay = false,
  majorTransits = null,
}) => {
  const vargaMeta = useMemo(() => getVargaMeta(selectedVarga), [selectedVarga]);

  // Compute divisional placements (D1 preserves exact natal positions; D2..D60 map via Parashari Varga rules)
  const displayChartData = useMemo(() => {
    const byId = {} as Record<PlanetId, PlanetPosition>;
    const grouped: Record<RasiIndex, PlanetPosition[]> = {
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
      if (selectedVarga === 'D1') {
        byId[pos.id] = pos;
        grouped[pos.rasi].push(pos);
      } else {
        const vargaRasi = getDivisionalRasi(pos.siderealLon, selectedVarga);
        const vargaPos: PlanetPosition = {
          ...pos,
          rasi: vargaRasi,
          dignity: getPlanetaryDignity(pos.id, vargaRasi, pos.degreeInRasi),
        };
        byId[pos.id] = vargaPos;
        grouped[vargaRasi].push(vargaPos);
      }
    }

    return { byId, grouped };
  }, [chart.orderedPositions, selectedVarga]);

  const lagnaRasi = displayChartData.byId.lagna.rasi;
  const planetsByRasi = displayChartData.grouped;

  // D1 Spotlight is strictly active on D1 and mutually exclusive with Drishti
  const isSpotlightLive =
    selectedVarga === 'D1' && d1SpotlightActive && Boolean(d1Spotlight) && !drishtiPlanet;

  // Compute Drishti source sign & aspected signs in the active Varga chart
  const drishtiState = useMemo(() => {
    if (!drishtiPlanet) return null;
    const sourceRasi = displayChartData.byId[drishtiPlanet].rasi;
    const aspectedRasis = new Set<RasiIndex>(getAspectedRasis(drishtiPlanet, sourceRasi));
    const houseNumbers = getDrishtiHouseNumbers(drishtiPlanet);
    return { planet: drishtiPlanet, sourceRasi, aspectedRasis, houseNumbers };
  }, [drishtiPlanet, displayChartData.byId]);

  // Group optional D1 transit overlay pills by Rasi (strictly D1 only)
  const transitOverlayByRasi = useMemo(() => {
    if (!showTransitsOverlay || selectedVarga !== 'D1' || !majorTransits) {
      return null;
    }
    const grouped: Record<RasiIndex, TransitOverlayItem[]> = {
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
    for (const item of getTransitOverlayItems(majorTransits)) {
      grouped[item.rasi].push(item);
    }
    return grouped;
  }, [showTransitsOverlay, selectedVarga, majorTransits]);

  const localParts = utcToLocalParts(chart.dateUtc, tzOffset);
  const hhmm = localParts.timeStr.slice(0, 5);
  const hasFloatingBanner = Boolean(drishtiState) || isSpotlightLive;

  const spotlightAxisBannerClass =
    d1Spotlight?.axis?.tone === 'challenging'
      ? 'border-rose-300 dark:border-rose-500/50 bg-rose-50/95 dark:bg-[#231524]/95 text-rose-900 dark:text-rose-200'
      : d1Spotlight?.axis?.tone === 'harmonious'
      ? 'border-emerald-300 dark:border-emerald-500/50 bg-emerald-50/95 dark:bg-[#102421]/95 text-emerald-900 dark:text-emerald-200'
      : 'border-amber-300 dark:border-amber-500/50 bg-amber-50/95 dark:bg-[#1E2538]/95 text-amber-900 dark:text-amber-200';

  return (
    <div
      className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] shadow-sm p-3 sm:p-4 transition-colors duration-300 ease-in-out"
      data-testid="south-indian-d1-chart"
    >
      {/* Chart Header Bar with Varga Divisional Selector & Export PNG / Print PDF Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 dark:border-[#1F2937]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative inline-flex items-center">
            <select
              id="varga-chart-select"
              aria-label={lang === 'ta' ? 'வர்க்க கட்டம் தேர்வு' : 'Select Divisional Chart'}
              value={selectedVarga}
              onChange={(e) => onVargaChange(e.target.value as VargaChartId)}
              className="appearance-none font-heading text-xs sm:text-sm font-bold text-slate-900 dark:text-[#F8FAFC] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1E293B] border border-slate-200 dark:border-[#2D3748] rounded-lg pl-2.5 pr-7 py-1.5 theme-ring-focus transition-colors cursor-pointer"
            >
              {VARGA_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-white dark:bg-[#111827] text-slate-900 dark:text-[#F8FAFC]"
                >
                  {lang === 'ta' ? opt.labelTa : opt.labelEn}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 pointer-events-none absolute right-2"
              aria-hidden="true"
            />
          </div>
          {activeProfileName && (
            <span className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] truncate max-w-[140px] sm:max-w-[180px]">
              {activeProfileName}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onExportPng}
            disabled={isExportingPng}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1E293B] text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {isExportingPng ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{lang === 'ta' ? 'PNG பதிவிறக்கம்' : 'Export PNG'}</span>
          </button>

          <button
            type="button"
            onClick={onPrintPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1E293B] text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{lang === 'ta' ? 'அச்சிடு / PDF' : 'Print / PDF'}</span>
          </button>
        </div>
      </div>

      {/* Classic 4x4 Fixed-Rasi South Indian Grid */}
      <div
        data-testid="rasi-grid-4x4"
        style={{
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(4, minmax(0, 1fr))',
        }}
        className="grid box-border border-2 theme-chart-grid rounded-xl overflow-hidden gap-[1.5px] h-[500px] sm:h-[550px] transition-colors duration-300 ease-in-out"
      >
        {RASI_LIST.map((rasiMeta) => {
          const isLagna = rasiMeta.index === lagnaRasi;
          const houseNumber = ((rasiMeta.index - lagnaRasi + 12) % 12) + 1;
          const items = planetsByRasi[rasiMeta.index];

          const isDrishtiSource = drishtiState?.sourceRasi === rasiMeta.index;
          const isDrishtiAspected = drishtiState?.aspectedRasis.has(rasiMeta.index) ?? false;
          const isDrishtiDimmed = Boolean(drishtiState) && !isDrishtiSource && !isDrishtiAspected;

          const isMdOwned = isSpotlightLive && Boolean(d1Spotlight?.mdOwnedRasis.has(rasiMeta.index));
          const isBdOwned = isSpotlightLive && Boolean(d1Spotlight?.bdOwnedRasis.has(rasiMeta.index));
          const hasSpotlightPlanetInCell =
            isSpotlightLive &&
            Boolean(d1Spotlight) &&
            items.some(
              (p) =>
                p.id === d1Spotlight!.mdLord ||
                p.id === d1Spotlight!.bdLord ||
                p.id === d1Spotlight!.adLord
            );

          const drishtiRole = isDrishtiSource
            ? 'source'
            : isDrishtiAspected
            ? 'aspected'
            : isDrishtiDimmed
            ? 'dimmed'
            : 'none';

          // Clean cell highlighting ONLY using ring-2 ring-inset (zero border-width shifts)
          let cellSurfaceClass = isLagna
            ? 'bg-gradient-to-br from-amber-50/90 via-white to-cyan-50/70 dark:from-amber-500/12 dark:via-[#161F33] dark:to-cyan-500/12'
            : 'bg-white dark:bg-[#111827] hover:bg-slate-50/70 dark:hover:bg-[#161F33]';

          if (isDrishtiSource) {
            cellSurfaceClass =
              'bg-indigo-50/85 dark:bg-indigo-500/20 ring-2 ring-inset ring-indigo-600 dark:ring-indigo-400 z-10';
          } else if (isDrishtiAspected) {
            cellSurfaceClass =
              'bg-amber-50/85 dark:bg-amber-500/15 ring-2 ring-inset ring-amber-500 dark:ring-amber-400 shadow-[inset_0_0_16px_rgba(245,158,11,0.16)] dark:shadow-[inset_0_0_20px_rgba(251,191,36,0.18)] z-10';
          } else if (hasSpotlightPlanetInCell) {
            cellSurfaceClass =
              'bg-amber-50/55 dark:bg-amber-500/10 ring-1 ring-inset ring-amber-400/70 dark:ring-amber-400/45 z-10';
          }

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
              data-drishti-role={drishtiRole}
              data-spotlight-owned={
                isMdOwned && isBdOwned
                  ? 'md-bd'
                  : isMdOwned
                  ? 'md'
                  : isBdOwned
                  ? 'bd'
                  : undefined
              }
              className={`relative box-border min-w-0 min-h-0 overflow-hidden p-1.5 sm:p-2.5 flex flex-col justify-between transition-all duration-300 ease-in-out ${cellSurfaceClass} ${
                isDrishtiDimmed ? 'opacity-70' : 'opacity-100'
              }`}
            >
              {/* Classic South Indian Double Diagonal Corner Strokes for Lagna */}
              {isLagna && (
                <svg
                  className="absolute top-0 left-0 w-9 h-9 sm:w-11 sm:h-11 pointer-events-none"
                  viewBox="0 0 44 44"
                  aria-hidden="true"
                >
                  <line x1="0" y1="22" x2="22" y2="0" stroke="#D97706" strokeWidth="2.2" />
                  <line x1="0" y1="32" x2="32" y2="0" stroke="#0891B2" strokeWidth="2.2" />
                </svg>
              )}

              {/* Rasi Header */}
              <div className="flex items-start justify-between gap-1 mb-1 relative z-10">
                <span
                  className={`font-heading text-[10px] sm:text-xs font-bold leading-tight truncate ${
                    isLagna
                      ? 'text-amber-900 dark:text-amber-300 pl-4 sm:pl-5'
                      : 'text-slate-500 dark:text-[#94A3B8]'
                  }`}
                >
                  {lang === 'ta' ? rasiMeta.nameTa : rasiMeta.nameEn}
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  {/* Subtle D1 Spotlight corner ownership dots for MD and BD lord Rasis */}
                  {isMdOwned && (
                    <span
                      data-testid={`spotlight-md-owner-${rasiMeta.index}`}
                      title={
                        lang === 'ta'
                          ? 'மகா தசா அதிபதியின் ஆட்சி வீடு'
                          : 'Owned by Mahadasha (MD) Lord'
                      }
                      className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 ring-1 ring-white dark:ring-[#111827]"
                    />
                  )}
                  {isBdOwned && (
                    <span
                      data-testid={`spotlight-bd-owner-${rasiMeta.index}`}
                      title={
                        lang === 'ta'
                          ? 'புக்தி அதிபதியின் ஆட்சி வீடு'
                          : 'Owned by Bhukti (BD) Lord'
                      }
                      className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 ring-1 ring-white dark:ring-[#111827]"
                    />
                  )}
                  <span
                    data-testid={`rasi-house-num-${rasiMeta.index}`}
                    className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums"
                  >
                    {houseNumber}
                  </span>
                </div>
              </div>

              {/* Planet Badges inside Rasi Cell (dynamically sized by body count) */}
              {(() => {
                const sizing = getDynamicBadgeSizing(items.length);
                return (
                  <div
                    data-cell-body-count={items.length}
                    className={sizing.containerClass}
                  >
                    {items.map((pos) => {
                      const meta = PLANET_META[pos.id];
                      const isDrishtiActive = drishtiPlanet === pos.id;
                      const digMeta = DIGNITY_LABELS[pos.dignity];
                      const digShort = lang === 'ta' ? digMeta.shortTa : digMeta.shortEn;
                      const digFull = lang === 'ta' ? digMeta.ta : digMeta.en;
                      const degreeLabel = sizing.compactDegree
                        ? formatDms(pos.degreeInRasi, false).replace(' ', '')
                        : formatDms(pos.degreeInRasi, false);

                      const spotlightTags =
                        isSpotlightLive && d1Spotlight
                          ? getSpotlightRoleTags(pos.id, d1Spotlight, lang)
                          : [];
                      const isSpotlightMatch = spotlightTags.length > 0;
                      const isSpotlightDimmed = isSpotlightLive && !isSpotlightMatch;

                      const spotlightBadgeClass = isSpotlightMatch
                        ? 'ring-2 ring-amber-500 dark:ring-amber-400 ring-offset-1 dark:ring-offset-[#111827] shadow-xs'
                        : isSpotlightDimmed
                        ? 'opacity-35'
                        : '';

                      const roleTagsNode =
                        spotlightTags.length > 0 ? (
                          <span
                            data-spotlight-role={spotlightTags.join(',')}
                            className="inline-flex items-center gap-0.5 ml-0.5 shrink-0"
                          >
                            {spotlightTags.map((tag) => (
                              <span
                                key={tag}
                                className="px-1 py-[1px] rounded text-[8.5px] sm:text-[9px] font-black leading-none bg-slate-900 text-amber-300 dark:bg-amber-400 dark:text-[#0B0F19]"
                              >
                                {tag}
                              </span>
                            ))}
                          </span>
                        ) : null;

                      if (!hasDrishti(pos.id)) {
                        return (
                          <span
                            key={pos.id}
                            data-planet-badge={pos.id}
                            data-spotlight-dimmed={isSpotlightDimmed ? 'true' : undefined}
                            title={`${getPlanetName(pos.id, lang)} — ${formatDms(pos.degreeInRasi)}${
                              pos.isRetrograde ? ' (R)' : ''
                            }${pos.dignity !== 'none' ? ` · ${digFull}` : ''}`}
                            className={`${sizing.pillClass} transition-all ${meta.badgeClass} ${spotlightBadgeClass}`}
                          >
                            <span className="whitespace-nowrap">
                              {getPlanetShort(pos.id, lang)}
                              {pos.isRetrograde ? (
                                <span className={sizing.retroClass}>(R)</span>
                              ) : null}
                            </span>
                            <span className={sizing.degreeClass}>{degreeLabel}</span>
                            {digShort ? (
                              <span className={`${sizing.dignityClass} ${digMeta.pillTextClass}`}>
                                {digShort}
                              </span>
                            ) : null}
                            {roleTagsNode}
                          </span>
                        );
                      }

                      const drishtiId = pos.id;
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          data-planet-badge={pos.id}
                          data-spotlight-dimmed={isSpotlightDimmed ? 'true' : undefined}
                          onClick={() => onToggleDrishti(isDrishtiActive ? null : drishtiId)}
                          aria-pressed={isDrishtiActive}
                          aria-label={`${getPlanetName(pos.id, lang)} — ${
                            lang === 'ta' ? 'கிரக பார்வையைக் காட்டு' : 'Toggle Graha Drishti'
                          }`}
                          title={`${getPlanetName(pos.id, lang)} — ${formatDms(pos.degreeInRasi)}${
                            pos.isRetrograde ? ' (R)' : ''
                          } · ${digFull} (${
                            lang === 'ta' ? 'பார்வைக்கு கிளிக் செய்க' : 'Click for Drishti'
                          })`}
                          className={`${sizing.pillClass} transition-all cursor-pointer ${
                            meta.badgeClass
                          } ${
                            isDrishtiActive
                              ? 'ring-2 ring-indigo-600 dark:ring-indigo-400 ring-offset-1 dark:ring-offset-[#111827] scale-[1.04]'
                              : isSpotlightMatch
                              ? spotlightBadgeClass
                              : `${spotlightBadgeClass} hover:brightness-95 dark:hover:brightness-110`
                          }`}
                        >
                          <span className="whitespace-nowrap">
                            {getPlanetShort(pos.id, lang)}
                            {pos.isRetrograde ? (
                              <span className={sizing.retroClass}>(R)</span>
                            ) : null}
                          </span>
                          <span className={sizing.degreeClass}>{degreeLabel}</span>
                          {digShort ? (
                            <span className={`${sizing.dignityClass} ${digMeta.pillTextClass}`}>
                              {digShort}
                            </span>
                          ) : null}
                          {roleTagsNode}
                        </button>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Optional Compact Dashed Transit Overlay Pills (D1 Only) */}
              {transitOverlayByRasi && transitOverlayByRasi[rasiMeta.index].length > 0 && (
                <div
                  data-testid={`rasi-transit-overlay-${rasiMeta.index}`}
                  className="mt-1 pt-0.5 flex flex-wrap items-center gap-1 relative z-10 shrink-0"
                >
                  {transitOverlayByRasi[rasiMeta.index].map((tItem) => {
                    const label = TRANSIT_OVERLAY_LABELS[tItem.planetId][lang];
                    return (
                      <span
                        key={tItem.planetId}
                        data-transit-pill={tItem.planetId}
                        title={`${lang === 'ta' ? 'கோச்சாரம்' : 'Transit'}: ${getPlanetName(
                          tItem.planetId,
                          lang
                        )}${tItem.isRetrograde ? ' (R)' : ''}`}
                        className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-indigo-400/80 dark:border-indigo-400/60 bg-indigo-50/75 dark:bg-indigo-950/60 px-1.5 py-[1px] text-[9px] font-bold text-indigo-800 dark:text-indigo-200 leading-tight whitespace-nowrap"
                      >
                        <span>{label}</span>
                        {tItem.isRetrograde && (
                          <span className="text-[8px] font-extrabold text-rose-700 dark:text-rose-300">
                            {lang === 'ta' ? 'வ' : 'R'}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Decluttered Center 2x2 Merged Courtyard (Click empty space to clear active Drishti or D1 Spotlight) */}
        <div
          style={{ gridRow: '2 / span 2', gridColumn: '2 / span 2' }}
          onClick={() => {
            if (drishtiPlanet) onToggleDrishti(null);
            if (isSpotlightLive && onClearD1Spotlight) onClearD1Spotlight();
          }}
          data-testid="chart-courtyard"
          className="relative box-border min-w-0 min-h-0 overflow-hidden bg-gradient-to-b from-slate-50 via-white to-slate-50/80 dark:from-[#161F33] dark:via-[#111827] dark:to-[#0B0F19] p-4 sm:p-6 flex flex-col items-center justify-center text-center transition-colors duration-300 ease-in-out"
        >
          {/* Floating Active Drishti Pill (absolutely positioned so courtyard height never changes) */}
          {drishtiState && (
            <div
              onClick={(e) => e.stopPropagation()}
              data-testid="drishti-active-banner"
              style={{
                position: 'absolute',
                top: '10px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 10,
                whiteSpace: 'nowrap',
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-amber-300 dark:border-amber-500/50 bg-amber-50/95 dark:bg-[#1E2538]/95 backdrop-blur-sm px-2.5 sm:px-3 py-1 shadow-sm max-w-[calc(100%-16px)]"
            >
              <span className="text-[10px] sm:text-[11px] font-extrabold text-amber-900 dark:text-amber-200 leading-none truncate">
                {getPlanetName(drishtiState.planet, lang)}{' '}
                {lang === 'ta' ? 'பார்வை' : 'Drishti'}
                <span className="ml-1 font-semibold text-amber-800/80 dark:text-amber-300/85">
                  (
                  {drishtiState.houseNumbers
                    .map((h) => (lang === 'ta' ? `${h}` : h === 3 ? '3rd' : `${h}th`))
                    .join(', ')}
                  )
                </span>
              </span>
              <span
                className="h-3 w-px bg-amber-300/80 dark:bg-amber-500/40 shrink-0"
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => onToggleDrishti(null)}
                aria-label={lang === 'ta' ? 'பார்வையை அழி' : 'Clear Drishti'}
                className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-200 hover:opacity-75 cursor-pointer whitespace-nowrap leading-none shrink-0"
              >
                <span>{lang === 'ta' ? 'நீக்கு' : 'Clear'}</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Floating Active D1 Spotlight MD–BD Axis Relation Pill (zero-resize absolute positioning) */}
          {isSpotlightLive && d1Spotlight && (
            <div
              onClick={(e) => e.stopPropagation()}
              data-testid="d1-spotlight-banner"
              style={{
                position: 'absolute',
                top: '10px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 10,
                whiteSpace: 'nowrap',
              }}
              className={`inline-flex items-center gap-1.5 sm:gap-2 rounded-full border backdrop-blur-sm px-2.5 sm:px-3 py-1 shadow-sm max-w-[calc(100%-16px)] ${spotlightAxisBannerClass}`}
            >
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="text-[10px] sm:text-[11px] font-extrabold leading-none truncate">
                {d1Spotlight.axis
                  ? lang === 'ta'
                    ? d1Spotlight.axis.labelTa
                    : d1Spotlight.axis.labelEn
                  : `${lang === 'ta' ? 'தசா ஒளிர்வு' : 'D1 Spotlight'}: ${getPlanetName(
                      d1Spotlight.mdLord,
                      lang
                    )}`}
              </span>
              {onClearD1Spotlight && (
                <>
                  <span className="h-3 w-px bg-current opacity-30 shrink-0" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={onClearD1Spotlight}
                    aria-label={lang === 'ta' ? 'ஒளிர்வை அழி' : 'Clear D1 Spotlight'}
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold hover:opacity-75 cursor-pointer whitespace-nowrap leading-none shrink-0"
                  >
                    <span>{lang === 'ta' ? 'நீக்கு' : 'Clear'}</span>
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* 1. Divisional Chart Title */}
          <div
            aria-hidden={hasFloatingBanner}
            data-testid="chart-center-varga-title"
            className={`font-heading text-xs sm:text-[13px] font-extrabold theme-text-accent transition-opacity duration-200 ${
              hasFloatingBanner ? 'opacity-0 pointer-events-none select-none' : 'opacity-100'
            }`}
          >
            {lang === 'ta' ? vargaMeta.centerTitleTa : vargaMeta.centerTitleEn}
          </div>

          {/* 2. Date & Time (DD MMM YYYY · HH:MM) */}
          <h3
            data-testid="chart-center-datetime"
            className="mt-2.5 text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC] tabular-nums"
          >
            {localParts.displayDate}{' '}
            <span className="text-slate-400 dark:text-slate-500">·</span> {hhmm}
          </h3>

          {/* 3. Location */}
          <div
            data-testid="chart-center-city"
            className="mt-1.5 text-xs sm:text-[13px] font-bold text-slate-700 dark:text-slate-200 max-w-[240px] truncate"
          >
            {cityLabel}
          </div>

          {/* 4. Ayanamsa Short Label */}
          <div
            data-testid="chart-center-ayanamsa"
            className="mt-2 px-2.5 py-0.5 rounded-full border border-slate-200/80 dark:border-[#2D3748] bg-slate-100/70 dark:bg-[#161F33] text-[10.5px] font-bold text-slate-600 dark:text-[#94A3B8]"
          >
            {getAyanamsaShortLabel(chart.ayanamsaType, lang)}
          </div>

          {/* 5. Subtle D1 Drishti Hint (or D1 Spotlight Ownership Key when active) */}
          {isSpotlightLive && d1Spotlight ? (
            d1Spotlight.mdOwnedRasis.size > 0 || d1Spotlight.bdOwnedRasis.size > 0 ? (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                {d1Spotlight.mdOwnedRasis.size > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400" />
                    {lang === 'ta' ? 'தசா வீடு' : 'MD Sign'}
                  </span>
                )}
                {d1Spotlight.bdOwnedRasis.size > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                    {lang === 'ta' ? 'புக்தி வீடு' : 'BD Sign'}
                  </span>
                )}
              </div>
            ) : null
          ) : selectedVarga === 'D1' && !drishtiState ? (
            <div
              data-testid="chart-center-drishti-hint"
              className="mt-3 text-[10px] font-semibold text-slate-400 dark:text-slate-500"
            >
              {lang === 'ta'
                ? 'பார்வை காண கிரகத்தைத் தொடவும்'
                : 'Tap Sun–Saturn for Drishti'}
            </div>
          ) : null}
        </div>
      </div>

      {/* Compact Legend Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#94A3B8] px-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="text-emerald-700 dark:text-emerald-300">
              {lang === 'ta' ? 'உ' : 'Ex'}
            </strong>{' '}
            {lang === 'ta' ? 'உச்சம்' : 'Exalted'}
          </span>
          <span>
            <strong className="text-teal-700 dark:text-teal-300">
              {lang === 'ta' ? 'மூ' : 'MT'}
            </strong>{' '}
            {lang === 'ta' ? 'மூலதிரிகோணம்' : 'Moolatrikona'}
          </span>
          <span>
            <strong className="text-blue-700 dark:text-blue-300">
              {lang === 'ta' ? 'ஆ' : 'Own'}
            </strong>{' '}
            {lang === 'ta' ? 'ஆட்சி' : 'Own'}
          </span>
          <span>
            <strong className="text-rose-700 dark:text-rose-300">
              {lang === 'ta' ? 'நீ' : 'Db'}
            </strong>{' '}
            {lang === 'ta' ? 'நீச்சம்' : 'Debilitated'}
          </span>
          <span>
            <strong className="text-slate-800 dark:text-slate-200">(R)</strong>{' '}
            {lang === 'ta' ? 'வக்ரம்' : 'Retrograde'}
          </span>
        </div>
        <span className="text-slate-400 dark:text-slate-500">
          {lang === 'ta'
            ? 'கிரக பார்வையைக் காண கிரகத்தை கிளிக் செய்க'
            : 'Click Sun–Saturn to highlight Graha Drishti'}
        </span>
      </div>
    </div>
  );
};

export const SouthIndianChart = React.memo(SouthIndianChartInner);
