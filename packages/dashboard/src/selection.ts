export interface DashboardSelection {
  readonly panel: string
  readonly label: string
  readonly value: number
}

export function selectDashboardPoint(origin: HTMLElement, selection: DashboardSelection) {
  const Event = origin.ownerDocument.defaultView!.CustomEvent
  origin.dispatchEvent(new Event("dashboard-select", {
    detail: Object.freeze({ ...selection }), bubbles: true, composed: true,
  }))
}
