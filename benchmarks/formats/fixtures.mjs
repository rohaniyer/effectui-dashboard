import { readFile } from "node:fs/promises"
import { JSDOM } from "jsdom"
import { definition as run_health } from "../fixture.mjs"

const card = (title, sum) => ({ kind:"metric", title, sum })
const trend = (title, x, y) => ({ kind:"line", title, x, y })
const ledger = (title, columns, limit) => ({ kind:"table", title, columns, limit })
const board = (title, source, fields, panels) => ({ version:1, title, source, fields, panels })
const station_fields = { date:"text", samples:"number", distance:"number", flags:"number" }
export async function scenarios() {
  const html = await readFile(new URL("../../examples/run-health/preview.html",import.meta.url),"utf8")
  const dom = new JSDOM(html,{runScripts:"dangerously"})
  let traverse
  try { traverse = JSON.parse(dom.window.document.querySelector("#definition-code").textContent) }
  finally { dom.window.close() }
  const floor = { hour:"text", good:"number", scrap:"number", stops:"number", minutes:"number" }
  const panels = Object.keys(floor).slice(1).flatMap(key => [
    card("Total " + key,key), trend(key + " per hour","hour",key), ledger(key + " log",["hour",key],12),
  ])
  return {
    "single-kpi":board("Samples","samples",{samples:"number"},[card("Collected","samples")]),
    "station-ledger":board("Stations","stations",station_fields,[ledger("Observations",Object.keys(station_fields),28)]),
    "distance-trend":board("Distance","distances",{date:"text",distance:"number"},[trend("Daily distance","date","distance")]),
    "run-health":run_health,
    "west-ridge":traverse,
    "production-shift":board("Shift report","shiftReadings",floor,[
      card("Parts accepted","good"),card("Scrapped parts","scrap"),trend("Minutes stopped","hour","minutes"),
      ledger("Hourly output",Object.keys(floor),24),
    ]),
    "twelve-panels":board("Floor overview","floorReadings",floor,panels),
  }
}
