# Effect UI Dashboard

![Effect UI Dashboard with a topographic survey map](docs/assets/cover.png)

Build dashboards on an Effect UI page with a TypeScript definition and an application-owned query. A definition binds fields to metric cards, line charts, bars, donuts, heatmaps, histograms, scatter plots, stacked columns, tables and registered custom charts. Save it as JSON and render it against fresh data. The dashboard runs in the browser and needs no account, API key or subscription.

**[Try the Traverse demo](examples/run-health/preview.html)** · [Quickstart](docs/quickstart.md) · [Authoring guide](docs/authoring.md) · [Style guide](docs/style-guide.md) · [Live data and custom charts](docs/live-and-custom.md) · [Effect UI integration](docs/effect-ui.md) · [Benchmarks](benchmarks/REPORT.md)

## Explore Traverse

Download the repository and open `examples/run-health/preview.html` in your browser. On GitHub, the link above opens the file viewer. Use **Download raw file** to get the standalone HTML.

Select **Saddle** on the terrain map. Hover or tap **Sampling activity** to inspect the date and exact sample count. With a keyboard, tab to the chart and use the arrow keys. Switch from 14 to 28 days and compare the plot with the daily field log. Under **Charts**, explore the distribution of daily counts, compare distance with samples, and inspect each day's material mix.

Switch between **Field journal**, **Coastal atlas**, **Night watch**, and **Press proof** while the page is live. The replay arrow beside the theme menu replays chart entrances as you scroll. **Style guide & JSON** shows the tokens, the sampling line’s local accent override and the 12-panel definition.

Click **Start live** to receive simulated station counts. Click a station bar to filter every panel, including the application-defined **Samples per kilometre** chart. The standalone file simulates packets locally. Vite serves them from a real HTTP endpoint in development.

The preview bundles its data, JavaScript, styles and terrain image into one file. The [full Effect UI example](examples/run-health/src/main.ts) uses the same data, chart element and presentation with a typed query service.

## Author a dashboard

```ts
import { defineDashboard, prepareDashboard } from "effect-ui-dashboard"

const activity = defineDashboard({
  version: 1,
  title: "Station activity",
  source: "surveyDays",
  fields: { date: "text", samples: "number" },
  panels: [
    { kind: "metric", title: "Samples collected", sum: "samples" },
    { kind: "line", title: "Daily samples", x: "date", y: "samples" },
    { kind: "table", title: "Field log", columns: ["date", "samples"], limit: 28 },
  ],
})

const frame = prepareDashboard(activity, [
  { date: "Nov 27", samples: 64 },
  { date: "Nov 28", samples: 59 },
])
```

Register the element in the browser entry point. Inside your Effect UI view, return `DashboardView(h, frame)`. The package type-checks authored field references and validates stored definitions and incoming rows at runtime. [Mount the view and connect a query](docs/effect-ui.md)

## Run the Effect UI application

Use Node 22 or later and pnpm 10.26.0. The workspace pins the Effect runtime and an upstream Effect UI snapshot.

```sh
pnpm install
pnpm dev
```

Open the local address printed by Vite. To use the dashboard in another workspace package, add `"effect-ui-dashboard": "workspace:*"`. For another repository, install the package tarball alongside the two peers. [Installation and compatibility](docs/quickstart.md)

## Measurements

| Question | Evidence |
| --- | --- |
| How much work does a 10,000-row refresh take? | [DOM commit timings for this package, React, Preact and D3](benchmarks/REPORT.md) |
| How compact are our dashboard definitions compared with OpenUI Lang? | [Seven dashboard layouts across five formats](benchmarks/formats/RESULTS.md) |
| How do I rerun the tests or package a release? | [Release guide](docs/releasing.md) |

[Benchmark charts and raw results](benchmarks/visual-results/README.md) include OpenUI, React, Preact, D3, React Grid Layout, and Apache ECharts. Run `pnpm smoke` to check the pinned Effect UI host.

Reproduce the independent validated-window and heatmap-tail experiments with `pnpm scorecard`. Review their paired measurements, safety checks and ship/drop decisions in the [local scorecard](benchmarks/scorecard/results/README.md). [Requirements and methodology](benchmarks/scorecard/README.md)
# Effect UI Dashboard

![Effect UI Dashboard with a topographic survey map](docs/assets/cover.png)

