import type { Snapshot } from "effect-ui-dashboard"
import { required } from "./shell.js"

const svg_ns = "http://www.w3.org/2000/svg"
function svg<K extends keyof SVGElementTagNameMap>(tag: K) {
  return document.createElementNS(svg_ns, tag)
}
function axisLabels(axis: Element, values: readonly (string | number)[]) {
  values.forEach((value, i) => {
    const label = axis.children[i] ?? axis.appendChild(document.createElement("span"))
    const text = String(value)
    if (label.textContent !== text) label.textContent = text
  })
}
function spark(card: Element, values: readonly number[], km: boolean) {
  let path = card.querySelector<SVGPathElement>(".spark path")
  if (!path) {
    const shape = svg("svg")
    shape.setAttribute("class", "spark")
    shape.setAttribute("aria-hidden", "true")
    shape.setAttribute("viewBox", "0 0 110 30")
    shape.setAttribute("preserveAspectRatio", "none")
    path = shape.appendChild(svg("path"))
    path.setAttribute("stroke", "currentColor")
    path.setAttribute("stroke-width", "1.6")
    path.setAttribute("vector-effect", "non-scaling-stroke")
    path.setAttribute("fill", "none")
    card.append(shape)
  }
  const min = Math.min(...values), max = Math.max(...values)
  const d = values.map((v,i) => (i ? "L" : "M") + (2 + i * 106 / Math.max(1, values.length - 1)).toFixed(1) +
    " " + (max === min ? 15 : 27 - 24 * (v - min) / (max - min)).toFixed(1)).join(" ")
  if (path.getAttribute("d") !== d) path.setAttribute("d", d)
  if (km && !card.querySelector(".unit")) {
    const unit = document.createElement("span")
    unit.className = "unit"; unit.textContent = "km"; card.append(unit)
  }
}
function chart(card: Element, path: string, samples: readonly number[], dates: readonly string[]) {
  const line = required<SVGPathElement>(card, "svg path:not(.area)")
  const chart_svg = line.ownerSVGElement!
  const interactive_plot = required(card, ".dashboard-plot")
  if (!card.querySelector(".plot")) {
    const legend = document.createElement("div")
    legend.className = "chart-legend"; legend.append(document.createElement("i"), "Samples per day")
    const hint = document.createElement("span")
    hint.className = "inspect-hint"; hint.textContent = "Hover, tap or use ← →"
    legend.append(hint)
    const plot = document.createElement("div")
    plot.className = "plot"
    const y = document.createElement("div"), x = document.createElement("div")
    y.className = "y-scale"; x.className = "x-scale"
    card.append(legend, plot); plot.append(y, interactive_plot, x)
    chart_svg.setAttribute("preserveAspectRatio", "none")
    const area = svg("path")
    area.setAttribute("class", "area"); area.setAttribute("fill", "var(--dashboard-accent)"); area.setAttribute("opacity", ".17")
    line.setAttribute("class", "series"); chart_svg.insertBefore(area, line)
  }
  const min = Math.min(...samples), max = Math.max(...samples)
  const y = required(card, ".y-scale"), x = required(card, ".x-scale")
  axisLabels(y, [max, (min + max) / 2, min])
  axisLabels(x, [dates[0]!, dates[Math.floor((dates.length - 1) / 2)]!, dates[dates.length - 1]!])
  required(card, ".area").setAttribute("d", path + " L1000 160 L0 160 Z")
}
// All auxiliary marks are derived from the table in the same bounded snapshot.
export function decorate(host: Element) {
  let previous: Snapshot | undefined
  const refresh = () => {
    const dashboard = host.querySelector<HTMLElement & { snapshot?: Snapshot }>("effect-ui-dashboard")
    const frame = dashboard?.snapshot
    if (!dashboard || !frame || previous === frame) return
    const table = frame.panels.find(p => p.kind === "table")
    const line = frame.panels.find(p => p.kind === "line")
    if (!table || !line || !table.rows.length) return
    previous = frame
    const cards = dashboard.querySelectorAll("[data-panel=metric]")
    cards.forEach((card,i) => {
      const p = frame.panels[i]
      if (p?.kind !== "metric") return
      required(card, "output").textContent = p.value.toLocaleString("en-US")
      spark(card, table.rows.map(r => Number(r[i + 1])), i === 1)
    })
    required(dashboard, "[data-panel=bar]").id = "charts"
    const log = required(dashboard, "[data-panel=table]")
    log.id = "daily-log"
    chart(required(dashboard, "[data-panel=line]"), line.path, table.rows.map(r => Number(r[1])), table.rows.map(r => String(r[0])))
  }
  const observer = new MutationObserver(refresh)
  observer.observe(host, { subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:["d"] })
  refresh()
  return observer
}
