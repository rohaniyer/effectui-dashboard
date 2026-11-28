import type { HistogramFrame, ScatterFrame, StackedFrame } from "./distributions.js"
import { selectDashboardPoint } from "./selection.js"

type Plot = HistogramFrame | ScatterFrame | StackedFrame
interface Mark { label: string; value: number; reading: string; height: number; left?: number; parts?: readonly number[] }
const number = new Intl.NumberFormat("en-US", {maximumFractionDigits:2})
const fallback = ["#26604e","#c07846","#688bac","#946788","#888049","#4b8e91","#ad586b","#717581"]
const color = (i: number) => "var(--dashboard-series-" + (i + 1) + "," + fallback[i]! + ")"
const position = (n: number, low: number, high: number) => low === high ? 50 : 100 * (n - low) / (high - low)

function plotData(frame: Plot) {
  let marks: Mark[]
  let left: string, right: string, range: string, caption: string
  let series: readonly string[] = []
  switch (frame.kind) {
    case "histogram": {
      const peak = Math.max(0, ...frame.bins.map(b => b.count))
      marks = frame.bins.map((b, i) => {
        const label = b.low === b.high ? String(b.low) : "[" + b.low + ", " + b.high + (i === frame.bins.length - 1 ? "]" : ")")
        return {label,value:b.count,reading:label + " · " + b.count + " observations",height:100 * b.count / (peak || 1)}
      })
      left = number.format(frame.bins[0]?.low ?? 0); right = number.format(frame.bins.at(-1)?.high ?? 0)
      range = "0–" + peak + " observations"; caption = frame.field + " · " + frame.total + " observations"
      break
    }
    case "scatter": {
      const [x0,x1,y0,y1] = frame.bounds
      marks = frame.points.map(p => ({label:String(p.label),value:p.y,reading:p.label + " · " + frame.x + " " + p.x + " · " + frame.y + " " + p.y,
        left:position(p.x,x0,x1),height:position(p.y,y0,y1)}))
      left = frame.x + " " + number.format(x0); right = number.format(x1)
      range = frame.y + " " + number.format(y0) + "–" + number.format(y1)
      caption = marks.length + " of " + frame.total + " observations"
      break
    }
    case "stacked":
      series = frame.series
      marks = frame.buckets.map(b => ({label:String(b.label),value:b.sum,height:100 * b.sum / (frame.peak || 1),parts:b.parts,
        reading:b.label + " · " + b.parts.map((n,i) => series[i] + " " + n).join(" / ")}))
      left = String(frame.buckets[0]?.label ?? ""); right = String(frame.buckets.at(-1)?.label ?? "")
      range = "0–" + number.format(frame.peak); caption = "Latest " + marks.length + " of " + frame.total + " observations"
  }
  return {marks,left,right,range,caption,series}
}
function add<K extends keyof HTMLElementTagNameMap>(el: Element, tag: K, cls: string) {
  const node = el.ownerDocument.createElement(tag)
  node.className = cls
  return el.appendChild(node)
}
export function distributionWriter(section: HTMLElement) {
  const root = add(section,"div","dashboard-distribution")
  const range = add(root,"span","dashboard-axis-range")
  const canvas = add(root,"div","dashboard-graph")
  const axis = add(root,"div","dashboard-axis")
  const left = add(axis,"span",""), right = add(axis,"span","")
  const legend = add(root,"div","dashboard-series-key")
  const status = add(root,"div","dashboard-reading")
  status.setAttribute("aria-live","polite")
  let data: ReturnType<typeof plotData>
  let title = "", current = -1, pinned = -1, tabStop = 0
  let series: readonly string[] | undefined

  function inspect(index: number) {
    const buttons = canvas.children
    if (current !== index) {
      buttons[current]?.removeAttribute("data-inspected")
      buttons[index]?.setAttribute("data-inspected","")
      current = index
    }
    const reading = data.marks[index]?.reading ?? (data.marks.length ? data.caption : "No observations")
    if (status.textContent !== reading) status.textContent = reading
  }
  function indexFor(event: Event) {
    const button = (event.target as Element).closest<HTMLButtonElement>("button[data-index]")
    return button ? Number(button.dataset.index) : -1
  }
  canvas.onpointerover = e => { const i = indexFor(e); if (i >= 0) inspect(i) }
  canvas.onpointerleave = () => inspect(pinned)
  canvas.addEventListener("focusin", e => { const i = indexFor(e); if (i >= 0) {
    const old = canvas.children[tabStop] as HTMLButtonElement | undefined
    if (old) old.tabIndex = -1
    tabStop = i; (canvas.children[i] as HTMLButtonElement).tabIndex = 0; inspect(i)
  } })
  canvas.addEventListener("focusout", e => { if (!canvas.contains(e.relatedTarget as Node | null)) inspect(pinned) })
  canvas.onclick = e => {
    const i = indexFor(e), item = data.marks[i]
    if (!item) return
    canvas.children[pinned]?.setAttribute("aria-pressed","false")
    pinned = pinned === i ? -1 : i
    canvas.children[pinned]?.setAttribute("aria-pressed","true")
    inspect(pinned)
    selectDashboardPoint(section,{panel:title,label:item.label,value:item.value})
  }
  canvas.onkeydown = e => {
    const i = indexFor(e)
    if (i < 0) return
    const end = data.marks.length - 1
    const keys: Record<string,number> = {Home:0,End:end,ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i+1,ArrowDown:i-1}
    if (e.key === "Escape") { canvas.children[pinned]?.setAttribute("aria-pressed","false"); pinned = -1; inspect(-1); return }
    if (!Object.hasOwn(keys,e.key)) return
    e.preventDefault()
    ;(canvas.children[Math.max(0,Math.min(end,keys[e.key]!))] as HTMLElement).focus()
  }
  return (frame: Plot) => {
    const previous = data
    const saved = previous?.marks[pinned]?.label
    const hovered = data?.marks[current]?.label
    title = frame.title; data = plotData(frame)
    pinned = saved === undefined ? -1 : data.marks.findIndex(m => m.label === saved)
    tabStop = Math.max(0,Math.min(tabStop,data.marks.length-1))
    const hasMarks = data.marks.length > 0
    if (range.textContent !== (hasMarks ? data.range : "")) range.textContent = hasMarks ? data.range : ""
    if (left.textContent !== (hasMarks ? data.left : "")) left.textContent = hasMarks ? data.left : ""
    if (right.textContent !== (hasMarks ? data.right : "")) right.textContent = hasMarks ? data.right : ""
    if (series?.join("/") !== data.series.join("/")) {
      series = data.series; legend.replaceChildren()
      series.forEach((name,i) => { const key = add(legend,"span",""); add(key,"i","").style.background = color(i); key.append(name) })
    }
    while (canvas.children.length > data.marks.length) canvas.lastElementChild!.remove()
    data.marks.forEach((m,i) => {
      const before = previous?.marks[i]
      let button = canvas.children[i] as HTMLButtonElement | undefined
      if (!button) {
        button = add(canvas, "button", "dashboard-plot-mark")
        button.type = "button"
        button.dataset.index = String(i)
        add(button, "span", "dashboard-plot-ink")
      }
      const tabIndex = i === tabStop ? 0 : -1
      if (!before || button.tabIndex !== tabIndex) button.tabIndex = tabIndex
      const pressed = String(i === pinned)
      if (button.getAttribute("aria-pressed") !== pressed) button.setAttribute("aria-pressed", pressed)
      if (before?.reading !== m.reading) {
        button.title = m.reading
        button.setAttribute("aria-label", m.reading)
      }
      if (before?.height !== m.height) button.style.setProperty("--level", m.height + "%")
      if (before?.left !== m.left && m.left !== undefined) button.style.left = m.left + "%"
      if (m.parts) {
        const ink = button.firstElementChild!
        while (ink.children.length > m.parts.length) ink.lastElementChild!.remove()
        m.parts.forEach((value,j) => {
          let part = ink.children[j] as HTMLElement | undefined
          if (!part) {
            part = add(ink, "i", "")
            part.style.background = color(j)
          }
          if (before?.value !== m.value || before.parts?.[j] !== value)
            part.style.height = 100 * value / (m.value || 1) + "%"
        })
      }
    })
    const activeIndex = hovered === undefined ? -1 : data.marks.findIndex(m => m.label === hovered)
    inspect(activeIndex >= 0 ? activeIndex : pinned)
  }
}
