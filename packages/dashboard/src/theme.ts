import { require_value } from "./validation.js"

const fonts = {
  sans: 'Inter, "Helvetica Neue", Arial, sans-serif',
  serif: '"Instrument Serif", Georgia, serif',
  mono: '"IBM Plex Mono", ui-monospace, monospace',
} as const
export interface DashboardTheme {
  readonly accent?: string
  readonly surface?: string
  readonly text?: string
  readonly muted?: string
  readonly border?: string
  readonly palette?: readonly string[]
  readonly font?: keyof typeof fonts
  readonly headingFont?: keyof typeof fonts
  readonly radius?: number
}
const checked = new WeakSet<object>()
function color(input: unknown) {
  require_value(typeof input === "string" && /^#[0-9a-fA-F]{6}$/.test(input), "theme colors require six-digit hex")
  return input
}
export function readTheme(input: unknown): DashboardTheme {
  require_value(typeof input === "object" && input !== null && !Array.isArray(input), "expected theme object")
  if (checked.has(input)) return input as DashboardTheme
  const result: { -readonly [K in keyof DashboardTheme]: DashboardTheme[K] } = {}
  for (const key of Object.keys(input)) {
    const value: unknown = Object.getOwnPropertyDescriptor(input, key)?.value
    switch (key) {
      case "accent": case "surface": case "text": case "muted": case "border":
        result[key] = color(value)
        break
      case "font": case "headingFont":
        require_value(value === "sans" || value === "serif" || value === "mono", "invalid theme font")
        result[key] = value
        break
      case "radius":
        require_value(typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 24, "invalid theme radius")
        result.radius = value
        break
      case "palette":
        require_value(Array.isArray(value) && value.length > 0 && value.length <= 8, "expected 1–8 palette colors")
        result.palette = Object.freeze(Array.from(value, color))
        break
      default: require_value(false, "unknown theme token " + key)
    }
  }
  checked.add(result)
  return Object.freeze(result)
}
export function defineTheme(theme: DashboardTheme): DashboardTheme {
  return readTheme(theme)
}

const applied = new WeakMap<HTMLElement, DashboardTheme>()
function properties(theme: DashboardTheme, put: (name: string, value: string) => void) {
  for (const [key, value] of Object.entries(theme)) {
    if (key === "palette") {
      const colors = theme.palette!
      for (let i = 0; i < 8; i++) put("--dashboard-series-" + (i + 1), colors[i % colors.length]!)
    } else if (key === "font" || key === "headingFont") {
      put(key === "font" ? "--dashboard-font" : "--dashboard-heading-font", fonts[theme[key]!])
    } else {
      put("--dashboard-" + key, key === "radius" ? value + "px" : String(value))
    }
  }
}
// Only remove declarations owned by the previous theme. Ordinary author CSS still cascades.
export function applyDashboardTheme(element: HTMLElement, theme?: DashboardTheme) {
  const next = theme === undefined ? undefined : defineTheme(theme)
  const previous = applied.get(element)
  if (previous === next) return
  if (previous) properties(previous, name => { element.style.removeProperty(name) })
  if (next) {
    properties(next, (name, value) => element.style.setProperty(name, value))
    applied.set(element, next)
  } else {
    applied.delete(element)
  }
}
