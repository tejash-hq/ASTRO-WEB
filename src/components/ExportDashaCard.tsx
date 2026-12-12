import React from 'react';
import {
  getAyanamsaLabel,
  getNakshatraName,
  getPlanetName,
  getPlanetShort,
  PLANET_META,
} from '../data/astrologyData';
import { formatMahadashaDuration, getMahadashaStatus } from '../lib/dashaProgress';
import { utcToLocalParts } from '../lib/ephemeris';
import type { ChartData, Language, ThemeMode, VimshottariResult } from '../types/astrology';

interface ExportDashaCardProps {
  cardRef: React.RefObject<HTMLDivElement | null>;
  chart: ChartData;
  dasha: VimshottariResult;
  tzOffset: string;
  ianaTimezone: string;
  cityLabel: string;
  activeProfileName?: string | null;
  lang: Language;
  theme: ThemeMode;
}

const HEADING_FONT = '"Montserrat", "Mukta Malar", system-ui, sans-serif';
const BODY_FONT = '"Plus Jakarta Sans", "Mukta Malar", system-ui, sans-serif';

/**
 * Dedicated off-screen Page 2 PDF Capture Card: Vimshottari Mahadasha Timeline (9-row Mahadasha only).
 * Uses explicit hex/rgba colors exclusively (zero Tailwind v4 oklch) so html2canvas renders crash-free
 * in both Light and Dark themes on preview and production Cloud Run domains.
 */
