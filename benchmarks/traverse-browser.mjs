import { traverseBenchmark } from "./traverse.mjs"
import * as element from "./adapters/element.mjs"
import * as react from "./adapters/traverse-react.mjs"
import * as preact from "./adapters/traverse-preact.mjs"
import * as d3 from "./adapters/traverse-d3.mjs"

const button = document.querySelector("button")
const out = document.querySelector("pre")
const link = document.querySelector("a")
button.onclick = async () => {
  button.disabled = true
  link.hidden = true
  if (link.href.startsWith("blob:")) URL.revokeObjectURL(link.href)
  link.removeAttribute("href")
  try {
    const adapters = {element, react, preact, d3}
    if (INCLUDE_TRAVERSE_OPENUI) adapters.openui = await import("./adapters/traverse-openui.mjs")
    const report = await traverseBenchmark(adapters, name => { out.textContent = "Running " + name })
    link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type:"application/json"}))
    link.hidden = false
    out.textContent = JSON.stringify(report, (key, value) => key === "raw" ? undefined : value, 2)
  } catch (error) {
    out.textContent = error.stack ?? String(error)
  } finally {
    button.disabled = false
  }
}
