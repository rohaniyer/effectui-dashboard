import { histogramFrame, scatterFrame, stackedFrame, type HistogramFrame, type ScatterFrame, type StackedFrame } from "./distributions.js"
import { assert_checked, DashboardError, limits, require_value } from "./definition.js"
import type { CheckedSpec } from "./definition.js"

import type { DashboardTheme } from "./theme.js"

export type Cell = string | number
export interface LinePoint {
  readonly x: number
  readonly y: number
  readonly label: Cell
  readonly value: number
}
export interface ChartValue { readonly label: Cell; readonly value: number }
export type PanelFrame = { readonly theme?: DashboardTheme; readonly renderer?: string } & (
  | HistogramFrame | ScatterFrame | StackedFrame
  | { readonly kind: "metric"; readonly title: string; readonly value: number }
  | { readonly kind: "line"; readonly title: string; readonly path: string; readonly extent: string;
      readonly measure: string; readonly points: readonly LinePoint[] }
  | { readonly kind: "bar" | "donut"; readonly title: string; readonly items: readonly ChartValue[]; readonly total: number }
  | { readonly kind: "heatmap"; readonly title: string; readonly items: readonly ChartValue[]; readonly columns: number;
      readonly measure: string; readonly low: number; readonly high: number; readonly rowCount: number }
  | { readonly kind: "custom"; readonly title: string; readonly renderer: string; readonly columns: readonly string[];
      readonly rows: readonly (readonly Cell[])[]; readonly total: number }
  | { readonly kind: "table"; readonly title: string; readonly columns: readonly string[];
      readonly rows: readonly (readonly Cell[])[]; readonly total: number }
)
export interface Snapshot {
  readonly theme?: DashboardTheme
  readonly title: string
  readonly panels: readonly PanelFrame[]
}
const snapshots = new WeakSet<object>()
export function isSnapshot(value: unknown): value is Snapshot {
  return typeof value === "object" && value !== null && snapshots.has(value)
}
interface Data {
  readonly columns: Map<string, Cell[]>
  readonly sums: Map<string, number>
  readonly count: number
}
interface FieldPlan {
  key: string
  numeric: boolean
  retain: number
  sum: boolean
}
const plans = new WeakMap<CheckedSpec, readonly FieldPlan[]>()

// The checked schema is immutable. Limits describe column storage only: all input cells are validated.
function fieldPlan(spec: CheckedSpec) {
  const existing = plans.get(spec)
  if (existing) return existing
  const fields = new Map(Object.entries(spec.fields).map(([key, kind]) =>
    [key, { key, numeric: kind === "number", retain: 0, sum: false } as FieldPlan]))
  function retain(key: string, count = limits.rows as number) {
    const field = fields.get(key)!
    field.retain = Math.max(field.retain, count)
  }
  for (const panel of spec.panels) {
    switch (panel.kind) {
      case "metric": fields.get(panel.sum)!.sum = true; break
      case "bar": case "donut":
        for (const key of panel.series) fields.get(key)!.sum = true
        break
      case "histogram": retain(panel.field); break
      case "line": case "heatmap": retain(panel.x); retain(panel.y); break
      case "scatter": retain(panel.x); retain(panel.y); retain(panel.label); break
      case "stacked": retain(panel.x); for (const key of panel.series) retain(key); break
      case "custom": case "table":
        for (const key of panel.columns) retain(key, panel.limit)
        break
    }
  }
  const result = Array.from(fields.values())
  plans.set(spec, result)
  return result
}
function read_data(spec: CheckedSpec, input: unknown): Data {
  require_value(Array.isArray(input) && input.length <= limits.rows, "expected an array of up to " + limits.rows + " rows")
  const columns = new Map<string, Cell[]>()
  const sums = new Map<string, number>()
  for (const { key, numeric, retain, sum: needsSum } of fieldPlan(spec)) {
    const length = Math.min(retain, input.length)
    const values: Cell[] = new Array(length)
    let sum = 0
    for (let i = 0; i < input.length; i++) {
      const row: unknown = input[i]
      const value: unknown = typeof row === "object" && row !== null
        ? Object.getOwnPropertyDescriptor(row, key)?.value : undefined
      if (numeric) {
        if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > limits.number_abs)
          throw new DashboardError("invalid number at row " + i + "." + key)
        if (needsSum) sum += value
      } else if (typeof value !== "string" || value.length > limits.text_chars)
        throw new DashboardError("invalid text at row " + i + "." + key)
      if (i < length) values[i] = value
    }
    columns.set(key, values)
    if (needsSum) sums.set(key, sum)
  }
  return { columns, sums, count: input.length }
}

