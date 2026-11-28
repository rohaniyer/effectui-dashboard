# Dashboard project requirements

Build a code-first dashboard package for Effect UI. Priorities are developer experience, safety, bounded rendering, and performance. Traverse is the interactive field-survey demo.

## Acceptance criteria

- [x] AC1. Invalid cells beyond the display limit report their row and field. Valid windows preserve the table prefix, full-window aggregate, and sampled line extrema.
- [x] AC2. All 12 Traverse panels retain their readings through a source failure and update on recovery. All four style guides show retrying, receiving, and paused states. Pausing suppresses late results.
- [x] AC3. Documented commands reproduce the three-panel mount, refresh, and filter comparison and both 12-panel live workloads, with environment, sample counts, median, p95, and correctness checks.
- [x] AC4. The local browser replay checks the same 12 panels, live inputs, and hover targets for each reported renderer and identifies verified outputs, frame timing, and unavailable measurements.
- [x] AC5. The rebuilt tarball includes its declared exports, the packaged Traverse preview works offline, and all release checksums verify.
