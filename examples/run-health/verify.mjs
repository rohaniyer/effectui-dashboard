import assert from "node:assert/strict"

// Exercise both hosts with real control events. Independent reductions of the ledger
// catch a view that updated only one panel or combined station results incorrectly.
export async function verify_survey(dom) {
  const { document } = dom.window
  const find = selector => {
    const node = document.querySelector(selector)
    assert.ok(node, "Missing " + selector)
    return node
  }
  async function settled(days, station) {
    for (let i = 0; i < 500; i++) {
      const rows = [...document.querySelectorAll("#daily-log tbody tr")]
      const bars = [...document.querySelectorAll("[data-panel=bar] .dashboard-mark")]
      const stationMatches = bars.length === 3 && bars.every(b =>
        (Number(b.querySelector("strong").textContent.replaceAll(",","")) > 0) ===
        (station === "All stations" || b.querySelector(".dashboard-category").textContent === station))
      if (stationMatches && rows.length === days && document.querySelector("[aria-busy=true]") === null &&
          document.querySelector("[data-days][aria-pressed=true]")?.dataset.days === String(days) &&
          document.querySelector(".station-summary")?.textContent === (station === "All stations" ? "3 stations" : station)) {
        return rows
      }
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    assert.fail("Survey did not settle on " + days + " days / " + station)
  }

  const initial = (await settled(14, "All stations")).map(r => r.textContent)
  function inspectNewCharts(rows, sums) {
    const buttons = kind => [...find('[data-panel="' + kind + '"]').querySelectorAll("button.dashboard-mark")]
    const bars = buttons("bar"), slices = buttons("donut"), cells = buttons("heatmap")
    for (const marks of [bars, slices]) {
      assert.equal(marks.length, 3)
      assert.equal(marks.reduce((total,b) => total + Number(b.querySelector("strong").textContent.replaceAll(",","")),0), sums[0])
    }
    assert.equal(cells.length, rows.length)
    for (const [i, cell] of cells.entries()) {
      assert.equal(cell.getAttribute("aria-label"), rows[i].cells[0].textContent + ", " + rows[i].cells[2].textContent)
    }
    const active = find("#station-filter").value
    for (const button of bars) {
      if (active !== "All stations" && button.querySelector("span").textContent !== active)
        assert.equal(button.querySelector("strong").textContent, "0")
    }
    const frames = find("effect-ui-dashboard").snapshot.panels
    const plot = kind => frames.find(frame => frame.kind === kind)
    const marks = kind => [...find('[data-panel="' + kind + '"]').querySelectorAll(".dashboard-plot-mark")]
    const histogram = plot("histogram")
    const samples = rows.map(row => Number(row.cells[1].textContent))
    assert.deepEqual([...histogram.bins].map(bin => bin.count), [...histogram.bins].map((bin, i) =>
      samples.filter(n => n >= bin.low && (n < bin.high || i === histogram.bins.length - 1 && n === bin.high)).length))
    assert.equal(marks("histogram").length, histogram.bins.length)
    for (const [i, row] of rows.entries()) {
      const [date, sample, distance] = row.cells
      const pair = plot("scatter").points[i]
      assert.deepEqual([pair.label, pair.x, pair.y], [date.textContent, Number(distance.textContent), Number(sample.textContent)])
      const bucket = plot("stacked").buckets[i]
      assert.equal(bucket.parts.reduce((sum,n) => sum + n, 0), samples[i])
      assert.equal(bucket.label,date.textContent)
    }
    for (const kind of ["scatter","stacked"]) {
      const items = marks(kind)
      assert.equal(items.length, rows.length)
      items[0].focus()
      items[0].dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"End",bubbles:true}))
      assert.equal(document.activeElement,items.at(-1))
      items.at(-1).click()
      assert.equal(find('[data-panel="' + kind + '"] .dashboard-reading').textContent,items.at(-1).title)
      items.at(-1).dispatchEvent(new dom.window.KeyboardEvent("keydown",{key:"Escape",bubbles:true}))
      items.at(-1).blur()
    }
    slices[1].focus()
    assert.equal(find(".dashboard-ring-label").textContent, "Soil")
    if (slices[1].getAttribute("aria-pressed") !== "true") slices[1].click()
    assert.equal(slices[1].getAttribute("aria-pressed"), "true")
    cells[0].focus()
    cells[0].dispatchEvent(new dom.window.KeyboardEvent("keydown", {key:"End",bubbles:true}))
    assert.equal(document.activeElement, cells.at(-1))
    assert.equal(find('[data-panel=heatmap] .dashboard-reading').textContent, "Nov 28 · " + rows.at(-1).cells[2].textContent + " Distance")
    cells.at(-1).blur()
  }
  function inspectChart(rows) {
    const plot = find(".dashboard-plot"), overlay = find(".dashboard-inspection")
    // jsdom has no layout engine. Give the pointer handler a known CSS-pixel rectangle.
    const rect = { left: 50, width: 420 }
    plot.getBoundingClientRect = () => rect
    const pointer = (name, x, pointerType) => {
      const event = new dom.window.MouseEvent(name, { clientX: x, bubbles: true })
      Object.defineProperty(event, "pointerType", { value: pointerType })
      plot.dispatchEvent(event)
    }
    const key = key => plot.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key, bubbles:true }))
    function check(index) {
      const [date, samples] = rows[index].cells
      assert.equal(overlay.hidden, false)
      assert.equal(find(".dashboard-tip span").textContent, date.textContent)
      assert.equal(find(".dashboard-tip strong").textContent, "Samples · " + samples.textContent)
      assert.equal(plot.getAttribute("aria-valuenow"), String(index + 1))
      assert.match(plot.getAttribute("aria-valuetext"), new RegExp(date.textContent))
    }
    rows.forEach((_, i) => {
      pointer("pointermove", rect.left + rect.width * i / (rows.length - 1), "mouse")
      check(i)
    })
    pointer("pointerleave", 500, "mouse")
    assert.equal(overlay.hidden, true)
    pointer("pointerdown", rect.left, "touch")
    pointer("pointerleave", rect.left, "touch")
    check(0)
    key("End"); check(rows.length - 1)
    key("ArrowLeft"); check(rows.length - 2)
    key("Home"); key("ArrowRight"); check(1)
    key("Escape")
    assert.equal(overlay.hidden, true)
    plot.blur()
  }
  for (const days of [7,28,14]) {
    find('[data-days="' + days + '"]').click()
    const totals = []
    for (const station of ["Basecamp","Saddle","Lookout","All stations"]) {
      const select = find("select")
      select.value = station
      select.dispatchEvent(new dom.window.Event("change", { bubbles: true }))
      await new Promise(resolve => setTimeout(resolve, 0))
      const rows = await settled(days, station)
      const sums = [1,2,3].map(c => rows.reduce((s,r) => s + Number(r.cells[c].textContent), 0))
      assert.deepEqual([...document.querySelectorAll("output")].map(o => Number(o.textContent.replaceAll(",",""))), sums)
      assert.equal(rows[0].cells[0].textContent, "Nov " + (29-days))
      assert.equal(rows.at(-1).cells[0].textContent, "Nov 28")
      assert.equal(document.querySelectorAll("svg.spark").length, 3)
      assert.equal(find(".plot .series").getAttribute("d").split("L").length, days)
      inspectNewCharts(rows, sums)
      inspectChart(rows)
      totals.push(sums)
    }
    assert.deepEqual(totals[3], [0,1,2].map(i => totals[0][i] + totals[1][i] + totals[2][i]))
  }
  find('.pin[data-station=Saddle]').click()
  await settled(14, "Saddle")
  assert.equal(find("select").value,"Saddle")
  find('.pin[data-station=Saddle]').click()
  const final = (await settled(14, "All stations")).map(r => r.textContent)
  assert.deepEqual(final, initial)
  const theme = find("#theme-filter")
  assert.deepEqual([...theme.options].map(o => o.value),["Field journal","Coastal atlas","Night watch","Press proof"])
  for (const [name, accent] of [["Coastal atlas", "#275e89"], ["Night watch", "#82d8c3"], ["Press proof", "#91334c"], ["Field journal", "#2b5947"]]) {
    theme.value = name
    theme.dispatchEvent(new dom.window.Event("change", {bubbles:true}))
    for (let i = 0; i < 100 && find("effect-ui-dashboard").style.getPropertyValue("--dashboard-accent") !== accent; i++)
      await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(find("effect-ui-dashboard").style.getPropertyValue("--dashboard-accent"), accent)
    assert.equal(find("[data-panel=line]").style.getPropertyValue("--dashboard-accent"), "#b44d29")
    assert.equal(find("[data-panel=bar]").style.getPropertyValue("--dashboard-accent"), "")
    assert.equal(find(".guide-name").textContent, name)
    assert.equal(document.documentElement.style.colorScheme, name === "Night watch" ? "dark" : "light")
    const saved = JSON.parse(decodeURIComponent(find("#save-definition").href.split(",").slice(1).join(",")))
    assert.equal(saved.theme.accent, accent)
    assert.deepEqual(saved.panels.find(p=>p.kind==="line").theme, {accent:"#b44d29"})
  }
  const custom = find("traverse-yield")
  const beforeLive = Number(find("[data-panel=metric] output").textContent.replaceAll(",",""))
  find("#live-toggle").click()
  for (let i = 0; i < 200 && Number(find("[data-panel=metric] output").textContent.replaceAll(",","")) === beforeLive; i++)
    await new Promise(resolve => setTimeout(resolve,10))
  const afterLive = Number(find("[data-panel=metric] output").textContent.replaceAll(",",""))
  assert.ok(afterLive > beforeLive, "live packets update all panels")
  const stationBars = document.querySelectorAll("[data-panel=bar] .dashboard-mark")
  stationBars[1].click()
  const filtered = await settled(14,"Saddle")
  const scatterMark = find("[data-panel=scatter] .dashboard-plot-mark")
  theme.value = "Night watch"
  theme.dispatchEvent(new dom.window.Event("change",{bubbles:true}))
  for (let i=0; i<100 && find("effect-ui-dashboard").snapshot.theme.accent !== "#82d8c3"; i++)
    await new Promise(resolve => setTimeout(resolve,10))
  assert.equal(find("effect-ui-dashboard").snapshot.theme.accent, "#82d8c3")
  assert.equal(find("#station-filter").value,"Saddle")
  assert.equal(find("[data-days][aria-pressed=true]").dataset.days,"14")
  assert.equal(find("#live-toggle").getAttribute("aria-pressed"),"true")
  assert.equal(find("[data-panel=scatter] .dashboard-plot-mark"),scatterMark)
  find("#replay-motion").click()
  find("#live-toggle").click()
  assert.equal(find("#live-toggle").getAttribute("aria-pressed"),"false")
  const counts = filtered.reduce((sum,row)=>sum + Number(row.cells[1].textContent),0)
  const km = filtered.reduce((sum,row)=>sum + Number(row.cells[2].textContent),0)
  assert.equal(find("traverse-yield"),custom)
  assert.equal(custom.querySelector("strong").textContent,(counts/km).toFixed(1))
  document.querySelectorAll("[data-panel=bar] .dashboard-mark")[1].click()
  await settled(14,"All stations")
  find("#open-definition").click()
  assert.ok(find("dialog").hasAttribute("open"))
  const descriptor = JSON.parse(find("#definition-code").textContent)
  assert.equal(descriptor.panels.length,12)
  assert.deepEqual(JSON.parse(decodeURIComponent(find("#save-definition").href.split(",").slice(1).join(","))), descriptor)
  find("#close-definition").click()
  assert.equal(find("dialog").hasAttribute("open"),false)
}
