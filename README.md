# Effect UI Dashboard

Build live dashboards for Effect UI from a typed definition and your own data query.

```js
import { defineDashboard, prepareDashboard } from "effect-ui-dashboard"

const survey = defineDashboard({
  version: 1,
  title: "Station activity",
  source: "surveyDays",
  fields: { samples: "number" },
  panels: [{ kind: "metric", title: "Samples collected", sum: "samples" }],
})

const frame = prepareDashboard(survey, [{ samples: 64 }, { samples: 59 }])
console.log(frame.panels[0].value) // 123
```

![Median burst-to-DOM-commit time in milliseconds, lower is better. Dashboard element 1.00, Preact 1.40, React 1.65, OpenUI 1.95, D3 2.75.](docs/assets/burst-commit.png)

Five standalone renderers updated the same 12-panel dashboard. Each median covers 36 bursts of 32 readings in one fixed-order, traced run of headless Chrome 158.0.8127.88 on an Apple M3 Pro. Timing includes packet handling, projection and DOM writes. Screen presentation and full Effect UI host performance were unmeasured. [Raw samples](benchmarks/results-traverse-chrome.json) · [Method and output checks](benchmarks/REPORT.md)

**[Demo](examples/run-health/preview.html)** · [Quickstart](docs/quickstart.md) · [Authoring guide](docs/authoring.md) · [Style guide](docs/style-guide.md) · [Live data and custom charts](docs/live-and-custom.md) · [Effect UI integration](docs/effect-ui.md) · [Benchmarks](benchmarks/REPORT.md)

## Mount the dashboard

Register the element in your browser entry point and return `DashboardView(h, frame)` from your Effect UI view. Definitions can be saved as JSON. The package checks authored field references at compile time and validates stored definitions and incoming rows at runtime. [Mount the view and connect a query](docs/effect-ui.md)

## Install in your application

Copy the prepared `release/v0.1.0/effect-ui-dashboard-0.1.0.tgz` into your application's package directory. From that directory, with Node 22+ and pnpm 10.26.0, run:

```sh
pnpm add --save-exact ./effect-ui-dashboard-0.1.0.tgz effect@4.1.6 '@effect/ui@https://pkg.pr.new/Effect-TS/ui/@effect/ui@c45c09b'
```

The tarball supplies the dashboard. npm supplies the Effect runtime, and pkg.pr.new supplies the separate Effect UI host at upstream commit `c45c09b`. Keep the tarball at this relative path and retain the consumer lockfile for repeat installs.

## Run the Effect UI application

Use Node 22 or later and pnpm 10.26.0. The workspace pins the Effect runtime and an upstream Effect UI snapshot.

```sh
pnpm install
pnpm dev
```

Open the local address printed by Vite. To use the dashboard in another workspace package, add `"effect-ui-dashboard": "workspace:*"`. [Installation and compatibility](docs/quickstart.md)

## Measurements

| Question | Evidence |
| --- | --- |
| How much work does a 10,000-row refresh take? | [DOM commit timings for this package, React, Preact and D3](benchmarks/REPORT.md) |
| How compact are our dashboard definitions compared with OpenUI Lang? | [Seven dashboard layouts across five formats](benchmarks/formats/RESULTS.md) |
| How do I rerun the tests or package a release? | [Release guide](docs/releasing.md) |

[Benchmark charts and raw results](benchmarks/visual-results/README.md) include OpenUI, React, Preact, D3, React Grid Layout, and Apache ECharts. Run `pnpm smoke` to check the pinned Effect UI host.

Reproduce the independent validated-window and heatmap-tail experiments with `pnpm scorecard`. Review their paired measurements, safety checks and ship/drop decisions in the [local scorecard](benchmarks/scorecard/results/README.md). [Requirements and methodology](benchmarks/scorecard/README.md)

Headless Chrome timed five standalone renderers, including OpenUI, on the demo’s 12-panel live-update and hover workload. The three-panel jsdom run timed four renderers and has no OpenUI result. [Benchmark workloads and results](benchmarks/REPORT.md)

During release preparation, a separate jsdom smoke test mounted the demo in the pinned Effect UI host and exercised filters and live readings. Host performance remains unmeasured. [Host smoke test](examples/run-health/smoke.mjs) · [Release notes](CHANGELOG.md)

[MIT License](LICENSE) · Copyright (c) 2026 Rohan Iyer. Third-party components retain their respective licenses.
