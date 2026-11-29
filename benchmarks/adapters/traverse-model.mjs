// Equivalent chart marks for renderers that accept declarative children.
const format = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 15 }).format
const axisNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format
const color = i => "var(--dashboard-series-" + (i + 1) + ", " + ["#26604e", "#cf7945", "#718cab"][i % 3] + ")"
const percent = (n, total) => 100 * n / (total || 1) + "%"
const position = (n, low, high) => low === high ? "50%" : percent(n - low, high - low)
const cls = className => ({ className })

function categories(h, p, index) {
  const active = p.items[index]
  const max = Math.max(0, ...p.items.map(item => item.value))
  let offset = 0
  const ring = p.kind === "donut" && h("div", cls("dashboard-ring"),
    h("svg", { viewBox: "0 0 120 120", "aria-hidden": "true" },
      p.items.map((item, i) => {
        const share = 100 * item.value / (p.total || 1)
        const circle = h("circle", { key: i, cx: 60, cy: 60, r: 48, fill: "none", stroke: color(i),
          strokeWidth: 15, pathLength: 100, strokeDasharray: share + " " + (100 - share),
          strokeDashoffset: -offset, transform: "rotate(-90 60 60)", "data-index": i })
        offset += share
        return circle
      })),
    h("div", cls("dashboard-ring-center"),
      h("strong", cls("dashboard-ring-value"), active ? Math.round(100 * active.value / (p.total || 1)) + "%" : format(p.total)),
      h("span", cls("dashboard-ring-label"), active?.label ?? "Total")))
  const heat = p.kind === "heatmap"
  const buttons = p.items.map((item, i) => {
    const style = heat ? { "--cell-intensity": p.high === p.low ? "0.55" : String(0.12 + 0.88 * (item.value - p.low) / (p.high - p.low)) }
      : { "--swatch": color(i) }
    return h("button", { key: i, type: "button", className: "dashboard-mark", style, "data-index": i,
      "data-inspected": i === index ? "" : undefined, "aria-label": item.label + ", " + item.value,
      title: item.label + " · " + item.value, "aria-pressed": "false", tabIndex: heat && i ? -1 : 0 },
      p.kind === "donut" && h("i", cls("dashboard-swatch")),
      !heat && h("span", cls("dashboard-category"), item.label), !heat && h("strong", cls("dashboard-value"), format(item.value)),
      p.kind === "bar" && h("span", { ...cls("dashboard-bar-track"), style: { "--zero": "0%" } },
        h("i", { ...cls("dashboard-bar-fill"), style: { left: "0%", width: percent(item.value, max) } })))
  })
  const resting = heat ? p.items[0].label + " – " + p.items.at(-1).label +
      (p.rowCount > p.items.length ? " · latest " + p.items.length + " of " + p.rowCount : "") : p.kind === "donut" ? "Share of total" : "Total · " + format(p.total)
  const reading = active ? active.label + " · " + format(active.value) + (heat ? " " + p.measure : "") : resting
  return h("div", cls("dashboard-chart"), ring,
    h("div", { ...cls("dashboard-marks"), style: heat ? { gridTemplateColumns: "repeat(" + p.columns + ", minmax(0,1fr))" } : undefined }, buttons),
    heat && h("div", cls("dashboard-heat-scale"), format(p.low) + " – " + format(p.high) + " " + p.measure),
    h("div", { ...cls("dashboard-reading"), "aria-live": "polite" }, reading))
}

function distribution(p) {
  if (p.kind === "histogram") {
    const peak = Math.max(...p.bins.map(b => b.count))
    const marks = p.bins.map((b, i) => {
      const label = b.low === b.high ? String(b.low) : "[" + b.low + ", " + b.high + (i === p.bins.length - 1 ? "]" : ")")
      return { reading: label + " · " + b.count + " observations", level: percent(b.count, peak) }
    })
    return { marks, left: axisNumber(p.bins[0].low), right: axisNumber(p.bins.at(-1).high),
      range: "0–" + peak + " observations", caption: p.field + " · " + p.total + " observations" }
  }
  if (p.kind === "scatter") {
    const [x0, x1, y0, y1] = p.bounds
    const marks = p.points.map(point => ({ left: position(point.x, x0, x1), level: position(point.y, y0, y1),
      reading: point.label + " · " + p.x + " " + point.x + " · " + p.y + " " + point.y }))
    return { marks, left: p.x + " " + axisNumber(x0), right: axisNumber(x1), range: p.y + " " + axisNumber(y0) + "–" + axisNumber(y1),
      caption: marks.length + " of " + p.total + " observations" }
  }
  const marks = p.buckets.map(b => ({ level: percent(b.sum, p.peak), parts: b.parts.map(part => percent(part, b.sum)),
    reading: b.label + " · " + b.parts.map((part, i) => p.series[i] + " " + part).join(" / ") }))
  return { marks, left: p.buckets[0].label, right: p.buckets.at(-1).label, range: "0–" + axisNumber(p.peak),
    caption: "Latest " + marks.length + " of " + p.total + " observations" }
}

