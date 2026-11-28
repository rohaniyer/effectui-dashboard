import { dashboard_tag, registerDashboardElement } from "effect-ui-dashboard/element"
export function mount(host) {
  registerDashboardElement()
  const el = host.appendChild(document.createElement(dashboard_tag))
  return { write(frame) { el.snapshot = frame }, close() { el.remove() } }
}
