// Positional bindings shared by the benchmark fixture writer and its literal-only reader.
export const bindings = {
  Histogram: ["title", "field", "bins"], Scatter: ["title", "x", "y", "label"], Stacked: ["title", "x", "series"],
  Custom: ["title", "renderer", "columns", "limit"],
  Metric: ["title", "sum"], Line: ["title", "x", "y"], Table: ["title", "columns", "limit"],
  Bar: ["title", "series"], Donut: ["title", "series"], Heatmap: ["title", "x", "y", "columns"],
}
export function openui_program(spec) {
  const panels = spec.panels.map(panel => {
    const type = panel.kind[0].toUpperCase() + panel.kind.slice(1)
    const args = bindings[type].map(key => panel[key])
    if (panel.theme) args.push(panel.theme)
    return type + "(" + args.map(value => JSON.stringify(value)).join(",") + ")"
  })
  const header = [spec.version, spec.title, spec.source, spec.fields].map(value => JSON.stringify(value))
  const theme = spec.theme ? "," + JSON.stringify(spec.theme) : ""
  return "root = Board(" + header.join(",") + ",[" + panels.join(",") + "]" + theme + ")"
}
