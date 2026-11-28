import test from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"
import { defineDashboard, defineTheme, readDashboard, prepareDashboard, DashboardError, limits } from "effect-ui-dashboard"
import { applyDashboardTheme } from "effect-ui-dashboard/element"

const base = { version:1, title:"Route", source:"samples", fields:{ day:"text", rock:"number", soil:"number" } }
const panels = [
  { kind:"bar", title:"Stations", series:["rock","soil"] },
  { kind:"donut", title:"Material", series:["rock","soil"], theme:{ accent:"#704200" } },
  { kind:"heatmap", title:"Field days", x:"day", y:"rock", columns:7 },
]
const spec = defineDashboard({ ...base, panels, theme:{accent:"#223344", palette:["#124578","#656565"]} })
test("chart projections preserve source values, sums, order and explicit bounds", () => {
  const rows = Array.from({length:100}, (_,i) => ({day:"Day " + i, rock:i, soil:0}))
  const frame = prepareDashboard(spec,rows)
  assert.deepEqual(readDashboard(JSON.stringify(spec)),spec)
  assert.equal(frame.theme,spec.theme)
  assert.equal(frame.panels[1].theme,spec.panels[1].theme)
  assert.deepEqual(frame.panels[0].items, [{label:"rock",value:4950},{label:"soil",value:0}])
  assert.equal(frame.panels[1].total,4950)
  const heat = frame.panels[2]
  assert.equal(heat.items.length, limits.heat_cells)
  assert.equal(heat.items[0].label,"Day 16")
  assert.equal(heat.rowCount,100)
  assert.deepEqual([heat.low,heat.high],[16,99])
  for (const p of prepareDashboard(spec,[]).panels) assert.deepEqual(p.items,[])
  const zero = prepareDashboard(spec,[{day:"S",rock:0,soil:0}]).panels
  assert.equal(zero[1].total,0)
  assert.deepEqual([zero[2].low,zero[2].high],[0,0])
  assert.throws(()=>prepareDashboard(spec,[{day:"S",rock:-1,soil:2}]),DashboardError)
  assert.equal(prepareDashboard(defineDashboard({...base,panels:[panels[0]]}),[{day:"S",rock:-2,soil:1}]).panels[0].items[0].value,-2)
})
test("invalid bindings, ambiguous categories and unbounded style input fail validation", () => {
  for (const p of [{...panels[0],series:["day"]},{...panels[1],series:["rock","rock"]},{...panels[0],series:[]},
    {...panels[2],columns:15},{...panels[2],columns:0},{...panels[2],y:"day"}])
    assert.throws(()=>readDashboard(JSON.stringify({...base,panels:[p]})),DashboardError)
  for (const theme of [null,{radius:-1},{radius:2.7},{font:"custom"},{accent:"url(file)"},{palette:[]},
    {palette:Array(9).fill("#112233")},{palette:[null]},{unknown:true}]) {
    assert.throws(()=>readDashboard(JSON.stringify({...base,panels,theme})),DashboardError)
    assert.throws(()=>readDashboard(JSON.stringify({...base,panels:[{...panels[0],theme}]})),DashboardError)
  }
})
test("a partial theme inherits and removing it releases the owned CSS properties", () => {
  const dom = new JSDOM("<main><section></section></main>")
  const parent = dom.window.document.querySelector("main"), card = parent.firstChild
  const palette = ["#112233"]
  const theme = defineTheme({palette,accent:"#334455",radius:11,headingFont:"serif"})
  palette[0] = "#ffffff"
  applyDashboardTheme(parent,theme)
  applyDashboardTheme(card,{accent:"#443322"})
  assert.equal(parent.style.getPropertyValue("--dashboard-series-8"),"#112233")
  assert.equal(parent.style.getPropertyValue("--dashboard-radius"),"11px")
  assert.equal(card.style.getPropertyValue("--dashboard-radius"),"")
  card.style.setProperty("--local-token","1")
  applyDashboardTheme(card,{radius:2})
  assert.equal(card.style.getPropertyValue("--dashboard-accent"),"")
  applyDashboardTheme(card)
  assert.equal(card.style.getPropertyValue("--dashboard-radius"),"")
  assert.equal(card.style.getPropertyValue("--local-token"),"1")
  dom.window.close()
})
