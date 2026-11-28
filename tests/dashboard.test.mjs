import { test } from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"
import { defineDashboard, readDashboard, prepareDashboard, limits, DashboardError } from "effect-ui-dashboard"
import { registerDashboardElement, dashboard_tag } from "effect-ui-dashboard/element"
import { definition, fixture } from "../benchmarks/fixture.mjs"

test("a saved definition round trips and detaches from its author", () => {
  const original = JSON.parse(JSON.stringify(definition))
  const next = defineDashboard(original)
  original.panels[0].sum = "missing"
  assert.deepEqual(next, readDashboard(JSON.stringify(next)))
  assert.equal(next.panels[0].sum, "runs")
  assert.throws(() => { next.fields.runs = "text" })
})
test("rejects invalid descriptors at the boundary", () => {
  for (const change of [
    { version: 2 }, { source: "constructor" }, { fields: { constructor: "text" } },
    { title: "" }, { panels: [] }, { panels: Array(13).fill(definition.panels[0]) },
    { panels: [{ kind: "script", title: "X" }] }, { debug: true },
    { panels: [{ kind: "metric", title: "X", sum: "day" }] },
    { panels: [{ ...definition.panels[2], columns: ["day", "day"] }] },
    { panels: [{ ...definition.panels[2], limit: limits.table_rows + 1 }] },
    { panels: [{ ...definition.panels[1], x: "missing" }] },
  ]) assert.throws(() => readDashboard(JSON.stringify({ ...definition, ...change })), DashboardError)
  assert.throws(() => readDashboard("{"), DashboardError)
  assert.throws(() => readDashboard(" ".repeat(limits.spec_chars + 1)), DashboardError)
})
test("source rows fail closed before rendering, including numeric bounds and accessors", () => {
  for (const runs of [null, "1", NaN, Infinity, -Infinity, limits.number_abs + 1])
    assert.throws(() => prepareDashboard(definition, [{ day: "D", runs, failed: 0 }]), DashboardError)
  let calls = 0
  const row = { day: "D", get runs() { calls++; return 1 }, failed: 0 }
  assert.throws(() => prepareDashboard(definition, [row]), DashboardError)
  assert.equal(calls, 0)
  assert.throws(() => prepareDashboard(definition, Array(2)), DashboardError)
  assert.throws(() => prepareDashboard(definition, Array(limits.rows + 1)), DashboardError)
  assert.throws(() => prepareDashboard({}, []), DashboardError)
})
test("projection validates table overflow and unused fields while preserving full-window results", () => {
  const limit = 2
  const spec = defineDashboard({
    ...definition,
    fields: { ...definition.fields, note: "text", unusedCount: "number", unusedText: "text" },
    panels: [
      definition.panels[0], definition.panels[1],
      { ...definition.panels[2], columns: ["failed", "note"], limit },
    ],
  })
  const rows = fixture(8).map((row, i) => ({
    ...row, runs: i === 6 ? 99 : 1, note: "Note " + i, unusedCount: 0, unusedText: "",
  }))
  for (const [index, field, value, kind] of [
    [limit, "failed", limits.number_abs + 1, "number"],
    [limit, "note", "x".repeat(limits.text_chars + 1), "text"],
    [0, "unusedCount", null, "number"],
    [0, "unusedText", 7, "text"],
  ]) {
    const invalid = rows.slice()
    invalid[index] = { ...rows[index], [field]: value }
    assert.throws(() => prepareDashboard(spec, invalid), {
      name: DashboardError.name, message: `invalid ${kind} at row ${index}.${field}`,
    })
  }
  const [metric, line, table] = prepareDashboard(spec, rows, { plotWidth: 12 }).panels
  assert.deepEqual(table.rows, [[0, "Note 0"], [1, "Note 1"]])
  assert.equal(table.total, 8)
  assert.equal(metric.value, 106)
  assert.deepEqual(line.points.map(p => [p.label, p.value]), [
    ["Day 1", 1], ["Day 2", 1], ["Day 7", 99], ["Day 8", 1],
  ])
})
test("empty, singleton, negative, and constant series produce finite paths", () => {
  const empty = prepareDashboard(definition, []).panels
  assert.equal(empty[0].value, 0)
  assert.equal(empty[1].path, "")
  assert.deepEqual(empty[2].rows, [])
  for (const runs of [[5], [-2,-2], [-50,-10,0]]) {
    const panels = prepareDashboard(definition, runs.map((v,i) => ({ day: String(i), runs: v, failed: 0 }))).panels
    assert.doesNotMatch(panels[1].path, /NaN|Infinity/)
    assert.equal(panels[0].value, runs.reduce((a,b) => a+b, 0))
  }
})
test("chart and table stay bounded, sums use every row, and spikes survive sampling", () => {
  for (const n of [2, 241, 242, 243, 499, 2048, limits.rows]) {
    const rows = fixture(n).map(r => ({ ...r, runs: 0 }))
    rows[Math.floor((n-1)/2)].runs = 900
    rows[n-1].runs = -100
    const panels = prepareDashboard(definition, rows).panels
    assert.equal(panels[0].value, 800)
    assert.ok(panels[1].path.split("L").length <= limits.chart_points)
    assert.ok(panels[1].points.length <= limits.chart_points)
    assert.ok(Object.isFrozen(panels[1].points))
    assert.equal(panels[1].points.at(-1).value, -100)
    assert.equal(panels[1].points.at(-1).label, rows.at(-1).day)
    assert.ok(panels[1].points.some(p => p.value === 900))
    assert.match(panels[1].path, /[ML][0-9]+ 4(?: |$)/)
    assert.match(panels[1].path, /L1000 156$/)
    assert.equal(panels[2].rows.length, Math.min(n,25))
    assert.equal(panels[2].total, n)
  }
})
test("browser element retains table nodes, handles shorter and replaced layouts, treats cell text literally", () => {
  const dom = new JSDOM("<body></body>")
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.customElements = dom.window.customElements
  const document = dom.window.document
  const el = document.body.appendChild(document.createElement(dashboard_tag))
  el.snapshot = prepareDashboard(definition, fixture(30))
  registerDashboardElement()
  registerDashboardElement()
  const first = el.querySelector("td")
  assert.equal(el.querySelectorAll("tbody tr").length, 25)
  const rows = fixture(3)
  rows[0].day = "<img src=x>"
  el.snapshot = prepareDashboard(definition, rows)
  assert.equal(el.querySelector("td"), first)
  assert.equal(first.textContent, "<img src=x>")
  assert.equal(el.querySelector("img"), null)
  assert.equal(el.querySelectorAll("tbody tr").length, 3)
  el.snapshot = prepareDashboard(definition, [])
  assert.equal(el.querySelector(".dashboard-plot").tabIndex, -1)
  assert.equal(el.querySelector(".dashboard-inspection").hidden, true)
  el.snapshot = prepareDashboard(definition, rows.slice(0, 1))
  const point = el.querySelector("[role=slider]")
  point.focus()
  assert.equal(point.getAttribute("aria-valuemax"), "1")
  assert.equal(el.querySelector(".dashboard-tip span").textContent, "<img src=x>")
  assert.equal(el.querySelector("img"), null)
  assert.throws(() => { el.snapshot = { panels: [] } }, DashboardError)
  const only = readDashboard(JSON.stringify({ ...definition, panels: [definition.panels[2]] }))
  el.remove()
  el.snapshot = prepareDashboard(only, [])
  document.body.append(el)
  assert.equal(el.querySelectorAll("section").length, 1)
  assert.equal(el.querySelectorAll("tbody tr").length, 0)
  assert.equal(el.querySelector("small").textContent, "0 of 0 rows")
  dom.window.close()
  delete globalThis.HTMLElement
  delete globalThis.customElements
})
