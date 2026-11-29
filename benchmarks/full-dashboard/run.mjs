// From the repo root: pnpm build && CHROME_HEADLESS_SHELL=/path/to/chrome-headless-shell node benchmarks/full-dashboard/run.mjs
import { build } from "esbuild"
import puppeteer from "puppeteer-core"
import { mkdir, readFile, writeFile, mkdtemp, rm, realpath } from "node:fs/promises"
import { basename, join } from "node:path"
import { tmpdir, cpus, release, arch } from "node:os"
import { fileURLToPath, pathToFileURL } from "node:url"
import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
const base = fileURLToPath(new URL(".", import.meta.url))
const root = join(base, "../..")
const shell = await realpath(process.env.CHROME_HEADLESS_SHELL ?? "")
if (basename(shell) !== "chrome-headless-shell") throw Error("Set CHROME_HEADLESS_SHELL to a windowless Headless Shell")
const temp = await mkdtemp(join(tmpdir(), "full-dashboard-"))
const out = join(root, "artifacts/full-dashboard")
const names = ["element", "preact", "react", "openui", "d3"]
const blocks = 20, samples = [], bundles = {}
let seed = 11371
function shuffle() {
  const order = [...names]
  for (let i = order.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = Math.floor(seed / 2 ** 32 * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}
try {
  await mkdir(out, {recursive:true})
  const css = (await readFile(join(root,"packages/dashboard/dashboard.css"), "utf8"))
    .replaceAll("effect-ui-dashboard", ":is(effect-ui-dashboard,.traverse-panels)")
  const yieldCss = (await readFile(join(root,"examples/run-health/survey.css"), "utf8")).split("\n").filter(line=>line.startsWith(".yield-plot")).join("\n")
  await writeFile(join(temp,"style.css"),css+"\n"+yieldCss)
  for (const name of names) {
    const adapter = name === "element" ? name : "traverse-" + name
    const result = await build({stdin:{contents:`import * as adapter from "../adapters/${adapter}.mjs"; import {run} from "./workload.mjs"; window.result=run(adapter)`,resolveDir:base},
      bundle:true, minify:true, write:false, platform:"browser", define:{"process.env.NODE_ENV":'"production"'}})
    const bytes = result.outputFiles[0].contents
    bundles[name] = { bytes:bytes.length, sha256:createHash("sha256").update(bytes).digest("hex") }
    await writeFile(join(temp,name+".js"),bytes)
    await writeFile(join(temp,name+".html"),`<!doctype html><meta charset=utf-8><link rel="stylesheet" href="style.css"><select aria-label="Station"><option>All stations</option><option>Saddle</option></select><main></main><script src="${name}.js"></script>`)
  }
  let browserVersion
  for (let block=0;block<blocks;block++) {
    for (const name of shuffle()) {
      const browser = await puppeteer.launch({executablePath:shell, headless:true, defaultViewport:{width:1280,height:900,deviceScaleFactor:1}})
      try {
        browserVersion = await browser.version()
        const page = await browser.newPage()
        await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}])
        await page.goto(pathToFileURL(join(temp,name+".html")).href)
        const values = await page.evaluate(()=>window.result)
        samples.push({block,name,...values})
      } finally { await browser.close() }
    }
    console.log("Verified block",block+1)
  }
  const stats = Object.fromEntries(names.map(name => [name,Object.fromEntries(["navigation","mount","filter","mountFrame","filterFrame"].map(metric=>{
    const v=samples.filter(x=>x.name===name).map(x=>x[metric]).sort((a,b)=>a-b)
    return [metric,{median:(v[9]+v[10])/2,p95:v[18]}]
  }))]))
  await writeFile(join(out,"results.json"),JSON.stringify({baseCommit:execFileSync("git",["-C",root,"rev-parse","HEAD"],{encoding:"utf8"}).trim(),browserVersion,cpu:cpus()[0].model,kernel:release(),arch:arch(),blocks,seed:11371,bundles,stats,samples},null,2)+"\n")
} finally { await rm(temp,{recursive:true,force:true}) }
