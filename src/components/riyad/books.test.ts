import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { clean, indexOfChapters, marker, parsePages, source, type Edition } from "./books"

function load(book: Edition) {
  return parsePages(readFileSync(`public/books/riyad-${book}.json`, "utf8"), book)
}

describe("Independent Shamela editions", () => {
  it("keeps the original order and checks every source ID", () => {
    for (const book of [2348, 9260] as const) {
      const pages = load(book)
      expect(indexOfChapters(pages).length).toBeGreaterThan(300)
      expect(pages.some(p => p.body.some(line => /<(script|span|a|p)\b/.test(line)))).toBe(false)
      expect(pages.at(-1)?.id).toEqual(pages.length)
      expect(() => parsePages("[]", book)).toThrow()
    }
  })

  it("preserves the different numbering of Ibn Umar and the shared commentary", () => {
    const text = load(2348)[782]
    const commentary = load(9260)[1888]
    expect(text.body[2]).toContain("٦٨٠")
    expect(text.notes.length).toBeGreaterThan(0)
    expect(commentary.body[2]).toContain("٦٨١")
    expect(commentary.body[3]).toContain("٦٨٢")
    expect(commentary.body.findIndex(marker)).toBe(4)
    expect(source(9260, commentary.id)).toBe("https://shamela.ws/book/9260/1889")
  })

  it("recognizes explicit headings only and does not normalize displayed text", () => {
    expect(marker("[الشَّرْحُ]")).toBe(true)
    expect(marker("قال في الشرح")).toBe(false)
    expect(clean("الإِخْلَاص ١٢")).toBe("الاخلاص 12")
    const pages = load(9260)
    expect(pages[10].body.at(-1)).toContain("إنما الأعمال بالنيات")
    expect(marker(pages[11].body[0])).toBe(true)
  })
})
