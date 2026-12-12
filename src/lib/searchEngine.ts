import * as Astronomy from 'astronomy-engine';
import {
  getAyanamsa,
  getGrahaTropicalLon,
  getSiderealRasi,
  getTropicalAscendant,
  MS_PER_DAY,
} from './ephemeris';
import type {
  AyanamsaType,
  GrahaId,
  ImpossibilityIssue,
  MismatchedPlanetInfo,
  NodeType,
  PlacementMap,
  PlanetId,
  RasiIndex,
  SearchMatchWindow,
  SearchProgress,
  SearchResultSummary,
} from '../types/astrology';

const MS_PER_HOUR = 3_600_000;
const MS_PER_MIN = 60_000;

export function shortestSignDistance(a: RasiIndex, b: RasiIndex): number {
  const diff = Math.abs(a - b);
  return Math.min(diff, 12 - diff);
}

/**
 * Checks if Sun + Mercury (>1 sign apart, max elongation ~28°)
 * or Sun + Venus (>2 signs apart, max elongation ~47.8°) are astronomically impossible.
 */
export function checkAstronomicalImpossibility(placements: PlacementMap): ImpossibilityIssue[] {
  const issues: ImpossibilityIssue[] = [];
  const sunRasi = placements.sun;

  if (sunRasi !== undefined && placements.mercury !== undefined) {
    const dist = shortestSignDistance(sunRasi, placements.mercury);
    if (dist > 1) {
      issues.push({
        pair: ['sun', 'mercury'],
        planet1: 'sun',
        rasi1: sunRasi,
        planet2: 'mercury',
        rasi2: placements.mercury,
        signDistance: dist,
        maxAllowedDistance: 1,
        maxElongationDeg: 28,
      });
    }
  }

  if (sunRasi !== undefined && placements.venus !== undefined) {
    const dist = shortestSignDistance(sunRasi, placements.venus);
    if (dist > 2) {
      issues.push({
        pair: ['sun', 'venus'],
        planet1: 'sun',
        rasi1: sunRasi,
        planet2: 'venus',
        rasi2: placements.venus,
        signDistance: dist,
        maxAllowedDistance: 2,
        maxElongationDeg: 47.8,
      });
    }
  }

  return issues;
}

interface RawInterval {
  startMs: number;
  endMs: number;
}

