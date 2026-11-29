import {launchShell,launchDisplayLab} from "./browser.mjs"
import {mkdirSync,writeFileSync,readFileSync,rmSync} from "node:fs"
import {cpus,release,arch} from "node:os"
import {execFileSync} from "node:child_process"
import {baseline,bundles,hash} from "./build.mjs"
import {presentationRun} from "./display.mjs"

const out="benchmarks/scorecard/results"
mkdirSync(out,{recursive:true})
const dedicated=process.argv.includes("--dedicated-display")
const {result:arms,tmp}=await bundles()
const seed=231127
let state=seed
function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32}
const raw={baseline,command:"pnpm scorecard",seed,head:execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim(),
  hashes:Object.fromEntries(Object.entries(arms).map(([k,v])=>[k,hash(v)])),lock:hash(readFileSync("pnpm-lock.yaml")),
  node:process.version,cpu:cpus()[0].model,kernel:release(),arch:arch(),viewport:[1280,900],display:dedicated?"Dedicated display, separate presentation tracing pass":"Windowless Chrome Headless Shell; presentation unavailable",
  warmup:8,operations:100,pairs:12,runs:[],errors:[]}
function save(){writeFileSync(out+"/samples.json",JSON.stringify(raw))}
let activeArm="setup"
const cases=name=>{
  const workloads=[]
  for(const n of [14,10000]){
    for(const mode of ["burst","station","heat"]) workloads.push({n,mode,uses:1})
    for(const uses of name==="window"?[1,2,4,8,16]:[1,4]) workloads.push({n,mode:"resize",uses})
  }
  return workloads
}
async function armRun(name,candidate){
  const headed=dedicated
  const browser=headed?await launchDisplayLab():await launchShell()
  try{
    raw.browser=await browser.version()
    const page=await browser.newPage()
    await page.setViewport({width:1280,height:900})
    await page.addStyleTag({content:readFileSync("packages/dashboard/dashboard.css","utf8")})
    await page.addScriptTag({content:arms[name]})
    const slots=await page.evaluate(()=>trial.safety())
    if(name==="tail" && (slots[10000].day!==84 || slots[10000].reading!==84)) throw Error("Tail retention budget")
    const ms={}
    for(const c of cases(candidate)){
      const key=[c.mode,c.n,c.uses].join("/")
      ms[key]=await page.evaluate(({n,mode,uses})=>{
        const f=trial.fixture(n,mode,uses), times=[]
        for(let i=-8;i<100;i++){
          const start=performance.now()
          f.operate(i+8)
          const t=performance.now()-start
          if(i>=0)times.push(t)
          if(i===-1 || i===0 || i===99)f.verify(i+8)
        }
        f.close();return times
      },c)
    }
    const presentation={}
    if(headed){
      for(const c of cases(candidate)){
        const key=[c.mode,c.n,c.uses].join("/")
        presentation[key]=await presentationRun(page,c,100)
      }
    }
    const cdp=await page.createCDPSession()
    const heap=async()=>{await cdp.send("HeapProfiler.collectGarbage");return (await cdp.send("Runtime.getHeapUsage")).usedSize}
    await page.evaluate(()=>window.diag=trial.fixture(10000,"heat"))
    await page.evaluate(()=>{for(let i=0;i<8;i++)diag.operate(i)})
    const idle=await heap()
    await cdp.send("HeapProfiler.startSampling",{samplingInterval:4096,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true})
    await page.evaluate(()=>{for(let i=0;i<100;i++)diag.operate(i)})
    const {profile}=await cdp.send("HeapProfiler.stopSampling")
    await page.evaluate(()=>diag.hold())
    const held=await heap()
    await page.evaluate(()=>diag.release())
    const released=await heap()
    function bytes(node){return node.selfSize+node.children.reduce((s,c)=>s+bytes(c),0)}
    return {slots,ms,presentation,headed,memory:{idle,held,released,allocatedPerUpdate:bytes(profile.head)/100}}
  }finally{await browser.close()}
}
try{
  for(const candidate of ["window","tail"]){
    const orders=Array.from({length:12},(_,i)=>i<6?["baseline",candidate]:[candidate,"baseline"])
    for(let i=11;i>0;i--){const j=Math.floor(random()*(i+1));[orders[i],orders[j]]=[orders[j],orders[i]]}
    for(const [pair,order] of orders.entries()){
      const runs={}
      try{
        for(const name of order){
          activeArm=candidate+" pair "+(pair+1)+" / "+name
          runs[name]=await armRun(name,candidate)
        }
      }catch(error){
        raw.errors.push({candidate,stage:activeArm,message:String(error.message).split("\n")[0]})
        save()
        break
      }
      raw.runs.push({candidate,pair,order,runs});save()
      console.log(candidate,pair+1,"/ 12")
    }
  }
} catch(e){
  const reason=activeArm+": "+String(e.message).split("\n")[0]
  raw.errors.push(reason)
  save()
  writeFileSync(out+"/verdicts.json",JSON.stringify(["window","tail"].map(name=>({name,decision:"drop",reasons:[reason,"Incomplete paired evidence"]})),null,2)+"\n")
  writeFileSync(out+"/README.md","# Incomplete local scorecard\n\nBoth candidates drop for V1 because the required run did not complete.\n\n"+reason+"\n\n[Partial samples](samples.json) · [Verdicts](verdicts.json)\n")
  throw e
}
finally{rmSync(tmp,{recursive:true,force:true})}
const {report}=await import("./report.mjs")
await report(raw,out,launchShell)
if(raw.errors.length)process.exitCode=1
