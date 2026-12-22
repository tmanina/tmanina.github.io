import { describe, it, expect, beforeEach } from "vitest"
import {
  SURAH_INDEX,
  QUARTER_INDEX,
  getQuarterForPage,
  getQuarterLabel,
  getQuarterBadge,
  getPageForVerse,
  normalizeArabic,
} from "./mushaf-index"
import { matchVersesLocally, type IndexedVerse } from "./mushaf-cache"
import {
  loadLastPage,
  saveLastPage,
  loadBookmarks,
  saveBookmarks,
  loadFavorites,
  saveFavorites,
} from "./mushaf-storage"

describe("mushaf-index", () => {
  it("contains all 114 surahs with metadata", () => {
    expect(SURAH_INDEX).toHaveLength(114)
    expect(SURAH_INDEX[0]).toMatchObject({ id: 1, page: 1, versesCount: 7, revelation: "مكية" })
    expect(SURAH_INDEX[1]).toMatchObject({ id: 2, page: 2, versesCount: 286, revelation: "مدنية" })
    expect(SURAH_INDEX[113]).toMatchObject({ id: 114, page: 604, versesCount: 6, revelation: "مكية" })
  })

  it("contains all 240 Hizb quarters in ascending page order", () => {
    expect(QUARTER_INDEX).toHaveLength(240)
    expect(QUARTER_INDEX[0]).toMatchObject({ rub: 1, juz: 1, hizb: 1, positionInHizb: 0, page: 1, verseKey: "1:1" })
    expect(QUARTER_INDEX[239]).toMatchObject({ rub: 240, juz: 30, hizb: 60, positionInHizb: 3, verseKey: "100:9" })
    for (let i = 1; i < QUARTER_INDEX.length; i++) {
      expect(QUARTER_INDEX[i].rub).toBe(i + 1)
      expect(QUARTER_INDEX[i].page).toBeGreaterThanOrEqual(QUARTER_INDEX[i - 1].page)
    }
  })

  it("resolves active quarter for any page", () => {
    expect(getQuarterForPage(1).rub).toBe(1)
    expect(getQuarterForPage(5).rub).toBe(2)
    expect(getQuarterForPage(42)).toMatchObject({ juz: 3, hizb: 5, verseKey: "2:253" })
    expect(getQuarterForPage(604).rub).toBe(240)
  })

  it("formats quarter labels and badges in Arabic", () => {
    expect(getQuarterLabel({ hizb: 5, positionInHizb: 0 })).toBe("الحزب ٥")
    expect(getQuarterLabel({ hizb: 5, positionInHizb: 1 })).toBe("ربع الحزب ٥")
    expect(getQuarterLabel({ hizb: 5, positionInHizb: 2 })).toBe("نصف الحزب ٥")
    expect(getQuarterLabel({ hizb: 5, positionInHizb: 3 })).toBe("ثلاثة أرباع الحزب ٥")
    expect(getQuarterBadge(1)).toBe("¼")
    expect(getQuarterBadge(2)).toBe("½")
    expect(getQuarterBadge(3)).toBe("¾")
  })

  it("normalizes Arabic text for forgiving search", () => {
    expect(normalizeArabic("البَقَرَة")).toBe("البقره")
    expect(normalizeArabic("آل عِمرَان")).toBe("ال عمران")
    expect(normalizeArabic("الإِسرَاء")).toBe("الاسراء")
  })

  it("resolves exact Madani page for any verse_key offline", () => {
    expect(getPageForVerse("1:1")).toBe(1)
    expect(getPageForVerse("2:255")).toBe(42)
    expect(getPageForVerse("18:1")).toBe(293)
    expect(getPageForVerse("112:1")).toBe(604)
    expect(getPageForVerse("114:6")).toBe(604)
  })
})

describe("matchVersesLocally (offline search)", () => {
  const sampleIndex: IndexedVerse[] = [
    {
      verseKey: "2:255",
      surahId: 2,
      ayah: 255,
      page: 42,
      text: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ",
      normalized: normalizeArabic("اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ"),
    },
    {
      verseKey: "94:6",
      surahId: 94,
      ayah: 6,
      page: 596,
      text: "إِنَّ مَعَ الْعُسْرِ يُسْرًا",
      normalized: normalizeArabic("إِنَّ مَعَ الْعُسْرِ يُسْرًا"),
    },
  ]

  it("matches Arabic phrases without diacritics", () => {
    const res = matchVersesLocally(sampleIndex, "ان مع العسر يسرا")
    expect(res.total).toBe(1)
    expect(res.results[0]).toMatchObject({ verseKey: "94:6", page: 596 })
  })

  it("matches popular title aliases like آية الكرسي", () => {
    const res = matchVersesLocally(sampleIndex, "آية الكرسي")
    expect(res.results[0]).toMatchObject({ verseKey: "2:255", page: 42 })
  })

  it("matches direct surah:ayah references in Arabic or ASCII numerals", () => {
    expect(matchVersesLocally(sampleIndex, "٢:٢٥٥").results[0]?.verseKey).toBe("2:255")
    expect(matchVersesLocally(sampleIndex, "94:6").results[0]?.verseKey).toBe("94:6")
  })
})

describe("mushaf-storage", () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it("persists and validates last read page", () => {
    expect(loadLastPage()).toBe(1)
    saveLastPage(293)
    expect(loadLastPage()).toBe(293)
    saveLastPage(999)
    expect(loadLastPage()).toBe(293)
    window.localStorage.setItem("tmanina_text_mushaf_last_page", "invalid")
    expect(loadLastPage()).toBe(1)
  })

  it("persists and validates bookmarks safely", () => {
    expect(loadBookmarks()).toEqual([])
    const bookmark = { page: 42, surahId: 2, juz: 3, hizb: 5, savedAt: 1700000000000 }
    saveBookmarks([bookmark])
    expect(loadBookmarks()).toEqual([bookmark])
    window.localStorage.setItem("tmanina_text_mushaf_bookmarks", "{corrupt")
    expect(loadBookmarks()).toEqual([])
  })

  it("persists and validates favorite verses safely", () => {
    expect(loadFavorites()).toEqual([])
    const fav = {
      verseKey: "2:255",
      page: 42,
      surahId: 2,
      ayah: 255,
      text: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ",
      savedAt: 1700000000000,
    }
    saveFavorites([fav])
    expect(loadFavorites()).toEqual([fav])
    window.localStorage.setItem("tmanina_text_mushaf_favorites", "not-json")
    expect(loadFavorites()).toEqual([])
  })
})
