# Release notes

## 0.1.0 preview

This first version lets an application author save a dashboard as JSON and mount it on an Effect UI page. A shared query supplies data for metric totals, an inspectable SVG time series, station or category bars, donut shares, heatmaps, histograms, scatter plots, stacked columns and bounded tables.

- Charts reveal on first visibility with reduced-motion support. An explicit replay preserves the data and filters.
- Live charts retain unchanged marks, labels and styles across updates. The benchmark includes repeated before-and-after runs for live readings and station changes.
- Live sources support cancellable polling and frame-coalesced result windows. Custom renderers receive bounded data and can participate in dashboard drill-down.
- Declare style tokens once with `defineTheme` and override them per panel. The demo includes four selectable themes and an in-page style guide.
- Traverse demonstrates map and period filters, pointer and keyboard chart inspection, a field log and an exportable dashboard definition. The standalone HTML runs offline.
- Runtime decoding and resource limits cover stored definitions, query rows and plotted points. The authoring API checks field types in TypeScript.
- The three-panel jsdom benchmark timed the dashboard element, React, Preact and D3. The 12-panel standalone Traverse replay in headless Chrome also timed OpenUI. Chrome recorded paint events across the replay, without per-renderer attribution. Mobile-device timing remains unmeasured. [Runtime measurements](benchmarks/REPORT.md) · [Layout sizes](benchmarks/formats/RESULTS.md)

The recorded release preparation passed the core tests and mounted Traverse in the pinned Effect UI host in jsdom, exercising its query, filters and live updates. This was a functional check. The renderer timings above exclude the host. [Host smoke test](examples/run-health/smoke.mjs) · [Interaction assertions](examples/run-health/verify.mjs)

For the previously packaged candidate, all three release checksums verified. With networking disabled, the first and last chart readings matched the Saddle seven-day field log using both a mouse and emulated touch. [Offline smoke test](tests/release-browser.cjs) · [Reproduction steps](docs/releasing.md)

[Installation](docs/quickstart.md) · [Preparing a GitHub release](docs/releasing.md) · [Measurements](benchmarks/REPORT.md)