// Keep the endpoints and both extrema per bucket in chronological order.
function line_frame(title: string, measure: string, xs: Cell[], ys: number[], budget: number): PanelFrame {
  const count = ys.length
  if (count === 0) return { kind: "line", title, measure, points: Object.freeze([]), path: "", extent: "No observations" }
  // Both extrema of every interior bucket are selected, so their union and the endpoints
  // contain the global range. Inspecting just the selected values avoids a second full scan.
  const selected = [0]
  const bucketCount = (budget - 2) / 2
  const stride = count <= budget ? 1 : Math.ceil((count - 2) / bucketCount)
  for (let start = 1; start < count - 1; start += stride) {
    let lo = start, hi = start
    const end = Math.min(start + stride, count - 1)
    for (let i = start + 1; i < end; i++) {
      if (ys[i]! < ys[lo]!) lo = i
      if (ys[i]! > ys[hi]!) hi = i
    }
    selected.push(Math.min(lo, hi))
    if (lo !== hi) selected.push(Math.max(lo, hi))
  }
  if (count > 1) selected.push(count - 1)
  require_value(selected.length <= budget, "chart point budget exceeded")
  let low = ys[0]!, high = low
  for (const index of selected) {
    low = Math.min(low, ys[index]!)
    high = Math.max(high, ys[index]!)
  }
  const path: string[] = []
  const points: LinePoint[] = []
  for (const index of selected) {
    const value = ys[index]!
    const x = count === 1 ? 500 : Math.round(1000 * index / (count - 1))
    const y = high === low ? 80 : Math.round(4 + 152 * ((high - value) / (high - low)))
    path.push((points.length === 0 ? "M" : "L") + x + " " + y)
    points.push(Object.freeze({ x, y, label: xs[index]!, value }))
  }
  if (count === 1) path.push("l0.01 0")
  return { kind: "line", title, measure, points: Object.freeze(points), path: path.join(" "), extent:
    String(xs[0]) + " – " + String(xs[count - 1]) + " · range " + low + " to " + high }
}
export interface ProjectionOptions { readonly plotWidth?: number }
export function prepareDashboard(spec: CheckedSpec, input: unknown, options: ProjectionOptions = {}): Snapshot {
  assert_checked(spec)
  const width = options.plotWidth
  require_value(width === undefined || (Number.isFinite(width) && width >= 0), "invalid plot width")
  const budget = width === undefined ? limits.chart_points : Math.min(limits.chart_points, Math.max(4, 2 * Math.floor(width / 6)))
  const data = read_data(spec, input)
  const panels = spec.panels.map((panel): PanelFrame => {
    const theme = { ...(panel.theme && { theme: panel.theme }), ...(panel.renderer && { renderer: panel.renderer }) }
    switch (panel.kind) {
      case "metric":
        return Object.freeze({ kind: "metric", ...theme, title: panel.title, value: data.sums.get(panel.sum)! })
      case "line":
        return Object.freeze({ ...line_frame(panel.title, panel.y, data.columns.get(panel.x)!, data.columns.get(panel.y)! as number[], budget), ...theme })
      case "bar":
      case "donut": {
        let total = 0
        const items = data.count ? panel.series.map(label => {
          const value = data.sums.get(label)!
          require_value(panel.kind === "bar" || value >= 0, "negative donut total for " + label)
          total += value
          return Object.freeze({ label, value })
        }) : []
        return Object.freeze({ kind: panel.kind, ...theme, title: panel.title, items: Object.freeze(items), total })
      }
      case "histogram":
        return Object.freeze({...histogramFrame(panel.title,panel.field,data.columns.get(panel.field)! as number[],panel.bins), ...theme})
      case "scatter":
        return Object.freeze({...scatterFrame(panel.title,panel.x,panel.y,data.columns.get(panel.x)! as number[],
          data.columns.get(panel.y)! as number[],data.columns.get(panel.label)!,budget), ...theme})
      case "stacked":
        return Object.freeze({...stackedFrame(panel.title,panel.series,data.columns.get(panel.x)!,
          panel.series.map(key => data.columns.get(key)! as number[]), limits.stacked_columns), ...theme})
      case "heatmap": {
        const xs = data.columns.get(panel.x)!, ys = data.columns.get(panel.y)! as number[]
        const items = []
        let low = 0, high = 0
        for (let i = Math.max(0, data.count - limits.heat_cells); i < data.count; i++) {
          const value = ys[i]!
          low = items.length ? Math.min(low, value) : value
          high = items.length ? Math.max(high, value) : value
          items.push(Object.freeze({ label: xs[i]!, value }))
        }
        return Object.freeze({ kind: "heatmap", ...theme, title: panel.title, measure: panel.y, columns: panel.columns,
          items: Object.freeze(items), low, high, rowCount: data.count })
      }
      case "custom":
      case "table": {
        const rows = []
        const columns = panel.columns.map(key => data.columns.get(key)!)
        for (let i = 0; i < Math.min(data.count, panel.limit); i++) {
          rows.push(Object.freeze(columns.map(column => column[i]!)))
        }
        if (panel.kind === "custom") return Object.freeze({ kind: "custom", ...theme, renderer: panel.renderer,
          title: panel.title, columns: panel.columns, rows: Object.freeze(rows), total: data.count })
        return Object.freeze({ kind: "table", ...theme, title: panel.title,
          columns: panel.columns, rows: Object.freeze(rows), total: data.count })
      }
    }
  })
  const snapshot = Object.freeze({ ...(spec.theme && { theme: spec.theme }), title: spec.title, panels: Object.freeze(panels) })
  snapshots.add(snapshot)
  return snapshot
}
