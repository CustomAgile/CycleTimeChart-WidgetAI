/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import React, { useState, useEffect, useCallback } from 'react';
import '@customagile/widget-ai/styles/rally-app-tokens.css';

import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import { AppHeader } from '@customagile/widget-ai/components/AppHeader';
import { EditModePanel, SettingRow } from '@customagile/widget-ai/components/EditModePanel';
import { useWidgetSettings, defineWidgetSettings } from '@customagile/widget-ai/components/settings';
import { RallyChart } from '@customagile/widget-ai/components/RallyChart';
import type { ChartData, ChartOptions } from 'chart.js';

import type {
  CycleTimeDataProvider,
  CycleTimeData,
  CycleTimeSettings,
} from './types';
import {
  ARTIFACT_TYPE_OPTIONS,
  INTERVAL_TYPE_OPTIONS,
  GRANULARITY_OPTIONS,
} from './types';

// ── Chart colors (one per interval series, colorblind-safe palette) ────
// Uses blue / orange / teal / purple — no red/green adjacency.
const INTERVAL_COLORS = [
  '#0076c0', // CA Blue
  '#E57E3A', // Orange
  '#3A874F', // Teal-green (not adjacent to orange)
  '#7B5EA7', // Purple
  '#5AA8A8', // Teal
  '#B2607E', // Rose
];

// ── Settings defaults ──────────────────────────────────────────────────

const SETTINGS_DEFAULTS = defineWidgetSettings<CycleTimeSettings>({
  artifactType: 'HierarchicalRequirement',
  states: 'In-Progress,Completed',
  completedState: 'Accepted',
  intervalNumber: 4,
  intervalType: 'week',
  granularity: 'day',
});

// ── Props ──────────────────────────────────────────────────────────────

interface AppProps {
  rallyContext: RallyContext;
  data: CycleTimeDataProvider;
}

// ── Helpers ────────────────────────────────────────────────────────────

/** Extract numeric project OID from RallyContext.GlobalScope.Project. */
function projectOID(ctx: RallyContext): number {
  const proj = ctx.GlobalScope.Project;
  if (typeof proj === 'object' && proj.ObjectID != null) {
    return proj.ObjectID as number;
  }
  if (typeof proj === 'string') {
    const match = proj.match(/\/project\/(\d+)/i);
    if (match) return parseInt(match[1], 10);
  }
  return 0;
}

// ── App component ──────────────────────────────────────────────────────

