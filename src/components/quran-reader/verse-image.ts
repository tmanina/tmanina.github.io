import { markPaths } from "@/components/tmanina-mark"
import { downloadBlob, drawCornerFlourish, drawIslamicDivider } from "@/lib/share-image"
import { surahNames, toArabicNumeral } from "./utils"
import type { Word } from "./types"

export type PageWord = Word & { verseKey: string }

export function renderVerseImageBlob(
  rows: PageWord[][],
  family: string,
  page: number
): Promise<{ blob: Blob; filename: string }> {
  const canvas = document.createElement("canvas")
  const ctx = canvas.getContext("2d")
  if (!ctx || !rows.length) return Promise.reject(new Error("Cannot render verse image"))
  const width = 1440
  const ink = "#152820"
  const jade = "#155345"
  const gold = "#b38d48"
  const qcf = family !== "HafsPreview"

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
  ctx.fillStyle = "#fffaf0"
  ctx.fillRect(0, 0, width, height)
  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  ctx.strokeRect(38, 38, width - 76, height - 76)
  for (const x of [1, -1] as const) {
    for (const y of [1, -1] as const) {
      drawCornerFlourish(ctx, x === 1 ? 51 : width - 51, y === 1 ? 51 : height - 51, 102, x, y, gold)
    }
  }

  ctx.direction = "rtl"
  ctx.textBaseline = "middle"
  let y = (height - content - 152) / 2
  for (const group of groups) {
    const { chapter, first, last } = group
    const reference = first === last ? `الآية ${first}` : `الآيات ${first} – ${last}`
    ctx.textAlign = "center"
    ctx.fillStyle = jade
    ctx.font = "bold 46px sans-serif"
    ctx.fillText(`سورة ${surahNames[chapter]}   ·   ${reference.replace(/\d+/g, n => toArabicNumeral(Number(n)))}`, width / 2, y + 40)
    drawIslamicDivider(ctx, width / 2, y + 104, 460, gold)
    y += 152
    ctx.fillStyle = ink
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

  const base = height - 140
  ctx.fillStyle = jade
  ctx.font = "bold 54px sans-serif"
  const name = "طمأنينة"
  const labelWidth = ctx.measureText(name).width
  const right = (width + labelWidth + 98) / 2
  ctx.fillText(name, right - 98, base)
  ctx.translate(right - 72, base - 36)
  ctx.scale(1.5, 1.5)
  for (const path of markPaths) ctx.fill(new Path2D(path), "evenodd")

  const filename = `tmanina-${page}-${groups[0].chapter}-${groups[0].first}.png`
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
  const blobPromise = renderVerseImageBlob(rows, family, page)

  if (
    typeof window !== "undefined" &&
    typeof ClipboardItem !== "undefined" &&
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === "function"
  ) {
    try {
      // Passing Promise<Blob> directly inside ClipboardItem preserves user gesture on Safari/mobile
      const item = new ClipboardItem({
        "image/png": blobPromise.then(result => result.blob),
      })
      await navigator.clipboard.write([item])
      return "copied"
    } catch {
      // Fall through to download fallback
    }
  }

  const { blob, filename } = await blobPromise
  downloadBlob(blob, filename)
  return "downloaded"
}
