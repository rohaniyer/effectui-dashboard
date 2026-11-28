// Exercise the standalone release file with Chrome's network disabled.
const puppeteer = require("puppeteer")
const { resolve } = require("node:path")
const { pathToFileURL } = require("node:url")

async function verify() {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_BIN,
    pipe: true,
    args: ["--force-prefers-reduced-motion"],
  })
  try {
    const page = await browser.newPage()
    const errors = []
    page.on("pageerror", error => errors.push(error))
    await page.setOfflineMode(true)
    const artifact = resolve(__dirname, "../release/v0.1.0/traverse-demo.html")
    for (const touch of [false, true]) {
      await page.setViewport({
        width: touch ? 390 : 1280, height: touch ? 844 : 900,
        hasTouch: touch, isMobile: touch,
      })
      await page.goto(pathToFileURL(artifact).href)
      await page.waitForFunction(() => document.querySelectorAll("#daily-log tbody tr").length === 14)
      await page.select("#station-filter", "Saddle")
      await page.click("[data-days='7']")
      await page.waitForFunction(() => document.querySelector(".station-summary").textContent === "Saddle" &&
        document.querySelectorAll("#daily-log tbody tr").length === 7)
      const plot = await page.$(".dashboard-plot")
      await plot.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }))
      const box = await plot.boundingBox()
      const y = Math.round(box.y + box.height / 2)
      for (const last of [false, true]) {
        const x = Math.round(box.x + (last ? box.width - 2 : 2))
        if (touch) await page.touchscreen.tap(x, y)
        else await page.mouse.move(x, y)
        await page.waitForFunction(last => {
          const rows = document.querySelectorAll("#daily-log tbody tr")
          const cells = rows[last ? rows.length - 1 : 0].cells
          const tip = document.querySelector(".dashboard-tip")
          return tip.getBoundingClientRect().width > 0 &&
            tip.innerText === cells[0].textContent + "\nSamples · " + cells[1].textContent
        }, {}, last)
      }
    }
    if (errors.length) throw errors[0]
    console.log("Offline Saddle chart matched both ledger endpoints with mouse and touch.")
  } finally {
    await browser.close()
  }
}

verify().catch(error => {
  console.error(error)
  process.exitCode = 1
})
