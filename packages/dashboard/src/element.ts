import { PanelMotion } from "./motion.js"
import { distributionWriter } from "./plots.js"
import { applyDashboardTheme } from "./theme.js"
export { applyDashboardTheme } from "./theme.js"
import { chartWriter } from "./charts.js"
import { lineWriter } from "./line.js"
import { isSnapshot } from "./projection.js"
import type { PanelFrame, Snapshot } from "./projection.js"
import { require_value } from "./definition.js"

export { selectDashboardPoint } from "./selection.js"
const registry = new WeakMap<CustomElementRegistry, Map<string,string>>()
export function registerDashboardChart(name: string, tag: string) {
  require_value(/^[A-Za-z][A-Za-z0-9_]{0,47}$/.test(name) && !Object.hasOwn(Object.prototype, name) && name !== "prototype", "invalid chart name")
  require_value(tag !== dashboard_tag && !!customElements.get(tag), "define the chart custom element before registering it")
  let charts = registry.get(customElements)
  if (!charts) { charts = new Map(); registry.set(customElements, charts) }
  require_value(!charts.has(name) || charts.get(name) === tag, "chart name already registered")
  charts.set(name, tag)
}
export const dashboard_tag = "effect-ui-dashboard"
export interface DashboardElement extends HTMLElement {
  get snapshot(): Snapshot | undefined
  set snapshot(value: Snapshot)
  replayAnimations(): void
}
declare global {
  interface HTMLElementTagNameMap { "effect-ui-dashboard": DashboardElement }
}
type TableFrame = Extract<PanelFrame, { kind: "table" }>

function set_text(element: Element, value: string) {
  const node = element.firstChild
  if (node === null) element.appendChild(element.ownerDocument.createTextNode(value))
  else if (node.nodeValue !== value) node.nodeValue = value
}
function add<K extends keyof HTMLElementTagNameMap>(parent: Element, tag: K) {
  return parent.appendChild(parent.ownerDocument.createElement(tag))
}
type Cells = readonly (string | number)[]
interface TableRow {
  element: HTMLTableRowElement
  cells: HTMLTableCellElement[]
  values: Cells
}

