import { select } from "d3-selection"
export function mount(host) {
  const root = select(host).append("div")
  const title = root.append("h2")
  return { write(frame) {
    title.text(frame.title)
    root.selectAll("section").data(frame.panels, d => d.kind).join("section").attr("data-panel", d => d.kind)
      .each(function(p) {
        const panel = select(this)
        panel.selectAll("h3").data([p.title]).join("h3").text(d => d)
        if (p.kind === "metric") {
          panel.selectAll("output").data([p.value]).join("output").text(d => d)
        } else if (p.kind === "line") {
          const svg = panel.selectAll("svg").data([p]).join("svg")
            .attr("viewBox", "0 0 1000 160").attr("role", "img").attr("aria-label", p.title + ". " + p.extent)
          svg.selectAll("path").data([p.path]).join("path").attr("d", d => d).attr("stroke","currentColor")
            .attr("stroke-width",2).attr("fill","none").attr("stroke-linecap","round").attr("vector-effect","non-scaling-stroke")
          panel.selectAll("small").data([p.extent]).join("small").text(d => d)
        } else {
          const table = panel.selectAll("table").data([p]).join("table")
          table.selectAll("thead").data([p]).join("thead").selectAll("tr").data([p]).join("tr")
            .selectAll("th").data(p.columns).join("th").attr("scope","col").text(d => d)
          table.selectAll("tbody").data([p]).join("tbody").selectAll("tr").data(p.rows).join("tr")
            .selectAll("td").data(row => row).join("td").text(d => d)
          panel.selectAll("small").data([p]).join("small").text(d => d.rows.length + " of " + d.total + " rows")
        }
      })
  }, close() { root.remove() } }
}
