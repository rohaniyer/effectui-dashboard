import {existsSync,readdirSync} from "node:fs"
import {homedir} from "node:os"
import {join,basename} from "node:path"
import puppeteer from "puppeteer-core"

export function shellPath(configured=process.env.CHROME_HEADLESS_SHELL){
  if(configured){
    if(!/^chrome-headless-shell(?:\.exe)?$/.test(basename(configured)))
      throw Error("CHROME_HEADLESS_SHELL must point to the windowless chrome-headless-shell executable")
    return configured
  }
  const cache=join(homedir(),".cache","puppeteer","chrome-headless-shell")
  if(existsSync(cache)){
    const builds=readdirSync(cache).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}))
    for(const build of builds){
      const root=join(cache,build)
      for(const platform of ["mac-arm64","mac-x64","linux64","win64","win32"]){
        const exe=platform.startsWith("win")?"chrome-headless-shell.exe":"chrome-headless-shell"
        const candidate=join(root,"chrome-headless-shell-"+platform,exe)
        if(existsSync(candidate))return candidate
      }
    }
  }
  throw Error("Set CHROME_HEADLESS_SHELL to an installed Chrome for Testing headless shell. The local runner requires its windowless executable.")
}
export function launchShell(){
  return puppeteer.launch({executablePath:shellPath(),headless:"shell",args:["--force-prefers-reduced-motion"],timeout:15000})
}
export function launchDisplayLab(){
  if(!process.argv.includes("--dedicated-display") || !process.env.CHROME_BIN)
    throw Error("Display trials require an explicit --dedicated-display and CHROME_BIN on a separate display machine")
  return puppeteer.launch({executablePath:process.env.CHROME_BIN,headless:false,args:["--force-prefers-reduced-motion"],timeout:15000})
}
