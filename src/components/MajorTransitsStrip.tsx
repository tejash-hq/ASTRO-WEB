import React from 'react';
import { CalendarClock, Layers, RotateCcw } from 'lucide-react';
import {
  getNakshatraName,
  getPlanetName,
  getPlanetShort,
  getRasiName,
  PLANET_META,
} from '../data/astrologyData';
import { formatDms, getHouseFromMoon, utcToLocalParts } from '../lib/ephemeris';
import type {
  Language,
  MajorTransitsResult,
  SaniStatusKey,
  VargaChartId,
} from '../types/astrology';

interface MajorTransitsStripProps {
  transits: MajorTransitsResult;
  tzOffset: string;
  lang: Language;
  targetDateLabel: string | null; // null = Live Now / Today; non-null = DD/MM/YYYY from Dasha Go lookup
  showTransitsOnChart: boolean;
  selectedVarga: VargaChartId;
  onToggleShowOnChart: () => void;
  onResetToToday: () => void;
}

const SANI_STATUS_LABELS: Record<
  SaniStatusKey,
  { en: string; ta: string; pillClass: string }
> = {
  ezharai_viraya: {
    en: 'Ezharai Sani (Viraya)',
    ta: 'ஏழரைச் சனி (விரயச் சனி)',
    pillClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40',
  },
  ezharai_janma: {
    en: 'Ezharai Sani (Janma)',
    ta: 'ஏழரைச் சனி (ஜென்மச் சனி)',
    pillClass:
      'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/40',
  },
  ezharai_pada: {
    en: 'Ezharai Sani (Pada)',
    ta: 'ஏழரைச் சனி (பாதச் சனி)',
    pillClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40',
  },
  ardhastama: {
    en: 'Ardhastama Sani',
    ta: 'அர்த்தாஷ்டமச் சனி',
    pillClass:
      'bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-500/40',
  },
  kandaka: {
    en: 'Kandaka Sani',
    ta: 'கண்டகச் சனி',
    pillClass:
      'bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-500/40',
  },
  ashtama: {
    en: 'Ashtama Sani',
    ta: 'அஷ்டமச் சனி',
    pillClass:
      'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-500/40',
  },
};

