// Use the isolated dependency directory described in README.md.
const fs=require("node:fs"), os=require("node:os"), path=require("node:path")
const {buildSync}=require("esbuild"), puppeteer=require("puppeteer-core")
async function main(){
  const alias=Object.fromEntries(["react","react-dom"].map(name=>[name,path.dirname(require.resolve(name+"/package.json"))]))
  const {outputFiles}=buildSync({entryPoints:[path.join(__dirname,"grid-workload.mjs")],alias,bundle:true,minify:true,write:false,
    nodePaths:[process.env.NODE_PATH],define:{"process.env.NODE_ENV":'"production"'}})
  const css=fs.readFileSync(path.join(__dirname,"../browser-dist/traverse-frame.html"),"utf8").match(/<style>([\s\S]*?)<\/style>/)[1]
  const gridCss=fs.readFileSync(require.resolve("react-grid-layout/css/styles.css"),"utf8")
  const result={react:require("react/package.json").version,grid:require("react-grid-layout/package.json").version,
    cpu:os.cpus()[0].model,kernel:os.release(),runs:[]}
  for(const order of [["react","grid"],["grid","react"]]){
    const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true})
    try{
      result.browser=await browser.version()
      const page=await browser.newPage()
      await page.setViewport({width:1280,height:900,deviceScaleFactor:1})
      await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}])
      await page.setContent('<!doctype html><style>'+css+gridCss+'</style>')
      await page.addScriptTag({content:outputFiles[0].text})
      result.runs.push(await page.evaluate(order=>window.measure(order),order))
    } finally {await browser.close()}
  }
  fs.writeFileSync(path.join(__dirname,"grid-results.json"),JSON.stringify(result,null,2)+"\n")
}
main().catch(e=>{console.error(e);process.exitCode=1})
