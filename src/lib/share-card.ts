import { drawIslamicDivider, wrapCanvasText, downloadBlob } from "@/lib/share-image"
import { drawSignature } from "@/lib/tmanina-emblem"
import type { PageWord } from "@/components/quran-reader/verse-image"
import { isAndroidTest } from "@/lib/android-test"

export type ShareContent = {
  title: string
  text: string
  source?: string
  quote?: string
  copyText?: string
  mushaf?: { rows: PageWord[][]; family: string; page: number }
  // Use the actual Mushaf page font for printed glyphs, never for the clipboard.
  printed?: { family: string; glyphs: string }
}

export const shareEvent = "tmanina:content-share"
export function openShare(content: ShareContent) {
  window.dispatchEvent(new CustomEvent(shareEvent, { detail: content }))
}

export function fullText(item: ShareContent) {
  return item.copyText || [item.title, item.quote, item.text, item.source].filter(Boolean).join("\n\n")
}

type Line = { value: string; font: string; height: number; color: string }
const green = "#125441"
const gold = "#966724"
const width = 1080

// Paginate before drawing so even a long commentary needs only one live canvas.
export function paginate(lines: Line[], limit: number) {
  const pages: Line[][] = [[]]
  let used = 0
  for (const line of lines) {
    if (used && used + line.height > limit) {
      pages.push([])
      used = 0
    }
    pages[pages.length - 1].push(line)
    used += line.height
  }
  return pages
}

export async function prepareCard(item: ShareContent) {
  if (item.mushaf) {
    const { rows, family, page } = item.mushaf
    const { renderVerseCanvas } = await import("@/components/quran-reader/verse-image")
    return { count: 1, render: () => renderVerseCanvas(rows, family, page).canvas }
  }
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")
  if (!context) throw Error()
  const ctx = context
  const styles = getComputedStyle(document.body)
  const amiri = styles.getPropertyValue("--type-amiri").trim() || "serif"
  const cairo = styles.getPropertyValue("--type-cairo").trim() || "sans-serif"
  const heading = "700 43px " + cairo
  const body = (item.text.length < 160 ? "59px " : "50px ") + amiri
  const label = "700 36px " + cairo
  const printed = item.printed
  const quoteFont = printed ? '56px "' + printed.family + '"' : "58px " + amiri
  await Promise.all([heading, body, label, quoteFont].map(font => document.fonts.load(font, "طمأنينة").catch(() => [])))
  function rows(text: string, font: string, height: number, color: string): Line[] {
    ctx.font = font
    return text.split(/\r?\n/).flatMap(part => wrapCanvasText(ctx, part, 884))
      .map(value => ({ value, font, height, color }))
  }
  const titles = rows(item.title, heading, 76, green)
  const title = titles.length <= 2 ? titles : rows("طمأنينة", heading, 76, green)
  const sources = rows(item.source || "", label, 73, gold)
  const repeat = sources.length <= 2
  const lines = [
    ...(titles.length > 2 ? titles : []),
    ...rows(printed?.glyphs || item.quote || "", quoteFont, 115, green),
    ...rows(item.text, body, item.text.length < 160 ? 111 : 93, "#242e2b"),
    ...(repeat ? [] : sources),
  ]
  const pages = paginate(lines, 1340 - (repeat ? sources.length * 73 : 0))
  return {
    count: pages.length,
    render(index: number) {
      const group = repeat ? [...pages[index], ...sources] : pages[index]
      const top = 135 + title.length * 76
      const height = group.reduce((total, line) => total + line.height, 0)
      const h = Math.max(1180, top + height + 240)
      canvas.width = width
      canvas.height = h
      ctx.fillStyle = "#fffaf0"
      ctx.fillRect(0, 0, width, h)
      ctx.fillStyle = green
      ctx.fillRect(0, h - 156, width, 156)
      ctx.strokeStyle = "#c9a85f"
      ctx.lineWidth = 3
      ctx.strokeRect(30, 30, width - 60, h - 60)
      ctx.direction = "rtl"
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      function draw(line: Line, y: number) {
        ctx.font = line.font
        ctx.fillStyle = line.color
        ctx.fillText(line.value, width / 2, y + line.height / 2, 900)
      }
      title.forEach((line, i) => draw(line, 70 + 76 * i))
      drawIslamicDivider(ctx, 540, top - 27, 475, gold)
      let y = top + (h - top - height - 156) / 2
      for (const line of group) {
        draw(line, y)
        y += line.height
      }
      ctx.font = heading
      ctx.fillStyle = "#ffedc0"
      drawSignature(ctx, 540, h - 90, 80)
      if (pages.length > 1) {
        ctx.direction = "ltr"
        ctx.font = label
        ctx.fillText((index + 1) + " / " + pages.length, 160, h - 89)
      }
      return canvas
    },
  }
}

export function png(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(Error()), "image/png"))
}

export async function sendCard(canvas: HTMLCanvasElement, file: File, share: boolean) {
  if (isAndroidTest()) {
    type Bridge = { Capacitor: { Plugins: { CalendarFiles: { write(input: object): Promise<{cancelled?: boolean}> } } } }
    const bridge = (window as unknown as Bridge).Capacitor.Plugins.CalendarFiles
    const result = await bridge.write({
      data: canvas.toDataURL("image/jpeg", .94).split(",")[1], library: true, pdf: false, share,
    })
    if (result?.cancelled) return ""
    return share ? "تم فتح خيارات المشاركة" : "تم حفظ الصورة"
  }
  if (share && typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    await navigator.share({ files: [file] })
    return ""
  }
  downloadBlob(file, file.name)
  return share ? "المشاركة غير متاحة هنا، بدأ تنزيل الصورة" : "بدأ تنزيل الصورة"
}
