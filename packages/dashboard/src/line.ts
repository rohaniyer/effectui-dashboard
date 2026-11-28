import { selectDashboardPoint } from "./selection.js"
import type { LinePoint, PanelFrame } from "./projection.js"

type LineFrame = Extract<PanelFrame, { kind: "line" }>

// Samples preserve chronological order, but a min/max bucket can put adjacent marks far apart.
function nearest(points: readonly LinePoint[], x: number) {
  let low = 0, high = points.length - 1
  while (low < high) {
    const middle = (low + high) >>> 1
    if (points[middle]!.x < x) low = middle + 1
    else high = middle
  }
  if (low > 0 && x - points[low - 1]!.x <= points[low]!.x - x) return low - 1
  return low
}

const plotTemplates = new WeakMap<Document, HTMLDivElement>()

function plotTemplate(doc: Document) {
  const cached = plotTemplates.get(doc)
  if (cached) return cached
  const plot = doc.createElement("div")
  plot.className = "dashboard-plot"
  const ns = "http://www.w3.org/2000/svg"
  const svg = plot.appendChild(doc.createElementNS(ns, "svg"))
  svg.setAttribute("viewBox", "0 0 1000 160")
  svg.setAttribute("preserveAspectRatio", "none")
  svg.setAttribute("role", "img")
  const path = svg.appendChild(doc.createElementNS(ns, "path"))
  path.setAttribute("fill", "none")
  path.setAttribute("stroke", "currentColor")
  path.setAttribute("stroke-width", "2")
  path.setAttribute("stroke-linecap", "round")
  path.setAttribute("vector-effect", "non-scaling-stroke")

  const overlay = plot.appendChild(doc.createElement("div"))
  overlay.className = "dashboard-inspection"
  overlay.setAttribute("aria-hidden", "true")
  overlay.hidden = true
  overlay.appendChild(doc.createElement("i")).className = "dashboard-point"
  const tip = overlay.appendChild(doc.createElement("div"))
  tip.className = "dashboard-tip"
  tip.appendChild(doc.createElement("span"))
  tip.appendChild(doc.createElement("strong"))
  plotTemplates.set(doc, plot)
  return plot
}

export function lineWriter(section: Element) {
  const doc = section.ownerDocument
  const plot = section.appendChild(plotTemplate(doc).cloneNode(true)) as HTMLDivElement
  const svg = plot.firstElementChild as SVGSVGElement
  const path = svg.firstElementChild as SVGPathElement
  const overlay = plot.lastElementChild as HTMLDivElement
  const tip = overlay.lastElementChild as HTMLDivElement
  const label = tip.firstElementChild!, reading = tip.lastElementChild!
  let frame: LineFrame
  let index = -1

  function show(next: number) {
    const point = frame.points[next]
    if (!point) return
    if (index !== next || overlay.hidden) {
      index = next
      label.textContent = String(point.label)
      reading.textContent = frame.measure + " · " + point.value
      plot.setAttribute("aria-valuenow", String(next + 1))
      plot.setAttribute("aria-valuetext", point.label + ", " + frame.measure + " " + point.value)
      overlay.style.setProperty("--point-x", point.x / 10 + "%")
      overlay.style.setProperty("--point-y", point.y / 1.6 + "%")
      tip.dataset.side = point.x < 500 ? "right" : "left"
      tip.dataset.edge = point.y < 80 ? "bottom" : "top"
      overlay.hidden = false
    }
  }
  function inspect(event: PointerEvent) {
    if (!frame.points.length || event.isPrimary === false) return
    const rect = plot.getBoundingClientRect()
    if (rect.width > 0) show(nearest(frame.points, 1000 * (event.clientX - rect.left) / rect.width))
  }
  function activate() {
    const point = frame.points[index]
    if (point) selectDashboardPoint(plot, {panel:frame.title, label:String(point.label), value:point.value})
  }
  plot.addEventListener("click", activate)
  plot.addEventListener("pointermove", inspect)
  plot.addEventListener("pointerdown", event => {
    if (!frame.points.length || event.button !== 0 || event.isPrimary === false) return
    plot.focus({ preventScroll: true })
    inspect(event)
  })
  plot.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch") overlay.hidden = true
  })
  plot.addEventListener("pointercancel", () => { overlay.hidden = true })
  plot.addEventListener("focus", () => show(Math.max(0, index)))
  plot.addEventListener("blur", () => { overlay.hidden = true })
  plot.addEventListener("keydown", event => {
    const last = frame.points.length - 1
    if (last < 0) return
    switch (event.key) {
      case "ArrowLeft": case "ArrowDown": show(Math.max(0, index - 1)); break
      case "ArrowRight": case "ArrowUp": show(Math.min(last, index + 1)); break
      case "Home": show(0); break
      case "End": show(last); break
      case "Enter": case " ": activate(); break
      case "Escape": overlay.hidden = true; break
      default: return
    }
    event.preventDefault()
  })
  return (next: LineFrame) => {
    const previous = frame
    const indexBefore = index
    const remembered = overlay.hidden ? undefined : previous?.points[index]?.label
    frame = next
    if (previous?.title !== next.title || previous.extent !== next.extent)
      svg.setAttribute("aria-label", next.title + ". " + next.extent)
    if (previous?.path !== next.path) path.setAttribute("d", next.path)
    index = -1
    const first = next.points[0]
    const wasReady = Boolean(previous?.points.length)
    if (!first) {
      if (!previous || wasReady) {
        plot.tabIndex = -1
        for (const key of ["role", "aria-label", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"])
          plot.removeAttribute(key)
      }
      if (!overlay.hidden) overlay.hidden = true
      return
    }
    if (!wasReady) {
      plot.tabIndex = 0
      plot.setAttribute("role", "slider")
      plot.setAttribute("aria-valuemin", "1")
    }
    if (!wasReady || previous.title !== next.title) plot.setAttribute("aria-label", next.title + ", inspect readings")
    if (previous?.points.length !== next.points.length) plot.setAttribute("aria-valuemax", String(next.points.length))
    const restore = remembered === undefined ? -1 : next.points.findIndex(p => p.label === remembered)
    if (restore >= 0) show(restore)
    else if (doc.activeElement === plot) show(0)
    else {
      if (!overlay.hidden) overlay.hidden = true
      if (!wasReady || indexBefore >= 0) plot.setAttribute("aria-valuenow", "1")
      const old = previous?.points[0]
      if (!old || indexBefore >= 0 || old.label !== first.label || old.value !== first.value || previous.measure !== next.measure)
        plot.setAttribute("aria-valuetext", first.label + ", " + next.measure + " " + first.value)
    }
  }
}
