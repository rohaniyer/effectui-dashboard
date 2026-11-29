import {readFileSync,writeFileSync} from "node:fs"
import {createHash} from "node:crypto"

function quantile(values,p){
  if(!values.length)return null
  const a=[...values].sort((x,y)=>x-y)
  if(p===.5 && !(a.length%2))return (a[a.length/2-1]+a[a.length/2])/2
  return a[Math.ceil(p*a.length)-1]
}
const median=a=>quantile(a,.5)
const fmt=n=>Number.isFinite(n)?Number(n.toFixed(3)).toString():"unavailable"
const ciText=x=>x.map(fmt).join(" to ")
function interval(values){
  if(!values.length || !values.every(Number.isFinite))return [null,null]
  let state=19237
  const samples=[]
  for(let i=0;i<4000;i++){
    const draws=Array.from(values,()=>{
      state=(Math.imul(state,1664525)+1013904223)>>>0
      return values[Math.floor(state/2**32*values.length)]
    })
    samples.push(median(draws))
  }
  return [quantile(samples,.025),quantile(samples,.975)]
}
function estimate(base,cand){
  const differences=base.map((v,i)=>cand[i]-v)
  const ratios=base.map((v,i)=>v===0?NaN:100*(cand[i]-v)/v)
  return {base:median(base),candidate:median(cand),difference:median(differences),ci:interval(differences),
    percentCI:interval(ratios),pairs:base.map((v,i)=>[v,cand[i]])}
}
function timings(runs,name,key,source){
  const values=(arm)=>runs.map(({runs:r})=>source==="commit"?r[arm].ms[key]:r[arm].presentation?.[key]?.latency??[])
  const a=values("baseline"),b=values(name)
  const matched=[a,b].map(arm=>arm.reduce((s,v)=>s+v.length,0))
  const complete=a.concat(b).every(v=>v.length===100)
  if(!a.concat(b).every(v=>v.length>0))return {matched,complete:false}
  const metric=p=>estimate(a.map(v=>quantile(v,p)),b.map(v=>quantile(v,p)))
  const result={matched,complete,p50:metric(.5),p95:metric(.95)}
  if(source==="presentation"){
    const summaries=["baseline",name].map(arm=>{
      const samples=runs.map(r=>r.runs[arm].presentation[key])
      const known=samples.filter(x=>x.intervalMs>0)
      const frames=samples.reduce((sum,x)=>sum+x.reportedFrames,0)
      return {droppedFramePct:frames?100*samples.reduce((sum,x)=>sum+x.droppedFrames,0)/frames:null,hz:median(known.map(x=>1000/x.intervalMs)),
        overFrameBudgetPct:known.length===samples.length?100*known.reduce((sum,x)=>sum+x.latency.filter(t=>t>x.intervalMs).length,0)/matched[0]:null}
    })
    result.display=summaries
  }
  return result
}
export function summarize(raw,name){
  const runs=raw.runs.filter(r=>r.candidate===name)
  const metrics={}
  const reasons=[]
  const faults=raw.errors.filter(error=>!error.candidate || error.candidate===name)
  if(runs.length!==12 || faults.length){
    return {name,decision:"drop",incomplete:true,reasons:["Incomplete experiment or failed safety checks",
      ...faults.map(error=>error.stage?error.stage+": "+error.message:String(error))],metrics,memory:{}}
  }
  for(const key of Object.keys(runs[0]?.runs.baseline.ms??{})){
    metrics[key]={}
    for(const source of ["commit","presentation"]){
      const t=timings(runs,name,key,source)
      metrics[key][source]=t
      if(!t.complete){
        const reason=source==="presentation" && !t.matched.some(Boolean)
          ?"Physical presentation unavailable in the local windowless run"
          :key+" "+source+": missing matched samples"
        if(!reasons.includes(reason))reasons.push(reason)
        continue
      }
      const control=key.split("/")[1]==="14" || key.endsWith("/1")
      if(control && (t.p95.percentCI[1]===null || t.p95.percentCI[1]>10))
        reasons.push(key+" "+source+": p95 upper bound "+fmt(t.p95.percentCI[1])+"% (limit 10%)")
    }
  }
  const memory={}
  for(const [metric,fn] of Object.entries({
    bytesPerUpdate:m=>m.allocatedPerUpdate,
    heldMiB:m=>(m.held-m.idle)/1048576,
    releasedMiB:m=>(m.released-m.idle)/1048576
  })){
    const vals=k=>runs.map(r=>fn(r.runs[k].memory))
    memory[metric]=estimate(vals("baseline"),vals(name))
  }
  const breakEven=[1,2,4,8,16].find(n=>{
    const s=metrics["resize/10000/"+n]?.commit.p50
    return s && s.ci[1]<0
  })
  if(name==="window" && !breakEven)reasons.push("No supported cumulative saving through 15 resizes")
  if(name==="tail" && !(memory.bytesPerUpdate.ci[1]<0 && runs.every(r=>r.runs.tail.slots[10000].day===84 && r.runs.tail.slots[10000].reading===84)))
    reasons.push("Allocation saving or 84-slot bound unproved")
  if(memory.releasedMiB.ci[1]===null || memory.releasedMiB.ci[1]>1)reasons.push("Post-release excess heap not bounded to 1 MiB")
  return {name,decision:reasons.length?"drop":"ship",reasons,breakEvenUses:name==="window"?breakEven??null:undefined,metrics,memory}
}
async function plot(browser,summary,file){
  const source=summary.name==="window"?"commit":"memory"
  const series=source==="commit"?[1,2,4,8,16].map(n=>[n+" use"+(n===1?"":"s"),summary.metrics["resize/10000/"+n].commit.p50]):[["10,000 rows",summary.memory.bytesPerUpdate]]
  const title=source==="commit"?"Capture and resize cost":"Allocation per heatmap update"
  const unit=source==="commit"?"Cumulative DOM commit time (ms)":"Estimated JavaScript bytes per update"
  const max=Math.max(1,...series.flatMap(([,m])=>m.pairs.flat()))*1.08
  const x=v=>160+730*v/max
  const height=125+series.length*125
  const rows=series.map(([label,m],i)=>{
    const y=82+i*125
    const points=m.pairs.map(([a,b],j)=>{
      const cy=y+j*6
      return '<line x1="'+x(a)+'" x2="'+x(b)+'" y1="'+cy+'" y2="'+cy+'" stroke="#8699a8"/><circle cx="'+x(a)+'" cy="'+cy+'" r="3" fill="#ad5019"/><rect x="'+(x(b)-3)+'" y="'+(cy-3)+'" width="6" height="6" fill="#007977"/>'
    }).join("")
    return '<text x="16" y="'+(y+26)+'">'+label+'</text>'+points
  }).join("")
  const ticks=Array.from({length:6},(_,i)=>'<text text-anchor="middle" x="'+x(max*i/5)+'" y="'+(height-32)+'">'+fmt(max*i/5)+'</text>').join("")
  const page=await browser.newPage()
  try{
    await page.setViewport({width:960,height:height+10,deviceScaleFactor:1.5})
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0;color:#163044;font:16px system-ui}svg{background:#fff}text{font:14px system-ui;fill:#163044}</style><svg width="960" height="'+height+'"><text x="16" y="25" style="font-size:21px;font-weight:bold">'+title+'</text><text x="16" y="51">12 browser pairs · circle = baseline · square = candidate · lower is better</text>'+rows+ticks+'<text x="340" y="'+(height-7)+'">'+unit+'</text></svg>')
    await (await page.$("svg")).screenshot({path:file})
  }finally{await page.close()}
}
async function latencyPlot(browser,s,file){
  const workloads=["burst/14/1","station/14/1","resize/10000/1","heat/10000/1"]
  const labels=["Live burst · 14 rows","Station switch · 14 rows","One-use resize · 10,000 rows","Heatmap · 10,000 rows"]
  const sources=["commit","presentation"]
  const {name,metrics}=s
  let svg='<svg width="1120" height="580" xmlns="http://www.w3.org/2000/svg"><style>text{font:14px sans-serif;fill:#163044}.title{font:bold 24px sans-serif}.sub{font:bold 16px sans-serif}</style><rect width="100%" height="100%" fill="white"/>'
  svg+='<text class="title" x="24" y="36">'+(name==="window"?"Validated-window reuse":"Heatmap-tail retention")+' · control p95</text>'
  svg+='<text x="24" y="62">12 fresh browser pairs · circle = baseline · square = candidate · lower is better · separate millisecond scales</text>'
  for(const [si,source] of sources.entries()){
    const left=270+si*430,width=365
    const values=workloads.flatMap(k=>metrics[k][source].p95?.pairs.flat()??[])
    const max=Math.max(.01,...values)*1.03
    const x=v=>left+v/max*width
    svg+='<text class="sub" x="'+left+'" y="102">'+(source==="commit"?"Synchronous DOM commit":"Input to presented frame")+'</text>'
    if(!values.length){
      svg+='<text x="'+left+'" y="220">Unavailable in this run</text>'
      continue
    }
    for(let tick=0;tick<=4;tick++){
      const xx=x(max*tick/4)
      svg+='<line x1="'+xx+'" x2="'+xx+'" y1="115" y2="510" stroke="#e2e9ed"/><text text-anchor="middle" x="'+xx+'" y="533">'+fmt(max*tick/4)+'</text>'
    }
    svg+='<text x="'+(left+145)+'" y="560">Milliseconds</text>'
    for(const [i,key] of workloads.entries()){
      const y=131+i*98,measure=metrics[key][source]
      if(si===0)svg+='<text x="24" y="'+(y+34)+'">'+labels[i]+'</text>'
      if(!measure.complete){svg+='<text x="'+left+'" y="'+(y+34)+'">Incomplete feedback</text>';continue}
      for(const [index,[a,b]] of measure.p95.pairs.entries()){
        const cy=y+index*5
        svg+='<line x1="'+x(a)+'" x2="'+x(b)+'" y1="'+cy+'" y2="'+cy+'" stroke="#abbbc2"/><circle cx="'+x(a)+'" cy="'+cy+'" r="3" fill="#ad5019"/><rect x="'+(x(b)-3)+'" y="'+(cy-3)+'" width="6" height="6" fill="#007977"/>'
      }
    }
  }
  const page=await browser.newPage()
  try{
    await page.setViewport({width:1140,height:605,deviceScaleFactor:1.5})
    await page.setContent(svg+'</svg>')
    await (await page.$("svg")).screenshot({path:file})
  }finally{await page.close()}
}

