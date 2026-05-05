/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import type { WidgetSettings } from '@customagile/widget-ai/components/settings';

// ── Artifact type options ──────────────────────────────────────────────

export const ARTIFACT_TYPE_OPTIONS = [
  { value: 'HierarchicalRequirement', label: 'Story' },
  { value: 'Defect', label: 'Defect' },
  { value: 'Task', label: 'Task' },
  { value: 'portfolioitem/feature', label: 'Feature' },
] as const;

export type ArtifactType = typeof ARTIFACT_TYPE_OPTIONS[number]['value'];

// ── Interval type options ──────────────────────────────────────────────

export const INTERVAL_TYPE_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;

export type IntervalType = typeof INTERVAL_TYPE_OPTIONS[number]['value'];

// ── Granularity options ────────────────────────────────────────────────

export const GRANULARITY_OPTIONS = [
  { value: 'day', label: 'Days' },
  { value: 'hour', label: 'Hours' },
] as const;

export type Granularity = typeof GRANULARITY_OPTIONS[number]['value'];

// ── Cycle time data point ──────────────────────────────────────────────

/**
 * A single artifact's cycle time measurement.
 * x = date the artifact transitioned to the completed state
 * y = cycle time (duration in days or hours depending on granularity)
 */
export interface CycleTimePoint {
  /** ObjectID of the artifact */
  objectID: number;
  /** Formatted ID for display (e.g. "US1234") */
  formattedID: string;
  /** Artifact name */
  name: string;
  /** Date the artifact entered the completed state (UTC ms timestamp for Chart.js) */
  completedAt: number;
  /** Cycle time value (days or hours) */
  cycleTime: number;
  /** Interval label this point belongs to (e.g. "04/01/2026") */
  intervalName: string;
}

/**
 * Data grouped by interval, ready for chart rendering.
 */
export interface CycleTimeData {
  /** Points grouped by interval, in chronological order */
  intervalSeries: CycleTimeIntervalSeries[];
  /** Granularity label (e.g. "days" or "hours") */
  granularity: string;
  /** Subtitle text describing the current settings */
  subtitle: string;
}

export interface CycleTimeIntervalSeries {
  /** Display label for this interval (e.g. "04/01/2026") */
  name: string;
  points: CycleTimePoint[];
}

// ── App settings ───────────────────────────────────────────────────────

export interface CycleTimeSettings extends WidgetSettings {
  /** Rally artifact type path for the Lookback query */
  artifactType: ArtifactType;
  /**
   * Comma-separated list of states that count toward cycle time.
   * Example: "In-Progress,Completed"
   */
  states: string;
  /**
   * The state that marks completion.
   * Example: "Accepted"
   */
  completedState: string;
  /** Number of intervals to look back */
  intervalNumber: number;
  /** Interval unit: day | week | month | year */
  intervalType: IntervalType;
  /** Report cycle time in days or hours */
  granularity: Granularity;
}

// ── DataProvider interface ─────────────────────────────────────────────

export interface CycleTimeDataProvider {
  /**
   * Fetch cycle time data for the configured intervals and settings.
   * The provider handles all Lookback queries and cycle time computation.
   */
  fetchCycleTimeData(settings: CycleTimeSettings, projectOID: number): Promise<CycleTimeData>;
}
