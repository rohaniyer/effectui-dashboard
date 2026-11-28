import type { PanelFrame } from "./projection.js"

interface Entrance {
  selector: string
  from: Keyframe
  to: Keyframe
  origin?: string
  stagger?: number
}
const rise: Entrance = {
  selector: ".dashboard-plot-ink", from: { transform: "scaleY(0)" }, to: { transform: "scaleY(1)" },
  origin: "center bottom", stagger: 14,
}
const fade = { from: { opacity: 0 }, to: { opacity: 1 } }
const entrances: Record<PanelFrame["kind"], Entrance> = {
  metric: { selector: "output", from: { opacity: 0, transform: "translateY(5px)" }, to: { opacity: 1, transform: "translateY(0)" } },
  line: { selector: ".dashboard-plot svg", from: { clipPath: "inset(0 100% 0 0)" }, to: { clipPath: "inset(0)" } },
  bar: { selector: ".dashboard-bar-fill", from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" }, stagger: 35 },
  donut: { selector: ".dashboard-ring svg", from: { opacity: 0, transform: "rotate(-50deg) scale(.85)" }, to: { opacity: 1, transform: "none" }, origin: "center" },
  heatmap: { selector: ".dashboard-mark", ...fade, stagger: 12 },
  histogram: rise, stacked: { ...rise, stagger: 24 },
  scatter: { selector: ".dashboard-plot-ink", from: { opacity: 0, transform: "scale(.25)" }, to: { opacity: 1, transform: "scale(1)" }, origin: "center", stagger: 18 },
  custom: { selector: "[data-chart-ink]", ...fade }, table: { selector: "tbody", ...fade },
}

function ready(frame: PanelFrame) {
  switch (frame.kind) {
    case "line": case "scatter": return frame.points.length > 0
    case "histogram": return frame.bins.length > 0
    case "stacked": return frame.buckets.length > 0
    case "bar": case "donut": case "heatmap": return frame.items.length > 0
    case "table": case "custom": return frame.rows.length > 0
    case "metric": return true
  }
}

export class PanelMotion {
  #seen = new WeakSet<HTMLElement>()
  #waiting = new Set<HTMLElement>()
  #observer: IntersectionObserver | undefined
  #running = new Map<HTMLElement, Set<Animation>>()
  #preference: MediaQueryList | undefined
  #preferenceChanged = () => {
    if (this.#preference?.matches) {
      for (const section of this.#running.keys()) this.#cancel(section)
    }
  }

  track(section: HTMLElement, frame: PanelFrame) {
    if (this.#seen.has(section)) return
    if (!ready(frame)) {
      if (this.#waiting.delete(section)) this.#observer?.unobserve(section)
      return
    }
    if (this.#waiting.has(section)) return
    const view = section.ownerDocument.defaultView
    if (!view || typeof section.animate !== "function") { this.#seen.add(section); return }
    if (!this.#preference && view.matchMedia) {
      this.#preference = view.matchMedia("(prefers-reduced-motion: reduce)")
      this.#preference.addEventListener?.("change", this.#preferenceChanged)
    }
    if (this.#preference?.matches || !view.IntersectionObserver) { this.#play(section); return }
    this.#observer ??= new view.IntersectionObserver(entries => {
      for (const entry of entries) {
        const node = entry.target as HTMLElement
        if (entry.isIntersecting && this.#waiting.delete(node)) {
          this.#observer?.unobserve(node)
          this.#play(node)
        }
      }
    })
    this.#waiting.add(section)
    this.#observer.observe(section)
  }

  #play(section: HTMLElement) {
    if (!section.isConnected) return
    this.#seen.add(section)
    if (this.#preference?.matches) return
    const kind = section.dataset.panel as PanelFrame["kind"]
    let config = section.dataset.renderer ? entrances.custom : entrances[kind]
    let targets = Array.from(section.querySelectorAll<Element>(config.selector))
    if (!targets.length && section.dataset.renderer && section.lastElementChild) targets = [section.lastElementChild]
    // Dense plots reveal as one layer to bound browser animation objects per panel.
    if (targets.length > 48) {
      const surface = section.querySelector(".dashboard-graph, .dashboard-marks") ?? section.lastElementChild
      if (!surface) return
      targets = [surface]
      config = { selector: "", ...fade }
    }
    const active = new Set<Animation>()
    for (const [i, target] of targets.entries()) {
      const origin = config.origin ? { transformOrigin: config.origin } : {}
      const animation = target.animate([{ ...config.from, ...origin }, { ...config.to, ...origin }], {
        duration: 380, delay: Math.min(170, i * (config.stagger ?? 0)), easing: "cubic-bezier(.2,.7,.25,1)", fill: "backwards",
      })
      active.add(animation)
      animation.onfinish = animation.oncancel = () => {
        active.delete(animation)
        if (!active.size && this.#running.get(section) === active) this.#running.delete(section)
      }
    }
    if (active.size) this.#running.set(section, active)
  }

  #cancel(section: HTMLElement) {
    const active = this.#running.get(section)
    this.#running.delete(section)
    if (active) for (const animation of active) animation.cancel()
  }
  forget(section: HTMLElement) {
    if (this.#waiting.delete(section)) this.#observer?.unobserve(section)
    this.#cancel(section)
  }
  reset() {
    this.#observer?.disconnect()
    this.#observer = undefined
    this.#waiting.clear()
    for (const section of this.#running.keys()) this.#cancel(section)
    this.#preference?.removeEventListener?.("change", this.#preferenceChanged)
    this.#preference = undefined
    this.#seen = new WeakSet()
  }
}