export default function App({ rallyContext, data }: AppProps) {
  // ── Settings ───────────────────────────────────────────────────────
  const { settings, updateSetting, updateSettings } = useWidgetSettings<CycleTimeSettings>(
    rallyContext,
    SETTINGS_DEFAULTS,
  );

  // ── Data (inlined hook) ────────────────────────────────────────────
  const [cycleTimeData, setCycleTimeData] = useState<CycleTimeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  const oid = projectOID(rallyContext);
  const settingsKey = JSON.stringify(settings);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    data
      .fetchCycleTimeData(settings, oid)
      .then((result) => {
        if (!cancelled) {
          setCycleTimeData(result);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load cycle time data');
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, settingsKey, oid, tick]);

  // ── Chart data construction ────────────────────────────────────────
  const chartData: ChartData | undefined = cycleTimeData
    ? buildChartData(cycleTimeData)
    : undefined;

  const chartOptions = buildChartOptions(
    cycleTimeData?.granularity ?? 'days',
    cycleTimeData?.subtitle ?? '',
  );

  // ── EditMode render ────────────────────────────────────────────────
  if (rallyContext.isEditMode) {
    return (
      <EditModePanel
        appName="Cycle Time Chart"
        version="0.1.0"
        appSlug="cycle-time-chart"
        settings={settings as unknown as Record<string, unknown>}
        onSave={(dirty: Partial<CycleTimeSettings>) => updateSettings(dirty)}
        onClose={() => { /* Rally controls EditMode exit */ }}
      >
        <SettingRow label="Artifact Type" settingKey="artifactType">
          <select
            value={settings.artifactType}
            onChange={(e) => updateSetting('artifactType', e.target.value as CycleTimeSettings['artifactType'])}
            style={selectStyle}
          >
            {ARTIFACT_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </SettingRow>

        <SettingRow label="States (comma-separated)" settingKey="states">
          <input
            type="text"
            value={settings.states}
            onChange={(e) => updateSetting('states', e.target.value)}
            placeholder='e.g. In-Progress,Completed'
            style={inputStyle}
          />
        </SettingRow>

        <SettingRow label="Completed State" settingKey="completedState">
          <input
            type="text"
            value={settings.completedState}
            onChange={(e) => updateSetting('completedState', e.target.value)}
            placeholder='e.g. Accepted'
            style={inputStyle}
          />
        </SettingRow>

        <SettingRow label="Number of Intervals" settingKey="intervalNumber">
          <input
            type="number"
            min={1}
            max={52}
            value={settings.intervalNumber}
            onChange={(e) => updateSetting('intervalNumber', parseInt(e.target.value, 10) || 4)}
            style={{ ...inputStyle, width: '80px' }}
          />
        </SettingRow>

        <SettingRow label="Interval Type" settingKey="intervalType">
          <select
            value={settings.intervalType}
            onChange={(e) => updateSetting('intervalType', e.target.value as CycleTimeSettings['intervalType'])}
            style={selectStyle}
          >
            {INTERVAL_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </SettingRow>

        <SettingRow label="Granularity" settingKey="granularity">
          <select
            value={settings.granularity}
            onChange={(e) => updateSetting('granularity', e.target.value as CycleTimeSettings['granularity'])}
            style={selectStyle}
          >
            {GRANULARITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </SettingRow>
      </EditModePanel>
    );
  }

  // ── Normal view ────────────────────────────────────────────────────
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        fontFamily: 'var(--ca-font-family)',
        backgroundColor: 'var(--ca-surface-page)',
        color: 'var(--ca-text-primary)',
        overflow: 'hidden',
      }}
    >
      <AppHeader
        title="Cycle Time Chart"
        help={{
          content: (
            <>
              <p>
                The Cycle Time Chart is a scatter plot showing how long artifacts took to move
                through their tracked states. Each dot is one artifact: the x-axis is the
                completion date, and the y-axis is the cycle time in the selected granularity.
              </p>
              <p>
                Points are color-coded by interval period. Use Edit Mode to change the artifact
                type, tracked states, completed state, number of intervals, interval type, and
                granularity.
              </p>
            </>
          ),
        }}
      >
        <button
          onClick={refresh}
          disabled={loading}
          aria-label="Refresh chart data"
          title="Refresh"
          style={{
            padding: '4px 10px',
            fontSize: 'var(--ca-font-size-sm)',
            color: 'var(--ca-text-primary)',
            backgroundColor: 'var(--ca-surface-raised)',
            border: '1px solid var(--ca-border-default)',
            borderRadius: 'var(--ca-radius-xs)',
            cursor: loading ? 'default' : 'pointer',
            opacity: loading ? 0.6 : 1,
          }}
        >
          Refresh
        </button>
      </AppHeader>

      {error && (
        <div
          role="alert"
          style={{
            margin: 'var(--ca-space-2)',
            padding: 'var(--ca-space-2)',
            backgroundColor: 'var(--ca-status-red-bg)',
            color: 'var(--ca-status-red)',
            borderRadius: 'var(--ca-radius-sm)',
            fontSize: 'var(--ca-font-size-sm)',
          }}
        >
          Error loading cycle time data: {error}
        </div>
      )}

      {cycleTimeData?.subtitle && !loading && (
        <div
          style={{
            padding: '4px 12px',
            fontSize: 'var(--ca-font-size-xs)',
            color: 'var(--ca-text-secondary)',
            borderBottom: '1px solid var(--ca-border-default)',
          }}
        >
          {cycleTimeData.subtitle}
        </div>
      )}

      <div style={{ flex: 1, padding: 'var(--ca-space-2)', overflow: 'hidden' }}>
        <RallyChart
          type="scatter"
          data={chartData}
          loading={loading}
          error={error ?? null}
          options={chartOptions}
          height={480}
          emptyMessage="No completed artifacts found for the selected time range and settings."
        />
      </div>
    </div>
  );
}

// ── Chart construction helpers ─────────────────────────────────────────

function buildChartData(cycleTimeData: CycleTimeData): ChartData {
  const datasets = cycleTimeData.intervalSeries
    .filter((s) => s.points.length > 0)
    .map((series, idx) => {
      const color = INTERVAL_COLORS[idx % INTERVAL_COLORS.length];
      return {
        label: series.name,
        data: series.points.map((p) => ({
          x: p.completedAt,
          y: p.cycleTime,
          // Extra fields for tooltip callbacks
          formattedID: p.formattedID,
          name: p.name,
        })),
        backgroundColor: color + 'CC', // 80% opacity
        borderColor: color,
        pointRadius: 6,
        pointHoverRadius: 8,
      };
    });

  return { datasets };
}

function buildChartOptions(granularity: string, subtitle: string): ChartOptions {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: !!subtitle,
        text: subtitle,
        font: { size: 12 },
        color: 'var(--ca-text-secondary, #666)',
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const raw = ctx.raw as { x: number; y: number; formattedID?: string; name?: string };
            const date = new Date(raw.x).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              timeZone: 'UTC',
            });
            const fid = raw.formattedID ? `${raw.formattedID}: ` : '';
            const name = raw.name ?? '';
            return `${fid}${name} — ${raw.y} ${granularity} (${date})`;
          },
        },
      },
      legend: {
        display: true,
        position: 'bottom' as const,
      },
    },
    scales: {
      x: {
        type: 'linear' as const,
        ticks: {
          callback: (value) => {
            const d = new Date(value as number);
            return `${(d.getUTCMonth() + 1).toString().padStart(2, '0')}/${d.getUTCDate().toString().padStart(2, '0')}`;
          },
        },
        title: {
          display: true,
          text: 'Completion Date',
        },
      },
      y: {
        type: 'linear' as const,
        title: {
          display: true,
          text: granularity.charAt(0).toUpperCase() + granularity.slice(1),
        },
        min: 0,
        ticks: {
          precision: 1,
        },
      },
    },
  };
}

// ── Inline styles ──────────────────────────────────────────────────────

const selectStyle: React.CSSProperties = {
  padding: '4px 8px',
  fontSize: 'var(--ca-font-size-sm)',
  color: 'var(--ca-text-primary)',
  backgroundColor: 'var(--ca-surface-raised)',
  border: '1px solid var(--ca-border-default)',
  borderRadius: 'var(--ca-radius-xs)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '4px 8px',
  fontSize: 'var(--ca-font-size-sm)',
  color: 'var(--ca-text-primary)',
  backgroundColor: 'var(--ca-surface-raised)',
  border: '1px solid var(--ca-border-default)',
  borderRadius: 'var(--ca-radius-xs)',
};
