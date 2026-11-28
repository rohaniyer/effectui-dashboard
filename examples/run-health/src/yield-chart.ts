import type { PanelFrame } from "effect-ui-dashboard"
import { registerDashboardChart } from "effect-ui-dashboard/element"

type Frame = Extract<PanelFrame, {kind:"custom"}>
class SurveyYield extends HTMLElement {
  #plot = document.createElement("div")
  #caption = document.createElement("span")
  #summary = document.createElement("strong")
  connectedCallback() {
    if (this.firstChild) return
    this.#plot.className = "yield-plot"
    this.#plot.setAttribute("data-chart-ink","")
    this.append(this.#summary, this.#caption, this.#plot)
  }
  set frame(frame: Frame) {
    const rates = frame.rows.map(([date, km, samples]) => ({date:String(date), rate:Number(km) ? Number(samples) / Number(km) : 0}))
    const peak = rates.reduce((max, r) => Math.max(r.rate, max),0)
    let km = 0, samples = 0
    for (const row of frame.rows) { km += Number(row[1]); samples += Number(row[2]) }
    const average = () => {
      this.#summary.textContent = km ? (samples/km).toFixed(1) : "—"
      this.#caption.textContent = " samples / km across this period"
    }
    average()
    while (this.#plot.children.length > rates.length) this.#plot.lastElementChild!.remove()
    rates.forEach(({date, rate}, i) => {
      const day = this.#plot.children[i] as HTMLButtonElement | undefined ?? this.#plot.appendChild(document.createElement("button"))
      day.type = "button"
      day.style.setProperty("--height", (peak ? 100*rate/peak : 0) + "%")
      day.setAttribute("aria-label", date + ", " + rate.toFixed(1) + " samples per kilometre")
      const inspect = () => { this.#summary.textContent = rate.toFixed(1); this.#caption.textContent = " samples / km · " + date }
      day.onpointerenter = inspect; day.onfocus = inspect; day.onclick = inspect
      day.onpointerleave = average; day.onblur = average
      if (day === document.activeElement) inspect()
    })
  }
}
export function registerYieldChart() {
  if (!customElements.get("traverse-yield")) customElements.define("traverse-yield", SurveyYield)
  registerDashboardChart("SurveyYield", "traverse-yield")
}
