import test from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"
import { DashboardError, defineDashboard, prepareDashboard } from "effect-ui-dashboard"
import { registerDashboardElement, dashboard_tag } from "effect-ui-dashboard/element"

const spec = panels => defineDashboard({
  version: 1, title: "Telemetry", source: "samples", fields: { day: "text", a: "number", b: "number" }, panels,
})
const panels = [
  { kind: "histogram", title: "Distribution", field: "a", bins: 3 },
  { kind: "scatter", title: "Sensor pair", x: "a", y: "b", label: "day" },
  { kind: "stacked", title: "Combined readings", x: "day", series: ["a", "b"] },
]
const rows = Array.from({length: 800}, (_, i) => ({ day: String(i), a: i, b: i % 7 }))

test("histograms count the maximum, handle constant windows, and validate bin limits", () => {
  const dashboard = spec([panels[0]])
  const counts = input => prepareDashboard(dashboard, input).panels[0].bins.map(bin => bin.count)
  assert.deepEqual(counts([]), [])
  assert.deepEqual(counts(rows.map(row => ({ ...row, a: 3 }))), [800])
  assert.deepEqual(counts(rows.slice(0, 4)), [1, 1, 2])
  const edges = [-7, -7 + 8 / 3, 1].map((a, i) => ({ ...rows[i], a }))
  assert.deepEqual(counts(edges), [1, 1, 1])
  assert.throws(() => spec([{ ...panels[0], bins: 1 }]), DashboardError)
  assert.throws(() => spec([{ ...panels[0], bins: 25 }]), DashboardError)
})

test("scatter bounds include unplotted outliers and stacks retain the latest 48 labeled totals", () => {
  const dashboard = spec(panels.slice(1))
  const input = rows.map(row => row.day === "1" ? { ...row, b: 9999 } : row)
  const [thin, stacked] = prepareDashboard(dashboard, input, { plotWidth: 100 }).panels
  const wide = prepareDashboard(dashboard, input, { plotWidth: 900 }).panels[0]
  assert.ok(thin.points.length < wide.points.length && wide.points.length <= 242)
  assert.equal(thin.points[0].label, "0")
  assert.equal(thin.points.at(-1).label, "799")
  assert.ok(!thin.points.some(p => p.y === 9999))
  assert.deepEqual(thin.bounds, [0, 799, 0, 9999])
  assert.equal(stacked.buckets.length, 48)
  assert.equal(stacked.buckets[0].label, "752")
  for (const { label, parts, sum } of stacked.buckets) {
    assert.deepEqual(parts, [Number(label), Number(label) % 7])
    assert.equal(sum, parts[0] + parts[1])
  }
  assert.throws(() => prepareDashboard(dashboard, [{ day: "bad", a: 5, b: -2 }]), DashboardError)
})

test("entrances run on first nonempty visibility and explicit replay, and honor reduced motion", () => {
  const dom = new JSDOM("<body></body>", { pretendToBeVisual: true })
  const win = dom.window
  let observer
  class Observer {
    targets = new Set()
    constructor(callback) { this.callback = callback; observer = this }
    observe(panel) { this.targets.add(panel) }
    unobserve(panel) { this.targets.delete(panel) }
    disconnect() { this.targets.clear() }
    show() { this.callback([...this.targets].map(target => ({ target, isIntersecting: true }))) }
  }
  const media = new win.EventTarget()
  media.matches = false
  win.matchMedia = () => media
  win.IntersectionObserver = Observer
  const animations = []
  win.Element.prototype.animate = function(frames, options) {
    const animation = { target: this, frames, options, cancel() { this.cancelled = true; this.oncancel?.() } }
    animations.push(animation)
    return animation
  }
  globalThis.HTMLElement = win.HTMLElement
  globalThis.customElements = win.customElements
  try {
    registerDashboardElement()
    const board = win.document.body.appendChild(win.document.createElement(dashboard_tag))
    const dashboard = spec(panels)
    board.snapshot = prepareDashboard(dashboard, rows.slice(0, 12))
    assert.equal(animations.length, 0)
    board.snapshot = prepareDashboard(dashboard, [])
    observer.show()
    assert.equal(animations.length, 0)
    board.snapshot = prepareDashboard(dashboard, rows.slice(0, 12))
    observer.show()
    const first = animations.length
    assert.equal(first, 3 + 12 + 12)
    for (const {kind} of panels) assert.ok(animations.some(a => a.target.closest('[data-panel="' + kind + '"]')))
    board.snapshot = prepareDashboard(dashboard, rows.slice(1, 13))
    observer.show()
    assert.equal(animations.length, first)
    board.replayAnimations()
    observer.show()
    assert.equal(animations.length, 2 * first)
    media.matches = true
    media.dispatchEvent(new win.Event("change"))
    assert.ok(animations.every(a => a.cancelled))
    board.replayAnimations()
    observer.show()
    assert.equal(animations.length, 2 * first)
    media.matches = false
    board.snapshot = prepareDashboard(dashboard, rows)
    board.replayAnimations()
    observer.show()
    assert.equal(animations.length - 2 * first, 3 + 1 + 48)
    board.remove()
    assert.ok(animations.every(a => a.cancelled))
    assert.equal(observer.targets.size, 0)
  } finally {
    dom.window.close()
    delete globalThis.HTMLElement
    delete globalThis.customElements
  }
})

test("live changes and resized windows match a fresh chart, with one keyboard stop per heatmap", () => {
  const dom = new JSDOM("<body></body>")
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.customElements = dom.window.customElements
  try {
    registerDashboardElement()
    const doc = dom.window.document
    const board = doc.body.appendChild(doc.createElement(dashboard_tag))
    const dashboard = spec([...panels, {kind:"heatmap",title:"Daily readings",x:"day",y:"a",columns:4}])
    const base = rows.slice(0, 14)
    for (const window of [base, base.map((row,i) => i === 5 ? {...row,a:row.b,b:row.a} : row),
      base.slice(2,8), [], [...base].reverse()]) {
      const frame = prepareDashboard(dashboard, window)
      const fresh = doc.body.appendChild(doc.createElement(dashboard_tag))
      board.snapshot = frame
      fresh.snapshot = frame
      function visible(root) {
        return [...root.querySelectorAll("section")].map(section => ({
          text: section.textContent,
          marks: [...section.querySelectorAll("button")].map(mark => [
            mark.title, mark.tabIndex, mark.getAttribute("aria-label"), mark.getAttribute("aria-pressed"),
            mark.style.getPropertyValue("--level"), mark.style.getPropertyValue("--cell-intensity"), mark.style.left,
            [...mark.querySelectorAll("i")].map(part => part.style.height),
          ]),
        }))
      }
      assert.deepEqual(visible(board), visible(fresh))
      fresh.remove()
    }
    const cells = [...board.querySelectorAll("[data-panel=heatmap] button")]
    cells[1].focus()
    assert.deepEqual(cells.filter(cell => cell.tabIndex === 0), [cells[1]])
  } finally {
    dom.window.close()
    delete globalThis.HTMLElement
    delete globalThis.customElements
  }
})
