import { select } from "d3-selection"
import { attachInspection, traverseView } from "./traverse-model.mjs"

const svg = "http://www.w3.org/2000/svg"
const aliases = {
  className: "class", tabIndex: "tabindex", strokeWidth: "stroke-width",
  strokeLinecap: "stroke-linecap", strokeDasharray: "stroke-dasharray",
  strokeDashoffset: "stroke-dashoffset", vectorEffect: "vector-effect",
}

function h(tag, props, ...nested) {
  const children = nested.flat(Infinity).filter(child => child != null && typeof child !== "boolean")
    .map(child => typeof child === "object" ? child : { tag: "#text", text: String(child) })
  return { tag, props: props ?? {}, children }
}

function createNode({ tag }) {
  if (tag === "#text") return this.ownerDocument.createTextNode("")
  if (tag === "svg" || this.namespaceURI === svg) return this.ownerDocument.createElementNS(svg, tag)
  return this.ownerDocument.createElement(tag)
}

function joinKey(node, index) {
  return node.tag + ":" + (node.props?.key ?? index)
}

function updateProp(selection, key, value, previous) {
  if (key === "key") return
  if (key === "style") {
    for (const name of new Set([...Object.keys(previous ?? {}), ...Object.keys(value ?? {})])) {
      if (previous?.[name] !== value?.[name]) {
        const css = name.replace(/[A-Z]/g, letter => "-" + letter.toLowerCase())
        selection.style(css, value?.[name] ?? null)
      }
    }
  } else {
    const attr = aliases[key] ?? key
    selection.attr(attr, value === false && key === "hidden" ? null : value ?? null)
  }
}

export function mount(host) {
  const root = select(host)
  const previousProps = new WeakMap()
  let frame
  let inspected = null

  function join(parent, children) {
    parent.selectAll(function () { return this.childNodes }).data(children, joinKey)
      .join(enter => enter.append(createNode))
      .each(function (node) {
        if (node.tag === "#text") {
          if (this.nodeValue !== node.text) this.nodeValue = node.text
          return
        }
        const selection = select(this)
        const previous = previousProps.get(this) ?? {}
        for (const key of Object.keys(previous)) {
          if (!(key in node.props)) updateProp(selection, key, null, previous[key])
        }
        for (const [key, value] of Object.entries(node.props)) {
          if (previous[key] !== value) updateProp(selection, key, value, previous[key])
        }
        previousProps.set(this, node.props)
        if (node.children.length || this.firstChild) join(selection, node.children)
      })
  }

  function render() {
    join(root, [traverseView(h, frame, inspected)])
  }
  function inspect(next) {
    if (next?.panel === inspected?.panel && next?.index === inspected?.index) return
    inspected = next
    render()
  }
  const detach = attachInspection(host, () => frame, inspect)
  return {
    write(next) { frame = next; render() },
    close() { detach(); join(root, []) },
  }
}
