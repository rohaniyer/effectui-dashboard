import { build } from "esbuild"
import { readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
const path = name => fileURLToPath(new URL(name, import.meta.url))
const js = await build({ entryPoints: [path("./src/offline.ts")], bundle: true, minify: true,
  write: false, platform: "browser", format: "iife" })
const [html, base, theme, relief, license] = await Promise.all([
  readFile(path("./index.html"),"utf8"), readFile(path("../../packages/dashboard/dashboard.css"),"utf8"),
  readFile(path("./survey.css"),"utf8"), readFile(path("./relief.webp")),
  readFile(path("../../LICENSE"), "utf8"),
])
const css = base + "\n" + theme.replace('url("./relief.webp")', () => 'url("data:image/webp;base64,' + relief.toString("base64") + '")')
const output = html.replace("<!doctype html>", () => "<!doctype html>\n<!--\n" + license + "-->")
  .replace('<link rel="stylesheet" href="./survey.css">', () => "<style>" + css + "</style>")
  .replace('<script type="module" src="/src/main.ts"></script>', () => "<script>" + js.outputFiles[0].text + "</script>")
await writeFile(path("./preview.html"), output)
