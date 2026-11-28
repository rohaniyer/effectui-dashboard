// Compare two self-contained builds using exactly the same harness, alternating process order.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { cpus, arch, platform } from "node:os"
import { fileURLToPath } from "node:url"
import { createRequire } from "node:module"

const [baseline, candidate = fileURLToPath(new URL("../examples/run-health/preview.html",import.meta.url))] = process.argv.slice(2)
assert.ok(baseline, "usage: node benchmarks/compare-live.mjs baseline.html [candidate.html]")
const builds = {baseline,candidate}
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex")
const results = {node:process.version, jsdom:createRequire(import.meta.url)("jsdom/package.json").version,
  platform:platform()+"/"+arch(), cpu:cpus()[0]?.model, sha256:{baseline:hash(baseline),candidate:hash(candidate)}, workloads:{}}
const runner = fileURLToPath(new URL("./live.mjs",import.meta.url))
const quantile = (samples, fraction) => +samples[Math.ceil(samples.length * fraction) - 1].toFixed(3)
for (const workload of ["live","live-and-filter"]) {
  const pooled = {baseline:[],candidate:[]}
  const runs = []
  let digest
  for (let pair=0;pair<6;pair++) {
    const run = {}
    for (const name of pair % 2 === 0 ? ["baseline","candidate"] : ["candidate","baseline"]) {
      const args = [runner,"--preview",builds[name],"--diagnostics"]
      if (workload === "live-and-filter") args.push("--alternate-stations")
      const output = JSON.parse(execFileSync(process.execPath,args,{encoding:"utf8"}))
      digest ??= output.digest
      assert.equal(output.digest, digest, workload + " output differs")
      pooled[name].push(...output.samples_ms)
      run[name] = output
    }
    runs.push(run)
  }
  const summary = {}
  for (const [name,samples] of Object.entries(pooled)) {
    samples.sort((a,b)=>a-b)
    summary[name] = {samples:samples.length,median_ms:quantile(samples,.5),p95_ms:quantile(samples,.95)}
  }
  results.workloads[workload] = {summary,digest,runs}
}
console.log(JSON.stringify(results,null,2))
