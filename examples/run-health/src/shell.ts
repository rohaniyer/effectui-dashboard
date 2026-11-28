import { dashboards, default_period, period_label, periods, stations } from "./data.js"
import type { Period, Station } from "./data.js"

import { pollDashboard } from "effect-ui-dashboard"
import type { SurveySource, Readings } from "./feed.js"
import { registerYieldChart } from "./yield-chart.js"
import { applyDashboardTheme } from "effect-ui-dashboard/element"
import { activityTheme, appearances, defaultAppearance, guides, type Appearance } from "./themes.js"

export function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector)
  if (!element) throw new Error("Missing survey element " + selector)
  return element
}
function template(name: string) {
  return required<HTMLTemplateElement>(document, "#" + name + "-template").content.cloneNode(true)
}
function emit(host: Element, name: string, detail: { days: Period } | { station: Station } | { appearance: Appearance } | { readings: Readings }) {
  host.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }))
}
let source: SurveySource
type LiveState = { kind: "paused" | "connecting" | "retrying" } | { kind: "receiving"; samples: number }
class SurveyToolbar extends HTMLElement {
  #stop: (() => void) | undefined
  #appearance: Appearance = defaultAppearance
  #days: Period = default_period
  #station: Station = "All stations"
  connectedCallback() {
    if (!this.firstChild) {
      this.append(template("toolbar"))
      const live = required<HTMLButtonElement>(this, "#live-toggle")
      this.#showLive({ kind: "paused" })
      live.onclick = () => {
        if (this.#stop) {
          this.#pause()
          return
        }
        this.#showLive({ kind: "connecting" })
        this.#stop = pollDashboard({ intervalMs:2000, load:source,
          receive: readings => {
            this.#showLive({ kind: "receiving", samples: readings.Basecamp + readings.Saddle + readings.Lookout })
            emit(this, "readings-received", {readings})
          },
          onError: () => this.#showLive({ kind: "retrying" }),
        })
      }
      this.querySelectorAll<HTMLButtonElement>("[data-days]").forEach(button => {
        const days = periods.find(p => String(p) === button.dataset.days)
        if (days) button.onclick = () => emit(this, "period-selected", { days })
      })
      const themeSelect = required<HTMLSelectElement>(this, "#theme-filter")
      for (const name of appearances) themeSelect.add(new Option(name, name))
      required<HTMLButtonElement>(this, "#replay-motion").onclick = () => {
        this.closest(".board")?.querySelector("effect-ui-dashboard")?.replayAnimations()
      }
      themeSelect.onchange = () => {
        const appearance = appearances.find(name => name === themeSelect.value)
        if (appearance) emit(this, "appearance-selected", { appearance })
      }
      const select = required<HTMLSelectElement>(this, "#station-filter")
      select.onchange = () => {
        const station = stations.find(s => s === select.value)
        if (station) emit(this, "station-selected", { station })
      }
    }
    this.#update()
    this.#style()
  }
  disconnectedCallback() {
    this.#pause()
  }
  #pause() {
    this.#stop?.(); this.#stop = undefined
    if (this.firstChild) this.#showLive({ kind: "paused" })
  }
  #showLive(state: LiveState) {
    const button = required<HTMLButtonElement>(this, "#live-toggle")
    const status = required<HTMLElement>(this, "#live-status")
    const pressed = state.kind !== "paused"
    if (button.getAttribute("aria-pressed") !== String(pressed)) {
      button.textContent = pressed ? "Pause live" : "Start live"
      button.setAttribute("aria-pressed", String(pressed))
    }
    status.dataset.state = state.kind
    switch (state.kind) {
      case "paused": status.textContent = "Simulation paused"; break
      case "connecting": status.textContent = "Connecting…"; break
      case "retrying": status.textContent = "Source unavailable · retrying"; break
      case "receiving": status.textContent = "Live simulation · +" + state.samples + " samples"; break
    }
  }
  set appearance(value: Appearance) {
    if (value === this.#appearance) return
    this.#appearance = value
    this.#style()
  }
  #style() {
    if (!this.firstChild) return
    required<HTMLSelectElement>(this, "#theme-filter").value = this.#appearance
    paintGuide(this.#appearance)
  }
  set days(value: Period) { if (this.#days !== value) { this.#days = value; this.#update() } }
  set station(value: Station) { if (this.#station !== value) { this.#station = value; this.#update() } }
  #update() {
    if (!this.firstChild) return
    required(this, ".dates").textContent = period_label(this.#days)
    required<HTMLSelectElement>(this, "#station-filter").value = this.#station
    this.querySelectorAll<HTMLButtonElement>("[data-days]").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.days === String(this.#days))))
  }
}
class SurveyAtlas extends HTMLElement {
  #station: Station = "All stations"
  connectedCallback() {
    if (!this.firstChild) {
      this.append(template("atlas"))
      this.querySelectorAll<HTMLButtonElement>(".pin").forEach(button => {
        const station = stations.find(name => name === button.dataset.station)
        if (station) button.onclick = () => emit(this, "station-selected", {
          station: station === this.#station ? "All stations" : station,
        })
      })
    }
    this.#update()
  }
  set station(value: Station) { if (this.#station !== value) { this.#station = value; this.#update() } }
  #update() {
    if (!this.firstChild) return
    required(this, ".station-summary").textContent = this.#station === "All stations" ? "3 stations" : this.#station
    this.querySelectorAll<HTMLButtonElement>(".pin").forEach(button =>
      button.setAttribute("aria-pressed", String(button.dataset.station === this.#station)))
  }
}
function paintGuide(name: Appearance) {
  const { theme, paper, mast, highlight, scheme, description } = guides[name]
  const page = document.documentElement
  page.style.setProperty("--paper", paper)
  page.style.setProperty("--mast", mast)
  page.style.setProperty("--orange", highlight)
  page.style.colorScheme = scheme
  applyDashboardTheme(document.documentElement, theme)
  const guide = required(document, "#definition-dialog")
  required(guide, ".guide-name").textContent = name
  required(guide, ".guide-description").textContent = description
  const chips = required(guide, ".guide-colors")
  chips.replaceChildren()
  for (const [role, hex] of [["Accent", theme.accent!], ["Surface", theme.surface!], ["Text", theme.text!],
    ...theme.palette!.map((color, i) => ["Series " + (i + 1), color])] as [string, string][]) {
    const chip = document.createElement("span"), swatch = document.createElement("i")
    swatch.style.backgroundColor = hex
    chip.append(swatch, role + " " + hex)
    chips.append(chip)
  }
  required(guide, ".guide-type").textContent = "Body " + theme.font + " · Headings " + theme.headingFont + " · Corners " + theme.radius + " px"
  const override = required<HTMLElement>(guide, ".guide-override i")
  override.style.backgroundColor = activityTheme.accent!
  required(guide, ".guide-override code").textContent = JSON.stringify(activityTheme)
  const json = JSON.stringify(dashboards[name], null, 2)
  required(guide, "#definition-code").textContent = json
  required<HTMLAnchorElement>(guide, "#save-definition").href = "data:application/json;charset=utf-8," + encodeURIComponent(json)
}

export function register_survey(load: SurveySource) {
  source = load
  registerYieldChart()
  if (!customElements.get("traverse-toolbar")) customElements.define("traverse-toolbar", SurveyToolbar)
  if (!customElements.get("traverse-atlas")) customElements.define("traverse-atlas", SurveyAtlas)
  const dialog = required<HTMLDialogElement>(document, "#definition-dialog")
  const opener = required<HTMLButtonElement>(document, "#open-definition")
  opener.onclick = () => {
    if (typeof dialog.showModal === "function") dialog.showModal()
    else { dialog.setAttribute("open", ""); required<HTMLButtonElement>(dialog, "button").focus() }
  }
  required<HTMLButtonElement>(dialog, "#close-definition").onclick = () => {
    if (typeof dialog.close === "function") dialog.close()
    else { dialog.removeAttribute("open"); opener.focus() }
  }
  dialog.addEventListener("close", () => opener.focus())
}
