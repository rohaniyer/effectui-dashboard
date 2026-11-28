import { defineDashboard } from "effect-ui-dashboard"

export const definition = defineDashboard({
  version: 1, title: "Run health", source: "dailyRuns",
  fields: { day: "text", runs: "number", failed: "number" },
  panels: [
    { kind: "metric", title: "Total runs", sum: "runs" },
    { kind: "line", title: "Runs per day", x: "day", y: "runs" },
    { kind: "table", title: "Daily breakdown", columns: ["day", "runs", "failed"], limit: 25 },
  ],
})
export function fixture(count, revision = 0) {
  return Array.from({ length: count }, (_, i) => ({
    day: "Day " + (i + 1), runs: (i * 37 + revision * 13) % 193, failed: (i + revision) % 7,
  }))
}
