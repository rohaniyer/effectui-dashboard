// Install echarts@5.6.0, esbuild@0.25.12 and puppeteer-core@25.19.0 in an isolated directory.
// Run NODE_PATH=<directory>/node_modules node benchmarks/visual-results/run-line.cjs
const {buildSync}=require("esbuild")
const puppeteer=require("puppeteer-core")
const fs=require("node:fs"), os=require("node:os"), path=require("node:path")
async function main(){
  const {outputFiles}=buildSync({entryPoints:[path.join(__dirname,"line-workload.mjs")],bundle:true,write:false,minify:true,
    nodePaths:[process.env.NODE_PATH],define:{"process.env.NODE_ENV":'"production"'}})
  const result={platform:os.platform(),cpu:os.cpus()[0].model,kernel:os.release(),node:process.version,
    echarts:require("echarts/package.json").version,element:require("../../packages/dashboard/package.json").version,runs:[]}
  for(let i=0;i<4;i++){
    const browser=await puppeteer.launch({executablePath:process.env.CHROME_BIN||"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:true})
    try{
      result.browser=await browser.version()
      const run={}
      for(const name of (i%2?["echarts","element"]:["element","echarts"])){
        const page=await browser.newPage()
        await page.setViewport({width:1280,height:900,deviceScaleFactor:1})
        await page.emulateMediaFeatures([{name:"prefers-reduced-motion",value:"reduce"}])
        await page.setContent('<style>main,main svg{width:1000px;height:160px}</style><main></main>')
        await page.addScriptTag({content:outputFiles[0].text})
        run[name]=await page.evaluate(name=>window.measure(name),name)
        await page.close()
      }
      result.runs.push(run)
    } finally {await browser.close()}
  }
  fs.writeFileSync(path.join(__dirname,"line-results.json"),JSON.stringify(result,null,2)+"\n")
}
main().catch(e=>{console.error(e);process.exitCode=1})
