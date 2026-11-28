# Dashboard performance

The workload renders a sum over 10,000 rows, a sampled SVG trend, and the first 25 rows of a three-column table. A refresh changes the metrics for all 10,000 input rows. A filter then narrows the source to its first 1,000 refreshed rows, retaining the first table page and changing the sum, chart and row count.

Layout token counts and transfer sizes are in the [definition benchmark](formats/RESULTS.md).

## Data preparation through DOM commit

Times are milliseconds, expressed as median / p95. Each cell contains 144 measurements over three fresh Node processes. Each process discarded eight warmup rounds and recorded 48 rounds. The harness rotates renderer order, uses identical fixtures and synchronous commits where available, and checks the metric, SVG geometry and label, headings, table contents and total after every update. The timer includes validation, projection, rendering and observation of the new metric. Verification and unmount run outside the timer.

| Renderer | Mount, 10,000 rows | Refresh, 10,000 rows | Filter to 1,000 rows |
|---|---:|---:|---:|
| Package dashboard element | 1.241 / 1.853 | 0.617 / 1.224 | 0.115 / 0.177 |
| React 19.1.1 | 1.302 / 2.021 | 0.676 / 1.261 | 0.152 / 0.601 |
| Preact 10.27.1 | 1.141 / 1.774 | 0.662 / 1.204 | 0.140 / 0.177 |
| D3 Selection 3.0.0 | 1.813 / 2.408 | 1.404 / 2.046 | 0.878 / 1.154 |
| OpenUI React renderer 1.1.1 | Unmeasured | Unmeasured | Unmeasured |

Node 22.19.0, jsdom 20.0.3, Darwin arm64, Apple M3 Pro. The timings measure DOM commits in a simulation. They exclude browser layout and paint, the Effect UI host and query runtime, network I/O, model generation, and bundle startup. Every adapter pays the same projection cost, including the sampled chart readings. Only the package element installs a point inspector. The harness measures commits with the inspector idle. The comparison measures renderer differences for these particular widget implementations. Across processes the refresh medians ranged from 0.556–0.637 ms for the package, 0.576–0.676 ms for Preact and 0.593–0.707 ms for React. Each timed operation calls the same rebuilt `prepareDashboard`, so a faster projection benefits all adapters. These totals cannot isolate a renderer-only speedup. Preact mounted fastest in this run. [Raw timings](results-jsdom.json)

## OpenUI comparison

