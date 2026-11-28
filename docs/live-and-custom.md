# Live data and custom charts

Effect UI owns the filter state and the data source. One validated result window drives all panels. An application can consume the frozen output of `prepareDashboard(spec, rows)` directly in another renderer, or use the package element with built-in and app-defined charts together.

## Use a live source

The demo includes a fixture endpoint at `GET /api/readings` served by Vite dev and preview. Start with `pnpm dev`, click **Start live**, then click **Saddle** in the station bar chart. The map, metrics, other charts and field log reflect the selection while new readings arrive. Click Saddle again to return to the complete network. The standalone HTML simulates the same source in memory. The hosted demo needs that endpoint to enable live mode.

```ts
import { createDashboardFeed, pollDashboard } from "effect-ui-dashboard"

const feed = createDashboardFeed({
  publish(frame) { dashboardElement.snapshot = frame },
  onError(error) { showSourceError(error) },
})

const stop = pollDashboard({
  intervalMs: 2000,
  async load(signal) {
    const response = await fetch("/api/my-readings", { signal })
    if (!response.ok) throw new Error("Source returned " + response.status)
    return response.json()
  },
  receive(rows) { feed.push(spec, rows) },
  onError(error) { showSourceError(error) },
})

// When the page unmounts
stop()
feed.close()
```

A poller has one in-flight load. After cancellation it ignores late completions. On failure it reports the error and retries after the interval. The feed accepts complete replacement windows up to 10,000 rows. If a source sends individual deltas, merge them into the current window before calling `push`. Treat an offered window as immutable until the next flush. A burst keeps the newest window and schedules one projection and commit per animation frame. A failed projection preserves the last successful snapshot.

Use `feed.push(spec, () => buildWindow(), { plotWidth: 240 })` to defer CPU work until the next frame. Headless consumers can pass the same optional plot width to `prepareDashboard`. The line keeps both endpoints and bucket extrema within its pixel budget. The default cap is 242 points. A custom visualization controls its own drawing cost.

## Register your own renderer

Register an implementation at application startup. The saved definition carries its registered name and field bindings. A named renderer must be registered before its snapshot is assigned to the element.

```ts
import { defineDashboard, type PanelFrame } from "effect-ui-dashboard"
import { registerDashboardChart } from "effect-ui-dashboard/element"

type Frame = Extract<PanelFrame, { kind: "custom" }>
class YieldChart extends HTMLElement {
  set frame(frame: Frame) {
    const total = frame.rows.reduce((sum, row) => sum + Number(row[1]), 0)
    this.textContent = String(total)
  }
}
customElements.define("app-yield", YieldChart)
registerDashboardChart("YieldChart", "app-yield")

const spec = defineDashboard({
  version: 1, title: "Survey", source: "readings", fields: { day: "text", samples: "number" },
  panels: [{ kind: "custom", renderer: "YieldChart", title: "Survey yield",
    columns: ["day", "samples"], limit: 28 }],
})
```

A custom panel receives its declared columns, the first `limit` rows and the full row count. Its limit can be 1–242. To reuse the built-in projections, set `renderer` on an existing panel kind. A custom line renderer then receives the bounded points, original values and path. The element instance is retained across new frames. Use its normal connection and disconnection callbacks for observers and external resources. It inherits all dashboard and panel theme tokens.

## Link interactions

A deliberate chart selection emits a bubbling `dashboard-select` event with `{ panel, label, value }`. Pass a third argument to `DashboardView(h, frame, point => Message.SelectPoint(point))` to convert it into an Effect UI message. The application decides how a selection changes its filters. Custom renderers can emit the same event with `selectDashboardPoint(element, selection)`.

[Custom yield chart](../examples/run-health/src/yield-chart.ts) · [Effect UI host](../examples/run-health/src/main.ts) · [Theme tokens](style-guide.md)
