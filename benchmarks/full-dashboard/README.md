# Full-dashboard load and station-switch benchmark

Twenty seeded, randomized blocks on Apple M3 Pro, Darwin arm64, Chrome Headless Shell 158.0.8127.88. Each renderer ran once per block in a new browser process/profile at 1280 × 900, DPR 1, reduced motion. Each process supplied one load and one filter sample. No warmups or outlier trimming. Source data, scripts and styles came from local files. The display label `effectui-dashboard` denotes the standalone renderer from the `effect-ui-dashboard` package. Package versions: effect-ui-dashboard 0.1.0, Preact 10.29.8, React/React DOM 19.1.1, OpenUI React Lang 1.1.1, D3 Selection 3.0.0.

All adapters mount the 12-panel survey definition with the same projection, CSS, registered custom chart, deterministic varied inputs and last-three-row spikes. A select change scans 10,000 observations and commits 3,333 Saddle observations. The fixture checks all 12 panel outputs against their projections after each timing boundary, including headings, metrics, line geometry, marks, table cells and counts. Independent sums and final source-row labels/readings guard against stale or truncated results. The adapter and verifier include the bounded heatmap's visible-row caption for large inputs.

- **Local load** starts at document navigation time origin and ends at adapter readiness after the initial DOM write. Includes local HTML/CSS and renderer-specific JS loading, evaluation, fixture generation and mount. Excludes browser launch, remote transfer, server/query latency and benchmark assertions.
- **Mount** starts with rows and modules already in memory and includes custom element registration, adapter mount, full projection, write and readiness.
- **Filter** starts before assigning the station and dispatching a change event and ends at the updated DOM and adapter readiness.
- **Next frame** extends mount or filter to the next requestAnimationFrame callback. This headless scheduling proxy does not establish layout completion, a painted frame or physical presentation.
- This measures the whole 12-panel renderer fixture. The Effect UI application host, network query, map, app shell and production end-to-end page are outside this workload. Shared OS file caches can be warm. Adapter implementation and bundle size affect comparisons. P95 is the 19th ordered observation of 20; small differences and tails need replication.

## Results

Milliseconds, median / nearest-rank p95. Lower is better.

| Renderer | Local load | In-memory mount | Filter | Mount to next frame | Filter to next frame |
|---|---:|---:|---:|---:|---:|
| effectui-dashboard | 27.90 / 31.40 | 10.80 / 11.40 | 3.05 / 3.20 | 10.85 / 11.50 | 11.60 / 16.40 |
| preact | 28.10 / 31.30 | 10.80 / 11.70 | 4.60 / 4.90 | 10.85 / 11.80 | 15.20 / 19.80 |
| react | 44.70 / 48.40 | 13.45 / 14.20 | 4.90 / 5.20 | 13.55 / 14.30 | 14.85 / 18.10 |
| openui | 76.45 / 80.40 | 18.30 / 18.90 | 4.45 / 5.10 | 18.50 / 19.00 | 10.95 / 17.50 |
| d3 | 29.00 / 33.10 | 12.50 / 13.50 | 5.10 / 5.60 | 12.55 / 13.50 | 12.95 / 19.60 |

[Raw observations and bundle hashes](results.json) · [Measured workload](workload.mjs)

## Reproduce

From the repository root, install the locked workspace with Node 22 and pnpm 10.26.0. Set the executable path to an installed Chrome for Testing Headless Shell.

```sh
pnpm install --frozen-lockfile
pnpm build
CHROME_HEADLESS_SHELL=/path/to/chrome-headless-shell node benchmarks/full-dashboard/run.mjs
```

Each run writes a fresh report to `artifacts/full-dashboard/results.json`.
