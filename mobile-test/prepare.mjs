import { cpSync, readFileSync, rmSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"

process.chdir(fileURLToPath(new URL(".", import.meta.url)))
if (!readFileSync("../out/index.html", "utf8").includes('data-push-env="testing"')) {
  throw new Error("Expected a testing export")
}
mkdirSync("android/app/src/main/res/raw", { recursive: true })
cpSync("audio/salawat.mp3", "android/app/src/main/res/raw/salawat.mp3")
for (const [file, resource] of [["takbir", "takbir"], ["takbir-fajr", "takbir_fajr"]]) {
  cpSync("../out/audio/" + file + ".mp3", "android/app/src/main/res/raw/" + resource + ".mp3")
}
rmSync("dist", { recursive: true, force: true })
mkdirSync("dist")
cpSync("hafs", "dist/hafs", { recursive: true })
cpSync("audio/salawat.mp3", "dist/salawat.mp3")
// Only package assets referenced by the local UI. Books and page-specific
// resources remain on the existing TEST host until the reader opens them.
for (const file of [
  "_next", "index.html", "index.txt", "app.css", "audio", "testing", "favicon.ico",
  "icon-192x192.png", "icon-512x512.png", "icon-new-192x192.png",
  "fonts/KFGQPC-Hafs.otf", "fonts/qcf/mushaf-woff2/QCF_BSML.woff2",
  "data/bukhari.json", "data/bukhari-preview.json", "data/sharh.json",
  "books/cover-2348.jpg", "books/cover-9260.jpg",
]) cpSync("../out/" + file, "dist/" + file, {
  recursive: true,
  // Never distribute development chunks left behind by a concurrent dev server.
  filter: source => !/[/\\]static[/\\](development|webpack)$/.test(source)
    && !/[/\\]chunks[/\\](webpack|app[/\\](layout|page))\.js$/.test(source),
})
