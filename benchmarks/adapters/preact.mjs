import { h, render } from "preact"
import { dashboard_element } from "./vdom.mjs"
export function mount(host) {
  return { write(frame) { render(dashboard_element(h, frame), host) }, close() { render(null, host) } }
}
