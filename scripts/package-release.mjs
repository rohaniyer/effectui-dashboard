import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const pkg = join(root, "packages/dashboard")
const manifest = JSON.parse(await readFile(join(pkg, "package.json"), "utf8"))
const out = join(root, "release", "v" + manifest.version)
await mkdir(out, { recursive: true })
const stage = await mkdtemp(join(out, ".pack-"))
try {
  // release:prepare compiles the full package before this packaging-only step.
  const output = execFileSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", stage], {
    cwd: pkg, encoding: "utf8",
  })
  const [packed] = JSON.parse(output)
  assert.equal(packed.version, manifest.version)
  const included = new Set(packed.files.map(file => file.path))
  const license = await readFile(join(root, "LICENSE"), "utf8")
  const archive = join(stage, packed.filename)
  const packedFile = name => execFileSync("tar", ["-xOf", archive, "package/" + name], { encoding: "utf8" })
  assert.equal(JSON.parse(packedFile("package.json")).license, "MIT")
  assert.equal(packedFile("LICENSE"), license)
  assert.ok((await readFile(join(root, "examples/run-health/preview.html"), "utf8")).includes(license))
  for (const entry of Object.values(manifest.exports)) {
    for (const path of typeof entry === "string" ? [entry] : Object.values(entry))
      assert.ok(included.has(path.replace(/^\.\//, "")), "Missing public export " + path)
  }
  await copyFile(join(root, "examples/run-health/preview.html"), join(stage, "traverse-demo.html"))
  const notes = (await readFile(join(root, "CHANGELOG.md"), "utf8")).split("\n[Installation]")[0].trimEnd()
  await writeFile(join(stage, "RELEASE_NOTES.md"), notes + "\n")
  const files = [packed.filename, "traverse-demo.html", "RELEASE_NOTES.md"]
  const hashes = []
  for (const name of files) {
    const content = await readFile(join(stage, name))
    hashes.push(createHash("sha256").update(content).digest("hex") + "  " + name)
  }
  await writeFile(join(stage, "SHA256SUMS"), hashes.join("\n") + "\n")
  for (const name of [...files, "SHA256SUMS"]) await rename(join(stage, name), join(out, name))
  console.log(out)
} finally {
  await rm(stage, { recursive: true, force: true })
}
