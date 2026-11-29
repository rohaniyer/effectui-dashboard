# Dashboard experiment scorecard

| Experiment | Decision | Target result |
|---|---|---|
| window | **drop** | First supported saving at 2 total uses (1 resize) |
| tail | **drop** | 84 values per heatmap-only axis; allocation difference -78114.38 bytes/update |

Baseline `7d9f1b791f28eb6fa4802a35c6c2217df57bd8cb`. HeadlessChrome/131.0.6778.204, Apple M3 Pro, arm64, kernel 23.5.0, Node v22.19.0. Windowless Chrome Headless Shell; presentation unavailable. Viewport 1280 × 900, reduced motion. Randomization seed 231127. Each arm per workload used 8 warmups and 100 measured operations per pair, across 12 independently launched browser pairs. Lower time and allocation are better.

Values are medians across browsers of within-browser median or nearest-rank p95. Δ is candidate minus baseline. Intervals are 95% percentile bootstrap estimates from 4,000 resamples of matched browser pairs. The ratio gate bootstraps within-pair percentage changes. A small or zero baseline can make it indeterminate.

[Raw samples and build identities](samples.json) · [Machine-readable verdicts and paired intervals](verdicts.json) · [Method and reproduction](../README.md)

## A · Private validated window

![Paired cumulative resize times](window.png)

**Safety passed** across both arms: complete projections, field and row errors, accessors, shared line extrema, table prefix, and preservation of the prior snapshot. Captured data survived caller mutation, replacement and truncation with zero subsequent descriptor reads.

| Diagnostic | Baseline | Candidate | Paired Δ [95% interval] |
|---|---:|---:|---:|
| Sampled allocation (JS bytes/update) | 1541598.2 | 1538417.08 | -2546.18 [-13160.78 to 8251.5] |
| Held minus idle (MiB) | 0.003 | 0.078 | 0.076 [0.076 to 0.076] |
| Released minus idle (MiB) | 0 | 0.002 | 0.001 [0.001 to 0.001] |

### DOM commit (ms)

![Paired control p95 latency](window-latency.png)

| Workload / rows / uses | Baseline median / p95 | Candidate median / p95 | Median Δ [95% interval] | p95 Δ [95% interval] |
|---|---:|---:|---:|---:|
| burst/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| station/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| heat/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| resize/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| resize/14/2 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| resize/14/4 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| resize/14/8 | 0.1 / 0.2 | 0.1 / 0.1 | 0 [0 to 0] | -0.1 [-0.1 to -0.1] |
| resize/14/16 | 0.1 / 0.2 | 0.1 / 0.2 | 0 [0 to 0] | 0 [0 to 0] |
| burst/10000/1 | 0.6 / 0.7 | 0.5 / 0.65 | -0.1 [-0.1 to 0] | 0 [-0.1 to 0] |
| station/10000/1 | 0.4 / 0.6 | 0.4 / 0.6 | 0 [-0.025 to 0] | 0 [-0.05 to 0.1] |
| heat/10000/1 | 0.5 / 0.6 | 0.5 / 0.6 | 0 [0 to 0.1] | 0 [0 to 0.1] |
| resize/10000/1 | 0.5 / 0.6 | 0.5 / 0.6 | 0 [0 to 0] | 0 [0 to 0] |
| resize/10000/2 | 1 / 1.1 | 0.6 / 0.7 | -0.4 [-0.4 to -0.3] | -0.4 [-0.45 to -0.3] |
| resize/10000/4 | 2 / 2.1 | 0.7 / 0.8 | -1.3 [-1.3 to -1] | -1.25 [-1.3 to -1.1] |
| resize/10000/8 | 3.75 / 4.05 | 0.9 / 1.05 | -2.85 [-3 to -2.7] | -2.95 [-3.05 to -2.75] |
| resize/10000/16 | 7.25 / 7.9 | 1.4 / 1.5 | -5.85 [-6.075 to -5.55] | -6.4 [-6.5 to -6.15] |

### Input to presented frame (ms)

