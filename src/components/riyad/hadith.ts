import { ar, marker, type Edition, type Page } from "./books"

export type Hadith = Page & {
  /** Stable edition-local key: `<shamelaPageId>:<occurrenceOnPage>` (immune to index shifts). */
  key: string
  number: string
  explanation: string[]
  group: string[]
  end: number
}

// Coordinates are source page and zero-based paragraph, never numbers from
// another edition. These transitions in 9260 lack the usual printed heading.
const unnumbered = new Set(["26:0", "34:0", "230:2", "2353:2", "2655:1", "3183:2"])
const commentary = new Set([
  "229:1", "230:3", "241:1", "2830:6", "3077:4", "3204:0", "3316:3",
  "3122:2", "3123:2", "3324:3", "3395:1", "3577:0", "3614:0", "3696:0", "3712:1", "3722:3", "3741:2",
  "3501:2", "3525:2", "3566:1", "3572:2", "3591:0", "3636:1", "3639:3",
])

function entry(page: Page, number: string, body: string[], occurrence: number): Hadith {
  return { ...page, key: `${page.id}:${occurrence}`, number, body, notes: [], explanation: [], group: [], end: page.id }
}

export function hadiths(pages: Page[], book: Edition): Hadith[] {
  const result: Hadith[] = []
  const pageOcc = new Map<number, number>()
  const nextOcc = (pageId: number) => {
    const n = pageOcc.get(pageId) ?? 0
    pageOcc.set(pageId, n + 1)
    return n
  }
  if (book === 2348) {
    for (const page of pages) {
      const start = page.body.findIndex(t => /^[٠-٩]+ - (?!باب|كتاب|كتَاب)/.test(t))
      if (start < 0) {
        // Continue only across adjacent leaves, never over a chapter or book heading.
        const previous = result[result.length - 1]
        if (previous?.end === page.id - 1 && !/^(?:\[|\(|[٠-٩]+ - )/.test(page.body[0])) {
          previous.body.push(...page.body)
          previous.end = page.id
        }
        continue
      }
      const body = page.body.slice(start, page.id === 2107 ? 2 : undefined)
      result.push(entry(page, body[0].split(" ")[0], body, nextOcc(page.id)))
    }
    return result
  }

  let pending: Hadith[] = []
  let explaining = false
  for (const page of pages) {
    if (page.id < 11) continue
    page.body.forEach((paragraph, i) => {
      const key = page.id + ":" + i
      // Some headings and narrations are embedded halfway through a paragraph.
      const embeddedCommentary = key === "2290:1" || key === "2603:1"
      const lines = page.id >= 479 && page.id <= 568
        ? paragraph.split(/\s+(?=[٠-٩]+_ |التاسع: عن عمر|الشرح )/)
        : key === "965:5" ? paragraph.split(/\s+(?=١٨١-)/)
        : embeddedCommentary ? paragraph.split(/ (?=ففي هذا الحديث أن الرجل|هذه الأحاديث من فضا)/)
        : [paragraph]
      for (const line of lines) {
        if (/^(?:\[(?!النساء:)|\/٠L٢ باب|[ِ]?(?:[٠-٩]+\s*[-ـ_]\s*)?(?:باب|كتاب)\s|\* \* \*)/.test(line) && !marker(line)) {
          pending = []
          explaining = false
          continue
        }
        const match = line.match(/^(?:[٠-٩]+\s*\/\s*)?([٠-٩]+)\s*[-ـ_]*\s*(.*)$/)
        const number = match?.[1] || ""
        const n = Number(number.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)))
        if ((match && !match[2].startsWith("باب") && (n >= 60 || (page.id <= 314 && /^و?عن/.test(match[2])))) ||
          unnumbered.has(key) || line.startsWith("التاسع: عن عمر")) {
          if (explaining) pending = []
          explaining = false
          const item = entry(page, number, [line], nextOcc(page.id))
          pending.push(item)
          result.push(item)
          continue
        }
        if (!pending.length || !line.trim() || key === "3782:0" || key === "3159:1") continue
        const heading = line.length < 30 && marker(line)
        const inline = line.startsWith("الشرح ")
        if (heading || inline || commentary.has(key) || (embeddedCommentary && line === lines[1])) {
          if (explaining) {
            pending = []
            continue
          }
          explaining = true
          const group = pending.map(item => item.number || "غير مرقّم")
          for (const item of pending) {
            item.group = group
            item.explanation = pending[0].explanation
          }
          if (heading) continue
        }
        const last = pending[pending.length - 1]
        if (explaining) {
          last.explanation.push(inline ? line.slice("الشرح ".length) : line)
          for (const item of pending) item.end = page.id
        } else {
          last.body.push(line)
          last.end = page.id
        }
      }
    })
  }
  return result
}

export function explanationTitle(item: Hadith) {
  return item.group.length > 1 ? "شرح مشترك للأحاديث " + item.group.join("، ") : "الشرح"
}

export function hadithLabel(item: Hadith) {
  return item.number ? "حديث " + item.number : "حديث غير مرقّم · موضع " + ar(item.id)
}

/**
 * Migrates legacy index-based `favorites` to stable `<pageId>:<occ>` keys once.
 * If `favoriteKeys` already exists, returns deduplicated valid keys only.
 */
export function resolveFavoriteKeys(
  items: Hadith[],
  favoriteKeys: string[] | undefined,
  legacyFavorites: number[]
): string[] {
  const validKeys = new Set(items.map(h => h.key))
  if (Array.isArray(favoriteKeys)) {
    return Array.from(new Set(favoriteKeys.filter(k => validKeys.has(k))))
  }
  const migrated: string[] = []
  for (const idx of legacyFavorites) {
    const h = items[idx]
    if (h && !migrated.includes(h.key)) migrated.push(h.key)
  }
  return migrated
}
