import { JSDOM } from "jsdom"

import os from "node:os"
import { createRequire } from "node:module"
const require = createRequire(import.meta.url)
if (process.env.NODE_ENV !== "production") throw new Error("Use NODE_ENV=production for comparable results")
const dom = new JSDOM("<body></body>", { pretendToBeVisual: true, url: "http://localhost/" })
for (const key of ["window", "document", "HTMLElement", "customElements", "MutationObserver",
  "navigator", "Node", "Element", "requestAnimationFrame", "cancelAnimationFrame"]) {
  const value = dom.window[key]
  Object.defineProperty(globalThis, key, { value: key.endsWith("Frame") ? value.bind(dom.window) : value, configurable: true })
}
const adapters = {}
const unavailable = []
for (const name of ["element", "react", "preact", "d3", "openui"]) {
  if (name === "openui") {
    try { require.resolve("@openuidev/react-lang") } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND" || !process.argv.includes("--allow-missing-openui")) throw error
      unavailable.push("openui: package unavailable")
      continue
    }
  }
  adapters[name] = await import("./adapters/" + name + ".mjs")
}
const { benchmark } = await import("./run.mjs")
try {
  const data = await benchmark(adapters)
  const result = { engine: "jsdom " + require("jsdom/package.json").version, node: process.version,
    platform: os.platform() + "/" + os.arch(), cpu: os.cpus()[0]?.model, generated: new Date().toISOString(),
    versions: { react: require("react/package.json").version, preact: require("preact/package.json").version,
      d3_selection: "3.0.0" }, unavailable, ...data }
  console.log(JSON.stringify(result))
} finally { dom.window.close() }
