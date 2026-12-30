import { getPageForVerse, normalizeArabic } from "./mushaf-index"
import type { IndexedVerse, PageVerse } from "./mushaf-cache"

export const lightFont = "TmaninaHafs30"
export const isGlyphFont = (family: string) => family !== lightFont && family !== "HafsPreview"
type Entry = [key: string, text: string, search: string, lines: string]
let pending: Promise<Entry[][]> | undefined
let index: IndexedVerse[] | undefined

function book() {
  return pending ??= fetch("/hafs/pages.json").then(async response => {
    if (!response.ok) throw new Error("Missing bundled mushaf")
    const pages: Entry[][] = await response.json()
    if (pages.length !== 604 || pages.flat().length !== 6236) throw new Error("Incomplete mushaf")
    return pages
  }).catch(error => {
    pending = undefined
    throw error
  })
}

export async function lightSearchIndex() {
  if (index) return index
  const pages = await book()
  index = pages.flatMap((entries, p) => entries.map(([verseKey, , text]) => {
    const [surahId, ayah] = verseKey.split(":").map(Number)
    return { verseKey, surahId, ayah, page: p + 1, text, normalized: normalizeArabic(text) }
  }))
  return index
}

// Align printed tokens to the existing audio positions without changing any
// Unicode text. The initial rub marker belongs to the first spoken word.
const joined: Record<string, number> = { "2:181": 3, "8:6": 4, "13:37": 8, "37:130": 3 }

export function lightPage(entries: Entry[], page: number): PageVerse[] {
  return entries.map(([key, text, , lines], verseIndex) => {
    const parts = text.split(" ")
    if (parts[0] === "۞") parts.splice(0, 2, parts.slice(0, 2).join(" "))
    const join = joined[key]
    if (join) parts.splice(join - 1, 2, parts.slice(join - 1, join + 1).join(" "))
    // 15:7 prints the first two audio positions as one continuous word.
    const combined = key === "15:7"
    if (getPageForVerse(key) !== page || parts.length + Number(combined) !== lines.length ||
        !/^[1-9a-f]+$/.test(lines) || parts.join(" ") !== text) throw new Error("Invalid page " + page)
    const id = page * 100 + verseIndex
    const words = parts.map((token, i) => {
      const position = i + 1 + Number(combined && i > 0)
      return {
        id: id * 1000 + position, position, line_number: parseInt(lines[position - 1], 16),
        char_type_name: i === parts.length - 1 ? "end" : "word",
        text_uthmani: token, text: token, code_v1: "", code_v2: "", text_imlaei: "",
      }
    })
    return { id, words, verse_key: key, page_number: page, verse_number: Number(key.split(":")[1]), text_uthmani: text }
  })
}

let font: Promise<FontFace> | undefined
export async function loadLightPage(page: number) {
  font ??= new FontFace(lightFont, "url(/hafs/hafs.ttf)").load().then(face => {
    document.fonts.add(face)
    return face
  }).catch(error => {
    font = undefined
    throw error
  })
  const [pages] = await Promise.all([book(), font])
  return lightPage(pages[page - 1], page)
}
