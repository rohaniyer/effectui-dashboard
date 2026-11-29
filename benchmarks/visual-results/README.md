# Dashboard benchmark figures

All axes start at zero. Timing figures show a median and nearest-rank p95. The archived three-panel harness uses nearest rank for its median too. Each panel has its own labeled scale. The six live pairs remain separate because bursts from the same process share runtime conditions.

| Figure | Samples and source |
|---|---|
| [Live pairs](live-pairs.png) | Six alternating release/candidate process pairs in [the live comparison](../results-live-comparison.json). Each point is a process median. Mutation counts repeat in every pair. |
| [Chrome renderers](chrome-renderers.png) | One traced five-renderer run in [Chrome](../results-traverse-chrome.json). Fixed renderer order limits inference. Headless display-link failure affected frame cadence. Paint events cover the entire replay. |
| [Three panels](three-panel.png) | Pooled process samples from [jsdom](../results-jsdom.json). OpenUI was unavailable for this run. Every renderer pays shared projection cost. |
| [React dashboard grid](react-dashboard-grid.png) | Two fresh untraced browsers in opposite order. [Raw samples](grid-results.json) and [adapter](grid-workload.mjs). React Grid Layout arranges the same twelve widgets as the React control in a fixed three-column grid. Geometry of the outer layout differs. The existing Traverse harness verifies all panel contents, chart marks and inspected readings. This measures the configured grid during data refresh and inspection. Drag, resize, responsive breakpoints and stock dashboard suites remain unmeasured. |
| [Apache ECharts SVG line](echarts-line.png) | Four fresh untraced browsers in alternating order. [Raw samples](line-results.json) and [workload](line-workload.mjs). Both receive the same 25 precomputed projections, each sampled from 10,000 rows. The dashboard element consumes its path directly, while ECharts receives point pairs through setOption. Both write SVG. Each update checks path length and 17 positions within one SVG unit. The element includes its built-in inspector; interactions are idle. This isolates update cost for this integration and excludes data preparation, layout and presentation latency. Timer quantization limits small differences. |

The charting package and grid benchmarks are separate experiments. Use the same-run control in each. The five-renderer Chrome run, the live jsdom release comparison and the single-line test have different timing boundaries.

## Reproduce

From the workspace root with the built dashboard package and Traverse browser frame present, use an isolated npm prefix for the optional comparator dependencies. The runners use local Chrome. Set CHROME_BIN to override the macOS default.

```sh
deps=$(mktemp -d)
npm install --prefix "$deps" --save-exact echarts@5.6.0 esbuild@0.25.12 puppeteer-core@25.19.0 react@19.1.1 react-dom@19.1.1 react-grid-layout@1.5.4
NODE_PATH="$deps/node_modules" node benchmarks/visual-results/run-grid.cjs
NODE_PATH="$deps/node_modules" node benchmarks/visual-results/run-line.cjs
python3 benchmarks/visual-results/plot.py
```

The Python renderer uses Matplotlib, NumPy and Pillow, cross-checks archived summaries and sample counts, and verifies the PNGs. The original workload reproduction steps and limitations are in the [benchmark report](../REPORT.md).

The archived samples retain their original tool versions. The reproduction commands use the security-updated build and browser tooling; new timings constitute a separate run.
