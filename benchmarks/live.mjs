// Time application work only. Step the animation callback explicitly so display refresh rate does not enter the result.
import { JSDOM } from "jsdom"
import { readFile,writeFile } from "node:fs/promises"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
const previewArgument = process.argv.indexOf("--preview")
const preview = previewArgument === -1 ? new URL("../examples/run-health/preview.html", import.meta.url) : process.argv[previewArgument + 1]
const html = await readFile(preview, "utf8")
const alternateStations = process.argv.includes("--alternate-stations")
const diagnostics = process.argv.includes("--diagnostics")
const callbacks = new Map()
let id = 0
const dom = new JSDOM(html,{runScripts:"dangerously",pretendToBeVisual:true,beforeParse(win) {
  win.requestAnimationFrame = cb => {callbacks.set(++id,cb); return id}
  win.cancelAnimationFrame = id => callbacks.delete(id)
}})
const {document,CustomEvent} = dom.window
const toolbar=document.querySelector("traverse-toolbar"), board=document.querySelector("effect-ui-dashboard")
const source=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(board),"snapshot")
let writes=0
Object.defineProperty(board,"snapshot",{get(){return source.get.call(this)},set(frame){writes++;source.set.call(this,frame)}})
const base=board.snapshot.panels[0].value
const times = []
const state = createHash("sha256")
function burst(repeat) {
  for (let i = 1; i <= 32; i++) toolbar.dispatchEvent(new CustomEvent("readings-received", {bubbles:true,
    detail: {readings: {Basecamp:32 * repeat + i, Saddle:0, Lookout:0}}}))
  if (alternateStations) toolbar.dispatchEvent(new CustomEvent("station-selected", {bubbles:true,
    detail: {station: repeat % 2 === 0 ? "Saddle" : "All stations"}}))
  assert.equal(callbacks.size, 1)
  for (const cb of [...callbacks.values()]) cb(performance.now())
}
function capture() {
  // Include accessible names, chart geometry, actual visible text and the complete projected frame.
  state.update(JSON.stringify(board.snapshot))
  for (const panel of board.querySelectorAll("[data-panel]")) {
    state.update(panel.textContent)
    for (const el of panel.querySelectorAll("button,path,circle,i,.dashboard-plot-ink,.dashboard-plot")) {
      state.update(JSON.stringify([el.localName, el.tabIndex, el.getAttribute("aria-label"), el.getAttribute("aria-pressed"),
        el.getAttribute("d"), el.getAttribute("stroke-dasharray"), el.getAttribute("stroke-dashoffset"), el.getAttribute("title"),
        Array.from(el.style).sort().map(key => [key,el.style.getPropertyValue(key)])]))
    }
  }
}
try {
  for (let repeat = 0; repeat < 108; repeat++) {
    const before = writes
    const start = performance.now()
    burst(repeat)
    await Promise.resolve()
    const elapsed = performance.now() - start
    assert.equal(writes - before, 1)
    const total = board.snapshot.panels[0].value
    if (!alternateStations || repeat % 2 === 1) assert.equal(total, base + 32 * (repeat + 1))
    else {
      assert.equal(document.querySelector("#station-filter").value, "Saddle")
      const table = board.snapshot.panels.find(panel => panel.kind === "table")
      assert.equal(total, table.rows.reduce((sum, row) => sum + row[1], 0))
    }
    assert.ok(document.querySelector("traverse-yield strong").textContent)
    if (repeat >= 8) times.push(elapsed)
  }
  assert.equal(board.snapshot.panels.length, 12)
  const sorted = [...times].sort((a,b) => a - b)
  const result = {environment:"Node "+process.version+" / jsdom",panels:board.snapshot.panels.length,
    rows:14,updates_per_burst:32,commits_per_burst:1,warmups:8,measured:times.length,
    median_ms:+sorted[49].toFixed(3),p95_ms:+sorted[94].toFixed(3)}
  if (diagnostics) {
    // Observe a separate representative update after all timed samples.
    burst(0)
    await Promise.resolve()
    capture()
    const records = []
    const observer = new dom.window.MutationObserver(batch => records.push(...batch))
    observer.observe(board, {subtree:true, attributes:true, characterData:true, childList:true})
    burst(1)
    await Promise.resolve()
    records.push(...observer.takeRecords())
    observer.disconnect()
    capture()
    result.mutations = records.length
    result.digest = state.digest("hex")
    result.samples_ms = times
  }
  console.log(JSON.stringify(result,null,2))
  if (process.argv.includes("--save")) {
    assert.ok(!alternateStations && !diagnostics && previewArgument === -1, "save the standard workload only")
    await writeFile(new URL("./results-live.json",import.meta.url),JSON.stringify(result,null,2)+"\n")
  }
} finally { dom.window.close() }
