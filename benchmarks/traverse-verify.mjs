// Check committed DOM against the projection separately from sample collection.
// Attribute and CSS serialization varies by engine, particularly for percentages.
function equal(actual, expected, field) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${field}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
  }
}

function scalar(actual, expected, field, unit = "") {
  const text = String(actual ?? "").trim()
  const value = Number(unit ? text.slice(0, -unit.length) : text)
  if (!text || !text.endsWith(unit) || !Number.isFinite(value) || Math.abs(value - expected) > 0.001) {
    throw new Error(`${field}: expected ${expected}${unit}, got ${text}`)
  }
}

function checkMarks(section, labels) {
  const marks = [...section.querySelectorAll("button")]
  equal(marks.map(mark => mark.getAttribute("aria-label")), labels, "mark labels and values")
  return marks
}

const formatted = new Intl.NumberFormat("en-US", {maximumSignificantDigits: 15}).format
const axis = new Intl.NumberFormat("en-US", {maximumFractionDigits: 2}).format
const contents = (root, selector) => Array.from(root.querySelectorAll(selector), el => el.textContent)

function checkSeries(section, panel) {
  const marks = checkMarks(section, panel.items.map(({ label, value }) => label + ", " + value))
  const peak = Math.max(0, ...panel.items.map(item => item.value))
  const segments = section.querySelectorAll("circle[stroke-dasharray]")
  let caption
  if (panel.kind === "heatmap") {
    equal(contents(section, ".dashboard-heat-scale"), [formatted(panel.low) + " – " + formatted(panel.high) + " " + panel.measure], "heat scale")
    caption = panel.items[0].label + " – " + panel.items.at(-1).label +
      (panel.rowCount > panel.items.length ? " · latest " + panel.items.length + " of " + panel.rowCount : "")
  } else {
    equal(contents(section, ".dashboard-category"), panel.items.map(item => String(item.label)), "category labels")
    equal(contents(section, ".dashboard-value"), panel.items.map(item => formatted(item.value)), "category values")
    caption = "Total · " + formatted(panel.total)
    if (panel.kind === "donut") {
      equal(segments.length, marks.length, "donut segment count")
      equal(contents(section, ".dashboard-ring-value"), [formatted(panel.total)], "donut total")
      equal(contents(section, ".dashboard-ring-label"), ["Total"], "donut label")
      caption = panel.total ? "Share of total" : "No positive total"
    }
  }
  equal(contents(section, ".dashboard-reading"), [caption], "default reading")
  let offset = 0
  for (const [i, mark] of marks.entries()) {
    const { value } = panel.items[i]
    if (panel.kind === "bar") {
      scalar(mark.querySelector(".dashboard-bar-fill")?.style.width, 100 * value / (peak || 1), "bar width", "%")
    } else if (panel.kind === "heatmap") {
      const level = panel.high === panel.low ? 0.55 : 0.12 + 0.88 * (value - panel.low) / (panel.high - panel.low)
      scalar(mark.style.getPropertyValue("--cell-intensity"), level, "heat cell intensity")
    } else {
      const percent = panel.total ? 100 * value / panel.total : 0
      const lengths = segments[i].getAttribute("stroke-dasharray").split(/[ ,]+/)
      scalar(lengths[0], percent, "donut segment")
      scalar(lengths[1], 100 - percent, "donut gap")
      scalar(segments[i].getAttribute("stroke-dashoffset"), -offset, "donut offset")
      offset += percent
    }
  }
}

function position(value, low, high) {
  return low === high ? 50 : 100 * (value - low) / (high - low)
}

function checkAxes(section, endpoints, range, caption) {
  equal(contents(section, ".dashboard-axis span"), endpoints, "axis endpoints")
  equal(contents(section, ".dashboard-axis-range"), [range], "axis range")
  equal(contents(section, ".dashboard-reading"), [caption], "default reading")
}

