import {after,before,test} from "node:test"
import assert from "node:assert/strict"
import {rmSync,writeFileSync} from "node:fs"
import {execFileSync} from "node:child_process"
import {join,resolve} from "node:path"
import {JSDOM} from "jsdom"
import {bundles} from "../benchmarks/scorecard/build.mjs"
import {shellPath} from "../benchmarks/scorecard/browser.mjs"
import {correlate} from "../benchmarks/scorecard/display.mjs"
import {summarize} from "../benchmarks/scorecard/report.mjs"

let builds
before(async()=>{ builds=await bundles() })
after(()=>{if(builds)rmSync(builds.tmp,{recursive:true,force:true})})
for(const name of ["baseline","window","tail"]){
  test(name+" preserves complete-window errors, immutable frames, shared-axis and prefix outputs",()=>{
    const dom=new JSDOM("<body></body>",{runScripts:"outside-only"})
    try{
      dom.window.structuredClone=structuredClone
      dom.window.eval(builds.result[name])
      const slots=dom.window.trial.safety()
      assert.equal(slots[14].day,14)
      assert.equal(slots[10000].unused,0)
      assert.equal(slots[10000].reading,name==="tail"?84:10000)
    }finally{dom.window.close()}
  })
}

test("both private projection modules pass the package's strict TypeScript checks",()=>{
  const config=join(builds.tmp,"tsconfig.json")
  writeFileSync(join(builds.tmp,"package.json"),JSON.stringify({type:"module"}))
  writeFileSync(config,JSON.stringify({
    extends:resolve("tsconfig.base.json"),
    compilerOptions:{noEmit:true},
    files:["window","tail"].map(name=>name+"/packages/dashboard/src/experiment.ts")
  }))
  execFileSync(process.execPath,[resolve("node_modules/typescript/bin/tsc"),"-p",config])
})

test("presentation requires the input, renderer frame and matching presentation sequence",()=>{
  const trace=[
    {name:"score-input-0",ts:1000},
    {name:"AnimationFrame",ph:"b",ts:1500,pid:2,tid:1,args:{id:"frame",animation_frame_timing_info:{begin_frame_id:{sequence_number:42}}}},
    {name:"score-write-0",ts:2000,pid:2,tid:1},
    {name:"AnimationFrame",ph:"e",ts:2200,pid:2,tid:1},
    {name:"AnimationFrame::Presentation",ts:4000,pid:2,args:{id:"frame",begin_frame_id:{sequence_number:42}}}
  ]
  assert.deepEqual(correlate(trace,1).latency,[3])
  trace.at(-1).args.begin_frame_id.sequence_number=44
  assert.equal(correlate(trace,1).matched,1)
  trace.at(-1).args.begin_frame_id.sequence_number=41
  assert.equal(correlate(trace,1).matched,0)
})

test("missing presentation and allocation evidence forces a drop",()=>{
  const arm={ms:{"heat/14/1":Array(100).fill(1)},slots:{10000:{reading:84,day:84}},
    memory:{idle:0,held:64,released:0,allocatedPerUpdate:1024}}
  const runs=Array.from({length:12},()=>({candidate:"tail",runs:{tail:arm,baseline:arm}}))
  const verdict=summarize({runs,errors:[]}, "tail")
  assert.equal(verdict.decision,"drop")
  assert.ok(verdict.reasons.some(r=>r.includes("presentation unavailable")))
  assert.ok(verdict.reasons.some(r=>r.includes("Allocation")))
})

test("default local benchmark cannot select a desktop Chrome executable",()=>{
  assert.throws(()=>shellPath("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),/windowless/)
  assert.equal(shellPath("/tmp/chrome-headless-shell"),"/tmp/chrome-headless-shell")
})
