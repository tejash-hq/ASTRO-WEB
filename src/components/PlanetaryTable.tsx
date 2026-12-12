import React from 'react';
import {
  DIGNITY_LABELS,
  getDignityLabel,
  getNakshatraName,
  getPlanetName,
  getPlanetShort,
  getRasiName,
  PLANET_META,
} from '../data/astrologyData';
import { hasDrishti } from '../lib/drishti';
import { formatDms } from '../lib/ephemeris';
import type { ChartData, DrishtiPlanetId, Language } from '../types/astrology';

interface PlanetaryTableProps {
  chart: ChartData;
  lang: Language;
  drishtiPlanet: DrishtiPlanetId | null;
  onToggleDrishti: (planet: DrishtiPlanetId | null) => void;
}

const PlanetaryTableInner: React.FC<PlanetaryTableProps> = ({
  chart,
  lang,
  drishtiPlanet,
  onToggleDrishti,
}) => {
  return (
    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-[#1F2937] overflow-hidden flex flex-col h-full transition-colors duration-300 ease-in-out">
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-[#1F2937] flex items-center justify-between gap-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
          {lang === 'ta' ? 'கிரக நிலை விவரங்கள்' : 'Planetary Positions'}
        </h3>
        <span className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
          {lang === 'ta' ? 'லக்னம் + 9 கிரகங்கள்' : 'Lagna + 9 Grahas'}
        </span>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-auto flex flex-col">
        <table className="w-full h-full flex-1 text-left border-collapse tracking-normal" data-testid="planetary-positions-table">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#161F33] border-b border-slate-200 dark:border-[#1F2937] text-[10px] font-bold text-slate-600 dark:text-[#94A3B8]">
              <th className="py-2.5 pl-3 pr-1 whitespace-nowrap">
                {lang === 'ta' ? 'கிரகம்' : 'Planet'}
              </th>
              <th className="py-2.5 px-1 whitespace-nowrap">
                {lang === 'ta' ? 'ராசி' : 'Rasi'}
              </th>
              <th className="py-2.5 px-1 whitespace-nowrap">
                {lang === 'ta' ? 'பாகை' : 'Degree'}
              </th>
              <th className="py-2.5 px-1 whitespace-nowrap">
                {lang === 'ta' ? 'நட்சத்திரம் (பாதம்)' : 'Nakshatra'}
              </th>
              <th className="py-2.5 px-1 whitespace-nowrap">
                {lang === 'ta' ? 'அதிபதி' : 'Lord'}
              </th>
              <th className="py-2.5 pl-1 pr-2.5 whitespace-nowrap">
                {lang === 'ta' ? 'நிலை' : 'Dignity'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937] text-[12px] sm:text-[12.5px]">
            {chart.orderedPositions.map((pos) => {
              const meta = PLANET_META[pos.id];
              const canCastDrishti = hasDrishti(pos.id);
              const isSelected = drishtiPlanet === pos.id;
              const dig = DIGNITY_LABELS[pos.dignity];
              const hasAnyFlag =
                pos.isCombust || pos.isVargottama || Boolean(pos.parivartanaWith);
              const isLagnaRow = pos.id === 'lagna';

              return (
                <tr
                  key={pos.id}
                  data-planet-row={pos.id}
                  onClick={() => {
                    if (hasDrishti(pos.id)) {
                      onToggleDrishti(isSelected ? null : pos.id);
                    }
                  }}
                  className={`transition-colors duration-200 ${
                    canCastDrishti ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isSelected
                      ? 'bg-amber-50/75 dark:bg-amber-500/12'
                      : canCastDrishti
                      ? 'hover:bg-slate-50 dark:hover:bg-[#161F33]'
                      : 'hover:bg-slate-50/50 dark:hover:bg-[#161F33]/50'
                  }`}
                >
                  {/* Planet Pill + Name */}
                  <td className="py-2.5 xl:py-3 pl-3 pr-1 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={
                          isLagnaRow
                            ? `inline-flex items-center justify-center rounded-full px-2 py-0.5 min-w-[34px] text-[10px] font-bold shrink-0 ${meta.badgeClass}`
                            : `inline-flex items-center justify-center text-center rounded-full px-0 py-0.5 text-[10px] font-bold shrink-0 ${
                                lang === 'ta'
                                  ? 'w-[44px] min-w-[44px]'
                                  : 'w-[38px] min-w-[38px]'
                              } ${meta.badgeClass}`
                        }
                      >
                        {getPlanetShort(pos.id, lang)}
                      </span>
                      <span
                        data-planet-name={pos.id}
                        className="font-semibold text-slate-900 dark:text-[#F8FAFC]"
                      >
                        {getPlanetName(pos.id, lang)}
                      </span>
                      {pos.isRetrograde && (
                        <span
                          className="text-[10px] font-extrabold text-rose-700 dark:text-rose-400"
                          title={lang === 'ta' ? 'வக்ரம்' : 'Retrograde'}
                        >
                          (R)
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Rasi */}
                  <td className="py-2.5 xl:py-3 px-1 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {getRasiName(pos.rasi, lang)}
                  </td>

                  {/* Degree DD° MM' SS" */}
                  <td className="py-2.5 xl:py-3 px-1 font-medium text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {formatDms(pos.degreeInRasi, true)}
                  </td>

                  {/* Nakshatra + Pada */}
                  <td className="py-2.5 xl:py-3 px-1 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    <span className="font-medium">
                      {getNakshatraName(pos.nakshatraIndex, lang)}
                    </span>{' '}
                    <span className="text-slate-500 dark:text-[#94A3B8] font-semibold tabular-nums">
                      ({pos.pada})
                    </span>
                  </td>

                  {/* Nakshatra Lord */}
                  <td className="py-2.5 xl:py-3 px-1 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        PLANET_META[pos.nakshatraLord].badgeClass
                      }`}
                    >
                      {getPlanetName(pos.nakshatraLord, lang)}
                    </span>
                  </td>

                  {/* 7-Tier Dignity + Compact (C) / (V) / (P) Micro-Badges */}
                  <td className="py-2.5 xl:py-3 pl-1 pr-2.5 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {pos.dignity === 'none' ? (
                        !hasAnyFlag ? (
                          <span className="text-slate-400 dark:text-slate-500 font-medium">—</span>
                        ) : null
                      ) : (
                        <span
                          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-tight ${dig.badgeClass}`}
                        >
                          {getDignityLabel(pos.dignity, lang)}
                        </span>
                      )}

                      {pos.isCombust && (
                        <span
                          data-planet-flag="combust"
                          title={lang === 'ta' ? 'அஸ்தமனம் (சூரியனுக்கு அருகில்)' : 'Combust (Astangata)'}
                          className="inline-flex items-center rounded px-1 py-0.5 text-[9.5px] font-extrabold leading-tight bg-orange-50 dark:bg-orange-500/15 text-orange-800 dark:text-orange-300 border border-orange-200 dark:border-orange-500/40"
                        >
                          {lang === 'ta' ? '(அ)' : '(C)'}
                        </span>
                      )}

                      {pos.isVargottama && (
                        <span
                          data-planet-flag="vargottama"
                          title={lang === 'ta' ? 'வர்க்கோத்தமம் (D1 = D9 ராசி)' : 'Vargottama (Same Rasi in D1 & D9)'}
                          className="inline-flex items-center rounded px-1 py-0.5 text-[9.5px] font-extrabold leading-tight bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40"
                        >
                          {lang === 'ta' ? '(வ)' : '(V)'}
                        </span>
                      )}

                      {pos.parivartanaWith && (
                        <span
                          data-planet-flag="parivartana"
                          title={
                            lang === 'ta'
                              ? `பரிவர்த்தனை: ${getPlanetName(pos.id, lang)} ↔ ${getPlanetName(
                                  pos.parivartanaWith,
                                  lang
                                )}`
                              : `Parivartana Yoga: ${getPlanetName(pos.id, lang)} ↔ ${getPlanetName(
                                  pos.parivartanaWith,
                                  lang
                                )}`
                          }
                          className="inline-flex items-center rounded px-1 py-0.5 text-[9.5px] font-extrabold leading-tight bg-violet-50 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-500/40"
                        >
                          {lang === 'ta' ? '(ப)' : '(P)'}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Compact Bottom Legend Footer + Active Parivartana Yoga Pills */}
      <div
        data-testid="planetary-table-legend"
        className="px-4 sm:px-5 py-2.5 border-t border-slate-100 dark:border-[#1F2937] bg-slate-50/70 dark:bg-[#0B0F19]/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-[#94A3B8]"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <strong className="text-orange-700 dark:text-orange-300">
              {lang === 'ta' ? '(அ)' : '(C)'}
            </strong>
            <span>{lang === 'ta' ? 'அஸ்தமனம்' : 'Combust'}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <strong className="text-emerald-700 dark:text-emerald-300">
              {lang === 'ta' ? '(வ)' : '(V)'}
            </strong>
            <span>{lang === 'ta' ? 'வர்க்கோத்தமம்' : 'Vargottama'}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <strong className="text-violet-700 dark:text-violet-300">
              {lang === 'ta' ? '(ப)' : '(P)'}
            </strong>
            <span>{lang === 'ta' ? 'பரிவர்த்தனை' : 'Parivartana'}</span>
          </span>
        </div>

        {chart.parivartanaPairs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" data-testid="parivartana-active-pills">
            {chart.parivartanaPairs.map(([a, b]) => (
              <span
                key={`${a}-${b}`}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold bg-violet-50 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 border border-violet-200 dark:border-violet-500/40 whitespace-nowrap"
              >
                <span>{lang === 'ta' ? 'பரிவர்த்தனை:' : 'Parivartana:'}</span>
                <span>
                  {getPlanetName(a, lang)} ↔ {getPlanetName(b, lang)}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const PlanetaryTable = React.memo(PlanetaryTableInner);
