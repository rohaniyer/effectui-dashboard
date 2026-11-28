import { build } from "esbuild"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
const root = fileURLToPath(new URL(".", import.meta.url))
const offline = process.argv.includes("--allow-missing-openui")
const names = ["element", "react", "preact", "d3", ...(offline ? [] : ["openui"])]
const run = [
  'import { benchmark } from "./run.mjs"',
  ...names.map(n => 'import * as ' + n + ' from "./adapters/' + n + '.mjs"'),
  'const button = document.querySelector("button"), out = document.querySelector("pre")',
  'button.onclick = async () => { button.disabled = true; try {',
  'const result = await benchmark({' + names.join(",") + '}, (i,n) => out.textContent = i + " / " + n)',
  'const report = {userAgent:navigator.userAgent, metrics:"data preparation through DOM commit (ms)", ...result}',
  'out.textContent = JSON.stringify({...report,raw:undefined},null,2)',
  'const link = document.querySelector("a"); if(link.href.startsWith("blob:")) URL.revokeObjectURL(link.href);',
  'link.href = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)], {type:"application/json"})); link.hidden=false',
  '} catch (error) { out.textContent = error.stack ?? String(error) } finally { button.disabled = false } }',
].join("\n")
const bundle = await build({ stdin: { contents: run, resolveDir: root }, bundle: true,
  platform: "browser", minify: true, format: "iife", write: false, define: { "process.env.NODE_ENV": '"production"' } })
const dir = new URL("./browser-dist/", import.meta.url)
await mkdir(dir, { recursive: true })
const html = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Dashboard benchmark</title><h1>Dashboard benchmark</h1><p>' + names.join(" · ") +
  '</p><button>Run benchmark</button> <a hidden download="dashboard-benchmark.json">Save results</a><pre>Ready</pre><p><a href="traverse.html">Traverse live and hover benchmark</a></p><script>' +
  bundle.outputFiles[0].text.replaceAll("</script", "<\\/script") + '</script></html>'
await writeFile(new URL("index.html", dir), html)
const traverse = await build({ entryPoints: [root + "traverse-browser.mjs"], bundle: true, platform: "browser",
  minify: true, format: "iife", write: false, define: { "process.env.NODE_ENV": '"production"',
    INCLUDE_TRAVERSE_OPENUI: String(!offline) } })
const css = await readFile(new URL("../packages/dashboard/dashboard.css", import.meta.url), "utf8")
const yieldCss = (await readFile(new URL("../examples/run-health/survey.css", import.meta.url), "utf8"))
  .split("\n").filter(line => line.startsWith(".yield-plot")).join("\n")
await writeFile(new URL("traverse-frame.html", dir), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Traverse replay</title><style>' +
  css.replaceAll("effect-ui-dashboard", ":is(effect-ui-dashboard,.traverse-panels)") + yieldCss +
  '</style><button>Run Traverse</button> <a hidden download="traverse-browser.json">Save results</a><pre>Ready</pre><script>' +
  traverse.outputFiles[0].text.replaceAll("</script", "<\\/script") + '</script></html>')
await writeFile(new URL("traverse.html", dir), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Traverse benchmark</title>' +
  '<h1>Traverse benchmark</h1><p>Enable reduced motion before running. The replay uses a fixed 1280 × 900 viewport.</p>' +
  '<iframe width="1280" height="900" title="Traverse replay" src="traverse-frame.html"></iframe></html>')
console.log(fileURLToPath(new URL("index.html", dir)))
