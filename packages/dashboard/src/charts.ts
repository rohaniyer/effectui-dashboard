import { selectDashboardPoint } from "./selection.js"
import type { PanelFrame } from "./projection.js"

type Chart = Extract<PanelFrame, { kind: "bar" | "donut" | "heatmap" }>
const format = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 15 })
const svgNS = "http://www.w3.org/2000/svg"
function node<K extends keyof HTMLElementTagNameMap>(root: Element, tag: K, name: string) {
  const el = root.ownerDocument.createElement(tag)
  el.className = name
  return root.appendChild(el)
}
function circle(svg: SVGSVGElement, color: string) {
  const c = svg.ownerDocument.createElementNS(svgNS, "circle")
  for (const [key, value] of Object.entries({ cx:"60", cy:"60", r:"48", "stroke-width":"15", fill:"none", stroke:color, pathLength:"100" }))
    c.setAttribute(key, value)
  return svg.appendChild(c)
}
const colors = ["#26604e", "#cf7945", "#718cab", "#8c6190", "#8c8448", "#4a8994", "#a15768", "#6d747e"]

function createMark(kind: Chart["kind"], marks: HTMLElement, svg: SVGSVGElement | undefined, index: number) {
  const button = node(marks, "button", "dashboard-mark")
  button.type = "button"
  button.dataset.index = String(index)
  let segment: SVGCircleElement | undefined
  if (svg) {
    const color = "var(--dashboard-series-" + (index + 1) + "," + colors[index]! + ")"
    button.style.setProperty("--swatch", color)
    node(button, "i", "dashboard-swatch")
    segment = circle(svg, color)
    segment.setAttribute("data-index", String(index))
    segment.setAttribute("transform", "rotate(-90 60 60)")
  }
  const label = kind !== "heatmap" ? node(button, "span", "dashboard-category") : undefined
  const value = kind !== "heatmap" ? node(button, "strong", "dashboard-value") : undefined
  const track = kind === "bar" ? node(button, "span", "dashboard-bar-track") : undefined
  const fill = track && node(track, "i", "dashboard-bar-fill")
  return { button, segment, label, value, track, fill }
}