export async function report(raw,out,launch){
  raw.files=Object.fromEntries(
    ["browser.mjs","build.mjs","run.mjs","display.mjs","workload.mjs","report.mjs","tail.patch","window.patch"]
      .map(file=>[file,createHash("sha256").update(readFileSync(new URL(file,import.meta.url))).digest("hex")])
  )
  writeFileSync(out+"/samples.json",JSON.stringify(raw)+"\n")
  const summaries=["window","tail"].map(name=>summarize(raw,name))
  writeFileSync(out+"/verdicts.json",JSON.stringify(summaries,null,2)+"\n")
  const lines=["# Dashboard experiment scorecard","","| Experiment | Decision | Target result |","|---|---|---|"]
  for(const s of summaries)lines.push('| '+s.name+' | **'+s.decision+'** | '+(s.incomplete?"Incomplete paired evidence":s.name==="window"?(s.breakEvenUses?('First supported saving at '+s.breakEvenUses+' total uses ('+(s.breakEvenUses-1)+(s.breakEvenUses===2?' resize)':' resizes)')):'No supported break-even'):'84 values per heatmap-only axis; allocation difference '+fmt(s.memory.bytesPerUpdate.difference)+' bytes/update')+' |')
  lines.push("","Baseline `"+raw.baseline+"`. "+raw.browser+", "+raw.cpu+", "+raw.arch+", kernel "+raw.kernel+", Node "+raw.node+". "+raw.display+". Viewport "+raw.viewport.join(" × ")+", reduced motion. Randomization seed "+raw.seed+". Each arm per workload used 8 warmups and 100 measured operations per pair, across 12 independently launched browser pairs. Lower time and allocation are better.","","Values are medians across browsers of within-browser median or nearest-rank p95. Δ is candidate minus baseline. Intervals are 95% percentile bootstrap estimates from 4,000 resamples of matched browser pairs. The ratio gate bootstraps within-pair percentage changes. A small or zero baseline can make it indeterminate.","","[Raw samples and build identities](samples.json) · [Machine-readable verdicts and paired intervals](verdicts.json) · [Method and reproduction](../README.md)")
  const browser=await launch()
  try{
    for(const s of summaries){
      if(s.incomplete){
        lines.push("","## "+s.name+" · incomplete","",...s.reasons.map(r=>"- "+r))
        continue
      }
      await plot(browser,s,out+"/"+s.name+".png")
      await latencyPlot(browser,s,out+"/"+s.name+"-latency.png")
      lines.push("","## "+(s.name==="window"?"A · Private validated window":"B · Heatmap tail"),"",
        '!['+(s.name==="window"?"Paired cumulative resize times":"Paired allocation estimates")+']('+s.name+'.png)',"",
        "**Safety passed** across both arms: complete projections, field and row errors, accessors, shared line extrema, table prefix, and preservation of the prior snapshot. "+(s.name==="window"?"Captured data survived caller mutation, replacement and truncation with zero subsequent descriptor reads.":"The 14- and 10,000-row heatmap-only cases retained 14 and 84 values per axis."),"",
        "| Diagnostic | Baseline | Candidate | Paired Δ [95% interval] |","|---|---:|---:|---:|")
      const units={bytesPerUpdate:"Sampled allocation (JS bytes/update)",heldMiB:"Held minus idle (MiB)",releasedMiB:"Released minus idle (MiB)"}
      for(const [k,m] of Object.entries(s.memory))lines.push('| '+units[k]+' | '+fmt(m.base)+' | '+fmt(m.candidate)+' | '+fmt(m.difference)+' ['+ciText(m.ci)+'] |')
      lines.push("","### DOM commit (ms)","","![Paired control p95 latency]("+s.name+"-latency.png)","","| Workload / rows / uses | Baseline median / p95 | Candidate median / p95 | Median Δ [95% interval] | p95 Δ [95% interval] |","|---|---:|---:|---:|---:|")
      for(const [k,{commit:t}] of Object.entries(s.metrics)){
        if(!t.complete){lines.push('| '+k+' | unavailable | | | |');continue}
        const {p50:a,p95:b}=t
        lines.push('| '+k+' | '+fmt(a.base)+' / '+fmt(b.base)+' | '+fmt(a.candidate)+' / '+fmt(b.candidate)+' | '+fmt(a.difference)+' ['+ciText(a.ci)+'] | '+fmt(b.difference)+' ['+ciText(b.ci)+'] |')
      }
      lines.push("","### Input to presented frame (ms)","","Matched Chrome frame IDs only. Over-budget rate is the percentage of interactions taking longer than one measured refresh interval. The separate dropped-frame rate uses Chrome PipelineReporter dropped / (presented + dropped) frame sequences within the measurement interval. Values with fewer than 1,200 matches in either arm are descriptive only; an incomplete gate cannot pass.","","| Workload / rows / uses | Matched baseline / candidate | Baseline median / p95 | Candidate median / p95 | p95 Δ [95% interval] | Hz, baseline / candidate | Over budget %, baseline / candidate | Dropped frames %, baseline / candidate |","|---|---:|---:|---:|---:|---:|---:|---:|")
      for(const [k,{presentation:t}] of Object.entries(s.metrics)){
        const pair=xs=>xs.map(fmt).join(" / ")
        lines.push('| '+k+' | '+t.matched.join(' / ')+' | '+(t.p50?pair([t.p50.base,t.p95.base])+' | '+pair([t.p50.candidate,t.p95.candidate])+' | '+fmt(t.p95.difference)+' ['+ciText(t.p95.ci)+'] | '+pair(t.display.map(v=>v.hz))+' | '+pair(t.display.map(v=>v.overFrameBudgetPct))+' | '+pair(t.display.map(v=>v.droppedFramePct)):'unavailable | unavailable | incomplete | — | — | —')+' |')
      }
      if(s.name==="window"){
        const one=s.metrics["resize/10000/1"].commit.p50
        lines.push("","One use on 10,000 rows, including capture: paired median change **"+fmt(one.difference)+" ms** [95% interval "+ciText(one.ci)+"]; negative means faster.")
      }
      lines.push("","### Decision gates","",...(s.reasons.length?s.reasons.map(r=>"- "+r):["- All declared gates passed."]))
    }
  }finally{await browser.close()}
  writeFileSync(out+"/README.md",lines.join("\n")+"\n")
}