function plot(h, p, index) {
  const { marks, left, right, range, caption } = distribution(p)
  return h("div", cls("dashboard-distribution"), h("span", cls("dashboard-axis-range"), range),
    h("div", cls("dashboard-graph"), marks.map((m, i) =>
      h("button", { key: i, type: "button", className: "dashboard-plot-mark", style: { "--level": m.level, left: m.left },
        "data-index": i, "aria-pressed": "false", "aria-label": m.reading, title: m.reading, tabIndex: i ? -1 : 0,
        "data-inspected": i === index ? "" : undefined }, h("span", cls("dashboard-plot-ink"),
        m.parts?.map((height, j) => h("i", { key: j, style: { background: color(j), height } })))))),
    h("div", cls("dashboard-axis"), h("span", null, left), h("span", null, right)),
    h("div", cls("dashboard-series-key"), p.series?.map((name, i) => h("span", { key: name }, h("i", { style: { background: color(i) } }), name))),
    h("div", { ...cls("dashboard-reading"), "aria-live": "polite" }, marks[index]?.reading ?? caption))
}

function yieldChart(h, p, index) {
  let distance = 0, samples = 0
  const rates = p.rows.map(([, km, count]) => {
    distance += km
    samples += count
    return km ? count / km : 0
  })
  const peak = Math.max(...rates)
  return h("div", cls("traverse-yield"),
    h("strong", null, index < 0 ? (samples / distance).toFixed(1) : rates[index].toFixed(1)),
    h("span", null, index < 0 ? " samples / km across this period" : " samples / km · " + p.rows[index][0]),
    h("div", { ...cls("yield-plot"), "data-chart-ink": "" }, rates.map((rate, i) =>
      h("button", { type: "button", key: i, "data-index": i, style: { "--height": percent(rate, peak) },
        "aria-label": p.rows[i][0] + ", " + rate.toFixed(1) + " samples per kilometre" }))))
}

function panelBody(h, p, index) {
  switch (p.kind) {
    case "metric": return h("output", null, p.value)
    case "line": {
      const point = p.points[index]
      return [h("div", cls("dashboard-plot"),
        h("svg", { viewBox: "0 0 1000 160", preserveAspectRatio: "none", role: "img", "aria-label": p.title + ". " + p.extent },
          h("path", { d: p.path, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", vectorEffect: "non-scaling-stroke" })),
        h("div", { ...cls("dashboard-inspection"), hidden: !point, style: point ? { "--point-x": point.x / 10 + "%", "--point-y": point.y / 1.6 + "%" } : undefined },
          h("i", cls("dashboard-point")), h("div", cls("dashboard-tip"), h("span", null, point?.label), h("strong", null, point && p.measure + " · " + point.value)))),
        h("small", null, p.extent)]
    }
    case "bar": case "donut": case "heatmap": return categories(h, p, index)
    case "histogram": case "scatter": case "stacked": return plot(h, p, index)
    case "custom": return yieldChart(h, p, index)
    case "table": return [h("table", null,
      h("thead", null, h("tr", null, p.columns.map(name => h("th", { key: name, scope: "col" }, name)))),
      h("tbody", null, p.rows.map((row, i) => h("tr", { key: i }, row.map((cell, j) => h("td", { key: j }, cell)))))),
      h("small", null, p.rows.length + " of " + p.total + " rows")]
    default: throw Error("Unknown Traverse panel " + p.kind)
  }
}

// Projection frames are immutable. Hovering one card can reuse its siblings.
const trees = new WeakMap()
export function traversePanel(h, p, i, inspected) {
  let cache = trees.get(h)
  if (!cache) { cache = new WeakMap(); trees.set(h, cache) }
  const index = inspected?.panel === i ? inspected.index : -1
  const previous = cache.get(p)
  if (previous?.index === index && previous.panel === i) return previous.tree
  const tree = h("section", { key: p.title, "data-panel": p.kind, "data-traverse-panel": i, "data-renderer": p.renderer },
    h("h3", null, p.title), panelBody(h, p, index))
  cache.set(p, { panel: i, index, tree })
  return tree
}

export function traverseView(h, frame, inspected) {
  return h("div", cls("traverse-panels"), h("h2", null, frame.title),
    frame.panels.map((p, i) => traversePanel(h, p, i, inspected)))
}

export function attachInspection(host, getFrame, setInspected) {
  const over = event => {
    const mark = event.target.closest("[data-index]")
    if (mark) setInspected({ panel: Number(mark.closest("section").dataset.traversePanel), index: Number(mark.dataset.index) })
  }
  const move = event => {
    const plot = event.target.closest(".dashboard-plot")
    if (!plot) return
    const panel = Number(plot.closest("section").dataset.traversePanel)
    const { left, width } = plot.getBoundingClientRect()
    if (!width) return
    const x = 1000 * (event.clientX - left) / width
    const points = getFrame().panels[panel].points
    const index = points.reduce((best, p, i) => Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best, 0)
    setInspected({ panel, index })
  }
  const leave = event => {
    if (event.target.matches(".dashboard-chart, .dashboard-plot, .dashboard-graph, .yield-plot, .yield-plot button")) setInspected(null)
  }
  host.addEventListener("pointerover", over)
  host.addEventListener("pointermove", move)
  host.addEventListener("pointerleave", leave, true)
  return () => {
    host.removeEventListener("pointerover", over)
    host.removeEventListener("pointermove", move)
    host.removeEventListener("pointerleave", leave, true)
  }
}
