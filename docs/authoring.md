# Authoring dashboards

A v1 definition contains a title, a source identifier, a field map and an ordered list of panels. Declare it once with `defineDashboard`. TypeScript checks field names and rejects text fields in numeric bindings. Use `DashboardRow<typeof spec>` to type the rows returned by a source.

| Panel | Required bindings | Behavior |
| --- | --- | --- |
| `metric` | `title`, `sum` | Sums the selected numeric field across all rows. |
| `line` | `title`, `x`, `y` | Plots numeric y values in input order. The x field supplies labels for inspection. |
| `bar` | `title`, `series` | Sums each named numeric field across all rows and draws a horizontal bar from zero. Supports signed totals. |
| `donut` | `title`, `series` | Draws each field total as a share of their sum. Negative category totals raise a dashboard error. Zero totals have an empty ring. |
| `heatmap` | `title`, `x`, `y`, `columns` | Displays the last 84 source rows in order, in 1–14 columns. The lightest and darkest cells represent the visible minimum and maximum. Constant values share the same shade. |
| `histogram` | `title`, `field`, `bins` | Counts the full numeric window in 2–24 equal-width intervals. The last bin includes the maximum. A constant window produces a single bin. |
| `scatter` | `title`, `x`, `y`, `label` | Plots numeric pairs with source labels. Bounds include every row. Narrow views sample fewer marks while preserving the endpoints in source order. |
| `stacked` | `title`, `x`, `series` | Displays the latest 48 labeled rows with one segment per numeric series, in declaration order. Visible series values must be nonnegative. |
| `custom` | `title`, `renderer`, `columns`, `limit` | Passes up to 242 projected rows to a registered application chart. Any built-in panel may also specify an alternate renderer. |
| `table` | `title`, `columns`, `limit` | Displays the first rows in source order and reports the full row count. |

## Ordering and inspection

Sort time series in the data source. Spacing on the chart represents source row position, so aggregate irregular observations into consistent time buckets if elapsed time matters. The chart retains both endpoints and each interior bucket's minimum and maximum. Hover and tap select the nearest displayed mark. Arrow keys step between marks. The tooltip shows the original x label and y value even when the line is downsampled. Empty charts expose a “No observations” caption.

A bar or donut treats every entry in `series` as a category. Hover or focus to inspect a value, or click to pin it. Click again or press Escape to clear the selection. Heatmap arrow keys move by column or row, and Home and End jump to the endpoints.

## Boundaries

| Quantity | Maximum |
| --- | ---: |
| Stored definition length | 32,768 UTF-16 code units |
| Fields per definition | 16 |
| Panels per definition | 12 |
| Rows per result | 10,000 |
| Visible rows per table | 50 |
| Points per line or scatter plot | 242 |
| Series per bar, donut or stacked chart | 8 unique numeric fields |
| Heatmap cells | 84 |
| Title or text cell length | 160 UTF-16 code units |
| Absolute numeric input | 1,000,000,000 |

Field and source names begin with an ASCII letter and may include letters, digits and underscores, up to 48 characters. Text and number are the two supported field types. Rows must supply each declared field as an own data property. The decoder rejects unknown panel kinds, invalid bindings and non-finite numbers. Aggregate larger datasets at the source. For money, use integer minor units within the documented bounds.

## Save and load

```ts
import { readDashboard, prepareDashboard } from "effect-ui-dashboard"

const saved = JSON.stringify(spec)
const restored = readDashboard(saved)
const frame = prepareDashboard(restored, rows)
```

Store the definition in the application's database. Pass the current rows through `prepareDashboard` after each query result. A snapshot is an immutable, in-memory render value tied to the package instance that produced it. Invalid inputs throw `DashboardError`.

## Appearance

Set `theme` on the dashboard to share colors, typography and corners. A panel-level `theme` overrides individual tokens. [Style guide and token reference](style-guide.md)

Import `effect-ui-dashboard/style.css` for the default grid. Set `--dashboard-border`, `--dashboard-accent` and `--dashboard-tip-bg` on a parent to customize colors. Each panel has a `data-panel` attribute with its kind. Traverse's layout and styling are in [survey.css](../examples/run-health/survey.css). The limits and validation tests follow the bounded-work approach in [TigerStyle](https://github.com/tigerbeetle/tigerbeetle/blob/main/docs/TIGER_STYLE.md).
