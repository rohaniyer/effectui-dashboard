import { h, render } from "preact"
import { mountTraverse } from "./traverse-vdom.mjs"

// Preact core passes SVG attributes through to setAttribute.
function element(tag, props, ...children) {
  if (tag === "circle" || tag === "path") {
    const { strokeWidth, strokeLinecap, strokeDasharray, strokeDashoffset, vectorEffect, ...rest } = props
    props = { ...rest, "stroke-width": strokeWidth, "stroke-linecap": strokeLinecap,
      "stroke-dasharray": strokeDasharray, "stroke-dashoffset": strokeDashoffset, "vector-effect": vectorEffect }
  }
  return h(tag, props, ...children)
}

export function mount(host) {
  return mountTraverse(host, element, view => render(view, host), () => render(null, host))
}