function tableRow(doc: Document): TableRow {
  return { element: doc.createElement("tr"), cells: [], values: [] }
}
function writeCells(row: TableRow, values: Cells, tag: "th" | "td") {
  if (row.values === values) return
  while (row.cells.length > values.length) row.cells.pop()!.remove()
  for (let i = 0; i < values.length; i++) {
    const value = values[i]!
    if (row.values[i] === value) continue
    const cell = row.cells[i]
    if (cell) set_text(cell, String(value))
    else {
      const next = row.element.ownerDocument.createElement(tag)
      if (tag === "th") next.scope = "col"
      next.textContent = String(value)
      row.cells.push(next)
      row.element.appendChild(next)
    }
  }
  row.values = values
}
function table_writer(section: Element) {
  const doc = section.ownerDocument
  const table = doc.createElement("table")
  const head = tableRow(doc)
  add(table, "thead").appendChild(head.element)
  const body = doc.createElement("tbody")
  const count = doc.createElement("small")
  const rows: TableRow[] = []
  return (frame: TableFrame) => {
    writeCells(head, frame.columns, "th")
    while (rows.length > frame.rows.length) rows.pop()!.element.remove()
    for (let i = 0; i < frame.rows.length; i++) {
      const existing = rows[i]
      if (existing) writeCells(existing, frame.rows[i]!, "td")
      else {
        const row = tableRow(doc)
        writeCells(row, frame.rows[i]!, "td")
        body.appendChild(row.element)
        rows.push(row)
      }
    }
    set_text(count, frame.rows.length + " of " + frame.total + " rows")
    if (!body.parentNode) {
      table.appendChild(body)
      section.appendChild(table)
      section.appendChild(count)
    }
  }
}
function panel_writer(section: HTMLElement, kind: PanelFrame["kind"], renderer: string | undefined) {
  const heading = add(section, "h3")
  section.setAttribute("data-panel", kind)
  if (renderer) {
    const tag = registry.get(customElements)!.get(renderer)!
    section.dataset.renderer = renderer
    const chart = section.appendChild(section.ownerDocument.createElement(tag))
    return (frame: PanelFrame) => {
      set_text(heading, frame.title)
      Object.assign(chart, { frame })
    }
  }
  if (kind === "metric") {
    const value = add(section, "output")
    return (frame: PanelFrame) => {
      require_value(frame.kind === "metric", "metric writer received a different panel")
      set_text(heading, frame.title)
      set_text(value, String(frame.value))
    }
  }
  if (kind === "line") {
    const write = lineWriter(section)
    const caption = add(section, "small")
    return (frame: PanelFrame) => {
      require_value(frame.kind === "line", "chart writer received a different panel")
      set_text(heading, frame.title)
      write(frame)
      set_text(caption, frame.extent)
    }
  }
  if (kind === "bar" || kind === "donut" || kind === "heatmap") {
    const write = chartWriter(section, kind)
    return (frame: PanelFrame) => {
      require_value(frame.kind === kind, "chart writer received a different panel")
      set_text(heading, frame.title)
      write(frame)
    }
  }
  if (kind === "histogram" || kind === "scatter" || kind === "stacked") {
    const write = distributionWriter(section)
    return (frame: PanelFrame) => {
      require_value(frame.kind === kind, "plot received a different panel")
      set_text(heading, frame.title)
      write(frame)
    }
  }
  const write = table_writer(section)
  return (frame: PanelFrame) => {
    require_value(frame.kind === "table", "table writer received a different panel")
    set_text(heading, frame.title)
    write(frame)
  }
}
interface Slot { renderer: string | undefined; kind: PanelFrame["kind"]; section: HTMLElement; write: (panel: PanelFrame) => void }
export function registerDashboardElement() {
  if (customElements.get(dashboard_tag)) return
  customElements.define(dashboard_tag, class extends HTMLElement {
    #value: Snapshot | undefined
    #heading: HTMLElement | undefined
    #slots: Slot[] = []
    #motion = new PanelMotion()
    disconnectedCallback() { this.#motion.reset() }
    replayAnimations() {
      this.#motion.reset()
      this.#value?.panels.forEach((panel,i) => { const slot = this.#slots[i]; if (slot) this.#motion.track(slot.section,panel) })
    }

    connectedCallback() {
      if (Object.hasOwn(this, "snapshot")) {
        // The host can assign a property before this custom element is upgraded.
        const value: unknown = Object.getOwnPropertyDescriptor(this, "snapshot")?.value
        Reflect.deleteProperty(this, "snapshot")
        this.snapshot = value
        return
      }
      if (this.#value) this.#render(this.#value)
    }
    get snapshot() { return this.#value }
    set snapshot(value: unknown) {
      require_value(isSnapshot(value), "snapshot must come from prepareDashboard")
      if (value === this.#value) return
      for (const panel of value.panels)
        require_value(!panel.renderer || registry.get(customElements)?.has(panel.renderer), "unknown chart renderer " + panel.renderer)
      this.#value = value
      if (this.isConnected) this.#render(value)
    }
    #render(value: Snapshot) {
      applyDashboardTheme(this, value.theme)
      this.#heading ??= add(this, "h2")
      set_text(this.#heading, value.title)
      while (this.#slots.length > value.panels.length) {
        const {section} = this.#slots.pop()!
        this.#motion.forget(section); section.remove()
      }
      value.panels.forEach((panel, i) => {
        let slot = this.#slots[i]
        if (slot?.kind !== panel.kind || slot.renderer !== panel.renderer) {
          const section = this.ownerDocument.createElement("section")
          const old = slot
          const attach = () => {
            if (old) { this.#motion.forget(old.section); old.section.replaceWith(section) }
            else this.appendChild(section)
          }
          // Registered elements may initialize their frame sink in connectedCallback.
          if (panel.renderer) attach()
          slot = { kind: panel.kind, renderer: panel.renderer, section, write: panel_writer(section, panel.kind, panel.renderer) }
          this.#slots[i] = slot
          applyDashboardTheme(section, panel.theme)
          slot.write(panel)
          if (!panel.renderer) attach()
        } else {
          applyDashboardTheme(slot.section, panel.theme)
          slot.write(panel)
        }
        this.#motion.track(slot.section, panel)
      })
    }
  })
}
