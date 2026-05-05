/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import { DEFAULT_RALLY_CONTEXT } from '@customagile/widget-ai/types/rally-context';
import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import type {
  CycleTimeDataProvider,
  CycleTimeData,
  CycleTimeSettings,
  CycleTimePoint,
  CycleTimeIntervalSeries,
} from './types';

// ── Mock helpers ───────────────────────────────────────────────────────

/**
 * Generate a date (UTC ms) N days before "now" (pinned to 2026-05-04 for
 * deterministic mock output).
 */
function daysAgo(n: number): number {
  const base = new Date('2026-05-04T00:00:00Z').getTime();
  return base - n * 24 * 60 * 60 * 1000;
}

/** Build a CycleTimePoint. */
function pt(
  oid: number,
  fid: string,
  name: string,
  completedAt: number,
  cycleTime: number,
  intervalName: string,
): CycleTimePoint {
  return { objectID: oid, formattedID: fid, name, completedAt, cycleTime, intervalName };
}

// ── Mock intervals (last 4 weeks, most-recent last) ────────────────────

const W1 = '04/07/2026';
const W2 = '04/14/2026';
const W3 = '04/21/2026';
const W4 = '04/28/2026';

/**
 * Realistic cycle-time distribution.
 *
 * - Most stories: 1–5 days
 * - Occasional medium items: 5–10 days
 * - A few slow outliers: 12–20 days
 * - One extreme outlier: 28 days
 *
 * Matches the ExtJS app's scatter chart: x = completion date, y = cycle time (days).
 */
const WEEK_1_POINTS: CycleTimePoint[] = [
  pt(1001, 'US1001', 'Add OAuth2 login flow',             daysAgo(27), 3.2, W1),
  pt(1002, 'US1002', 'Fix null pointer in API gateway',   daysAgo(26), 1.5, W1),
  pt(1003, 'US1003', 'Export dashboard to PDF',           daysAgo(25), 8.1, W1),
  pt(1004, 'US1004', 'Improve search autocomplete',       daysAgo(24), 4.7, W1),
  pt(1005, 'US1005', 'Role-based access controls',        daysAgo(23), 14.2, W1),
  pt(1006, 'US1006', 'Add dark-mode toggle',              daysAgo(22), 2.0, W1),
  pt(1007, 'US1007', 'Paginate project list',             daysAgo(21), 1.1, W1),
];

const WEEK_2_POINTS: CycleTimePoint[] = [
  pt(1010, 'US1010', 'Bulk delete for completed items',   daysAgo(18), 5.3, W2),
  pt(1011, 'US1011', 'Notification email templates',      daysAgo(17), 2.8, W2),
  pt(1012, 'US1012', 'Refactor user session logic',       daysAgo(16), 9.6, W2),
  pt(1013, 'US1013', 'Custom report builder — phase 1',   daysAgo(15), 18.3, W2),
  pt(1014, 'US1014', 'Fix date-picker timezone offset',   daysAgo(14), 0.9, W2),
  pt(1015, 'US1015', 'Upgrade to React 18',               daysAgo(13), 6.4, W2),
];

const WEEK_3_POINTS: CycleTimePoint[] = [
  pt(1020, 'US1020', 'Team capacity planning view',       daysAgo(11), 7.2, W3),
  pt(1021, 'US1021', 'Import stories from CSV',           daysAgo(10), 12.5, W3),
  pt(1022, 'US1022', 'Fix chart legend overflow',         daysAgo(9),  1.4, W3),
  pt(1023, 'US1023', 'Slack integration — webhooks',      daysAgo(8),  28.0, W3),
  pt(1024, 'US1024', 'Sprint velocity sparkline',         daysAgo(7),  3.1, W3),
  pt(1025, 'US1025', 'Mobile layout for iteration view',  daysAgo(6),  4.9, W3),
];

const WEEK_4_POINTS: CycleTimePoint[] = [
  pt(1030, 'US1030', 'Acceptance criteria field editor',  daysAgo(4),  2.3, W4),
  pt(1031, 'US1031', 'Portfolio item hierarchy tree',     daysAgo(3),  11.7, W4),
  pt(1032, 'US1032', 'Performance profiling — grid',      daysAgo(2),  5.0, W4),
  pt(1033, 'US1033', 'Batch update story estimates',      daysAgo(1),  3.6, W4),
];

// ── Series by interval ─────────────────────────────────────────────────

function buildMockData(settings: CycleTimeSettings): CycleTimeData {
  const series: CycleTimeIntervalSeries[] = [
    { name: W1, points: WEEK_1_POINTS },
    { name: W2, points: WEEK_2_POINTS },
    { name: W3, points: WEEK_3_POINTS },
    { name: W4, points: WEEK_4_POINTS },
  ];

  const typeLabel =
    settings.artifactType === 'HierarchicalRequirement' ? 'Story' : settings.artifactType;

  const subtitle = `Type: ${typeLabel}  States: ${settings.states}  Completed: ${settings.completedState}  Interval: ${settings.intervalNumber} ${settings.intervalType}(s)`;

  return {
    intervalSeries: series,
    granularity: settings.granularity === 'hour' ? 'hours' : 'days',
    subtitle,
  };
}

// ── Mock provider ──────────────────────────────────────────────────────

export const mockProvider: CycleTimeDataProvider = {
  fetchCycleTimeData: async (settings: CycleTimeSettings): Promise<CycleTimeData> => {
    return buildMockData(settings);
  },
};

// ── Mock context ───────────────────────────────────────────────────────

export const mockContext: RallyContext = {
  ...DEFAULT_RALLY_CONTEXT,
  User: {
    _ref: '/user/999',
    DisplayName: 'Mock User',
    EmailAddress: 'mock@example.com',
    UserName: 'mockuser',
    ObjectID: 999,
  },
  WidgetName: 'Cycle Time Chart',
  WidgetUUID: 'mock-cycle-time-chart-uuid',
  isEditMode: false,
  Settings: {
    artifactType: 'HierarchicalRequirement',
    states: 'In-Progress,Completed',
    completedState: 'Accepted',
    intervalNumber: 4,
    intervalType: 'week',
    granularity: 'day',
  },
};