Matched Chrome frame IDs only. Over-budget rate is the percentage of interactions taking longer than one measured refresh interval. The separate dropped-frame rate uses Chrome PipelineReporter dropped / (presented + dropped) frame sequences within the measurement interval. Values with fewer than 1,200 matches in either arm are descriptive only; an incomplete gate cannot pass.

| Workload / rows / uses | Matched baseline / candidate | Baseline median / p95 | Candidate median / p95 | p95 Δ [95% interval] | Hz, baseline / candidate | Over budget %, baseline / candidate | Dropped frames %, baseline / candidate |
|---|---:|---:|---:|---:|---:|---:|---:|
| burst/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| station/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| heat/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/14/2 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/14/4 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/14/8 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/14/16 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| burst/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| station/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| heat/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/10000/2 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/10000/4 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/10000/8 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/10000/16 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |

One use on 10,000 rows, including capture: paired median change **0 ms** [95% interval 0 to 0]; negative means faster.

### Decision gates

- Physical presentation unavailable in the local windowless run
- station/10000/1 commit: p95 upper bound 16.667% (limit 10%)
- heat/10000/1 commit: p95 upper bound 20% (limit 10%)

## B · Heatmap tail

![Paired allocation estimates](tail.png)

**Safety passed** across both arms: complete projections, field and row errors, accessors, shared line extrema, table prefix, and preservation of the prior snapshot. The 14- and 10,000-row heatmap-only cases retained 14 and 84 values per axis.

| Diagnostic | Baseline | Candidate | Paired Δ [95% interval] |
|---|---:|---:|---:|
| Sampled allocation (JS bytes/update) | 1535938.16 | 1461980.54 | -78114.38 [-85149.44 to -68543.7] |
| Held minus idle (MiB) | 0.005 | 0.006 | 0.001 [0 to 0.001] |
| Released minus idle (MiB) | 0.003 | 0.004 | 0.001 [0 to 0.001] |

### DOM commit (ms)

![Paired control p95 latency](tail-latency.png)

| Workload / rows / uses | Baseline median / p95 | Candidate median / p95 | Median Δ [95% interval] | p95 Δ [95% interval] |
|---|---:|---:|---:|---:|
| burst/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| station/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| heat/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| resize/14/1 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0] | 0 [0 to 0] |
| resize/14/4 | 0 / 0.1 | 0 / 0.1 | 0 [0 to 0.025] | 0 [0 to 0] |
| burst/10000/1 | 0.6 / 0.65 | 0.6 / 0.7 | 0 [0 to 0] | 0 [0 to 0.05] |
| station/10000/1 | 0.4 / 0.6 | 0.425 / 0.6 | 0 [0 to 0.05] | 0 [0 to 0.05] |
| heat/10000/1 | 0.5 / 0.6 | 0.5 / 0.6 | 0 [-0.05 to 0] | 0 [0 to 0] |
| resize/10000/1 | 0.5 / 0.6 | 0.525 / 0.65 | 0.025 [0 to 0.1] | 0 [0 to 0] |
| resize/10000/4 | 2 / 2.1 | 1.95 / 2.2 | 0 [-0.1 to 0.05] | 0.1 [-0.05 to 0.15] |

### Input to presented frame (ms)

Matched Chrome frame IDs only. Over-budget rate is the percentage of interactions taking longer than one measured refresh interval. The separate dropped-frame rate uses Chrome PipelineReporter dropped / (presented + dropped) frame sequences within the measurement interval. Values with fewer than 1,200 matches in either arm are descriptive only; an incomplete gate cannot pass.

| Workload / rows / uses | Matched baseline / candidate | Baseline median / p95 | Candidate median / p95 | p95 Δ [95% interval] | Hz, baseline / candidate | Over budget %, baseline / candidate | Dropped frames %, baseline / candidate |
|---|---:|---:|---:|---:|---:|---:|---:|
| burst/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| station/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| heat/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/14/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/14/4 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| burst/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| station/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| heat/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/10000/1 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |
| resize/10000/4 | 0 / 0 | unavailable | unavailable | incomplete | — | — | — |

### Decision gates

- Physical presentation unavailable in the local windowless run
