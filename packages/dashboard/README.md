# effect-ui-dashboard

Define a bounded dashboard in TypeScript and render it inside an Effect UI HTML page. The host app supplies Effect and Effect UI, owns the query, and controls filter state.

```ts
import { defineDashboard, prepareDashboard } from "effect-ui-dashboard"
import { DashboardView } from "effect-ui-dashboard/effect-ui"
import { registerDashboardElement } from "effect-ui-dashboard/element"
import "effect-ui-dashboard/style.css"

const activity = defineDashboard({
  version: 1, title: "Activity", source: "daily",
  fields: { day: "text", count: "number" },
  panels: [{ kind: "metric", title: "Total", sum: "count" }],
})

registerDashboardElement() // Once in the browser entry point.
// In the Effect UI view, after the query succeeds:
DashboardView(h, prepareDashboard(activity, rows))
```

`readDashboard(json)` validates a saved v1 definition. `prepareDashboard` validates rows, aggregates totals and prepares visible chart and table data. Both report invalid input with `DashboardError`. Use `DashboardRow<typeof activity>` to type a data source. The workspace includes a complete Effect UI example and a standalone HTML preview.

Line charts include a pointer, touch and keyboard inspector. Import the stylesheet for the tooltip and focus indicator. Each mark reports its source label and original numeric value. Applications share the host's Effect runtime via peer dependencies. The preview application uses Effect 4.1.6 and the Effect UI snapshot at commit `c45c09b`.

Use `series: ["rock", "soil"]` on a `bar` or `donut` panel to compare numeric field totals. Use `x`, `y` and `columns` on a `heatmap` to inspect a grid of individual readings. Shared colors, typography and corners belong in `theme: defineTheme({ accent: "#2b5947", headingFont: "serif", radius: 8 })` on the dashboard. A panel can set just `theme: { accent: "#b44d29" }`.

Use `{ kind: "histogram", title, field, bins }` for distributions, `{ kind: "scatter", title, x, y, label }` for numeric pairs, and `{ kind: "stacked", title, x, series }` for additive composition. Each supports pointer and keyboard inspection. Chart-specific entrances honor reduced motion. Registered custom chart elements inherit the active theme and receive bounded frames.
