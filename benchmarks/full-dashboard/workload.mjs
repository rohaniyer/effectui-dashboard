import { prepareDashboard } from "effect-ui-dashboard"
import { dashboard } from "../../examples/run-health/src/data.ts"
import { registerYieldChart } from "../../examples/run-health/src/yield-chart.ts"
import { verifyPanels } from "../traverse-verify.mjs"

const rows = Array.from({ length: 10000 }, (_, i) => {
  const station = i % 3
  const samples = i >= 9997 ? 8000 + i : 1 + ((i * 31 + Math.floor(i / 11)) % 187)
  const rock = Math.floor(samples / 3), soil = Math.floor(samples / 4)
  return { Date: "Row " + (i + 1), Samples: samples, Distance: 1 + i * 7 % 29,
    Flags: Number(i % 17 === 0), Basecamp: station === 0 ? samples : 0,
    Saddle: station === 1 ? samples : 0, Lookout: station === 2 ? samples : 0,
    Rock: rock, Soil: soil, Water: samples - rock - soil }
})
const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())))

function verify(host, frame, input) {
  verifyPanels(host, frame)
  const sum = input.reduce((n, row) => n + row.Samples, 0)
  const final = input.at(-1)
  if (host.querySelector("output").textContent !== String(sum) ||
      !host.querySelector('[data-panel="line"] small').textContent.includes(final.Date) ||
      !host.querySelector('[data-panel="heatmap"] button:last-of-type') ||
      ![...host.querySelectorAll('[data-panel="heatmap"] button')].some(b => b.getAttribute("aria-label") === final.Date + ", " + final.Distance))
    throw new Error("Late row or aggregate mismatch")
}

export async function run(adapter) {
  const host = document.querySelector("main"), select = document.querySelector("select")
  const start = performance.now()
  registerYieldChart()
  const mounted = adapter.mount(host)
  const initial = prepareDashboard(dashboard, rows)
  mounted.write(initial)
  await mounted.ready?.()
  const commit = performance.now()
  const frameTime = await nextFrame()
  verify(host, initial, rows)
  let filtered, updated
  select.onchange = () => {
    filtered = rows.filter(row => row[select.value] > 0)
    updated = prepareDashboard(dashboard, filtered)
    mounted.write(updated)
  }
  await nextFrame()
  const change = performance.now()
  select.value = "Saddle"
  select.dispatchEvent(new Event("change", { bubbles: true }))
  await mounted.ready?.()
  const done = performance.now()
  const next = await nextFrame()
  verify(host, updated, filtered)
  if (filtered.length !== 3333) throw new Error("Station count mismatch")
  return { navigation: commit, mount: commit - start, filter: done - change,
    mountFrame: frameTime - start, filterFrame: next - change }
}