export function chartWriter(section: HTMLElement, kind: Chart["kind"]) {
  const root = node(section, "div", "dashboard-chart")
  const ring = kind === "donut" ? node(root, "div", "dashboard-ring") : undefined
  const svg = ring?.appendChild(section.ownerDocument.createElementNS(svgNS, "svg"))
  if (svg) {
    svg.setAttribute("viewBox", "0 0 120 120")
    svg.setAttribute("aria-hidden", "true")
    circle(svg, "var(--dashboard-border,#ccd5d2)")
  }
  const center = ring && node(ring, "div", "dashboard-ring-center")
  const centerValue = center && node(center, "strong", "dashboard-ring-value")
  const centerLabel = center && node(center, "span", "dashboard-ring-label")
  const marks = node(root, "div", "dashboard-marks")
  const scale = kind === "heatmap" ? node(root, "div", "dashboard-heat-scale") : undefined
  const status = node(root, "div", "dashboard-reading")
  status.setAttribute("aria-live", "polite")
  const slots: ReturnType<typeof createMark>[] = []
  let frame: Chart
  let pinned = -1
  let inspected: Element | undefined

  function display(index: number) {
    const item = frame.items[index]
    const active = marks.children[index]
    if (inspected !== active) {
      inspected?.removeAttribute("data-inspected")
      active?.setAttribute("data-inspected", "")
      inspected = active
    }
    if (centerValue && centerLabel) {
      centerValue.textContent = item && frame.kind === "donut" && frame.total > 0
        ? Math.round(100 * item.value / frame.total) + "%" : format.format(frame.kind === "donut" ? frame.total : 0)
      centerLabel.textContent = item ? String(item.label) : "Total"
    }
    if (!frame.items.length) status.textContent = "No observations"
    else if (item) status.textContent = item.label + " · " + format.format(item.value) + (frame.kind === "heatmap" ? " " + frame.measure : "")
    else if (frame.kind === "heatmap") status.textContent = frame.items[0]!.label + " – " + frame.items.at(-1)!.label +
      (frame.rowCount > frame.items.length ? " · latest " + frame.items.length + " of " + frame.rowCount : "")
    else if (frame.kind === "donut") status.textContent = frame.total ? "Share of total" : "No positive total"
    else status.textContent = "Total · " + format.format(frame.total)
  }
  function indexOf(target: EventTarget | null) {
    const index = (target as Element | null)?.closest?.("[data-index]")?.getAttribute("data-index")
    return index == null ? -1 : Number(index)
  }
  root.addEventListener("pointerover", e => { const i = indexOf(e.target); if (i >= 0) display(i) })
  root.addEventListener("pointerleave", () => display(pinned))
  root.addEventListener("focusin", e => {
    const i = indexOf(e.target)
    if (i < 0) return
    if (kind === "heatmap") {
      const prev = marks.querySelector<HTMLButtonElement>('[tabindex="0"]')
      if (prev) prev.tabIndex = -1
      const current = marks.children[i] as HTMLButtonElement
      current.tabIndex = 0
    }
    display(i)
  })
  root.addEventListener("focusout", e => { if (!root.contains(e.relatedTarget as Node | null)) display(pinned) })
  root.addEventListener("click", e => {
    const i = indexOf(e.target)
    if (i < 0) return
    marks.children[pinned]?.setAttribute("aria-pressed", "false")
    pinned = pinned === i ? -1 : i
    marks.children[pinned]?.setAttribute("aria-pressed", "true")
    display(pinned)
    const item = frame.items[i]!
    selectDashboardPoint(section, { panel: frame.title, label: String(item.label), value: item.value })
  })
  marks.addEventListener("keydown", e => {
    const current = indexOf(e.target)
    if (current < 0) return
    const step = frame.kind === "heatmap" ? frame.columns : 1
    const last = frame.items.length - 1
    const positions: Record<string, number> = { ArrowRight:current + 1, ArrowLeft:current - 1,
      ArrowUp:current - step, ArrowDown:current + step, Home:0, End:last }
    if (e.key === "Escape") {
      marks.children[pinned]?.setAttribute("aria-pressed", "false")
      pinned = -1
      display(-1)
      return
    }
    if (!Object.hasOwn(positions, e.key)) return
    e.preventDefault()
    const next = marks.children[Math.min(last, Math.max(0, positions[e.key]!))] as HTMLButtonElement
    next.focus()
  })
  return (next: Chart) => {
    const previous = frame
    const active = section.ownerDocument.activeElement
    const focused = root.contains(active) ? indexOf(active) : -1
    const wasPinned = frame?.items[pinned]?.label
    const wasInspected = frame?.items[indexOf(inspected ?? null)]?.label
    const wasFocused = frame?.items[focused]?.label
    frame = next
    pinned = frame.items.findIndex(item => item.label === wasPinned)
    while (slots.length > frame.items.length) {
      const removed = slots.pop()!
      removed.button.remove()
      removed.segment?.remove()
    }
    let percent = 0
    const low = Math.min(0, ...frame.items.map(p => p.value)), high = Math.max(0, ...frame.items.map(p => p.value))
    if (frame.kind === "heatmap") {
      if (previous?.kind !== "heatmap" || previous.columns !== frame.columns)
        marks.style.gridTemplateColumns = "repeat(" + frame.columns + ", minmax(0,1fr))"
      const caption = frame.items.length ? format.format(frame.low) + " – " + format.format(frame.high) + " " + frame.measure : ""
      if (scale!.textContent !== caption) scale!.textContent = caption
    }
    frame.items.forEach((item, i) => {
      const slot = slots[i] ?? (slots[i] = createMark(kind, marks, svg, i))
      const { button } = slot
      const before = previous?.items[i]
      const pressed = String(i === pinned)
      if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed)
      if (!before || before.label !== item.label || before.value !== item.value) {
        button.setAttribute("aria-label", item.label + ", " + item.value)
        button.title = item.label + " · " + item.value
      }
      if (kind === "heatmap" && frame.kind === "heatmap") {
        const tabIndex = (wasFocused === undefined ? i === 0 : item.label === wasFocused) ? 0 : -1
        if (!before || button.tabIndex !== tabIndex) button.tabIndex = tabIndex
        if (previous?.kind === "heatmap" && before?.value === item.value &&
            previous.high === frame.high && previous.low === frame.low) return
        const level = frame.high === frame.low ? 0.55 : 0.12 + 0.88 * (item.value - frame.low) / (frame.high - frame.low)
        button.style.setProperty("--cell-intensity", String(level))
        return
      }
      if (slot.segment && frame.kind === "donut") {
        const part = frame.total ? 100 * item.value / frame.total : 0
        slot.segment.style.display = part ? "" : "none"
        slot.segment.setAttribute("stroke-dasharray", part + " " + (100 - part))
        slot.segment.setAttribute("stroke-dashoffset", String(-percent))
        percent += part
      }
      if (slot.label!.textContent !== String(item.label)) slot.label!.textContent = String(item.label)
      const number = format.format(item.value)
      if (slot.value!.textContent !== number) slot.value!.textContent = number
      if (slot.track && slot.fill) {
        const {track, fill} = slot
        const range = high - low || 1
        track.style.setProperty("--zero", 100 * -low / range + "%")
        fill.style.transformOrigin = item.value < 0 ? "right" : "left"
        fill.style.left = 100 * (Math.min(0, item.value) - low) / range + "%"
        fill.style.width = 100 * Math.abs(item.value) / range + "%"
      }
    })
    const hoverIndex = frame.items.findIndex(item => item.label === wasInspected)
    const focusIndex = frame.items.findIndex(item => item.label === wasFocused)
    display(focusIndex >= 0 ? focusIndex : hoverIndex >= 0 ? hoverIndex : pinned)
    if (focused >= 0 && marks.children.length) {
      const button = slots[Math.max(0, focusIndex)]!.button
      if (kind === "heatmap") button.tabIndex = 0
      button.focus()
    }
  }
}
