import { execFileSync } from "node:child_process"
import { writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
const trials = []
for (let i = 0; i < 3; i++) {
  const args = [fileURLToPath(new URL("./node-run.mjs", import.meta.url))]
  if (process.argv.includes("--allow-missing-openui")) args.push("--allow-missing-openui")
  const result = execFileSync(process.execPath, args, { encoding: "utf8", env: { ...process.env, NODE_ENV: "production" } })
  trials.push(JSON.parse(result))
}
const summary = {}
for (const adapter of Object.keys(trials[0].raw)) {
  summary[adapter] = {}
  for (const op of ["mount","refresh","filter"]) {
    const samples = trials.flatMap(trial => trial.raw[adapter][op]).sort((a,b) => a-b)
    const at = p => Number(samples[Math.ceil(p*samples.length)-1].toFixed(3))
    summary[adapter][op] = { p50_ms: at(0.5), p95_ms: at(0.95) }
  }
}
const output = { generated: new Date().toISOString(), processes: trials.length,
  measured_per_operation: trials.length * trials[0].samples, summary, trials }
console.log(JSON.stringify({ ...output, trials: undefined }, null, 2))
if (process.argv.includes("--save")) await writeFile(new URL("./results-jsdom.json", import.meta.url), JSON.stringify(output, null, 2) + "\n")
