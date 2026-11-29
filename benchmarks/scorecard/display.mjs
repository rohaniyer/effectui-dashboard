// A mark inside the update rAF identifies the rendering interval. Chrome's
// frame ID joins it to presentation feedback; nearest timestamps alone do not.
export function correlate(events, count){
  const starts=new Map(),frames=new Map(),presented=new Map()
  const marks=[]
  for(const e of [...events].sort((a,b)=>a.ts-b.ts)){
    if(e.name.startsWith("score-input-")) starts.set(e.name.slice(12),e.ts)
    if(e.name.startsWith("score-write-")) marks.push(e)
    const key=e.pid+"/"+e.args?.id
    if(e.name==="AnimationFrame" && e.ph==="b"){
      const list=frames.get(e.pid)??[]
      list.push({start:e.ts,id:key,thread:e.tid,source:e.args.animation_frame_timing_info?.begin_frame_id?.source_id,sequence:e.args.animation_frame_timing_info?.begin_frame_id?.sequence_number})
      frames.set(e.pid,list)
    }
    if(e.name==="AnimationFrame" && e.ph==="e"){
      const f=frames.get(e.pid)?.findLast(f=>f.end===undefined && f.thread===e.tid)
      if(f)f.end=e.ts
    }
    if(e.name==="AnimationFrame::Presentation" && e.args?.begin_frame_id?.sequence_number)
      presented.set(key,{ts:e.ts,source:e.args.begin_frame_id.source_id,sequence:e.args.begin_frame_id.sequence_number})
  }
  const latency=[], intervals=events.filter(e=>e.name==="EventLatency").map(e=>e.args?.event_latency?.vsync_interval_ms).filter(v=>v>0).sort((a,b)=>a-b)
  for(const mark of marks){
    const id=mark.name.slice(12), start=starts.get(id)
    const frame=frames.get(mark.pid)?.find(f=>f.thread===mark.tid && f.start<=mark.ts && mark.ts<=f.end)
    const end=presented.get(frame?.id)
    // The same Chrome frame ID may be displayed on a later refresh after a missed deadline.
    if(start!==undefined && end && end.source===frame.source && end.sequence>=frame.sequence && end.ts>=frame.end)latency.push((end.ts-start)/1000)
  }
  const first=Math.min(...starts.values()),last=Math.max(...marks.map(e=>e.ts))
  const frameStates=new Map()
  for(const e of events){
    const f=e.args?.frame_reporter
    if(e.name==="PipelineReporter" && f && e.ts>=first && e.ts<=last &&
        (f.state==="STATE_DROPPED" || f.state.startsWith("STATE_PRESENTED"))){
      const key=[e.pid,f.layer_tree_host_id,f.frame_source,f.frame_sequence].join("/")
      frameStates.set(key,f.state)
    }
  }
  const reportedFrames=frameStates.size
  const droppedFrames=[...frameStates.values()].filter(state=>state==="STATE_DROPPED").length
  return {latency,reportedFrames,droppedFrames,attempted:count,matched:latency.length,intervalMs:intervals.length?intervals[Math.floor(intervals.length/2)]:null}
}

export async function presentationRun(page,c,operations){
  const client=await page.createCDPSession()
  await page.bringToFront()
  await page.evaluate(({n,mode,uses})=>{
    window.displayFixture=trial.fixture(n,mode,uses)
    window.displayIndex=-8
    const target=document.createElement("button")
    target.id="scorecard-input"
    target.style.cssText="position:fixed;left:0;top:0;width:12px;height:12px;z-index:2147483647"
    target.setAttribute("aria-label","Replay input")
    document.body.append(target)
    window.completedInput=-9
    target.onpointerdown=event=>{
      const i=window.displayIndex++
      if(i>=0)performance.mark("score-input-"+i,{startTime:event.timeStamp})
      requestAnimationFrame(()=>{
        window.displayFixture.operate(i+8)
        if(i>=0)performance.mark("score-write-"+i)
        window.completedInput=i
        window.ackInput?.(i)
      })
    }
  },c)
  try{
    await page.tracing.start({categories:["devtools.timeline","blink.user_timing","latencyInfo","benchmark"]})
    for(let i=-8;i<operations;i++){
      await client.send("Input.dispatchMouseEvent",{type:"mousePressed",x:4,y:4,button:"left",clickCount:1})
      await client.send("Input.dispatchMouseEvent",{type:"mouseReleased",x:4,y:4,button:"left",clickCount:1})
      await page.evaluate(expected=>new Promise((resolve,reject)=>{
        if(window.completedInput===expected){resolve();return}
        const timeout=setTimeout(()=>reject(Error("Replay input "+expected+" was not acknowledged; last was "+window.completedInput)),2000)
        window.ackInput=actual=>{
          clearTimeout(timeout)
          window.ackInput=null
          if(actual===expected)resolve()
          else reject(Error("Replay input sequence mismatch: "+expected+" / "+actual))
        }
      }),i)
    }
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const events=JSON.parse(Buffer.from(await page.tracing.stop()).toString()).traceEvents
    const result=correlate(events,operations)
    await page.evaluate(i=>window.displayFixture.verify(i),operations+7)
    return result
  }finally{
    await client.detach()
    await page.evaluate(()=>{window.ackInput=null;document.getElementById("scorecard-input")?.remove();window.displayFixture.close();window.displayFixture=null;performance.clearMarks()})
  }
}
