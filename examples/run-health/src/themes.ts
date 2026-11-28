import { defineTheme } from "effect-ui-dashboard"

const journal = defineTheme({
  accent: "#2b5947", surface: "#fdfcf7", text: "#202d28", muted: "#56665b", border: "#d4d6c9",
  palette: ["#3f6851", "#bf7441", "#6685a1"], font: "sans", headingFont: "serif", radius: 8,
})

export const guides = {
  "Field journal": {
    theme: journal, paper: "#f5f4ed", mast: "#202d28", highlight: "#bb4b28", scheme: "light",
    description: "Warm paper, forest-green marks and serif headings.",
  },
  "Coastal atlas": {
    theme: defineTheme({
      ...journal, accent: "#275e89", surface: "#f7fbfc", text: "#173445", muted: "#476475", border: "#c4d6df",
      palette: ["#245d86", "#558f94", "#ad743d"], headingFont: "sans", radius: 14,
    }),
    paper: "#e9f2f5", mast: "#17394b", highlight: "#21688b", scheme: "light",
    description: "Ocean blue, cool white surfaces and rounded sans-serif cards.",
  },
  "Night watch": {
    theme: defineTheme({
      ...journal, accent: "#82d8c3", surface: "#1a2529", text: "#edf3ed", muted: "#b1c3be", border: "#40534f",
      palette: ["#82d8c3", "#e5ab70", "#aaa5eb"], headingFont: "mono", radius: 5,
    }),
    paper: "#111a1d", mast: "#0b1215", highlight: "#efa66f", scheme: "dark",
    description: "Mint traces on charcoal with monospaced instrument headings.",
  },
  "Press proof": {
    theme: defineTheme({
      ...journal, accent: "#91334c", surface: "#fffaf3", text: "#312527", muted: "#6e575b", border: "#cbbab4",
      palette: ["#91334c", "#486076", "#a97e4b"], font: "serif", headingFont: "serif", radius: 0,
    }),
    paper: "#f2e9de", mast: "#49232f", highlight: "#91334c", scheme: "light",
    description: "Burgundy ink, book typography and square-cornered panels.",
  },
} as const

export type Appearance = keyof typeof guides
export const appearances = Object.freeze(Object.keys(guides) as [Appearance, ...Appearance[]])
export const defaultAppearance: Appearance = "Field journal"
export const activityTheme = defineTheme({ accent: "#b44d29" })
