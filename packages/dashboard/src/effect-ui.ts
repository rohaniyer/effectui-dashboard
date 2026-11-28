import type { View } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { dashboard_tag } from "./element.js"
import type { DashboardSelection } from "./selection.js"
import type { Snapshot } from "./projection.js"

const DashboardElement = Html.customElement({
  tag: dashboard_tag,
  properties: { snapshot: Schema.Unknown },
  events: { "dashboard-select": Schema.Struct({ panel: Schema.String, label: Schema.String, value: Schema.Number }) },
})
export function DashboardView<M>(h: Html.H<M>, snapshot: Snapshot, onSelect?: (selection: DashboardSelection) => M): View.Content<M> {
  const view = DashboardElement(h).prop("snapshot", snapshot)
  return onSelect ? view.on("dashboard-select", onSelect) : view
}
