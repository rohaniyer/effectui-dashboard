import { createDashboardFeed, type DashboardSelection } from "effect-ui-dashboard"
import { dashboard_tag, registerDashboardElement } from "effect-ui-dashboard/element"
import { dashboards, stationFor, default_period, survey_days, type Period, type Station } from "./data.js"
import { register_survey, required } from "./shell.js"
import { decorate } from "./decorate.js"

import { defaultAppearance, type Appearance } from "./themes.js"

import { initialReadings, type SurveySource, type Readings } from "./feed.js"

export function mountPreview(load: SurveySource) {
  registerDashboardElement()
  register_survey(load)
  const app = required(document, "#app")
  const board = document.createElement("div"); board.className = "board"
  const toolbar = document.createElement("traverse-toolbar"), atlas = document.createElement("traverse-atlas")
  const element = document.createElement(dashboard_tag)
  board.append(toolbar, atlas, element); app.append(board)
  let readings: Readings = initialReadings
  const feed = createDashboardFeed({publish: snapshot => Object.assign(element,{snapshot}),
    onError: error => { required(document, "#live-status").textContent = String(error) }})
  let plotWidth: number | undefined
  let appearance: Appearance = defaultAppearance
  let days: Period = default_period
  let station: Station = "All stations"
  function update() {
    Object.assign(toolbar, { days, station, appearance }); Object.assign(atlas, { station })
    feed.push(dashboards[appearance], () => survey_days(days, station, readings), plotWidth === undefined ? {} : {plotWidth})
  }
  board.addEventListener("dashboard-select", event => {
    const next = stationFor((event as CustomEvent<DashboardSelection>).detail, station)
    if (next !== station) { station = next; update() }
  })
  board.addEventListener("readings-received", event => { readings = (event as CustomEvent<{readings:Readings}>).detail.readings; update() })
  board.addEventListener("appearance-selected", event => { appearance = (event as CustomEvent<{appearance: Appearance}>).detail.appearance; update() })
  board.addEventListener("period-selected", event => { days = (event as CustomEvent<{days: Period}>).detail.days; update() })
  board.addEventListener("station-selected", event => { station = (event as CustomEvent<{station: Station}>).detail.station; update() })
  update()
  feed.flush()
  decorate(board)

  const plot = required(board, ".dashboard-plot")
  if (typeof ResizeObserver === "function") {
    const size = new ResizeObserver(([entry]) => {
      if (!entry) return
      const width = Math.round(entry.contentRect.width)
      if (plotWidth !== width) { plotWidth = width; update() }
    })
    size.observe(plot)
    window.addEventListener("pagehide", event => { if (!event.persisted) { size.disconnect(); feed.close() } }, {once:true})
  }
}