const ExportDashaCardInner: React.FC<ExportDashaCardProps> = ({
  cardRef,
  chart,
  dasha,
  tzOffset,
  ianaTimezone,
  cityLabel,
  activeProfileName,
  lang,
  theme,
}) => {
  const isDark = theme === 'dark';
  const localParts = utcToLocalParts(chart.dateUtc, tzOffset);
  const nowDate = new Date();
  const fmtDate = (d: Date) => utcToLocalParts(d, tzOffset).displayDate;

  // Strictly 9-row Mahadasha sequence from birth (no Bhuktis or Antarams)
  const nineMahadashas = dasha.mahadashas.slice(0, 9);

  const palette = isDark
    ? {
        bg: '#0B0F19',
        cardBg: '#111827',
        elevatedBg: '#161F33',
        activeRowBg: '#17223B',
        border: '#2D3748',
        rowDivider: '#1F2937',
        textPrimary: '#F8FAFC',
        textSecondary: '#94A3B8',
        textMuted: '#64748B',
        accent: '#818CF8',
        completedBg: 'rgba(16, 185, 129, 0.14)',
        completedText: '#6EE7B7',
        completedBorder: 'rgba(16, 185, 129, 0.32)',
        activeBg: 'rgba(99, 102, 241, 0.2)',
        activeText: '#A5B4FC',
        activeBorder: 'rgba(129, 140, 248, 0.45)',
        upcomingBg: 'rgba(148, 163, 184, 0.12)',
        upcomingText: '#CBD5E1',
        upcomingBorder: 'rgba(148, 163, 184, 0.25)',
        trackBg: '#1F2937',
        barStart: '#818CF8',
        barEnd: '#34D399',
      }
    : {
        bg: '#FFFFFF',
        cardBg: '#FFFFFF',
        elevatedBg: '#F8FAFC',
        activeRowBg: '#EEF2FF',
        border: '#CBD5E1',
        rowDivider: '#E2E8F0',
        textPrimary: '#0F172A',
        textSecondary: '#475569',
        textMuted: '#64748B',
        accent: '#4338CA',
        completedBg: '#ECFDF5',
        completedText: '#047857',
        completedBorder: '#A7F3D0',
        activeBg: '#EEF2FF',
        activeText: '#3730A3',
        activeBorder: '#A5B4FC',
        upcomingBg: '#F1F5F9',
        upcomingText: '#475569',
        upcomingBorder: '#CBD5E1',
        trackBg: '#E2E8F0',
        barStart: '#4F46E5',
        barEnd: '#10B981',
      };

  const balanceStr =
    lang === 'ta'
      ? `${getPlanetName(dasha.startingLord, lang)} — ${dasha.balanceYears} ஆ ${dasha.balanceMonths} மா ${dasha.balanceDays} நா`
      : `${getPlanetName(dasha.startingLord, lang)} — ${dasha.balanceYears}y ${dasha.balanceMonths}m ${dasha.balanceDays}d`;

  return (
    <div className="export-dasha-offscreen" aria-hidden="true">
      <div
        ref={cardRef}
        data-testid="export-dasha-card"
        style={{
          backgroundColor: palette.bg,
          color: palette.textPrimary,
          fontFamily: BODY_FONT,
          textTransform: lang === 'en' ? 'uppercase' : 'none',
          letterSpacing: lang === 'en' ? '0.02em' : '0',
          padding: '28px',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        {/* Compact Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: `1.5px solid ${palette.border}`,
            paddingBottom: '16px',
            marginBottom: '18px',
            gap: '16px',
          }}
        >
          <div>
            <div
              style={{
                fontFamily: HEADING_FONT,
                fontSize: '11px',
                fontWeight: 700,
                color: palette.accent,
                letterSpacing: '0.06em',
              }}
            >
              {lang === 'ta' ? 'திருக்கணிதம் · பக்கம் 2' : 'THIRUKANIDHAM · PAGE 2'}
            </div>
            <div
              style={{
                fontFamily: HEADING_FONT,
                fontSize: '21px',
                fontWeight: 800,
                marginTop: '3px',
                lineHeight: 1.2,
              }}
            >
              {activeProfileName
                ? `${activeProfileName}`
                : lang === 'ta'
                ? 'விம்சோத்தரி மகா தசா காலவரிசை'
                : 'Vimshottari Mahadasha Timeline'}
            </div>
            {activeProfileName && (
              <div
                style={{
                  fontFamily: HEADING_FONT,
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: palette.textSecondary,
                  marginTop: '3px',
                }}
              >
                {lang === 'ta'
                  ? 'விம்சோத்தரி மகா தசா காலவரிசை (120 ஆண்டுகள்)'
                  : 'Vimshottari Mahadasha Timeline (120-Year Sequence)'}
              </div>
            )}
          </div>

          <div style={{ textAlign: 'right', fontSize: '12px', lineHeight: 1.6 }}>
            <div style={{ fontWeight: 700 }}>
              {localParts.displayDate} · {localParts.timeStr}
            </div>
            <div style={{ color: palette.textSecondary }}>
              UTC{tzOffset} •{' '}
              <span style={{ textTransform: 'none', letterSpacing: 'normal' }}>
                {ianaTimezone}
              </span>
            </div>
            <div style={{ color: palette.textSecondary }}>
              {cityLabel} · {getAyanamsaLabel(chart.ayanamsaType, lang)}
            </div>
          </div>
        </div>

        {/* Birth Nakshatra & Balance of Dasha at Birth Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: palette.elevatedBg,
              border: `1px solid ${palette.border}`,
              borderRadius: '10px',
              padding: '12px 16px',
            }}
          >
            <div
              style={{
                fontFamily: HEADING_FONT,
                fontSize: '10.5px',
                fontWeight: 700,
                color: palette.textSecondary,
                letterSpacing: '0.03em',
                marginBottom: '4px',
              }}
            >
              {lang === 'ta' ? 'ஜென்ம நட்சத்திரம் & பாதம்' : 'BIRTH NAKSHATRA & PADA'}
            </div>
            <div style={{ fontSize: '15px', fontWeight: 700 }}>
              {getNakshatraName(dasha.birthNakshatraIndex, lang)}{' '}
              <span style={{ color: palette.accent, fontWeight: 700 }}>
                ({lang === 'ta' ? `பாதம் ${dasha.birthPada}` : `Pada ${dasha.birthPada}`})
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: palette.elevatedBg,
              border: `1px solid ${palette.border}`,
              borderRadius: '10px',
              padding: '12px 16px',
            }}
          >
            <div
              style={{
                fontFamily: HEADING_FONT,
                fontSize: '10.5px',
                fontWeight: 700,
                color: palette.textSecondary,
                letterSpacing: '0.03em',
                marginBottom: '4px',
              }}
            >
              {lang === 'ta' ? 'பிறப்பு தசா இருப்பு' : 'BALANCE OF DASHA AT BIRTH'}
            </div>
            <div style={{ fontSize: '15px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {balanceStr}
            </div>
          </div>
        </div>

        {/* Clean, Spacious 9-Row Mahadasha-Only Table */}
        <div
          style={{
            border: `1px solid ${palette.border}`,
            borderRadius: '12px',
            overflow: 'hidden',
            backgroundColor: palette.cardBg,
          }}
        >
          <div
            style={{
              padding: '12px 16px',
              backgroundColor: palette.elevatedBg,
              borderBottom: `1px solid ${palette.border}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                fontFamily: HEADING_FONT,
                fontSize: '13px',
                fontWeight: 800,
              }}
            >
              {lang === 'ta'
                ? 'மகா தசா அட்டவணை (9 கிரக வரிசை)'
                : 'Mahadasha Sequence (9 Planetary Periods)'}
            </div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: palette.textSecondary }}>
              {lang === 'ta' ? '120 ஆண்டு விம்சோத்தரி சுழற்சி' : '120-Year Vimshottari Cycle'}
            </div>
          </div>

          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              textAlign: 'left',
              fontSize: '12.5px',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <thead>
              <tr
                style={{
                  backgroundColor: palette.elevatedBg,
                  borderBottom: `1.5px solid ${palette.border}`,
                  color: palette.textSecondary,
                  fontFamily: HEADING_FONT,
                  fontSize: '10.5px',
                  fontWeight: 700,
                }}
              >
                <th style={{ padding: '11px 12px 11px 16px', width: '42px' }}>#</th>
                <th style={{ padding: '11px 10px' }}>
                  {lang === 'ta' ? 'மகா தசா அதிபதி' : 'Mahadasha Lord'}
                </th>
                <th style={{ padding: '11px 10px' }}>
                  {lang === 'ta' ? 'தொடக்க தேதி' : 'Start Date'}
                </th>
                <th style={{ padding: '11px 10px' }}>
                  {lang === 'ta' ? 'முடிவு தேதி' : 'End Date'}
                </th>
                <th style={{ padding: '11px 10px' }}>
                  {lang === 'ta' ? 'கால அளவு' : 'Duration'}
                </th>
                <th style={{ padding: '11px 16px 11px 10px', width: '175px' }}>
                  {lang === 'ta' ? 'நிலை' : 'Status'}
                </th>
              </tr>
            </thead>
            <tbody>
              {nineMahadashas.map((maha, idx) => {
                const meta = PLANET_META[maha.lord];
                const status = getMahadashaStatus(maha.startDate, maha.endDate, nowDate);
                const durationLabel = formatMahadashaDuration(
                  maha.durationYears,
                  idx === 0,
                  {
                    years: dasha.balanceYears,
                    months: dasha.balanceMonths,
                    days: dasha.balanceDays,
                  },
                  lang
                );
                const isActive = status.kind === 'active';
                const pctRounded = Math.round(status.percent);

                return (
                  <tr
                    key={maha.id}
                    data-testid="pdf-mahadasha-row"
                    style={{
                      backgroundColor: isActive ? palette.activeRowBg : palette.cardBg,
                      borderBottom:
                        idx < nineMahadashas.length - 1
                          ? `1px solid ${palette.rowDivider}`
                          : 'none',
                    }}
                  >
                    {/* # (1-9) */}
                    <td
                      style={{
                        padding: '15px 12px 15px 16px',
                        fontWeight: 700,
                        color: isActive ? palette.accent : palette.textMuted,
                      }}
                    >
                      {idx + 1}
                    </td>

                    {/* Mahadasha Lord Pill */}
                    <td style={{ padding: '15px 10px', whiteSpace: 'nowrap' }}>
                      <span
                        data-export-badge="single"
                        style={{
                          display: 'inline-block',
                          borderRadius: '9999px',
                          paddingTop: '5px',
                          paddingBottom: '5px',
                          paddingLeft: '10px',
                          paddingRight: '10px',
                          fontSize: '11.5px',
                          lineHeight: 1,
                          fontWeight: 700,
                          verticalAlign: 'middle',
                          backgroundColor: isDark ? meta.exportDarkBg : meta.exportLightBg,
                          color: isDark ? meta.exportDarkText : meta.exportLightText,
                          border: `1px solid ${
                            isDark ? meta.exportDarkBorder : meta.exportLightBorder
                          }`,
                        }}
                      >
                        <span
                          style={{
                            verticalAlign: 'middle',
                            lineHeight: 1,
                            opacity: 0.85,
                            marginRight: '5px',
                            fontWeight: 800,
                          }}
                        >
                          {getPlanetShort(maha.lord, lang)}
                        </span>
                        <span style={{ verticalAlign: 'middle', lineHeight: 1 }}>
                          {getPlanetName(maha.lord, lang)}
                        </span>
                      </span>
                    </td>

                    {/* Start Date */}
                    <td
                      style={{
                        padding: '15px 10px',
                        fontWeight: isActive ? 700 : 500,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {fmtDate(maha.startDate)}
                    </td>

                    {/* End Date */}
                    <td
                      style={{
                        padding: '15px 10px',
                        fontWeight: isActive ? 700 : 500,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {fmtDate(maha.endDate)}
                    </td>

                    {/* Duration */}
                    <td
                      style={{
                        padding: '15px 10px',
                        fontWeight: 600,
                        color: palette.textSecondary,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {durationLabel}
                    </td>

                    {/* Status + Sleek Progress Bar when Active */}
                    <td style={{ padding: '12px 16px 12px 10px' }}>
                      {status.kind === 'active' ? (
                        <div
                          data-export-badge="stacked"
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '8px',
                            paddingLeft: '8px',
                            paddingRight: '8px',
                            paddingBottom: '6px',
                            backgroundColor: palette.activeBg,
                            border: `1px solid ${palette.activeBorder}`,
                            width: '100%',
                            boxSizing: 'border-box',
                          }}
                        >
                          <span
                            data-export-badge-label="true"
                            style={{
                              display: 'block',
                              paddingTop: '5px',
                              paddingBottom: '6px',
                              fontSize: '10.5px',
                              lineHeight: 1,
                              fontWeight: 700,
                              color: palette.activeText,
                              whiteSpace: 'nowrap',
                              textAlign: 'center',
                            }}
                          >
                            {lang === 'ta'
                              ? `நடப்பு (${pctRounded}%)`
                              : `Active Now (${pctRounded}%)`}
                          </span>
                          <div
                            style={{
                              height: '5px',
                              width: '100%',
                              borderRadius: '9999px',
                              backgroundColor: palette.trackBg,
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                height: '100%',
                                width: `${Math.max(4, status.percent).toFixed(1)}%`,
                                borderRadius: '9999px',
                                background: `linear-gradient(90deg, ${palette.barStart}, ${palette.barEnd})`,
                              }}
                            />
                          </div>
                        </div>
                      ) : status.kind === 'completed' ? (
                        <span
                          data-export-badge="single"
                          style={{
                            display: 'inline-block',
                            verticalAlign: 'middle',
                            borderRadius: '6px',
                            paddingTop: '5px',
                            paddingBottom: '5px',
                            paddingLeft: '9px',
                            paddingRight: '9px',
                            fontSize: '10.5px',
                            lineHeight: 1,
                            fontWeight: 700,
                            backgroundColor: palette.completedBg,
                            color: palette.completedText,
                            border: `1px solid ${palette.completedBorder}`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span style={{ verticalAlign: 'middle', lineHeight: 1 }}>
                            {lang === 'ta' ? 'நிறைவு' : 'Completed'}
                          </span>
                        </span>
                      ) : (
                        <span
                          data-export-badge="single"
                          style={{
                            display: 'inline-block',
                            verticalAlign: 'middle',
                            borderRadius: '6px',
                            paddingTop: '5px',
                            paddingBottom: '5px',
                            paddingLeft: '9px',
                            paddingRight: '9px',
                            fontSize: '10.5px',
                            lineHeight: 1,
                            fontWeight: 700,
                            backgroundColor: palette.upcomingBg,
                            color: palette.upcomingText,
                            border: `1px solid ${palette.upcomingBorder}`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span style={{ verticalAlign: 'middle', lineHeight: 1 }}>
                            {lang === 'ta' ? 'வரவிருக்கும்' : 'Upcoming'}
                          </span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Clean Footer Note */}
        <div
          style={{
            marginTop: '18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '10.5px',
            color: palette.textMuted,
          }}
        >
          <span>
            {lang === 'ta'
              ? 'சந்திரனின் துல்லிய நிரயண பாகையை அடிப்படையாகக் கொண்ட விம்சோத்தரி கணக்கீடு'
              : 'Computed strictly from sidereal Moon longitude (365.2425 days/year)'}
          </span>
          <span style={{ fontFamily: HEADING_FONT, fontWeight: 700 }}>
            {lang === 'ta' ? 'பக்கம் 2 / 2' : 'Page 2 of 2'}
          </span>
        </div>
      </div>
    </div>
  );
};

export const ExportDashaCard = React.memo(ExportDashaCardInner);
