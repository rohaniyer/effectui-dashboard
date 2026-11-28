import { createElement } from "react"
import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import { dashboard_element } from "./vdom.mjs"
export function mount(host) {
  const root = createRoot(host)
  return { write(frame) { flushSync(() => root.render(dashboard_element(createElement, frame))) },
    close() { root.unmount() } }
}
