import { createDashboardFeed, prepareDashboard } from "effect-ui-dashboard"
import { dashboard, default_period, survey_days } from "../examples/run-health/src/data.ts"
import { initialReadings, simulatedReadings } from "../examples/run-health/src/feed.ts"
import { registerYieldChart } from "../examples/run-health/src/yield-chart.ts"
import { applyDashboardTheme } from "../packages/dashboard/src/theme.ts"
import { verifyPanels } from "./traverse-verify.mjs"

const burstSize = 32, warmup = 6, samples = 36
const format = new Intl.NumberFormat("en-US")
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))

function settings() {
  if (innerWidth !== 1280 || innerHeight !== 900 || !matchMedia("(prefers-reduced-motion: reduce)").matches)
    throw new Error("Traverse requires a 1280 × 900 viewport and prefers-reduced-motion: reduce")
}

function hover(host, index) {
  const chart = host.querySelector('[data-panel="bar"] .dashboard-chart')
  const buttons = chart.querySelectorAll("button")
  if (index >= 0) buttons[index].dispatchEvent(new PointerEvent("pointerover", { bubbles: true }))
  else {
    buttons[2].dispatchEvent(new PointerEvent("pointerout", { bubbles: true, relatedTarget: host }))
    chart.dispatchEvent(new PointerEvent("pointerleave"))
  }
}

function verifyReading(host, bar, index) {
  const expected = index < 0 ? "Total · " + format.format(bar.total) :
    bar.items[index].label + " · " + format.format(bar.items[index].value)
  const actual = host.querySelector('[data-panel="bar"] .dashboard-reading')?.textContent
  if (actual !== expected) throw new Error("Hover expected " + expected + ", got " + actual)
}

function summarize(values) {
  const sorted = [...values].sort((a,b) => a-b)
  const middle = (sorted.length - 1) / 2
  return { samples: sorted.length, median_ms: (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2,
    p95_ms: sorted[Math.ceil(.95 * sorted.length) - 1] }
}

async function measure(adapter, host) {
  const mounted = adapter.mount(host)
  let commits = 0
  const feed = createDashboardFeed({ publish(frame) { mounted.write(frame); commits++ },
    onError(error) { throw error } })
  const raw = { burst_commit_ms: [], hover_dispatch_ms: [], burst_frame_interval_ms: [], hover_frame_interval_ms: [] }
  try {
    const initial = prepareDashboard(dashboard, survey_days(default_period, "All stations", initialReadings))
    mounted.write(initial)
    await mounted.ready?.()
    applyDashboardTheme(host, initial.theme)
    host.querySelectorAll("[data-panel]").forEach((panel, index) => applyDashboardTheme(panel, initial.panels[index].theme))
    verifyPanels(host, initial)
    for (let i = 0; i < warmup + samples; i++) {
      settings()
      const packets = Array.from({length:burstSize}, (_,j) => simulatedReadings(i * burstSize + j + 1))
      const station = i % 2 === 0 ? "All stations" : "Saddle"
      const rows = readings => survey_days(default_period, station, readings)
      const expected = prepareDashboard(dashboard, rows(packets.at(-1)))
      const bar = expected.panels.find(panel => panel.kind === "bar")
      // A fresh frame starts each trace. Complete all checks after its ending callback.
      const frameStart = await nextFrame()
      const start = performance.now()
      for (const packet of packets) feed.push(dashboard, () => rows(packet))
      feed.flush()
      const commit = performance.now() - start
      const interval = (await nextFrame()) - frameStart
      if (commits !== i + 1) throw new Error("Expected one DOM commit per burst")
      verifyPanels(host, expected)
      verifyReading(host, bar, -1)
      for (const index of [0, 1, 2, -1]) {
        const before = await nextFrame()
        const hoverStart = performance.now()
        hover(host, index)
        const dispatch = performance.now() - hoverStart
        const hoverInterval = (await nextFrame()) - before
        verifyReading(host, bar, index)
        if (i >= warmup) {
          raw.hover_dispatch_ms.push(dispatch)
          raw.hover_frame_interval_ms.push(hoverInterval)
        }
      }
      if (i >= warmup) {
        raw.burst_commit_ms.push(commit)
        raw.burst_frame_interval_ms.push(interval)
      }
    }
    return { raw, summary: Object.fromEntries(Object.entries(raw).map(([key, values]) => [key, summarize(values)])),
      verified: { panels_per_commit: 12, commits: commits + 1, hover_transitions_per_burst: 4 } }
  } finally {
    feed.close()
    mounted.close()
  }
}

export async function traverseBenchmark(adapters, progress) {
  settings()
  registerYieldChart()
  const renderers = {}
  for (const [name, adapter] of Object.entries(adapters)) {
    progress(name)
    const host = document.body.appendChild(document.createElement("main"))
    host.className = "traverse-host"
    try { renderers[name] = await measure(adapter, host) }
    catch (error) { throw new Error(name + ": " + error.message, { cause: error }) }
    finally { host.remove() }
  }
  return { userAgent: navigator.userAgent, viewport: [innerWidth,innerHeight], devicePixelRatio,
    reduced_motion: true, warmup, samples, updates_per_burst: burstSize, stations: ["All stations","Saddle"],
    hover_targets: ["Basecamp","Saddle","Lookout","leave"], renderers,
    unavailable: { ...(!adapters.openui && {openui: "Excluded by --allow-missing-openui"}),
      effect_ui_host: "Standalone dashboard element only",
      paint: "Requires an external browser trace" } }
}
