import { defineDashboard, type DashboardSelection, type DashboardRow } from "effect-ui-dashboard"

import { activityTheme, appearances, defaultAppearance, guides, type Appearance } from "./themes.js"

import { initialReadings, type Readings } from "./feed.js"

export const stations = ["All stations", "Basecamp", "Saddle", "Lookout"] as const
export type Station = typeof stations[number]
export const periods = [7, 14, 28] as const
export type Period = typeof periods[number]
export const default_period: Period = 14

const layout = {
  version: 1, title: "Survey readings", source: "surveyDays",
  fields: { Date: "text", Samples: "number", Distance: "number", Flags: "number",
    Basecamp: "number", Saddle: "number", Lookout: "number", Rock: "number", Soil: "number", Water: "number" },
  panels: [
    { kind: "metric", title: "Samples collected", sum: "Samples" },
    { kind: "metric", title: "Distance surveyed", sum: "Distance" },
    { kind: "metric", title: "Flagged readings", sum: "Flags" },
    { kind: "line", title: "Sampling activity", theme: activityTheme, x: "Date", y: "Samples" },
    { kind: "bar", title: "Samples by station", series: ["Basecamp", "Saddle", "Lookout"] },
    { kind: "donut", title: "Sample composition", series: ["Rock", "Soil", "Water"] },
    { kind: "heatmap", title: "Daily distance (km)", x: "Date", y: "Distance", columns: 7 },
    { kind: "histogram", title: "Daily sample distribution", field: "Samples", bins: 6 },
    { kind: "scatter", title: "Distance and samples", x: "Distance", y: "Samples", label: "Date" },
    { kind: "stacked", title: "Material mix by day", x: "Date", series: ["Rock", "Soil", "Water"] },
    { kind: "custom", renderer: "SurveyYield", title: "Samples per kilometre", columns: ["Date", "Distance", "Samples"], limit: 28 },
    { kind: "table", title: "Daily field log", columns: ["Date", "Samples", "Distance", "Flags"], limit: 28 },
  ],
} as const

function surveyDashboard(name: Appearance) {
  return defineDashboard({ ...layout, theme: guides[name].theme })
}
export const dashboards = Object.fromEntries(appearances.map(name => [name, surveyDashboard(name)])) as
  Record<Appearance, ReturnType<typeof surveyDashboard>>
export const dashboard = dashboards[defaultAppearance]

const activity = [27, 30, 26, 23, 31, 37, 32, 33, 28, 35, 44, 41, 39, 46,
  40, 42, 34, 36, 47, 52, 48, 51, 43, 47, 61, 58, 64, 59]

export function survey_days(days: Period, station: Station, readings: Readings = initialReadings): readonly DashboardRow<typeof dashboard>[] {
  return Array.from({ length: days }, (_, index) => {
    const day = 29 - days + index
    const row = { Date: "Nov " + day, Samples: 0, Distance: 0, Flags: 0, Basecamp: 0, Saddle: 0, Lookout: 0, Rock: 0, Soil: 0, Water: 0 }
    for (const [offset, name] of (["Basecamp", "Saddle", "Lookout"] as const).entries()) {
      if (station !== "All stations" && station !== name) continue
      const samples = activity[day - 1]! + (day * (offset + 3) % 11) + offset * 4 + (day === 28 ? readings[name] : 0)
      const rock = Math.floor(samples * (0.32 + 0.07 * offset))
      const soil = Math.floor(samples * (0.43 - 0.06 * offset))
      row[name] = samples
      row.Samples += samples
      row.Rock += rock
      row.Soil += soil
      row.Water += samples - rock - soil
      row.Distance += 2 + ((day + offset * 7) % 6)
      row.Flags += (day + 3 * offset) % 7 === 0 ? 1 : 0
    }
    return row
  })
}
export function period_label(days: Period) {
  return "November " + (29 - days) + "–28, 2026"
}

export function stationFor(selection: DashboardSelection, current: Station): Station {
  const station = stations.find(name => name === selection.label)
  if (selection.panel !== "Samples by station" || !station) return current
  return current === station ? "All stations" : station
}
