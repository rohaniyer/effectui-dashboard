# Release notes

## 0.1.0 preview

This first version lets an application author save a dashboard as JSON and mount it on an Effect UI page. A shared query supplies data for metric totals, an inspectable SVG time series, station or category bars, donut shares, heatmaps, histograms, scatter plots, stacked columns and bounded tables.

- Charts reveal on first visibility with reduced-motion support. An explicit replay preserves the data and filters.
- Live charts retain unchanged marks, labels and styles across updates. The benchmark includes repeated before-and-after runs for live readings and station changes.
- Live sources support cancellable polling and frame-coalesced result windows. Custom renderers receive bounded data and can participate in dashboard drill-down.
- Declare style tokens once with `defineTheme` and override them per panel. The demo includes four selectable themes and an in-page style guide.
- Traverse demonstrates map and period filters, pointer and keyboard chart inspection, a field log and an exportable dashboard definition. The standalone HTML runs offline.
- Runtime decoding and resource limits cover stored definitions, query rows and plotted points. The authoring API checks field types in TypeScript.
- Two benchmark suites cover DOM updates and the size of equivalent layout definitions. The recorded runtime comparison includes React, Preact and D3.

The release candidate's core, standalone interactions and format equivalence have been exercised locally. The pinned Effect UI host and OpenUI runtime dependency require a connected checkout for integration verification and the OpenUI timing row. Browser paint and mobile device timing have not been measured.

[Installation](docs/quickstart.md) · [Preparing a GitHub release](docs/releasing.md) · [Measurements](benchmarks/REPORT.md)
