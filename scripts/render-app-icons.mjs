// Run from the project root after updating TmaninaMark. Requires Playwright Chromium.
import { chromium } from "@playwright/test"
import { readFile, writeFile } from "node:fs/promises"

const source = await readFile("src/components/tmanina-mark.tsx", "utf8")
const paths = JSON.parse(source.match(/export const markPaths = (\[[^\]]+\])/)[1].replace(/,\s*\]/, "]"))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
try {
  const page = await browser.newPage()
  async function render(size, scale) {
    await page.setViewportSize({ width: size, height: size })
    const inset = (48 - 48 * scale) / 2
    await page.setContent(`<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg"
      width="${size}" height="${size}" viewBox="0 0 48 48">
      <rect width="48" height="48" fill="#365f84"/>
      <g fill="#f2f8ff" transform="translate(${inset} ${inset}) scale(${scale})">
        ${paths.map(path => `<path fill-rule="evenodd" d="${path}"/>`).join("")}
      </g></svg></body>`)
    return page.screenshot()
  }

  // Keep the entire mark inside the circular Android mask safe area.
  for (const size of [192, 512]) {
    await writeFile(`public/icon-${size}x${size}.png`, await render(size, 0.61))
  }

  // ICO directory with a native-resolution PNG for each tab / bookmark size.
  const sizes = [16, 32, 48, 64]
  const header = Buffer.alloc(6 + sizes.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  const images = []
  for (const [i, size] of sizes.entries()) {
    const png = await render(size, 0.88)
    const entry = 6 + i * 16
    header[entry] = header[entry + 1] = size
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    images.push(png)
    offset += png.length
  }
  await writeFile("public/favicon.ico", Buffer.concat([header, ...images]))
} finally {
  await browser.close()
}
