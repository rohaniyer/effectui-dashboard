import { test } from "node:test"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import assert from "node:assert/strict"
import { JSDOM, VirtualConsole } from "jsdom"
import { verify_survey } from "../examples/run-health/verify.mjs"

test("standalone survey renders every station and period, map selection, and downloadable definition", async () => {
  const html = await readFile(new URL("../examples/run-health/preview.html", import.meta.url), "utf8")
  const errors = []
  const console = new VirtualConsole().on("jsdomError", e => errors.push(e))
  const dom = new JSDOM(html, { runScripts:"dangerously", pretendToBeVisual:true, virtualConsole:console })
  try { await verify_survey(dom); assert.deepEqual(errors, []) } finally { dom.window.close() }
})

test("Traverse retains readings while retrying, recovers, and ignores a result after pause", async () => {
  const demo = new URL("../examples/run-health/", import.meta.url)
  const { build } = createRequire(new URL("package.json", demo))("esbuild")
  const bundle = await build({ entryPoints: [fileURLToPath(new URL("src/preview.ts", demo))],
    bundle: true, write: false, format: "iife", globalName: "preview" })
  const html = await readFile(new URL("index.html", demo), "utf8")
  for (const guide of ["Field journal", "Coastal atlas", "Night watch", "Press proof"]) {
    const dom = new JSDOM(html, { runScripts: "outside-only" })
    const { window } = dom
    try {
      const frames = new Map()
      let id = 0
      window.requestAnimationFrame = callback => { frames.set(++id, callback); return id }
      window.cancelAnimationFrame = key => frames.delete(key)
      const flush = async () => {
        for (const [key, render] of [...frames]) { frames.delete(key); render(0) }
        await Promise.resolve() // Let the survey's MutationObserver format the committed readings.
      }
      let tick
      window.setTimeout = (callback, delay) => {
        assert.equal(delay, 2000)
        assert.equal(tick, undefined)
        tick = callback
        return 1
      }
      const advance = () => {
        assert.equal(typeof tick, "function")
        const poll = tick
        tick = undefined
        return poll()
      }
      let request
      const { mountPreview } = window.eval(bundle.outputFiles[0].text + "\npreview")
      mountPreview(signal => new Promise((resolve, reject) => {
        request = { signal, resolve, reject }
      }))
      const find = selector => window.document.querySelector(selector)
      const theme = find("#theme-filter")
      theme.value = guide
      theme.dispatchEvent(new window.Event("change"))
      await flush()
      const button = find("#live-toggle"), status = find("#live-status")
      const check = (state, message) => {
        assert.equal(status.dataset.state, state, guide)
        assert.equal(status.textContent, message)
        assert.equal(button.textContent, state === "paused" ? "Start live" : "Pause live")
        assert.equal(button.getAttribute("aria-pressed"), String(state !== "paused"))
      }
      const panels = () => [...window.document.querySelectorAll("[data-panel]")].map(p => p.textContent)
      const samples = () => Number(find("[data-panel=metric] output").textContent.replaceAll(",", ""))
      const baseline = samples()
      check("paused", "Simulation paused")
      button.click()
      check("connecting", "Connecting…")
      request.resolve({ Basecamp: 2, Saddle: 1, Lookout: 0 })
      await new Promise(resolve => setImmediate(resolve))
      await flush()
      check("receiving", "Live simulation · +3 samples")
      assert.equal(samples(), baseline + 3)
      const good = panels()
      assert.equal(good.length, 12)
      const failing = advance()
      request.reject(new Error("station offline"))
      await failing
      await flush()
      check("retrying", "Source unavailable · retrying")
      assert.deepEqual(panels(), good)
      find("[data-days='7']").click()
      await flush()
      assert.equal(window.document.querySelectorAll("#daily-log tbody tr").length, 7)
      find("[data-days='14']").click()
      await flush()
      assert.deepEqual(panels(), good)
      const recovering = advance()
      request.resolve({ Basecamp: 5, Saddle: 3, Lookout: 1 })
      await recovering
      await flush()
      check("receiving", "Live simulation · +9 samples")
      assert.equal(samples(), baseline + 9)
      const recovered = panels()
      assert.equal(recovered.length, 12)
      const late = advance()
      button.click()
      assert.equal(request.signal.aborted, true)
      check("paused", "Simulation paused")
      request.resolve({ Basecamp: 90, Saddle: 30, Lookout: 10 })
      await late
      await flush()
      check("paused", "Simulation paused")
      assert.deepEqual(panels(), recovered)
      assert.equal(tick, undefined)
    } finally { window.close() }
  }
})
