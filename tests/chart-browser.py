"""Exercise the production Effect UI page in Chrome with real layout and pointer events."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
from threading import Thread

from selenium import webdriver
from selenium.webdriver import ActionChains, Keys
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait

dist = Path(__file__).resolve().parents[1] / "examples/run-health/dist"
if not (dist / "index.html").is_file():
    raise RuntimeError("Build the run-health example before running the browser test")

options = webdriver.ChromeOptions()
if shell := os.environ.get("CHROME_HEADLESS_SHELL"):
    if Path(shell).name not in {"chrome-headless-shell", "chrome-headless-shell.exe"}:
        raise ValueError("Expected a windowless Chrome Headless Shell executable")
    options.binary_location = shell
options.add_argument("--headless=new")
options.add_argument("--window-size=1280,900")
with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(dist))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with webdriver.Chrome(options=options) as driver:
            driver.get("http://127.0.0.1:" + str(server.server_port))
            wait = WebDriverWait(driver, 12)
            rows_selector = "#daily-log tbody tr"
            wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, rows_selector)) == 14)
            plot = driver.find_element(By.CSS_SELECTOR, ".dashboard-plot")
            tip = driver.find_element(By.CSS_SELECTOR, ".dashboard-tip")
            def reading(row):
                cells = driver.find_elements(By.CSS_SELECTOR, rows_selector)[row].find_elements(By.TAG_NAME, "td")
                return cells[0].text + "\nSamples · " + cells[1].text
            driver.execute_script("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", plot)
            ActionChains(driver).move_to_element(plot).perform()
            wait.until(lambda _: tip.is_displayed() and tip.text in (reading(6), reading(7)))
            plot.send_keys(Keys.HOME)
            wait.until(lambda _: tip.text == reading(0))
            plot.send_keys(Keys.END)
            wait.until(lambda _: tip.text == reading(-1))
            plot.send_keys(Keys.ESCAPE)
            wait.until(lambda _: not tip.is_displayed())

            theme = Select(driver.find_element(By.ID, "theme-filter"))
            for name, radius in [("Night watch","5px"), ("Press proof","0px"), ("Coastal atlas","14px"), ("Field journal","8px")]:
                theme.select_by_visible_text(name)
                wait.until(lambda d: d.find_element(By.CSS_SELECTOR, "[data-panel=scatter]").value_of_css_property("border-top-left-radius") == radius)
                assert len(driver.find_elements(By.CSS_SELECTOR, rows_selector)) == 14

            scatter = driver.find_element(By.CSS_SELECTOR, "[data-panel=scatter]")
            driver.execute_script("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", scatter)
            driver.execute_script("document.querySelector('#replay-motion').click()")
            wait.until(lambda d: d.execute_script("return arguments[0].getAnimations({subtree:true}).length > 0", scatter))
            driver.execute_cdp_cmd("Emulation.setEmulatedMedia", {"features": [{"name":"prefers-reduced-motion", "value":"reduce"}]})
            driver.execute_script("document.querySelector('#replay-motion').click()")
            wait.until(lambda d: d.execute_script("return arguments[0].getAnimations({subtree:true}).length === 0", scatter))
            driver.execute_cdp_cmd("Emulation.setEmulatedMedia", {"features":[]})

            driver.execute_cdp_cmd("Emulation.setDeviceMetricsOverride", {
                "width": 390, "height": 844, "deviceScaleFactor": 1, "mobile": True,
            })
            driver.execute_cdp_cmd("Emulation.setTouchEmulationEnabled", {"enabled": True})
            Select(driver.find_element(By.CSS_SELECTOR, "#station-filter")).select_by_visible_text("Saddle")
            driver.find_element(By.CSS_SELECTOR, "[data-days='7']").click()
            wait.until(lambda d: len(d.find_elements(By.CSS_SELECTOR, rows_selector)) == 7)
            plot = driver.find_element(By.CSS_SELECTOR, ".dashboard-plot")
            tip = driver.find_element(By.CSS_SELECTOR, ".dashboard-tip")
            driver.execute_script("arguments[0].scrollIntoView({block:'center',behavior:'instant'})", plot)
            box = driver.execute_script("return arguments[0].getBoundingClientRect().toJSON()", plot)
            point = {"x": box["right"] - 1, "y": box["top"] + box["height"] / 2}
            driver.execute_cdp_cmd("Input.dispatchTouchEvent", {"type":"touchStart", "touchPoints":[point]})
            driver.execute_cdp_cmd("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
            wait.until(lambda _: tip.is_displayed() and tip.text == reading(-1))
            assert driver.execute_script(
                "const t=arguments[0].getBoundingClientRect();return t.left>=0 && t.right<=innerWidth", tip
            ), "The final touch reading is clipped horizontally"
            for kind in ["histogram", "scatter", "stacked"]:
                section = driver.find_element(By.CSS_SELECTOR, "[data-panel=" + kind + "]")
                assert driver.execute_script("const r=arguments[0].getBoundingClientRect();return r.left>=0 && r.right<=innerWidth", section)
            print("Passed chart inspection, theme switching, entrance motion and mobile layout checks.")
    finally:
        server.shutdown()
