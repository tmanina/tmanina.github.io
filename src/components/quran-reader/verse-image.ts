import { isGlyphFont } from "./light-mushaf"
import { isAndroidTest } from "@/lib/android-test"
import { copyPng } from "@/lib/copy-image"
import { cardInk, downloadBlob, drawCardFrame, drawCardDivider } from "@/lib/share-image"
import { surahNames, toArabicNumeral } from "./utils"
import type { Word } from "./types"

export type PageWord = Word & { verseKey: string }

export function renderVerseCanvas(
  rows: PageWord[][],
  family: string,
  page: number
) {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx || !rows.length) throw new Error("Cannot render verse image")
  const width = 1440
  const qcf = isGlyphFont(family)

  // Preserve the printed lines. Separate non-adjacent verses and different surahs.
  const groups: { chapter: number; first: number; last: number; lines: string[][] }[] = []
  for (const row of rows) {
    let line: string[] | undefined
    for (const word of row) {
      const [chapter, verse] = word.verseKey.split(":").map(Number)
      let group = groups[groups.length - 1]
      if (!group || chapter !== group.chapter || verse > group.last + 1) {
        group = { chapter, first: verse, last: verse, lines: [] }
        groups.push(group)
        line = undefined
      }
      if (!line) {
        line = []
        group.lines.push(line)
      }
      group.last = verse
      line.push(qcf ? word.code_v2.replace(/ /g, "") : word.text_uthmani + " ")
    }
  }

  const lines = groups.flatMap(group => group.lines)
  const measure = (line: string[]) => line.reduce((total, token) => total + ctx.measureText(token).width, 0)
  ctx.font = `80px "${family}"`
  ctx.direction = "rtl"
  const maxWidth = Math.max(1, ...lines.map(measure))
  const size = Math.min(94, Math.floor(80 * (width - 200) / maxWidth))
  const spacing = Math.ceil(size * 1.95)
  const content = groups.length * 164 + lines.length * spacing
  canvas.width = width
  canvas.height = Math.max(930, content + 330)
  const height = canvas.height
  drawCardFrame(ctx)
  let y = (height - content - 152) / 2
  for (const group of groups) {
    const { chapter, first, last } = group
    const reference = first === last ? `الآية ${first}` : `الآيات ${first} – ${last}`
    ctx.textAlign = "center"
    ctx.fillStyle = cardInk.blue
    ctx.font = "bold 46px sans-serif"
    ctx.fillText(`سورة ${surahNames[chapter]}   ·   ${reference.replace(/\d+/g, n => toArabicNumeral(Number(n)))}`, width / 2, y + 40)
    drawCardDivider(ctx, y + 104)
    y += 152
    ctx.fillStyle = cardInk.text
    ctx.font = `${size}px "${family}"`
    ctx.textAlign = "right"
    for (const line of group.lines) {
      let x = (width + measure(line)) / 2
      for (const token of line) {
        ctx.fillText(token, x, y + spacing / 2)
        x -= ctx.measureText(token).width
      }
      y += spacing
    }
    y += 12
  }

  const filename = `tmanina-${page}-${groups[0].chapter}-${groups[0].first}.png`
  return { canvas, filename }
}

export async function renderVerseImageBlob(rows: PageWord[][], family: string, page: number) {
  const { canvas, filename } = renderVerseCanvas(rows, family, page)
  return new Promise<{ blob: Blob; filename: string }>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) return reject(new Error("Failed to encode PNG"))
      resolve({ blob, filename })
    }, "image/png")
  })
}

export async function saveVerseImage(rows: PageWord[][], family: string, page: number) {
  const { blob, filename } = await renderVerseImageBlob(rows, family, page)
  downloadBlob(blob, filename)
}

/**
 * Copy the rendered verse image directly to the system clipboard as PNG
 * so users can paste straight into WhatsApp, Facebook, Telegram, etc.
 * Falls back to downloading the PNG if clipboard image write is unsupported.
 */
export async function copyVerseImage(
  rows: PageWord[][],
  family: string,
  page: number
): Promise<"copied" | "downloaded"> {
  const image = renderVerseImageBlob(rows, family, page)
  try {
    if (await copyPng(async () => (await image).blob)) return "copied"
    if (isAndroidTest()) throw new Error("Image clipboard unavailable")
  } catch (error) {
    // Only browsers have a reliable fallback download. Surface Android write failures.
    if (isAndroidTest()) throw error
  }
  const { blob, filename } = await image
  downloadBlob(blob, filename)
  return "downloaded"
}
