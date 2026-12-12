import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  Clock,
  Eye,
  Filter,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getAyanamsaShortLabel,
  getNakshatraName,
  getPlanetShort,
  getRasiName,
  PLANET_META,
  RASI_LIST,
} from '../data/astrologyData';
import {
  computeStudyChartPreviews,
  STUDY_CATEGORY_META,
  STUDY_CHARTS,
  type StudyChartCategory,
  type StudyChartRecord,
} from '../data/studyCharts';
import { formatDms } from '../lib/ephemeris';
import type { AyanamsaType, Language, NodeType, RasiIndex } from '../types/astrology';

export type StudyCategoryFilter = 'all' | StudyChartCategory;
export type StudyLagnaFilter = 'all' | RasiIndex;

interface StudyChartsViewProps {
  ayanamsa: AyanamsaType;
  nodeType: NodeType;
  lang: Language;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  selectedCategory: StudyCategoryFilter;
  onSelectedCategoryChange: (cat: StudyCategoryFilter) => void;
  selectedLagna: StudyLagnaFilter;
  onSelectedLagnaChange: (lagna: StudyLagnaFilter) => void;
  onResetFilters: () => void;
  onOpenStudyChart: (record: StudyChartRecord) => void;
}

const CATEGORY_BADGE_STYLES: Record<StudyChartCategory, string> = {
  spiritual:
    'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/35',
  leaders:
    'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/35',
  science_tech:
    'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/35',
  icons_arts:
    'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/35',
};

