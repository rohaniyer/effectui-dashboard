# Dashboard development

Use `pnpm check` for package and demo type checks, `pnpm test` for the regression suite, and `pnpm smoke` for the Effect UI host check.

## Testing notes

- For projection retention tests, use table-only columns distinct from line axes. Line axes retain the full window.
- In the jsdom smoke test, let Effect UI use window timers. Injecting Node's MessageChannel keeps the process alive after the window closes.
- Headless Chrome can report a macOS display-link failure during the Traverse trace. Its animation-frame intervals measure the headless session's cadence.
- The Traverse browser replay requires reduced motion. Open `benchmarks/browser-dist/traverse.html` to use its fixed-size frame.
- Use the archived benchmark baseline for release comparisons after release preparation overwrites the demo HTML.
- When comparing Traverse panel text, let the decoration MutationObserver run after flushing the dashboard frame. It formats metric totals with grouping separators.
