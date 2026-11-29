import {execFileSync} from "node:child_process"
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {join,resolve} from "node:path"
import {build} from "esbuild"
import {createHash} from "node:crypto"

export const baseline="7d9f1b791f28eb6fa4802a35c6c2217df57bd8cb"
export const hash=b=>createHash("sha256").update(b).digest("hex")
export async function bundles(){
  const tmp=mkdtempSync(join(tmpdir(),"dashboard-arms-"))
  const src="packages/dashboard/src"
  const paths=execFileSync("git",["ls-tree","-r","--name-only",baseline,src],{encoding:"utf8"}).trim().split("\n")
  const result={}
  for(const name of ["baseline","window","tail"]){
    const dir=join(tmp,name);mkdirSync(join(dir,src),{recursive:true})
    for(const file of paths) writeFileSync(join(dir,file),execFileSync("git",["show",baseline+":"+file]))
    if(name!=="baseline") execFileSync("patch",["-s","-p1","-i",resolve("benchmarks/scorecard",name+".patch")],{cwd:dir})
    const projection=join(dir,src,"projection.ts")
    writeFileSync(projection,readFileSync(projection,"utf8")+'\nexport function inspectSlots(spec: CheckedSpec,input: unknown){return Object.fromEntries(Array.from(read_data(spec,input).columns,([key,v])=>[key,v.length]))}\n')
    const noCapture=name==="window" ? "" : ";export const captureWindow=undefined"
    writeFileSync(join(dir,src,"experiment.ts"),'export * from "./index.js";export * from "./projection.js"'+noCapture)
    const out=await build({entryPoints:["benchmarks/scorecard/workload.mjs"],bundle:true,write:false,format:"iife",globalName:"trial",
      alias:{experiment:join(dir,src,"experiment.ts"),baseline:join(tmp,"baseline",src,"index.ts"),"experiment-element":join(dir,src,"element.ts")}})
    result[name]=out.outputFiles[0].text.replace(/^  \/\/ .*$/gm,"")
  }
  return {result,tmp}
}
