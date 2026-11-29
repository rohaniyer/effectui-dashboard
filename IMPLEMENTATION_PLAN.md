# Implementation Plan

## END_RESULT

Dashboard authors can use the optimized projection and renderer from a verified local package. Traverse keeps the last good readings visible through a source failure, shows when readings resume, and ships with reproducible measurements for the workloads developers actually run.

### Acceptance Criteria

- [x] AC1: A malformed cell beyond a panel’s display limit reports its row and field. Valid windows still produce the expected table prefix, full-window aggregate, and sampled line extrema.
- [x] AC2: A simulated source failure and recovery leave all 12 panels usable. The live control visibly distinguishes retrying, receiving readings, and paused states across the four style guides. Pausing suppresses late results.
- [x] AC3: Developers can reproduce the three-panel mount, refresh, and filter comparison and both 12-panel live workloads from documented commands. Each result includes its environment, sample count, median, p95, and correctness checks.
- [x] AC4: A local browser workload exercises the same 12 panels, live inputs, and hover targets for each reported renderer. Results identify verified outputs, frame timing, and any unavailable renderer or measurement.
- [x] AC5: The rebuilt tarball contains its declared exports, the packaged Traverse preview opens offline, and the release checksums verify.

## Phase 1 — Resume dashboard performance work

- [x] T1. In `tests/dashboard.test.mjs`, exercise `packages/dashboard/src/projection.ts` through its public entry point. Place invalid numeric and text cells at the first omitted row and in a schema field no panel retains. Check row/field errors and a valid control with a late line extremum. Run all 18 existing tests plus the regressions. [wave:1]
- [x] T2. Consolidate the existing live-control updates in `examples/run-health/src/shell.ts` into explicit paused, connecting, receiving, and retrying states. Use the existing theme tokens in `examples/run-health/survey.css` for a readable retry indicator. In `tests/demo.test.mjs`, drive a bounded success → failure → recovery → pause sequence with a controlled source and clock. Assert status, button state, retained readings, and suppression of a late response. [wave:1]
- [x] T3. Rebuild the candidate and run `benchmarks/trials.mjs` across three fresh processes. Run `benchmarks/compare-live.mjs` against the saved release demo for six alternating pairs on live-only and live-plus-filter bursts. Preserve raw results and build identities in `benchmarks/`; update `benchmarks/REPORT.md` with parity checks, mutation counts, and observed variation. Account for the projection cost shared by the adapters. [needs:T1,T2]
- [x] T4. Extend `benchmarks/build-browser.mjs` and `benchmarks/adapters/` with a Traverse workload using the demo’s fixtures. Replay identical bursts and hover transitions at a fixed viewport and motion setting. Verify all panel outputs and inspected values outside timed sections before accepting a comparison. [needs:T3]
- [x] T5. Run the workload locally in an installed browser. Save raw timings and reproduction steps in `benchmarks/REPORT.md`, distinguishing DOM commit time, animation-frame intervals, and paint events available from a browser trace. Record the exact limitation for any unavailable run. [needs:T4]
- [x] T6. Run `pnpm release:prepare` after the measurements. Follow `docs/releasing.md` to verify `release/v0.1.0/SHA256SUMS` and smoke-test the packaged offline HTML with a station change and chart inspection. [needs:T3,T5]
  Verified all three checksums and ran `tests/release-browser.cjs` against the rebuilt candidate. Both endpoint readings matched the Saddle seven-day ledger on desktop and emulated touch.

## Assumptions

- The checked-in `release/v0.1.0/traverse-demo.html` is the starting baseline. Preserve a copy and its hash before rebuilding release artifacts.
- Keep the public API and existing chart designs. The visual change is scoped to live-source feedback. Success depends on rendering parity and repeatable measurements, with no prescribed renderer ranking.
- Use the workspace’s declared `pnpm check` and `pnpm test` scripts. Report OpenUI and full Effect UI host coverage only for runs that exercised them.

## Local scorecard experiments

Evaluate the private validated-window and bounded heatmap-tail prototypes separately against commit `7d9f1b7`. Keep the shipping package intact until a candidate meets all safety and performance gates. Review the local [scorecard](benchmarks/scorecard/results/README.md), relative plots and raw evidence in the repository or a pull request.
