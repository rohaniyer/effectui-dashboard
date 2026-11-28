import { prepareDashboard } from "effect-ui-dashboard"
import { definition, fixture } from "./fixture.mjs"

function check(actual, expected, name) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error("Output mismatch: " + name)
}
function verify(host, frame) {
  const [metric, line, table] = frame.panels
  check(host.querySelector("h2")?.textContent, frame.title, "heading")
  check(Array.from(host.querySelectorAll("h3"), x => x.textContent), frame.panels.map(p => p.title), "panels")
  check(host.querySelector("output")?.textContent, String(metric.value), "sum")
  check(host.querySelector("path")?.getAttribute("d"), line.path, "line")
  check(host.querySelector("svg")?.getAttribute("aria-label"), line.title + ". " + line.extent, "axis")
  check(Array.from(host.querySelectorAll("th"), x => x.textContent), table.columns, "columns")
  check(Array.from(host.querySelectorAll("tbody tr"), tr => Array.from(tr.cells, c => c.textContent)),
    table.rows.map(row => row.map(String)), "cells")
  check(host.querySelector("section:last-child small")?.textContent,
    table.rows.length + " of " + table.total + " rows", "row count")
}
function ready(host, frame) {
  const target = String(frame.panels[0].value)
  if (host.querySelector("output")?.textContent === target) return
  return new Promise((resolve, reject) => {
    const observer = new MutationObserver(() => {
      if (host.querySelector("output")?.textContent === target) { stop(); resolve() }
    })
    const timer = setTimeout(() => { stop(); reject(new Error("No matching dashboard commit within 5 seconds")) }, 5000)
    function stop() { observer.disconnect(); clearTimeout(timer) }
    observer.observe(host, { subtree: true, childList: true, characterData: true })
  })
}
function stats(samples) {
  const ordered = [...samples].sort((a,b) => a-b)
  const at = p => Number(ordered[Math.ceil(p * ordered.length) - 1].toFixed(3))
  return { p50_ms: at(0.5), p95_ms: at(0.95) }
}
export async function benchmark(adapters, progress = () => {}) {
  const sources = [fixture(10000), fixture(10000, 1), fixture(1000, 1)]
  const expected = sources.map(rows => prepareDashboard(definition, rows))
  const warmup = 8, samples = 48
  const names = Object.keys(adapters)
  const operations = ["mount", "refresh", "filter"]
  const raw = Object.fromEntries(names.map(name => [name, { mount: [], refresh: [], filter: [] }]))
  for (let repeat = 0; repeat < warmup + samples; repeat++) {
    for (let index = 0; index < names.length; index++) {
      const name = names[(index + repeat) % names.length]
      const host = document.body.appendChild(document.createElement("div"))
      let mounted
      try {
        for (let i = 0; i < operations.length; i++) {
          const start = performance.now()
          mounted ??= adapters[name].mount(host)
          const frame = prepareDashboard(definition, sources[i])
          mounted.write(frame)
          const pending = ready(host, expected[i])
          if (pending) await pending
          const elapsed = performance.now() - start
          verify(host, expected[i])
          if (repeat >= warmup) raw[name][operations[i]].push(elapsed)
        }
      } finally { try { mounted?.close() } finally { host.remove() } }
    }
    progress(repeat + 1, warmup + samples)
    // Yield between blocks in a browser so the page remains interactive.
    if (repeat % 4 === 3) await new Promise(resolve => setTimeout(resolve, 0))
  }
  const summary = Object.fromEntries(names.map(name => [name, Object.fromEntries(
    operations.map(op => [op, stats(raw[name][op])]))]))
  return { warmup, samples, source_rows: sources.map(r => r.length), visible_rows: 25, summary, raw }
}
