// Run the built replay in installed Chrome. CDP pipe messages are NUL-delimited.
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import { tmpdir, arch, release, cpus } from "node:os"
import { join } from "node:path"

const profile = await mkdtemp(join(tmpdir(), "traverse-chrome-"))
const root = new URL("./browser-dist/traverse.html", import.meta.url)
const chrome = spawn(process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ["--headless", "--no-first-run", "--disable-extensions", "--remote-debugging-pipe",
   "--force-prefers-reduced-motion", "--allow-file-access-from-files", "--window-size=1400,1100",
   "--user-data-dir=" + profile, "about:blank"], { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"] })
let sequence = 0, buffer = "", tracingDone
const pending = new Map(), paints = []
const exited = once(chrome, "close")
chrome.stdio[4].setEncoding("utf8").on("data", chunk => {
  buffer += chunk
  let end
  while ((end = buffer.indexOf("\0")) >= 0) {
    const message = JSON.parse(buffer.slice(0, end))
    buffer = buffer.slice(end + 1)
    if (message.id) {
      pending.get(message.id)?.(message)
      pending.delete(message.id)
    } else if (message.method === "Tracing.dataCollected") {
      for (const {name, ph, pid, tid, ts, dur} of message.params.value)
        if (name === "Paint" && ph === "X") paints.push({pid, tid, ts, dur})
    } else if (message.method === "Tracing.tracingComplete") tracingDone()
  }
})
function call(method, params = {}, sessionId) {
  const id = ++sequence
  return new Promise((resolve, reject) => {
    pending.set(id, msg => msg.error ? reject(Error(msg.error.message)) : resolve(msg.result))
    chrome.stdio[3].write(JSON.stringify({id, method, params, sessionId}) + "\0")
  })
}
async function record() {
  const browser = await call("Browser.getVersion")
  const {targetId} = await call("Target.createTarget", {url: "about:blank"})
  const {sessionId} = await call("Target.attachToTarget", {targetId, flatten:true})
  const page = (method, params) => call(method, params, sessionId)
  await page("Page.navigate", {url:root.href})
  const evaluate = async expression => {
    const {result, exceptionDetails} = await page("Runtime.evaluate", {expression, awaitPromise:true, returnByValue:true})
    if (exceptionDetails) throw Error(result.description || exceptionDetails.text)
    return result.value
  }
  const doc = 'document.querySelector("iframe")?.contentDocument'
  while (!await evaluate(doc + '?.readyState === "complete" && !!' + doc + '?.querySelector("button")?.onclick'))
    await new Promise(resolve => setTimeout(resolve, 100))
  const trace = new Promise(resolve => { tracingDone = resolve })
  await page("Tracing.start", {categories:"devtools.timeline", transferMode:"ReportEvents"})
  const report = await evaluate(`(async () => {
    const d = ${doc}, b = d.querySelector("button")
    await b.onclick()
    const link = d.querySelector("a")
    if (link.hidden) throw Error(d.querySelector("pre").textContent)
    return (await fetch(link.href)).json()
  })()`)
  await page("Tracing.end")
  await trace
  const hash = createHash("sha256").update(await readFile(new URL("traverse-frame.html", root))).digest("hex")
  const output = {browser, cpu:cpus()[0].model, arch:arch(), kernel:release(), frame_sha256:hash,
    report, trace:{category:"devtools.timeline", event:"Paint", phase:"X", unit:"microseconds", paints}}
  await writeFile(new URL("./results-traverse-chrome.json", import.meta.url), JSON.stringify(output, null, 2) + "\n")
}
let timeout
try {
  await Promise.race([record(), exited.then(() => {throw Error("Chrome exited before recording finished")}),
    new Promise((_, reject) => {timeout = setTimeout(() => reject(Error("Replay timed out")), 180000)})])
} finally {
  clearTimeout(timeout)
  chrome.kill()
  await exited
  await rm(profile, {recursive:true, force:true})
}
