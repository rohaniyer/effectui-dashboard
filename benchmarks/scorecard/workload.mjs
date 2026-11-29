import * as arm from "experiment"
import * as oracle from "baseline"
import { registerDashboardElement, dashboard_tag } from "experiment-element"

const heat = {kind:"heatmap",title:"Station heat",x:"day",y:"reading",columns:7}
const line = {kind:"line",title:"Daily trend",x:"day",y:"reading"}
const metric = {kind:"metric",title:"Samples",sum:"reading"}
function definition(panels) {
  return {version:1,title:"Survey",source:"stations",fields:{day:"text",reading:"number",unused:"text"},panels}
}
const rows = (n,station=0) => Array.from({length:n},(_,i)=>({
  day:"Day "+i, reading:i===1 ? 99999 : (i*37+station*13)%193, unused:"ok"
}))
const assert = (condition,message) => { if (!condition) throw Error(message) }
function same(a,b) { assert(JSON.stringify(a)===JSON.stringify(b),"Snapshot or error mismatch") }
function errorOf(fn) {
  try {fn()} catch(e) {return [e.name,e.message]}
  throw Error("Expected validation failure")
}
export function safety() {
  const counts={}
  for (const n of [14,10000]) {
    for (const panels of [[heat],[line,heat,metric],[{kind:"table",title:"Prefix",columns:["day"],limit:3},heat]]) {
      const spec=arm.defineDashboard(definition(panels)), expected=oracle.defineDashboard(definition(panels))
      const input=rows(n)
      const project=arm.captureWindow?.(spec,input) ?? (options=>arm.prepareDashboard(spec,input,options))
      for (const plotWidth of [32,640]) same(project({plotWidth}),oracle.prepareDashboard(expected,input,{plotWidth}))
      if (panels.length===1) counts[n]=arm.inspectSlots(spec,input)
      const invalid=[...input];invalid[0]={...invalid[0],reading:Infinity}
      same(errorOf(()=>arm.prepareDashboard(spec,invalid)),errorOf(()=>oracle.prepareDashboard(expected,invalid)))
      same(errorOf(()=>arm.prepareDashboard(spec,invalid,{plotWidth:-1})),errorOf(()=>oracle.prepareDashboard(expected,invalid,{plotWidth:-1})))
      if(arm.captureWindow)same(errorOf(()=>arm.captureWindow(spec,invalid)),errorOf(()=>oracle.prepareDashboard(expected,invalid)))
      const feed=arm.createDashboardFeed({publish(){},onError(e){errors.push(e.message)}})
      const errors=[]
      feed.push(spec,input);feed.flush()
      const good=feed.snapshot
      for(const field of ["reading","unused"]){
        let calls=0
        const invalid=[...input];invalid[0]={...invalid[0]}
        Object.defineProperty(invalid[0],field,{get(){calls++;return 0}})
        const baseline=errorOf(()=>oracle.prepareDashboard(expected,invalid))
        same(errorOf(()=>arm.prepareDashboard(spec,invalid)),baseline)
        if(arm.captureWindow) same(errorOf(()=>arm.captureWindow(spec,invalid)),baseline)
        feed.push(spec,invalid);feed.flush()
        assert(feed.snapshot===good && errors.at(-1)===baseline[1] && calls===0,"Failure atomicity / accessor")
      }
      feed.close()
      if(arm.captureWindow){
        let reads=0
        const proxies=input.map(row=>new Proxy(row,{getOwnPropertyDescriptor(target,key){reads++;return Reflect.getOwnPropertyDescriptor(target,key)}}))
        const capture=arm.captureWindow(spec,proxies), initial=reads
        const clean=structuredClone(input)
        input[0].reading=-99; proxies[1]={}; proxies.length=0
        for(const plotWidth of [0,120,640]) same(capture({plotWidth}),oracle.prepareDashboard(expected,clean,{plotWidth}))
        assert(reads===initial && initial===3*n,"Ownership or descriptor reads")
      }
    }
  }
  return counts
}
registerDashboardElement()
export function fixture(n,mode,uses=1){
  const panels=mode==="heat"?[heat]:[heat,line,metric]
  const spec=arm.defineDashboard(definition(panels)), expected=oracle.defineDashboard(definition(panels))
  const windows=[rows(n),rows(n,1),rows(Math.max(1,n>>1),1)]
  const element=document.createElement(dashboard_tag)
  document.body.replaceChildren(element)
  const feed=arm.createDashboardFeed({publish:s=>{element.snapshot=s},onError:e=>{throw e}})
  let held
  function input(i){return windows[mode==="station" && i%2 ? 2:i%2]}
  function operate(i){
    const data=input(i)
    if(mode==="burst" || mode==="station"){
      for(let j=0;j<32;j++) feed.push(spec,()=>j===31?data:windows[0])
      feed.flush()
    }else{
      const capture=arm.captureWindow?.(spec,data)
      for(let j=0;j<uses;j++){
        const options={plotWidth:(i+j)%2?180:840}
        if(mode==="resize")element.style.width=options.plotWidth+"px"
        element.snapshot=capture?capture(options):arm.prepareDashboard(spec,data,options)
      }
    }
  }
  function verify(i){
    const options=mode==="burst" || mode==="station"?{}:{plotWidth:(i+uses-1)%2?180:840}
    same(element.snapshot,oracle.prepareDashboard(expected,input(i),options))
  }
  return {operate,verify,hold(){held=arm.captureWindow?.(spec,windows[0]) ?? arm.prepareDashboard(spec,windows[0]);return !!held},
    release(){held=undefined}, close(){feed.close();element.remove()}}
}