function formatOrdinalEn(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function formatHouseFromMoon(house: number, lang: Language): string {
  if (lang === 'ta') {
    return `ராசிக்கு ${house}-ல்`;
  }
  return `${formatOrdinalEn(house)} from Moon`;
}

const MajorTransitsStripInner: React.FC<MajorTransitsStripProps> = ({
  transits,
  tzOffset,
  lang,
  targetDateLabel,
  showTransitsOnChart,
  selectedVarga,
  onToggleShowOnChart,
  onResetToToday,
}) => {
  const fmtDate = (d: Date) => utcToLocalParts(d, tzOffset).displayDate;
  const todayDisplay = fmtDate(transits.targetDateUtc);
  const isCustomDate = Boolean(targetDateLabel);

  return (
    <section
      aria-label={
        lang === 'ta'
          ? 'முக்கிய கிரக கோச்சாரம் (பெயர்ச்சி)'
          : 'Major Transits (Gochara / Peyarchi)'
      }
      data-testid="major-transits-strip"
      className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] shadow-2xs p-4 sm:p-5 transition-colors duration-300 ease-in-out"
    >
      {/* Strip Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 mb-3.5 border-b border-slate-100 dark:border-[#1F2937]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#F8FAFC]">
            {lang === 'ta'
              ? 'முக்கிய கோச்சாரம் (பெயர்ச்சி)'
              : 'Major Transits (Gochara / Peyarchi)'}
          </h3>

          {isCustomDate ? (
            <div className="flex flex-wrap items-center gap-1.5" data-testid="transit-target-pill">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-300/90 dark:border-amber-500/40 text-amber-900 dark:text-amber-200 text-xs font-bold tabular-nums">
                <CalendarClock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'ta' ? 'கோச்சாரம்:' : 'Transits on:'} {targetDateLabel}
                </span>
              </span>
              <button
                type="button"
                onClick={onResetToToday}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-indigo-50 dark:hover:bg-indigo-500/20 hover:border-indigo-300 dark:hover:border-indigo-500/40 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{lang === 'ta' ? 'இன்றுக்கு மீட்டமை' : 'Reset to Today'}</span>
              </button>
            </div>
          ) : (
            <span
              data-testid="transit-today-pill"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-[#161F33] border border-slate-200/80 dark:border-[#2D3748] text-slate-600 dark:text-[#94A3B8] text-xs font-semibold tabular-nums"
            >
              <CalendarClock className="w-3.5 h-3.5 shrink-0 theme-text-accent" aria-hidden="true" />
              <span>
                {lang === 'ta' ? 'இன்று:' : 'Today:'} {todayDisplay}
              </span>
            </span>
          )}
        </div>

        {/* Right: Optional "Overlay on Chart" Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {showTransitsOnChart && selectedVarga !== 'D1' && (
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 hidden sm:inline">
              {lang === 'ta' ? 'D1 கட்டத்தில் மட்டும்' : 'Shown on D1 Rasi'}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleShowOnChart}
            aria-pressed={showTransitsOnChart}
            data-testid="toggle-transits-overlay"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              showTransitsOnChart
                ? 'border-transparent theme-btn-primary shadow-2xs'
                : 'border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{lang === 'ta' ? 'கட்டத்தில் கோச்சாரம்' : 'Overlay on Chart'}</span>
          </button>
        </div>
      </div>

      {/* Strictly 4 Cards: Saturn, Jupiter, Rahu (+ tiny Ketu opposite note), Mars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {transits.cards.map((card) => {
          const meta = PLANET_META[card.planetId];
          const saniTag =
            card.planetId === 'saturn' && card.saniStatus
              ? SANI_STATUS_LABELS[card.saniStatus]
              : null;
          const ketuHouse =
            card.ketuOppositeRasi !== undefined
              ? getHouseFromMoon(card.ketuOppositeRasi, transits.natalMoonRasi)
              : null;

          return (
            <div
              key={card.planetId}
              data-testid={`transit-card-${card.planetId}`}
              className="rounded-xl border border-slate-200/90 dark:border-[#2D3748] bg-slate-50/60 dark:bg-[#161F33]/80 p-3 flex flex-col justify-between gap-2 transition-colors duration-200"
            >
              {/* Top Row: Planet Badge + Name + Retrograde + House from Moon */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold shrink-0 ${meta.badgeClass}`}
                    >
                      {getPlanetShort(card.planetId, lang)}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC] truncate">
                      {getPlanetName(card.planetId, lang)}
                    </span>
                    {card.isRetrograde && (
                      <span
                        className="inline-flex items-center rounded px-1 py-0.5 text-[10px] font-extrabold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/35 leading-none shrink-0"
                        title={lang === 'ta' ? 'வக்ரம்' : 'Retrograde'}
                      >
                        {lang === 'ta' ? '[வ]' : '[R]'}
                      </span>
                    )}
                  </div>

                  <span
                    data-testid={`transit-house-${card.planetId}`}
                    className="text-[11px] font-bold theme-btn-soft border rounded-md px-1.5 py-0.5 whitespace-nowrap tabular-nums shrink-0"
                  >
                    {formatHouseFromMoon(card.houseFromMoon, lang)}
                  </span>
                </div>

                {/* Transit Rasi + Degree + Nakshatra */}
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                    {getRasiName(card.rasi, lang)}{' '}
                    <span className="text-xs font-semibold text-slate-500 dark:text-[#94A3B8] tabular-nums">
                      {formatDms(card.degreeInRasi, false)}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                    {getNakshatraName(card.nakshatraIndex, lang)}{' '}
                    <span className="text-slate-400 dark:text-slate-500 tabular-nums">
                      ({card.pada})
                    </span>
                  </div>
                </div>

                {/* Special Sani Status Tag (STRICTLY ONLY on Saturn card) */}
                {saniTag && (
                  <div className="pt-0.5">
                    <span
                      data-testid="sani-status-pill"
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10.5px] font-extrabold leading-tight ${saniTag.pillClass}`}
                    >
                      {lang === 'ta' ? saniTag.ta : saniTag.en}
                    </span>
                  </div>
                )}

                {/* Tiny secondary Ketu opposite-sign sub-note ONLY inside Rahu's card */}
                {card.planetId === 'rahu' &&
                  card.ketuOppositeRasi !== undefined &&
                  ketuHouse !== null && (
                    <div
                      data-testid="rahu-ketu-subnote"
                      className="text-[10.5px] font-medium text-slate-500 dark:text-[#94A3B8] pt-0.5"
                    >
                      {lang === 'ta' ? 'கேது (180°):' : 'Ketu (180°):'}{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {getRasiName(card.ketuOppositeRasi, lang)}
                      </span>{' '}
                      <span className="tabular-nums">
                        ({lang === 'ta' ? `${ketuHouse}-ல்` : formatOrdinalEn(ketuHouse)})
                      </span>
                    </div>
                  )}
              </div>

              {/* Bottom Row: Current Rasi Transit Window (Entry — Exit) */}
              <div className="pt-2 border-t border-slate-200/75 dark:border-[#2D3748]/90 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400 dark:text-slate-500 font-semibold shrink-0">
                  {lang === 'ta' ? 'காலம்' : 'Window'}
                </span>
                <span
                  data-testid={`transit-window-${card.planetId}`}
                  className="font-bold text-slate-700 dark:text-slate-200 tabular-nums text-right truncate"
                >
                  {fmtDate(card.entryDateUtc)} — {fmtDate(card.exitDateUtc)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const MajorTransitsStrip = React.memo(MajorTransitsStripInner);
