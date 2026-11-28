import { gzipSync } from "node:zlib"
import { definition } from "./fixture.mjs"
import { openui_program } from "./openui-program.mjs"
for (const [format, text] of Object.entries({ dashboard_json: JSON.stringify(definition),
  openui_lang: openui_program(definition) })) {
  console.log(format, Buffer.byteLength(text, "utf8"), "bytes,", gzipSync(text, { level: 9 }).byteLength, "gzip bytes")
}
