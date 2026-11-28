export function panel_element(h, p, index) {
  const heading = h("h3", null, p.title)
  const section = { key: index, "data-panel": p.kind }
  if (p.kind === "metric") return h("section", section, heading, h("output", null, p.value))
  if (p.kind === "line") return h("section", section, heading,
    h("svg", { viewBox: "0 0 1000 160", role: "img", "aria-label": p.title + ". " + p.extent },
      h("path", { d: p.path, fill: "none", stroke: "currentColor", strokeWidth: 2,
        strokeLinecap: "round", vectorEffect: "non-scaling-stroke" })), h("small", null, p.extent))
  return h("section", section, heading, h("table", null,
    h("thead", null, h("tr", null, p.columns.map(c => h("th", { key: c, scope: "col" }, c)))),
    h("tbody", null, p.rows.map((row, r) => h("tr", { key: r },
      row.map((cell, c) => h("td", { key: c }, String(cell))))))),
    h("small", null, p.rows.length + " of " + p.total + " rows"))
}
export function dashboard_element(h, frame) {
  return h("div", null, h("h2", null, frame.title), frame.panels.map((p, i) => panel_element(h, p, i)))
}
