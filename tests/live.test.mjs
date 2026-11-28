import test from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"
import { createDashboardFeed, defineDashboard, prepareDashboard, pollDashboard, DashboardError } from "effect-ui-dashboard"
import { registerDashboardChart, registerDashboardElement, dashboard_tag } from "effect-ui-dashboard/element"
const base = {version:1,title:"Source",source:"events",fields:{key:"text",reading:"number"}}
const spec = defineDashboard({...base,panels:[{kind:"line",title:"Readings",x:"key",y:"reading"}]})
test("a burst commits only its newest window and malformed updates keep the prior commit", () => {
  const published = [], errors = []
  let calls = 0
  const feed = createDashboardFeed({publish:s => published.push(s),onError:e=>errors.push(e)})
  for (let i=0;i<100;i++) feed.push(spec,()=>{ calls++; return [{key:"now",reading:i}] })
  feed.flush()
  assert.equal(calls,1)
  assert.equal(published.length,1)
  assert.equal(feed.snapshot.panels[0].points[0].value,99)
  feed.push(spec,[{key:"bad",reading:NaN}]); feed.flush()
  assert.ok(errors[0] instanceof DashboardError)
  assert.equal(feed.snapshot,published[0])
  feed.push(spec,[{key:"late",reading:100}]); feed.close(); feed.flush()
  assert.equal(published.length,1)
  assert.throws(()=>feed.push(spec,[]),DashboardError)
})
test("narrow plots preserve extrema and endpoint labels within a smaller budget", () => {
  const rows = Array.from({length:10000},(_,i)=>({key:String(i),reading:i===4987?800:Math.sin(i)}))
  const narrow = prepareDashboard(spec,rows,{plotWidth:90}).panels[0]
  const wide = prepareDashboard(spec,rows,{plotWidth:900}).panels[0]
  assert.ok(narrow.points.length<=30 && wide.points.length>narrow.points.length)
  assert.equal(narrow.points[0].label,"0")
  assert.equal(narrow.points.at(-1).label,"9999")
  assert.ok(narrow.points.some(p=>p.value===800))
})
test("polling cancels in-flight work and suppresses late results", async () => {
  let resolve, signal, calls=0
  const outputs = []
  const stop = pollDashboard({intervalMs:16,load:s=>{calls++;signal=s;return new Promise(r=>{resolve=r})},
    receive:x=>outputs.push(x),onError:e=>outputs.push(e)})
  await new Promise(r=>setTimeout(r,32))
  assert.equal(calls,1)
  stop(); resolve(42); await Promise.resolve()
  assert.ok(signal.aborted)
  assert.deepEqual(outputs,[])
})
test("registered custom charts receive bounded frames and retain their instance across refreshes", () => {
  const dom = new JSDOM("<body></body>")
  globalThis.HTMLElement = dom.window.HTMLElement
  globalThis.customElements = dom.window.customElements
  try {
    class Widget extends HTMLElement { set frame(f) { this.textContent = String(f.rows[0]?.[1]); this.last=f } }
    customElements.define("test-widget",Widget)
    registerDashboardChart("DemoWidget","test-widget")
    registerDashboardElement()
    const el = dom.window.document.body.appendChild(dom.window.document.createElement(dashboard_tag))
    const panel = {kind:"custom",renderer:"DemoWidget",title:"Demo",columns:["key","reading"],limit:1}
    const custom = defineDashboard({...base,panels:[panel]})
    el.snapshot=prepareDashboard(custom,[{key:"a",reading:1},{key:"b",reading:2}])
    const mounted=el.querySelector("test-widget")
    assert.equal(mounted.last.rows.length,1); assert.equal(mounted.last.total,2)
    el.snapshot=prepareDashboard(custom,[{key:"a",reading:3}])
    assert.equal(el.querySelector("test-widget"),mounted); assert.equal(mounted.textContent,"3")
    assert.throws(()=>{el.snapshot=prepareDashboard(defineDashboard({...base,panels:[{...panel,renderer:"Unknown"}]}),[])},DashboardError)
    assert.equal(mounted.textContent,"3")
  } finally { dom.window.close(); delete globalThis.HTMLElement; delete globalThis.customElements }
})
