// Exercise the real Effect UI mount, Query layer, typed messages, and DOM binding together.
import { build } from "esbuild"
import { JSDOM, VirtualConsole } from "jsdom"
import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"
import { readFile } from "node:fs/promises"
import { verify_survey } from "./verify.mjs"
const output = await build({ entryPoints: [fileURLToPath(new URL("./src/main.ts", import.meta.url))],
  bundle: true, platform: "browser", format: "iife", write: false, loader: { ".css": "empty" } })
const errors = []
const logger = new VirtualConsole()
logger.on("jsdomError", e => errors.push(e))
const dom = new JSDOM(await readFile(new URL("./index.html", import.meta.url), "utf8"), { runScripts: "outside-only", pretendToBeVisual: true,
  url: "http://localhost", virtualConsole: logger })
for (const name of ["TextEncoder", "TextDecoder", "structuredClone", "ReadableStream", "WritableStream",
  "Request", "Response", "Headers"]) {
  if (!(name in dom.window) && name in globalThis) {
    Object.defineProperty(dom.window, name, { value: globalThis[name], configurable: true })
  }
}
try {
  dom.window.fetch = async url => {
    assert.equal(new URL(url).pathname,"/api/readings")
    return new Response(JSON.stringify({ Basecamp:2, Saddle:1, Lookout:0 }))
  }
  dom.window.eval(output.outputFiles[0].text)
  await verify_survey(dom)
  assert.deepEqual(errors, [])
  console.log("Effect UI survey mount and interactions passed")
} finally { dom.window.close() }
