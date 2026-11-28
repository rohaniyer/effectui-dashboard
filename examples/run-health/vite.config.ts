import { defineConfig, type Connect, type Plugin } from "vite"
import { simulatedReadings } from "./src/feed"

function stationSource(): Plugin {
  const started = Date.now()
  const middleware: Connect.NextHandleFunction = (request, response, next) => {
    if (request.url?.split("?")[0] !== "/api/readings" || request.method !== "GET") return next()
    const tick = 1 + Math.floor((Date.now() - started) / 2000) % 100000
    response.setHeader("Content-Type", "application/json")
    response.setHeader("Cache-Control", "no-store")
    response.end(JSON.stringify(simulatedReadings(tick)))
  }
  return { name:"survey-source", configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) } }
}
export default defineConfig({ plugins:[stationSource()] })