function checkPanel(section, panel) {
  equal(section.dataset.panel, panel.kind, "kind")
  equal(section.querySelector("h3")?.textContent, panel.title, "title")
  switch (panel.kind) {
    case "metric":
      return equal(section.querySelector("output")?.textContent, String(panel.value), "metric value")
    case "line":
      equal(section.querySelector("svg path")?.getAttribute("d"), panel.path, "line path")
      equal(section.querySelector("svg")?.getAttribute("aria-label"), panel.title + ". " + panel.extent, "line description")
      return equal(section.querySelector("small")?.textContent, panel.extent, "line extent")
    case "heatmap": case "bar": case "donut":
      return checkSeries(section, panel)
    case "histogram": {
      const peak = Math.max(0, ...panel.bins.map(bin => bin.count))
      checkAxes(section, [axis(panel.bins[0].low), axis(panel.bins.at(-1).high)],
        "0–" + peak + " observations", panel.field + " · " + panel.total + " observations")
      const labels = panel.bins.map(({ low, high, count }, i) => {
        const interval = low === high ? String(low) : `[${low}, ${high}${i + 1 === panel.bins.length ? "]" : ")"}`
        return interval + " · " + count + " observations"
      })
      return checkMarks(section, labels).forEach((mark, i) =>
        scalar(mark.style.getPropertyValue("--level"), 100 * panel.bins[i].count / (peak || 1), "bin height", "%"))
    }
    case "scatter": {
      const [x0, x1, y0, y1] = panel.bounds
      checkAxes(section, [panel.x + " " + axis(x0), axis(x1)], panel.y + " " + axis(y0) + "–" + axis(y1),
        panel.points.length + " of " + panel.total + " observations")
      const labels = panel.points.map(p => `${p.label} · ${panel.x} ${p.x} · ${panel.y} ${p.y}`)
      return checkMarks(section, labels).forEach((mark, i) => {
        const { x, y } = panel.points[i]
        scalar(mark.style.left, position(x, x0, x1), "scatter x", "%")
        scalar(mark.style.getPropertyValue("--level"), position(y, y0, y1), "scatter y", "%")
      })
    }
    case "stacked": {
      checkAxes(section, [String(panel.buckets[0].label), String(panel.buckets.at(-1).label)], "0–" + axis(panel.peak),
        "Latest " + panel.buckets.length + " of " + panel.total + " observations")
      equal(contents(section, ".dashboard-series-key span"), panel.series, "stack legend")
      const labels = panel.buckets.map(({ label, parts }) =>
        label + " · " + parts.map((n, i) => panel.series[i] + " " + n).join(" / "))
      return checkMarks(section, labels).forEach((mark, i) => {
        const { sum, parts } = panel.buckets[i]
        scalar(mark.style.getPropertyValue("--level"), 100 * sum / (panel.peak || 1), "stack height", "%")
        const ink = mark.querySelectorAll("i")
        equal(ink.length, parts.length, "stack segment count")
        parts.forEach((n, j) => scalar(ink[j].style.height, 100 * n / (sum || 1), "segment height", "%"))
      })
    }
    case "custom": {
      const rates = panel.rows.map(([, km, samples]) => km ? samples / km : 0)
      const peak = Math.max(0, ...rates)
      const km = panel.rows.reduce((total, row) => total + row[1], 0)
      const samples = panel.rows.reduce((total, row) => total + row[2], 0)
      equal(section.querySelector("strong")?.textContent, km ? (samples / km).toFixed(1) : "—", "period yield")
      equal(section.querySelector("strong + span")?.textContent, " samples / km across this period", "yield caption")
      const labels = rates.map((rate, i) => `${panel.rows[i][0]}, ${rate.toFixed(1)} samples per kilometre`)
      return checkMarks(section, labels).forEach((mark, i) =>
        scalar(mark.style.getPropertyValue("--height"), 100 * rates[i] / (peak || 1), "yield height", "%"))
    }
    case "table":
      equal(Array.from(section.querySelectorAll("thead th"), th => th.textContent), panel.columns, "columns")
      equal(Array.from(section.querySelectorAll("tbody tr"), tr => Array.from(tr.cells, cell => cell.textContent)),
        panel.rows.map(row => row.map(String)), "row values")
      return equal(section.querySelector("small")?.textContent, panel.rows.length + " of " + panel.total + " rows", "row count")
    default:
      throw new Error("Unsupported Traverse panel " + panel.kind)
  }
}

export function verifyPanels(host, frame) {
  const sections = host.querySelectorAll("[data-panel]")
  equal(frame.panels.length, 12, "fixture panel count")
  equal(sections.length, frame.panels.length, "rendered panel count")
  equal(host.querySelector("h2")?.textContent, frame.title, "dashboard title")
  frame.panels.forEach((panel, i) => {
    try {
      checkPanel(sections[i], panel)
    } catch (error) {
      throw new Error(`Panel ${i + 1} (${panel.title}): ${error.message}`, { cause: error })
    }
  })
}
