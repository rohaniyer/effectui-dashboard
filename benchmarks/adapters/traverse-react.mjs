import { createElement } from "react"
import { createRoot } from "react-dom/client"
import { flushSync } from "react-dom"
import { mountTraverse } from "./traverse-vdom.mjs"

export function mount(host) {
  const root = createRoot(host)
  return mountTraverse(host, createElement, view => flushSync(() => root.render(view)), () => root.unmount())
}
