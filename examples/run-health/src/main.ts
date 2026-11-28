import { Component, Query, UiSchema } from "@effect/ui"
import { BrowserHost, Html } from "@effect/ui/html"
import { Effect, Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { DashboardError, prepareDashboard } from "effect-ui-dashboard"
import { DashboardView } from "effect-ui-dashboard/effect-ui"
import { registerDashboardElement } from "effect-ui-dashboard/element"
import "effect-ui-dashboard/style.css"
import { dashboards, stationFor, default_period, periods, stations, survey_days } from "./data.js"
import { register_survey, required } from "./shell.js"
import { decorate } from "./decorate.js"

import { appearances, defaultAppearance } from "./themes.js"

import { httpReadings, initialReadings } from "./feed.js"

const Readings = Schema.Struct({ Basecamp:Schema.Number, Saddle:Schema.Number, Lookout:Schema.Number })
const Appearance = Schema.Literals(appearances)
const Days = Schema.Literals(periods)
const Station = Schema.Literals(stations)
const Row = Schema.Struct({ Date: Schema.String, Samples: Schema.Number, Distance: Schema.Number, Flags: Schema.Number,
  Basecamp: Schema.Number, Saddle: Schema.Number, Lookout: Schema.Number, Rock: Schema.Number, Soil: Schema.Number, Water: Schema.Number })
class SurveyDays extends Query.Service<SurveyDays>()("SurveyDays", {
  staleTime: "Infinity",
  args: { days: Days, station: Station, readings: Readings }, success: Schema.Array(Row), error: Schema.String,
}) {
  static readonly layer = this.toLayer(Effect.succeed(({ days, station, readings }) => Effect.sync(() => survey_days(days, station, readings))))
}
const Message = UiSchema.TaggedEnum({ ReceiveReadings:{readings:Readings}, SelectedPeriod: { days: Days }, SelectedStation: { station: Station }, SelectedAppearance: { appearance: Appearance } })
const Toolbar = Html.customElement({
  tag: "traverse-toolbar", properties: { days: Days, station: Station, appearance: Appearance },
  events: { "readings-received": Schema.Struct({readings:Readings}), "appearance-selected": Schema.Struct({ appearance: Appearance }), "period-selected": Schema.Struct({ days: Days }), "station-selected": Schema.Struct({ station: Station }) },
})
const Atlas = Html.customElement({
  tag: "traverse-atlas", properties: { station: Station }, events: { "station-selected": Schema.Struct({ station: Station }) },
})
const Survey = Html.component({
  name: "Survey", model: Schema.Struct({ readings:Readings, days: Days, station: Station, appearance: Appearance }), message: Message,
  queries: { daily: { query: SurveyDays, args: ({ model }) => ({ days: model.days, station: model.station, readings:model.readings }) } },
}).make({
  init: () => ({ readings:initialReadings, days: default_period, appearance: defaultAppearance, station: "All stations" as const }),
  update: {
    ReceiveReadings: ($, {readings}) => $.evolve({ readings: () => readings }),
    SelectedAppearance: ($, { appearance }) => $.evolve({ appearance: () => appearance }),
    SelectedPeriod: ($, { days }) => $.evolve({ days: () => days }),
    SelectedStation: ($, { station }) => $.evolve({ station: () => station }),
  },
  view: (h, model) => h.div.class("board").children(
    Toolbar(h).prop("days", model.days).prop("station", model.station).prop("appearance", model.appearance)
      .on("readings-received", ({readings}) => Message.ReceiveReadings({readings}))
      .on("appearance-selected", ({ appearance }) => Message.SelectedAppearance({ appearance }))
      .on("period-selected", ({ days }) => Message.SelectedPeriod({ days }))
      .on("station-selected", ({ station }) => Message.SelectedStation({ station })),
    Atlas(h).prop("station", model.station).on("station-selected", ({ station }) => Message.SelectedStation({ station })),
    AsyncResult.match(h.queries.daily, {
      onInitial: () => h.p.class("loading").children("Loading survey readings…"),
      onFailure: () => h.p.class("loading").attr("role", "alert").children("Could not load survey readings."),
      onSuccess: ({ value, waiting }) => {
        try {
          return h.div.class("result-host").attr("aria-busy", String(waiting)).children(
            DashboardView(h, prepareDashboard(dashboards[model.appearance], value), point => Message.SelectedStation({ station: stationFor(point, model.station) })),
          )
        } catch (error) {
          if (!(error instanceof DashboardError)) throw error
          return h.p.class("loading").attr("role", "alert").children(error.message)
        }
      },
    }),
  ),
}).pipe(Component.provide(SurveyDays.layer))
registerDashboardElement()
register_survey(httpReadings)
const app = required<HTMLElement>(document, "#app")
decorate(app)
Layer.launch(BrowserHost.mount(Survey, {}, app)).pipe(Effect.runFork)
