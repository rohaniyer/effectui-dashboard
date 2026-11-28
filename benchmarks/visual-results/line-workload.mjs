import * as echarts from "echarts"
import { defineDashboard, prepareDashboard } from "effect-ui-dashboard"
import { mount } from "../adapters/element.mjs"
import { fixture } from "../fixture.mjs"

const spec = defineDashboard({version:1,title:"Daily runs",source:"dailyRuns",fields:{day:"text",runs:"number",failed:"number"},
  panels:[{kind:"line",title:"Runs per day",x:"day",y:"runs"}]})
const frames = Array.from({length:25}, (_,i) => prepareDashboard(spec, fixture(10000,i)))
const axis = max => ({type:"value", min:0, max, show:false})
function echartsWriter(host) {
  const chart = echarts.init(host, null, {renderer:"svg", width:1000,height:160})
  chart.setOption({animation:false, grid:{top:0,left:0,right:0,bottom:0},
    xAxis:axis(1000), yAxis:{...axis(160),inverse:true}, series:[{type:"line",showSymbol:false,clip:false,lineStyle:{width:2},data:[]}]})
  return {write(frame) {chart.setOption({series:[{data:frame.panels[0].points.map(({x,y})=>[x,y])}]})},close(){chart.dispose()}}
}

window.measure = async function(name) {
  const host = document.querySelector("main")
  const writer = name === "element" ? mount(host) : echartsWriter(host)
  const samples = []
  let checked = 0
  for (let i=0;i<125;i++) {
    const frame = frames[i%frames.length]
    await new Promise(requestAnimationFrame)
    const start = performance.now()
    writer.write(frame)
    const elapsed = performance.now()-start
    const path = [...host.querySelectorAll("svg path")].find(p=>p.getAttribute("d")?.startsWith("M") && p.getTotalLength()>1500)
    const reference = document.createElementNS("http://www.w3.org/2000/svg","path")
    reference.setAttribute("d",frame.panels[0].path)
    if (!path || Math.abs(path.getTotalLength()-reference.getTotalLength())>1) throw Error("Line length mismatch")
    for(let j=0;j<=16;j++) {
      const a=path.getPointAtLength(path.getTotalLength()*j/16), b=reference.getPointAtLength(reference.getTotalLength()*j/16)
      if(Math.hypot(a.x-b.x,a.y-b.y)>1) throw Error("Line geometry mismatch")
    }
    checked++
    if (i>=25) samples.push(elapsed)
  }
  writer.close()
  return {samples,checked,pointCounts:frames.map(f=>f.panels[0].points.length)}
}
