import { isAndroidTest } from "@/lib/android-test"
import { drawSignature } from "@/lib/tmanina-emblem"
import { drawIslamicDivider, downloadBlob, wrapCanvasText } from "@/lib/share-image"
import { ar, books, source, type Edition, type Page } from "./books"

export function reference(page: Page) {
  return [page.part && "ج " + ar(Number(page.part)), page.printed ? "ص " + ar(page.printed) : "موضع " + ar(page.id)].filter(Boolean).join(" · ")
}

export function pageText(book: Edition, page: Page) {
  return [books[book].title, reference(page), ...page.body.filter(line => !line.startsWith("data:image/")),
    ...page.notes, source(book, page.id)].join("\n")
}

// Measure the full page, including notes, before choosing the canvas height.
async function renderPageImage(book: Edition, page: Page) {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error()
  const root = getComputedStyle(document.body)
  const serif = root.getPropertyValue("--type-amiri") || "serif"
  const sans = root.getPropertyValue("--type-cairo") || "sans-serif"
  await document.fonts.ready
  const width = 1080
  const usable = width - 160
  const image = page.body.find(line => line.startsWith("data:image/"))
  const figure = new Image()
  if (image) {
    figure.src = image
    await figure.decode()
  }
  const figureHeight = image ? 360 * figure.naturalHeight / figure.naturalWidth : 0
  const layout = (size: number) => {
    let y = 200
    const rows = [...page.body, ...page.notes].map((line, i) => {
      const note = i >= page.body.length
      const font = `${note ? size * .82 : size}px ${serif}`
      ctx.font = font
      const lines = line === image ? [] : line.split("\n").flatMap(part => wrapCanvasText(ctx, part, usable))
      const height = size * (note ? 1.55 : 1.85)
      const top = y
      y += (line === image ? figureHeight : lines.length * height) + size * .3
      return { top, lines, height, font, note, figure: line === image }
    })
    return { rows, height: Math.ceil(y + 160) }
  }
  let size = 48
  let layoutData = layout(size)
  while (layoutData.height > 5200 && size > 20) {
    size -= 2
    layoutData = layout(size)
  }
  canvas.width = width
  canvas.height = layoutData.height
  ctx.fillStyle = "#fffbf2"
  ctx.fillRect(0, 0, width, canvas.height)
  ctx.strokeStyle = "#c6aa78"
  ctx.lineWidth = 2
  ctx.strokeRect(30, 30, width - 60, canvas.height - 60)
  ctx.direction = "rtl"
  ctx.textBaseline = "middle"
  ctx.textAlign = "center"
  ctx.fillStyle = "#264761"
  ctx.font = `bold 43px ${sans}`
  ctx.fillText(books[book].title + "   ·   " + reference(page), 540, 105, usable)
  drawIslamicDivider(ctx, 540, 166, 392, "#af894c")
  ctx.textAlign = "right"
  for (const row of layoutData.rows) {
    ctx.font = row.font
    ctx.fillStyle = row.note ? "#695636" : "#231f19"
    if (row.figure) ctx.drawImage(figure, 360, row.top, 360, figureHeight)
    row.lines.forEach((text, i) => ctx.fillText(text, width - 80, row.top + row.height * (i + .5), usable))
  }
  ctx.textAlign = "center"
  ctx.fillStyle = "#264761"
  ctx.font = `bold 32px ${sans}`
  drawSignature(ctx, 540, canvas.height - 95, 70, `طمأنينة   ·   المكتبة الشاملة   ·   الموضع ${ar(page.id)}`)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"))
  if (!blob) throw new Error()
  return blob
}

export async function copyMatnImage(book: Edition, item: Page) {
  if (isAndroidTest()) {
    const files = (window as Window & { Capacitor?: { Plugins?: {
      CalendarFiles?: { copyImage?: (input: { data: string }) => Promise<void> }
    } } }).Capacitor?.Plugins?.CalendarFiles
    if (files?.copyImage) {
      const blob = await renderPageImage(book, { ...item, notes: [] })
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(",")[1])
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })
      await files.copyImage({ data })
      return true
    }
  }
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) return false
  // Start the clipboard write during the tap, before the fonts and PNG are ready.
  const png = renderPageImage(book, { ...item, notes: [] })
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })])
  return true
}

export async function sharePageImage(book: Edition, page: Page) {
  const blob = await renderPageImage(book, page)
  const file = new File([blob], `tmanina-${book}-${page.id}.png`, { type: "image/png" })
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: books[book].title })
    return "shared"
  }
  downloadBlob(blob, file.name)
  return "downloaded"
}
