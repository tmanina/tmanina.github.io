import { cardInk, drawCardFrame, drawCardDivider, wrapCanvasText, downloadBlob } from "@/lib/share-image"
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
const width = 1440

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
  const heading = "bold 46px sans-serif"
  const body = (item.text.length < 160 ? "78px " : "64px ") + amiri
  const label = "bold 36px sans-serif"
  const printed = item.printed
  const quoteFont = printed ? '76px "' + printed.family + '"' : "74px " + amiri
  await Promise.all([body, quoteFont].map(font => document.fonts.load(font, "طمأنينة").catch(() => [])))
  function rows(text: string, font: string, height: number, color: string, maxWidth = 1200): Line[] {
    ctx.font = font
    return text.split(/\r?\n/).flatMap(part => wrapCanvasText(ctx, part, maxWidth))
      .map(value => ({ value, font, height, color }))
  }
  const titles = rows(item.title, heading, 80, cardInk.blue, 1080)
  const title = titles.length && titles.length <= 2 ? titles : rows("طمأنينة", heading, 80, cardInk.blue)
  const sources = rows(item.source || "", label, 78, cardInk.source)
  const repeat = sources.length <= 2
  const lines = [
    ...(titles.length > 2 ? titles : []),
    ...rows(printed?.glyphs || item.quote || "", quoteFont, 150, cardInk.text),
    ...rows(item.text, body, item.text.length < 160 ? 146 : 120, cardInk.text),
    ...(repeat ? [] : sources),
  ]
  const pages = paginate(lines, 1730 - (repeat ? sources.length * 78 : 0))
  return {
    count: pages.length,
    render(index: number) {
      const group = repeat ? [...pages[index], ...sources] : pages[index]
      const content = 84 + title.length * 80 + group.reduce((total, line) => total + line.height, 0)
      canvas.width = width
      canvas.height = Math.max(930, content + 330)
      drawCardFrame(ctx)
      let y = (canvas.height - content - 152) / 2
      function draw(line: Line) {
        ctx.font = line.font
        ctx.fillStyle = line.color
        ctx.fillText(line.value, width / 2, y + line.height / 2, 1200)
        y += line.height
      }
      title.forEach(draw)
      drawCardDivider(ctx, y + 24)
      y += 72
      group.forEach(draw)
      if (pages.length > 1) {
        ctx.direction = "ltr"
        ctx.font = label
        ctx.fillStyle = cardInk.blue
        ctx.fillText((index + 1) + " / " + pages.length, 230, canvas.height - 140, 230)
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