The OpenUI adapter uses the actual `@openuidev/react-lang` parser and React renderer, a fixed dashboard program, and a custom widget library. Live data reaches the widgets through the same prepared frame as the other adapters. It keeps the program stable across refreshes. A connected run measures the open-source renderer's overhead for these widgets. OpenUI Cloud's interpreter and stock dashboard widget library are outside this workload. The OpenUI package was absent in the recorded environment, so there is no OpenUI latency result. [OpenUI renderer](https://www.openui.com/docs/openui-lang/renderer) · [OpenUI live dashboards](https://www.openui.com/docs/dashboards/how-it-works)

For the three-panel runtime fixture, we also measured the layout payload. The same saved definition, including its version, title, source, field types and all three panel bindings, occupies **324 bytes as minified dashboard JSON** and **205 bytes as OpenUI Lang**. Gzip level 9 yields **204 and 164 bytes** respectively. These are layout transfer sizes. The payload excludes data, the widget implementation, and the renderer. Both formats fit comfortably in a kilobyte for this case. [Fixture](fixture.mjs) · [OpenUI program](openui-program.mjs)

## Live Traverse dashboard

The 12-panel preview consumes 32 readings per burst in the 14-day view. Both builds committed the newest window exactly once on every burst. The harness checked the aggregate against the input readings or filtered table and confirmed the custom yield panel rendered. For each workload, both builds produced the same digest across all six pairs for two additional states covering projected frames, panel text, chart geometry and accessible mark attributes.

| Workload | Release median / p95 (ms) | Candidate median / p95 (ms) | Release → candidate subtree mutations |
|---|---:|---:|---:|
| Live readings | 1.962 / 2.585 | 1.919 / 2.384 | 155 → 147 |
| Live plus station change | 2.519 / 3.110 | 2.337 / 2.932 | 347 → 340 |

Each build contributed 600 timed bursts per workload in six fresh processes, with eight warmups per process. Release and candidate alternated first position. The filter workload alternated Saddle and All stations. The mutation counts on the untimed diagnostic burst repeated in every pair. Both workloads used the same Node, jsdom and hardware as the three-panel run. Timings include dispatch, projection, DOM updates and decorations through commit. Browser layout and paint are outside the measurement.

Live-only process medians ranged from 1.764–2.081 ms for the release and 1.757–2.031 ms for the candidate. The candidate had the lower median in four of six pairs. With station changes the ranges were 2.284–2.587 and 2.197–2.565 ms, with a lower candidate median in five pairs. The pooled improvements were 0.043 and 0.182 ms respectively. [Individual bursts, process summaries, parity digests and preview SHA-256 hashes](results-live-comparison.json)

Reproduce from the workspace root with dependencies installed. The archived baseline is the saved v0.1.0 demo from before release preparation.

```sh
pnpm demo:build
node benchmarks/trials.mjs --allow-missing-openui --save
gzip -dc benchmarks/traverse-v0.1.0-baseline.html.gz > /tmp/traverse-v0.1.0-baseline.html
node benchmarks/compare-live.mjs /tmp/traverse-v0.1.0-baseline.html examples/run-health/preview.html
shasum -a 256 -c benchmarks/candidate-core.sha256
```

## Developer experience and safety

| Approach in this benchmark | What an author supplies | Where shape and cost are checked |
|---|---|---|
| Package | Typed source fields, three panel bindings, and one Effect query | Compile-time field and numeric checks, runtime decoding, hard row and rendering limits |
| OpenUI | Widget schemas, library, a program, and bindings for live data | Component contracts describe allowed props. The application's widgets and sources establish resource limits. |
| React / Preact | View code, update path and query integration | The author owns input validation and rendering limits. Both adapters reuse the package's checked projection here. |
| D3 | Data joins, SVG and table creation, and update code | The author owns joins and bounds. The measured adapter uses keyed panel joins and index-bound table cells. |

The checkout includes a production browser benchmark. It times work through the DOM commit. User-perceived paint latency and scrolling performance would require separate browser traces.

```sh
pnpm install
pnpm bench
pnpm bench:browser
node benchmarks/payload.mjs
```

Open `benchmarks/browser-dist/index.html` after building it, run the benchmark, and save the JSON for that browser. The default commands require all comparator packages. To reproduce the recorded four-adapter subset, use `node benchmarks/trials.mjs --allow-missing-openui --save` after building the core. A missing package, a failed commit, or an output mismatch in the default run fails the comparison.

### Traverse browser replay

Build the core and run `node benchmarks/build-browser.mjs` (or add `--allow-missing-openui` for the four-adapter build). Open `benchmarks/browser-dist/traverse.html`, enable the browser's reduced-motion preference, and click **Run Traverse**. The replay runs in a 1280 × 900 frame and offers a JSON download after all renderers pass.

Each renderer starts with the demo's 14-day window. Each burst sends 32 deterministic demo packets through the shared feed and flushes once, alternating all stations and Saddle. Each commit is followed by pointer events on Basecamp, Saddle, Lookout, then a chart exit. Each transition gets a separate animation frame. Six warmup bursts precede 36 measured bursts per renderer. The report includes raw samples for projection through DOM commit, synchronous hover dispatch, and the animation-frame interval spanning each operation. Browser paint events require a separate trace.

Checks run after the ending frame callback. The harness compares all 12 rendered panels with a separate projection of the expected final packet, including mark geometry, labels, and table cells. It also checks the visible reading after each hover and the restored total on exit. These inputs exercise the standalone renderers with a shared dataset and stylesheet. The demo toolbar, polling delay, and full Effect UI host are outside the measured workload.

React and Preact render the same panel tree. D3 reconciles that tree with keyed selection joins. Their hover handlers rebuild the view with the newly inspected mark. The dashboard element updates its existing chart nodes through its native inspection handler. Renderer comparisons include these adapter implementation choices.

### Installed Chrome results · 2026-11-28

Headless Chrome 158.0.8127.88 ran the five-renderer bundle on an Apple M3 Pro, macOS 14.5 arm64, at device pixel ratio 1. The table gives median / p95 in milliseconds from one traced run in the order shown. Per renderer, 36 measured bursts supplied the commit samples and 144 pointer transitions supplied the dispatch samples. Including warmup and mount, each renderer passed the 12-panel checks at 43 commits and all 168 inspected-reading checks. [Raw samples, build hash and extracted Paint events](./results-traverse-chrome.json)

| Renderer | Burst through DOM commit | Hover dispatch | Burst frame interval | Hover frame interval |
|---|---:|---:|---:|---:|
| Dashboard element | 1.00 / 2.20 | 0.10 / 0.30 | 33.3 / 33.4 | 33.3 / 33.4 |
| React | 1.65 / 2.20 | 0.50 / 0.80 | 33.3 / 33.4 | 33.3 / 33.4 |
| Preact | 1.40 / 2.30 | 0.30 / 0.50 | 33.3 / 33.4 | 33.3 / 33.4 |
| D3 | 2.75 / 4.00 | 1.40 / 2.30 | 33.4 / 33.4 | 33.3 / 33.4 |
| OpenUI | 1.95 / 3.20 | 0.70 / 1.30 | 33.3 / 33.4 | 33.3 / 33.4 |

Commit time covers pushing the packets, preparing the final window, and writing its DOM. Dispatch time covers the synchronous pointer handlers. The two frame columns measure the interval between consecutive animation-frame callback timestamps around each operation. Chrome logged a macOS display-link creation failure (CVReturn -6670) in headless mode. The roughly 33 ms cadence describes this session. Physical screen presentation latency was unavailable.

Chrome's external DevTools timeline trace yielded 2,113 complete `Paint` events across the replay, including setup and warmups. Individual event durations had a median of 0.618 ms and p95 of 0.999 ms. The raw file stores each event's timestamp and duration in microseconds with its process and thread IDs. Several paint records can occur within one frame. The trace has no operation markers for attributing paint costs to individual bursts or renderers. The full Effect UI host remains unmeasured because this fixture mounts the standalone element.

To repeat from the workspace root with Node 22 and the declared workspace dependencies installed:

```sh
pnpm build:core
node benchmarks/build-browser.mjs
node benchmarks/record-traverse.mjs
```

The recorder defaults to the macOS Google Chrome installation. Set `CHROME_BIN` to another installed Chrome executable if needed. It launches a temporary profile, opens the local replay with reduced motion, records via the DevTools pipe, and overwrites `benchmarks/results-traverse-chrome.json` after the correctness checks and trace collection finish. The nested replay report describes the page's own measurement capabilities. The sibling `trace.paints` array contains the external measurement.

## Benchmark figures

[Standalone charts, raw samples, and reproduction steps](visual-results/README.md) cover the archived comparisons and additional Chrome runs with React Grid Layout and Apache ECharts.
