import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { ar, parsePages, type Edition } from "./books"
import { hadiths, resolveFavoriteKeys } from "./hadith"
import { pageText } from "./page-share"

function load(book: Edition) {
  return parsePages(readFileSync(`public/books/riyad-${book}.json`, "utf8"), book)
}

describe("Reading by narration", () => {
  const pages = load(9260)
  const items = hadiths(pages, 9260)
  it("includes the final continuation before the next narration on the same page", () => {
    const first = items[0]
    expect(first.body).toEqual([pages[10].body[3]])
    expect(first.explanation).toContain(pages[21].body[0])
    expect(first.explanation).not.toContain(items[1].body[0])
    expect(items[2].id).toBe(26)
    expect(items.at(-1)?.explanation).toContain(pages[3783].body[0])
  })
  it("keeps shared explanations but only exports the selected matn", () => {
    const [a, b] = items.filter(h => h.id === 1889)
    expect(a.group).toEqual(["٦٨١", "٦٨٢"])
    expect(a.explanation).toBe(b.explanation)
    expect(a.explanation).toContain(pages[1890].body[0])
    expect(pageText(9260, a)).toContain(a.body[0])
    expect(pageText(9260, a)).not.toContain(b.body[0])
    expect(pageText(9260, a)).not.toContain(a.explanation[0])
  })
  it("does not borrow another chapter's explanation or embed heading text", () => {
    expect(items.find(h => h.number === "٧٨٩")?.explanation).toEqual([])
    expect(items.find(h => h.id === 2290)?.body[0]).not.toContain("ففي هذا الحديث")
    expect(items.every(h => h.body.length && !h.body.some(t => t.includes("[الشَّرْحُ]") || t.startsWith("/٠L٢ باب")))).toBe(true)
    expect(items.every((h, i) => h.id >= (items[i - 1]?.id || 1) && h.end >= h.id)).toBe(true)
  })
  it("preserves the separate matn edition in its own order", () => {
    const text = hadiths(load(2348), 2348)
    expect(text).toHaveLength(1896)
    expect(text.every((h, i) => h.number === ar(i + 1) && !h.explanation.length && !h.notes.length)).toBe(true)
    expect(text[20].end).toBe(38)
    expect(text[201].end).toBe(247)
    expect(text[201].body.at(-1)).toContain("رواه البخاري")
    expect(text[679].body[0]).toContain("ابن عمر")
  })

  it("assigns unique stable keys per narration and migrates legacy index favorites safely", () => {
    const keys9260 = items.map(h => h.key)
    expect(new Set(keys9260).size).toBe(items.length)
    const [a, b] = items.filter(h => h.id === 1889)
    expect(a.key).toBe("1889:0")
    expect(b.key).toBe("1889:1")

    // Migrates legacy index-based favorites to stable keys
    const idxA = items.indexOf(a)
    expect(resolveFavoriteKeys(items, undefined, [0, idxA, 999999])).toEqual([items[0].key, "1889:0"])
    // Prefers already-migrated stable keys and drops invalid ones
    expect(resolveFavoriteKeys(items, ["1889:1", "99999:0", "1889:1"], [0])).toEqual(["1889:1"])
  })
})
