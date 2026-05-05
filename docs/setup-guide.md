# Setup Guide — Cycle Time Chart

End-to-end setup for the Cycle Time Chart widget — auth, dev harness, and deploy.

## Prerequisites

- Node 18+ and npm
- A Rally workspace and project you can access
- A Rally API key (instructions below)

## 1. Generate a Rally API key

1. Sign in to Rally.
2. Open the API key page: **<https://rally1.rallydev.com/#/api_key>** (or click your avatar → API Keys).
3. Click **Create**, give the key a name (e.g. `widget-dev`), pick the workspaces it can access, and copy the full key. It starts with `_` and is ~43 chars long.
4. Treat it like a password — don't paste it into anything that gets committed.

## 2. Configure auth (pick one)

The Vite dev server proxies `/slm/*` (WSAPI) and `/analytics/*` (LBAPI) to
Rally. It needs a server URL and an API key.

### Option A — `auth.json` (per-widget, gitignored)

Create `auth.json` in the widget folder:

```json
{
  "server": "https://rally1.rallydev.com",
  "apiKey": "_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
}
```

`auth.json` is in the root `.gitignore` so it never gets committed.

### Option B — environment variables

```bash
export RALLY_SERVER=https://rally1.rallydev.com
export RALLY_API_KEY=_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Or drop a `.env.local` in the widget folder (Vite picks it up).

> Restart `npm run dev` after changing credentials. Vite reads them at startup.

## 3. Run the dev server

```bash
# From the monorepo root:
npm install

cd examples/cycle-time-chart
npm run dev
# → http://localhost:5175 (mock data — no Rally needed)
# → http://localhost:5175/?live=true (live Rally data)
```

The widget loads with 4 weeks of mock cycle time data by default.
All chart interactions work locally: tooltips, legend toggles, zoom.

### Dev harness features

The DevHarness (auto-activated on localhost) adds a thin toolbar:

- **Project picker** — scope live data to a specific project
- **Gear button** — toggle Edit Mode to exercise the settings panel

## 4. Understanding the data

The Cycle Time Chart fetches data in two passes via the Lookback API:

1. **Completion pass** — finds artifacts that transitioned to the completed
   state (e.g. `Accepted`) during each interval window.
2. **State history pass** — for each completed artifact, fetches all snapshots
   where the artifact was in one of the tracked states (e.g. `In-Progress`,
   `Completed`) and sums the durations.

This matches the behavior of the original ExtJS `CycleTimeChart` app, which
used `Rally.data.lookback.SnapshotStore` with Lumenize's `TimeInStateCalculator`.

The main simplification in this port: the legacy app used Lumenize to handle
work-hour calendars (9–5 business hours) for computing elapsed time. This port
uses calendar time only. For business-hour cycle time, replace `computeCycleTime`
in `src/data-provider.ts` with a proper working-hours calculator.

### Lookback API requirements

The Lookback API must be enabled on your Rally subscription. Enterprise plans
include it. If your project doesn't have it, the live data fetch will return
an HTTP error — the widget shows the error in the header bar.

## 5. Settings

Open Edit Mode (gear button in the harness, or edit the Custom View in Rally)
to configure:

| Setting | Default | Notes |
|---|---|---|
| Artifact Type | Story | Story, Defect, Task, or Feature |
| States | `In-Progress,Completed` | Comma-separated; these are counted toward cycle time |
| Completed State | `Accepted` | Transition to this state marks completion |
| Number of Intervals | 4 | How many periods to look back |
| Interval Type | week | day, week, month, or year |
| Granularity | day | Report in days or hours |
| Show Percentile Lines | on | 50th / 75th / 99th reference lines |
| Show Std Deviation Band | off | +/- 1 standard-deviation band |

## 6. Build and deploy

```bash
# Mock build (demo / UAT — no Rally needed)
npm run build:mock

# Live build (deploy to Rally custom view)
npm run build
```

Output: `dist/app.js`

Deploy to Rally:

```bash
npx widget-ai deploy
```

Requires `auth.json` in the widget folder. The deploy CLI creates or updates
the Custom HTML Widget in Rally and prints the URL when done.

## 7. Iterate

| Task | Command |
|---|---|
| Edit the chart | `src/App.tsx` — Vite HMR on save |
| Add a new state field | Edit `ARTIFACT_TYPE_OPTIONS` in `src/types.ts` |
| Change mock data | Edit `src/mock-data.ts` |
| Run typecheck | `npm run typecheck` |

---

## Reference

- [README](../README.md) — feature summary and what changed vs legacy
- [DATA-PROVIDER-PATTERN.md](../../../.claude/DATA-PROVIDER-PATTERN.md) — how data providers work in this project
