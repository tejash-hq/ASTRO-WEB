import React from 'react';
import {
  DIGNITY_LABELS,
  getAyanamsaLabel,
  getAyanamsaShortLabel,
  getDignityLabel,
  getNakshatraName,
  getPlanetName,
  getPlanetShort,
  getRasiName,
  NODE_OPTIONS,
  PLANET_META,
  RASI_LIST,
} from '../data/astrologyData';
import { computeElapsedPercent } from '../lib/dashaProgress';
import { formatDms, utcToLocalParts } from '../lib/ephemeris';
import type {
  ChartData,
  Language,
  PlanetPosition,
  RasiIndex,
  ThemeMode,
  VimshottariResult,
} from '../types/astrology';

interface ExportChartCardProps {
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
 * Off-screen Birth Chart Summary Card used by html2canvas (PNG) & jsPDF Page 1.
 * Uses explicit hex/rgba colors exclusively (zero Tailwind v4 oklch colors) so html2canvas
 * renders 100% crash-free in both Light and Dark themes without Drishti dimming.
 */
const ExportChartCardInner: React.FC<ExportChartCardProps> = ({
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
  const lagnaRasi = chart.positions.lagna.rasi;

  const planetsByRasi: Record<RasiIndex, PlanetPosition[]> = {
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
    planetsByRasi[pos.rasi].push(pos);
  }

  const localParts = utcToLocalParts(chart.dateUtc, tzOffset);
  const latDir = chart.lat >= 0 ? 'N' : 'S';
  const lonDir = chart.lon >= 0 ? 'E' : 'W';
  const coordLabel = `${Math.abs(chart.lat).toFixed(4)}°${latDir}, ${Math.abs(chart.lon).toFixed(4)}°${lonDir}`;
  const nodeLabel =
    NODE_OPTIONS.find((n) => n.id === chart.nodeType)?.[lang === 'ta' ? 'labelTa' : 'labelEn'] ??
    chart.nodeType;
  const nowDate = new Date();

  const palette = isDark
    ? {
        bg: '#0B0F19',
        cardBg: '#111827',
        elevatedBg: '#161F33',
        border: '#2D3748',
        gridBorder: '#4F46E5',
        gridGapBg: '#2D3748',
        textPrimary: '#F8FAFC',
        textSecondary: '#94A3B8',
        accent: '#818CF8',
        lagnaBg: '#182438',
        lagnaText: '#FCD34D',
        courtyardBg: '#131B2E',
        rowDivider: '#1F2937',
      }
    : {
        bg: '#FFFFFF',
        cardBg: '#FFFFFF',
        elevatedBg: '#F8FAFC',
        border: '#CBD5E1',
        gridBorder: '#312E81',
        gridGapBg: '#C7D2FE',
        textPrimary: '#0F172A',
        textSecondary: '#475569',
        accent: '#4338CA',
        lagnaBg: '#FFFBEB',
        lagnaText: '#78350F',
        courtyardBg: '#F8FAFC',
        rowDivider: '#E2E8F0',
      };

  const fmtDate = (d: Date) => utcToLocalParts(d, tzOffset).displayDate;

  return (
    <div className="export-card-offscreen" aria-hidden="true">
      <div
        ref={cardRef}
        data-testid="export-chart-card"
        style={{
          backgroundColor: palette.bg,
          color: palette.textPrimary,
          fontFamily: BODY_FONT,
          textTransform: lang === 'en' ? 'uppercase' : 'none',
          letterSpacing: lang === 'en' ? '0.02em' : '0',
          padding: '24px 28px',
          width: '840px',
          minHeight: '1180px',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Header Banner */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            borderBottom: `1.5px solid ${palette.border}`,
            paddingBottom: '14px',
            marginBottom: '16px',
            gap: '16px',
            width: '100%',
            boxSizing: 'border-box',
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
              {lang === 'ta' ? 'திருக்கணிதம்' : 'THIRUKANIDHAM'}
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
                ? activeProfileName
                : lang === 'ta'
                ? 'பிறப்பு ஜாதகம் (D1)'
                : 'Birth Chart (D1 Rasi)'}
            </div>
          </div>

          <div style={{ textAlign: 'right', fontSize: '12px', lineHeight: 1.55 }}>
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
              {cityLabel} ({coordLabel})
            </div>
            <div style={{ color: palette.textSecondary, fontSize: '11px' }}>
              {getAyanamsaLabel(chart.ayanamsaType, lang)} ({formatDms(chart.ayanamsaValue)}) ·{' '}
              {nodeLabel}
            </div>
          </div>
        </div>

        {/* Upper Section: Full-Width Proportioned South Indian 4x4 Chart */}
        <div
          style={{
            width: '100%',
            marginBottom: '16px',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(4, minmax(0, 1fr))',
              border: `2px solid ${palette.gridBorder}`,
              borderRadius: '12px',
              overflow: 'hidden',
              backgroundColor: palette.gridGapBg,
              gap: '1.5px',
              height: '492px',
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            {RASI_LIST.map((rasiMeta) => {
              const isLagna = rasiMeta.index === lagnaRasi;
              const items = planetsByRasi[rasiMeta.index];

              return (
                <div
                  key={rasiMeta.index}
                  style={{
                    gridRow: rasiMeta.gridRow,
                    gridColumn: rasiMeta.gridCol,
                    position: 'relative',
                    backgroundColor: isLagna ? palette.lagnaBg : palette.cardBg,
                    padding: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minWidth: 0,
                    minHeight: 0,
                    overflow: 'hidden',
                  }}
                >
                  {isLagna && (
                    <svg
                      width="38"
                      height="38"
                      viewBox="0 0 44 44"
                      style={{ position: 'absolute', top: 0, left: 0 }}
                    >
                      <line x1="0" y1="22" x2="22" y2="0" stroke="#D97706" strokeWidth="2.4" />
                      <line x1="0" y1="32" x2="32" y2="0" stroke="#0891B2" strokeWidth="2.4" />
                    </svg>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '6px',
                      position: 'relative',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: HEADING_FONT,
                        fontSize: '11.5px',
                        fontWeight: 700,
                        color: isLagna ? palette.lagnaText : palette.textSecondary,
                        paddingLeft: isLagna ? '20px' : '0px',
                      }}
                    >
                      {lang === 'ta' ? rasiMeta.nameTa : rasiMeta.nameEn}
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        color: palette.textSecondary,
                      }}
                    >
                      {((rasiMeta.index - lagnaRasi + 12) % 12) + 1}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '4px',
                      alignContent: 'flex-start',
                      flex: 1,
                    }}
                  >
                    {items.map((pos) => {
                      const meta = PLANET_META[pos.id];
                      const dig = DIGNITY_LABELS[pos.dignity];
                      const digShort = lang === 'ta' ? dig.shortTa : dig.shortEn;

                      return (
                        <span
                          key={pos.id}
                          data-export-badge="single"
                          style={{
                            display: 'inline-block',
                            borderRadius: '9999px',
                            paddingTop: '5px',
                            paddingBottom: '5px',
                            paddingLeft: '8px',
                            paddingRight: '8px',
                            fontSize: items.length >= 5 ? '9.5px' : '10.5px',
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
                          <span style={{ verticalAlign: 'middle', lineHeight: 1 }}>
                            {getPlanetShort(pos.id, lang)}
                            {pos.isRetrograde ? '(R)' : ''}
                          </span>
                          <span
                            style={{
                              verticalAlign: 'middle',
                              lineHeight: 1,
                              opacity: 0.85,
                              fontSize: items.length >= 5 ? '8.5px' : '9.5px',
                              marginLeft: '3px',
                            }}
                          >
                            {formatDms(pos.degreeInRasi, false)}
                          </span>
                          {digShort ? (
                            <span
                              style={{
                                verticalAlign: 'middle',
                                lineHeight: 1,
                                fontSize: items.length >= 5 ? '8px' : '8.5px',
                                fontWeight: 800,
                                marginLeft: '3px',
                              }}
                            >
                              [{digShort}]
                            </span>
                          ) : null}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Decluttered Center 2x2 Courtyard */}
            <div
              style={{
                gridRow: '2 / span 2',
                gridColumn: '2 / span 2',
                backgroundColor: palette.courtyardBg,
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontFamily: HEADING_FONT,
                  fontSize: '12.5px',
                  fontWeight: 800,
                  color: palette.accent,
                  letterSpacing: lang === 'en' ? '0.04em' : '0',
                }}
              >
                {lang === 'ta' ? 'D1 ராசி கட்டம்' : 'D1 Rasi Chart'}
              </div>
              <div
                style={{
                  fontFamily: HEADING_FONT,
                  fontSize: '16px',
                  fontWeight: 800,
                  marginTop: '10px',
                }}
              >
                {localParts.displayDate} · {localParts.timeStr.slice(0, 5)}
              </div>
              <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '6px' }}>
                {cityLabel}
              </div>
              <div
                style={{
                  marginTop: '10px',
                  padding: '4px 10px',
                  borderRadius: '9999px',
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.elevatedBg,
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: palette.textSecondary,
                }}
              >
                {getAyanamsaShortLabel(chart.ayanamsaType, lang)}
              </div>
            </div>
          </div>
        </div>

        {/* Lower Section: Full-Width Planetary Positions Table */}
        <div
          style={{
            width: '100%',
            border: `1px solid ${palette.border}`,
            borderRadius: '12px',
            overflow: 'hidden',
            backgroundColor: palette.cardBg,
            boxSizing: 'border-box',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '12.5px',
              textAlign: 'left',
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
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                <th style={{ padding: '10px 14px' }}>{lang === 'ta' ? 'கிரகம்' : 'Planet'}</th>
                <th style={{ padding: '10px 12px' }}>{lang === 'ta' ? 'ராசி' : 'Rasi'}</th>
                <th style={{ padding: '10px 12px' }}>{lang === 'ta' ? 'பாகை' : 'Degree'}</th>
                <th style={{ padding: '10px 12px' }}>
                  {lang === 'ta' ? 'நட்சத்திரம்' : 'Nakshatra'}
                </th>
                <th style={{ padding: '10px 14px' }}>{lang === 'ta' ? 'நிலை' : 'Dignity'}</th>
              </tr>
            </thead>
            <tbody>
              {chart.orderedPositions.map((pos, idx) => {
                const dig = DIGNITY_LABELS[pos.dignity];
                return (
                  <tr
                    key={pos.id}
                    style={{
                      borderBottom:
                        idx < chart.orderedPositions.length - 1
                          ? `1px solid ${palette.rowDivider}`
                          : 'none',
                    }}
                  >
                    <td style={{ padding: '8.5px 14px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {getPlanetName(pos.id, lang)}
                      {pos.isRetrograde ? ' (R)' : ''}
                    </td>
                    <td style={{ padding: '8.5px 12px', whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {getRasiName(pos.rasi, lang)}
                    </td>
                    <td style={{ padding: '8.5px 12px', whiteSpace: 'nowrap' }}>
                      {formatDms(pos.degreeInRasi, false)}
                    </td>
                    <td style={{ padding: '8.5px 12px', whiteSpace: 'nowrap' }}>
                      {getNakshatraName(pos.nakshatraIndex, lang)} ({pos.pada})
                    </td>
                    <td style={{ padding: '7.5px 14px', whiteSpace: 'nowrap' }}>
                      {pos.dignity === 'none' &&
                      !pos.isCombust &&
                      !pos.isVargottama &&
                      !pos.parivartanaWith ? (
                        <span style={{ color: palette.textSecondary }}>—</span>
                      ) : (
                        <>
                          {pos.dignity !== 'none' && (
                            <span
                              data-export-badge="single"
                              style={{
                                display: 'inline-block',
                                paddingTop: '5px',
                                paddingBottom: '5px',
                                paddingLeft: '9px',
                                paddingRight: '9px',
                                borderRadius: '6px',
                                fontSize: '10.5px',
                                lineHeight: 1,
                                fontWeight: 700,
                                verticalAlign: 'middle',
                                backgroundColor: isDark ? dig.exportDarkBg : dig.exportLightBg,
                                color: isDark ? dig.exportDarkText : dig.exportLightText,
                                border: `1px solid ${
                                  isDark ? dig.exportDarkBorder : dig.exportLightBorder
                                }`,
                              }}
                            >
                              <span style={{ verticalAlign: 'middle', lineHeight: 1 }}>
                                {getDignityLabel(pos.dignity, lang)}
                              </span>
                            </span>
                          )}
                          {pos.isCombust && (
                            <span
                              style={{
                                marginLeft: '4px',
                                fontSize: '10px',
                                fontWeight: 800,
                                color: isDark ? '#FDBA74' : '#C2410C',
                              }}
                            >
                              {lang === 'ta' ? '(அ)' : '(C)'}
                            </span>
                          )}
                          {pos.isVargottama && (
                            <span
                              style={{
                                marginLeft: '4px',
                                fontSize: '10px',
                                fontWeight: 800,
                                color: isDark ? '#6EE7B7' : '#047857',
                              }}
                            >
                              {lang === 'ta' ? '(வ)' : '(V)'}
                            </span>
                          )}
                          {pos.parivartanaWith && (
                            <span
                              style={{
                                marginLeft: '4px',
                                fontSize: '10px',
                                fontWeight: 800,
                                color: isDark ? '#C4B5FD' : '#6D28D9',
                              }}
                            >
                              {lang === 'ta' ? '(ப)' : '(P)'}
                            </span>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom Footer Bar: Birth Nakshatra, Balance at Birth & Active Dasha */}
        <div
          style={{
            marginTop: 'auto',
            paddingTop: '18px',
          }}
        >
          <div
            style={{
              border: `1px solid ${palette.border}`,
              borderRadius: '10px',
              padding: '13px 16px',
              backgroundColor: palette.elevatedBg,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              fontSize: '11.5px',
            }}
          >
            <div>
              <span style={{ color: palette.textSecondary, fontWeight: 600 }}>
                {lang === 'ta' ? 'ஜென்ம நட்சத்திரம்:' : 'Birth Nakshatra:'}{' '}
              </span>
              <strong>
                {getNakshatraName(dasha.birthNakshatraIndex, lang)} ({dasha.birthPada})
              </strong>
              <span style={{ margin: '0 8px', color: palette.textSecondary }}>·</span>
              <span style={{ color: palette.textSecondary, fontWeight: 600 }}>
                {lang === 'ta' ? 'பிறப்பு தசா இருப்பு:' : 'Balance at Birth:'}{' '}
              </span>
              <strong>
                {getPlanetName(dasha.startingLord, lang)} {dasha.balanceYears}y{' '}
                {dasha.balanceMonths}m {dasha.balanceDays}d
              </strong>
            </div>

            {dasha.activeMahadasha && (
              <div style={{ fontWeight: 700 }}>
                <span style={{ color: palette.accent }}>
                  {lang === 'ta' ? 'நடப்பு தசா:' : 'Active Dasha:'}{' '}
                </span>
                {getPlanetName(dasha.activeMahadasha.lord, lang)}
                {dasha.activeBhukti ? ` → ${getPlanetName(dasha.activeBhukti.lord, lang)}` : ''}
                {dasha.activeAntaram ? ` → ${getPlanetName(dasha.activeAntaram.lord, lang)}` : ''}{' '}
                <span style={{ color: palette.textSecondary, fontWeight: 600 }}>
                  ({fmtDate(dasha.activeMahadasha.startDate)} –{' '}
                  {fmtDate(dasha.activeMahadasha.endDate)} ·{' '}
                  {computeElapsedPercent(
                    dasha.activeMahadasha.startDate,
                    dasha.activeMahadasha.endDate,
                    nowDate
                  ).toFixed(1)}
                  %)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ExportChartCard = React.memo(ExportChartCardInner);
