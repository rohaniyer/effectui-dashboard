import { DashboardError, require_value } from "./validation.js"
import { readTheme, type DashboardTheme } from "./theme.js"
export { DashboardError, require_value } from "./validation.js"

// A definition crosses a trust boundary when it is loaded from storage.
export const limits = Object.freeze({
  spec_chars: 32_768, fields: 16, panels: 12, rows: 10_000,
  series: 8, histogram_bins: 24, stacked_columns: 48, heat_cells: 84, table_rows: 50, chart_points: 242, text_chars: 160, number_abs: 1_000_000_000,
})

export type Fields = Readonly<Record<string, "text" | "number">>
type Key<F extends Fields> = Extract<keyof F, string>
type NumericKey<F extends Fields> = {
  [K in Key<F>]: "number" extends F[K] ? K : never
}[Key<F>]
export type Panel<K extends string, N extends K> = { readonly theme?: DashboardTheme; readonly renderer?: string } & (
  | { readonly kind: "metric"; readonly title: string; readonly sum: N }
  | { readonly kind: "line"; readonly title: string; readonly x: K; readonly y: N }
  | { readonly kind: "bar" | "donut"; readonly title: string; readonly series: readonly N[] }
  | { readonly kind: "histogram"; readonly title: string; readonly field: N; readonly bins: number }
  | { readonly kind: "scatter"; readonly title: string; readonly x: N; readonly y: N; readonly label: K }
  | { readonly kind: "stacked"; readonly title: string; readonly x: K; readonly series: readonly N[] }
  | { readonly kind: "heatmap"; readonly title: string; readonly x: K; readonly y: N; readonly columns: number }
  | { readonly kind: "custom"; readonly renderer: string; readonly title: string; readonly columns: readonly K[]; readonly limit: number }
  | { readonly kind: "table"; readonly title: string; readonly columns: readonly K[]; readonly limit: number }
)

export interface Definition<F extends Fields = Fields> {
  readonly theme?: DashboardTheme
  readonly version: 1
  readonly title: string
  readonly source: string
  readonly fields: F
  readonly panels: readonly Panel<Extract<keyof F, string>, NumericKey<F>>[]
}
export type Spec = Omit<Definition, "panels"> & { readonly panels: readonly Panel<string, string>[] }
export type CheckedSpec = Spec & { readonly __checked: unique symbol }
const checked = new WeakSet<object>()

