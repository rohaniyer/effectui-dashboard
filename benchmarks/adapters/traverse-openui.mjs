import { createContext, createElement as h, useContext } from "react"
import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import { createLibrary, defineComponent, Renderer } from "@openuidev/react-lang"
import { z } from "zod/v4"
import { dashboard } from "../../examples/run-health/src/data.ts"
import { bindings, openui_program } from "../openui-program.mjs"
import { attachInspection, traversePanel } from "./traverse-model.mjs"

const Data = createContext(null)
const theme = z.object({
  accent: z.string().optional(), surface: z.string().optional(), text: z.string().optional(),
  muted: z.string().optional(), border: z.string().optional(), palette: z.array(z.string()).optional(),
  font: z.string().optional(), headingFont: z.string().optional(), radius: z.number().optional(),
}).optional()

function Panel({ name, props }) {
  const { frame, inspected } = useContext(Data)
  const index = dashboard.panels.findIndex(panel => panel.kind === name.toLowerCase() &&
    bindings[name].every(field => JSON.stringify(props[field]) === JSON.stringify(panel[field])))
  if (index < 0) throw new Error("Unresolved Traverse binding for " + name)
  return traversePanel(h, frame.panels[index], index, inspected)
}

const widgets = Object.entries(bindings).map(([name, fields]) => {
  const shape = {}
  // OpenUI positional argument order follows the schema's property order.
  for (const field of fields) {
    if (field === "bins" || field === "limit" || (field === "columns" && name === "Heatmap")) shape[field] = z.number()
    else if (field === "columns" || field === "series") shape[field] = z.array(z.string())
    else shape[field] = z.string()
  }
  return defineComponent({ name, description: name, props: z.object({ ...shape, theme }),
    component: ({ props }) => h(Panel, { name, props }) })
})
const Board = defineComponent({
  name: "Board", description: "Traverse dashboard",
  props: z.object({ version: z.number(), title: z.string(), source: z.string(),
    fields: z.record(z.string(), z.string()), panels: z.array(z.union(widgets.map(w => w.ref))), theme }),
  component: ({ props, renderNode }) => h("div", { className: "traverse-panels" }, h("h2", null, props.title), renderNode(props.panels)),
})
const library = createLibrary({ root: "Board", components: [Board, ...widgets] })
const response = openui_program(dashboard)

export function mount(host) {
  const root = createRoot(host)
  let frame
  let inspected = null
  const commit = () => flushSync(() => root.render(h(Data.Provider, { value: { frame, inspected } },
    h(Renderer, { library, response, isStreaming: false }))))
  const detach = attachInspection(host, () => frame, next => {
    if (next?.panel === inspected?.panel && next?.index === inspected?.index) return
    inspected = next
    commit()
  })
  return {
    write(next) { frame = next; commit() },
    ready() {
      const complete = () => host.querySelectorAll("section[data-panel]").length === dashboard.panels.length
      if (complete()) return
      return new Promise((resolve, reject) => {
        const observer = new MutationObserver(() => {
          if (complete()) { clearTimeout(timer); observer.disconnect(); resolve() }
        })
        const timer = setTimeout(() => {
          observer.disconnect()
          reject(new Error("OpenUI did not mount all Traverse panels within 5 seconds"))
        }, 5000)
        observer.observe(host, { childList: true, subtree: true })
      })
    },
    close() { detach(); root.unmount() },
  }
}
