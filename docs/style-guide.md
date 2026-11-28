# Dashboard style guide

Start with a named theme for the application. Assign it to a dashboard once. A panel can specify just the tokens it needs to change. Both levels travel with the saved JSON definition, so loading a dashboard restores its appearance.

```ts
import { defineDashboard, defineTheme } from "effect-ui-dashboard"
import "effect-ui-dashboard/style.css"

const fieldJournal = defineTheme({
  accent: "#2b5947",
  surface: "#fdfcf7",
  text: "#202d28",
  muted: "#56665b",
  border: "#d4d6c9",
  palette: ["#3f6851", "#bf7441", "#6685a1"],
  font: "sans",
  headingFont: "serif",
  radius: 8,
})

export const survey = defineDashboard({
  version: 1, title: "Material survey", source: "samples",
  fields: { day: "text", rock: "number", soil: "number" },
  theme: fieldJournal,
  panels: [
    { kind: "bar", title: "Material totals", series: ["rock", "soil"] },
    { kind: "donut", title: "Composition", series: ["rock", "soil"] },
    { kind: "heatmap", title: "Daily rock samples", x: "day", y: "rock", columns: 7 },
    { kind: "line", title: "Rock samples", x: "day", y: "rock",
      theme: { accent: "#b44d29" } },
  ],
})
```

## Token reference

| Token | Accepted values | Where it appears |
| --- | --- | --- |
| `accent` | Six-digit hex | Line, point inspector, bars, heatmap intensity and keyboard focus |
| `palette` | 1–8 six-digit hex colors | Donut slices and their keyed legend, in declared series order. Short palettes cycle. |
| `surface`, `text` | Six-digit hex | Panel background and foreground |
| `muted`, `border` | Six-digit hex | Secondary readings, chart tracks, separators and panel outlines |
| `font`, `headingFont` | `sans`, `serif`, `mono` | Body and panel-heading font stacks |
| `radius` | Integer from 0 to 24 | Panel corner radius in CSS pixels |

## Inheritance and overrides

For each token, the panel setting takes precedence over the dashboard setting. Undeclared tokens inherit from the host's CSS custom properties and then use the package stylesheet's defaults. Providing a panel palette replaces the whole palette at that panel. A dashboard with no theme still renders using the defaults.

Use `defineTheme({ ...fieldJournal, accent: "#275e89" })` to derive another named theme. Pass the new definition through `prepareDashboard` and assign the resulting snapshot to the view. A removed override immediately falls back to the inherited value on the next render.

To extend the same theme to other page elements, call `applyDashboardTheme(container, fieldJournal)` from `effect-ui-dashboard/element`. The helper sets inherited CSS custom properties on that container. Call it without a theme to remove the properties it set. Custom widgets can use `var(--dashboard-accent)`, `var(--dashboard-heading-font)` and `var(--dashboard-series-1)` through `var(--dashboard-series-8)`.

## Switch style guides in Traverse

Choose a preset from the **Theme** menu while filtering a station or receiving live readings. It changes the page, built-in charts and custom yield chart in place. The sampling line has its own orange accent. Open **Style guide & JSON** to see which tokens the line inherits and which one it overrides. [Preset definitions](../examples/run-health/src/themes.ts) · [Demo](../examples/run-health/preview.html)

| Preset | Color | Typography and shape |
| --- | --- | --- |
| Field journal | Forest green on warm paper | Serif headings, 8 px corners |
| Coastal atlas | Ocean blue on cool white | Sans-serif headings, 14 px corners |
| Night watch | Mint and apricot on charcoal | Monospaced headings, 5 px corners |
| Press proof | Burgundy and slate on cream | Serif throughout, square corners |

## Entrance motion

Panels animate on their first nonempty appearance in the viewport. The line reveals from left to right. Horizontal bars grow from zero, histogram and stacked columns rise from the baseline, and scatter points appear in sequence. The heatmap fills cell by cell and the donut rotates into place. Dense plots with more than 48 targets fade as one layer. The longest entrance, including stagger, takes 550 ms.

Live updates, theme switches and filters preserve mounted charts. The replay arrow beside the theme menu re-arms the entrances, including charts further down the page. In your own host, call `dashboardElement.replayAnimations()`. With reduced motion enabled, the final marks appear immediately. Turning it on during an animation cancels the animation.

A registered renderer can mark individual elements with `data-chart-ink` to opt into the fade. Otherwise its root fades in. The custom chart inherits the dashboard and panel theme tokens.
