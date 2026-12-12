import React, { useMemo } from 'react';
import { Clock } from 'lucide-react';
import { TIMEZONE_OPTIONS } from '../data/astrologyData';
import { formatDynamicAge } from '../lib/ageFormatter';
import type { Language } from '../types/astrology';
import { LocationCombobox, type SelectedLocationPayload } from './LocationCombobox';

interface BirthChartControlsProps {
  dateStr: string;
  timeStr: string;
  tzOffset: string;
  ianaTimezone: string;
  tzAbbr: string;
  isTzManualOverride: boolean;
  manualTzLabel?: string | null;
  cityLabel: string;
  lat: number;
  lon: number;
  lang: Language;
  onDateChange: (val: string) => void;
  onTimeChange: (val: string) => void;
  onTzManualChange: (val: string) => void;
  onResetTzAuto: () => void;
  onSelectLocation: (loc: SelectedLocationPayload) => void;
  onLatChange: (lat: number) => void;
  onLonChange: (lon: number) => void;
  onSetNow: () => void;
}

const BirthChartControlsInner: React.FC<BirthChartControlsProps> = ({
  dateStr,
  timeStr,
  tzOffset,
  ianaTimezone,
  tzAbbr,
  isTzManualOverride,
  manualTzLabel,
  cityLabel,
  lat,
  lon,
  lang,
  onDateChange,
  onTimeChange,
  onTzManualChange,
  onResetTzAuto,
  onSelectLocation,
  onLatChange,
  onLonChange,
  onSetNow,
}) => {
  // Exact dynamic Gregorian age badge relative to today
  const ageInfo = useMemo(() => formatDynamicAge(dateStr, lang), [dateStr, lang]);

  // Ensure active computed DST/historical tzOffset always appears in the <select>
  const tzOptions = useMemo(() => {
    const exists = TIMEZONE_OPTIONS.some((opt) => opt.value === tzOffset);
    if (exists) {
      return TIMEZONE_OPTIONS.map((opt) => {
        if (opt.value === tzOffset && isTzManualOverride && manualTzLabel) {
          return {
            value: opt.value,
            label: `UTC${manualTzLabel}`,
          };
        }
        if (opt.value === tzOffset && !isTzManualOverride && tzAbbr) {
          return {
            value: opt.value,
            label: `UTC${opt.value} (${tzAbbr})`,
          };
        }
        return opt;
      });
    }
    const customLabel = isTzManualOverride
      ? manualTzLabel
        ? `UTC${manualTzLabel}`
        : `UTC${tzOffset}`
      : tzAbbr
      ? `UTC${tzOffset} (${tzAbbr})`
      : `UTC${tzOffset}`;
    return [
      {
        value: tzOffset,
        label: customLabel,
      },
      ...TIMEZONE_OPTIONS,
    ];
  }, [tzOffset, tzAbbr, isTzManualOverride, manualTzLabel]);

  return (
    <section
      aria-label={lang === 'ta' ? 'பிறப்பு விவரங்கள்' : 'Birth Details'}
      className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-[#1F2937] p-4 sm:p-5 transition-colors duration-200 space-y-3"
    >
      {/* Compact Header Row with Live Dynamic Age Accent Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-[#1F2937]">
        <span className="font-heading text-xs font-extrabold text-slate-600 dark:text-[#94A3B8]">
          {lang === 'ta' ? 'பிறப்பு விவரங்கள்' : 'BIRTH DETAILS'}
        </span>

        <span
          data-testid="live-age-badge"
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold tabular-nums whitespace-nowrap ${
            ageInfo.isFuture
              ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300'
              : 'theme-btn-soft'
          }`}
        >
          {ageInfo.label}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.08fr_0.95fr_1.35fr_1.35fr_0.95fr_0.95fr_auto] gap-3 items-end">
        {/* Date of Birth */}
        <div>
          <label
            htmlFor="dob-input"
            className="block text-xs font-bold text-slate-600 dark:text-[#94A3B8] mb-1.5"
          >
            {lang === 'ta' ? 'பிறந்த தேதி' : 'DATE OF BIRTH'}
          </label>
          <input
            id="dob-input"
            type="date"
            min="0100-01-01"
            max="9999-12-31"
            value={dateStr}
            onChange={(e) => e.target.value && onDateChange(e.target.value)}
            className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus transition-colors"
          />
        </div>

        {/* Time of Birth (HH:MM:SS) */}
        <div>
          <label
            htmlFor="tob-input"
            className="block text-xs font-bold text-slate-600 dark:text-[#94A3B8] mb-1.5"
          >
            {lang === 'ta' ? 'பிறந்த நேரம்' : 'TIME OF BIRTH'}
          </label>
          <input
            id="tob-input"
            type="time"
            step="1"
            value={timeStr}
            onChange={(e) => {
              if (!e.target.value) return;
              const normalized =
                e.target.value.split(':').length === 2
                  ? `${e.target.value}:00`
                  : e.target.value;
              onTimeChange(normalized);
            }}
            className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus transition-colors"
          />
        </div>

        {/* Worldwide Searchable Location Combobox */}
        <LocationCombobox
          cityLabel={cityLabel}
          lang={lang}
          onSelectLocation={onSelectLocation}
        />

        {/* Timezone Offset (Auto-DST + Manual Override) */}
        <div>
          <div className="flex items-center justify-between gap-1 mb-1.5">
            <label
              htmlFor="tz-select"
              className="block text-xs font-bold text-slate-600 dark:text-[#94A3B8] truncate"
            >
              {lang === 'ta' ? 'நேர மண்டலம்' : 'TIMEZONE'}
            </label>
            {isTzManualOverride ? (
              <button
                type="button"
                onClick={onResetTzAuto}
                className="text-[10px] font-bold theme-text-accent hover:underline whitespace-nowrap cursor-pointer"
              >
                {lang === 'ta' ? 'தானியங்கி' : 'AUTO DST'}
              </button>
            ) : (
              <span
                className="preserve-case text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate max-w-[130px]"
                title={ianaTimezone}
              >
                {ianaTimezone}
              </span>
            )}
          </div>
          <select
            id="tz-select"
            value={tzOffset}
            onChange={(e) => onTzManualChange(e.target.value)}
            className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus transition-colors cursor-pointer"
          >
            {tzOptions.map((tz) => (
              <option key={tz.value} value={tz.value} className="bg-white dark:bg-[#111827]">
                {tz.label}
              </option>
            ))}
          </select>
        </div>

        {/* Latitude (°N / -°S) */}
        <div>
          <label
            htmlFor="lat-input"
            className="block text-xs font-bold text-slate-600 dark:text-[#94A3B8] mb-1.5 whitespace-nowrap"
          >
            {lang === 'ta' ? 'அட்சரேகை (°N / -°S)' : 'LATITUDE (°N / -°S)'}
          </label>
          <input
            id="lat-input"
            type="number"
            step="0.0001"
            min="-90"
            max="90"
            value={lat}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v) && v >= -90 && v <= 90) {
                onLatChange(v);
              }
            }}
            className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus transition-colors"
          />
        </div>

        {/* Longitude (°E / -°W) */}
        <div>
          <label
            htmlFor="lon-input"
            className="block text-xs font-bold text-slate-600 dark:text-[#94A3B8] mb-1.5 whitespace-nowrap"
          >
            {lang === 'ta' ? 'தீர்க்கரேகை (°E / -°W)' : 'LONGITUDE (°E / -°W)'}
          </label>
          <input
            id="lon-input"
            type="number"
            step="0.0001"
            min="-180"
            max="180"
            value={lon}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              if (!Number.isNaN(v) && v >= -180 && v <= 180) {
                onLonChange(v);
              }
            }}
            className="w-full h-10 rounded-lg border border-slate-200 dark:border-[#2D3748] bg-slate-50 dark:bg-[#161F33] focus:bg-white dark:focus:bg-[#0B0F19] px-2.5 text-sm font-medium text-slate-900 dark:text-[#F8FAFC] tabular-nums theme-ring-focus transition-colors"
          />
        </div>

        {/* Quick "Now" Button (active IANA timezone) */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSetNow}
            className="w-full lg:w-auto h-10 inline-flex items-center justify-center gap-1.5 rounded-lg border theme-btn-soft px-4 text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {lang === 'ta' ? 'இப்போது' : 'NOW'}
          </button>
        </div>
      </div>
    </section>
  );
};

export const BirthChartControls = React.memo(BirthChartControlsInner);