const StudyChartsViewInner: React.FC<StudyChartsViewProps> = ({
  ayanamsa,
  nodeType,
  lang,
  searchQuery,
  onSearchQueryChange,
  selectedCategory,
  onSelectedCategoryChange,
  selectedLagna,
  onSelectedLagnaChange,
  onResetFilters,
  onOpenStudyChart,
}) => {
  // Memoize all 36 D1 previews per (ayanamsa, nodeType) for instant zero-lag filtering
  const allPreviews = useMemo(
    () => computeStudyChartPreviews(ayanamsa, nodeType),
    [ayanamsa, nodeType]
  );

  // Category counts (static across the 36 curated charts)
  const categoryCounts = useMemo(() => {
    const counts: Record<StudyChartCategory, number> = {
      spiritual: 0,
      leaders: 0,
      science_tech: 0,
      icons_arts: 0,
    };
    for (const item of STUDY_CHARTS) {
      counts[item.category] += 1;
    }
    return counts;
  }, []);

  const filteredPreviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPreviews.filter((item) => {
      if (selectedCategory !== 'all' && item.record.category !== selectedCategory) {
        return false;
      }
      if (selectedLagna !== 'all' && item.lagnaRasi !== selectedLagna) {
        return false;
      }
      if (q && !item.searchBlob.includes(q)) {
        return false;
      }
      return true;
    });
  }, [allPreviews, searchQuery, selectedCategory, selectedLagna]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategory !== 'all' || selectedLagna !== 'all';

  return (
    <div data-testid="study-charts-view" className="space-y-5">
      {/* 1. Filter Header Card */}
      <section className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 space-y-4 transition-colors duration-200">
        {/* Title Row + Gold Verified Rodden AA Badge */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg sm:text-xl font-extrabold text-slate-900 dark:text-[#F8FAFC]">
                {lang === 'ta' ? 'ஆராய்ச்சி ஜாதகங்கள்' : 'STUDY CHARTS LIBRARY'}
              </h2>
              <span
                data-testid="rodden-aa-badge"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-200 text-[11px] font-extrabold"
              >
                <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>RODDEN AA • {STUDY_CHARTS.length}</span>
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              {lang === 'ta'
                ? `வரலாற்று LMT / போர்க்கால நேர மண்டலங்களுடன் சரிபார்க்கப்பட்ட 36 பிரபல ஜாதகங்கள் • ${getAyanamsaShortLabel(ayanamsa, lang)}`
                : `VERIFIED HISTORICAL CHARTS WITH LOCKED LMT / WAR-TIME OFFSETS • ${getAyanamsaShortLabel(ayanamsa, lang)}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span
              data-testid="study-results-count"
              className="text-xs font-extrabold text-slate-600 dark:text-[#94A3B8] tabular-nums"
            >
              {lang === 'ta'
                ? `${filteredPreviews.length} / ${STUDY_CHARTS.length} ஜாதகங்கள்`
                : `SHOWING ${filteredPreviews.length} OF ${STUDY_CHARTS.length}`}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                data-testid="study-reset-filters-btn"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] hover:bg-slate-100 dark:hover:bg-[#1F2937] text-[11px] font-extrabold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{lang === 'ta' ? 'மீட்டமை' : 'RESET'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Search Input + Filter by Lagna Dropdown */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8 relative">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="study-search-input"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={
                lang === 'ta'
                  ? 'பெயர், ஊர், ராசி, நட்சத்திரம் அல்லது யோகம் தேடுங்கள்...'
                  : 'SEARCH NAME, CITY, LAGNA, NAKSHATRA, OR YOGA...'
              }
              className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] pl-9 pr-9 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 theme-ring-focus transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={lang === 'ta' ? 'தேடலை அழி' : 'Clear search'}
                onClick={() => onSearchQueryChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="md:col-span-4 relative">
            <Filter
              className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label={lang === 'ta' ? 'லக்னத்தின்படி வடிகட்டு' : 'Filter by Lagna'}
              data-testid="study-lagna-filter"
              value={selectedLagna === 'all' ? 'all' : String(selectedLagna)}
              onChange={(e) => {
                const v = e.target.value;
                onSelectedLagnaChange(v === 'all' ? 'all' : (parseInt(v, 10) as RasiIndex));
              }}
              className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] pl-8 pr-3 text-xs font-bold text-slate-900 dark:text-[#F8FAFC] theme-ring-focus transition-colors cursor-pointer"
            >
              <option value="all" className="bg-white dark:bg-[#111827]">
                {lang === 'ta' ? 'அனைத்து லக்னங்கள் (12)' : 'FILTER BY LAGNA: ALL (12)'}
              </option>
              {RASI_LIST.map((r) => (
                <option key={r.index} value={r.index} className="bg-white dark:bg-[#111827]">
                  {lang === 'ta'
                    ? `${r.nameTa} லக்னம்`
                    : `${r.nameEn} LAGNA`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="study-cat-all"
            onClick={() => onSelectedCategoryChange('all')}
            className={`h-8 px-3 rounded-lg border text-xs font-extrabold transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'theme-btn-primary border-transparent shadow-xs'
                : 'border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1F2937]'
            }`}
          >
            {lang === 'ta' ? `அனைத்தும் (${STUDY_CHARTS.length})` : `ALL (${STUDY_CHARTS.length})`}
          </button>

          {STUDY_CATEGORY_META.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`study-cat-${cat.id}`}
                onClick={() => onSelectedCategoryChange(cat.id)}
                className={`h-8 px-3 rounded-lg border text-xs font-extrabold transition-colors cursor-pointer ${
                  active
                    ? 'theme-btn-primary border-transparent shadow-xs'
                    : 'border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1F2937]'
                }`}
              >
                {lang === 'ta'
                  ? `${cat.labelTa} (${categoryCounts[cat.id]})`
                  : `${cat.labelEn} (${categoryCounts[cat.id]})`}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Responsive 1-Column Mobile / 2-Column Desktop Cards Grid */}
      {filteredPreviews.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-10 text-center space-y-3">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {lang === 'ta'
              ? 'இந்த வடிப்பானுக்குப் பொருந்தும் ஆராய்ச்சி ஜாதகங்கள் இல்லை.'
              : 'NO STUDY CHARTS MATCH YOUR CURRENT FILTERS.'}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl theme-btn-soft border text-xs font-extrabold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'ta' ? 'அனைத்து வடிகட்டிகளையும் மீட்டமை' : 'RESET ALL FILTERS'}</span>
          </button>
        </div>
      ) : (
        <div
          data-testid="study-charts-grid"
          className="grid grid-cols-1 lg:grid-cols-2 gap-4"
        >
          {filteredPreviews.map((preview) => {
            const { record } = preview;
            const catMeta = STUDY_CATEGORY_META.find((c) => c.id === record.category);
            return (
              <article
                key={record.id}
                data-testid={`study-card-${record.id}`}
                className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] hover:border-slate-300 dark:hover:border-slate-600 p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors duration-200"
              >
                <div className="space-y-3">
                  {/* Top Row: Name + Category + Rodden AA */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-[#F8FAFC] leading-snug">
                        {lang === 'ta' ? record.nameTa : record.nameEn}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {record.dob} · {record.tob.slice(0, 5)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#161F33] border border-slate-200 dark:border-[#2D3748] text-[10px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                          UTC{record.offsetLabel}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {lang === 'ta' ? record.placeTa : record.placeEn}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${
                          CATEGORY_BADGE_STYLES[record.category]
                        }`}
                      >
                        {lang === 'ta' ? catMeta?.labelTa : catMeta?.labelEn}
                      </span>
                      <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                        RODDEN {record.roddenRating}
                      </span>
                    </div>
                  </div>

                  {/* Computed D1 Preview Metrics Strip */}
                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50/90 dark:bg-[#161F33]/80 border border-slate-200/80 dark:border-[#2D3748] p-3">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                        {lang === 'ta' ? 'லக்னம் (D1)' : 'LAGNA (D1)'}
                      </div>
                      <div className="mt-0.5 font-heading text-xs sm:text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {getRasiName(preview.lagnaRasi, lang)}{' '}
                        <span className="font-sans text-[11px] font-bold theme-text-accent tabular-nums">
                          {formatDms(preview.lagnaDegree, false)}
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                        {lang === 'ta' ? 'ராசி / நட்சத்திரம்' : 'MOON / NAKSHATRA'}
                      </div>
                      <div className="mt-0.5 font-heading text-xs sm:text-sm font-extrabold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {getRasiName(preview.moonRasi, lang)}{' '}
                        <span className="font-sans text-[11px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                          · {getNakshatraName(preview.moonNakshatraIndex, lang)} ({preview.moonPada})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 1st-House Occupants & Parashari Drishti on Lagna */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-500 dark:text-[#94A3B8]">
                        <Sparkles className="w-3 h-3 theme-text-accent shrink-0" aria-hidden="true" />
                        {lang === 'ta' ? 'லக்னத்தில்:' : 'IN LAGNA:'}
                      </span>
                      {preview.lagnaOccupants.length > 0 ? (
                        preview.lagnaOccupants.map((g) => (
                          <span
                            key={g}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${PLANET_META[g].badgeClass}`}
                          >
                            {getPlanetShort(g, lang)}
                          </span>
                        ))
                      ) : (
                        <span className="font-semibold text-slate-400 dark:text-slate-500">—</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-500 dark:text-[#94A3B8]">
                        <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                        {lang === 'ta' ? 'பார்வை:' : 'DRISHTI:'}
                      </span>
                      {preview.lagnaDrishtiPlanets.length > 0 ? (
                        preview.lagnaDrishtiPlanets.map((g) => (
                          <span
                            key={g}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${PLANET_META[g].badgeClass}`}
                          >
                            {getPlanetShort(g, lang)}
                          </span>
                        ))
                      ) : (
                        <span className="font-semibold text-slate-400 dark:text-slate-500">—</span>
                      )}
                    </div>
                  </div>

                  {/* Bilingual Astrological Note */}
                  <p className="text-xs font-medium text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                    {lang === 'ta' ? record.noteTa : record.noteEn}
                  </p>
                </div>

                {/* Footer Action Row */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-[#1F2937] flex items-center justify-end">
                  <button
                    type="button"
                    data-testid={`open-study-chart-${record.id}`}
                    onClick={() => onOpenStudyChart(record)}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl theme-btn-primary text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                  >
                    <span>{lang === 'ta' ? 'ஜாதகம் திற' : 'OPEN CHART'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const StudyChartsView = React.memo(StudyChartsViewInner);