function mergeIntervals(intervals: RawInterval[], maxGapMs = 0): RawInterval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.startMs - b.startMs);
  const merged: RawInterval[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.startMs <= prev.endMs + maxGapMs) {
      if (curr.endMs > prev.endMs) {
        prev.endMs = curr.endMs;
      }
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

const SLOW_BODIES: GrahaId[] = ['saturn', 'jupiter', 'rahu', 'ketu'];
const MEDIUM_BODIES: GrahaId[] = ['mars', 'sun', 'venus', 'mercury'];

function evalBodiesAtMs(
  ms: number,
  bodies: GrahaId[],
  ayanamsaType: AyanamsaType,
  nodeType: NodeType
): Partial<Record<GrahaId, RasiIndex>> {
  const time = Astronomy.MakeTime(new Date(ms));
  const ayanamsa = getAyanamsa(time, ayanamsaType);
  let rot: Astronomy.RotationMatrix | undefined;
  const needsRot = bodies.some(
    (b) => b === 'mercury' || b === 'venus' || b === 'mars' || b === 'jupiter' || b === 'saturn'
  );
  if (needsRot) {
    rot = Astronomy.Rotation_EQJ_ECT(time);
  }

  const out: Partial<Record<GrahaId, RasiIndex>> = {};
  let rahuRasi: RasiIndex | undefined;

  for (const b of bodies) {
    if (b === 'ketu' && rahuRasi !== undefined) {
      out.ketu = ((rahuRasi + 6) % 12) as RasiIndex;
      continue;
    }
    const trop = getGrahaTropicalLon(b, time, nodeType, rot);
    const rasi = getSiderealRasi(trop, ayanamsa);
    out[b] = rasi;
    if (b === 'rahu') {
      rahuRasi = rasi;
    }
  }
  return out;
}

function allBodiesMatchAtMs(
  ms: number,
  bodies: GrahaId[],
  placements: PlacementMap,
  ayanamsaType: AyanamsaType,
  nodeType: NodeType
): boolean {
  if (bodies.length === 0) return true;
  const actual = evalBodiesAtMs(ms, bodies, ayanamsaType, nodeType);
  for (const b of bodies) {
    if (actual[b] !== placements[b]) return false;
  }
  return true;
}

function countMatchedBodiesAtMs(
  ms: number,
  bodies: GrahaId[],
  placements: PlacementMap,
  ayanamsaType: AyanamsaType,
  nodeType: NodeType
): { count: number; actual: Partial<Record<GrahaId, RasiIndex>> } {
  const actual = evalBodiesAtMs(ms, bodies, ayanamsaType, nodeType);
  let count = 0;
  for (const b of bodies) {
    if (actual[b] === placements[b]) count++;
  }
  return { count, actual };
}

function evalLagnaRasiAtMs(
  ms: number,
  lat: number,
  lon: number,
  ayanamsaType: AyanamsaType
): RasiIndex {
  const time = Astronomy.MakeTime(new Date(ms));
  const ayanamsa = getAyanamsa(time, ayanamsaType);
  const tropAsc = getTropicalAscendant(time, lat, lon);
  return getSiderealRasi(tropAsc, ayanamsa);
}

/**
 * Binary search to refine ingress/egress boundary to 5-minute precision.
 * Assumes predicate(insideMs) === true and predicate(outsideMs) === false.
 */
function refineBoundary(
  insideMs: number,
  outsideMs: number,
  precisionMs: number,
  predicate: (ms: number) => boolean
): number {
  let lo = insideMs;
  let hi = outsideMs;
  while (Math.abs(hi - lo) > precisionMs) {
    const mid = Math.floor((lo + hi) / 2);
    if (predicate(mid)) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

async function yieldToUI(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

export interface ReverseSearchOptions {
  placements: PlacementMap;
  startYear: number;
  endYear: number;
  lat: number;
  lon: number;
  ayanamsaType: AyanamsaType;
  nodeType: NodeType;
  allowPartialOverride: boolean;
  maxResults?: number;
}

export async function runReverseTimeMachine(
  options: ReverseSearchOptions,
  onProgress?: (progress: SearchProgress) => void,
  signal?: AbortSignal
): Promise<SearchResultSummary> {
  const startTimePerf = Date.now();
  const {
    placements,
    startYear,
    endYear,
    lat,
    lon,
    ayanamsaType,
    nodeType,
    allowPartialOverride,
    maxResults = 150,
  } = options;

  const placedPlanets = (Object.keys(placements) as PlanetId[]).filter(
    (k) => placements[k] !== undefined
  );
  const hasLagna = placements.lagna !== undefined;
  const placedGrahas = placedPlanets.filter((p): p is GrahaId => p !== 'lagna');
  const placedSlow = SLOW_BODIES.filter((p) => placements[p] !== undefined);
  const placedMedium = MEDIUM_BODIES.filter((p) => placements[p] !== undefined);
  const hasMoon = placements.moon !== undefined;

  const totalPlaced = placedPlanets.length;
  if (totalPlaced === 0) {
    return {
      windows: [],
      usedPartialFallback: false,
      totalPlaced: 0,
      bestMatchedCount: 0,
      truncated: false,
      elapsedMs: 0,
    };
  }

  const safeStartYear = Math.max(100, Math.min(9999, Math.trunc(Math.min(startYear, endYear))));
  const safeEndYear = Math.max(100, Math.min(9999, Math.trunc(Math.max(startYear, endYear))));
  const rangeStartMs = Date.UTC(safeStartYear, 0, 1, 0, 0, 0);
  const rangeEndMs = Date.UTC(safeEndYear, 11, 31, 23, 59, 59);

  const checkAbort = () => {
    if (signal?.aborted) {
      throw new DOMException('Search cancelled', 'AbortError');
    }
  };

  const impossibilityIssues = checkAstronomicalImpossibility(placements);
  const shouldSkipExact = impossibilityIssues.length > 0 && allowPartialOverride;

  let exactIntervals: RawInterval[] = [];
  let truncated = false;

  // =========================================================================
  // EXACT HIERARCHICAL SEARCH (Steps 1 -> 2 -> 3)
  // =========================================================================
  if (!shouldSkipExact && impossibilityIssues.length === 0) {
    // STEP 1: Slow planets at 2-day step with +-2 day boundary padding
    let step1Intervals: RawInterval[] = [];
    if (placedSlow.length === 0) {
      step1Intervals = [{ startMs: rangeStartMs, endMs: rangeEndMs }];
      onProgress?.({ percent: 25, phase: 'Step 1: Slow planets', matchesFound: 0 });
    } else {
      const stepMs = 2 * MS_PER_DAY;
      const totalSteps = Math.max(1, Math.ceil((rangeEndMs - rangeStartMs) / stepMs));
      const rawHits: RawInterval[] = [];
      let sliceStart = Date.now();
      let stepIdx = 0;

      for (let t = rangeStartMs; t <= rangeEndMs; t += stepMs) {
        if (allBodiesMatchAtMs(t, placedSlow, placements, ayanamsaType, nodeType)) {
          rawHits.push({
            startMs: Math.max(rangeStartMs, t - 2 * MS_PER_DAY),
            endMs: Math.min(rangeEndMs, t + 2 * MS_PER_DAY),
          });
        }
        stepIdx++;
        if (stepIdx % 60 === 0 && Date.now() - sliceStart > 14) {
          checkAbort();
          onProgress?.({
            percent: Math.min(35, Math.round((stepIdx / totalSteps) * 35)),
            phase: 'Step 1: Scanning slow planets (2-day step)',
            matchesFound: rawHits.length,
          });
          await yieldToUI();
          sliceStart = Date.now();
        }
      }
      step1Intervals = mergeIntervals(rawHits, stepMs);
    }

    // STEP 2: Medium planets (Mars, Sun, Venus, Mercury) at 6-hour step (or 1-day if none placed)
    let step2Intervals: RawInterval[] = [];
    const step2Bodies: GrahaId[] = [...placedSlow, ...placedMedium];

    if (step1Intervals.length === 0) {
      step2Intervals = [];
    } else if (placedMedium.length === 0) {
      // Refine Step 1 intervals directly using 6-hour step for accurate slow planet ingress/egress
      if (placedSlow.length === 0) {
        step2Intervals = step1Intervals;
      } else {
        const stepMs = 12 * MS_PER_HOUR;
        const hits: RawInterval[] = [];
        let sliceStart = Date.now();
        for (let idx = 0; idx < step1Intervals.length; idx++) {
          const iv = step1Intervals[idx];
          let inMatch = false;
          let matchStart = iv.startMs;
          for (let t = iv.startMs; t <= iv.endMs; t += stepMs) {
            const ok = allBodiesMatchAtMs(t, placedSlow, placements, ayanamsaType, nodeType);
            if (ok && !inMatch) {
              inMatch = true;
              matchStart = t;
            } else if (!ok && inMatch) {
              inMatch = false;
              hits.push({ startMs: matchStart, endMs: t - stepMs });
            }
          }
          if (inMatch) {
            hits.push({ startMs: matchStart, endMs: iv.endMs });
          }
          if (Date.now() - sliceStart > 14) {
            checkAbort();
            onProgress?.({
              percent: 35 + Math.round(((idx + 1) / step1Intervals.length) * 25),
              phase: 'Step 2: Refining planetary windows',
              matchesFound: hits.length,
            });
            await yieldToUI();
            sliceStart = Date.now();
          }
        }
        step2Intervals = mergeIntervals(hits, stepMs);
      }
    } else {
      const stepMs = 6 * MS_PER_HOUR;
      const totalSpanMs = step1Intervals.reduce((acc, iv) => acc + (iv.endMs - iv.startMs), 0);
      let processedMs = 0;
      const hits: RawInterval[] = [];
      let sliceStart = Date.now();

      for (const iv of step1Intervals) {
        let inMatch = false;
        let matchStart = iv.startMs;
        let iterCount = 0;

        for (let t = iv.startMs; t <= iv.endMs; t += stepMs) {
          const ok = allBodiesMatchAtMs(t, step2Bodies, placements, ayanamsaType, nodeType);
          if (ok && !inMatch) {
            inMatch = true;
            matchStart = t;
          } else if (!ok && inMatch) {
            inMatch = false;
            hits.push({
              startMs: Math.max(rangeStartMs, matchStart - stepMs),
              endMs: Math.min(rangeEndMs, t),
            });
          }
          iterCount++;
          if (iterCount % 40 === 0 && Date.now() - sliceStart > 14) {
            checkAbort();
            const frac = totalSpanMs > 0 ? (processedMs + (t - iv.startMs)) / totalSpanMs : 1;
            onProgress?.({
              percent: 35 + Math.min(30, Math.round(frac * 30)),
              phase: 'Step 2: Filtering Sun, Mars, Venus & Mercury (6-hour step)',
              matchesFound: hits.length,
            });
            await yieldToUI();
            sliceStart = Date.now();
          }
        }
        if (inMatch) {
          hits.push({
            startMs: Math.max(rangeStartMs, matchStart - stepMs),
            endMs: iv.endMs,
          });
        }
        processedMs += iv.endMs - iv.startMs;
      }
      step2Intervals = mergeIntervals(hits, stepMs);
    }

    // STEP 3: Moon at 2-hour step + binary search boundary refinement to 5-min precision
    if (step2Intervals.length > 0) {
      if (placedGrahas.length === 0) {
        // Only Lagna is placed! Avoid enumerating 36,500 daily Lagna windows across 100 years;
        // take the first `maxResults` days from rangeStartMs.
        const maxDaysMs = Math.min(rangeEndMs, rangeStartMs + maxResults * MS_PER_DAY);
        exactIntervals = [{ startMs: rangeStartMs, endMs: maxDaysMs }];
        if (maxDaysMs < rangeEndMs) truncated = true;
      } else {
        const stepMs = hasMoon ? 2 * MS_PER_HOUR : 6 * MS_PER_HOUR;
        const refinePrecisionMs = 5 * MS_PER_MIN;
        const refined: RawInterval[] = [];
        let sliceStart = Date.now();

        for (let idx = 0; idx < step2Intervals.length; idx++) {
          const iv = step2Intervals[idx];
          let inMatch = false;
          let firstInMs = iv.startMs;
          let lastInMs = iv.startMs;
          let iter = 0;

          const pred = (ms: number) =>
            allBodiesMatchAtMs(ms, placedGrahas, placements, ayanamsaType, nodeType);

          for (let t = iv.startMs; t <= iv.endMs; t += stepMs) {
            const ok = pred(t);
            if (ok && !inMatch) {
              inMatch = true;
              firstInMs = t;
              lastInMs = t;
            } else if (ok && inMatch) {
              lastInMs = t;
            } else if (!ok && inMatch) {
              inMatch = false;
              const startRefined =
                firstInMs > rangeStartMs && !pred(Math.max(rangeStartMs, firstInMs - stepMs))
                  ? refineBoundary(
                      firstInMs,
                      Math.max(rangeStartMs, firstInMs - stepMs),
                      refinePrecisionMs,
                      pred
                    )
                  : firstInMs;
              const endRefined = refineBoundary(lastInMs, t, refinePrecisionMs, pred);
              refined.push({ startMs: startRefined, endMs: Math.max(startRefined, endRefined) });
              if (refined.length >= maxResults * 2) {
                truncated = true;
                break;
              }
            }
            iter++;
            if (iter % 40 === 0 && Date.now() - sliceStart > 14) {
              checkAbort();
              onProgress?.({
                percent: 65 + Math.round(((idx + 1) / step2Intervals.length) * 20),
                phase: hasMoon
                  ? 'Step 3: Refining Moon transits (2-hour step & 5-min precision)'
                  : 'Step 3: Refining exact ingress/egress boundaries',
                matchesFound: refined.length,
              });
              await yieldToUI();
              sliceStart = Date.now();
            }
          }

          if (inMatch) {
            const startRefined =
              firstInMs > rangeStartMs && !pred(Math.max(rangeStartMs, firstInMs - stepMs))
                ? refineBoundary(
                    firstInMs,
                    Math.max(rangeStartMs, firstInMs - stepMs),
                    refinePrecisionMs,
                    pred
                  )
                : firstInMs;
            const probeEnd = Math.min(rangeEndMs, lastInMs + stepMs);
            const endRefined =
              probeEnd > lastInMs && !pred(probeEnd)
                ? refineBoundary(lastInMs, probeEnd, refinePrecisionMs, pred)
                : Math.min(rangeEndMs, iv.endMs);
            refined.push({ startMs: startRefined, endMs: Math.max(startRefined, endRefined) });
          }

          if (truncated) break;
        }
        exactIntervals = mergeIntervals(refined, 10 * MS_PER_MIN);
      }
    }
  }

  // =========================================================================
  // STEP 4 FOR EXACT MATCHES (Lagna 4-minute step if Lagna is placed)
  // =========================================================================
  if (exactIntervals.length > 0) {
    const windows = await buildWindowsWithOptionalLagna(
      exactIntervals,
      placements,
      placedGrahas,
      hasLagna,
      lat,
      lon,
      ayanamsaType,
      nodeType,
      totalPlaced,
      totalPlaced,
      maxResults,
      onProgress,
      checkAbort
    );

    if (windows.truncated) truncated = true;

    onProgress?.({
      percent: 100,
      phase: 'Complete',
      matchesFound: windows.list.length,
    });

    return {
      windows: windows.list,
      usedPartialFallback: false,
      totalPlaced,
      bestMatchedCount: totalPlaced,
      truncated,
      elapsedMs: Date.now() - startTimePerf,
    };
  }

  // =========================================================================
  // PARTIAL-MATCH FALLBACK / OVERRIDE
  // Automatically runs if 0 exact matches were found (or if impossible + override enabled)
  // =========================================================================
  if (impossibilityIssues.length > 0 && !allowPartialOverride) {
    onProgress?.({ percent: 100, phase: 'Astronomical constraint detected', matchesFound: 0 });
    return {
      windows: [],
      usedPartialFallback: false,
      totalPlaced,
      bestMatchedCount: 0,
      truncated: false,
      elapsedMs: Date.now() - startTimePerf,
    };
  }

  // Scan full range at 2-day steps for non-Moon grahas to discover highest achievable score
  const nonMoonGrahas = placedGrahas.filter((g) => g !== 'moon');
  const coarseStepMs = 2 * MS_PER_DAY;
  const totalCoarse = Math.max(1, Math.ceil((rangeEndMs - rangeStartMs) / coarseStepMs));

  let maxCoarseScore = 0;
  let coarseScoredHits: Array<{ ms: number; score: number }> = [];
  let sliceStart = Date.now();
  let stepIdx = 0;

  if (nonMoonGrahas.length > 0) {
    for (let t = rangeStartMs; t <= rangeEndMs; t += coarseStepMs) {
      const { count } = countMatchedBodiesAtMs(t, nonMoonGrahas, placements, ayanamsaType, nodeType);
      if (count > maxCoarseScore) {
        maxCoarseScore = count;
        // Keep hits within 1 of maxCoarseScore in case Moon tips a tie, prune older low hits
        coarseScoredHits = coarseScoredHits.filter((h) => h.score >= maxCoarseScore - 1);
        coarseScoredHits.push({ ms: t, score: count });
      } else if (count >= Math.max(1, maxCoarseScore - (hasMoon ? 1 : 0))) {
        coarseScoredHits.push({ ms: t, score: count });
      }

      stepIdx++;
      if (stepIdx % 50 === 0 && Date.now() - sliceStart > 14) {
        checkAbort();
        onProgress?.({
          percent: Math.min(55, Math.round((stepIdx / totalCoarse) * 55)),
          phase: 'Partial-Match Scan: Ranking closest planetary windows',
          matchesFound: coarseScoredHits.length,
        });
        await yieldToUI();
        sliceStart = Date.now();
      }
    }
  }

  // Keep top-scoring coarse windows (strictly maxCoarseScore, or maxCoarseScore-1 if Moon could boost it)
  const topThreshold = hasMoon ? Math.max(1, maxCoarseScore - 1) : maxCoarseScore;
  const candidateCoarseIntervals = mergeIntervals(
    coarseScoredHits
      .filter((h) => h.score >= topThreshold)
      .map((h) => ({
        startMs: Math.max(rangeStartMs, h.ms - 2 * MS_PER_DAY),
        endMs: Math.min(rangeEndMs, h.ms + 2 * MS_PER_DAY),
      })),
    coarseStepMs
  );

  // Refine candidate windows at 6-hour (or 2-hour if Moon placed) steps to get true max Graha match count
  const fineStepMs = hasMoon ? 2 * MS_PER_HOUR : 6 * MS_PER_HOUR;
  let bestGrahaScore = 0;
  let bestFineIntervals: Array<{ startMs: number; endMs: number; score: number }> = [];
  const capCandidates = candidateCoarseIntervals.slice(0, 120);
  if (candidateCoarseIntervals.length > 120) truncated = true;

  sliceStart = Date.now();
  for (let i = 0; i < capCandidates.length; i++) {
    const iv = capCandidates[i];
    let currentRunStart: number | null = null;
    let currentRunEnd: number | null = null;
    let currentRunScore = 0;

    for (let t = iv.startMs; t <= iv.endMs; t += fineStepMs) {
      const { count } = countMatchedBodiesAtMs(t, placedGrahas, placements, ayanamsaType, nodeType);
      if (count > bestGrahaScore) {
        bestGrahaScore = count;
        bestFineIntervals = [];
        currentRunStart = t;
        currentRunEnd = t;
        currentRunScore = count;
      } else if (count === bestGrahaScore && count > 0) {
        if (currentRunStart !== null && currentRunScore === count) {
          currentRunEnd = t;
        } else {
          if (currentRunStart !== null && currentRunEnd !== null && currentRunScore === bestGrahaScore) {
            bestFineIntervals.push({
              startMs: currentRunStart,
              endMs: currentRunEnd + fineStepMs,
              score: currentRunScore,
            });
          }
          currentRunStart = t;
          currentRunEnd = t;
          currentRunScore = count;
        }
      } else if (currentRunStart !== null && currentRunEnd !== null) {
        if (currentRunScore === bestGrahaScore) {
          bestFineIntervals.push({
            startMs: currentRunStart,
            endMs: currentRunEnd + fineStepMs,
            score: currentRunScore,
          });
        }
        currentRunStart = null;
        currentRunEnd = null;
      }
    }
    if (currentRunStart !== null && currentRunEnd !== null && currentRunScore === bestGrahaScore) {
      bestFineIntervals.push({
        startMs: currentRunStart,
        endMs: Math.min(iv.endMs, currentRunEnd + fineStepMs),
        score: currentRunScore,
      });
    }

    if (Date.now() - sliceStart > 14) {
      checkAbort();
      onProgress?.({
        percent: 55 + Math.round(((i + 1) / Math.max(1, capCandidates.length)) * 30),
        phase: `Partial-Match Refinement: Best ${bestGrahaScore + (hasLagna ? 1 : 0)}/${totalPlaced} bodies`,
        matchesFound: bestFineIntervals.length,
      });
      await yieldToUI();
      sliceStart = Date.now();
    }
  }

  const mergedPartial = mergeIntervals(
    bestFineIntervals.map((b) => ({ startMs: b.startMs, endMs: b.endMs })),
    fineStepMs
  );

  const bestTotalScore = bestGrahaScore + (hasLagna ? 1 : 0);
  const windows = await buildWindowsWithOptionalLagna(
    mergedPartial,
    placements,
    placedGrahas,
    hasLagna,
    lat,
    lon,
    ayanamsaType,
    nodeType,
    bestTotalScore,
    totalPlaced,
    maxResults,
    onProgress,
    checkAbort
  );
  if (windows.truncated) truncated = true;

  onProgress?.({
    percent: 100,
    phase: 'Complete',
    matchesFound: windows.list.length,
  });

  return {
    windows: windows.list,
    usedPartialFallback: true,
    totalPlaced,
    bestMatchedCount: windows.list.length > 0 ? windows.list[0].matchedCount : bestTotalScore,
    truncated,
    elapsedMs: Date.now() - startTimePerf,
  };
}

async function buildWindowsWithOptionalLagna(
  intervals: RawInterval[],
  placements: PlacementMap,
  placedGrahas: GrahaId[],
  hasLagna: boolean,
  lat: number,
  lon: number,
  ayanamsaType: AyanamsaType,
  nodeType: NodeType,
  expectedMatchedCount: number,
  totalPlaced: number,
  maxResults: number,
  onProgress: ((progress: SearchProgress) => void) | undefined,
  checkAbort: () => void
): Promise<{ list: SearchMatchWindow[]; truncated: boolean }> {
  const results: SearchMatchWindow[] = [];
  let truncated = false;
  let sliceStart = Date.now();

  if (!hasLagna) {
    for (let i = 0; i < intervals.length; i++) {
      if (results.length >= maxResults) {
        truncated = true;
        break;
      }
      const iv = intervals[i];
      const midMs = Math.floor((iv.startMs + iv.endMs) / 2);
      const { count, actual } = countMatchedBodiesAtMs(
        midMs,
        placedGrahas,
        placements,
        ayanamsaType,
        nodeType
      );
      const mismatches: MismatchedPlanetInfo[] = [];
      for (const g of placedGrahas) {
        const target = placements[g]!;
        const act = actual[g]!;
        if (act !== target) {
          mismatches.push({ planetId: g, targetRasi: target, actualRasi: act });
        }
      }
      results.push({
        id: `win-${i}-${iv.startMs}`,
        startUtc: new Date(iv.startMs),
        endUtc: new Date(iv.endMs),
        midpointUtc: new Date(midMs),
        matchedCount: count,
        totalPlaced,
        isExact: count === totalPlaced,
        mismatches,
        hasLagnaWindow: false,
      });
    }
    return { list: results, truncated };
  }

  // Step 4: 4-minute step Lagna rising window computation inside each matching interval
  const targetLagna = placements.lagna!;
  const lagnaStepMs = 4 * MS_PER_MIN;

  for (let i = 0; i < intervals.length; i++) {
    if (results.length >= maxResults) {
      truncated = true;
      break;
    }
    const iv = intervals[i];
    let inLagna = false;
    let lagnaStart = iv.startMs;
    let iter = 0;

    for (let t = iv.startMs; t <= iv.endMs; t += lagnaStepMs) {
      const rasi = evalLagnaRasiAtMs(t, lat, lon, ayanamsaType);
      const ok = rasi === targetLagna;
      if (ok && !inLagna) {
        inLagna = true;
        lagnaStart = t;
      } else if (!ok && inLagna) {
        inLagna = false;
        const lagnaEnd = t - lagnaStepMs;
        const midMs = Math.floor((lagnaStart + lagnaEnd) / 2);
        const { count, actual } = countMatchedBodiesAtMs(
          midMs,
          placedGrahas,
          placements,
          ayanamsaType,
          nodeType
        );
        const mismatches: MismatchedPlanetInfo[] = [];
        for (const g of placedGrahas) {
          const target = placements[g]!;
          const act = actual[g]!;
          if (act !== target) {
            mismatches.push({ planetId: g, targetRasi: target, actualRasi: act });
          }
        }
        const totalMatched = count + 1; // +1 for Lagna
        results.push({
          id: `lagna-${results.length}-${lagnaStart}`,
          startUtc: new Date(lagnaStart),
          endUtc: new Date(Math.max(lagnaStart, lagnaEnd)),
          midpointUtc: new Date(midMs),
          matchedCount: totalMatched,
          totalPlaced,
          isExact: totalMatched === totalPlaced,
          mismatches,
          hasLagnaWindow: true,
        });
        if (results.length >= maxResults) {
          truncated = true;
          break;
        }
      }
      iter++;
      if (iter % 120 === 0 && Date.now() - sliceStart > 14) {
        checkAbort();
        onProgress?.({
          percent: 85 + Math.round(((i + 1) / Math.max(1, intervals.length)) * 14),
          phase: 'Step 4: Computing exact Lagna rising windows (4-min step)',
          matchesFound: results.length,
        });
        await yieldToUI();
        sliceStart = Date.now();
      }
    }

    if (inLagna && results.length < maxResults) {
      const lagnaEnd = iv.endMs;
      const midMs = Math.floor((lagnaStart + lagnaEnd) / 2);
      const { count, actual } = countMatchedBodiesAtMs(
        midMs,
        placedGrahas,
        placements,
        ayanamsaType,
        nodeType
      );
      const mismatches: MismatchedPlanetInfo[] = [];
      for (const g of placedGrahas) {
        const target = placements[g]!;
        const act = actual[g]!;
        if (act !== target) {
          mismatches.push({ planetId: g, targetRasi: target, actualRasi: act });
        }
      }
      const totalMatched = count + 1;
      results.push({
        id: `lagna-${results.length}-${lagnaStart}`,
        startUtc: new Date(lagnaStart),
        endUtc: new Date(lagnaEnd),
        midpointUtc: new Date(midMs),
        matchedCount: totalMatched,
        totalPlaced,
        isExact: totalMatched === totalPlaced,
        mismatches,
        hasLagnaWindow: true,
      });
    }
  }

  // Keep windows achieving the highest matchedCount when in partial mode
  if (results.length > 0 && expectedMatchedCount < totalPlaced) {
    const maxFound = Math.max(...results.map((r) => r.matchedCount));
    const filtered = results.filter((r) => r.matchedCount === maxFound);
    return { list: filtered, truncated };
  }

  return { list: results, truncated };
}
