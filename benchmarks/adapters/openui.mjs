import { createContext, createElement as h, useContext } from "react"
import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import { createLibrary, defineComponent, Renderer } from "@openuidev/react-lang"
import { z } from "zod/v4"
import { definition } from "../fixture.mjs"
import { openui_program } from "../openui-program.mjs"
import { panel_element } from "./vdom.mjs"

// The application supplies live data. The layout program stays fixed across refreshes.
const Data = createContext(null)
function Panel({ kind, bindings }) {
  const frame = useContext(Data)
  const index = definition.panels.findIndex(p => p.kind === kind &&
    Object.entries(bindings).every(([key, value]) => Array.isArray(value)
      ? value.length === p[key]?.length && value.every((v, i) => v === p[key][i])
      : p[key] === value))
  if (index < 0) throw new Error("OpenUI widget did not resolve its data binding")
  return panel_element(h, frame.panels[index], index)
}
function widget(name, kind, fields) {
  return defineComponent({ name, description: name, props: z.object(fields),
    component: ({ props }) => h(Panel, { kind, bindings: props }) })
}
const Metric = widget("Metric", "metric", { title: z.string(), sum: z.string() })
const Line = widget("Line", "line", { title: z.string(), x: z.string(), y: z.string() })
const Table = widget("Table", "table", { title: z.string(), columns: z.array(z.string()), limit: z.number() })
const Board = defineComponent({
  name: "Board", description: "Render a saved dashboard definition",
  props: z.object({ version: z.number(), title: z.string(), source: z.string(),
    fields: z.record(z.string(), z.string()), panels: z.array(z.union([Metric.ref, Line.ref, Table.ref])) }),
  component: ({ props, renderNode }) => h("div", null, h("h2", null, props.title), renderNode(props.panels)),
})
const library = createLibrary({ root: "Board", components: [Board, Metric, Line, Table] })
const response = openui_program(definition)
export function mount(host) {
  const root = createRoot(host)
  return { write(frame) {
    flushSync(() => root.render(h(Data.Provider, { value: frame },
      h(Renderer, { library, response, isStreaming: false }))))
  }, close() { root.unmount() } }
}
