import { defineDashboard, type DashboardRow } from "../packages/dashboard/src/index.js"
const fields = { day: "text", runs: "number" } as const
const base = { title: "Runs", version: 1, source: "runs", fields } as const
const model = defineDashboard({ ...base, panels: [{ kind: "metric", title: "Runs", sum: "runs" }] })
const row: DashboardRow<typeof model> = { day: "Nov 28", runs: 42 }
void row
// @ts-expect-error Source rows use numeric values for numeric fields.
const invalid: DashboardRow<typeof model> = { day: "Nov 28", runs: "42" }
void invalid
// @ts-expect-error Only numeric fields support sums.
defineDashboard({ ...base, panels: [{ kind: "metric", title: "Runs", sum: "day" }] })
// @ts-expect-error Columns must exist in the source.
defineDashboard({ ...base, panels: [{ kind: "table", title: "Rows", columns: ["duration"], limit: 2 }] })
// @ts-expect-error The line's y axis must be numeric.
defineDashboard({ ...base, panels: [{ kind: "line", title: "Trend", x: "runs", y: "day" }] })
// @ts-expect-error Bar series must reference numeric fields.
defineDashboard({ ...base, panels: [{ kind: "bar", title: "Runs", series: ["day"] }] })
// @ts-expect-error A heatmap needs a numeric measure.
defineDashboard({ ...base, panels: [{ kind: "heatmap", title: "Heat", x: "day", y: "day", columns: 7 }] })
// @ts-expect-error The typography preset is a closed list.
defineDashboard({ ...base, theme: { font: "invalid" }, panels: [{kind:"metric",title:"Runs",sum:"runs"}] })

// @ts-expect-error A distribution needs a numeric field.
defineDashboard({ ...base, panels: [{ kind: "histogram", title: "Spread", field: "day", bins: 4 }] })
// @ts-expect-error Both scatter axes must be numeric.
defineDashboard({ ...base, panels: [{ kind: "scatter", title: "Pair", x: "day", y: "runs", label: "day" }] })
// @ts-expect-error Stacked components must be numeric.
defineDashboard({ ...base, panels: [{ kind: "stacked", title: "Mix", x: "day", series: ["day"] }] })