Build dashboards on an Effect UI page with a TypeScript definition and an application-owned query. A definition binds fields to metric cards, line charts, bars, donuts, heatmaps, histograms, scatter plots, stacked columns, tables and registered custom charts. Save it as JSON and render it against fresh data. The dashboard runs in the browser and needs no account, API key or subscription.

**[Try the Traverse demo](examples/run-health/preview.html)** · [Quickstart](docs/quickstart.md) · [Authoring guide](docs/authoring.md) · [Style guide](docs/style-guide.md) · [Live data and custom charts](docs/live-and-custom.md) · [Effect UI integration](docs/effect-ui.md) · [Benchmarks](benchmarks/REPORT.md)

## Explore Traverse

Download the repository and open `examples/run-health/preview.html` in your browser. On GitHub, the link above opens the file viewer. Use **Download raw file** to get the standalone HTML.

Select **Saddle** on the terrain map. Hover or tap **Sampling activity** to inspect the date and exact sample count. With a keyboard, tab to the chart and use the arrow keys. Switch from 14 to 28 days and compare the plot with the daily field log. Under **Charts**, explore the distribution of daily counts, compare distance with samples, and inspect each day's material mix.

Switch between **Field journal**, **Coastal atlas**, **Night watch**, and **Press proof** while the page is live. The replay arrow beside the theme menu replays chart entrances as you scroll. **Style guide & JSON** shows the tokens, the sampling line’s local accent override and the 12-panel definition.

Click **Start live** to receive simulated station counts. Click a station bar to filter every panel, including the application-defined **Samples per kilometre** chart. The standalone file simulates packets locally. Vite serves them from a real HTTP endpoint in development.

The preview bundles its data, JavaScript, styles and terrain image into one file. The [full Effect UI example](examples/run-health/src/main.ts) uses the same data, chart element and presentation with a typed query service.

## Author a dashboard

```ts
import { defineDashboard, prepareDashboard } from "effect-ui-dashboard"

const activity = defineDashboard({
  version: 1,
  title: "Station activity",
  source: "surveyDays",
  fields: { date: "text", samples: "number" },
  panels: [
    { kind: "metric", title: "Samples collected", sum: "samples" },
    { kind: "line", title: "Daily samples", x: "date", y: "samples" },
    { kind: "table", title: "Field log", columns: ["date", "samples"], limit: 28 },
  ],
})

const frame = prepareDashboard(activity, [
  { date: "Nov 27", samples: 64 },
  { date: "Nov 28", samples: 59 },
])
```

Register the element in the browser entry point. Inside your Effect UI view, return `DashboardView(h, frame)`. The package type-checks authored field references and validates stored definitions and incoming rows at runtime. [Mount the view and connect a query](docs/effect-ui.md)

## Run the Effect UI application

Use Node 22 or later and pnpm 10.26.0. The workspace pins the Effect runtime and an upstream Effect UI snapshot.

```sh
pnpm install
pnpm dev
```

Open the local address printed by Vite. To use the dashboard in another workspace package, add `"effect-ui-dashboard": "workspace:*"`. For another repository, install the package tarball alongside the two peers. [Installation and compatibility](docs/quickstart.md)

## Measurements

| Question | Evidence |
| --- | --- |
| How much work does a 10,000-row refresh take? | [DOM commit timings for this package, React, Preact and D3](benchmarks/REPORT.md) |
| How compact are our dashboard definitions compared with OpenUI Lang? | [Seven dashboard layouts across five formats](benchmarks/formats/RESULTS.md) |
| How do I rerun the tests or package a release? | [Release guide](docs/releasing.md) |

[Benchmark charts and raw results](benchmarks/visual-results/README.md) include OpenUI, React, Preact, D3, React Grid Layout, and Apache ECharts. Run `pnpm smoke` to check the pinned Effect UI host.

Reproduce the independent validated-window and heatmap-tail experiments with `pnpm scorecard`. Review their paired measurements, safety checks and ship/drop decisions in the [local scorecard](benchmarks/scorecard/results/README.md). [Requirements and methodology](benchmarks/scorecard/README.md)

Headless Chrome timed five standalone renderers, including OpenUI, on Traverse’s 12-panel live-update and hover workload. The three-panel jsdom run timed four renderers and has no OpenUI result. [Benchmark workloads and results](benchmarks/REPORT.md)

During release preparation, a separate jsdom smoke test mounted Traverse in the pinned Effect UI host and exercised filters and live readings. Host performance remains unmeasured. [Host smoke test](examples/run-health/smoke.mjs) · [Release notes](CHANGELOG.md)