function record(value: unknown, path: string): Record<string, unknown> {
  require_value(value !== null && typeof value === "object" && !Array.isArray(value), path + " must be an object")
  return value as Record<string, unknown>
}
function text(value: unknown, path: string): string {
  require_value(typeof value === "string" && value.length > 0 && value.length <= limits.text_chars, "invalid " + path)
  return value
}
function id(value: unknown, path: string): string {
  require_value(typeof value === "string" && /^[A-Za-z][A-Za-z0-9_]{0,47}$/.test(value), "invalid " + path)
  require_value(!Object.hasOwn(Object.prototype, value) && value !== "prototype", "reserved " + path)
  return value
}
function keys_only(input: Record<string, unknown>, allowed: readonly string[], path: string) {
  for (const key of Object.keys(input)) require_value(allowed.includes(key), path + ": unexpected field " + key)
}
function read_panel(value: unknown, fields: Fields, index: number): Panel<string, string> {
  const path = "panels[" + index + "]"
  const p = record(value, path)
  const title = text(p.title, path + ".title")
  const theme = Object.hasOwn(p, "theme") ? { theme: readTheme(p.theme) } : {}
  const renderer = Object.hasOwn(p, "renderer") ? { renderer: id(p.renderer, path + ".renderer") } : {}
  function field(value: unknown, numeric = false) {
    const key = id(value, path + " field")
    require_value(Object.hasOwn(fields, key), path + ": unknown field " + key)
    require_value(!numeric || fields[key] === "number", path + ": expected numeric field " + key)
    return key
  }
  switch (p.kind) {
    case "metric":
      keys_only(p, ["kind", "title", "theme", "renderer", "sum"], path)
      return Object.freeze({ kind: "metric", title, ...theme, ...renderer, sum: field(p.sum, true) })
    case "line":
      keys_only(p, ["kind", "title", "theme", "renderer", "x", "y"], path)
      return Object.freeze({ kind: "line", title, ...theme, ...renderer, x: field(p.x), y: field(p.y, true) })
    case "bar":
    case "donut":
    case "stacked": {
      keys_only(p, ["kind", "title", "theme", "renderer", "series", ...(p.kind === "stacked" ? ["x"] : [])], path)
      require_value(Array.isArray(p.series) && p.series.length > 0 && p.series.length <= limits.series, path + ".series")
      const series = Array.from(p.series, name => field(name, true))
      require_value(new Set(series).size === series.length, path + ": duplicate series")
      if (p.kind === "stacked") return Object.freeze({kind:"stacked", title, ...theme, ...renderer, x:field(p.x), series:Object.freeze(series)})
      return Object.freeze({ kind: p.kind, title, ...theme, ...renderer, series: Object.freeze(series) })
    }
    case "histogram":
      keys_only(p, ["kind","title","theme","renderer","field","bins"], path)
      require_value(typeof p.bins === "number" && Number.isInteger(p.bins) && p.bins >= 2 && p.bins <= limits.histogram_bins, path + ".bins")
      return Object.freeze({kind:"histogram", title, ...theme, ...renderer, field:field(p.field,true), bins:p.bins})
    case "scatter":
      keys_only(p, ["kind","title","theme","renderer","x","y","label"], path)
      return Object.freeze({kind:"scatter", title, ...theme, ...renderer, x:field(p.x,true), y:field(p.y,true), label:field(p.label)})
    case "heatmap":
      keys_only(p, ["kind", "title", "theme", "renderer", "x", "y", "columns"], path)
      require_value(typeof p.columns === "number" && Number.isInteger(p.columns) && p.columns >= 1 && p.columns <= 14, path + ".columns")
      return Object.freeze({ kind: "heatmap", title, ...theme, ...renderer, x: field(p.x), y: field(p.y, true), columns: p.columns })
    case "custom":
    case "table": {
      keys_only(p, ["kind", "title", "theme", "renderer", "columns", "limit"], path)
      require_value(Array.isArray(p.columns) && p.columns.length > 0 && p.columns.length <= limits.fields, path + ".columns")
      const columns = Array.from(p.columns, value => field(value))
      require_value(new Set(columns).size === columns.length, path + ": duplicate column")
      require_value(typeof p.limit === "number" && Number.isInteger(p.limit) && p.limit > 0 && p.limit <= (p.kind === "custom" ? limits.chart_points : limits.table_rows), path + ".limit")
      if (p.kind === "custom") return Object.freeze({ kind: "custom", title, ...theme, renderer: id(p.renderer, path + ".renderer"),
        columns: Object.freeze(columns), limit: p.limit })
      return Object.freeze({ kind: "table", title, ...theme, ...renderer, columns: Object.freeze(columns), limit: p.limit })
    }
    default: throw new DashboardError(path + ": unknown panel kind")
  }
}
function check_definition(input: unknown): CheckedSpec {
  const value = record(input, "dashboard")
  keys_only(value, ["version", "source", "title", "fields", "panels", "theme"], "dashboard")
  require_value(value.version === 1, "unsupported dashboard version")
  const source = id(value.source, "source")
  const title = text(value.title, "dashboard title")
  const raw_fields = Object.entries(record(value.fields, "fields"))
  require_value(raw_fields.length > 0 && raw_fields.length <= limits.fields, "field count outside limits")
  const fields: Record<string, "number" | "text"> = Object.create(null)
  for (const [name, kind] of raw_fields) {
    require_value(kind === "number" || kind === "text", "unknown field type")
    fields[id(name, "field name")] = kind
  }
  require_value(Array.isArray(value.panels) && value.panels.length > 0 && value.panels.length <= limits.panels, "panel count outside limits")
  const panels = Array.from(value.panels, (p, i) => read_panel(p, fields, i))
  const theme = Object.hasOwn(value, "theme") ? { theme: readTheme(value.theme) } : {}
  const result = Object.freeze({ version: 1, source, title, ...theme, fields: Object.freeze(fields), panels: Object.freeze(panels) })
  checked.add(result)
  return result as CheckedSpec
}
export type DashboardRow<S extends CheckedSpec> = {
  readonly [K in keyof S["fields"]]: S["fields"][K] extends "number" ? number
    : S["fields"][K] extends "text" ? string : string | number
}
type Authored<F extends Fields, Name extends string> =
  Omit<CheckedSpec, "fields" | "source"> & { readonly fields: F; readonly source: Name }

export function defineDashboard<const F extends Fields, const Name extends string>(spec: {
  readonly source: Name
  readonly fields: F
} & Omit<Definition<NoInfer<F>>, "fields" | "source">): Authored<F, Name> {
  return check_definition(spec) as Authored<F, Name>
}
export function readDashboard(json: string): CheckedSpec {
  require_value(typeof json === "string" && json.length <= limits.spec_chars, "dashboard JSON exceeds limit")
  let value: unknown
  try { value = JSON.parse(json) } catch { throw new DashboardError("invalid dashboard JSON") }
  return check_definition(value)
}
export function assert_checked(spec: CheckedSpec) {
  require_value(checked.has(spec), "use defineDashboard or readDashboard before preparing data")
}
