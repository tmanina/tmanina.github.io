import { describe, expect, it } from "vitest"
import {
  ADHKAR_CATEGORIES,
  DAY_NIGHT_CATEGORIES,
  EXTRA_HISN_CATEGORIES,
  getAdhkarCategoryById,
  getHisnTopics,
  getCategoryAudioPlaylist,
} from "./registry"
import { computeNearestMiniSlot } from "./floating-audio-player"
import { duaCategories, getDuaCategoryPlaylist } from "../dua-library/dua-data"

describe("Adhkar Registry & Audio Mapping", () => {
  it("preserves the 4 core legacy category IDs and includes Day & Night chapters", () => {
    const ids = ADHKAR_CATEGORIES.map((c) => c.id)
    expect(ids).toContain("morning")
    expect(ids).toContain("evening")
    expect(ids).toContain("sleep")
    expect(ids).toContain("prayer")
    expect(ids).toContain("waking")
    expect(ids).toContain("turning-night")
    expect(ids).toContain("night-fear")
    expect(ids).toContain("dreams")
    expect(ids).toContain("adhan")
    expect(ids).toContain("wudu")
    expect(ids).toContain("home")
    expect(ids).toContain("mosque")
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("provides at least one verified HTTPS audio track for every Adhkar category", () => {
    for (const entry of ADHKAR_CATEGORIES) {
      const playlist = getCategoryAudioPlaylist(entry.config)
      expect(playlist.length).toBeGreaterThan(0)
      for (const url of playlist) {
        expect(url.startsWith("https://")).toBe(true)
        expect(url.endsWith(".mp3")).toBe(true)
      }
    }
  })

  it("has valid non-empty Arabic texts, positive repeats, and HTTPS item audio URLs", () => {
    for (const entry of ADHKAR_CATEGORIES) {
      expect(entry.config.title.trim().length).toBeGreaterThan(0)
      expect(entry.config.data.length).toBeGreaterThan(0)
      for (const item of entry.config.data) {
        expect(item.zekr.trim().length).toBeGreaterThan(0)
        expect(item.repeat).toBeGreaterThanOrEqual(1)
        if (item.audioUrl) {
          expect(item.audioUrl.startsWith("https://")).toBe(true)
        }
      }
    }
  })

  it("exposes all 30 Hisn chapters without interpreting source notes as topics", () => {
    expect(DAY_NIGHT_CATEGORIES.flatMap(({ config }) => getHisnTopics(config))).toEqual([])
    expect(EXTRA_HISN_CATEGORIES.flatMap(({ config }) => getHisnTopics(config))).toHaveLength(30)
    for (const { config } of EXTRA_HISN_CATEGORIES) {
      const topics = getHisnTopics(config)
      expect(topics.length).toBeGreaterThan(1)
      for (const item of config.data) {
        expect(topics).toContain(item.bless)
        expect(item.audioUrl).toBeTruthy()
      }
    }
  })

  it("keeps separate Alafasy recordings and avoids generic clips on time-specific dhikr", () => {
    for (const [id, suffix] of [["morning", "AlSba7"], ["evening", "AlMsa"]]) {
      const config = getAdhkarCategoryById(id)!.config
      const playlist = getCategoryAudioPlaylist(config)
      expect(playlist).toHaveLength(1)
      expect(new URL(playlist[0]).hostname).toBe("d1.islamhouse.com")
      expect(playlist[0].endsWith("Azkar_" + suffix + ".mp3")).toBe(true)
      const items = config.data.map(item => ({ ...item, plain: item.zekr.replace(/[ً-ٰٟـ]/g, "") }))
      const variants = items.filter(item => /أصبح|أمسي|أمسى/.test(item.plain))
      expect(variants).toHaveLength(6)
      for (const item of variants) expect(item.audioUrl).toBeUndefined()
      expect(items[0].audioUrl).toBeTruthy()
      const formula = variants.find(item => item.plain.startsWith("اللهم بك"))!
      expect(formula.plain).toContain(id === "morning" ? "وإليك النشور" : "وإليك المصير")
      expect(variants.find(item => item.plain.includes("من نعمة"))?.bless)
        .toContain(id === "morning" ? "شكر يومه" : "شكر ليلته")
    }
  })

  it("resolves category lookup by id cleanly", () => {
    expect(getAdhkarCategoryById("morning")?.config.title).toBe("أذكار الصباح")
    expect(getAdhkarCategoryById("waking")?.config.title).toBe("أذكار الاستيقاظ من النوم")
    expect(getAdhkarCategoryById("non-existent")).toBeUndefined()
  })
})

describe("Dua Library Data Integrity", () => {
  it("preserves all legacy category IDs and adds organized authentic categories", () => {
    const ids = duaCategories.map((c) => c.id)
    for (const legacyId of [
      "travel",
      "rain",
      "food",
      "fasting",
      "sleep",
      "mosque",
      "distress",
      "parents",
      "sickness",
      "misc",
    ]) {
      expect(ids).toContain(legacyId)
    }
    expect(ids).toContain("quranic")
    expect(ids).toContain("prophetic")
    expect(ids).toContain("istikhara")
    expect(ids).toContain("rizq")
    expect(ids).toContain("deceased")
    expect(ids).toContain("protection")
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("has unique dua item IDs and authentic non-empty text and source on every item", () => {
    const seenItemIds = new Set<string>()
    for (const cat of duaCategories) {
      expect(cat.title.trim().length).toBeGreaterThan(0)
      expect(cat.items.length).toBeGreaterThan(0)
      for (const item of cat.items) {
        expect(seenItemIds.has(item.id)).toBe(false)
        seenItemIds.add(item.id)
        expect(item.text.trim().length).toBeGreaterThan(0)
        expect(item.source.trim().length).toBeGreaterThan(0)
      }
    }
    expect(seenItemIds.size).toBeGreaterThan(80)
    expect(DAY_NIGHT_CATEGORIES.length).toBe(12)
    expect(EXTRA_HISN_CATEGORIES.length).toBe(9)
    expect(ADHKAR_CATEGORIES.length).toBe(21)
    expect(duaCategories.length).toBe(21)

    // Audio-backed Dua categories must have valid HTTPS MP3 URLs
    const audioBackedDuas = duaCategories.filter((c) => getDuaCategoryPlaylist(c).length > 0)
    expect(audioBackedDuas.length).toBeGreaterThanOrEqual(17)
    for (const cat of audioBackedDuas) {
      for (const url of getDuaCategoryPlaylist(cat)) {
        expect(url.startsWith("https://")).toBe(true)
        expect(url.endsWith(".mp3")).toBe(true)
      }
    }
  })
})

describe("Floating Audio Player Magnetic Snapping", () => {
  it("snaps minimized pill to the nearest calculated 6-slot viewport position", () => {
    expect(computeNearestMiniSlot(50, 100, 400, 800)).toBe("top-left")
    expect(computeNearestMiniSlot(350, 100, 400, 800)).toBe("top-right")
    expect(computeNearestMiniSlot(50, 400, 400, 800)).toBe("middle-left")
    expect(computeNearestMiniSlot(350, 400, 400, 800)).toBe("middle-right")
    expect(computeNearestMiniSlot(50, 720, 400, 800)).toBe("bottom-left")
    expect(computeNearestMiniSlot(350, 720, 400, 800)).toBe("bottom-right")
  })
})
