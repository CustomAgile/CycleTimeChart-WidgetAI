/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import { queryLookback } from '@customagile/widget-ai/data/lookback';
import type { LookbackSnapshot } from '@customagile/widget-ai/data/lookback';
import type {
  CycleTimeDataProvider,
  CycleTimeData,
  CycleTimeSettings,
  CycleTimeIntervalSeries,
  CycleTimePoint,
} from './types';

// ── Date interval helpers ──────────────────────────────────────────────

interface DateInterval {
  start: string;
  end: string;
  name: string;
}

/**
 * Build N intervals of the given period type going back from now.
 * Mirrors the legacy getDateIntervals() implementation.
 */
function buildIntervals(intervalType: string, count: number): DateInterval[] {
  const intervals: DateInterval[] = [];

  // We build intervals by stepping back 'count' periods from now.
  // We want the most-recent interval last (chronological order).
  const now = new Date();

  for (let i = count - 1; i >= 0; i--) {
    const start = startOfPeriod(now, intervalType, i);
    const end = endOfPeriod(now, intervalType, i);
    intervals.push({
      start: start.toISOString(),
      end: end.toISOString(),
      name: formatDate(start),
    });
  }

  return intervals;
}

/** Returns the start of the Nth period back from the reference date. */
function startOfPeriod(ref: Date, period: string, periodsBack: number): Date {
  const d = new Date(ref);
  switch (period) {
    case 'day': {
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() - periodsBack);
      break;
    }
    case 'week': {
      // Start on Monday
      const dayOfWeek = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() - (dayOfWeek - 1) - periodsBack * 7);
      d.setUTCHours(0, 0, 0, 0);
      break;
    }
    case 'month': {
      d.setUTCDate(1);
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCMonth(d.getUTCMonth() - periodsBack);
      break;
    }
    case 'year': {
      d.setUTCMonth(0, 1);
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCFullYear(d.getUTCFullYear() - periodsBack);
      break;
    }
  }
  return d;
}

/** Returns the end of the Nth period back from the reference date (exclusive). */
function endOfPeriod(ref: Date, period: string, periodsBack: number): Date {
  const start = startOfPeriod(ref, period, periodsBack - 1);
  return start; // exclusive end = start of the next period
}

function formatDate(d: Date): string {
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

// ── Cycle time computation ─────────────────────────────────────────────

/**
 * Given snapshots for a single artifact (sorted by _ValidFrom), compute
 * the total time spent in any of the tracked states.
 *
 * Returns duration in the requested granularity unit.
 */
function computeCycleTime(
  snapshots: LookbackSnapshot[],
  trackedStates: Set<string>,
  stateField: string,
  granularity: string,
): number {
  let totalMs = 0;

  for (const snap of snapshots) {
    const state = snap[stateField] as string | undefined;
    if (!state || !trackedStates.has(state)) continue;

    const from = new Date(snap._ValidFrom).getTime();
    const to = snap._ValidTo === '9999-01-01T00:00:00.000Z'
      ? Date.now()
      : new Date(snap._ValidTo).getTime();

    if (to > from) {
      totalMs += to - from;
    }
  }

  if (granularity === 'hour') {
    return totalMs / (1000 * 60 * 60);
  }
  return totalMs / (1000 * 60 * 60 * 24);
}

// ── Provider implementation ────────────────────────────────────────────

export function createRallyProvider(ctx: RallyContext): CycleTimeDataProvider {
  return {
    async fetchCycleTimeData(settings: CycleTimeSettings, projectOID: number): Promise<CycleTimeData> {
      const { artifactType, states, completedState, intervalNumber, intervalType, granularity } = settings;

      const stateList = states.split(',').map((s) => s.trim()).filter(Boolean);
      const trackedStates = new Set(stateList);
      // ScheduleState is the default field for Stories/Defects; Features use State.
      const stateField = artifactType === 'portfolioitem/feature' ? 'State' : 'ScheduleState';

      const intervals = buildIntervals(intervalType, intervalNumber);

      // Step 1: For each interval, find artifacts that transitioned TO the
      // completedState during that window. This matches the legacy
      // _getCompletedSnapshots logic.
      const intervalSeriesResults = await Promise.all(
        intervals.map(async (interval): Promise<CycleTimeIntervalSeries> => {
          const completionFind: Record<string, unknown> = {
            _ProjectHierarchy: { $in: [projectOID] },
            _ValidFrom: { $gte: interval.start, $lt: interval.end },
          };
          completionFind[stateField] = completedState;
          completionFind[`_PreviousValues.${stateField}`] = { $exists: true, $ne: completedState };

          const completedSnaps = await queryLookback(ctx, {
            find: completionFind,
            fields: ['ObjectID', 'FormattedID', 'Name', '_ValidFrom', stateField],
          });

          if (completedSnaps.length === 0) {
            return { name: interval.name, points: [] };
          }

          // Step 2: For each completed artifact, fetch its state-transition
          // history to compute time in tracked states.
          const points = await Promise.all(
            completedSnaps.map(async (completedSnap): Promise<CycleTimePoint | null> => {
              const oid = completedSnap.ObjectID;

              const progressFind: Record<string, unknown> = { ObjectID: oid };
              progressFind[stateField] = { $in: stateList };

              const stateSnaps = await queryLookback(ctx, {
                find: progressFind,
                fields: ['ObjectID', 'FormattedID', '_ValidFrom', '_ValidTo', stateField],
              });

              if (stateSnaps.length === 0) return null;

              const cycleTime = computeCycleTime(stateSnaps, trackedStates, stateField, granularity);
              if (cycleTime <= 0) return null;

              return {
                objectID: oid,
                formattedID: completedSnap.FormattedID as string,
                name: completedSnap.Name as string,
                completedAt: new Date(completedSnap._ValidFrom).getTime(),
                cycleTime: Math.round(cycleTime * 100) / 100,
                intervalName: interval.name,
              };
            }),
          );

          return {
            name: interval.name,
            points: points.filter((p): p is CycleTimePoint => p !== null),
          };
        }),
      );

      const typeLabel = artifactType === 'HierarchicalRequirement' ? 'Story' : artifactType;
      const subtitle = `Type: ${typeLabel}  States: ${stateList.join(', ')}  Completed: ${completedState}  Interval: ${intervalNumber} ${intervalType}(s)`;

      return {
        intervalSeries: intervalSeriesResults,
        granularity: granularity === 'hour' ? 'hours' : 'days',
        subtitle,
      };
    },
  };
}
